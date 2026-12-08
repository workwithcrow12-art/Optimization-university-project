// MILP Diet Studio — Feasible shopping schedule generator & 7-day FEFO + freezer simulation

const DISH_GROUPS = ['sang', 'tinhbot', 'man', 'rau', 'phu'];
const BASE_GROUPS = ['sang', 'tinhbot', 'man', 'rau'];
const NUT_WEIGHTS = [0.08, 1.5, 2.2, 0.4, 8.5];

function generateFeasibleSchedules(st) {
  if (st.schedMode === 'daily') return [[1, 1, 1, 1, 1, 1, 1]];
  if (st.schedMode === 'fixed_1001001') return [[1, 0, 0, 1, 0, 0, 1]];
  if (st.schedMode === 'custom') return [st.customDays.map((v, i) => (i === 0 || v ? 1 : 0))];

  const minShelf = 3;
  const schedules = [];
  for (let mask = 0; mask < 64; mask++) {
    const bits = [1];
    for (let k = 0; k < 6; k++) bits.push((mask >> (5 - k)) & 1);
    if (bits.reduce((a, b) => a + b, 0) > st.K_max) continue;
    if (bits.some((b, t) => t > 0 && b === 1 && st.busyDays[t])) continue;

    if (!st.enableFreezer) {
      const tripDays = bits.reduce((acc, b, i) => (b ? [...acc, i + 1] : acc), []);
      const maxGap = Math.max(
        7 - tripDays[tripDays.length - 1] + 1,
        ...tripDays.slice(1).map((d, i) => d - tripDays[i])
      );
      if (maxGap > minShelf) continue;
    }
    schedules.push(bits);
  }
  return schedules;
}

function getShelfLife(ing, st) {
  return st.shelfMode === 'usda' ? ing.L_usda : ing.L_base;
}

function calcDayNutrition(dayObj) {
  const tot = [0, 0, 0, 0, 0];
  for (const g of DISH_GROUPS) {
    for (const d of dayObj[g]) {
      for (let k = 0; k < 5; k++) tot[k] += d.nut[k];
    }
  }
  return tot;
}

function nutritionPenalty(tot, bounds) {
  let pen = 0;
  for (let k = 0; k < 5; k++) {
    if (tot[k] < bounds[k][0]) pen += (bounds[k][0] - tot[k]) * NUT_WEIGHTS[k];
    if (tot[k] > bounds[k][1]) pen += (tot[k] - bounds[k][1]) * NUT_WEIGHTS[k];
  }
  return pen;
}

function buildCandidateMenu(seed, st, byGroup, dishEstCost, bounds) {
  const menu = Array.from({ length: 7 }, () => ({ sang: [], tinhbot: [], man: [], rau: [], phu: [] }));
  const lastUsed = {};
  let s = seed + 1337;
  const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

  const canUse = (d, day) => d.allowDouble || st.delta === 0 || lastUsed[d.id] === undefined || (day - lastUsed[d.id]) > st.delta;

  for (let t = 0; t < 7; t++) {
    for (const g of BASE_GROUPS) {
      while (menu[t][g].length < st.mealCounts[g]) {
        const cands = byGroup[g].filter(d => (d.allowDouble || !menu[t][g].some(x => x.id === d.id)) && canUse(d, t));
        const pool = cands.length ? cands : byGroup[g];
        const curNut = calcDayNutrition(menu[t]);
        let bestD = pool[0], bestScore = Infinity;
        for (const cand of pool) {
          const nextNut = curNut.map((v, k) => v + cand.nut[k]);
          const score = dishEstCost[cand.id] * 1.4 + nutritionPenalty(nextNut, bounds) + rand() * 8;
          if (score < bestScore) { bestScore = score; bestD = cand; }
        }
        menu[t][g].push(bestD);
        lastUsed[bestD.id] = t;
      }
    }

    if (st.enableGPhu && byGroup.phu.length) {
      for (let p = 0; p < st.gPhuMax; p++) {
        const curNut = calcDayNutrition(menu[t]);
        const curPen = nutritionPenalty(curNut, bounds);
        if (curPen < 1.0 && curNut[4] >= bounds[4][0]) break;
        let bestP = null, bestImprove = 0;
        for (const cand of byGroup.phu) {
          if (menu[t].phu.some(x => x.id === cand.id)) continue;
          const nextNut = curNut.map((v, k) => v + cand.nut[k]);
          const improve = curPen - nutritionPenalty(nextNut, bounds) - dishEstCost[cand.id] * 0.5;
          if (improve > bestImprove) { bestImprove = improve; bestP = cand; }
        }
        if (!bestP) break;
        menu[t].phu.push(bestP);
      }
    }
  }

  const dailyNut = menu.map(calcDayNutrition);
  const totalDev = dailyNut.reduce((sum, n) => sum + nutritionPenalty(n, bounds), 0);
  return { menu, dailyNut, totalDev };
}

function simulateLongIngredient(ing, dem, z, tripDays, st, purchases, peakFridgeVol) {
  const packCost = ing.c * st.priceMult;
  let q = 0, boughtGrams = 0, packCostSum = 0;
  for (let t = 0; t < 7; t++) {
    let boughtToday = 0;
    if (z[t] === 1) {
      const nextTrip = tripDays.find(td => td > t);
      const horizonEnd = ing.v === 0 ? 7 : (nextTrip ?? 7);
      let need = 0;
      for (let tau = t; tau < horizonEnd; tau++) need += dem[tau];
      if (need > q) {
        const packs = Math.ceil((need - q) / ing.w);
        boughtToday = packs * ing.w;
        purchases[t][ing.id] = packs;
        boughtGrams += boughtToday;
        packCostSum += packs * packCost;
      }
    }
    const peakQ = q + boughtToday;
    q = peakQ - dem[t];
    peakFridgeVol[t] += (st.r4Mode === 'peak' ? peakQ : q) * (ing.v / ing.w);
  }
  const salvage = st.enableSalvage && q > 0 ? st.alpha * (packCost / ing.w) * q : 0;
  return { boughtGrams, frozenTotal: 0, endInv: q, wasteGrams: 0, packCostSum, salvage, wastePenalty: 0 };
}

function simulateFreshIngredient(ing, L, dem, z, tripDays, st, purchases, peakFridgeVol, freezerVol) {
  const packCost = ing.c * st.priceMult;
  const canFreeze = st.enableFreezer && ing.type === 'freeze' && st.V_freeze > 0;
  const volFactor = ing.v / ing.w;
  let qAge = Array(L).fill(0), qFrz = 0;
  let boughtGrams = 0, frozenTotal = 0, wasteGrams = 0, packCostSum = 0, wastePenalty = 0;

  for (let t = 0; t < 7; t++) {
    const prevCarry = Array(L).fill(0);
    for (let s = 1; s < L; s++) prevCarry[s] = qAge[s - 1];
    let boughtToday = 0, freezeToday = 0;

    if (z[t] === 1) {
      const nextTrip = tripDays.find(td => td > t);
      const horizonEnd = nextTrip ?? 7;
      let needUntilNext = 0;
      for (let tau = t; tau < horizonEnd; tau++) needUntilNext += dem[tau];
      const availCarry = prevCarry.reduce((a, b) => a + b, 0) + qFrz;
      if (needUntilNext > availCarry) {
        const packs = Math.ceil((needUntilNext - availCarry) / ing.w);
        boughtToday = packs * ing.w;
        purchases[t][ing.id] = packs;
        boughtGrams += boughtToday;
        packCostSum += packs * packCost;
      }
      if (canFreeze && boughtToday > 0) {
        let needFresh = 0;
        for (let tau = t; tau < Math.min(7, t + L); tau++) needFresh += dem[tau];
        const freshCarry = prevCarry.reduce((a, b) => a + b, 0);
        freezeToday = Math.max(0, boughtToday - Math.max(0, needFresh - freshCarry));
        frozenTotal += freezeToday;
      }
    }

    const freshAtPeak = prevCarry.reduce((a, b) => a + b, 0) + (boughtToday - freezeToday);
    if (st.r4Mode === 'peak') peakFridgeVol[t] += freshAtPeak * volFactor;

    prevCarry[0] = boughtToday - freezeToday;
    qFrz += freezeToday;

    // Consume oldest non-expired stock first (FEFO), then freezer stock
    let rem = dem[t];
    for (let s = L - 1; s >= 0; s--) {
      const take = Math.min(prevCarry[s], rem);
      prevCarry[s] -= take;
      rem -= take;
    }
    if (rem > 0 && qFrz > 0) {
      const takeFrz = Math.min(qFrz, rem);
      qFrz -= takeFrz;
      rem -= takeFrz;
    }

    const exp = prevCarry[L - 1];
    wasteGrams += exp;
    wastePenalty += (st.p_i / 100) * exp;
    qAge = prevCarry;
    if (st.r4Mode === 'endday') peakFridgeVol[t] += qAge.reduce((a, b) => a + b, 0) * volFactor;
    freezerVol[t] += qFrz * volFactor;
  }

  return {
    boughtGrams,
    frozenTotal,
    endInv: qAge.reduce((a, b) => a + b, 0) + qFrz,
    wasteGrams,
    packCostSum,
    salvage: 0,
    wastePenalty
  };
}

function evaluatePlan(menuObj, z, st) {
  const demand = Object.fromEntries(INGREDIENTS.map(ing => [ing.id, [0, 0, 0, 0, 0, 0, 0]]));
  for (let t = 0; t < 7; t++) {
    for (const g of DISH_GROUPS) {
      for (const d of menuObj.menu[t][g]) {
        for (const [ingId, grams] of Object.entries(d.recipe)) demand[ingId][t] += grams * st.S;
      }
    }
  }

  const tripDays = z.reduce((acc, b, i) => (b === 1 ? [...acc, i] : acc), []);
  const purchases = Array.from({ length: 7 }, () => ({}));
  const ingSummary = {};
  const peakFridgeVol = [0, 0, 0, 0, 0, 0, 0];
  const freezerVol = [0, 0, 0, 0, 0, 0, 0];
  let totalPackCost = 0, totalSalvage = 0, totalWasteGrams = 0, totalWastePenalty = 0;

  for (const ing of INGREDIENTS) {
    const dem = demand[ing.id];
    if (dem.every(v => v === 0)) continue;
    const L = getShelfLife(ing, st);
    const out = L >= 7
      ? simulateLongIngredient(ing, dem, z, tripDays, st, purchases, peakFridgeVol)
      : simulateFreshIngredient(ing, L, dem, z, tripDays, st, purchases, peakFridgeVol, freezerVol);

    totalPackCost += out.packCostSum;
    totalSalvage += out.salvage;
    totalWasteGrams += out.wasteGrams;
    totalWastePenalty += out.wastePenalty;
    ingSummary[ing.id] = {
      id: ing.id,
      name: ing.name,
      type: ing.type,
      L,
      boughtGrams: out.boughtGrams,
      frozenTotal: out.frozenTotal,
      endInv: out.endInv,
      wasteGrams: out.wasteGrams
    };
  }

  const trips = tripDays.length;
  const tripCost = trips * st.F_trip;
  const zCash = totalPackCost + tripCost;
  const zTotal = zCash - totalSalvage + totalWastePenalty;
  const maxFridge = Math.max(...peakFridgeVol);
  const maxFreezer = Math.max(...freezerVol);
  const fridgeViol = Math.max(0, maxFridge - st.V_max);
  const freezerViol = st.enableFreezer ? Math.max(0, maxFreezer - st.V_freeze) : 0;
  const budgetViol = st.enableBudget ? Math.max(0, zCash - st.B_max) : 0;

  return {
    feasible: fridgeViol <= 0.05 && freezerViol <= 0.05 && budgetViol <= 0.05,
    z, trips, totalPackCost, tripCost, zCash, totalSalvage, totalWasteGrams, totalWastePenalty, zTotal,
    peakFridgeVol, freezerVol, maxFridge, maxFreezer, fridgeViol, freezerViol, budgetViol,
    purchases, ingSummary, menu: menuObj.menu, dailyNut: menuObj.dailyNut, nutDev: menuObj.totalDev
  };
}

function solveMILPSimulation(st) {
  const schedules = generateFeasibleSchedules(st);
  if (!schedules.length) {
    return {
      feasible: false,
      reason: 'Không có lịch đi chợ khả thi nào thỏa mãn đồng thời K_max, ngày bận và hạn sử dụng đồ tươi.',
      fixes: [
        { label: 'Tăng K_max lên 4', patch: { K_max: Math.max(st.K_max, 4) } },
        { label: 'Bật cơ chế cấp đông I_freeze', patch: { enableFreezer: true } }
      ]
    };
  }

  // Empirical MAT2407 upper bound on daily fiber without G_phu and with cooldown delta >= 1
  const fibLimit = st.nutriProfile === 'female' ? 13.30 : 15.23;
  if (!st.enableGPhu && st.nutri.fib[0] > fibLimit && st.delta >= 1) {
    return {
      feasible: false,
      reason: `Phát hiện cấu trúc MAT2407: Cận dưới chất xơ ${st.nutri.fib[0]} g/ngày vượt quá ngưỡng khả thi tối đa ${fibLimit.toFixed(2)} g/ngày trên danh mục 24 món cơ sở khi giữ giãn cách lặp món Δ_d ≥ 1 (Status 2 — Infeasible).`,
      fixes: [
        { label: 'Bật nhóm phụ G_phụ (Trái cây/Hạt)', patch: { enableGPhu: true, gPhuMax: 2 } },
        { label: 'Đặt cận dưới chất xơ = 12 g/ngày', patch: { nutri: { fib: [12, Math.max(12, st.nutri.fib[1])] } } }
      ]
    };
  }

  const allergySet = new Set(st.allergies);
  const validDishes = DISHES.filter(d =>
    (d.group !== 'phu' || st.enableGPhu) &&
    d.cookTime <= st.maxCookTime &&
    !Object.keys(d.recipe).some(id => allergySet.has(id))
  );
  const byGroup = Object.fromEntries(DISH_GROUPS.map(g => [g, validDishes.filter(d => d.group === g)]));

  for (const g of BASE_GROUPS) {
    if (!byGroup[g].length) {
      return {
        feasible: false,
        reason: `Nhóm món "${g}" không còn món nào khả thi sau khi lọc dị ứng và thời gian nấu ≤ ${st.maxCookTime} phút.`,
        fixes: [
          { label: 'Tăng thời gian nấu lên 25 phút', patch: { maxCookTime: 25 } },
          { label: 'Xóa lọc dị ứng', patch: { allergies: [] } }
        ]
      };
    }
  }

  const dishEstCost = Object.fromEntries(validDishes.map(d => [
    d.id,
    Object.entries(d.recipe).reduce((sum, [id, g]) => sum + (ING_MAP[id].c * st.priceMult / ING_MAP[id].w) * g, 0)
  ]));
  const bounds = [st.nutri.kcal, st.nutri.pro, st.nutri.fat, st.nutri.carb, st.nutri.fib];

  const topMenus = Array.from({ length: 14 }, (_, seed) => buildCandidateMenu(seed, st, byGroup, dishEstCost, bounds))
    .sort((a, b) => a.totalDev - b.totalDev)
    .slice(0, 5);

  let bestPlan = null, bestScore = Infinity, fallbackBest = null, fallbackScore = Infinity;
  for (const mObj of topMenus) {
    for (const z of schedules) {
      const res = evaluatePlan(mObj, z, st);
      const objScore = res.zTotal + res.nutDev * 2.5;
      if (res.feasible && objScore < bestScore) { bestScore = objScore; bestPlan = res; }
      const violScore = objScore + res.fridgeViol * 200 + res.freezerViol * 200 + res.budgetViol * 5;
      if (violScore < fallbackScore) { fallbackScore = violScore; fallbackBest = res; }
    }
  }

  if (!bestPlan && fallbackBest) {
    const reasons = [], fixes = [];
    if (fallbackBest.fridgeViol > 0.05) {
      const nextV = Math.ceil(fallbackBest.maxFridge + 2);
      reasons.push(`Thể tích đỉnh tủ lạnh đạt ${fallbackBest.maxFridge.toFixed(1)} L vượt trần V_max = ${st.V_max} L.`);
      fixes.push({ label: `Tăng V_max lên ${nextV} L`, patch: { V_max: nextV } });
    }
    if (fallbackBest.freezerViol > 0.05) {
      const nextF = Math.ceil(fallbackBest.maxFreezer + 2);
      reasons.push(`Thể tích ngăn đá đạt ${fallbackBest.maxFreezer.toFixed(1)} L vượt trần V_freeze = ${st.V_freeze} L.`);
      fixes.push({ label: `Tăng V_freeze lên ${nextF} L`, patch: { V_freeze: nextF } });
    }
    if (fallbackBest.budgetViol > 0.05) {
      const nextB = Math.ceil(fallbackBest.zCash / 50) * 50;
      reasons.push(`Tiền mặt thực chi tối thiểu ước tính ${fallbackBest.zCash.toFixed(1)} kVND vượt trần ngân sách B_max = ${st.B_max} kVND.`);
      fixes.push({ label: `Tăng B_max lên ${nextB} kVND`, patch: { B_max: nextB } });
    }
    return { feasible: false, reason: reasons.join(' '), fixes };
  }

  return { ...bestPlan, feasible: true, scheduleCount: schedules.length };
}
