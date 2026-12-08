// =========================================================================
// js/solver/checks.js — Kiểm tra R1–R10 như ràng buộc cứng; vi phạm thì loại ngay
// Học phần Tối ưu hóa (MAT2407) — Nhóm 11 (Chống lách luật tuyệt đối)
// =========================================================================
function checkHardConstraints(plan, st) {
  const violations = [];
  const EPS = 1e-4;
  const { bannedIngs, bannedDishes } = splitDiUngNguyenLieu(st.diUngNguyenLieu);

  // R1 & R10: z_1 = 1, chỉ mua vào ngày z_t = 1, tuân thủ ngày bận & K_max
  if (!plan.z || plan.z.length !== 7 || plan.z[0] !== 1) {
    violations.push('R1: Ngày đầu tuần phải đi chợ (z₁ = 1).');
  }
  if (plan.trips > st.K_max) {
    violations.push(`R9: Số chuyến đi chợ (${plan.trips}) vượt K_max = ${st.K_max}.`);
  }
  for (let t = 0; t < 7; t++) {
    if (plan.z[t] === 0 && Object.keys(plan.purchases[t] || {}).length > 0) {
      violations.push(`R1: Phát sinh mua hàng ở ${DAYS[t]} khi z_${t + 1} = 0.`);
    }
    if (st.schedMode === 'auto' && t > 0 && st.busyDays[t] && plan.z[t] === 1) {
      violations.push(`R10: Đi chợ vào ngày bận ${DAYS[t]}.`);
    }
    // Kiểm tra không mua nguyên liệu nằm trong biến gộp Dị ứng nguyên liệu
    for (const ingId of Object.keys(plan.purchases[t] || {})) {
      if (bannedIngs.has(ingId)) {
        violations.push(`R8: Giỏ hàng ${DAYS[t]} chứa nguyên liệu dị ứng "${ING_MAP[ingId].name}".`);
      }
    }
  }

  // R2 & R3: Đủ nguyên liệu chế biến & bảo toàn khối lượng FEFO
  if (plan.unmetDemandGrams > 1e-3) {
    violations.push(`R2/R3: Thiếu ${plan.unmetDemandGrams.toFixed(0)}g nguyên liệu do khoảng cách giữa 2 chuyến vượt hạn dùng L_i.`);
  }
  for (const item of Object.values(plan.ingSummary || {})) {
    const massDiff = Math.abs(item.boughtGrams - (item.totalDem + item.endInv + item.wasteGrams));
    if (massDiff > 0.5) {
      violations.push(`R2/R3: Sai lệch bảo toàn khối lượng nguyên liệu "${item.name}" (${massDiff.toFixed(1)}g).`);
    }
  }

  // R4: Dung tích ngăn mát & ngăn đá
  if (plan.maxFridge > st.V_max + 1e-3) {
    violations.push(`R4: Đỉnh ngăn mát ${plan.maxFridge.toFixed(2)} L vượt V_max = ${st.V_max} L.`);
  }
  if (st.enableFreezer && plan.maxFreezer > st.V_freeze + 1e-3) {
    violations.push(`R4: Ngăn đá ${plan.maxFreezer.toFixed(2)} L vượt V_freeze = ${st.V_freeze} L.`);
  }

  // R5: Định mức dinh dưỡng 2 đầu CỨNG cho cả 5 chỉ tiêu trên mọi ngày t = 1..7
  const bounds = [st.nutri.kcal, st.nutri.pro, st.nutri.fat, st.nutri.carb, st.nutri.fib];
  const names = ['Năng lượng (kcal)', 'Chất đạm (g)', 'Chất béo (g)', 'Tinh bột (g)', 'Chất xơ (g)'];
  for (let t = 0; t < 7; t++) {
    // Tính lại trực tiếp từ thực đơn (không tin giá trị cache để chống lách luật)
    const exactNut = [0, 0, 0, 0, 0];
    for (const g of ['sang', 'tinhbot', 'man', 'rau', 'phu']) {
      for (const d of plan.menu[t][g]) {
        for (let k = 0; k < 5; k++) exactNut[k] += d.nut[k];
      }
    }
    for (let k = 0; k < 5; k++) {
      const val = exactNut[k];
      if (val < bounds[k][0] - EPS) {
        violations.push(`R5: ${DAYS[t]} thiếu ${names[k]} (${val.toFixed(1)} < ${bounds[k][0]}).`);
      }
      if (val > bounds[k][1] + EPS) {
        violations.push(`R5: ${DAYS[t]} vượt ${names[k]} (${val.toFixed(1)} > ${bounds[k][1]}).`);
      }
    }
  }

  // R6: Cấu trúc bữa ăn Việt Nam
  for (let t = 0; t < 7; t++) {
    for (const g of ['sang', 'tinhbot', 'man', 'rau']) {
      if (plan.menu[t][g].length !== st.mealCounts[g]) {
        violations.push(`R6: ${DAYS[t]} nhóm "${DISH_GROUP_LABELS[g]}" có ${plan.menu[t][g].length} suất (yêu cầu ${st.mealCounts[g]}).`);
      }
    }
    const maxPhu = st.enableGPhu ? st.gPhuMax : 0;
    if (plan.menu[t].phu.length > maxPhu) {
      violations.push(`R6: ${DAYS[t]} vượt số suất nhóm phụ (${plan.menu[t].phu.length} > ${maxPhu}).`);
    }
  }

  // R7: Giãn cách lặp món (cửa sổ trượt [t, t + delta], trừ món allowDouble như cơm trắng)
  const lastDay = {};
  for (let t = 0; t < 7; t++) {
    const usedToday = new Set();
    for (const g of ['sang', 'tinhbot', 'man', 'rau', 'phu']) {
      for (const d of plan.menu[t][g]) {
        if (!d.allowDouble) {
          if (usedToday.has(d.id)) {
            violations.push(`R7: Món "${d.name}" xuất hiện quá 1 lần trong ${DAYS[t]}.`);
          }
          usedToday.add(d.id);
          if (st.delta >= 1 && lastDay[d.id] !== undefined && (t - lastDay[d.id]) <= st.delta) {
            violations.push(`R7: Món "${d.name}" lặp lại trong cửa sổ Δ=${st.delta} ngày (${DAYS[lastDay[d.id]]} & ${DAYS[t]}).`);
          }
          lastDay[d.id] = t;
        }
      }
    }
  }

  // R8: Biến gộp Dị ứng nguyên liệu (nguyên liệu + món ăn) & thời gian nấu
  for (let t = 0; t < 7; t++) {
    for (const g of ['sang', 'tinhbot', 'man', 'rau', 'phu']) {
      for (const d of plan.menu[t][g]) {
        if (bannedDishes.has(d.id)) {
          violations.push(`R8: ${DAYS[t]} chứa món bị loại trừ "${d.name}" (Dị ứng nguyên liệu).`);
        }
        for (const ingId of Object.keys(d.recipe)) {
          if (bannedIngs.has(ingId)) {
            violations.push(`R8: ${DAYS[t]} món "${d.name}" chứa nguyên liệu dị ứng "${ING_MAP[ingId].name}".`);
          }
        }
        if (d.cookTime > st.maxCookTime) {
          violations.push(`R8: ${DAYS[t]} món "${d.name}" cần ${d.cookTime} phút (> ${st.maxCookTime} phút).`);
        }
      }
    }
  }

  // R9: Ngân sách tiền mặt
  if (st.enableBudget && plan.zCash > st.B_max + 1e-3) {
    violations.push(`R9: Chi tiền mặt ${plan.zCash.toFixed(1)} kVND vượt B_max = ${st.B_max} kVND.`);
  }

  return {
    passed: violations.length === 0,
    violations
  };
}
