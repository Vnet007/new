<?php
// api/auth_signup.php - Signups disabled. Only the manager may add staff via the dashboard.
require_once __DIR__ . '/../include/db.php';

// Only accept POST for legacy reasons — but block all signups
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit;
}

// Set a user-friendly flash message and redirect back to the login page
$_SESSION['flash'] = "Signups are disabled. Please contact the manager to create an account.";
// Ensure the flash_tab points to login
$_SESSION['flash_tab'] = 'login';

// Redirect back to the login page
header('Location: ../public/auth.php');
exit;
?>