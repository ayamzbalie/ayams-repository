"""Dataset tugas coding representatif untuk simulasi."""
from dataclasses import dataclass

@dataclass(frozen=True)
class Task:
    id: str; title: str; category: str
    difficulty: float; ambiguity: float; risk: float
    context_need: float; tool_need: float
    base_tokens_k: float; base_minutes: float

TASKS = [
 Task("bug-race","Perbaiki race condition cache","Bugfix",.72,.45,.55,.70,.55,95,14),
 Task("bug-null","Tangani null pada parser CSV","Bugfix",.42,.30,.25,.40,.35,45,7),
 Task("feat-search","Tambah pencarian full-text","Fitur",.68,.60,.40,.75,.70,130,20),
 Task("feat-export","Export laporan PDF","Fitur",.55,.50,.30,.55,.65,90,13),
 Task("ref-auth","Refactor modul autentikasi","Refactor",.80,.55,.85,.90,.60,170,26),
 Task("ref-rename","Rename API internal konsisten","Refactor",.38,.35,.45,.80,.75,70,9),
 Task("test-flaky","Stabilkan test flaky CI","Testing",.66,.65,.35,.70,.80,110,18),
 Task("test-cover","Naikkan coverage modul billing","Testing",.58,.40,.50,.75,.55,100,15),
 Task("sec-sqli","Tutup celah SQL injection","Keamanan",.74,.35,.95,.65,.60,105,16),
 Task("sec-secret","Rotasi secret dan audit log","Keamanan",.62,.50,.92,.60,.70,95,15),
 Task("doc-api","Dokumentasikan endpoint publik","Dokumentasi",.35,.55,.15,.85,.30,60,8),
 Task("doc-runbook","Tulis runbook insiden","Dokumentasi",.48,.70,.30,.90,.35,75,11),
 Task("mig-db","Migrasi skema database","Migrasi",.84,.50,.90,.85,.65,190,30),
 Task("mig-framework","Upgrade framework mayor","Migrasi",.88,.60,.75,.95,.80,230,36),
 Task("perf-query","Optimasi query lambat","Performa",.76,.45,.45,.70,.85,125,19),
 Task("perf-bundle","Kecilkan bundle frontend","Performa",.60,.40,.30,.65,.90,95,14),
 Task("feat-a11y","Perbaiki aksesibilitas form","Fitur",.50,.45,.20,.55,.45,70,10),
 Task("bug-tz","Perbaiki bug timezone jadwal","Bugfix",.64,.58,.40,.68,.50,85,13),
]
CATEGORIES = sorted({t.category for t in TASKS})
