// =========================================================================
// js/tests/anti_loophole_tests.js — Bộ 10 bài kiểm thử chống lách luật R1–R10
// Học phần Tối ưu hóa (MAT2407) — Nhóm 11
// Chạy tự động khi tải trang và có thể gọi lại bằng: window.runAntiLoopholeTests()
// =========================================================================
function runAntiLoopholeTests() {
  const results = [];
  function record(id, name, passed, detail) {
    results.push({ id, name, passed, detail });
  }

  // T01: Hồ sơ Nam mặc định khả thi và vượt qua toàn bộ kiểm định cứng R1–R10
  try {
    const st = DEFAULT_STATE();
    const sol = runHeuristicEstimator(st);
    const chk = sol.feasible ? checkHardConstraints(sol, st) : { passed: false, violations: [sol.reason] };
    record('T01', 'Nam mặc định khả thi (R1–R10)', sol.feasible && chk.passed,
      sol.feasible ? `Z=${sol.zTotal.toFixed(1)} kVND, ${sol.trips} chuyến` : chk.violations.join('; '));
  } catch (e) {
    record('T01', 'Nam mặc định khả thi (R1–R10)', false, String(e));
  }

  // T02: Hồ sơ Nữ mặc định khả thi và vượt qua toàn bộ kiểm định cứng R1–R10
  try {
    const st = {
      ...DEFAULT_STATE(),
      nutriProfile: 'female',
      nutri: { kcal: [1750, 2100], pro: [55, 100], fat: [35, 65], carb: [220, 340], fib: [12, 40] }
    };
    const sol = runHeuristicEstimator(st);
    const chk = sol.feasible ? checkHardConstraints(sol, st) : { passed: false, violations: [sol.reason] };
    record('T02', 'Nữ mặc định khả thi (R1–R10)', sol.feasible && chk.passed,
      sol.feasible ? `Z=${sol.zTotal.toFixed(1)} kVND` : chk.violations.join('; '));
  } catch (e) {
    record('T02', 'Nữ mặc định khả thi (R1–R10)', false, String(e));
  }

  // T03: Chất xơ >= 18g/ngày khi tắt G_phụ bắt buộc vô nghiệm -> "Không dành cho người"
  try {
    const st = {
      ...DEFAULT_STATE(),
      enableGPhu: false,
      nutri: { kcal: [2100, 2450], pro: [65, 120], fat: [40, 75], carb: [260, 360], fib: [18, 40] }
    };
    const sol = runHeuristicEstimator(st);
    const ok = !sol.feasible && sol.headline === 'Không dành cho người';
    record('T03', 'Xơ ≥ 18g không G_phụ -> "Không dành cho người"', ok, sol.headline);
  } catch (e) {
    record('T03', 'Xơ ≥ 18g không G_phụ -> "Không dành cho người"', false, String(e));
  }

  // T04: Chất xơ >= 18g/ngày khi bật G_phụ phải khả thi và đạt R5 từng ngày
  try {
    const st = {
      ...DEFAULT_STATE(),
      enableGPhu: true,
      gPhuMax: 2,
      nutri: { kcal: [2100, 2450], pro: [65, 120], fat: [40, 75], carb: [260, 360], fib: [18, 40] }
    };
    const sol = runHeuristicEstimator(st);
    const chk = sol.feasible ? checkHardConstraints(sol, st) : { passed: false, violations: [sol.reason] };
    record('T04', 'Xơ ≥ 18g bật G_phụ khả thi', sol.feasible && chk.passed,
      sol.feasible ? `Z=${sol.zTotal.toFixed(1)} kVND` : chk.violations.join('; '));
  } catch (e) {
    record('T04', 'Xơ ≥ 18g bật G_phụ khả thi', false, String(e));
  }

  // T05: Biến gộp diUngNguyenLieu khóa nguyên liệu ('tom_the') -> không mua & không nấu món tôm
  try {
    const st = { ...DEFAULT_STATE(), diUngNguyenLieu: ['tom_the'] };
    const sol = runHeuristicEstimator(st);
    const hasShrimpDish = sol.feasible && sol.menu.some(d =>
      ['sang', 'tinhbot', 'man', 'rau', 'phu'].some(g => d[g].some(x => x.id === 'm_tomrim'))
    );
    const hasShrimpBuy = sol.feasible && sol.purchases.some(p => (p.tom_the || 0) > 0);
    const ok = sol.feasible && !hasShrimpDish && !hasShrimpBuy && checkHardConstraints(sol, st).passed;
    record('T05', 'Dị ứng nguyên liệu khóa y_{i,t} và món chứa nguyên liệu', ok, 'tom_the bị khóa hoàn toàn');
  } catch (e) {
    record('T05', 'Dị ứng nguyên liệu khóa y_{i,t} và món chứa nguyên liệu', false, String(e));
  }

  // T06: Biến gộp diUngNguyenLieu khóa trực tiếp món ('m_bachi') -> không xuất hiện trong thực đơn
  try {
    const st = { ...DEFAULT_STATE(), diUngNguyenLieu: ['m_bachi'] };
    const sol = runHeuristicEstimator(st);
    const hasBachi = sol.feasible && sol.menu.some(d =>
      ['sang', 'tinhbot', 'man', 'rau', 'phu'].some(g => d[g].some(x => x.id === 'm_bachi'))
    );
    const ok = sol.feasible && !hasBachi && checkHardConstraints(sol, st).passed;
    record('T06', 'Dị ứng nguyên liệu khóa món ăn trực tiếp X_{d,t}=0', ok, 'm_bachi bị loại bỏ');
  } catch (e) {
    record('T06', 'Dị ứng nguyên liệu khóa món ăn trực tiếp X_{d,t}=0', false, String(e));
  }

  // T07: Chống lách luật dinh dưỡng R5 (ép giả mạo dailyNut nhưng món thực tế thiếu chất)
  try {
    const st = DEFAULT_STATE();
    const sol = runHeuristicEstimator(st);
    const tampered = JSON.parse(JSON.stringify(sol));
    tampered.menu[0].man = [DISH_MAP.m_dauphu, DISH_MAP.m_dauphu];
    tampered.dailyNut[0] = [2300, 80, 50, 300, 15];
    const chk = checkHardConstraints(tampered, st);
    record('T07', 'Chống lách luật R5 (tính lại dinh dưỡng từ món thực)', !chk.passed,
      chk.violations[0] || 'Đã bắt vi phạm');
  } catch (e) {
    record('T07', 'Chống lách luật R5 (tính lại dinh dưỡng từ món thực)', false, String(e));
  }

  // T08: Chống lách luật giãn cách lặp món R7 (delta = 2)
  try {
    const st = DEFAULT_STATE();
    const sol = runHeuristicEstimator(st);
    const tampered = JSON.parse(JSON.stringify(sol));
    tampered.menu[1].man[0] = tampered.menu[0].man[0];
    const chk = checkHardConstraints(tampered, st);
    record('T08', 'Chống lách luật R7 (giãn cách lặp món Δ)', !chk.passed,
      chk.violations.find(v => v.startsWith('R7')) || 'Đã bắt vi phạm R7');
  } catch (e) {
    record('T08', 'Chống lách luật R7 (giãn cách lặp món Δ)', false, String(e));
  }

  // T09: Ngân sách bất khả thi (B_max = 100 kVND) -> "Không dành cho người"
  try {
    const st = { ...DEFAULT_STATE(), enableBudget: true, B_max: 100 };
    const sol = runHeuristicEstimator(st);
    const ok = !sol.feasible && sol.headline === 'Không dành cho người';
    record('T09', 'Ngân sách 100k bất khả thi -> "Không dành cho người"', ok, sol.headline);
  } catch (e) {
    record('T09', 'Ngân sách 100k bất khả thi -> "Không dành cho người"', false, String(e));
  }

  // T10: Loại toàn bộ 6 món sáng qua biến Dị ứng nguyên liệu -> "Không dành cho người"
  try {
    const allSang = DISHES.filter(d => d.group === 'sang').map(d => d.id);
    const st = { ...DEFAULT_STATE(), diUngNguyenLieu: allSang };
    const sol = runHeuristicEstimator(st);
    const ok = !sol.feasible && sol.headline === 'Không dành cho người';
    record('T10', 'Khóa toàn bộ nhóm sáng -> "Không dành cho người"', ok, sol.headline);
  } catch (e) {
    record('T10', 'Khóa toàn bộ nhóm sáng -> "Không dành cho người"', false, String(e));
  }

  const passedCount = results.filter(r => r.passed).length;
  if (typeof console !== 'undefined' && console.groupCollapsed) {
    console.groupCollapsed(`[MAT2407 · Nhóm 11] Anti-Loophole Suite: ${passedCount}/${results.length} đạt`);
    console.table(results);
    console.groupEnd();
  }
  return { passedCount, total: results.length, results };
}

window.runAntiLoopholeTests = runAntiLoopholeTests;
window.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    if (typeof runAntiLoopholeTests === 'function') runAntiLoopholeTests();
  }, 50);
});
