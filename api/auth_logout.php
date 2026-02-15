<?php
// api/auth_logout.php
// Properly clear session data and delete session cookie, then redirect to login page.

require_once __DIR__ . '/../include/db.php';

// Ensure session is active (include/db.php starts session)
$_SESSION = [];

// Remove session cookie if set
if (ini_get('session.use_cookies')) {
    $params = session_get_cookie_params();
    setcookie(session_name(), '', time() - 42000,
        $params['path'], $params['domain'],
        $params['secure'], $params['httponly']
    );
}

// Destroy the session
session_destroy();

// Redirect back to auth page
header('Location: ../public/auth.php');
exit;
?>