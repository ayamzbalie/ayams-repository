"""Fungsi probabilitas, biaya, latensi, dan risiko."""
import math
from model import clamp

def sigmoid(x): return 1/(1+math.exp(-x))

def pass_probability(cfg, task):
    budget_ratio = cfg.token_budget_k / max(task.base_tokens_k, 1)
    budget_term = clamp((budget_ratio-0.75)*0.9, -0.9, 0.55)
    strict_block = max(0, cfg.normalized("hooks")-0.88)*0.55
    tool_overload = max(0, cfg.normalized("tools")-0.9)*0.35
    logit = (
        -0.95 - task.difficulty*1.55
        + cfg.normalized("instruction")*(0.45+task.ambiguity*0.95)
        + cfg.normalized("hooks")*0.62
        + cfg.normalized("memory")*task.context_need*0.72
        + cfg.normalized("tools")*task.tool_need*0.66
        + cfg.normalized("review")*0.48
        + cfg.normalized("sandbox")*task.risk*0.18
        + budget_term + (0.22 if cfg.verbose_tracing else 0)
        - strict_block - tool_overload
    )
    single = sigmoid(logit)
    # Retry membantu, tetapi dengan hasil yang makin kecil.
    return clamp(1-(1-single)**(1+cfg.retry*0.35), 0.02, 0.985)

def attempt_cost_k(cfg, task):
    factor = (0.72 + cfg.normalized("instruction")*0.16 + cfg.normalized("memory")*0.22
              + cfg.normalized("tools")*0.18 + cfg.normalized("hooks")*0.10
              + (0.08 if cfg.verbose_tracing else 0))
    return min(task.base_tokens_k*factor, cfg.token_budget_k)

def attempt_minutes(cfg, task):
    factor = (1.08 - cfg.normalized("tools")*0.22 + cfg.normalized("hooks")*0.16
              + cfg.normalized("review")*0.55 + cfg.normalized("sandbox")*0.08
              - (0.10 if cfg.auto_approve_tools else 0))
    return max(1.5, task.base_minutes*factor)

def security_risk(cfg, task):
    risk = task.risk*(1-cfg.normalized("sandbox")*0.72)*(1-cfg.normalized("hooks")*0.35)
    risk *= 1.45 if cfg.network_access else 0.82
    risk *= 1.35 if cfg.auto_approve_tools else 0.9
    risk *= 1-cfg.normalized("review")*0.30
    return clamp(risk, 0.005, 0.98)

def grade(score):
    for limit,label in [(90,"S"),(82,"A"),(72,"B"),(60,"C"),(48,"D")]:
        if score>=limit: return label
    return "E"
