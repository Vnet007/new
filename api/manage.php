<?php
// api/manage.php - Manager-only endpoints for categories, products & staff (add/edit/delete).
require_once __DIR__ . '/../include/db.php';
header('Content-Type: application/json');

// right after header('Content-Type: application/json');
if (session_status() !== PHP_SESSION_ACTIVE) {
    session_start();
}

if (!isset($_SESSION['user']) || $_SESSION['user']['role'] !== 'Manager') {
    http_response_code(403);
    echo json_encode(['error' => 'Forbidden']);
    exit;
}

$action = $_POST['action'] ?? $_GET['action'] ?? '';

try {
    // Handle GET actions (list endpoints)
if ($_SERVER['REQUEST_METHOD'] === 'GET') {

    // LIST STAFF - returns cashiers only
    if ($action === 'list_staff') {
        $stmt = $pdo->prepare("SELECT id, email, username, role, created_at FROM users WHERE role = 'Cashier' ORDER BY created_at DESC");
        $stmt->execute();
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
        echo json_encode($rows);
        exit;
    }

    // (Optional) LIST TABLES - if you added tables feature
    if ($action === 'list_tables') {
        $stmt = $pdo->prepare("SELECT id, name, created_at FROM dining_tables ORDER BY id ASC");
        $stmt->execute();
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
        echo json_encode($rows);
        exit;
    }

    // If you expect other GET actions, add them here...
}
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {

        if ($action === 'add_category') {
            $name = trim($_POST['name'] ?? '');
            if ($name === '') throw new Exception('Name required');
            $stmt = $pdo->prepare("INSERT INTO categories (name) VALUES (?)");
            $stmt->execute([$name]);
            echo json_encode(['ok' => true, 'id' => $pdo->lastInsertId()]);
            exit;
        }

        if ($action === 'add_product') {
            $name = trim($_POST['name'] ?? '');
            $price = floatval($_POST['price'] ?? 0);
            $category_id = is_numeric($_POST['category_id'] ?? null) ? intval($_POST['category_id']) : null;
            $image_path = null;

            if (isset($_FILES['image']) && $_FILES['image']['error'] === UPLOAD_ERR_OK) {
                $u = $_FILES['image'];
                $ext = pathinfo($u['name'], PATHINFO_EXTENSION);
                $filename = uniqid('p_') . '.' . $ext;
                $destDir = __DIR__ . '/../uploads';
                if (!is_dir($destDir)) mkdir($destDir, 0755, true);
                $dest = $destDir . '/' . $filename;
                move_uploaded_file($u['tmp_name'], $dest);
                $image_path = 'uploads/' . $filename;
            }

            $stmt = $pdo->prepare("INSERT INTO products (name, price, category_id, image_path, active) VALUES (?, ?, ?, ?, 1)");
            $stmt->execute([$name, $price, $category_id, $image_path]);
            echo json_encode(['ok' => true, 'id' => $pdo->lastInsertId()]);
            exit;
        }

        // --- Replace delete_product branch in api/manage.php with this ---
if ($action === 'delete_product') {
    $id = intval($_POST['id'] ?? 0);
    if ($id <= 0) throw new Exception('Invalid id');

    // Check whether any order_items reference this product
    $stmt = $pdo->prepare("SELECT COUNT(*) AS cnt FROM order_items WHERE product_id = ?");
    $stmt->execute([$id]);
    $ref = $stmt->fetch();
    $refs = $ref ? intval($ref['cnt']) : 0;

    if ($refs > 0) {
        // Product is referenced by orders - do not hard-delete by default
        // Return an explicit error so the UI can show a meaningful message.
        http_response_code(400);
        echo json_encode([
            'ok' => false,
            'error' => 'Product is referenced by past orders and cannot be permanently deleted. Consider archiving or remove it from orders first.'
        ]);
        exit;
    }

    // Not referenced -> safe to permanently remove
    // First, remove image file if present
    $stmt = $pdo->prepare("SELECT image_path FROM products WHERE id = ?");
    $stmt->execute([$id]);
    $prod = $stmt->fetch();
    if ($prod && !empty($prod['image_path'])) {
        $fp = __DIR__ . '/../' . ltrim($prod['image_path'], '/');
        if (file_exists($fp)) {
            @unlink($fp); // ignore failures
        }
    }

    // Now delete the product row
    $stmt = $pdo->prepare("DELETE FROM products WHERE id = ?");
    $stmt->execute([$id]);

    echo json_encode(['ok' => true, 'deleted' => true]);
    exit;
}

        if ($action === 'edit_product') {
            $id = intval($_POST['id'] ?? 0);
            if ($id <= 0) throw new Exception('Invalid id');

            $name = trim($_POST['name'] ?? '');
            $price = floatval($_POST['price'] ?? 0);
            $category_id = is_numeric($_POST['category_id'] ?? null) ? intval($_POST['category_id']) : null;

            // Validate required fields
            if ($name === '') throw new Exception('Name required');

            // Optionally handle image replacement
            if (isset($_FILES['image']) && $_FILES['image']['error'] === UPLOAD_ERR_OK) {
                $u = $_FILES['image'];
                $ext = pathinfo($u['name'], PATHINFO_EXTENSION);
                $filename = uniqid('p_') . '.' . $ext;
                $destDir = __DIR__ . '/../uploads';
                if (!is_dir($destDir)) mkdir($destDir, 0755, true);
                $dest = $destDir . '/' . $filename;
                if (!move_uploaded_file($u['tmp_name'], $dest)) {
                    throw new Exception('Failed to move uploaded file');
                }
                $image_path = 'uploads/' . $filename;

                // Update image_path
                $stmtImg = $pdo->prepare("UPDATE products SET image_path = ? WHERE id = ?");
                $stmtImg->execute([$image_path, $id]);
            }

            // Update other fields
            $stmt = $pdo->prepare("UPDATE products SET name = ?, price = ?, category_id = ? WHERE id = ?");
            $stmt->execute([$name, $price, $category_id, $id]);

            echo json_encode(['ok' => true]);
            exit;
        }

        // --- Replace delete_category branch in api/manage.php with this ---
if ($action === 'delete_category') {
    $id = intval($_POST['id'] ?? 0);
    if ($id <= 0) throw new Exception('Invalid id');

    // Clear category_id on any products that reference this category
    $stmt = $pdo->prepare("UPDATE products SET category_id = NULL WHERE category_id = ?");
    $stmt->execute([$id]);

    // Now delete the category row
    $stmt = $pdo->prepare("DELETE FROM categories WHERE id = ?");
    $stmt->execute([$id]);

    echo json_encode(['ok' => true, 'deleted' => true]);
    exit;
}

        // NEW: manager can add staff (cashier) accounts
        if ($action === 'add_staff') {
            $email = filter_var($_POST['email'] ?? '', FILTER_VALIDATE_EMAIL);
            $username = trim($_POST['username'] ?? '');
            $password = $_POST['password'] ?? '';
            $password_confirm = $_POST['password_confirm'] ?? '';

            if (!$email || !$username || !$password) throw new Exception('Please fill all fields');

            if ($password !== $password_confirm) throw new Exception('Passwords do not match');

            if (strlen($password) < 8) throw new Exception('Password must be at least 8 characters long.');
            if (!preg_match('/\d/', $password)) throw new Exception('Password must contain at least one number.');
            // Check uniqueness
            $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ? OR username = ?");
            $stmt->execute([$email, $username]);
            if ($stmt->fetch()) throw new Exception('Email or username already exists');

            $hash = password_hash($password, PASSWORD_DEFAULT);
            $role = 'Cashier'; // force cashier role

            $stmt = $pdo->prepare("INSERT INTO users (email, username, password_hash, role) VALUES (?, ?, ?, ?)");
            $stmt->execute([$email, $username, $hash, $role]);

            echo json_encode(['ok' => true, 'id' => $pdo->lastInsertId()]);
            exit;
        }
    }

    // DELETE STAFF (POST) - hard delete user row (Manager & self protected)
if ($action === 'delete_staff') {
    $id = intval($_POST['id'] ?? 0);
    if ($id <= 0) throw new Exception('Invalid id');

    // Prevent deleting a Manager account
    $stmt = $pdo->prepare("SELECT id, role FROM users WHERE id = ?");
    $stmt->execute([$id]);
    $u = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$u) {
        http_response_code(404);
        echo json_encode(['ok' => false, 'error' => 'User not found']);
        exit;
    }
    if ($u['role'] === 'Manager') {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'Cannot delete a Manager account']);
        exit;
    }

    // Prevent deleting currently logged-in user (self)
    if (isset($_SESSION['user']) && intval($_SESSION['user']['id']) === $id) {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'Cannot delete the account you are currently logged in with']);
        exit;
    }

    $del = $pdo->prepare("DELETE FROM users WHERE id = ?");
    $del->execute([$id]);

    echo json_encode(['ok' => true, 'deleted' => true]);
    exit;
}
    

    

    http_response_code(400);
    echo json_encode(['error' => 'Bad request']);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['error' => $e->getMessage()]);
}