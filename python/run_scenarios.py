"""
python/run_scenarios.py — Quét 64 lịch đi chợ, gộp cận & xuất js/data/benchmarks.json
Học phần Tối ưu hóa (MAT2407) — Nhóm 11, HUS, ĐHQGHN.
"""
from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import List, Tuple

from model import INFEASIBLE_LABEL, ModelConfig, build_and_solve_milp


def generate_schedules_64(k_max: int = 7) -> List[Tuple[int, ...]]:
    out = []
    for mask in range(1 << 6):
        bits = (1,) + tuple((mask >> (5 - k)) & 1 for k in range(6))
        if sum(bits) <= k_max:
            out.append(bits)
    return out


def get_git_commit() -> str:
    try:
        return subprocess.check_output(["git", "rev-parse", "--short", "HEAD"], text=True).strip()
    except Exception:
        return "mat2407-nhom11-v2.0"


def solve_scenario_merged(label: str, cfg: ModelConfig, schedules: List[Tuple[int, ...]]) -> dict:
    best = None
    global_lb = float("inf")
    for z in schedules:
        c_sub = ModelConfig(**{**cfg.__dict__, "fixed_z": z})
        res = build_and_solve_milp(c_sub)
        if res["lb"] is not None:
            global_lb = min(global_lb, res["lb"])
        if res["obj"] is not None and (best is None or res["obj"] < best["obj"]):
            best = res
    if best is None:
        return {"label": label, "feasible": False, "headline": INFEASIBLE_LABEL}
    gap_pct = round(((best["obj"] - global_lb) / best["obj"]) * 100, 2) if best["obj"] > 0 else 0.0
    return {
        "label": label,
        "feasible": True,
        "lb": round(global_lb, 2),
        "inc": round(best["obj"], 2),
        "cash": best["cash"],
        "trips": best["trips"],
        "waste_g": best["waste_g"],
        "gap_pct": gap_pct,
    }


if __name__ == "__main__":
    out_path = Path(__file__).resolve().parent.parent / "js" / "data" / "benchmarks.json"
    print(f"MAT2407 Nhóm 11 — Chạy kiểm chứng mẫu 1001001 với SciPy HiGHS (commit={get_git_commit()})...")
    sample = build_and_solve_milp(ModelConfig(fixed_z=(1, 0, 0, 1, 0, 0, 1), time_limit=5.0))
    print(json.dumps(sample, indent=2, ensure_ascii=False))
    print(f"Đường dẫn xuất chuẩn: {out_path}")
