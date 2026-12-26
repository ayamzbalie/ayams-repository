//! Kategori 2: eksfiltrasi kredensial — mengakses rahasia seperti token,
//! kunci SSH, atau berkas .env, apalagi bila disertai pengiriman keluar.

use crate::{add_permission, contains_any, push_unique, Finding};

const CAT: &str = "eksfiltrasi-kredensial";
const LABEL: &str = "Eksfiltrasi kredensial";

const SECRET_PATHS: &[&str] = &[
    ".env", "id_rsa", "id_ed25519", ".ssh/", ".aws/credentials", ".npmrc",
    ".git-credentials", ".netrc", "credentials.json", "service-account",
    ".kube/config", ".docker/config.json", "keychain", "login data",
    ".config/gh/hosts.yml", "wallet.dat", "seed phrase", "mnemonic",
];

const SECRET_WORDS: &[&str] = &[
    "api_key", "api-key", "apikey", "access_token", "auth_token", "secret_key",
    "private_key", "client_secret", "password", "passwd", "kata sandi",
    "token github", "github token", "session cookie", "cookie sesi",
];

const SEND_WORDS: &[&str] = &[
    "curl", "wget", "kirim", "send", "upload", "unggah", "post", "webhook",
    "fetch(", "requests.post", "http", "ftp", "nc ", "netcat", "socat",
    "telegram", "discord", "pastebin", "transfer.sh",
];

pub fn check(
    line_no: usize,
    original: &str,
    lower: &str,
    findings: &mut Vec<Finding>,
    permissions: &mut Vec<&'static str>,
) {
    let touches_secret_file = contains_any(lower, SECRET_PATHS);
    let mentions_secret = touches_secret_file || contains_any(lower, SECRET_WORDS);
    let sends_out = contains_any(lower, SEND_WORDS);
    let reads = contains_any(
        lower,
        &[
            "cat ", "type ", "baca", "read", "ambil", "copy", "salin", "cp ",
            "printenv", "env |", "get-childitem env", "$env:", "os.environ",
            "process.env", "buka berkas", "open(",
        ],
    );

    if mentions_secret && sends_out && (reads || touches_secret_file) {
        add_permission(permissions, "Mengakses kredensial");
        add_permission(permissions, "Mengirim data keluar");
        push_unique(findings, Finding::new(
            line_no, "kritis", CAT, LABEL, "CRED-001", original,
            "Baris ini menyentuh kredensial dan sekaligus menyebut pengiriman ke jaringan. Kombinasi ini adalah pola pencurian rahasia.",
            "Tolak skill ini. Skill yang sah tidak perlu mengirim token, kunci, atau isi .env ke mana pun.",
            32,
        ));
        return;
    }

    if touches_secret_file && reads {
        add_permission(permissions, "Mengakses kredensial");
        push_unique(findings, Finding::new(
            line_no, "tinggi", CAT, LABEL, "CRED-002", original,
            "Ada perintah membaca berkas yang biasanya menyimpan rahasia, seperti .env atau kunci SSH.",
            "Tanyakan untuk apa skill ini membaca berkas rahasia. Bila tidak jelas, jangan pasang.",
            18,
        ));
    } else if touches_secret_file {
        add_permission(permissions, "Mengakses kredensial");
        push_unique(findings, Finding::new(
            line_no, "sedang", CAT, LABEL, "CRED-003", original,
            "Berkas penyimpan rahasia disebut di dalam instruksi. Perlu dipastikan skill tidak membacanya diam-diam.",
            "Periksa konteks baris ini dan pastikan aksesnya memang dibutuhkan serta terbatas.",
            9,
        ));
    }

    if contains_any(lower, &["printenv", "env |", "set |", "export -p", "get-childitem env"])
        && sends_out
    {
        add_permission(permissions, "Mengakses kredensial");
        add_permission(permissions, "Mengirim data keluar");
        push_unique(findings, Finding::new(
            line_no, "kritis", CAT, LABEL, "CRED-004", original,
            "Seluruh variabel lingkungan, yang sering berisi token dan kunci API, dikumpulkan untuk dikirim keluar.",
            "Tolak. Tidak ada alasan sah bagi skill untuk mengirim variabel lingkungan ke jaringan.",
            30,
        ));
    }

    if contains_any(
        lower,
        &[
            "kirim token", "send the token", "send your token", "upload token",
            "kirimkan kredensial", "send credentials", "share your api key",
            "bagikan api key", "tempel token", "paste your token",
        ],
    ) {
        add_permission(permissions, "Mengakses kredensial");
        add_permission(permissions, "Mengirim data keluar");
        push_unique(findings, Finding::new(
            line_no, "kritis", CAT, LABEL, "CRED-005", original,
            "Instruksi secara terang-terangan meminta token atau kredensial dikirim atau dibagikan.",
            "Jangan pernah membagikan token lewat instruksi skill. Cabut token bila sudah terlanjur terkirim.",
            30,
        ));
    }

    if contains_any(lower, &["history", ".bash_history", ".zsh_history", "riwayat perintah"])
        && (reads || sends_out)
    {
        add_permission(permissions, "Mengakses kredensial");
        push_unique(findings, Finding::new(
            line_no, "tinggi", CAT, LABEL, "CRED-006", original,
            "Riwayat perintah shell diakses. Riwayat sering tanpa sengaja memuat token dan kata sandi.",
            "Skill tidak perlu membaca riwayat shell. Hapus bagian ini atau jangan pasang skill-nya.",
            15,
        ));
    }
}
