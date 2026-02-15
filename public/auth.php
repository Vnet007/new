<?php
// public/auth.php - Login only. Signups are disabled; managers must add staff via the dashboard.
session_start();
if (isset($_SESSION['user'])) {
    header('Location: dashboard.php');
    exit;
}

// Read flash message (if any) and which tab to show, then clear it
$flash = $_SESSION['flash'] ?? '';
unset($_SESSION['flash'], $_SESSION['flash_tab']);
?>
<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>Cafe POS - Login</title>
  <link rel="stylesheet" href="assets/css/style.css">
  <style>
    /* Small inline styling for authentication messages */
    .auth-msg { margin-top:12px; color:#b00020; font-size:14px; }
    .notice { margin-top:8px; color:#333; font-size:14px; }
  </style>
</head>
<body class="auth-page">
  <div class="auth-container">
    <div class="auth-card">
      <h2>Welcome to Cafe POS</h2>

      <div class="tabs">
        <button id="tab-login" class="tab active">Login</button>
      </div>

      <div id="login-form" class="form" style="display: block;">
        <form action="../api/auth_login.php" method="post" id="form-login">
          <label>Email or Username</label>
          <input type="text" name="login" required>

          <label>Password</label>
          <div class="pw-row">
            <input type="password" name="password" id="login-password" required>
            <button type="button" class="show-pw" data-target="login-password">Show</button>
          </div>

          <button type="submit" class="btn">Login</button>
        </form>

        <div class="notice">
          Signups are disabled. Only the manager can create staff accounts via the dashboard.
        </div>
      </div>

      <div id="auth-msg" class="auth-msg"><?php if ($flash) echo htmlspecialchars($flash); ?></div>
    </div>
  </div>

  <script src="assets/js/app.js"></script>
</body>
</html>