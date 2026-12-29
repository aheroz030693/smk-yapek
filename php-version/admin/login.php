<?php
require_once __DIR__ . '/../config.php';

$error = '';
$notice = $_SESSION['auth_notice'] ?? '';
unset($_SESSION['auth_notice']);

if (isset($_SESSION['admin_logged_in']) && $_SESSION['admin_logged_in'] === true) {
    header("Location: index.php");
    exit;
}

function generate_login_captcha(): array {
    $a = random_int(12, 45);
    $b = random_int(3, 18);
    if (random_int(0, 1) === 1 && $a > $b) {
        $_SESSION['login_captcha_answer'] = (string) ($a - $b);
        $_SESSION['login_captcha_question'] = "{$a} − {$b} = ?";
    } else {
        $_SESSION['login_captcha_answer'] = (string) ($a + $b);
        $_SESSION['login_captcha_question'] = "{$a} + {$b} = ?";
    }
    return [
        'question' => $_SESSION['login_captcha_question'],
        'answer' => $_SESSION['login_captcha_answer'],
    ];
}

if (empty($_SESSION['login_captcha_question']) || empty($_SESSION['login_captcha_answer'])) {
    generate_login_captcha();
}

$client_ip = get_client_ip();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $identifier = trim((string) ($_POST['username'] ?? ''));
    $password = (string) ($_POST['password'] ?? '');
    $captcha_input = trim((string) ($_POST['captcha_answer'] ?? ''));
    $expected_captcha = (string) ($_SESSION['login_captcha_answer'] ?? '');
    $rate_key = 'admin_login_' . $client_ip . '_' . strtolower($identifier);
    $ip_rate_key = 'admin_login_ip_' . $client_ip;

    if (!verify_csrf_token()) {
        security_log_event('CSRF_BLOCKED', 'Token CSRF tidak valid pada halaman login.');
        $error = 'Sesi formulir tidak valid atau telah kedaluwarsa. Muat ulang halaman dan coba lagi.';
        generate_login_captcha();
    } elseif (!verify_honeypot()) {
        security_log_event('BOT_LOGIN_BLOCKED', 'Honeypot terisi pada login admin.');
        $error = 'Permintaan tidak valid.';
        generate_login_captcha();
    } else {
        $user_limit = check_rate_limit($rate_key, MAX_LOGIN_ATTEMPTS, LOGIN_LOCKOUT_SECONDS);
        $ip_limit = check_rate_limit($ip_rate_key, MAX_LOGIN_ATTEMPTS * 2, LOGIN_LOCKOUT_SECONDS);

        if ($user_limit['blocked'] || $ip_limit['blocked']) {
            $wait_sec = max($user_limit['remaining_seconds'], $ip_limit['remaining_seconds']);
            $wait_min = (int) ceil($wait_sec / 60);
            security_log_event('LOGIN_LOCKOUT', "Akun/IP terkunci sementara untuk akun={$identifier}");
            $error = "Terlalu banyak percobaan login gagal. Akun dikunci sementara selama {$wait_min} menit demi keamanan.";
            generate_login_captcha();
        } elseif ($identifier === '' || $password === '') {
            $error = 'Email/username dan kata sandi wajib diisi.';
            generate_login_captcha();
        } elseif ($expected_captcha === '' || !hash_equals($expected_captcha, $captcha_input)) {
            security_log_event('CAPTCHA_FAILED', "CAPTCHA gagal untuk akun={$identifier}");
            $error = 'Jawaban verifikasi keamanan (CAPTCHA) tidak sesuai.';
            generate_login_captcha();
        } elseif (!isset($pdo) || !$pdo) {
            $error = 'Database belum terhubung. Impor database.sql terlebih dahulu sebelum login administrator.';
            generate_login_captcha();
        } else {
            try {
                // Login menggunakan username atau email terhadap daftar akun users_admin
                $stmt = $pdo->prepare("
                    SELECT id, username, email, name, role, department, status, permissions_json, password
                    FROM users_admin
                    WHERE username = ? OR email = ?
                    LIMIT 1
                ");
                $stmt->execute([$identifier, $identifier]);
                $user = $stmt->fetch(PDO::FETCH_ASSOC);

                if ($user && !empty($user['password']) && password_verify($password, $user['password'])) {
                    if (($user['status'] ?? 'active') === 'inactive') {
                        security_log_event('INACTIVE_LOGIN_BLOCKED', "Akun nonaktif mencoba login: {$user['username']}");
                        $error = 'Akun admin ini sedang berstatus Nonaktif. Hubungi Super Admin CMS.';
                        generate_login_captcha();
                    } else {
                        clear_rate_limit($rate_key);
                        session_regenerate_id(true);
                        unset($_SESSION['login_captcha_answer'], $_SESSION['login_captcha_question']);

                        $_SESSION['admin_logged_in'] = true;
                        $_SESSION['admin_id'] = (int) $user['id'];
                        $_SESSION['admin_user'] = $user['username'];
                        $_SESSION['admin_email'] = $user['email'] ?? '';
                        $_SESSION['admin_name'] = $user['name'] ?? 'Administrator';
                        $_SESSION['admin_role'] = $user['role'] ?? 'Super Admin';
                        $_SESSION['admin_permissions'] = json_decode((string) ($user['permissions_json'] ?? '[]'), true) ?: [];
                        $_SESSION['last_activity'] = time();
                        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));

                        // Perbarui catatan waktu login terakhir
                        try {
                            $stmt_upd = $pdo->prepare("UPDATE users_admin SET last_login = ? WHERE id = ?");
                            $stmt_upd->execute([date('d M Y, H:i') . ' WIB', (int) $user['id']]);
                        } catch (Throwable $ignore) {
                            // Abaikan bila kolom tidak tersedia pada skema lama
                        }

                        security_log_event('LOGIN_SUCCESS', "Login admin berhasil untuk akun={$user['username']} ({$user['role']})");
                        header("Location: index.php");
                        exit;
                    }
                } else {
                    record_rate_limit_hit($rate_key, LOGIN_LOCKOUT_SECONDS);
                    record_rate_limit_hit($ip_rate_key, LOGIN_LOCKOUT_SECONDS);
                    security_log_event('LOGIN_FAILED', "Login admin gagal untuk akun={$identifier}");
                    $error = 'Email/username atau kata sandi tidak sesuai.';
                    generate_login_captcha();
                }
            } catch (Throwable $e) {
                security_log_event('LOGIN_ERROR', 'Kesalahan query autentikasi.');
                $error = 'Terjadi kendala saat memverifikasi akun. Hubungi operator server.';
                generate_login_captcha();
            }
        }
    }
}

$captcha_question = (string) ($_SESSION['login_captcha_question'] ?? '');
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Login Administrator - SMK YAPEK GOMBONG</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <style> body { font-family: 'Plus Jakarta Sans', sans-serif; } </style>
</head>
<body class="bg-slate-900 min-h-screen flex items-center justify-center p-4">

    <div class="max-w-md w-full bg-slate-800 border border-slate-700 rounded-3xl p-8 shadow-2xl text-white space-y-6">
        <div class="text-center space-y-2">
            <div class="w-16 h-16 bg-blue-600/20 border border-blue-500/30 rounded-2xl mx-auto flex items-center justify-center text-2xl font-black text-amber-400">
                🔒
            </div>
            <span class="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-400/20 text-amber-300 border border-amber-400/40">
                Portal Backend Admin CMS
            </span>
            <h1 class="text-2xl font-black">Login Administrator</h1>
            <p class="text-xs text-slate-400">Terhubung ke daftar akun <code>users_admin</code> dengan CSRF, CAPTCHA, Rate Limit &amp; <code>password_verify()</code></p>
        </div>

        <?php if (!empty($notice)): ?>
            <div class="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs font-semibold">
                <?= htmlspecialchars($notice, ENT_QUOTES, 'UTF-8') ?>
            </div>
        <?php endif; ?>

        <?php if (!empty($error)): ?>
            <div class="p-3.5 rounded-xl bg-rose-500/20 border border-rose-500/50 text-rose-300 text-xs font-semibold">
                <?= htmlspecialchars($error, ENT_QUOTES, 'UTF-8') ?>
            </div>
        <?php endif; ?>

        <form method="POST" action="login.php" class="space-y-4" autocomplete="off">
            <?= csrf_field() ?>
            <!-- Honeypot anti-bot -->
            <div style="position:absolute;left:-9999px;" aria-hidden="true">
                <input type="text" name="website_url" tabindex="-1" autocomplete="off">
            </div>

            <div>
                <label class="block text-xs font-bold text-slate-300 mb-1">Username atau Email Admin</label>
                <input type="text" name="username" required maxlength="150" placeholder="Masukkan username atau email admin" class="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:ring-2 focus:ring-amber-500 focus:outline-none">
            </div>

            <div>
                <label class="block text-xs font-bold text-slate-300 mb-1">Kata Sandi</label>
                <div class="relative">
                    <input id="pwdInput" type="password" name="password" required maxlength="128" placeholder="Masukkan kata sandi" class="w-full px-4 pr-16 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:ring-2 focus:ring-amber-500 focus:outline-none">
                    <button type="button" onclick="togglePwd()" class="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-amber-400">Lihat</button>
                </div>
            </div>

            <div class="p-3 rounded-xl bg-slate-900/80 border border-slate-700 space-y-2">
                <div class="text-[11px] font-bold text-slate-300">Verifikasi Keamanan (Anti-Bot)</div>
                <div class="flex items-center gap-2">
                    <span class="px-3 py-2 rounded-lg bg-[#0F4374] text-amber-300 font-mono font-black text-sm select-none"><?= htmlspecialchars($captcha_question, ENT_QUOTES, 'UTF-8') ?></span>
                    <input type="text" inputmode="numeric" name="captcha_answer" required maxlength="4" placeholder="Hasil angka" class="flex-1 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm font-mono text-white focus:ring-2 focus:ring-amber-500 focus:outline-none">
                </div>
            </div>

            <button type="submit" class="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold text-sm shadow-lg transition">
                Masuk ke Dashboard Admin
            </button>
        </form>

        <div class="grid grid-cols-3 gap-2 text-center text-[10px] font-bold text-slate-400 pt-2">
            <div class="p-2 rounded-xl bg-slate-900/70 border border-slate-700/60">
                <div class="text-amber-400">5× Gagal</div><div>Lockout 15m</div>
            </div>
            <div class="p-2 rounded-xl bg-slate-900/70 border border-slate-700/60">
                <div class="text-emerald-400">Bcrypt</div><div>Hash Sandi</div>
            </div>
            <div class="p-2 rounded-xl bg-slate-900/70 border border-slate-700/60">
                <div class="text-sky-400">CSRF + Log</div><div>Anti-Bot</div>
            </div>
        </div>

        <div class="pt-4 border-t border-slate-700/60 text-center text-xs text-slate-400 space-y-2">
            <p class="text-[11px]">Ganti kata sandi bawaan di tabel <code>users_admin</code> menggunakan <code>password_hash()</code> sebelum dipublikasikan.</p>
            <a href="../index.php" class="text-amber-400 hover:underline inline-block font-semibold">← Kembali ke Beranda</a>
        </div>
    </div>

    <script>
        function togglePwd() {
            const el = document.getElementById('pwdInput');
            el.type = el.type === 'password' ? 'text' : 'password';
        }
    </script>
</body>
</html>
