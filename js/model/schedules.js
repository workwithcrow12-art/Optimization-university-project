// =========================================================================
// js/model/schedules.js — Sinh 64 lịch đi chợ (z_1 = 1), lọc theo min L thực tế
// Học phần Tối ưu hóa (MAT2407) — Nhóm 11
// =========================================================================
function getShelfLife(ing, st) {
  return st.shelfMode === 'usda' ? ing.L_usda : ing.L_base;
}

function getEffectiveMinShelfLife(st) {
  const { bannedIngs } = splitDiUngNguyenLieu(st.diUngNguyenLieu);
  const perishLives = INGREDIENTS
    .filter(ing => !bannedIngs.has(ing.id))
    .filter(ing => {
      const L = getShelfLife(ing, st);
      if (L >= 7) return false;
      if (st.enableFreezer && ing.type === 'freeze' && st.V_freeze > 0) return false;
      return true;
    })
    .map(ing => getShelfLife(ing, st));
  if (perishLives.length === 0) return 7;
  return Math.max(2, Math.min(...perishLives));
}

function generateFeasibleSchedules(st) {
  if (st.schedMode === 'daily') {
    if (7 > st.K_max) return [];
    return [[1, 1, 1, 1, 1, 1, 1]];
  }
  if (st.schedMode === 'fixed_1001001') {
    if (3 > st.K_max) return [];
    return [[1, 0, 0, 1, 0, 0, 1]];
  }
  if (st.schedMode === 'custom') {
    const bits = st.customDays.map((v, i) => (i === 0 ? 1 : (v ? 1 : 0)));
    const trips = bits.reduce((a, b) => a + b, 0);
    if (trips > st.K_max) return [];
    return [bits];
  }

  const minL = getEffectiveMinShelfLife(st);
  const schedules = [];
  for (let mask = 0; mask < 64; mask++) {
    const bits = [1];
    for (let k = 0; k < 6; k++) bits.push((mask >> (5 - k)) & 1);

    const trips = bits.reduce((a, b) => a + b, 0);
    if (trips > st.K_max) continue;

    let violatesBusy = false;
    for (let t = 1; t < 7; t++) {
      if (st.busyDays[t] && bits[t] === 1) {
        violatesBusy = true;
        break;
      }
    }
    if (violatesBusy) continue;

    if (!st.enableFreezer) {
      const maxGap = Math.max(3, minL);
      const tripDays = [];
      bits.forEach((b, idx) => { if (b === 1) tripDays.push(idx + 1); });
      let ok = true;
      for (let i = 0; i < tripDays.length - 1; i++) {
        if (tripDays[i + 1] - tripDays[i] > maxGap) ok = false;
      }
      if (7 - tripDays[tripDays.length - 1] + 1 > maxGap) ok = false;
      if (!ok) continue;
    }
    schedules.push(bits);
  }
  return schedules;
}
