<?php
// api/auth_login.php
require_once __DIR__ . '/../include/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit;
}

$login = trim($_POST['login'] ?? '');
$password = $_POST['password'] ?? '';

if (!$login || !$password) {
    $_SESSION['flash'] = "Fill credentials.";
    $_SESSION['flash_tab'] = 'login';
    header('Location: ../public/auth.php');
    exit;
}

$stmt = $pdo->prepare("SELECT id, email, username, password_hash, role FROM users WHERE email = ? OR username = ?");
$stmt->execute([$login, $login]);
$user = $stmt->fetch();
if (!$user || !password_verify($password, $user['password_hash'])) {
    // invalid credentials: set flash and ensure login tab is shown
    $_SESSION['flash'] = "Invalid credentials.";
    $_SESSION['flash_tab'] = 'login';
    header('Location: ../public/auth.php');
    exit;
}

// Successful login: regenerate session id and set user
session_regenerate_id(true);
$_SESSION['user'] = [
    'id' => $user['id'],
    'email' => $user['email'],
    'username' => $user['username'],
    'role' => $user['role']
];

// Clear any flash messages
unset($_SESSION['flash'], $_SESSION['flash_tab']);

header('Location: ../public/dashboard.php');
exit;
?>