"""Periksa berkas yang dirujuk halaman benar-benar ada dan copy tetap netral."""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
FORBIDDEN = ["tuan muda", "tren hari ini", "siap tuan", "tugas harian"]


def main():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    refs = re.findall(r'(?:href|src)="([^"]+)"', html)
    missing = []
    for ref in refs:
        if ref.startswith(("http://", "https://", "#", "./")):
            continue
        if not (ROOT / ref).exists():
            missing.append(ref)
    assert not missing, f"Aset hilang: {missing}"

    bridge = (ROOT / "js" / "bridge.js").read_text(encoding="utf-8")
    for module in ["textnorm", "simhash", "cluster", "scoring", "parsefeed", "briefing", "radar"]:
        assert f'"{module}"' in bridge, f"Modul {module} tidak dimuat jembatan"
        assert (ROOT / "py" / f"{module}.py").exists()

    for path in ROOT.rglob("*"):
        if path.is_file() and path.suffix in {".html", ".js", ".css", ".py", ".md", ".svg"}:
            if path.name == "check_static.py":
                continue
            text = path.read_text(encoding="utf-8").lower()
            for phrase in FORBIDDEN:
                assert phrase not in text, f"Frasa terlarang '{phrase}' di {path}"

    assert "v1.0.0" in html
    assert 'name="viewport"' in html
    print("Pemeriksaan statis SignalBrief lulus.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
