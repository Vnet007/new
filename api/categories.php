<?php
// api/categories.php - GET returns categories. Manager-only POST would be handled via api/manage.php
require_once __DIR__ . '/../include/db.php';

$stmt = $pdo->query("SELECT id, name FROM categories ORDER BY id ASC");
$rows = $stmt->fetchAll();
header('Content-Type: application/json');
echo json_encode($rows);