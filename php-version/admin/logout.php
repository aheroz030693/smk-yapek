<?php
require_once __DIR__ . '/../config.php';
if (isset($_SESSION['admin_user'])) {
    security_log_event('LOGOUT', 'Admin keluar: ' . $_SESSION['admin_user']);
}
destroy_secure_session();
header("Location: login.php");
exit;
