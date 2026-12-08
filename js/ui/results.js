// =========================================================================
// js/ui/results.js — Hiển thị KPI, thực đơn 7 ngày, giỏ hàng & tồn kho FEFO
// Các trường hợp vô nghiệm hiển thị rõ ràng: "Không dành cho người"
// Học phần Tối ưu hóa (MAT2407) — Nhóm 11
// =========================================================================
function renderResults(sol) {
  const schedCount = generateFeasibleSchedules(state).length;
  document.getElementById('badge-schedules').textContent = `${schedCount} lịch khả thi`;
  const dims = computeModelDimensions(state);
  document.getElementById('strip-vars').textContent = `${dims.totalVars.toLocaleString('vi-VN')} biến (${dims.totalInt} nguyên)`;

  const alertBox = document.getElementById('constraint-alert-box');
  const statusPill = document.getElementById('header-status-pill');
  const statusText = document.getElementById('header-status-text');

  if (!sol.feasible) {
    statusPill.className = 'status-pill infeasible';
    statusText.textContent = INFEASIBLE_HEADLINE;

    const stripZ = document.getElementById('strip-z');
    stripZ.textContent = INFEASIBLE_HEADLINE;
    stripZ.className = 'strip-value infeasible-text';
    document.getElementById('strip-cash').textContent = '—';
    document.getElementById('strip-waste').textContent = '—';
    document.getElementById('strip-trips').textContent = '—';

    alertBox.className = 'alert-box';
    alertBox.innerHTML = `
      <div>
        <h3 class="alert-title">${INFEASIBLE_HEADLINE}</h3>
        <p class="alert-desc">${sol.reason}</p>
      </div>
    `;
    const btnWrap = document.createElement('div');
    btnWrap.className = 'fix-actions';
    (sol.fixes || []).forEach(f => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-danger';
      b.textContent = f.label;
      b.addEventListener('click', f.fn);
      btnWrap.appendChild(b);
    });
    alertBox.appendChild(btnWrap);

    document.getElementById('results-infeasible').classList.remove('hidden');
    document.getElementById('results-feasible').classList.add('hidden');
    document.getElementById('infeasible-headline').textContent = INFEASIBLE_HEADLINE;
    document.getElementById('infeasible-reason').textContent = sol.reason;

    const infAct = document.getElementById('infeasible-actions');
    infAct.innerHTML = '';
    (sol.fixes || []).forEach(f => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-danger';
      b.textContent = f.label;
      b.addEventListener('click', f.fn);
      infAct.appendChild(b);
    });
    return;
  }

  alertBox.className = 'hidden';
  statusPill.className = 'status-pill feasible';
  statusText.textContent = 'Khả thi · R1–R10';

  document.getElementById('results-infeasible').classList.add('hidden');
  document.getElementById('results-feasible').classList.remove('hidden');

  const stripZ = document.getElementById('strip-z');
  stripZ.className = 'strip-value';
  stripZ.textContent = `${sol.zTotal.toFixed(1)} kVND`;
  document.getElementById('strip-cash').textContent = `${sol.zCash.toFixed(1)} kVND`;
  document.getElementById('strip-waste').textContent = `${Math.round(sol.totalWasteGrams)} g`;
  document.getElementById('strip-trips').textContent = `${sol.trips} chuyến (${sol.z.join('')})`;

  const perPerson = state.S > 1 ? ` · ${(sol.zTotal / state.S).toFixed(1)}k/người` : '';
  const cashPerPerson = state.S > 1 ? ` · ${(sol.zCash / state.S).toFixed(1)}k/người` : '';

  document.getElementById('kpi-z').textContent = `${sol.zTotal.toFixed(1)} kVND`;
  document.getElementById('kpi-z-sub').textContent = `Heuristic ước lượng · ${state.S} SV${perPerson}`;
  document.getElementById('kpi-cash').textContent = `${sol.zCash.toFixed(1)} kVND`;
  document.getElementById('kpi-cash-sub').textContent = `Gói: ${sol.totalPackCost.toFixed(1)}k + Đi chợ: ${sol.tripCost}k${cashPerPerson}`;
  document.getElementById('kpi-waste').textContent = `${Math.round(sol.totalWasteGrams)} g`;
  document.getElementById('kpi-waste-sub').textContent = `Phạt: +${sol.totalWastePenalty.toFixed(1)}k · Thu hồi: −${sol.totalSalvage.toFixed(1)}k`;
  document.getElementById('kpi-fridge').textContent = `${sol.maxFridge.toFixed(1)} / ${state.V_max} L`;
  document.getElementById('kpi-fridge-sub').textContent = state.enableFreezer
    ? `Ngăn đá: ${sol.maxFreezer.toFixed(1)} / ${state.V_freeze} L`
    : 'Ngăn đá: tắt';

  const tbody = document.getElementById('menu-table-body');
  tbody.innerHTML = '';
  for (let t = 0; t < 7; t++) {
    const m = sol.menu[t];
    const nut = sol.dailyNut[t];
    const isTrip = sol.z[t] === 1;
    const tr = document.createElement('tr');
    if (isTrip) tr.className = 'trip-day';
    const fmtList = arr => arr.length
      ? arr.map(d => `<div>${d.name}</div>`).join('')
      : '<span class="card-sub">—</span>';

    tr.innerHTML = `
      <td><strong>${DAYS[t]}</strong>${isTrip ? '<span class="trip-tag">Đi chợ</span>' : ''}</td>
      <td>${fmtList(m.sang)}</td>
      <td>${fmtList(m.tinhbot)}</td>
      <td><strong>${fmtList(m.man)}</strong></td>
      <td>${fmtList(m.rau)}</td>
      <td>${fmtList(m.phu)}</td>
      <td class="mono" style="text-align:right;font-size:12px;white-space:nowrap;">
        <div><strong>${Math.round(nut[0])}</strong> kcal · Đạm <strong>${nut[1].toFixed(0)}g</strong></div>
        <div style="color:var(--text-muted);">Béo ${nut[2].toFixed(0)}g · TB ${nut[3].toFixed(0)}g · Xơ <strong>${nut[4].toFixed(1)}g</strong></div>
      </td>
    `;
    tbody.appendChild(tr);
  }

  const shopBody = document.getElementById('shopping-plan-body');
  shopBody.innerHTML = '';
  let totalPacks = 0;
  for (let t = 0; t < 7; t++) {
    if (sol.z[t] !== 1) continue;
    const items = Object.entries(sol.purchases[t]);
    let dayCost = state.F_trip;
    const card = document.createElement('div');
    card.className = 'shop-card';
    const rows = items.map(([ingId, packs]) => {
      totalPacks += packs;
      const ing = ING_MAP[ingId];
      const cost = packs * ing.c * state.priceMult;
      dayCost += cost;
      return `<span class="shop-item"><strong>${packs}×</strong> ${ing.name} <span class="card-sub">(${ing.w}g · ${cost.toFixed(0)}k)</span></span>`;
    }).join('');
    card.innerHTML = `
      <div class="shop-card-head">
        <span>${DAYS[t]} (Ngày ${t + 1})</span>
        <span class="mono" style="color:var(--accent-forest);">${dayCost.toFixed(1)} kVND</span>
      </div>
      <div class="shop-items">${rows || '<span class="card-sub">Không phát sinh gói mới</span>'}</div>
    `;
    shopBody.appendChild(card);
  }
  document.getElementById('shopping-total-packs').textContent = `${totalPacks} gói bán lẻ`;

  const invBody = document.getElementById('inventory-table-body');
  invBody.innerHTML = '';
  Object.values(sol.ingSummary)
    .sort((a, b) => b.wasteGrams - a.wasteGrams || b.boughtGrams - a.boughtGrams)
    .forEach(item => {
      const tr = document.createElement('tr');
      const note = item.type === 'freeze'
        ? ' (Ngăn đá)'
        : (item.L >= 7 ? ' (Dài hạn)' : '');
      tr.innerHTML = `
        <td><strong>${item.name}</strong><span class="card-sub">${note}</span></td>
        <td class="mono" style="text-align:right;">${Math.round(item.boughtGrams)}g</td>
        <td class="mono" style="text-align:right;">${item.frozenTotal > 0 ? Math.round(item.frozenTotal) + 'g' : '—'}</td>
        <td class="mono" style="text-align:right;">${Math.round(item.endInv)}g</td>
        <td class="mono" style="text-align:right;font-weight:700;color:${item.wasteGrams > 0 ? 'var(--danger-crimson)' : 'var(--text-muted)'};">${Math.round(item.wasteGrams)}g</td>
      `;
      invBody.appendChild(tr);
    });
}
