"""Ubah masukan pengguna menjadi daftar item seragam.

Format yang diterima:
- JSON: daftar objek {title, source, url, summary, tags, hoursAgo, engagement}
- RSS/Atom XML: elemen item/entry
- Baris teks: Judul | Sumber | URL | Ringkasan   (kolom belakang boleh kosong)
"""
import json
import re
import xml.etree.ElementTree as ET


def _clean(item, idx):
    title = str(item.get("title") or "").strip()
    if not title:
        return None
    tags = item.get("tags") or []
    if isinstance(tags, str):
        tags = [t.strip() for t in tags.split(",") if t.strip()]
    try:
        hours = float(item.get("hoursAgo", item.get("hours_ago", 12)))
    except (TypeError, ValueError):
        hours = 12.0
    try:
        engagement = int(item.get("engagement") or 0)
    except (TypeError, ValueError):
        engagement = 0
    return {
        "id": idx,
        "title": title[:240],
        "source": str(item.get("source") or "Manual").strip()[:60] or "Manual",
        "url": str(item.get("url") or "").strip()[:500],
        "summary": str(item.get("summary") or "").strip()[:1200],
        "tags": [str(t)[:40] for t in tags][:8],
        "hoursAgo": max(0.0, min(24 * 30, hours)),
        "engagement": max(0, engagement),
    }


def _from_json(text):
    data = json.loads(text)
    if isinstance(data, dict):
        data = data.get("items") or data.get("feed") or []
    if not isinstance(data, list):
        raise ValueError("JSON harus berupa daftar item")
    return data


def _strip_ns(tag):
    return tag.rsplit("}", 1)[-1].lower()


def _from_xml(text):
    root = ET.fromstring(text)
    items = []
    for node in root.iter():
        if _strip_ns(node.tag) not in ("item", "entry"):
            continue
        fields = {}
        for child in node:
            name = _strip_ns(child.tag)
            value = (child.text or "").strip()
            if name == "link" and not value:
                value = child.get("href", "")
            if name in ("title", "link", "description", "summary", "source"):
                fields[name] = re.sub(r"<[^>]+>", " ", value).strip()
        items.append({
            "title": fields.get("title", ""),
            "url": fields.get("link", ""),
            "summary": fields.get("description") or fields.get("summary", ""),
            "source": fields.get("source") or "RSS",
        })
    if not items:
        raise ValueError("Tidak ada elemen item/entry pada XML")
    return items


def _from_lines(text):
    items = []
    for line in text.splitlines():
        line = line.strip().lstrip("-*0123456789. ").strip()
        if not line:
            continue
        parts = [p.strip() for p in line.split("|")]
        items.append({
            "title": parts[0],
            "source": parts[1] if len(parts) > 1 else "Manual",
            "url": parts[2] if len(parts) > 2 else "",
            "summary": parts[3] if len(parts) > 3 else "",
        })
    return items


def parse_feed(text):
    text = (text or "").strip()
    if not text:
        return []
    if text[0] in "[{":
        raw = _from_json(text)
    elif text.startswith("<"):
        raw = _from_xml(text)
    else:
        raw = _from_lines(text)
    out = []
    for idx, item in enumerate(raw[:200]):
        cleaned = _clean(item if isinstance(item, dict) else {"title": str(item)}, len(out))
        if cleaned:
            out.append(cleaned)
    return out
