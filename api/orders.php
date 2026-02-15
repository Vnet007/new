<?php
// api/orders.php - create order (POST) or list orders (GET)
require_once __DIR__ . '/../include/db.php';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!isset($_SESSION['user'])) {
        http_response_code(403);
        echo json_encode(['error' => 'Not authenticated']);
        exit;
    }

    $payload = json_decode(file_get_contents('php://input'), true);
    $items = $payload['items'] ?? [];
    if (!$items || !is_array($items)) {
        http_response_code(400);
        echo json_encode(['error' => 'No items']);
        exit;
    }

    // calculate total and validate
    $total = 0;
    foreach ($items as $it) {
        $pid = intval($it['product_id']);
        $qty = intval($it['quantity']);
        if ($pid <= 0 || $qty <= 0) continue;
        $stmt = $pdo->prepare("SELECT price FROM products WHERE id = ?");
        $stmt->execute([$pid]);
        $p = $stmt->fetch();
        if (!$p) continue;
        $total += floatval($p['price']) * $qty;
    }

    // create order
    $pdo->beginTransaction();
    $stmt = $pdo->prepare("INSERT INTO orders (user_id, total) VALUES (?, ?)");
    $stmt->execute([$_SESSION['user']['id'], $total]);
    $orderId = $pdo->lastInsertId();

    $stmtItem = $pdo->prepare("INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)");
    foreach ($items as $it) {
        $pid = intval($it['product_id']);
        $qty = intval($it['quantity']);
        if ($pid <= 0 || $qty <= 0) continue;
        $stmt = $pdo->prepare("SELECT price FROM products WHERE id = ?");
        $stmt->execute([$pid]);
        $p = $stmt->fetch();
        if (!$p) continue;
        $price = floatval($p['price']);
        $stmtItem->execute([$orderId, $pid, $qty, $price]);
    }
    $pdo->commit();

    echo json_encode(['ok' => true, 'order_id' => $orderId]);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    // list the last 200 orders. Managers see all; cashiers see their own
    $params = [];
    if ($_SESSION['user']['role'] === 'Manager') {
        $stmt = $pdo->query("SELECT o.*, u.username FROM orders o JOIN users u ON o.user_id = u.id ORDER BY o.created_at DESC LIMIT 200");
    } else {
        $stmt = $pdo->prepare("SELECT o.*, u.username FROM orders o JOIN users u ON o.user_id = u.id WHERE o.user_id = ? ORDER BY o.created_at DESC LIMIT 200");
        $stmt->execute([$_SESSION['user']['id']]);
    }
    $orders = $stmt->fetchAll();
    // fetch items per order
    foreach ($orders as &$order) {
        $stmt = $pdo->prepare("SELECT oi.*, p.name FROM order_items oi JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?");
        $stmt->execute([$order['id']]);
        $order['items'] = $stmt->fetchAll();
    }
    header('Content-Type: application/json');
    echo json_encode($orders);
    exit;
}

http_response_code(405);