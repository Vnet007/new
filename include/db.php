<?php
// include/db.php - DB connection + secure session initialization.
//
// Notes:
// - Keeps DB connection behavior (update credentials or move to env later).
// - Sets secure session cookie params before session_start().
// - Implements inactivity timeout (SESSION_LIFETIME seconds).
// - Regenerates session id periodically to mitigate fixation.
// - On timeout, the session is destroyed and a fresh session started.

$DB_HOST = '127.0.0.1';
$DB_NAME = 'pos';
$DB_USER = 'root';
$DB_PASS = 'pASSWORD';

try {
    $pdo = new PDO("mysql:host=$DB_HOST;dbname=$DB_NAME;charset=utf8mb4", $DB_USER, $DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
} catch (PDOException $e) {
    // Avoid leaking DB details in production. Print generic message.
    http_response_code(500);
    echo "Database connection failed.";
    error_log("DB connection error: " . $e->getMessage());
    exit;
}

// --- Secure session setup ---

// Determine whether cookie should be marked secure
$secureFlag = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ||
              (isset($_SERVER['SERVER_PORT']) && intval($_SERVER['SERVER_PORT']) === 443);

// Session lifetime (in seconds) for inactivity timeout.
// 1800 = 30 minutes. You may change this or set via environment var later.
$SESSION_LIFETIME = getenv('SESSION_LIFETIME') ? intval(getenv('SESSION_LIFETIME')) : 1800;

// Set cookie params BEFORE session_start()
$cookieParams = [
    'lifetime' => 0, // 0 = until browser close; session inactivity is enforced server-side
    'path'     => '/',
    'domain'   => $_SERVER['HTTP_HOST'] ?? '',
    'secure'   => $secureFlag,
    'httponly' => true,
    'samesite' => 'Lax' // Lax is a reasonable default for most web apps; change to 'Strict' if desired
];

// PHP >= 7.3 supports passing an array to session_set_cookie_params
if (PHP_VERSION_ID >= 70300) {
    session_set_cookie_params($cookieParams);
} else {
    session_set_cookie_params(
        $cookieParams['lifetime'],
        $cookieParams['path'] . '; samesite=' . $cookieParams['samesite'],
        $cookieParams['domain'],
        $cookieParams['secure'],
        $cookieParams['httponly']
    );
}

// Ensure a session is started
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// Inactivity timeout: if last_activity older than SESSION_LIFETIME => expire session
if (isset($_SESSION['last_activity']) && (time() - intval($_SESSION['last_activity'])) > $SESSION_LIFETIME) {
    // Clear session data
    $_SESSION = [];

    // Clear cookie on client
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000,
            $params['path'], $params['domain'],
            $params['secure'], $params['httponly']
        );
    }

    // Destroy and start a new session
    session_destroy();
    session_start();
}

// Update last activity timestamp
$_SESSION['last_activity'] = time();

// Regenerate session id periodically (e.g., every 5 minutes) to reduce fixation risk.
// Use a created timestamp to determine frequency.
$REGEN_PERIOD = 300; // seconds (5 minutes)
if (!isset($_SESSION['created'])) {
    $_SESSION['created'] = time();
} else if (time() - intval($_SESSION['created']) > $REGEN_PERIOD) {
    session_regenerate_id(true);
    $_SESSION['created'] = time();
}
?>