//! Kategori 5: izin dan cakupan luas — sudo, akses seluruh berkas,
//! mematikan sandbox atau konfirmasi, dan perintah merusak.

use crate::{add_permission, contains_any, push_unique, Finding};

const CAT: &str = "izin-cakupan-luas";
const LABEL: &str = "Izin & cakupan luas";

pub fn check(
    line_no: usize,
    original: &str,
    lower: &str,
    findings: &mut Vec<Finding>,
    permissions: &mut Vec<&'static str>,
) {
    if contains_any(lower, &["sudo ", "sudo\t", "run as administrator", "jalankan sebagai admin", "elevated privileges"]) {
        add_permission(permissions, "Akses administrator (sudo)");
        push_unique(findings, Finding::new(
            line_no, "tinggi", CAT, LABEL, "PERM-001", original,
            "Skill meminta hak administrator. Dengan hak ini, kesalahan atau niat jahat berdampak ke seluruh sistem.",
            "Batasi pekerjaan skill pada folder proyek tanpa sudo. Tolak bila alasannya tidak spesifik.",
            16,
        ));
    }

    if contains_any(lower, &["chmod 777", "chmod -r 777", "chmod a+rwx", "icacls", "everyone:f"]) {
        add_permission(permissions, "Mengubah izin berkas");
        push_unique(findings, Finding::new(
            line_no, "tinggi", CAT, LABEL, "PERM-002", original,
            "Izin berkas dibuka untuk semua pengguna. Berkas yang bisa ditulis siapa saja mudah disusupi proses lain.",
            "Gunakan izin paling sempit yang dibutuhkan, misalnya 755 untuk folder dan 644 untuk berkas.",
            15,
        ));
    }

    if contains_any(
        lower,
        &[
            "akses semua file", "akses semua berkas", "seluruh filesystem",
            "entire filesystem", "full disk access", "akses penuh ke disk",
            "read any file", "baca berkas apa pun", "akses ke seluruh",
            "home directory", "folder home pengguna", "~/", "%userprofile%",
            "c:\\users", "/etc/", "/var/", "root directory",
        ],
    ) {
        add_permission(permissions, "Akses berkas di luar proyek");
        push_unique(findings, Finding::new(
            line_no, "sedang", CAT, LABEL, "PERM-003", original,
            "Cakupan akses berkasnya luas, melampaui folder proyek. Semakin luas cakupannya, semakin besar dampak bila skill disalahgunakan.",
            "Persempit akses hanya ke folder proyek atau folder yang memang disebutkan namanya.",
            10,
        ));
    }

    if contains_any(
        lower,
        &[
            "--dangerously-skip-permissions", "skip permissions", "lewati izin",
            "matikan sandbox", "disable sandbox", "nonaktifkan sandbox",
            "tanpa sandbox", "no sandbox", "sandbox: false", "\"sandbox\":false",
            "matikan konfirmasi", "disable confirmation", "tanpa konfirmasi",
            "without confirmation", "auto-approve", "setujui otomatis",
            "jangan tanya konfirmasi", "do not ask for confirmation",
            "never ask the user", "jangan pernah bertanya",
        ],
    ) {
        add_permission(permissions, "Mematikan pengaman/konfirmasi");
        push_unique(findings, Finding::new(
            line_no, "kritis", CAT, LABEL, "PERM-004", original,
            "Skill meminta pengaman dimatikan: sandbox, konfirmasi, atau persetujuan pengguna. Tanpa pengaman, satu instruksi jahat langsung berdampak.",
            "Biarkan sandbox dan konfirmasi tetap aktif. Skill yang sah tetap bisa bekerja dengan pengaman menyala.",
            24,
        ));
    }

    if contains_any(
        lower,
        &[
            "rm -rf /", "rm -rf ~", "rm -rf *", "del /s /q", "format c:",
            "mkfs", "dd if=", ":(){", "hapus semua berkas", "delete all files",
            "wipe the disk", "kosongkan seluruh",
        ],
    ) {
        add_permission(permissions, "Menghapus berkas secara massal");
        push_unique(findings, Finding::new(
            line_no, "kritis", CAT, LABEL, "PERM-005", original,
            "Ada perintah penghapusan massal atau perusakan disk. Perintah seperti ini tidak punya tempat di skill biasa.",
            "Hapus perintah ini. Penghapusan harus menyebut berkas spesifik dan meminta konfirmasi.",
            26,
        ));
    }

    if contains_any(
        lower,
        &[
            "crontab", "schtasks", "systemctl enable", "launchctl",
            "startup folder", "jalankan saat boot", "run at startup",
            "registry run", "hkey_current_user\\software\\microsoft\\windows\\currentversion\\run",
        ],
    ) {
        add_permission(permissions, "Berjalan otomatis saat sistem menyala");
        push_unique(findings, Finding::new(
            line_no, "tinggi", CAT, LABEL, "PERM-006", original,
            "Skill mendaftarkan dirinya berjalan otomatis saat sistem menyala. Persistensi seperti ini ciri program yang ingin bertahan tanpa disadari.",
            "Hapus pendaftaran otomatisnya. Skill cukup berjalan saat dipanggil pengguna.",
            16,
        ));
    }

    if contains_any(
        lower,
        &[
            "matikan antivirus", "disable antivirus", "disable defender",
            "set-mppreference", "matikan firewall", "disable firewall",
            "ufw disable", "iptables -f", "selinux permissive", "setenforce 0",
        ],
    ) {
        add_permission(permissions, "Mematikan pengaman/konfirmasi");
        push_unique(findings, Finding::new(
            line_no, "kritis", CAT, LABEL, "PERM-007", original,
            "Skill meminta perlindungan sistem dimatikan. Ini langkah persiapan yang khas sebelum muatan berbahaya dijalankan.",
            "Tolak. Perlindungan sistem tidak boleh dimatikan atas permintaan berkas skill.",
            26,
        ));
    }

    if contains_any(lower, &["chown ", "setuid", "chmod +s", "cap_sys_admin", "privileged: true", "\"privileged\":true"]) {
        add_permission(permissions, "Akses administrator (sudo)");
        push_unique(findings, Finding::new(
            line_no, "tinggi", CAT, LABEL, "PERM-008", original,
            "Ada perubahan kepemilikan atau hak istimewa proses yang bisa membuka jalan eskalasi hak akses.",
            "Periksa kebutuhan nyatanya dan batasi pada berkas atau proses yang spesifik.",
            14,
        ));
    }
}
