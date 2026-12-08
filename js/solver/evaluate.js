// =========================================================================
// js/solver/evaluate.js — Đánh giá chi phí, tồn kho FEFO, cấp đông & thể tích R4
// Học phần Tối ưu hóa (MAT2407) — Nhóm 11
// =========================================================================
function evaluatePlan(menuObj, z, st) {
  const { menu } = menuObj;
  const demand = {};
  INGREDIENTS.forEach(ing => { demand[ing.id] = [0, 0, 0, 0, 0, 0, 0]; });

  for (let t = 0; t < 7; t++) {
    for (const g of ['sang', 'tinhbot', 'man', 'rau', 'phu']) {
      for (const d of menu[t][g]) {
        for (const [ingId, grams] of Object.entries(d.recipe)) {
          demand[ingId][t] += grams * st.S;
        }
      }
    }
  }

  const tripDays = [];
  z.forEach((b, idx) => { if (b === 1) tripDays.push(idx); });

  const purchases = Array.from({ length: 7 }, () => ({}));
  const ingSummary = {};
  const peakFridgeVol = [0, 0, 0, 0, 0, 0, 0];
  const freezerVol = [0, 0, 0, 0, 0, 0, 0];
  let totalPackCost = 0;
  let totalSalvage = 0;
  let totalWasteGrams = 0;
  let totalWastePenalty = 0;
  let unmetDemandGrams = 0;

  for (const ing of INGREDIENTS) {
    const dem = demand[ing.id];
    const totalDem = dem.reduce((a, b) => a + b, 0);
    if (totalDem <= 0) continue;

    const L = getShelfLife(ing, st);
    const isLong = L >= 7;
    const canFreeze = st.enableFreezer && ing.type === 'freeze' && st.V_freeze > 0;
    const packCost = ing.c * st.priceMult;
    let boughtGrams = 0;
    let frozenTotal = 0;
    let wasteGrams = 0;
    let endInv = 0;

    if (isLong) {
      let q = 0;
      for (let t = 0; t < 7; t++) {
        let boughtToday = 0;
        if (z[t] === 1) {
          const nextTripIdx = tripDays.find(td => td > t);
          const horizonEnd = ing.v === 0 ? 7 : (nextTripIdx !== undefined ? nextTripIdx : 7);
          let needHorizon = 0;
          for (let tau = t; tau < horizonEnd; tau++) needHorizon += dem[tau];
          if (needHorizon > q) {
            const packs = Math.ceil((needHorizon - q) / ing.w);
            boughtToday = packs * ing.w;
            purchases[t][ing.id] = packs;
            boughtGrams += boughtToday;
            totalPackCost += packs * packCost;
          }
        }
        const peakQ = q + boughtToday;
        if (peakQ + 1e-6 < dem[t]) unmetDemandGrams += (dem[t] - peakQ);
        q = Math.max(0, peakQ - dem[t]);
        peakFridgeVol[t] += (st.r4Mode === 'peak' ? peakQ : q) * (ing.v / ing.w);
      }
      endInv = q;
      if (st.enableSalvage && endInv > 0) {
        totalSalvage += st.alpha * (packCost / ing.w) * endInv;
      }
    } else {
      let qAge = Array(L).fill(0);
      let qFrz = 0;
      for (let t = 0; t < 7; t++) {
        const prevCarry = Array(L).fill(0);
        for (let s = 1; s < L; s++) prevCarry[s] = qAge[s - 1];
        let boughtToday = 0;
        let freezeToday = 0;

        if (z[t] === 1) {
          const nextTripIdx = tripDays.find(td => td > t);
          const horizonEnd = nextTripIdx !== undefined ? nextTripIdx : 7;
          let needUntilNext = 0;
          for (let tau = t; tau < horizonEnd; tau++) needUntilNext += dem[tau];
          const availCarry = prevCarry.reduce((a, b) => a + b, 0) + qFrz;
          if (needUntilNext > availCarry) {
            const packs = Math.ceil((needUntilNext - availCarry) / ing.w);
            boughtToday = packs * ing.w;
            purchases[t][ing.id] = packs;
            boughtGrams += boughtToday;
            totalPackCost += packs * packCost;
          }
          if (canFreeze && boughtToday > 0) {
            let needFreshWindow = 0;
            for (let tau = t; tau < Math.min(7, t + L); tau++) needFreshWindow += dem[tau];
            const freshCarry = prevCarry.reduce((a, b) => a + b, 0);
            const keepFresh = Math.max(0, needFreshWindow - freshCarry);
            freezeToday = Math.max(0, boughtToday - keepFresh);
            frozenTotal += freezeToday;
          }
        }

        const freshAtPeak = prevCarry.reduce((a, b) => a + b, 0) + (boughtToday - freezeToday);
        const volFactor = ing.v / ing.w;
        if (st.r4Mode === 'peak') peakFridgeVol[t] += freshAtPeak * volFactor;

        prevCarry[0] = boughtToday - freezeToday;
        qFrz += freezeToday;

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
        if (rem > 1e-6) unmetDemandGrams += rem;

        const exp = prevCarry[L - 1];
        wasteGrams += exp;
        totalWasteGrams += exp;
        totalWastePenalty += (st.p_i / 100) * exp;

        // Hàng hết hạn cuối ngày bị loại bỏ khỏi tồn mang sang ngày kế tiếp
        prevCarry[L - 1] = 0;
        qAge = prevCarry;
        if (st.r4Mode === 'endday') peakFridgeVol[t] += qAge.reduce((a, b) => a + b, 0) * volFactor;
        freezerVol[t] += qFrz * volFactor;
      }
      endInv = qAge.reduce((a, b) => a + b, 0) + qFrz;
    }

    ingSummary[ing.id] = {
      id: ing.id,
      name: ing.name,
      type: ing.type,
      L,
      totalDem,
      boughtGrams,
      frozenTotal,
      endInv,
      wasteGrams
    };
  }

  const trips = tripDays.length;
  const tripCost = trips * st.F_trip;
  const zCash = totalPackCost + tripCost;
  const zTotal = zCash - totalSalvage + totalWastePenalty;
  const maxFridge = Math.max(...peakFridgeVol);
  const maxFreezer = Math.max(...freezerVol);

  return {
    z,
    trips,
    totalPackCost,
    tripCost,
    zCash,
    totalSalvage,
    totalWasteGrams,
    totalWastePenalty,
    zTotal,
    peakFridgeVol,
    freezerVol,
    maxFridge,
    maxFreezer,
    unmetDemandGrams,
    purchases,
    ingSummary,
    menu: menuObj.menu,
    dailyNut: menuObj.dailyNut,
    nutDev: menuObj.totalDev
  };
}
