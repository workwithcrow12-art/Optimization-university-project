"""
python/test_model.py — Bộ kiểm thử đơn vị chống lách luật cho MILP (SciPy HiGHS)
Học phần Tối ưu hóa (MAT2407) — Nhóm 11, HUS, ĐHQGHN.
"""
import unittest
from model import INFEASIBLE_LABEL, ModelConfig, build_and_solve_milp


class TestMILPModelNhom11(unittest.TestCase):
    def test_01_fixed_schedule_1001001_feasible(self):
        cfg = ModelConfig(
            fixed_z=(1, 0, 0, 1, 0, 0, 1),
            enable_freezer=True,
            V_freeze=6.0,
            alpha=0.90,
            time_limit=8.0,
        )
        res = build_and_solve_milp(cfg)
        self.assertIn(res["status"], (0, 1))
        self.assertTrue(res["feasible"])
        self.assertIsNotNone(res["obj"])
        self.assertEqual(res["trips"], 3)
        self.assertGreater(res["n_vars"], 1000)

    def test_02_fiber_18g_infeasible_without_g_phu(self):
        cfg = ModelConfig(
            fixed_z=(1, 0, 0, 1, 0, 0, 1),
            enable_g_phu=False,
            nutri_min=(2100.0, 65.0, 40.0, 260.0, 18.0),
            time_limit=5.0,
        )
        res = build_and_solve_milp(cfg)
        self.assertEqual(res["status"], 2)  # Proven Infeasible
        self.assertFalse(res["feasible"])
        self.assertEqual(res["headline"], INFEASIBLE_LABEL)
        self.assertEqual(res["headline"], "Không dành cho người")

    def test_03_fiber_18g_feasible_with_g_phu(self):
        cfg = ModelConfig(
            fixed_z=(1, 0, 0, 1, 0, 0, 1),
            enable_g_phu=True,
            g_phu_max=2,
            nutri_min=(2100.0, 65.0, 40.0, 260.0, 18.0),
            time_limit=8.0,
        )
        res = build_and_solve_milp(cfg)
        self.assertIn(res["status"], (0, 1))
        self.assertTrue(res["feasible"])
        self.assertIsNotNone(res["obj"])

    def test_04_unified_di_ung_nguyen_lieu_blocks_ingredient_and_dish(self):
        # Gộp cả nguyên liệu dị ứng (tom_the) và món không thích (m_bachi) trong 1 biến
        cfg = ModelConfig(
            fixed_z=(1, 0, 0, 1, 0, 0, 1),
            di_ung_nguyen_lieu=("tom_the", "m_bachi"),
            time_limit=8.0,
        )
        res = build_and_solve_milp(cfg)
        self.assertTrue(res["feasible"])
        self.assertNotIn("tom_the", res["purchased_ings"])
        for day_dishes in res["chosen_dishes"]:
            self.assertNotIn("m_tomrim", day_dishes)
            self.assertNotIn("m_bachi", day_dishes)

    def test_05_impossible_budget_returns_khong_danh_cho_nguoi(self):
        cfg = ModelConfig(
            fixed_z=(1, 0, 0, 1, 0, 0, 1),
            B_max=100.0,
            time_limit=5.0,
        )
        res = build_and_solve_milp(cfg)
        self.assertEqual(res["status"], 2)
        self.assertFalse(res["feasible"])
        self.assertEqual(res["headline"], "Không dành cho người")

    def test_06_banning_all_breakfast_returns_khong_danh_cho_nguoi(self):
        all_sang = ("s_yenmach", "s_banhmi", "s_mitrung", "s_khoailang", "s_bunthit", "s_comrang")
        cfg = ModelConfig(
            fixed_z=(1, 0, 0, 1, 0, 0, 1),
            di_ung_nguyen_lieu=all_sang,
            time_limit=5.0,
        )
        res = build_and_solve_milp(cfg)
        self.assertEqual(res["status"], 2)
        self.assertFalse(res["feasible"])
        self.assertEqual(res["headline"], "Không dành cho người")


if __name__ == "__main__":
    unittest.main()
