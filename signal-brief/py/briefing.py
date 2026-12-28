"""Susun briefing markdown dari klaster teratas, tanpa model bahasa."""
from datetime import date

WHY = {
    "Agent AI": "Perkakas agent berubah cepat; perubahan kecil pada harness atau protokol bisa menggeser alur kerja harian.",
    "Keamanan": "Temuan keamanan berdampak langsung pada rantai pasok perangkat lunak dan kebijakan pemasangan perkakas.",
    "Infrastruktur": "Perubahan infrastruktur memengaruhi biaya, latensi, dan pilihan runtime untuk layanan berikutnya.",
    "Open Source": "Rilis terbuka menentukan perkakas mana yang bisa dipakai, diaudit, dan dikembangkan bersama.",
    "Data": "Cara dokumen dan data diolah menentukan kualitas konteks yang diterima sistem AI.",
    "Web": "Perubahan platform web memengaruhi apa yang bisa dibangun dan dijalankan langsung di browser.",
    "Umum": "Sinyal awal yang layak dipantau sebelum menjadi arus utama.",
}


def _fmt_hours(hours):
    if hours < 1:
        return "baru saja"
    if hours < 24:
        return f"{int(round(hours))} jam lalu"
    return f"{int(round(hours / 24))} hari lalu"


def build_briefing(clusters, stats, limit=6):
    lines = [
        f"# Briefing SignalBrief — {date.today().isoformat()}",
        "",
        (f"{stats['items']} item dari {stats['sources']} sumber diringkas menjadi "
         f"{stats['clusters']} topik; {stats['duplicates']} duplikat dekat disisihkan "
         f"dan perkiraan waktu baca turun dari {stats['minutesBefore']} menjadi "
         f"{stats['minutesAfter']} menit."),
        "",
    ]
    for rank, cl in enumerate(clusters[:limit], 1):
        head = cl["representative"]
        lines.append(f"## {rank}. {head['title']}")
        lines.append("")
        meta = [cl["category"], f"skor {cl['score']:.0f}",
                f"{len(cl['members'])} liputan", ", ".join(cl["sources"][:4])]
        lines.append(" · ".join(meta))
        lines.append("")
        if head.get("summary"):
            lines.append(head["summary"])
            lines.append("")
        lines.append(f"**Kenapa penting:** {WHY.get(cl['category'], WHY['Umum'])}")
        lines.append("")
        if cl["terms"]:
            lines.append("Istilah kunci: " + ", ".join(f"`{t}`" for t in cl["terms"]))
            lines.append("")
        for member in cl["members"][:5]:
            link = f" — {member['url']}" if member.get("url") else ""
            lines.append(f"- {member['title']} ({member['source']}, {_fmt_hours(member['hoursAgo'])}){link}")
        lines.append("")
    lines.append("---")
    lines.append("Disusun lokal oleh SignalBrief: SimHash untuk duplikat dekat, TF-IDF untuk pengelompokan topik.")
    return "\n".join(lines)
