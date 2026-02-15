<?php
// api/products.php - returns products and supports basic queries
require_once __DIR__ . '/../include/db.php';
header('Content-Type: application/json');

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    // optional filters: q (search), category_id (number)
    $q = trim($_GET['q'] ?? '');
    // Accept category_id when provided; treat empty as null
    $category_id = isset($_GET['category_id']) && $_GET['category_id'] !== '' && is_numeric($_GET['category_id'])
        ? intval($_GET['category_id'])
        : null;

    $sql = "SELECT p.*, c.name AS category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id";
    $clauses = [];
    $params = [];

    // always return only active products
    $clauses[] = "p.active = 1";

    if ($q !== '') {
        $clauses[] = "p.name LIKE ?";
        $params[] = "%$q%";
    }

    // Apply category filter if category_id was provided (no special-case for id=1)
    if ($category_id !== null) {
        $clauses[] = "p.category_id = ?";
        $params[] = $category_id;
    }

    if ($clauses) $sql .= " WHERE " . implode(" AND ", $clauses);
    $sql .= " ORDER BY p.created_at DESC LIMIT 500";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();
    echo json_encode($rows);
    exit;
}
http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);