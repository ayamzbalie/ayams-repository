"""Klasifikasi mode kegagalan berdasarkan defisit konfigurasi."""
FAILURE_LABELS = {
 "misunderstood":"Salah memahami kebutuhan",
 "regression":"Regresi tidak tertangkap",
 "context":"Konteks hilang / overflow",
 "tool":"Kesalahan perkakas",
 "security":"Insiden atau blokir keamanan",
 "budget":"Budget token habis",
 "incomplete":"Pekerjaan tidak tuntas",
}
def failure_weights(cfg, task):
    return {
      "misunderstood": 0.25 + task.ambiguity*(1-cfg.normalized("instruction"))*2.2,
      "regression": 0.20 + (1-cfg.normalized("hooks"))*1.8 + task.difficulty*0.4,
      "context": 0.15 + task.context_need*(1-cfg.normalized("memory"))*2.0,
      "tool": 0.15 + task.tool_need*(1-cfg.normalized("tools"))*1.7,
      "security": 0.08 + task.risk*(1-cfg.normalized("sandbox"))*2.4,
      "budget": 0.10 + max(0, task.base_tokens_k/max(cfg.token_budget_k,1)-0.7)*1.6,
      "incomplete": 0.22 + task.difficulty*(1-cfg.normalized("review"))*0.7,
    }
def pick_failure(rng, cfg, task):
    weights = failure_weights(cfg, task)
    total = sum(weights.values()); roll = rng.random()*total
    for key, weight in weights.items():
        roll -= weight
        if roll <= 0: return key
    return "incomplete"
