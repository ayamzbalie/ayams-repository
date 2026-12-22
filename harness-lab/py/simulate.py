"""Mesin simulasi Monte Carlo deterministik HarnessLab."""
import json, random
from collections import defaultdict
from model import HarnessConfig, clamp
from tasks import TASKS
from presets import PRESETS, PRESET_NOTES, preset_config
from scoring import pass_probability, attempt_cost_k, attempt_minutes, security_risk, grade
from failures import FAILURE_LABELS, pick_failure
from recommend import recommendations

def simulate(raw):
    cfg = HarnessConfig.from_dict(raw)
    rng = random.Random(cfg.seed)
    per_task_trials = max(5, cfg.trials // len(TASKS))
    total = passed = 0; cost = minutes = risk_sum = 0.0
    failures = defaultdict(int); categories = {}
    task_rows = []
    for task in TASKS:
        p = pass_probability(cfg, task); risk = security_risk(cfg, task)
        t_pass = 0; t_cost = t_min = 0.0
        for _ in range(per_task_trials):
            attempts = 1
            ok = rng.random() < p
            while not ok and attempts <= cfg.retry and rng.random() < 0.38:
                attempts += 1; ok = rng.random() < p
            total += 1; passed += int(ok); t_pass += int(ok)
            c = attempt_cost_k(cfg, task) * (1 + (attempts-1)*0.55)
            m = attempt_minutes(cfg, task) * (1 + (attempts-1)*0.45)
            cost += c; minutes += m; t_cost += c; t_min += m; risk_sum += risk
            if not ok: failures[pick_failure(rng, cfg, task)] += 1
        row = dict(id=task.id,title=task.title,category=task.category,
                   pass_rate=round(100*t_pass/per_task_trials,1),
                   avg_cost_k=round(t_cost/per_task_trials,1),
                   avg_minutes=round(t_min/per_task_trials,1),
                   risk=round(100*risk,1))
        task_rows.append(row)
        cat = categories.setdefault(task.category, dict(category=task.category,trials=0,passed=0,cost=0.0,minutes=0.0))
        cat["trials"] += per_task_trials; cat["passed"] += t_pass; cat["cost"] += t_cost; cat["minutes"] += t_min
    pass_rate = 100*passed/total; avg_cost = cost/total; avg_min = minutes/total
    risk_pct = 100*risk_sum/total
    cost_eff = clamp(100-(avg_cost-45)*0.55, 5, 100)
    speed = clamp(100-(avg_min-8)*3.2, 5, 100)
    score = round(clamp(pass_rate*0.55 + cost_eff*0.15 + speed*0.10 + (100-risk_pct)*0.20, 0, 100),1)
    summary = dict(pass_rate=round(pass_rate,1), avg_cost_k=round(avg_cost,1),
                   avg_minutes=round(avg_min,1), security_risk=round(risk_pct,1),
                   score=score, grade=grade(score), trials=total,
                   cost_efficiency=round(cost_eff,1), speed=round(speed,1))
    cat_rows = [dict(category=c["category"], pass_rate=round(100*c["passed"]/c["trials"],1),
                     avg_cost_k=round(c["cost"]/c["trials"],1), avg_minutes=round(c["minutes"]/c["trials"],1))
                for c in sorted(categories.values(), key=lambda x:x["category"])]
    fail_rows = [dict(key=k,label=FAILURE_LABELS[k],count=v,
                      share=round(100*v/max(1,sum(failures.values())),1))
                 for k,v in sorted(failures.items(), key=lambda x:-x[1])]
    return dict(config=cfg.to_dict(), summary=summary, categories=cat_rows,
                tasks=sorted(task_rows, key=lambda r:r["pass_rate"]),
                failures=fail_rows, recommendations=recommendations(cfg, summary, dict(failures)))

def compare_presets(seed=42, trials=540):
    rows=[]
    for name in PRESETS:
        result = simulate(preset_config(name, seed=seed, trials=trials))
        s=result["summary"]
        rows.append(dict(preset=name,note=PRESET_NOTES[name],**s))
    return sorted(rows, key=lambda r:-r["score"])

def simulate_json(payload):
    data=json.loads(payload or "{}")
    result=simulate(data.get("config", data))
    result["comparison"]=compare_presets(seed=result["config"]["seed"])
    result["presets"]={k:preset_config(k, seed=result["config"]["seed"], trials=result["config"]["trials"]) for k in PRESETS}
    result["preset_notes"]=PRESET_NOTES
    return json.dumps(result, ensure_ascii=False)
