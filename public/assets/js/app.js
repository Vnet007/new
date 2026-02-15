// public/assets/js/app.js
// Consolidated frontend logic for the POS dashboard (categories, products, cart, manage, reports, billing).
// This is the full file with the necessary billing and panel changes you requested.

document.addEventListener('DOMContentLoaded', () => {
  // Config: currency symbol used across UI
  const CURRENCY = 'Rs.';

  // AUTH tab handlers
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
      tab.classList.add('active');
      const lf = document.getElementById('login-form');
      const sf = document.getElementById('signup-form');
      if (lf) lf.style.display = tab.id === 'tab-login' ? 'block' : 'none';
      if (sf) sf.style.display = tab.id === 'tab-signup' ? 'block' : 'none';
    });
  });
  document.querySelectorAll('.show-pw').forEach(btn => btn.addEventListener('click', () => {
    const target = document.getElementById(btn.dataset.target);
    if (!target) return;
    if (target.type === 'password') { target.type = 'text'; btn.innerText = 'Hide'; } else { target.type = 'password'; btn.innerText = 'Show'; }
  }));

  // Dashboard logic
  if (typeof CURRENT_USER === 'undefined') return;
  const isManager = (CURRENT_USER.role === 'Manager');

  const el = {
    staffList: document.getElementById('staff-list'),
    menuPanel: document.getElementById('menu-panel'),
    managePanel: document.getElementById('manage-panel'),
    reportsPanel: document.getElementById('reports-panel'),
    // bill elements (may be null if panel not present yet)
    billPanel: document.getElementById('bill-panel'),
    billContent: document.getElementById('bill-content'),
    categories: document.getElementById('categories'),
    items: document.getElementById('items'),
    search: document.getElementById('search'),
    searchBtn: document.getElementById('search-btn'),
    cartArea: document.getElementById('cart-area'),
    cartList: document.getElementById('cart-list'),
    subtotal: document.getElementById('subtotal'),
    enterOrderBtn: document.getElementById('enter-order'),
    addCategoryForm: document.getElementById('add-category-form'),
    addProductForm: document.getElementById('add-product-form'),
    addStaffForm: document.getElementById('add-staff-form'),
    productCategorySelect: document.getElementById('product-category'),
    manageList: document.getElementById('manage-list'),
    ordersList: document.getElementById('orders-list'),
    reportsHeading: document.getElementById('reports-heading'),
    // edit modal elements (if present)
    editModal: document.getElementById('edit-modal'),
    editForm: document.getElementById('edit-product-form'),
    editId: document.getElementById('edit-id'),
    editName: document.getElementById('edit-name'),
    editPrice: document.getElementById('edit-price'),
    editCategory: document.getElementById('edit-category'),
    editImage: document.getElementById('edit-image'),
    editPreview: document.getElementById('edit-preview'),
    editCancel: document.getElementById('edit-cancel')
  };

  // Disable native browser validation for forms so custom validation can run uniformly
  if (el.addProductForm) el.addProductForm.noValidate = true;
  if (el.editForm) el.editForm.noValidate = true;

  let categories = [];
  let products = [];
  let currentCategory = null; // null = All
  const cart = {};

  // Small helper: HTML escape
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }

  // Fetch categories and ensure 'All' is shown on top in UI
  function fetchCategories() {
    if (!el.categories) return Promise.resolve();
    return fetch('../api/categories.php').then(r=>{
      if (!r.ok) throw new Error('Failed to fetch categories');
      return r.json();
    }).then(data=>{
      categories = data || [];
      renderCategories();
      populateManageCategorySelect();
      populateEditCategorySelect();
      populateDeleteCategorySelect(); // new
    }).catch(err => {
      console.error('Failed to fetch categories', err);
      categories = [];
      renderCategories();
      populateManageCategorySelect();
      populateEditCategorySelect();
      populateDeleteCategorySelect(); // new
    });
  }

  function debounce(fn, wait) {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  // Fetch products (if currentCategory is null => all)
  function fetchProducts(q = '', cid = null) {
    if (!el.items) return Promise.resolve();
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    // send category_id only if cid is not null/undefined (allows cid === 1)
    if (cid != null) params.set('category_id', cid);
    return fetch('../api/products.php?' + params.toString()).then(r=>{
      if (!r.ok) throw new Error('Failed to fetch products');
      return r.json();
    }).then(data=>{
      products = data;
      renderProducts();
    }).catch(err => { console.error('Failed to fetch products', err); products = []; renderProducts(); });
  }

  // Live search: debounced input on search
  if (el.search) {
    const debounced = debounce(() => {
      const q = el.search.value.trim();
      fetchProducts(q, currentCategory);
    }, 250);
    el.search.addEventListener('input', debounced);
    el.search.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        const q = el.search.value.trim();
        fetchProducts(q, currentCategory);
      }
    });
  }

  // Render categories with an "All" button first
  function renderCategories() {
    if (!el.categories) return;
    el.categories.innerHTML = '';

    // "All" button
    const allBtn = document.createElement('button');
    allBtn.className = 'category' + (currentCategory === null ? ' active' : '');
    allBtn.textContent = 'All';
    allBtn.addEventListener('click', () => {
      currentCategory = null;
      document.querySelectorAll('.category').forEach(x=>x.classList.remove('active'));
      allBtn.classList.add('active');
      fetchProducts(el.search ? el.search.value.trim() : '', null);
    });
    el.categories.appendChild(allBtn);

    categories.forEach(c => {
      const btn = document.createElement('button');
      btn.className = 'category' + ((currentCategory && currentCategory==c.id) ? ' active' : '');
      btn.textContent = c.name;
      btn.addEventListener('click', () => {
        currentCategory = c.id;
        document.querySelectorAll('.category').forEach(x=>x.classList.remove('active'));
        btn.classList.add('active');
        fetchProducts(el.search ? el.search.value.trim() : '', currentCategory);
      });
      el.categories.appendChild(btn);
    });
  }

  // Render products (menu)
  function renderProducts() {
    if (!el.items) return;
    el.items.innerHTML = '';
    products.forEach(p => {
      const card = document.createElement('div');
      card.className = 'item-card';
      card.innerHTML = `
        <div class="image"><img src="${p.image_path ? ('../' + p.image_path) : 'https://via.placeholder.com/150'}" alt=""></div>
        <div class="item-name">${escapeHtml(p.name)}</div>
        <div class="item-price">${CURRENCY}${Number(p.price).toFixed(2)}</div>
      `;
      card.addEventListener('click', () => addToCart(p));
      el.items.appendChild(card);
    });
  }

  // Manage list rendering (Manager)
  function loadManageList() {
    if (!el.manageList) return;
    fetch('../api/products.php').then(r=>r.json()).then(data=>{
      const wrap = document.createElement('div');
      wrap.className = 'manage-list-wrap';
      (data || []).forEach(p => {
        const row = document.createElement('div'); row.className = 'manage-row';
        const info = document.createElement('div');
        info.style.display = 'flex';
        info.style.alignItems = 'center';
        info.style.gap = '12px';
        info.innerHTML = `
          <img src="${p.image_path ? ('../' + p.image_path) : 'https://via.placeholder.com/60'}" alt="">
          <div style="flex:1; min-width:0;">
            <div class="name">${escapeHtml(p.name)}</div>
            <div class="subtitle">${CURRENCY}${Number(p.price).toFixed(2)}<br><small>${escapeHtml(p.category_name||'')}</small></div>
          </div>
        `;
        row.appendChild(info);

        // Edit button (if manager)
        const btnEdit = document.createElement('button');
        btnEdit.className = 'btn';
        btnEdit.style.marginLeft = '8px';
        btnEdit.style.background = '#4CAF50';
        btnEdit.style.border = '1px solid rgba(0,0,0,0.06)';
        btnEdit.textContent = 'Edit';
        btnEdit.addEventListener('click', () => openEditModal(p));
        row.appendChild(btnEdit);

        // Delete button
        const btnDel = document.createElement('button'); btnDel.className='btn';
        btnDel.style.marginLeft = '8px';
        btnDel.style.background = '#ff7f2a';
        btnDel.textContent='Delete';
        btnDel.addEventListener('click', () => {
          if (!confirm('Delete product?')) return;
          const fd = new FormData(); fd.append('action','delete_product'); fd.append('id', p.id);
          fetch('../api/manage.php', { method:'POST', body: fd })
            .then(response => {
              if (!response.ok) return response.json().then(err => { throw new Error(err.error || 'Server error'); });
              return response.json();
            })
            .then(res=>{
              if (res.ok) { loadManageList(); fetchProducts(); } else alert(res.error || 'Error');
            })
            .catch(err => { console.error('Delete failed:', err); alert('Delete failed: ' + err.message); });
        });
        row.appendChild(btnDel);

        wrap.appendChild(row);
      });
      el.manageList.innerHTML = '';
      el.manageList.appendChild(wrap);
    }).catch(err => { console.error(err); });
  }

  // --- Minimal: populate the add-product category select if present ---
  function populateManageCategorySelect() {
    let sel = el.productCategorySelect || document.getElementById('product-category') || document.querySelector('select[name="category_id"]');
    if (!sel) return; // nothing to populate on this page
    sel.innerHTML = '';
    if (!Array.isArray(categories) || categories.length === 0) {
      const ph = document.createElement('option');
      ph.value = '';
      ph.textContent = '-- No categories --';
      sel.appendChild(ph);
      return;
    }
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = '-- Select category --';
    sel.appendChild(placeholder);
    categories.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.name;
      sel.appendChild(opt);
    });
  }

  // Populate the edit modal's category select
  function populateEditCategorySelect() {
    if (!el.editCategory) return;
    el.editCategory.innerHTML = '';
    if (!Array.isArray(categories) || categories.length === 0) {
      const ph = document.createElement('option');
      ph.value = '';
      ph.textContent = '-- No categories --';
      el.editCategory.appendChild(ph);
      return;
    }
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = '-- Select category --';
    el.editCategory.appendChild(placeholder);
    categories.forEach(c => {
      const opt = document.createElement('option'); opt.value = c.id; opt.textContent = c.name;
      el.editCategory.appendChild(opt);
    });
  }

  // Populate the delete-category select
  function populateDeleteCategorySelect() {
    const delSel = document.getElementById('delete-category-select');
    if (!delSel) return;
    delSel.innerHTML = '';
    if (!Array.isArray(categories) || categories.length === 0) {
      const ph = document.createElement('option');
      ph.value = '';
      ph.textContent = '-- No categories --';
      delSel.appendChild(ph);
      return;
    }
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = '-- Select category --';
    delSel.appendChild(placeholder);
    categories.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.name;
      delSel.appendChild(opt);
    });
  }

  // Edit modal helpers (manager)
  function bindEditModalElements() {
    el.editModal = document.getElementById('edit-modal');
    el.editForm = document.getElementById('edit-product-form');
    el.editId = document.getElementById('edit-id');
    el.editName = document.getElementById('edit-name');
    el.editPrice = document.getElementById('edit-price');
    el.editCategory = document.getElementById('edit-category');
    el.editImage = document.getElementById('edit-image');
    el.editPreview = document.getElementById('edit-preview');
    el.editCancel = document.getElementById('edit-cancel');

    if (el.editForm && !el.editForm.__editBound) {
      el.editForm.__editBound = true;
      el.editForm.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const fd = new FormData(el.editForm);
        fd.append('action', 'edit_product');
        const id = fd.get('id');
        if (!id) return alert('Invalid product id');
        fetch('../api/manage.php', { method:'POST', body: fd })
          .then(r => r.json())
          .then(res => {
            if (res.ok) {
              closeEditModal();
              loadManageList();
              fetchProducts();
            } else {
              alert(res.error || 'Update failed');
            }
          })
          .catch(err => {
            console.error('Edit failed', err);
            alert('Update failed: ' + err.message);
          });
      });
    }

    if (el.editCancel && !el.editCancel.__bound) {
      el.editCancel.__bound = true;
      el.editCancel.addEventListener('click', closeEditModal);
    }

    if (el.editImage && !el.editImage.__bound) {
      el.editImage.__bound = true;
      el.editImage.addEventListener('change', (ev) => {
        const f = ev.target.files[0];
        if (!f) { if (el.editPreview) el.editPreview.innerHTML = ''; return; }
        const fr = new FileReader();
        fr.onload = e => { if (el.editPreview) el.editPreview.innerHTML = `<img src="${e.target.result}" style="max-width:120px;max-height:80px;border-radius:4px">`; };
        fr.readAsDataURL(f);
      });
    }
  }

  function openEditModal(product) {
    bindEditModalElements();

    if (!el.editModal || !el.editForm) {
      try {
        createFallbackEditModal();
        bindEditModalElements();
      } catch (err) {
        console.error('No edit modal available and fallback failed', err);
        return alert('Edit UI not available');
      }
    }

    el.editId.value = product.id;
    el.editName.value = product.name || '';
    el.editPrice.value = product.price || '';
    if (el.editCategory) {
      el.editCategory.innerHTML = '';
      (categories || []).forEach(c => {
        const opt = document.createElement('option'); opt.value = c.id; opt.textContent = c.name;
        el.editCategory.appendChild(opt);
      });
      if (product.category_id) el.editCategory.value = product.category_id;
    }
    if (el.editPreview) el.editPreview.innerHTML = product.image_path ? `<img src="../${product.image_path}" style="max-width:120px;max-height:80px;border-radius:4px">` : '';
    if (el.editImage) el.editImage.value = '';

    el.editModal.classList.remove('hidden');
    el.editModal.setAttribute('aria-hidden', 'false');
  }

  function closeEditModal() {
    bindEditModalElements();
    if (!el.editModal) return;
    el.editModal.classList.add('hidden');
    el.editModal.setAttribute('aria-hidden', 'true');
  }

  function createFallbackEditModal() {
    const overlay = document.createElement('div');
    overlay.id = 'edit-modal';
    overlay.className = 'modal-overlay';
    overlay.style.position = 'fixed';
    overlay.style.left = '0';
    overlay.style.top = '0';
    overlay.style.right = '0';
    overlay.style.bottom = '0';
    overlay.style.display = 'flex';
    overlay.style.alignItems = 'center';
    overlay.style.justifyContent = 'center';
    overlay.style.background = 'rgba(0,0,0,0.45)';
    overlay.innerHTML = `
      <div class="modal" style="background:#fff;padding:16px;border-radius:6px; width:520px; max-width:calc(100% - 32px);">
        <h3>Edit Product</h3>
        <form id="edit-product-form" enctype="multipart/form-data">
          <input type="hidden" name="id" id="edit-id">
          <label>Name</label><input type="text" name="name" id="edit-name" required>
          <label>Price</label><input type="number" step="0.01" min="0" name="price" id="edit-price" required>
          <label>Category</label><select name="category_id" id="edit-category"></select>
          <label>Picture</label><input type="file" name="image" id="edit-image" accept="image/*">
          <div id="edit-preview" style="margin:8px 0"></div>
          <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px;">
            <button type="button" id="edit-cancel" class="btn" style="background:#ccc;color:#000">Cancel</button>
            <button type="submit" class="btn">Save changes</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(overlay);
    overlay.classList.add('hidden');
  }

  // initial bind (do once)
  bindEditModalElements();

  // Manage forms
  if (el.addCategoryForm) {
  el.addCategoryForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const fd = new FormData(el.addCategoryForm);
    fd.append('action', 'add_category');
    // disable submit button (optional)
    const submitBtn = el.addCategoryForm.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    fetch('../api/manage.php', { method:'POST', body: fd })
      .then(r=>r.json())
      .then(res=>{
        if (submitBtn) submitBtn.disabled = false;
        if (res.ok) {
          fetchCategories();
          el.addCategoryForm.reset();
          loadManageList();
          // Close add-category modal if present
          const catModal = document.getElementById('add-category-modal');
          if (catModal) {
            catModal.classList.add('hidden');
            catModal.setAttribute('aria-hidden', 'true');
          }
        } else {
          alert(res.error || 'Error');
        }
      })
      .catch(err => { if (submitBtn) submitBtn.disabled = false; console.error(err); alert('Error'); });
  });
}

// Reset helper for Add Product form + modal
function resetAddProductForm() {
  const form = document.getElementById('add-product-form');
  if (!form) return;

  // native reset (clears inputs except file preview handling)
  try { form.reset(); } catch (e) {}

  // Clear summary error (if earlier created)
  const summaryEl = document.getElementById('manage-form-error-summary');
  if (summaryEl) summaryEl.textContent = '';

  // Remove inline validation UI classes and messages
  form.querySelectorAll('.input-error').forEach(inp => inp.classList.remove('input-error'));
  form.querySelectorAll('.field-error').forEach(span => span.remove());

  // Clear file input value explicitly and clear preview
  const fileInput = document.getElementById('add-product-image') || form.querySelector('input[type="file"]');
  if (fileInput) {
    try { fileInput.value = ''; } catch (e) { /* setting value may be restricted for some browsers but try */ }
  }
  const preview = document.getElementById('add-product-preview');
  if (preview) preview.innerHTML = '';

  // Reset category select to placeholder (if present)
  const sel = form.querySelector('select[name="category_id"]') || document.getElementById('product-category');
  if (sel) sel.value = '';

  // Ensure any inline-added summary errors are removed
  const altSummary = form.querySelector('.form-error');
  if (altSummary) altSummary.textContent = '';
}

// Wire Cancel button and overlay click to reset + close modal
(function bindAddProductCancel() {
  const prodModal = document.getElementById('add-product-modal');
  const prodCancel = document.getElementById('add-product-cancel');
  if (prodCancel && !prodCancel.__bound) {
    prodCancel.addEventListener('click', () => {
      resetAddProductForm();
      if (prodModal) {
        prodModal.classList.add('hidden');
        prodModal.setAttribute('aria-hidden', 'true');
      }
    });
    prodCancel.__bound = true;
  }

  // If modal overlay is clicked (close), also reset
  if (prodModal && !prodModal.__overlayBound) {
    prodModal.addEventListener('click', (e) => {
      if (e.target === prodModal) {
        resetAddProductForm();
        prodModal.classList.add('hidden');
        prodModal.setAttribute('aria-hidden', 'true');
      }
    });
    prodModal.__overlayBound = true;
  }
})();

  // Add staff (manager-only)
  // Add Staff (manager-only) - improved placement of summary below inputs
if (el.addStaffForm) {
  el.addStaffForm.addEventListener('submit', (ev) => {
    ev.preventDefault();

    const SUMMARY_ID = 'add-staff-error-summary';
    let summaryEl = document.getElementById(SUMMARY_ID);
    // create summary element if missing, but place it below the input rows (above action buttons)
    if (!summaryEl) {
      summaryEl = document.createElement('div');
      summaryEl.id = SUMMARY_ID;
      summaryEl.className = 'form-error';
      // try to insert before the action buttons container if present
      const actions = el.addStaffForm.querySelector('div[style*="justify-content:flex-end"]');
      if (actions && actions.parentNode) actions.parentNode.insertBefore(summaryEl, actions);
      else el.addStaffForm.appendChild(summaryEl);
    }
    summaryEl.textContent = '';

    // Replace existing helpers with these (inside the add-staff submit handler)
function clearFieldError(input) {
  if (!input) return;
  // remove input highlight
  input.classList.remove('input-error');
  // remove any .field-error in the same form-row (so errors for pw rows go below)
  const row = input.closest('.form-row') || input.parentNode;
  if (row) {
    row.querySelectorAll('.field-error').forEach(el => el.remove());
  } else {
    // fallback: remove an immediate following field-error
    const next = input.nextElementSibling;
    if (next && next.classList && next.classList.contains('field-error')) next.remove();
  }
}

function addFieldError(input, message) {
  if (!input) return;
  clearFieldError(input);
  input.classList.add('input-error');

  // Put the field error below the whole form-row so it doesn't appear to the right of inputs with buttons
  const row = input.closest('.form-row') || input.parentNode;
  const span = document.createElement('div');
  span.className = 'field-error';
  span.textContent = message;

  if (row) {
    // append at the end of the row so it sits below input+button
    row.appendChild(span);
  } else {
    // fallback: insert after the input
    if (input.nextSibling) input.parentNode.insertBefore(span, input.nextSibling);
    else input.parentNode.appendChild(span);
  }
}

    // fields
    const emailInput = el.addStaffForm.querySelector('input[name="email"]');
    const usernameInput = el.addStaffForm.querySelector('input[name="username"]');
    const passwordInput = el.addStaffForm.querySelector('input[name="password"]');
    const passwordConfirmInput = el.addStaffForm.querySelector('input[name="password_confirm"]');

    [emailInput, usernameInput, passwordInput, passwordConfirmInput].forEach(clearFieldError);

    const email = emailInput ? (emailInput.value || '').trim() : '';
    const username = usernameInput ? (usernameInput.value || '').trim() : '';
    const password = passwordInput ? (passwordInput.value || '') : '';
    const password_confirm = passwordConfirmInput ? (passwordConfirmInput.value || '') : '';

    const errors = [];

    if (!email) {
      errors.push('email');
      addFieldError(emailInput, 'Email is required.');
    } else {
      const eRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!eRe.test(email)) { errors.push('email'); addFieldError(emailInput, 'Enter a valid email address.'); }
    }

    if (!username) { errors.push('username'); addFieldError(usernameInput, 'Username is required.'); }

    if (!password) {
      errors.push('password');
      addFieldError(passwordInput, 'Password is required.');
    } else {
      if (password.length < 8) {
        errors.push('password');
        addFieldError(passwordInput, 'Password must be at least 8 characters.');
      }
      if (!/\d/.test(password)) {
        errors.push('password');
        addFieldError(passwordInput, 'Password must contain at least one number.');
      }
    }

    if (!password_confirm) {
      errors.push('password_confirm');
      addFieldError(passwordConfirmInput, 'Please confirm the password.');
    } else if (password !== password_confirm) {
      errors.push('password_confirm');
      addFieldError(passwordConfirmInput, 'Passwords do not match.');
    }

    if (errors.length) {
      summaryEl.textContent = 'Please fix the highlighted fields.';
      // focus first invalid field
      const firstErr = [emailInput, usernameInput, passwordInput, passwordConfirmInput].find(i => i && i.classList.contains('input-error'));
      if (firstErr) firstErr.focus();
      return;
    }

    // passed client validation -> submit
    const fd = new FormData();
    fd.append('action', 'add_staff');
    fd.append('email', email);
    fd.append('username', username);
    fd.append('password', password);
    fd.append('password_confirm', password_confirm);

    const submitBtn = el.addStaffForm.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    fetch('../api/manage.php', { method: 'POST', body: fd })
      .then(r => r.json())
      .then(res => {
        if (submitBtn) submitBtn.disabled = false;
        if (res.ok) {
          el.addStaffForm.reset();
          const staffModal = document.getElementById('add-staff-modal');
          if (staffModal) {
            staffModal.classList.add('hidden');
            staffModal.setAttribute('aria-hidden', 'true');
          }
          if (typeof loadStaffList === 'function') loadStaffList();
          alert('Staff account created.');
        } else {
          // show server-side error in summary if available
          if (res.error) summaryEl.textContent = res.error;
          else alert('Failed to add staff');
        }
      })
      .catch(err => {
        if (submitBtn) submitBtn.disabled = false;
        console.error('Add staff failed', err);
        alert('Failed to add staff');
      });
  });
}


  // Add product with inline validation and red highlight
  if (el.addProductForm) {
    el.addProductForm.addEventListener('submit', (ev) => {
      ev.preventDefault();

      const SUMMARY_ID = 'manage-form-error-summary';
      let summaryEl = document.getElementById(SUMMARY_ID);
      if (!summaryEl) {
        summaryEl = document.createElement('div');
        summaryEl.id = SUMMARY_ID;
        summaryEl.className = 'form-error';
        el.addProductForm.insertBefore(summaryEl, el.addProductForm.firstChild);
      }
      summaryEl.textContent = '';

      function clearFieldError(input) {
        if (!input) return;
        input.classList.remove('input-error');
        const next = input.nextElementSibling;
        if (next && next.classList && next.classList.contains('field-error')) next.remove();
      }
      function addFieldError(input, message) {
        if (!input) return;
        clearFieldError(input);
        input.classList.add('input-error');
        const span = document.createElement('span');
        span.className = 'field-error';
        span.textContent = message;
        if (input.nextSibling) input.parentNode.insertBefore(span, input.nextSibling);
        else input.parentNode.appendChild(span);
      }

      const nameInput = el.addProductForm.querySelector('input[name="name"]');
      const priceInput = el.addProductForm.querySelector('input[name="price"]');
      const categorySelect = el.productCategorySelect || el.addProductForm.querySelector('select[name="category_id"]') || el.addProductForm.querySelector('select');
      const fileInput = el.addProductForm.querySelector('input[type="file"][name="image"]') || el.addProductForm.querySelector('input[type="file"]');

      [nameInput, priceInput, categorySelect, fileInput].forEach(clearFieldError);

      const name = nameInput ? nameInput.value.trim() : '';
      const price = priceInput ? parseFloat(priceInput.value) : 0;
      const category = categorySelect ? (categorySelect.value || '').toString().trim() : '';
      const file = fileInput && fileInput.files ? fileInput.files[0] : null;

      const missing = [];
      if (!name) missing.push('name');
      if (!price || isNaN(price) || price <= 0) missing.push('price');
      if (!category) missing.push('category');
      if (!file) missing.push('image');

      if (missing.length > 1) {
        summaryEl.textContent = 'All the fields are required.';
        if (missing.includes('name')) addFieldError(nameInput, 'Product name is required.');
        if (missing.includes('price')) addFieldError(priceInput, 'Valid price is required.');
        if (missing.includes('category')) addFieldError(categorySelect, 'Please select a category.');
        if (missing.includes('image')) addFieldError(fileInput, 'Please choose an image file.');
        return;
      }

      if (missing.length === 1) {
        const m = missing[0];
        if (m === 'name') addFieldError(nameInput, 'Product name is required.');
        if (m === 'price') addFieldError(priceInput, 'Please enter a valid price greater than 0.');
        if (m === 'category') addFieldError(categorySelect, 'Please select a category.');
        if (m === 'image') addFieldError(fileInput, 'Please choose an image file for the product.');
        return;
      }

      const fd = new FormData(el.addProductForm);
      fd.append('action', 'add_product');
      fetch('../api/manage.php', { method:'POST', body: fd }).then(r=>r.json()).then(res=>{
        if (res.ok) {
          // Clean up form/UI (use helper)
          resetAddProductForm();
          fetchProducts();
          loadManageList();
          // Close add-product modal if present
          const prodModal = document.getElementById('add-product-modal');
          if (prodModal) {
            prodModal.classList.add('hidden');
            prodModal.setAttribute('aria-hidden', 'true');
          }
          // Clear preview if present
          const addPreview = document.getElementById('add-product-preview');
          if (addPreview) addPreview.innerHTML = '';
        } else {
          summaryEl.textContent = res.error || 'Error adding product';
        }
      }).catch(err => {
        console.error(err);
        summaryEl.textContent = 'Error adding product';
      });
    });
  }

  // --- Paste this inside the existing DOMContentLoaded callback in public/assets/js/app.js ---

/**
 * Reset a modal form and optionally close the modal.
 * - modalId: id of the overlay div (e.g. 'add-product-modal')
 * - formSelector: selector for the form inside modal (e.g. '#add-product-form')
 * - opts: { previewSelector: '#add-product-preview', resetSelectPlaceholder: true }
 */
function resetModalForm(modalId, formSelector, opts = {}) {
  try {
    const modal = document.getElementById(modalId);
    const form = modal ? modal.querySelector(formSelector) : document.querySelector(formSelector);
    if (!form) return;

    // native reset to clear most inputs
    try { form.reset(); } catch (e) {}

    // remove validation UI
    form.querySelectorAll('.input-error').forEach(el => el.classList.remove('input-error'));
    form.querySelectorAll('.field-error').forEach(el => el.remove());
    const summary = form.querySelector('.form-error') || document.getElementById('manage-form-error-summary');
    if (summary) summary.textContent = '';

    // clear file inputs and previews
    if (opts.previewSelector) {
      const prev = document.querySelector(opts.previewSelector);
      if (prev) prev.innerHTML = '';
    }
    // clear all file inputs inside the form
    form.querySelectorAll('input[type="file"]').forEach(fi => {
      try { fi.value = ''; } catch (e) { /* ignore browser restrictions */ }
      // If file inputs have a sibling preview, clear it (best-effort)
      const id = fi.id || fi.name;
      if (id) {
        const p = document.querySelector(`#${id}-preview`);
        if (p) p.innerHTML = '';
      }
    });

    // reset selects to placeholder if requested
    if (opts.resetSelectPlaceholder) {
      form.querySelectorAll('select').forEach(sel => {
        // if a placeholder option exists with empty value, select it
        const ph = [...sel.options].find(o => o.value === '');
        if (ph) sel.value = '';
      });
    }
  } catch (err) {
    console.error('resetModalForm error for', modalId, formSelector, err);
  }
}

/**
 * Bind modal cancel and overlay-click to reset + close.
 * - modalId: id of the overlay
 * - cancelBtnSelector: selector for the cancel button inside modal (e.g. '#add-product-cancel')
 * - formSelector: selector for form inside modal (e.g. '#add-product-form')
 * - options passed to resetModalForm
 */
function bindModalResetAndClose(modalId, cancelBtnSelector, formSelector, options = {}) {
  const modal = document.getElementById(modalId);
  if (!modal) return;

  // Cancel button handling
  const cancelBtn = document.querySelector(cancelBtnSelector);
  if (cancelBtn && !cancelBtn.__resetBound) {
    cancelBtn.addEventListener('click', () => {
      resetModalForm(modalId, formSelector, options);
      modal.classList.add('hidden');
      modal.setAttribute('aria-hidden', 'true');
    });
    cancelBtn.__resetBound = true;
  }

  // overlay background click handling - close + reset
  if (!modal.__overlayResetBound) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        resetModalForm(modalId, formSelector, options);
        modal.classList.add('hidden');
        modal.setAttribute('aria-hidden', 'true');
      }
    });
    modal.__overlayResetBound = true;
  }
}

// --- Bind resets for the modals you asked for ---
// Add Product (already fixed earlier; keep for consistency)
bindModalResetAndClose('add-product-modal', '#add-product-cancel', '#add-product-form', {
  previewSelector: '#add-product-preview',
  resetSelectPlaceholder: true
});

// Add Category
bindModalResetAndClose('add-category-modal', '#add-category-cancel', '#add-category-form', {
  resetSelectPlaceholder: false
});

// Delete Category
bindModalResetAndClose('delete-category-modal', '#delete-category-cancel', '#delete-category-form', {
  resetSelectPlaceholder: false
});

// Add Staff (reset passwords fields and any preview if present)
bindModalResetAndClose('add-staff-modal', '#add-staff-cancel', '#add-staff-form', {
  resetSelectPlaceholder: false
});

// --- Also ensure successful submissions reset the forms (add to existing success branches) ---
// If your existing success handlers don't already reset and close, these safe calls will not hurt.
// They use try/catch to avoid interfering if a form/modal doesn't exist.

/* Example: in addCategoryForm success branch (where res.ok):
   resetModalForm('add-category-modal', '#add-category-form');
   // modal close already handled in earlier code; but ensure closed:
   const catMod = document.getElementById('add-category-modal');
   if (catMod) { catMod.classList.add('hidden'); catMod.setAttribute('aria-hidden','true'); }
*/

/* Example: in deleteCategoryForm success branch:
   resetModalForm('delete-category-modal', '#delete-category-form');
*/

/* Example: in addStaffForm success branch:
   resetModalForm('add-staff-modal', '#add-staff-form');
*/

// Note: If you want, I can add the actual resetModalForm(...) calls into the success handlers
// for add_category, delete_category, add_staff in the app.js submit handlers. Let me know and
// I'll give you the precise lines to insert where res.ok is handled.

  // Delete category handling
  const deleteCategoryForm = document.getElementById('delete-category-form');
  if (deleteCategoryForm) {
    deleteCategoryForm.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const sel = deleteCategoryForm.querySelector('select[name="id"]');
      const id = sel ? sel.value : '';
      if (!id) return alert('Please select a category to delete.');
      if (!confirm('Are you sure you want to delete this category? This will remove the category from any products.')) return;

      const fd = new FormData();
      fd.append('action', 'delete_category');
      fd.append('id', id);

      // disable submit while request in-flight
      const submitBtn = deleteCategoryForm.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      fetch('../api/manage.php', { method: 'POST', body: fd })
        .then(r => r.json())
        .then(res => {
          if (submitBtn) submitBtn.disabled = false;
          if (res.ok) {
            // refresh categories and manage list
            fetchCategories();
            loadManageList();
            // close modal
            const delModal = document.getElementById('delete-category-modal');
            if (delModal) {
              delModal.classList.add('hidden');
              delModal.setAttribute('aria-hidden', 'true');
            }
            deleteCategoryForm.reset();
          } else {
            alert(res.error || 'Error deleting category');
          }
        })
        .catch(err => {
          if (submitBtn) submitBtn.disabled = false;
          console.error('Delete category failed', err);
          alert('Failed to delete category');
        });
    });
  }

  // Cart functions
  function addToCart(product) {
    if (!el.cartList) return alert('Cart is not available for your role or current view.');
    if (!cart[product.id]) cart[product.id] = { product: product, quantity: 1 };
    else cart[product.id].quantity++;
    renderCart();
  }

  function renderCart() {
    if (!el.cartList || !el.subtotal) return;
    el.cartList.innerHTML = '';
    let subtotal = 0;
    Object.values(cart).forEach(ci => {
      const div = document.createElement('div');
      div.className = 'cart-item';
      const left = document.createElement('div');
      left.innerHTML = `<span class="name">${escapeHtml(ci.product.name)}</span><span class="subtitle">${CURRENCY}${Number(ci.product.price).toFixed(2)}</span>`;
      const qtyControls = document.createElement('div');
      qtyControls.className = 'qty-controls';
      const minus = document.createElement('button'); minus.className='qty-btn'; minus.textContent='-';
      const qty = document.createElement('span'); qty.textContent = ci.quantity;
      const plus = document.createElement('button'); plus.className='qty-btn'; plus.textContent='+';
      minus.addEventListener('click', ()=>{ ci.quantity--; if (ci.quantity<=0) delete cart[ci.product.id]; renderCart(); });
      plus.addEventListener('click', ()=>{ ci.quantity++; renderCart(); });
      qtyControls.appendChild(minus); qtyControls.appendChild(qty); qtyControls.appendChild(plus);
      const priceDiv = document.createElement('div'); priceDiv.className = 'price'; priceDiv.textContent = `${CURRENCY}${(ci.product.price * ci.quantity).toFixed(2)}`;

      div.appendChild(left);
      div.appendChild(qtyControls);
      div.appendChild(priceDiv);
      el.cartList.appendChild(div);
      subtotal += ci.product.price * ci.quantity;
    });
    el.subtotal.textContent = `${CURRENCY}${subtotal.toFixed(2)}`;
  }

  // Enter order (CASHIER flow) — show a bill instead of alert
  if (el.enterOrderBtn) {
    el.enterOrderBtn.addEventListener('click', () => {
      const items = Object.values(cart).map(ci => ({ product_id: ci.product.id, quantity: ci.quantity }));
      if (!items.length) return alert('Cart is empty');

      fetch('../api/orders.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items })
      }).then(r => r.json()).then(res => {
        if (res.ok) {
          const bill = {
            order_id: res.order_id || null,
            username: (typeof CURRENT_USER !== 'undefined' && CURRENT_USER.username) ? CURRENT_USER.username : '',
            created_at: (new Date()).toLocaleString(),
            items: Object.values(cart).map(ci => ({
              name: ci.product.name,
              price: Number(ci.product.price),
              quantity: ci.quantity,
              total: Number(ci.product.price) * ci.quantity
            }))
          };

          // Clear the cart and update UI
          for (const k in cart) delete cart[k];
          if (typeof renderCart === 'function') renderCart();

          // Render and show bill panel
          renderBill(bill);
          if (typeof showPanel === 'function') showPanel('bill');
          else {
            const bp = document.getElementById('bill-panel');
            if (bp) {
              document.querySelectorAll('.panel-inner').forEach(p=>p.classList.add('hidden'));
              bp.classList.remove('hidden');
            }
          }
        } else {
          alert('Error creating order: ' + (res.error || 'Unknown'));
        }
      }).catch(err => {
        console.error('Order failed', err);
        alert('Order failed');
      });
    });
  }

  // Render bill HTML into billContent (will create panel if missing)
  function renderBill(bill) {
    // Ensure the bill panel/content exist; create minimal panel if missing
    if (!document.getElementById('bill-content')) {
      const central = document.querySelector('.central-panel') || document.body;
      const panel = document.createElement('div');
      panel.id = 'bill-panel';
      panel.className = 'panel-inner hidden';
      panel.innerHTML = `
        <div class="panel-header"><h3>Bill</h3></div>
        <div class="panel-body">
          <div id="bill-content"></div>
          <div style="margin-top:12px; display:flex; gap:8px; justify-content:flex-end;">
            <button id="back-to-menu" class="btn">Back to Menu</button>
            <button id="print-bill" class="btn">Print</button>
          </div>
        </div>
      `;
      central.insertBefore(panel, central.firstChild);
      // update el references if your code uses them
      el.billPanel = document.getElementById('bill-panel');
      el.billContent = document.getElementById('bill-content');
    }

    const billContent = document.getElementById('bill-content');
    if (!billContent) return;

    const total = (bill.items || []).reduce((s, it) => s + (it.total || 0), 0);
    let html = `<div style="display:flex;justify-content:space-between;align-items:flex-start">` +
               `<div><strong>Order ${bill.order_id ? ('#' + bill.order_id) : ''}</strong>` +
               `<div style="color:#666;font-size:13px;margin-top:4px">by ${escapeHtml(bill.username)} on ${escapeHtml(bill.created_at)}</div>` +
               `</div></div>`;

    html += `<table class="bill-table" style="width:100%; margin-top:12px">`;
    html += `<thead><tr><th style="text-align:left">Item</th><th style="width:80px;text-align:right">Qty</th><th style="width:120px;text-align:right">Price</th><th style="width:120px;text-align:right">Total</th></tr></thead><tbody>`;
    (bill.items || []).forEach(it => {
      html += `<tr><td>${escapeHtml(it.name)}</td>` +
              `<td style="text-align:right">${it.quantity}</td>` +
              `<td style="text-align:right">${CURRENCY}${Number(it.price).toFixed(2)}</td>` +
              `<td style="text-align:right">${CURRENCY}${Number(it.total).toFixed(2)}</td></tr>`;
    });
    html += `</tbody>`;
    html += `<tfoot><tr><td colspan="3" style="text-align:right;font-weight:700">Subtotal</td><td style="text-align:right;font-weight:700">${CURRENCY}${Number(total).toFixed(2)}</td></tr></tfoot>`;
    html += `</table>`;

    billContent.innerHTML = html;

    // Wire up Back and Print buttons (they may already exist)
    const backBtn = document.getElementById('back-to-menu');
    const printBtn = document.getElementById('print-bill');

    if (backBtn) {
      backBtn.onclick = () => {
        if (typeof showPanel === 'function') showPanel('menu');
        // ensure cart area is visible again for cashier
        const cartAreaEl = document.getElementById('cart-area') || el.cartArea;
        if (cartAreaEl) cartAreaEl.classList.remove('hidden');
      };
    }

    if (printBtn) {
      printBtn.onclick = () => {
        const w = window.open('', '_blank', 'width=600,height=800');
        if (!w) return alert('Popup blocked; allow popups to print.');
        // build absolute href to your stylesheet
        const base = location.pathname.replace(/[^\/]*$/, '');
        const cssHref = location.origin + base + 'assets/css/style.css';
        w.document.write(`<!doctype html><html><head><title>Print Bill</title><link rel="stylesheet" href="${cssHref}"></head><body>`);
        w.document.write('<div style="padding:20px;">' + billContent.innerHTML + '</div>');
        w.document.write('</body></html>');
        w.document.close();
        w.focus();
        setTimeout(() => { w.print(); }, 500);
      };
    }
  }

  // NAV handling
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const view = btn.dataset.view;
      if (!view) return;
      if (view === 'menu') showPanel('menu');
      else if (view === 'manage') showPanel('manage');
      else if (view === 'reports' || view === 'history') showPanel('reports');
    });
  });

  function showPanel(name) {
    if (el.menuPanel) el.menuPanel.classList.add('hidden');
    if (el.managePanel) el.managePanel.classList.add('hidden');
    if (el.reportsPanel) el.reportsPanel.classList.add('hidden');
    if (el.billPanel) el.billPanel.classList.add('hidden');

    if (name === 'menu') {
      if (el.menuPanel) el.menuPanel.classList.remove('hidden');
      if (el.cartArea) el.cartArea.classList.remove('hidden');
      fetchCategories();
      fetchProducts();
    } else if (name === 'manage') {
      if (el.managePanel) el.managePanel.classList.remove('hidden');
      if (el.cartArea) el.cartArea.classList.add('hidden');
      fetchCategories();
      loadManageList();
    } else if (name === 'reports') {
      if (el.reportsPanel) el.reportsPanel.classList.remove('hidden');
      if (el.cartArea) el.cartArea.classList.add('hidden');
      if (el.reportsHeading) el.reportsHeading.textContent = isManager ? 'Reports' : 'History';
      loadReports();
    } else if (name === 'bill') {
      if (el.billPanel) el.billPanel.classList.remove('hidden');
      if (el.cartArea) el.cartArea.classList.add('hidden');
    }
  }

// REPLACE loadReports() with this manager-aware version
function loadReports() {
  if (!el.ordersList) return;
  // debug: show whether current user is manager
  console.log('loadReports() running — isManager =', !!isManager);

  fetch('../api/orders.php').then(r => {
    if (!r.ok) throw new Error('Failed to fetch orders');
    return r.json();
  }).then(data => {
    el.ordersList.innerHTML = '';

    const table = document.createElement('table');
    table.className = 'orders-table';

    // Build header — include "Order By" only for managers
    const thead = document.createElement('thead');
    let headerHtml = `<tr>
      <th>Order ID</th>
      <th>Order Date & Time</th>`;
    if (isManager) headerHtml += `<th>Order By</th>`;
    headerHtml += `<th>Orders</th>
      <th style="text-align:right">Total</th>
    </tr>`;
    thead.innerHTML = headerHtml;
    table.appendChild(thead);

    const tbody = document.createElement('tbody');

    (data || []).forEach(o => {
      const tr = document.createElement('tr');

      // Order ID
      const tdId = document.createElement('td');
      tdId.setAttribute('data-label', 'Order ID');
      tdId.innerHTML = `<strong>#${o.id}</strong>`;
      tr.appendChild(tdId);

      // Date/time
      const tdDate = document.createElement('td');
      tdDate.setAttribute('data-label', 'Order Date & Time');
      tdDate.textContent = o.created_at || o.created || '';
      tr.appendChild(tdDate);

      // Order By (manager only) - try several possible API keys
      if (isManager) {
        const tdBy = document.createElement('td');
        tdBy.setAttribute('data-label', 'Order By');
        tdBy.textContent = o.username || o.entered_by || o.user || o.created_by || '';
        tr.appendChild(tdBy);
      }

      // Orders column (qty × name @ price)
      const tdOrders = document.createElement('td');
      tdOrders.setAttribute('data-label', 'Orders');
      if (Array.isArray(o.items) && o.items.length) {
        const lines = o.items.map(it => {
          const nm = escapeHtml(it.name || it.product_name || '');
          const qty = Number(it.quantity || it.qty || 0);
          const p = (typeof it.price !== 'undefined') ? (CURRENCY + Number(it.price).toFixed(2)) : '';
          return `${qty} × ${nm} @ ${p}`;
        });
        tdOrders.innerHTML = lines.join('<br>');
      } else {
        tdOrders.textContent = '-';
      }
      tr.appendChild(tdOrders);

      // Total
      const tdTotal = document.createElement('td');
      tdTotal.setAttribute('data-label', 'Total');
      tdTotal.style.textAlign = 'right';
      tdTotal.textContent = (typeof o.total !== 'undefined') ? (CURRENCY + Number(o.total).toFixed(2)) : '';
      tr.appendChild(tdTotal);

      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    el.ordersList.appendChild(table);

    // debug: show first order object so we can confirm API shape if needed
    if ((data || []).length) console.log('sample order:', data[0]);
  }).catch(err => {
    console.error('Failed to load reports:', err);
    el.ordersList.innerHTML = '<div class="auth-msg">Failed to load orders.</div>';
  });
}  // initial view & data
  if (!isManager) showPanel('menu'); else showPanel('manage');
  fetchCategories();
  fetchProducts();

  // Ensure Add Staff modal password Show buttons work (bound once)
(function bindAddStaffShowButtons() {
  try {
    const buttons = document.querySelectorAll('#add-staff-modal .show-pw');
    if (!buttons || !buttons.length) return;
    buttons.forEach(btn => {
      if (btn.__pwBound) return;      // already bound — guard against duplicates
      btn.type = 'button';            // prevent accidental submit
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const targetId = btn.dataset && btn.dataset.target;
        const input = targetId ? document.getElementById(targetId) : null;
        if (!input) { console.warn('show-pw target not found:', targetId); return; }
        if (input.type === 'password') {
          input.type = 'text';
          btn.innerText = 'Hide';
        } else {
          input.type = 'password';
          btn.innerText = 'Show';
        }
      });
      btn.__pwBound = true;
    });
  } catch (err) {
    console.error('bindAddStaffShowButtons error', err);
  }
})();
// Bind Add Product image preview (idempotent)
(function bindAddProductPreview() {
  try {
    const inp = document.getElementById('add-product-image');
    const prev = document.getElementById('add-product-preview');
    if (!inp || inp.__previewBound) return;
    inp.addEventListener('change', (ev) => {
      const f = ev.target.files && ev.target.files[0];
      if (!f) { if (prev) prev.innerHTML = ''; return; }
      const fr = new FileReader();
      fr.onload = e => { if (prev) prev.innerHTML = `<img src="${e.target.result}" style="max-width:120px;max-height:80px;border-radius:4px">`; };
      fr.readAsDataURL(f);
    });
    inp.__previewBound = true;
  } catch (err) {
    console.error('bindAddProductPreview error', err);
  }
})();

// --- Manage Staff modal & list (add inside DOMContentLoaded) ---
(function bindManageStaffModal() {
  const openBtn = document.getElementById('open-manage-staff');
  const modal = document.getElementById('manage-staff-modal');
  const listContainer = document.getElementById('manage-staff-list');
  const closeBtn = document.getElementById('manage-staff-close');

  if (!openBtn || !modal || !listContainer) return;

  function renderStaffRows(items) {
    listContainer.innerHTML = '';
    if (!Array.isArray(items) || items.length === 0) {
      listContainer.innerHTML = '<div class="auth-msg">No staff accounts found.</div>';
      return;
    }

    const wrap = document.createElement('div');
    wrap.className = 'manage-list-wrap';
    items.forEach(u => {
      const row = document.createElement('div');
      row.className = 'manage-row';
      row.style.display = 'flex';
      row.style.alignItems = 'center';
      row.style.justifyContent = 'space-between';
      row.style.padding = '8px 0';
      row.style.borderBottom = '1px solid rgba(0,0,0,0.04)';

      const left = document.createElement('div');
      left.style.flex = '1';
      left.innerHTML = `<div style="font-weight:700">${escapeHtml(u.username || u.email || '')}</div>` +
                       `<div style="color:#666;font-size:13px">${escapeHtml(u.email || '')}</div>`;

      const actions = document.createElement('div');
      actions.style.display = 'flex';
      actions.style.gap = '8px';

      const del = document.createElement('button');
      del.className = 'btn';
      del.textContent = 'Delete';
      del.style.background = '#d9534f';

      del.addEventListener('click', () => {
        if (!confirm('Delete this staff account? This action is permanent.')) return;
        del.disabled = true;
        const fd = new FormData();
        fd.append('action', 'delete_staff');
        fd.append('id', u.id);

        fetch('../api/manage.php', { method: 'POST', body: fd })
          .then(r => r.json())
          .then(res => {
            del.disabled = false;
            if (res.ok) {
              // remove the row visually
              row.remove();
              // refresh other lists if needed
              try { if (typeof loadStaffList === 'function') loadStaffList(); } catch (e) {}
              try { if (typeof loadManageList === 'function') loadManageList(); } catch (e) {}
            } else {
              alert(res.error || 'Failed to delete staff');
            }
          })
          .catch(err => {
            del.disabled = false;
            console.error('Delete staff failed', err);
            alert('Failed to delete staff');
          });
      });

      actions.appendChild(del);
      row.appendChild(left);
      row.appendChild(actions);
      wrap.appendChild(row);
    });
    listContainer.appendChild(wrap);
  }

  // loadStaffList used both here and optionally elsewhere
  window.loadStaffList = function loadStaffList() {
    if (!listContainer) return;
    listContainer.innerHTML = '<div class="auth-msg">Loading...</div>';
    fetch('../api/manage.php?action=list_staff')
      .then(r => {
        if (!r.ok) throw new Error('Failed to fetch');
        return r.json();
      })
      .then(data => renderStaffRows(data || []))
      .catch(err => {
        console.error('Failed to load staff list', err);
        listContainer.innerHTML = '<div class="auth-msg">Failed to load staff list.</div>';
      });
  };

  // open modal handler
  openBtn.addEventListener('click', () => {
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    loadStaffList();
  });

  // close handlers
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      modal.classList.add('hidden');
      modal.setAttribute('aria-hidden', 'true');
    });
  }

  // overlay click closes modal
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.classList.add('hidden');
      modal.setAttribute('aria-hidden', 'true');
    }
  });
})();
});