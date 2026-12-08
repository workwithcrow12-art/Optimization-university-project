// =========================================================================
// js/model/state.js — Trạng thái mô hình, biến gộp diUngNguyenLieu & kiểm tra
// Học phần Tối ưu hóa (MAT2407) — Nhóm 11
// =========================================================================
const INFEASIBLE_HEADLINE = 'Không dành cho người';
const STORAGE_KEY_NHOM11 = 'mat2407_nhom11_milp_state_v2';

const DEFAULT_STATE = () => ({
  S: 1,
  F_trip: 10,
  enableSalvage: true,
  alpha: 0.90,
  p_i: 5.0,
  priceMult: 1.0,
  schedMode: 'auto',
  K_max: 7,
  busyDays: [false, false, false, false, false, false, false],
  customDays: [true, false, false, true, false, false, true],
  V_max: 20,
  enableFreezer: true,
  V_freeze: 6,
  shelfMode: 'usda',
  r4Mode: 'peak',
  nutriProfile: 'male',
  nutri: {
    kcal: [2100, 2450],
    pro: [65, 120],
    fat: [40, 75],
    carb: [260, 360],
    fib: [12, 40]
  },
  mealCounts: { sang: 1, tinhbot: 2, man: 2, rau: 2 },
  enableGPhu: false,
  gPhuMax: 2,
  delta: 2,
  maxCookTime: 25,
  enableBudget: false,
  B_max: 900,
  // Biến gộp duy nhất: chứa cả mã nguyên liệu (y_{i,t} = 0) và mã món ăn (X_{d,t} = 0)
  diUngNguyenLieu: []
});

// Tách biến gộp diUngNguyenLieu phục vụ kiểm tra ràng buộc R8 (không tách thành 2 biến state)
function splitDiUngNguyenLieu(list) {
  const arr = Array.isArray(list) ? list : [];
  const bannedIngs = new Set();
  const bannedDishes = new Set();
  for (const id of arr) {
    if (ING_MAP[id]) bannedIngs.add(id);
    else if (DISH_MAP[id]) bannedDishes.add(id);
  }
  return { bannedIngs, bannedDishes };
}

function getDishBlockReason(dish, st) {
  const { bannedIngs, bannedDishes } = splitDiUngNguyenLieu(st.diUngNguyenLieu);
  if (bannedDishes.has(dish.id)) return { blocked: true, direct: true, reason: 'Đã chọn loại trừ' };
  const hitIngs = Object.keys(dish.recipe).filter(id => bannedIngs.has(id));
  if (hitIngs.length > 0) {
    const names = hitIngs.map(id => ING_MAP[id].name).join(', ');
    return { blocked: true, direct: false, reason: `Chứa ${names}` };
  }
  if (dish.cookTime > st.maxCookTime) {
    return { blocked: true, direct: false, reason: `Nấu ${dish.cookTime}p > ${st.maxCookTime}p` };
  }
  return { blocked: false, direct: false, reason: '' };
}

function validateState(st) {
  const errors = [];
  if (!Number.isInteger(st.S) || st.S < 1) errors.push('Số sinh viên S phải là số nguyên ≥ 1.');
  if (st.F_trip < 0) errors.push('Phí đi chợ F_trip không thể âm.');
  if (st.enableSalvage && (st.alpha < 0 || st.alpha > 1)) errors.push('Hệ số thu hồi α phải nằm trong [0, 1].');
  if (st.p_i < 0) errors.push('Mức phạt p_i không thể âm.');
  if (st.K_max < 1 || st.K_max > 7) errors.push('Số chuyến K_max phải nằm trong [1, 7].');
  if (st.V_max <= 0) errors.push('Dung tích ngăn mát V_max phải > 0.');
  if (st.enableFreezer && st.V_freeze < 0) errors.push('Dung tích ngăn đá V_freeze không thể âm.');
  if (st.enableBudget && st.B_max <= 0) errors.push('Ngân sách tiền mặt B_max phải > 0.');
  for (const [k, pair] of Object.entries(st.nutri)) {
    if (pair[0] > pair[1]) {
      errors.push(`Ngưỡng dinh dưỡng "${k}": cận dưới (${pair[0]}) lớn hơn cận trên (${pair[1]}).`);
    }
  }
  return errors;
}
