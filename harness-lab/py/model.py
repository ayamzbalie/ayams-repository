"""Model konfigurasi harness coding agent."""
from dataclasses import dataclass, asdict

SLIDERS = ("instruction","hooks","sandbox","memory","tools","review")
TOGGLES = ("network_access","auto_approve_tools","verbose_tracing")

def clamp(v, lo, hi): return max(lo, min(hi, v))

@dataclass
class HarnessConfig:
    instruction: float = 70
    hooks: float = 60
    sandbox: float = 70
    memory: float = 55
    tools: float = 60
    review: float = 40
    token_budget_k: float = 160
    retry: int = 2
    seed: int = 42
    trials: int = 900
    network_access: bool = False
    auto_approve_tools: bool = False
    verbose_tracing: bool = True
    preset: str = "Seimbang"

    @classmethod
    def from_dict(cls, data):
        data = dict(data or {})
        cfg = cls()
        for k in SLIDERS:
            if k in data: setattr(cfg, k, clamp(float(data[k]), 0, 100))
        if "token_budget_k" in data: cfg.token_budget_k = clamp(float(data["token_budget_k"]), 20, 400)
        if "retry" in data: cfg.retry = int(clamp(int(data["retry"]), 0, 5))
        if "seed" in data: cfg.seed = int(data["seed"]) % 100000000
        if "trials" in data: cfg.trials = int(clamp(int(data["trials"]), 90, 3600))
        for k in TOGGLES:
            if k in data: setattr(cfg, k, bool(data[k]))
        if "preset" in data: cfg.preset = str(data["preset"])[:40]
        return cfg

    def to_dict(self): return asdict(self)

    def normalized(self, name): return getattr(self, name) / 100.0
