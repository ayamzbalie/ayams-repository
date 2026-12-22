"""Preset harness siap pakai."""
PRESETS = {
 "Minimal": dict(instruction=35,hooks=15,sandbox=30,memory=20,tools=35,review=5,token_budget_k=70,retry=0,network_access=True,auto_approve_tools=True,verbose_tracing=False),
 "Seimbang": dict(instruction=70,hooks=60,sandbox=70,memory=55,tools=60,review=40,token_budget_k=160,retry=2,network_access=False,auto_approve_tools=False,verbose_tracing=True),
 "Ketat": dict(instruction=88,hooks=92,sandbox=95,memory=75,tools=70,review=85,token_budget_k=260,retry=3,network_access=False,auto_approve_tools=False,verbose_tracing=True),
 "Cepat": dict(instruction=58,hooks=35,sandbox=55,memory=40,tools=82,review=12,token_budget_k=110,retry=1,network_access=False,auto_approve_tools=True,verbose_tracing=False),
}
PRESET_NOTES = {
 "Minimal":"Gesekan paling kecil, cocok prototipe sekali pakai.",
 "Seimbang":"Titik awal sehat untuk tim produk harian.",
 "Ketat":"Kontrol maksimum untuk kode sensitif dan teregulasi.",
 "Cepat":"Latensi rendah dengan perkakas kaya dan review ringan.",
}
def preset_config(name, seed=42, trials=900):
    base = dict(PRESETS.get(name, PRESETS["Seimbang"]))
    base.update(preset=name, seed=seed, trials=trials)
    return base
