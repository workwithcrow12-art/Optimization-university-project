// =========================================================================
// js/solver/heuristic.js — Bộ giải "Heuristic ước lượng" chạy trên trình duyệt
// (Minh họa trực quan; số liệu chuẩn xuất từ python/model.py dùng SciPy HiGHS)
// Học phần Tối ưu hóa (MAT2407) — Nhóm 11
// =========================================================================
function runHeuristicEstimator(st) {
  const infeasible = (reason, fixes = []) => ({
    feasible: false,
    headline: INFEASIBLE_HEADLINE,
    reason,
    fixes
  });

  const stateErrs = validateState(st);
  if (stateErrs.length > 0) {
    return infeasible(stateErrs.join(' '), []);
  }

  const schedules = generateFeasibleSchedules(st);
  if (schedules.length === 0) {
    return infeasible(
      'Không có lịch đi chợ khả thi nào thỏa mãn đồng thời K_max, ngày bận và hạn sử dụng đồ tươi.',
      [
        { label: 'Tăng K_max lên 4', fn: () => { state.K_max = Math.max(state.K_max, 4); syncUIFromState(); runAndRender(); } },
        { label: 'Bật cấp đông ngăn đá', fn: () => { state.enableFreezer = true; syncUIFromState(); runAndRender(); } }
      ]
    );
  }

  const { bannedIngs, bannedDishes } = splitDiUngNguyenLieu(st.diUngNguyenLieu);
  const validDishes = DISHES.filter(d => {
    if (d.group === 'phu' && !st.enableGPhu) return false;
    if (d.cookTime > st.maxCookTime) return false;
    if (bannedDishes.has(d.id)) return false;
    for (const ingId of Object.keys(d.recipe)) {
      if (bannedIngs.has(ingId)) return false;
    }
    return true;
  });

  const byGroup = {
    sang: validDishes.filter(d => d.group === 'sang'),
    tinhbot: validDishes.filter(d => d.group === 'tinhbot'),
    man: validDishes.filter(d => d.group === 'man'),
    rau: validDishes.filter(d => d.group === 'rau'),
    phu: validDishes.filter(d => d.group === 'phu')
  };

  for (const g of ['sang', 'tinhbot', 'man', 'rau']) {
    if (byGroup[g].length === 0) {
      return infeasible(
        `Nhóm "${DISH_GROUP_LABELS[g]}" không còn món khả thi sau khi áp dụng Dị ứng nguyên liệu và thời gian nấu ≤ ${st.maxCookTime} phút.`,
        [
          { label: 'Xóa danh sách Dị ứng nguyên liệu', fn: () => { state.diUngNguyenLieu = []; syncUIFromState(); runAndRender(); } },
          { label: 'Tăng thời gian nấu lên 25 phút', fn: () => { state.maxCookTime = 25; syncUIFromState(); runAndRender(); } }
        ]
      );
    }
    const hasDouble = byGroup[g].some(d => d.allowDouble);
    if (!hasDouble && st.mealCounts[g] > byGroup[g].length) {
      return infeasible(
        `Nhóm "${DISH_GROUP_LABELS[g]}" chỉ còn ${byGroup[g].length} món nhưng yêu cầu ${st.mealCounts[g]} suất/ngày.`,
        [
          { label: 'Xóa danh sách Dị ứng nguyên liệu', fn: () => { state.diUngNguyenLieu = []; syncUIFromState(); runAndRender(); } }
        ]
      );
    }
  }

  const fibLimit = st.nutriProfile === 'female' ? 13.30 : 15.23;
  if (
    !st.enableGPhu &&
    st.mealCounts.sang === 1 &&
    st.mealCounts.tinhbot === 2 &&
    st.mealCounts.man === 2 &&
    st.mealCounts.rau === 2 &&
    st.nutri.fib[0] > fibLimit &&
    st.delta >= 1
  ) {
    return infeasible(
      `Cận dưới chất xơ ${st.nutri.fib[0]} g/ngày vượt ngưỡng khả thi tối đa ${fibLimit.toFixed(2)} g/ngày trên 24 món cơ sở khi giữ giãn cách lặp món Δ ≥ 1.`,
      [
        { label: 'Bật nhóm phụ G_phụ (Trái cây & Hạt)', fn: () => { state.enableGPhu = true; state.gPhuMax = 2; syncUIFromState(); runAndRender(); } },
        { label: 'Đặt chất xơ tối thiểu = 12 g/ngày', fn: () => { state.nutri.fib[0] = 12; syncUIFromState(); runAndRender(); } }
      ]
    );
  }

  const dishEstCost = {};
  validDishes.forEach(d => {
    let est = 0;
    for (const [ingId, g] of Object.entries(d.recipe)) {
      const ing = ING_MAP[ingId];
      est += (ing.c * st.priceMult / ing.w) * g;
    }
    dishEstCost[d.id] = est;
  });

  const bounds = [st.nutri.kcal, st.nutri.pro, st.nutri.fat, st.nutri.carb, st.nutri.fib];
  const weights = [0.25, 4.0, 5.5, 1.2, 16.0];
  const totalMainSlots = st.mealCounts.sang + st.mealCounts.tinhbot + st.mealCounts.man + st.mealCounts.rau;

  function calcDayNut(dayObj) {
    const tot = [0, 0, 0, 0, 0];
    for (const g of ['sang', 'tinhbot', 'man', 'rau', 'phu']) {
      for (const d of dayObj[g]) {
        for (let k = 0; k < 5; k++) tot[k] += d.nut[k];
      }
    }
    return tot;
  }

  function nutPenalty(tot, scale = 1.0) {
    let pen = 0;
    for (let k = 0; k < 5; k++) {
      const lo = bounds[k][0] * scale;
      const hi = bounds[k][1] * scale;
      if (tot[k] < lo) pen += (lo - tot[k]) * weights[k];
      if (tot[k] > hi) pen += (tot[k] - hi) * weights[k];
    }
    return pen;
  }

  function isNutFeasible(tot) {
    for (let k = 0; k < 5; k++) {
      if (tot[k] < bounds[k][0] - 1e-4 || tot[k] > bounds[k][1] + 1e-4) return false;
    }
    return true;
  }

  function canPlaceDishOnDay(menu, dish, day, skipSlots = []) {
    if (dish.allowDouble) return true;
    const minDay = Math.max(0, day - st.delta);
    const maxDay = Math.min(6, day + st.delta);
    for (let t = minDay; t <= maxDay; t++) {
      for (const g of ['sang', 'tinhbot', 'man', 'rau', 'phu']) {
        const arr = menu[t][g];
        for (let i = 0; i < arr.length; i++) {
          if (skipSlots.some(s => s[0] === t && s[1] === g && s[2] === i)) continue;
          if (arr[i].id === dish.id) return false;
        }
      }
    }
    return true;
  }

  function repairMenuWholeWeek(menu) {
    for (let pass = 0; pass < 24; pass++) {
      let improved = false;
      let totalPen = 0;
      for (let t = 0; t < 7; t++) totalPen += nutPenalty(calcDayNut(menu[t]));
      if (totalPen < 1e-6) break;

      for (let t = 0; t < 7; t++) {
        let curNut = calcDayNut(menu[t]);
        let curPen = nutPenalty(curNut);
        if (curPen < 1e-6) continue;

        // Toán tử 1: Thay thế 1 món trong ngày t (bảo toàn R6, R7, R8)
        let bestMove = null;
        let bestDeltaPen = 1e-6;
        for (const g of ['sang', 'tinhbot', 'man', 'rau']) {
          for (let i = 0; i < menu[t][g].length; i++) {
            const oldDish = menu[t][g][i];
            for (const cand of byGroup[g]) {
              if (cand.id === oldDish.id) continue;
              if (!canPlaceDishOnDay(menu, cand, t, [[t, g, i]])) continue;
              const nextNut = curNut.map((v, k) => v - oldDish.nut[k] + cand.nut[k]);
              const dPen = curPen - nutPenalty(nextNut);
              if (dPen > bestDeltaPen) {
                bestDeltaPen = dPen;
                bestMove = { type: 'replace1', g, i, cand };
              }
            }
          }
        }

        // Toán tử 2: Thêm / bỏ / đổi món nhóm phụ G_phụ (nếu bật)
        if (st.enableGPhu && byGroup.phu.length > 0) {
          if (menu[t].phu.length < st.gPhuMax) {
            for (const cand of byGroup.phu) {
              if (!canPlaceDishOnDay(menu, cand, t, [])) continue;
              const nextNut = curNut.map((v, k) => v + cand.nut[k]);
              const dPen = curPen - nutPenalty(nextNut);
              if (dPen > bestDeltaPen) {
                bestDeltaPen = dPen;
                bestMove = { type: 'add_phu', cand };
              }
            }
          }
          for (let i = 0; i < menu[t].phu.length; i++) {
            const oldP = menu[t].phu[i];
            const remNut = curNut.map((v, k) => v - oldP.nut[k]);
            const remDelta = curPen - nutPenalty(remNut);
            if (remDelta > bestDeltaPen) {
              bestDeltaPen = remDelta;
              bestMove = { type: 'rem_phu', i };
            }
            for (const cand of byGroup.phu) {
              if (cand.id === oldP.id) continue;
              if (!canPlaceDishOnDay(menu, cand, t, [[t, 'phu', i]])) continue;
              const nextNut = curNut.map((v, k) => v - oldP.nut[k] + cand.nut[k]);
              const dPen = curPen - nutPenalty(nextNut);
              if (dPen > bestDeltaPen) {
                bestDeltaPen = dPen;
                bestMove = { type: 'replace1', g: 'phu', i, cand };
              }
            }
          }
        }

        if (bestMove) {
          if (bestMove.type === 'replace1') menu[t][bestMove.g][bestMove.i] = bestMove.cand;
          else if (bestMove.type === 'add_phu') menu[t].phu.push(bestMove.cand);
          else if (bestMove.type === 'rem_phu') menu[t].phu.splice(bestMove.i, 1);
          improved = true;
          continue;
        }

        // Toán tử 3: Thay thế đồng thời 2 món trong cùng ngày t (ví dụ 2 suất tinh bột hoặc mặn + rau)
        const daySlots = [];
        for (const g of ['sang', 'tinhbot', 'man', 'rau']) {
          for (let i = 0; i < menu[t][g].length; i++) daySlots.push([g, i]);
        }
        let bestPair = null;
        let bestPairDelta = 1e-6;
        for (let a = 0; a < daySlots.length; a++) {
          const [g1, i1] = daySlots[a];
          const old1 = menu[t][g1][i1];
          for (let b = a + 1; b < daySlots.length; b++) {
            const [g2, i2] = daySlots[b];
            const old2 = menu[t][g2][i2];
            const skip = [[t, g1, i1], [t, g2, i2]];
            for (const c1 of byGroup[g1]) {
              if (!canPlaceDishOnDay(menu, c1, t, skip)) continue;
              for (const c2 of byGroup[g2]) {
                if (c1.id === old1.id && c2.id === old2.id) continue;
                if (!c1.allowDouble && c1.id === c2.id) continue;
                if (!canPlaceDishOnDay(menu, c2, t, skip)) continue;
                const nextNut = curNut.map((v, k) => v - old1.nut[k] - old2.nut[k] + c1.nut[k] + c2.nut[k]);
                const dPen = curPen - nutPenalty(nextNut);
                if (dPen > bestPairDelta) {
                  bestPairDelta = dPen;
                  bestPair = { g1, i1, c1, g2, i2, c2 };
                }
              }
            }
          }
        }
        if (bestPair) {
          menu[t][bestPair.g1][bestPair.i1] = bestPair.c1;
          menu[t][bestPair.g2][bestPair.i2] = bestPair.c2;
          improved = true;
          continue;
        }

        // Toán tử 4: Hoán đổi 1 món cùng nhóm giữa ngày t và ngày khác t2
        for (let t2 = 0; t2 < 7; t2++) {
          if (t2 === t) continue;
          const penBefore = nutPenalty(calcDayNut(menu[t])) + nutPenalty(calcDayNut(menu[t2]));
          let bestSwap = null;
          let bestSwapGain = 1e-6;
          for (const g of ['sang', 'tinhbot', 'man', 'rau']) {
            for (let i = 0; i < menu[t][g].length; i++) {
              for (let j = 0; j < menu[t2][g].length; j++) {
                const d1 = menu[t][g][i];
                const d2 = menu[t2][g][j];
                if (d1.id === d2.id) continue;
                menu[t][g][i] = d2;
                menu[t2][g][j] = d1;
                const ok1 = canPlaceDishOnDay(menu, d2, t, [[t, g, i]]);
                const ok2 = canPlaceDishOnDay(menu, d1, t2, [[t2, g, j]]);
                if (ok1 && ok2) {
                  const penAfter = nutPenalty(calcDayNut(menu[t])) + nutPenalty(calcDayNut(menu[t2]));
                  const gain = penBefore - penAfter;
                  if (gain > bestSwapGain) {
                    bestSwapGain = gain;
                    bestSwap = { g, i, j };
                  }
                }
                menu[t][g][i] = d1;
                menu[t2][g][j] = d2;
              }
            }
          }
          if (bestSwap) {
            const { g, i, j } = bestSwap;
            const tmp = menu[t][g][i];
            menu[t][g][i] = menu[t2][g][j];
            menu[t2][g][j] = tmp;
            improved = true;
            break;
          }
        }
      }
      if (!improved) break;
    }
  }

  function buildCandidateMenu(seed) {
    const menu = Array.from({ length: 7 }, () => ({ sang: [], tinhbot: [], man: [], rau: [], phu: [] }));
    let s = (seed + 1) * 7919 + 1337;
    const rand = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
    const costWeight = seed % 3 === 0 ? 1.5 : (seed % 3 === 1 ? 0.5 : 0.05);
    const noiseScale = seed < 10 ? 6 : 22;

    for (let t = 0; t < 7; t++) {
      let slotsFilled = 0;
      for (const g of ['sang', 'tinhbot', 'man', 'rau']) {
        const need = st.mealCounts[g];
        while (menu[t][g].length < need) {
          const cands = byGroup[g].filter(d => canPlaceDishOnDay(menu, d, t, []));
          if (cands.length === 0) return null;
          slotsFilled += 1;
          const scale = Math.min(1.0, slotsFilled / Math.max(1, totalMainSlots));
          let bestD = cands[0];
          let bestScore = Infinity;
          const curNut = calcDayNut(menu[t]);
          for (const cand of cands) {
            const nextNut = curNut.map((v, k) => v + cand.nut[k]);
            const score = dishEstCost[cand.id] * costWeight + nutPenalty(nextNut, scale) + rand() * noiseScale;
            if (score < bestScore) {
              bestScore = score;
              bestD = cand;
            }
          }
          menu[t][g].push(bestD);
        }
      }
      if (st.enableGPhu && byGroup.phu.length > 0) {
        for (let p = 0; p < st.gPhuMax; p++) {
          const curNut = calcDayNut(menu[t]);
          const curPen = nutPenalty(curNut, 1.0);
          if (curPen < 1e-6) break;
          let bestP = null;
          let bestImprove = 0;
          for (const cand of byGroup.phu) {
            if (!canPlaceDishOnDay(menu, cand, t, [])) continue;
            const nextNut = curNut.map((v, k) => v + cand.nut[k]);
            const improve = curPen - nutPenalty(nextNut, 1.0) - dishEstCost[cand.id] * 0.2;
            if (improve > bestImprove) {
              bestImprove = improve;
              bestP = cand;
            }
          }
          if (bestP) menu[t].phu.push(bestP);
        }
      }
    }

    repairMenuWholeWeek(menu);

    let totalDev = 0;
    let feasibleDays = 0;
    const dailyNut = menu.map(m => {
      const n = calcDayNut(m);
      totalDev += nutPenalty(n, 1.0);
      if (isNutFeasible(n)) feasibleDays += 1;
      return n;
    });
    return { menu, dailyNut, totalDev, feasibleDays };
  }

  const candidateMenus = [];
  for (let seed = 0; seed < 80; seed++) {
    const m = buildCandidateMenu(seed);
    if (m) candidateMenus.push(m);
    if (candidateMenus.filter(x => x.feasibleDays === 7).length >= 12) break;
  }

  if (candidateMenus.length === 0) {
    return infeasible(
      `Không lập được thực đơn thỏa mãn đồng thời cấu trúc bữa ăn (R6), giãn cách lặp món Δ = ${st.delta} ngày (R7) và Dị ứng nguyên liệu (R8).`,
      [
        { label: 'Giảm giãn cách Δ xuống 1 ngày', fn: () => { state.delta = 1; syncUIFromState(); runAndRender(); } },
        { label: 'Xóa danh sách Dị ứng nguyên liệu', fn: () => { state.diUngNguyenLieu = []; syncUIFromState(); runAndRender(); } }
      ]
    );
  }

  candidateMenus.sort((a, b) => (b.feasibleDays - a.feasibleDays) || (a.totalDev - b.totalDev));
  const feasibleMenus = candidateMenus.filter(m => m.feasibleDays === 7);
  const topMenus = (feasibleMenus.length > 0 ? feasibleMenus : candidateMenus).slice(0, 10);

  let evalSchedules = schedules;
  if (schedules.length > 32) {
    evalSchedules = schedules.filter((z, idx) => idx % 2 === 0 || z.reduce((a, b) => a + b, 0) <= 4);
  }

  let bestPlan = null;
  let bestScore = Infinity;
  let lastViolations = [];
  let closestPlan = null;
  let closestScore = Infinity;

  for (const mObj of topMenus) {
    for (const z of evalSchedules) {
      const plan = evaluatePlan(mObj, z, st);
      const check = checkHardConstraints(plan, st);
      const score = plan.zTotal;
      if (check.passed && score < bestScore) {
        bestScore = score;
        bestPlan = { ...plan, hardChecks: check };
      } else if (score + plan.nutDev * 10 < closestScore) {
        closestScore = score + plan.nutDev * 10;
        closestPlan = plan;
        lastViolations = check.violations;
      }
    }
  }

  if (!bestPlan) {
    const fixes = [];
    if (closestPlan && closestPlan.maxFridge > st.V_max + 1e-3) {
      fixes.push({
        label: `Tăng ngăn mát lên ${Math.ceil(closestPlan.maxFridge + 2)} L`,
        fn: () => { state.V_max = Math.ceil(closestPlan.maxFridge + 2); syncUIFromState(); runAndRender(); }
      });
    }
    if (closestPlan && st.enableBudget && closestPlan.zCash > st.B_max + 1e-3) {
      fixes.push({
        label: `Tăng ngân sách lên ${Math.ceil(closestPlan.zCash / 50) * 50} kVND`,
        fn: () => { state.B_max = Math.ceil(closestPlan.zCash / 50) * 50; syncUIFromState(); runAndRender(); }
      });
    }
    if (!st.enableGPhu && lastViolations.some(v => v.includes('Chất xơ'))) {
      fixes.push({
        label: 'Bật nhóm phụ G_phụ',
        fn: () => { state.enableGPhu = true; state.gPhuMax = 2; syncUIFromState(); runAndRender(); }
      });
    }
    if (st.diUngNguyenLieu.length > 0) {
      fixes.push({
        label: 'Xóa danh sách Dị ứng nguyên liệu',
        fn: () => { state.diUngNguyenLieu = []; syncUIFromState(); runAndRender(); }
      });
    }
    if (!st.enableFreezer) {
      fixes.push({
        label: 'Bật cấp đông ngăn đá',
        fn: () => { state.enableFreezer = true; syncUIFromState(); runAndRender(); }
      });
    }
    return infeasible(
      lastViolations.slice(0, 3).join(' · ') || 'Không tìm thấy phương án thỏa mãn đồng thời mọi ràng buộc cứng R1–R10.',
      fixes
    );
  }

  return {
    ...bestPlan,
    feasible: true,
    headline: 'Khả thi',
    scheduleCount: schedules.length,
    solverLabel: 'Heuristic ước lượng'
  };
}
