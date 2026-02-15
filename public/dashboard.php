<?php
// public/dashboard.php - main POS UI after login (headings separated from scrollable bodies)
require_once __DIR__ . '/../include/db.php';
if (!isset($_SESSION['user'])) {
    header('Location: auth.php');
    exit;
}
$user = $_SESSION['user'];
$isManager = ($user['role'] === 'Manager');
?>
<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>POS Dashboard - <?php echo htmlspecialchars($user['username']); ?></title>
  <link rel="stylesheet" href="assets/css/style.css">
</head>
<body class="dashboard">
  <header class="topbar">
    <div class="brand">Cafe POS</div>
    <div class="user">Logged in as <?php echo htmlspecialchars($user['username']); ?> (<?php echo htmlspecialchars($user['role']); ?>)</div>
  </header>

  <main class="main-grid">
    <!-- CENTRAL PANEL: header region is sticky, body scrolls -->
    <section class="central-panel">
      <!-- MENU PANEL (visible to Cashier by default) -->
      <div id="menu-panel" class="panel-inner <?php echo $isManager ? 'hidden' : ''; ?>">
        <div class="panel-header">
          <div class="search-row">
            <input id="search" placeholder="Search product name..." />
            <button id="search-btn">Search</button>
          </div>
          <div id="categories" class="categories"></div>
        </div>
        <div class="panel-body">
          <div id="items" class="items-grid"></div>
        </div>
      </div>

      <!-- MANAGE PANEL (visible to Manager by default) -->
      <div id="manage-panel" class="panel-inner <?php echo $isManager ? '' : 'hidden'; ?>">
        <div class="panel-header" style="display:flex; align-items:center; justify-content:space-between; gap:12px;">
          <h3 style="margin:0">Manage Menu</h3>

          <!-- Action buttons (open modals) -->
          <div style="display:flex; gap:8px; align-items:center;">
            <button id="open-add-category" class="btn" style="background:#ff7f2a; padding:8px 12px;">Add category</button>
            <button id="open-add-product" class="btn" style="background:#4CAF50; padding:8px 12px;">Add product</button>
            <button id="open-delete-category" class="btn" style="background:#d9534f; padding:8px 12px;">Delete category</button>
            <button id="open-add-staff" class="btn" style="background:#5a9bf6; padding:8px 12px;">Add staff</button>
            <button id="open-manage-staff" class="btn" style="background:#6c5ce7; padding:8px 12px;">Manage staff</button>
          </div>
        </div>
        <div class="panel-body">
          <div id="manage-list" class="manage-list"></div>
        </div>
      </div>

      <!-- Edit modal (unchanged) -->
      <div id="edit-modal" class="modal-overlay hidden" aria-hidden="true">
        <div class="modal">
          <h3>Edit Product</h3>
          <form id="edit-product-form" enctype="multipart/form-data">
            <input type="hidden" name="id" id="edit-id">
            <label for="edit-name">Name</label>
            <input type="text" name="name" id="edit-name" required>
            <label for="edit-price">Price</label>
            <input type="number" step="0.01" min="0" name="price" id="edit-price" required>
            <label for="edit-category">Category</label>
            <select name="category_id" id="edit-category"></select>
            <label for="edit-image">Picture (leave empty to keep existing)</label>
            <input type="file" name="image" id="edit-image" accept="image/*">
            <div id="edit-preview" style="margin:8px 0"></div>
            <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:8px;">
              <button type="button" id="edit-cancel" class="btn" style="background:#ccc;color:#000">Cancel</button>
              <button type="submit" class="btn">Save changes</button>
            </div>
          </form>
        </div>
      </div>

      <!-- Add Category Modal (hidden by default) -->
      <div id="add-category-modal" class="modal-overlay hidden" aria-hidden="true">
        <div class="modal">
          <h3>Add Category</h3>
          <form id="add-category-form">
            <label for="category-name">Category name</label>
            <input type="text" name="name" id="category-name" required>
            <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:12px;">
              <button type="button" id="add-category-cancel" class="btn" style="background:#ccc;color:#000">Cancel</button>
              <button type="submit" class="btn">Add category</button>
            </div>
          </form>
        </div>
      </div>

      <!-- Add Product Modal (hidden by default) -->
<div id="add-product-modal" class="modal-overlay hidden" aria-hidden="true">
  <div class="modal">
    <h3>Add Product</h3>
    <form id="add-product-form" enctype="multipart/form-data" class="stacked-form">
      <div class="form-row">
        <label for="add-product-name">Product name</label>
        <input type="text" name="name" id="add-product-name" required class="input-medium" placeholder="e.g. Matcha Latte">
      </div>

      <div class="form-row">
        <label for="add-product-price">Price</label>
        <input type="number" name="price" id="add-product-price" step="0.01" min="0" required class="input-medium" placeholder="0.00">
      </div>

      <div class="form-row">
        <label for="product-category">Category</label>
        <select name="category_id" id="product-category" class="input-medium" required>
          <!-- options populated by JS populateManageCategorySelect() -->
        </select>
      </div>

      <div class="form-row">
        <label for="add-product-image">Picture</label>
        <input name="image" id="add-product-image" type="file" accept="image/*" class="input-medium-file">
        <div id="add-product-preview" style="margin-top:8px"></div>
      </div>

      <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:12px;">
        <button type="button" id="add-product-cancel" class="btn" style="background:#ccc;color:#000">Cancel</button>
        <button type="submit" class="btn" style="background:#ff7f2a">Add product</button>
      </div>
    </form>
  </div>
</div>

      <!-- Delete Category Modal (hidden by default) -->
      <div id="delete-category-modal" class="modal-overlay hidden" aria-hidden="true">
        <div class="modal">
          <h3>Delete Category</h3>
          <p style="color:#b00; font-weight:600;">Warning: Deleting a category will remove it from any products (products will keep no category).</p>
          <form id="delete-category-form">
            <label for="delete-category-select">Select category to delete</label>
            <select name="id" id="delete-category-select"></select>
            <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:12px;">
              <button type="button" id="delete-category-cancel" class="btn" style="background:#ccc;color:#000">Cancel</button>
              <button type="submit" class="btn" style="background:#d9534f">Delete</button>
            </div>
          </form>
        </div>
      </div>

      <!-- ADD STAFF Modal (manager only) -->
<div id="add-staff-modal" class="modal-overlay hidden" aria-hidden="true">
  <div class="modal">
    <h3>Add Staff (Cashier)</h3>
    <form id="add-staff-form" class="stacked-form" autocomplete="off">
      <div class="form-row">
        <label for="staff-email">Email</label>
        <input type="email" name="email" id="staff-email" required class="input-medium" placeholder="staff@example.com">
      </div>

      <div class="form-row">
        <label for="staff-username">Username</label>
        <input type="text" name="username" id="staff-username" required class="input-medium" placeholder="staff1">
      </div>

      <div class="form-row">
        <label for="staff-password">Password</label>
        <div class="pw-row">
          <input type="password" name="password" id="staff-password" required class="input-medium">
          <button type="button" class="show-pw" data-target="staff-password" aria-label="Show password">Show</button>
        </div>
      </div>

      <div class="form-row">
        <label for="staff-password-confirm">Confirm Password</label>
        <div class="pw-row">
          <input type="password" name="password_confirm" id="staff-password-confirm" required class="input-medium">
          <button type="button" class="show-pw" data-target="staff-password-confirm" aria-label="Show password confirmation">Show</button>
        </div>
      </div>

      <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:12px;">
        <button type="button" id="add-staff-cancel" class="btn" style="background:#ccc;color:#000">Cancel</button>
        <button type="submit" class="btn" style="background:#5a9bf6">Add staff</button>
      </div>
    </form>
  </div>
</div>

<!-- Manage Staff Modal (hidden by default) -->
<div id="manage-staff-modal" class="modal-overlay hidden" aria-hidden="true">
  <div class="modal">
    <h3>Manage Staff</h3>
    <div id="manage-staff-list" style="max-height:420px; overflow:auto; margin-top:8px;"></div>

    <div style="margin-top:12px; display:flex; gap:8px; justify-content:flex-end;">
      <button type="button" id="manage-staff-close" class="btn" style="background:#ccc;color:#000">Close</button>
    </div>
  </div>
</div>


      <!-- REPORTS / HISTORY PANEL (shared; content differs by server logic) -->
      <div id="reports-panel" class="panel-inner hidden">
        <div class="panel-header">
          <h3 id="reports-heading">Reports</h3>
        </div>
        <div class="panel-body">
          <div id="orders-list"></div>
        </div>
      </div>

      <!-- BILL PANEL -->
      <div id="bill-panel" class="panel-inner hidden">
        <div class="panel-header">
          <h3>Bill</h3>
        </div>
        <div class="panel-body">
          <div id="bill-content"><!-- bill HTML injected here by app.js --></div>

          <div style="margin-top:12px; display:flex; gap:8px; justify-content:flex-end;">
            <button id="back-to-menu" class="btn">Back to Menu</button>
            <button id="print-bill" class="btn">Print</button>
          </div>
        </div>
      </div>
    </section>

    <!-- CART: header fixed, body scrolls -->
    <aside class="cart-area" id="cart-area" <?php if ($isManager) echo 'style="display:none"'; ?>>
      <div class="cart-header">
        <h3>Cart</h3>
      </div>
      <div class="cart-body">
        <div id="cart-list" class="cart-list"></div>
      </div>
      <div class="cart-summary sticky-bottom">
        <div>Subtotal: Rs.<span id="subtotal">0.00</span></div>
        <button id="enter-order" class="btn">Enter order</button>
      </div>
    </aside>
  </main>

  <nav class="bottom-nav">
    <?php if ($isManager): ?>
      <button class="nav-btn" data-view="manage" title="Manage">⚙️</button>
      <button class="nav-btn" data-view="reports" title="Reports">📊</button>
    <?php else: ?>
      <button class="nav-btn" data-view="menu" title="Menu">☰</button>
      <button class="nav-btn" data-view="history" title="History">📜</button>
    <?php endif; ?>
    <a class="nav-btn" href="../api/auth_logout.php" title="Logout">⎋</a>
  </nav>

  <script>
    const CURRENT_USER = <?php echo json_encode($user); ?>;
  </script>

  <!-- Small script to open/close the various modals including Add Staff -->
  <script>
    document.addEventListener('DOMContentLoaded', () => {
      const openCatBtn = document.getElementById('open-add-category');
      const openProdBtn = document.getElementById('open-add-product');
      const openDelBtn = document.getElementById('open-delete-category');
      const openStaffBtn = document.getElementById('open-add-staff');

      const catModal = document.getElementById('add-category-modal');
      const prodModal = document.getElementById('add-product-modal');
      const delModal = document.getElementById('delete-category-modal');
      const staffModal = document.getElementById('add-staff-modal');

      const catCancel = document.getElementById('add-category-cancel');
      const prodCancel = document.getElementById('add-product-cancel');
      const delCancel = document.getElementById('delete-category-cancel');
      const staffCancel = document.getElementById('add-staff-cancel');

      if (openCatBtn && catModal) openCatBtn.addEventListener('click', () => {
        catModal.classList.remove('hidden');
        catModal.setAttribute('aria-hidden', 'false');
        const input = catModal.querySelector('input[name="name"]');
        if (input) input.focus();
      });

      if (openProdBtn && prodModal) openProdBtn.addEventListener('click', () => {
        prodModal.classList.remove('hidden');
        prodModal.setAttribute('aria-hidden', 'false');
        if (typeof fetchCategories === 'function') fetchCategories();
        const input = prodModal.querySelector('input[name="name"]');
        if (input) input.focus();
      });

      if (openDelBtn && delModal) openDelBtn.addEventListener('click', () => {
        delModal.classList.remove('hidden');
        delModal.setAttribute('aria-hidden', 'false');
        if (typeof fetchCategories === 'function') fetchCategories();
        const sel = delModal.querySelector('select[name="id"]');
        if (sel) sel.focus();
      });

      if (openStaffBtn && staffModal) openStaffBtn.addEventListener('click', () => {
        staffModal.classList.remove('hidden');
        staffModal.setAttribute('aria-hidden', 'false');
        const input = staffModal.querySelector('input[name="email"]');
        if (input) input.focus();
      });

      if (catCancel) catCancel.addEventListener('click', () => {
        if (catModal) { catModal.classList.add('hidden'); catModal.setAttribute('aria-hidden', 'true'); }
      });
      if (prodCancel) prodCancel.addEventListener('click', () => {
        if (prodModal) { prodModal.classList.add('hidden'); prodModal.setAttribute('aria-hidden', 'true'); }
      });
      if (delCancel) delCancel.addEventListener('click', () => {
        if (delModal) { delModal.classList.add('hidden'); delModal.setAttribute('aria-hidden', 'true'); }
      });
      if (staffCancel) staffCancel.addEventListener('click', () => {
        if (staffModal) { staffModal.classList.add('hidden'); staffModal.setAttribute('aria-hidden', 'true'); }
      });

      // close modal when clicking overlay background
      [catModal, prodModal, delModal, staffModal].forEach(modal => {
        if (!modal) return;
        modal.addEventListener('click', (e) => {
          if (e.target === modal) {
            modal.classList.add('hidden');
            modal.setAttribute('aria-hidden', 'true');
          }
        });
      });

      // show/hide password toggles in staff modal
      document.querySelectorAll('#add-staff-modal .show-pw').forEach(btn => btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.target);
        if (!target) return;
        if (target.type === 'password') { target.type = 'text'; btn.innerText = 'Hide'; } else { target.type = 'password'; btn.innerText = 'Show'; }
      }));

      // Small preview for add-product image input (so users see chosen image)
      const addImageInput = document.getElementById('add-product-image');
      const addPreview = document.getElementById('add-product-preview');
      if (addImageInput) {
        addImageInput.addEventListener('change', (ev) => {
          const f = ev.target.files[0];
          if (!f) { if (addPreview) addPreview.innerHTML = ''; return; }
          const fr = new FileReader();
          fr.onload = e => { if (addPreview) addPreview.innerHTML = `<img src="${e.target.result}" style="max-width:120px;max-height:80px;border-radius:4px">`; };
          fr.readAsDataURL(f);
        });
      }
    });
  </script>

  <script src="assets/js/app.js"></script>
</body>
</html>