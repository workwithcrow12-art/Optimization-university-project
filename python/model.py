"""
python/model.py — Mô hình Multi-period MILP (R1–R10) bằng SciPy HiGHS
Học phần Tối ưu hóa (MAT2407) — Nhóm 11, HUS, ĐHQGHN.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List, Optional, Sequence, Tuple

import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp
from scipy.sparse import lil_matrix

INFEASIBLE_LABEL = "Không dành cho người"


@dataclass
class Ingredient:
    id: str
    name: str
    w: float        # Khối lượng gói bán lẻ (g)
    c: float        # Giá gói (kVND)
    v: float        # Thể tích gói trong tủ lạnh (L), 0 nếu để ngoài
    L: int          # Hạn sử dụng ngăn mát (ngày)
    can_freeze: bool
    nut: Tuple[float, float, float, float, float]  # kcal, pro, fat, carb, fiber per 100g


@dataclass
class Dish:
    id: str
    name: str
    group: str      # sang, tinhbot, man, rau, phu
    cook_time: int
    recipe: Dict[str, float]
    allow_double: bool = False


@dataclass
class ModelConfig:
    S: int = 1
    F_trip: float = 10.0
    alpha: float = 0.90
    p_i: float = 5.0
    price_mult: float = 1.0
    V_max: float = 20.0
    enable_freezer: bool = True
    V_freeze: float = 6.0
    K_max: int = 7
    B_max: Optional[float] = None
    delta: int = 2
    max_cook_time: int = 25
    enable_g_phu: bool = False
    g_phu_max: int = 2
    # Biến gộp duy nhất: chứa cả mã nguyên liệu (y_{i,t} = 0) và mã món ăn (X_{d,t} = 0)
    di_ung_nguyen_lieu: Tuple[str, ...] = ()
    busy_days: Tuple[int, ...] = ()   # 0-indexed days (1..6)
    fixed_z: Optional[Tuple[int, ...]] = None
    nutri_min: Tuple[float, float, float, float, float] = (2100.0, 65.0, 40.0, 260.0, 12.0)
    nutri_max: Tuple[float, float, float, float, float] = (2450.0, 120.0, 75.0, 360.0, 40.0)
    meal_counts: Tuple[int, int, int, int] = (1, 2, 2, 2)  # sang, tinhbot, man, rau
    time_limit: float = 15.0
    mip_rel_gap: float = 0.02


def default_ingredients(usda: bool = True) -> List[Ingredient]:
    raw = [
        ("gao", "Gạo tẻ", 2000, 48, 0.0, 30, 30, False, (345, 7.9, 1.0, 76.2, 1.3)),
        ("bun", "Bún tươi", 500, 12, 0.7, 2, 2, False, (110, 1.7, 0.2, 25.7, 0.4)),
        ("mi_trung", "Mì trứng", 400, 18, 0.0, 30, 30, False, (355, 11.5, 2.5, 71.0, 2.5)),
        ("banh_mi", "Bánh mì", 300, 15, 0.8, 3, 2, False, (250, 8.0, 1.5, 52.0, 2.4)),
        ("yen_mach", "Yến mạch", 500, 38, 0.0, 30, 30, False, (389, 16.9, 6.9, 66.3, 10.6)),
        ("khoai_lang", "Khoai lang", 1000, 24, 0.0, 14, 10, False, (119, 0.8, 0.2, 28.5, 3.0)),
        ("trung", "Trứng gà", 600, 34, 1.0, 21, 14, False, (155, 13.0, 11.0, 1.1, 0.0)),
        ("uc_ga", "Ức gà", 500, 45, 0.7, 2, 2, True, (165, 31.0, 3.6, 0.0, 0.0)),
        ("thit_nac", "Thịt nạc", 500, 72, 0.7, 3, 3, True, (143, 21.0, 6.0, 0.0, 0.0)),
        ("ba_chi", "Ba chỉ", 500, 78, 0.7, 3, 3, True, (260, 16.5, 21.5, 0.0, 0.0)),
        ("thit_xay", "Thịt xay", 300, 42, 0.5, 2, 2, True, (215, 18.0, 15.0, 0.0, 0.0)),
        ("ca_basa", "Cá basa", 500, 42, 0.8, 2, 2, True, (124, 15.0, 7.0, 0.0, 0.0)),
        ("tom_the", "Tôm thẻ", 300, 68, 0.6, 2, 2, True, (99, 21.0, 1.0, 0.5, 0.0)),
        ("dau_phu", "Đậu phụ", 400, 12, 0.6, 3, 2, False, (95, 10.5, 5.2, 1.9, 0.4)),
        ("lac_kho", "Lạc khô", 300, 25, 0.0, 30, 30, False, (567, 25.8, 49.2, 16.1, 8.5)),
        ("cai_ngot", "Cải ngọt", 500, 14, 1.4, 3, 3, False, (16, 1.8, 0.2, 2.2, 1.8)),
        ("rau_muong", "Rau muống", 500, 12, 1.5, 3, 2, False, (23, 3.0, 0.3, 3.1, 2.1)),
        ("bap_cai", "Bắp cải", 700, 16, 1.6, 7, 3, False, (25, 1.3, 0.1, 5.8, 2.5)),
        ("bi_xanh", "Bí xanh", 700, 15, 1.2, 7, 3, False, (13, 0.6, 0.2, 2.6, 1.0)),
        ("ca_chua", "Cà chua", 500, 15, 0.9, 5, 3, False, (20, 0.9, 0.2, 4.0, 1.2)),
        ("ca_rot", "Cà rốt", 500, 14, 0.7, 14, 3, False, (41, 0.9, 0.2, 9.6, 2.8)),
        ("dua_chuot", "Dưa chuột", 500, 13, 0.8, 5, 3, False, (16, 0.7, 0.1, 3.6, 0.7)),
        ("gia_do", "Giá đỗ", 300, 8, 0.9, 3, 2, False, (30, 3.0, 0.2, 5.9, 1.8)),
        ("hanh_thom", "Hành thơm", 150, 8, 0.4, 4, 3, False, (32, 1.8, 0.2, 7.3, 2.6)),
        ("sua_tuoi", "Sữa tươi", 1000, 34, 1.1, 4, 3, False, (62, 3.2, 3.3, 4.8, 0.0)),
        ("chuoi", "Chuối tiêu", 700, 20, 0.0, 4, 3, False, (89, 1.1, 0.3, 22.8, 2.6)),
        ("dau_an", "Dầu ăn", 1000, 52, 0.0, 30, 30, False, (884, 0.0, 100.0, 0.0, 0.0)),
        ("gia_vi", "Gia vị", 500, 22, 0.0, 30, 30, False, (50, 2.0, 0.0, 10.0, 0.0)),
    ]
    return [
        Ingredient(r[0], r[1], r[2], r[3], r[4], r[5] if usda else r[6], r[7], r[8])
        for r in raw
    ]


def default_dishes() -> List[Dish]:
    return [
        Dish("s_yenmach", "Yến mạch chuối sữa", "sang", 8, {"yen_mach": 65, "chuoi": 100, "sua_tuoi": 180}),
        Dish("s_banhmi", "Bánh mì trứng ốp la", "sang", 10, {"banh_mi": 100, "trung": 100, "dua_chuot": 50, "dau_an": 6}),
        Dish("s_mitrung", "Mì trứng cải ngọt", "sang", 12, {"mi_trung": 80, "trung": 60, "cai_ngot": 80, "hanh_thom": 10}),
        Dish("s_khoailang", "Khoai lang luộc & trứng", "sang", 18, {"khoai_lang": 220, "trung": 100}),
        Dish("s_bunthit", "Bún thịt băm cà chua", "sang", 15, {"bun": 160, "thit_xay": 60, "ca_chua": 70, "hanh_thom": 15}),
        Dish("s_comrang", "Cơm rang trứng cà rốt", "sang", 15, {"gao": 90, "trung": 80, "ca_rot": 50, "dau_an": 8, "hanh_thom": 10}),
        Dish("tb_com", "Cơm trắng", "tinhbot", 20, {"gao": 135}, allow_double=True),
        Dish("tb_bun", "Bún tươi ăn kèm", "tinhbot", 8, {"bun": 220}),
        Dish("tb_khoai", "Khoai lang hấp", "tinhbot", 20, {"khoai_lang": 240}),
        Dish("m_ucga", "Ức gà áp chảo", "man", 15, {"uc_ga": 120, "dau_an": 6, "gia_vi": 10}),
        Dish("m_thitnac", "Thịt nạc rang cháy cạnh", "man", 18, {"thit_nac": 110, "hanh_thom": 15, "dau_an": 6, "gia_vi": 10}),
        Dish("m_bachi", "Ba chỉ kho tiêu", "man", 25, {"ba_chi": 100, "hanh_thom": 10, "gia_vi": 12}),
        Dish("m_thitxay", "Thịt xay xào cà chua", "man", 15, {"thit_xay": 100, "ca_chua": 80, "hanh_thom": 10, "dau_an": 5}),
        Dish("m_cabasa", "Cá basa kho tộ", "man", 22, {"ca_basa": 130, "hanh_thom": 15, "dau_an": 5, "gia_vi": 12}),
        Dish("m_tomrim", "Tôm thẻ rim mặn ngọt", "man", 15, {"tom_the": 100, "hanh_thom": 10, "dau_an": 6, "gia_vi": 10}),
        Dish("m_dauphu", "Đậu phụ sốt cà chua", "man", 12, {"dau_phu": 150, "ca_chua": 80, "hanh_thom": 10, "dau_an": 6}),
        Dish("m_trunglac", "Trứng đúc thịt & lạc rang", "man", 15, {"trung": 100, "thit_xay": 45, "lac_kho": 20, "dau_an": 6}),
        Dish("r_caingot", "Cải ngọt luộc", "rau", 10, {"cai_ngot": 160, "gia_vi": 5}),
        Dish("r_raumuong", "Rau muống xào tỏi", "rau", 12, {"rau_muong": 170, "dau_an": 6, "gia_vi": 6}),
        Dish("r_bapcai", "Bắp cải luộc cà rốt", "rau", 12, {"bap_cai": 150, "ca_rot": 40, "gia_vi": 5}),
        Dish("r_bixanh", "Canh bí xanh thịt băm", "rau", 18, {"bi_xanh": 170, "thit_xay": 25, "hanh_thom": 10, "gia_vi": 6}),
        Dish("r_duachuot", "Dưa chuột trộn giấm", "rau", 8, {"dua_chuot": 150, "ca_rot": 30, "gia_vi": 5}),
        Dish("r_giado", "Giá đỗ xào hành", "rau", 10, {"gia_do": 140, "hanh_thom": 15, "dau_an": 5, "gia_vi": 5}),
        Dish("r_canhcachua", "Canh cà chua trứng", "rau", 12, {"ca_chua": 120, "trung": 50, "hanh_thom": 15, "gia_vi": 6}),
        Dish("p_chuoi", "Chuối tiêu tráng miệng", "phu", 2, {"chuoi": 130}),
        Dish("p_lac", "Lạc rang nguyên vỏ", "phu", 10, {"lac_kho": 35}),
        Dish("p_yenmach_sua", "Yến mạch sữa phụ chiều", "phu", 5, {"yen_mach": 40, "sua_tuoi": 120}),
    ]


def build_and_solve_milp(
    cfg: ModelConfig,
    ingredients: Optional[Sequence[Ingredient]] = None,
    dishes: Optional[Sequence[Dish]] = None,
) -> Dict:
    """Xây dựng và giải mô hình Multi-period MILP (R1–R10) bằng SciPy HiGHS."""
    ings = list(ingredients) if ingredients is not None else default_ingredients(usda=True)
    all_dishes = list(dishes) if dishes is not None else default_dishes()
    active_dishes = [d for d in all_dishes if d.group != "phu" or cfg.enable_g_phu]
    ing_map = {ing.id: ing for ing in ings}
    T = 7

    # Tách biến gộp di_ung_nguyen_lieu thành tập nguyên liệu bị khóa và tập món bị khóa
    banned_set = set(cfg.di_ung_nguyen_lieu)
    banned_ings = {x for x in banned_set if x in ing_map}
    banned_dishes = {x for x in banned_set if x not in ing_map}

    # Indexing variables
    idx_z: Dict[int, int] = {}
    idx_y: Dict[Tuple[str, int], int] = {}
    idx_x: Dict[Tuple[str, int], int] = {}
    idx_qlong: Dict[Tuple[str, int], int] = {}
    idx_u: Dict[Tuple[str, int, int], int] = {}
    idx_q: Dict[Tuple[str, int, int], int] = {}
    idx_e: Dict[Tuple[str, int], int] = {}
    idx_f: Dict[Tuple[str, int], int] = {}
    idx_qfrz: Dict[Tuple[str, int], int] = {}
    idx_ufrz: Dict[Tuple[str, int], int] = {}

    c_list: List[float] = []
    lb_list: List[float] = []
    ub_list: List[float] = []
    int_list: List[int] = []

    def add_var(cost: float, lb: float, ub: float, is_int: int) -> int:
        v = len(c_list)
        c_list.append(cost)
        lb_list.append(lb)
        ub_list.append(ub)
        int_list.append(is_int)
        return v

    # z_t
    for t in range(T):
        if cfg.fixed_z is not None:
            v = float(cfg.fixed_z[t])
            idx_z[t] = add_var(cfg.F_trip, v, v, 1)
        elif t == 0:
            idx_z[t] = add_var(cfg.F_trip, 1.0, 1.0, 1)
        elif t in cfg.busy_days:
            idx_z[t] = add_var(cfg.F_trip, 0.0, 0.0, 1)
        else:
            idx_z[t] = add_var(cfg.F_trip, 0.0, 1.0, 1)

    # y_{i,t}
    for ing in ings:
        for t in range(T):
            ub = 0.0 if ing.id in banned_ings else 20.0 * cfg.S
            idx_y[(ing.id, t)] = add_var(ing.c * cfg.price_mult, 0.0, ub, 1)

    # X_{d,t}
    for d in active_dishes:
        blocked = (
            (d.cook_time > cfg.max_cook_time)
            or (d.id in banned_dishes)
            or any(k in banned_ings for k in d.recipe)
        )
        ub_d = 0.0 if blocked else (2.0 if d.allow_double else 1.0)
        for t in range(T):
            idx_x[(d.id, t)] = add_var(0.0, 0.0, ub_d, 1)

    # Inventory & Freezer continuous variables
    for ing in ings:
        if ing.L >= 7:
            for t in range(T):
                salvage = -cfg.alpha * (ing.c * cfg.price_mult / ing.w) if t == T - 1 else 0.0
                idx_qlong[(ing.id, t)] = add_var(salvage, 0.0, np.inf, 0)
        else:
            for t in range(T):
                for s in range(ing.L):
                    ub_init = 0.0 if (t == 0 and s >= 1) else np.inf
                    idx_u[(ing.id, t, s)] = add_var(0.0, 0.0, ub_init, 0)
                    idx_q[(ing.id, t, s)] = add_var(0.0, 0.0, ub_init, 0)
                idx_e[(ing.id, t)] = add_var(cfg.p_i / 100.0, 0.0, np.inf, 0)
                if cfg.enable_freezer and ing.can_freeze:
                    idx_f[(ing.id, t)] = add_var(0.0, 0.0, np.inf, 0)
                    idx_qfrz[(ing.id, t)] = add_var(0.0, 0.0, np.inf, 0)
                    idx_ufrz[(ing.id, t)] = add_var(0.0, 0.0, np.inf, 0)

    n_vars = len(c_list)
    rows: List[Tuple[Dict[int, float], float, float]] = []

    # R1: y_{i,t} <= M_{i,t} * z_t
    big_m = 20.0 * cfg.S
    for ing in ings:
        for t in range(T):
            rows.append(({idx_y[(ing.id, t)]: 1.0, idx_z[t]: -big_m}, -np.inf, 0.0))

    # R2 & R3: Material balance & FEFO
    for ing in ings:
        if ing.L >= 7:
            for t in range(T):
                row = {idx_qlong[(ing.id, t)]: 1.0, idx_y[(ing.id, t)]: -ing.w}
                if t >= 1:
                    row[idx_qlong[(ing.id, t - 1)]] = -1.0
                for d in active_dishes:
                    if ing.id in d.recipe:
                        row[idx_x[(d.id, t)]] = row.get(idx_x[(d.id, t)], 0.0) + cfg.S * d.recipe[ing.id]
                rows.append((row, 0.0, 0.0))
        else:
            for t in range(T):
                # R2
                r2 = {idx_u[(ing.id, t, s)]: 1.0 for s in range(ing.L)}
                if cfg.enable_freezer and ing.can_freeze:
                    r2[idx_ufrz[(ing.id, t)]] = 1.0
                for d in active_dishes:
                    if ing.id in d.recipe:
                        r2[idx_x[(d.id, t)]] = r2.get(idx_x[(d.id, t)], 0.0) - cfg.S * d.recipe[ing.id]
                rows.append((r2, 0.0, 0.0))

                # R3 age 0
                r30 = {idx_q[(ing.id, t, 0)]: 1.0, idx_y[(ing.id, t)]: -ing.w, idx_u[(ing.id, t, 0)]: 1.0}
                if cfg.enable_freezer and ing.can_freeze:
                    r30[idx_f[(ing.id, t)]] = 1.0
                rows.append((r30, 0.0, 0.0))

                # R3 age s >= 1
                if t >= 1:
                    for s in range(1, ing.L):
                        rows.append(({
                            idx_q[(ing.id, t, s)]: 1.0,
                            idx_q[(ing.id, t - 1, s - 1)]: -1.0,
                            idx_u[(ing.id, t, s)]: 1.0,
                        }, 0.0, 0.0))

                # R3 expiry
                rows.append(({idx_e[(ing.id, t)]: 1.0, idx_q[(ing.id, t, ing.L - 1)]: -1.0}, 0.0, 0.0))

                # R3 freezer balance
                if cfg.enable_freezer and ing.can_freeze:
                    rf = {idx_qfrz[(ing.id, t)]: 1.0, idx_f[(ing.id, t)]: -1.0, idx_ufrz[(ing.id, t)]: 1.0}
                    if t >= 1:
                        rf[idx_qfrz[(ing.id, t - 1)]] = -1.0
                    rows.append((rf, 0.0, 0.0))

    # R4: Peak Fridge Volume & Freezer Volume
    for t in range(T):
        r4 = {}
        r4_frz = {}
        for ing in ings:
            vf = ing.v / ing.w
            if vf <= 0:
                continue
            if ing.L >= 7:
                r4[idx_y[(ing.id, t)]] = r4.get(idx_y[(ing.id, t)], 0.0) + vf * ing.w
                if t >= 1:
                    r4[idx_qlong[(ing.id, t - 1)]] = r4.get(idx_qlong[(ing.id, t - 1)], 0.0) + vf
            else:
                r4[idx_y[(ing.id, t)]] = r4.get(idx_y[(ing.id, t)], 0.0) + vf * ing.w
                if cfg.enable_freezer and ing.can_freeze:
                    r4[idx_f[(ing.id, t)]] = r4.get(idx_f[(ing.id, t)], 0.0) - vf
                    r4_frz[idx_qfrz[(ing.id, t)]] = vf
                if t >= 1:
                    for s in range(0, ing.L - 1):
                        r4[idx_q[(ing.id, t - 1, s)]] = r4.get(idx_q[(ing.id, t - 1, s)], 0.0) + vf
        if r4:
            rows.append((r4, -np.inf, cfg.V_max))
        if cfg.enable_freezer and r4_frz:
            rows.append((r4_frz, -np.inf, cfg.V_freeze))

    # R5: Daily Nutrition Bounds
    dish_nut = {}
    for d in active_dishes:
        vals = [0.0] * 5
        for ing_id, g in d.recipe.items():
            ing = ing_map[ing_id]
            for k in range(5):
                vals[k] += (ing.nut[k] / 100.0) * g
        dish_nut[d.id] = vals

    for t in range(T):
        for k in range(5):
            r5 = {idx_x[(d.id, t)]: dish_nut[d.id][k] for d in active_dishes if dish_nut[d.id][k] > 0}
            rows.append((r5, cfg.nutri_min[k], cfg.nutri_max[k]))

    # R6: Vietnamese Meal Structure
    mc = cfg.meal_counts
    for t in range(T):
        for grp, exact in [("sang", float(mc[0])), ("tinhbot", float(mc[1])), ("man", float(mc[2])), ("rau", float(mc[3]))]:
            r6 = {idx_x[(d.id, t)]: 1.0 for d in active_dishes if d.group == grp}
            rows.append((r6, exact, exact))
        if cfg.enable_g_phu:
            r6p = {idx_x[(d.id, t)]: 1.0 for d in active_dishes if d.group == "phu"}
            rows.append((r6p, 0.0, float(cfg.g_phu_max)))

    # R7: Dish Repetition Cooldown
    if cfg.delta >= 1:
        for d in active_dishes:
            if d.allow_double:
                continue
            for t in range(T):
                win = range(t, min(T, t + cfg.delta + 1))
                rows.append(({idx_x[(d.id, tau)]: 1.0 for tau in win}, -np.inf, 1.0))

    # R9: Max trips & Cash Budget
    rows.append(({idx_z[t]: 1.0 for t in range(T)}, -np.inf, float(cfg.K_max)))
    if cfg.B_max is not None:
        rb = {idx_z[t]: cfg.F_trip for t in range(T)}
        for ing in ings:
            for t in range(T):
                rb[idx_y[(ing.id, t)]] = ing.c * cfg.price_mult
        rows.append((rb, -np.inf, float(cfg.B_max)))

    A = lil_matrix((len(rows), n_vars), dtype=float)
    row_lb = np.empty(len(rows), dtype=float)
    row_ub = np.empty(len(rows), dtype=float)
    for r_idx, (coeffs, l, u) in enumerate(rows):
        for col, val in coeffs.items():
            A[r_idx, col] = val
        row_lb[r_idx] = l
        row_ub[r_idx] = u

    res = milp(
        c=np.array(c_list, dtype=float),
        integrality=np.array(int_list, dtype=int),
        bounds=Bounds(np.array(lb_list), np.array(ub_list)),
        constraints=LinearConstraint(A.tocsc(), row_lb, row_ub),
        options={"time_limit": cfg.time_limit, "mip_rel_gap": cfg.mip_rel_gap},
    )

    is_infeasible = (res.status == 2) or (res.x is None)
    out = {
        "status": int(res.status),
        "success": bool(res.success),
        "feasible": not is_infeasible,
        "headline": INFEASIBLE_LABEL if is_infeasible else "Khả thi",
        "message": INFEASIBLE_LABEL if is_infeasible else str(res.message),
        "n_vars": n_vars,
        "n_int": int(sum(int_list)),
        "n_constraints": len(rows),
        "obj": float(res.fun) if res.fun is not None else None,
        "lb": float(res.mip_dual_bound) if getattr(res, "mip_dual_bound", None) is not None else None,
        "gap": float(res.mip_gap) if getattr(res, "mip_gap", None) is not None else None,
    }
    if res.x is not None:
        x = res.x
        z_sol = [int(round(x[idx_z[t]])) for t in range(T)]
        pack_cost = sum(ing.c * cfg.price_mult * round(x[idx_y[(ing.id, t)]]) for ing in ings for t in range(T))
        trip_cost = cfg.F_trip * sum(z_sol)
        waste_g = sum(x[idx_e[(ing.id, t)]] for ing in ings if ing.L < 7 for t in range(T))
        chosen_dishes = [
            [d.id for d in active_dishes for _ in range(int(round(x[idx_x[(d.id, t)]])))]
            for t in range(T)
        ]
        purchased_ings = {
            ing.id: sum(int(round(x[idx_y[(ing.id, t)]])) for t in range(T))
            for ing in ings
            if sum(int(round(x[idx_y[(ing.id, t)]])) for t in range(T)) > 0
        }
        out.update({
            "z": z_sol,
            "trips": sum(z_sol),
            "cash": round(pack_cost + trip_cost, 2),
            "waste_g": round(waste_g, 1),
            "chosen_dishes": chosen_dishes,
            "purchased_ings": purchased_ings,
        })
    return out
