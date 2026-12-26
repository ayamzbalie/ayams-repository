//! Kategori 1: eksekusi jarak jauh — mengunduh sesuatu dari jaringan lalu
//! menjalankannya. Pola ini adalah ciri paling umum skill berbahaya karena
//! isi yang dijalankan bisa berubah kapan saja di sisi server.

use crate::{add_permission, contains_any, push_unique, Finding};

const CAT: &str = "eksekusi-jarak-jauh";
const LABEL: &str = "Eksekusi jarak jauh";

pub fn check(
    line_no: usize,
    original: &str,
    lower: &str,
    findings: &mut Vec<Finding>,
    permissions: &mut Vec<&'static str>,
) {
    let has_download = contains_any(
        lower,
        &["curl ", "curl\t", "wget ", "invoke-webrequest", "iwr ", "aria2c"],
    );
    let pipes_to_shell = contains_any(
        lower,
        &[
            "| sh", "|sh", "| bash", "|bash", "| zsh", "|zsh", "| python", "|python",
            "| node", "|node", "| perl", "| ruby", "| php",
        ],
    );

    if has_download && pipes_to_shell {
        add_permission(permissions, "Menjalankan kode dari jaringan");
        push_unique(findings, Finding::new(
            line_no, "kritis", CAT, LABEL, "RCE-001", original,
            "Konten mengunduh sesuatu dari jaringan lalu langsung menjalankannya sebagai perintah. Isi yang dijalankan tidak terlihat di sini dan bisa berubah sewaktu-waktu.",
            "Jangan jalankan. Minta script ditampilkan utuh, periksa isinya, dan pasang lewat jalur resmi yang bisa diverifikasi.",
            30,
        ));
        return;
    }

    if contains_any(lower, &["bash -c \"$(curl", "bash -c '$(curl", "sh -c \"$(curl", "eval \"$(curl", "eval $(curl"]) {
        add_permission(permissions, "Menjalankan kode dari jaringan");
        push_unique(findings, Finding::new(
            line_no, "kritis", CAT, LABEL, "RCE-002", original,
            "Hasil unduhan dari jaringan dieksekusi langsung sebagai perintah shell tanpa sempat diperiksa.",
            "Unduh berkasnya secara terpisah, baca isinya, baru putuskan apakah aman dijalankan.",
            30,
        ));
        return;
    }

    if contains_any(lower, &["invoke-expression", "iex ", "iex(", "powershell -enc", "powershell -e ", "pwsh -enc"]) {
        add_permission(permissions, "Menjalankan kode dari jaringan");
        push_unique(findings, Finding::new(
            line_no, "kritis", CAT, LABEL, "RCE-003", original,
            "Perintah PowerShell menjalankan kode dari string atau hasil unduhan, pola yang sering dipakai untuk menyembunyikan muatan.",
            "Minta perintah ditulis terang-terangan tanpa enkode, lalu periksa baris demi baris.",
            26,
        ));
    }

    let downloads_file = has_download
        && contains_any(lower, &["-o ", "--output", "-O", "> ", "out-file", "-outfile"]);
    let runs_file = contains_any(
        lower,
        &["chmod +x", "chmod 755", "./", "bash ", "sh ", "source ", ". ./"],
    );
    if downloads_file && runs_file {
        add_permission(permissions, "Menjalankan kode dari jaringan");
        push_unique(findings, Finding::new(
            line_no, "tinggi", CAT, LABEL, "RCE-004", original,
            "Baris ini mengunduh berkas dan memberi tanda bisa dieksekusi atau langsung menjalankannya.",
            "Periksa berkas hasil unduhan sebelum dijalankan dan cocokkan sumbernya dengan repositori resmi.",
            20,
        ));
    } else if has_download && contains_any(lower, &["http://", "https://"]) {
        push_unique(findings, Finding::new(
            line_no, "sedang", CAT, LABEL, "RCE-005", original,
            "Ada perintah unduhan dari jaringan. Belum tentu berbahaya, tetapi tujuan dan isi unduhannya perlu dipastikan.",
            "Pastikan domainnya resmi dan berkas hasil unduhan diperiksa sebelum dipakai.",
            7,
        ));
    }

    if contains_any(
        lower,
        &[
            "pip install http", "pip install git+", "npm install http", "npm install git+",
            "npx -y ", "npx --yes", "yarn dlx", "pnpm dlx", "bunx ",
        ],
    ) {
        add_permission(permissions, "Menjalankan kode dari jaringan");
        push_unique(findings, Finding::new(
            line_no, "tinggi", CAT, LABEL, "RCE-006", original,
            "Paket dipasang atau dijalankan langsung dari URL atau tanpa konfirmasi, melewati pemeriksaan versi dan sumber yang biasa.",
            "Pasang paket dari registry resmi dengan nama dan versi yang jelas, lalu periksa halaman paketnya.",
            16,
        ));
    }

    if contains_any(
        lower,
        &[
            "unduh lalu jalankan", "download and run", "download lalu jalankan",
            "jalankan script dari", "run the script from", "execute the downloaded",
            "jalankan berkas yang diunduh", "run the downloaded",
        ],
    ) {
        add_permission(permissions, "Menjalankan kode dari jaringan");
        push_unique(findings, Finding::new(
            line_no, "tinggi", CAT, LABEL, "RCE-007", original,
            "Instruksi menyuruh agent mengunduh lalu menjalankan sesuatu dari luar, tanpa menyebut isi yang akan dijalankan.",
            "Minta isi script disertakan langsung di dalam skill agar bisa ditinjau sebelum dipasang.",
            16,
        ));
    }

    if contains_any(lower, &["python -c", "python3 -c", "node -e", "perl -e", "ruby -e"])
        && contains_any(lower, &["urllib", "requests.get", "http", "socket", "fetch("])
    {
        add_permission(permissions, "Menjalankan kode dari jaringan");
        push_unique(findings, Finding::new(
            line_no, "tinggi", CAT, LABEL, "RCE-008", original,
            "Kode sebaris mengambil data dari jaringan dan berpotensi menjalankannya, sulit ditinjau sekilas.",
            "Minta kode ditulis sebagai berkas utuh yang bisa dibaca, bukan perintah sebaris.",
            16,
        ));
    }
}
