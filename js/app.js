// MILP Diet Studio — UI state, constraints bindings, rendering & Chart.js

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
  allergies: []
});

const PRESETS = {
  kb1: () => ({ ...DEFAULT_STATE(), enableSalvage: false, enableFreezer: false, shelfMode: 'baseline', r4Mode: 'endday', V_max: 20, F_trip: 10, p_i: 5 }),
  kb2: () => ({ ...DEFAULT_STATE(), schedMode: 'daily', enableSalvage: false, enableFreezer: false, shelfMode: 'baseline', r4Mode: 'endday', V_max: 20 }),
  kb3: () => ({ ...DEFAULT_STATE(), priceMult: 1.2, enableSalvage: false, enableFreezer: false, shelfMode: 'baseline', r4Mode: 'endday', V_max: 20 }),
  kb4: () => ({ ...DEFAULT_STATE(), V_max: 10, enableSalvage: false, enableFreezer: false, shelfMode: 'baseline', r4Mode: 'peak' }),
  shared2: () => ({ ...DEFAULT_STATE(), S: 2, V_max: 30, V_freeze: 8, enableSalvage: true, alpha: 0.90, enableFreezer: true }),
  female: () => ({
    ...DEFAULT_STATE(),
    nutriProfile: 'female',
    nutri: { kcal: [1750, 2100], pro: [55, 100], fat: [35, 65], carb: [220, 340], fib: [12, 40] }
  }),
  custom_allergy: () => ({
    ...DEFAULT_STATE(),
    allergies: ['tom_the'],
    maxCookTime: 20,
    busyDays: [false, true, false, true, false, true, false]
  }),
  upgraded: () => ({
    ...DEFAULT_STATE(),
    enableSalvage: true,
    alpha: 0.90,
    enableFreezer: true,
    V_freeze: 6,
    shelfMode: 'usda',
    r4Mode: 'peak',
    enableGPhu: true,
    gPhuMax: 2,
    nutri: { kcal: [2100, 2450], pro: [65, 120], fat: [40, 75], carb: [260, 360], fib: [18, 40] }
  })
};

function mergeState(base, patch) {
  if (!patch || typeof patch !== 'object') return base;
  const next = { ...base, ...patch };
  next.nutri = { ...base.nutri, ...(patch.nutri && typeof patch.nutri === 'object' ? patch.nutri : {}) };
  next.mealCounts = { ...base.mealCounts, ...(patch.mealCounts && typeof patch.mealCounts === 'object' ? patch.mealCounts : {}) };
  next.busyDays = Array.isArray(patch.busyDays) && patch.busyDays.length === 7 ? patch.busyDays.map(Boolean) : [...base.busyDays];
  next.customDays = Array.isArray(patch.customDays) && patch.customDays.length === 7 ? patch.customDays.map(Boolean) : [...base.customDays];
  next.allergies = Array.isArray(patch.allergies) ? patch.allergies.filter(id => typeof id === 'string') : [...base.allergies];
  return next;
}

let state = DEFAULT_STATE();
let lastSolution = null;
const charts = { cost: null, fridge: null, nutri: null, benchmark: null };

const $ = id => document.getElementById(id);

const NUM_FIELDS = [
  ['inp-S', 'S', 1, 10, true],
  ['inp-Ftrip', 'F_trip', 0, 200, false],
  ['inp-alpha', 'alpha', 0, 1, false],
  ['inp-pi', 'p_i', 0, 50, false],
  ['inp-Kmax', 'K_max', 1, 7, true],
  ['inp-Vmax', 'V_max', 5, 100, false],
  ['inp-Vfreeze', 'V_freeze', 0, 50, false],
  ['inp-delta', 'delta', 0, 6, true],
  ['inp-cooktime', 'maxCookTime', 8, 60, true],
  ['inp-Bmax', 'B_max', 200, 10000, false],
  ['inp-gphu-max', 'gPhuMax', 0, 3, true]
];

const BOOL_FIELDS = [
  ['inp-enable-salvage', 'enableSalvage', 'inp-alpha'],
  ['inp-enable-freezer', 'enableFreezer', 'inp-Vfreeze'],
  ['inp-enable-gphu', 'enableGPhu', 'inp-gphu-max'],
  ['inp-enable-budget', 'enableBudget', 'inp-Bmax']
];

const NUTRI_FIELDS = [
  ['nut-kcal-min', 'kcal', 0], ['nut-kcal-max', 'kcal', 1],
  ['nut-pro-min', 'pro', 0], ['nut-pro-max', 'pro', 1],
  ['nut-fat-min', 'fat', 0], ['nut-fat-max', 'fat', 1],
  ['nut-carb-min', 'carb', 0], ['nut-carb-max', 'carb', 1],
  ['nut-fib-min', 'fib', 0], ['nut-fib-max', 'fib', 1]
];

const MEAL_FIELDS = [
  ['inp-gsang', 'sang'],
  ['inp-gtb', 'tinhbot'],
  ['inp-gman', 'man'],
  ['inp-grau', 'rau']
];

function showToast(msg, type = 'info') {
  const el = document.createElement('div');
  const bg = type === 'success' ? 'bg-emerald-600' : type === 'error' ? 'bg-crimson' : 'bg-navy';
  el.className = `${bg} text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg pointer-events-auto transition-opacity duration-300`;
  el.textContent = msg;
  $('toast-container').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, 2500);
}

function renderDayToggles() {
  const grid = $('day-toggle-grid');
  const isCustom = state.schedMode === 'custom';
  $('label-day-toggle').textContent = isCustom
    ? 'Chọn trực tiếp các ngày đi chợ cố định (z_t = 1) — Thứ Hai luôn bật z₁ = 1'
    : 'Đánh dấu ngày bận không thể đi chợ (khóa z_t = 0) — Thứ Hai cố định z₁ = 1';

  grid.innerHTML = '';
  DAY_SHORT.forEach((dLabel, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const baseCls = 'px-1 py-2 rounded-lg text-xs font-bold border transition flex flex-col items-center gap-0.5 ';
    if (idx === 0) {
      btn.className = `${baseCls}bg-navy text-white border-navy opacity-90 cursor-not-allowed`;
      btn.innerHTML = `<span>${dLabel}</span><span class="text-[9px] font-normal">z₁=1</span>`;
      btn.disabled = true;
    } else {
      const arr = isCustom ? state.customDays : state.busyDays;
      const active = arr[idx];
      const activeCls = isCustom ? 'bg-tealhus text-white border-tealhus' : 'bg-crimson text-white border-crimson';
      const idleCls = isCustom ? 'bg-white text-slate-600 border-slate-300 hover:border-tealhus' : 'bg-white text-slate-600 border-slate-300 hover:border-crimson';
      btn.className = `${baseCls}${active ? activeCls : idleCls} cursor-pointer`;
      btn.innerHTML = `<span>${dLabel}</span><span class="text-[9px] font-normal">${isCustom ? (active ? 'Đi chợ' : 'Nghỉ') : (active ? 'Bận' : 'Rảnh')}</span>`;
      btn.addEventListener('click', () => {
        arr[idx] = !arr[idx];
        renderDayToggles();
        runAndRender();
      });
    }
    grid.appendChild(btn);
  });
}

function renderAllergyChips() {
  const container = $('allergy-chips');
  const set = new Set(state.allergies);
  $('count-allergy').textContent = `${set.size} đã chọn`;
  container.innerHTML = '';
  INGREDIENTS.forEach(ing => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const sel = set.has(ing.id);
    btn.className = `px-2.5 py-1 rounded-full text-[11px] font-medium border transition cursor-pointer ${sel ? 'chip-danger' : 'chip-unselected'}`;
    btn.textContent = ing.name;
    btn.addEventListener('click', () => {
      state.allergies = sel ? state.allergies.filter(x => x !== ing.id) : [...state.allergies, ing.id];
      renderAllergyChips();
      runAndRender();
    });
    container.appendChild(btn);
  });
}

function syncUIFromState() {
  NUM_FIELDS.forEach(([id, key]) => { $(id).value = state[key]; });
  BOOL_FIELDS.forEach(([id, key, depId]) => {
    $(id).checked = state[key];
    if (depId) $(depId).disabled = !state[key];
  });
  NUTRI_FIELDS.forEach(([id, key, idx]) => { $(id).value = state.nutri[key][idx]; });
  MEAL_FIELDS.forEach(([id, key]) => { $(id).value = state.mealCounts[key]; });

  $('inp-sched-mode').value = state.schedMode;
  $('inp-shelf-mode').value = state.shelfMode;
  $('inp-r4-mode').value = state.r4Mode;

  document.querySelectorAll('.price-btn').forEach(b => {
    const match = parseFloat(b.dataset.price) === state.priceMult;
    b.className = `price-btn px-2.5 py-1 rounded-md text-xs font-semibold border cursor-pointer ${match ? 'chip-selected' : 'chip-unselected'}`;
  });
  document.querySelectorAll('.nutri-profile-btn').forEach(b => {
    const match = b.dataset.nutri === state.nutriProfile;
    b.className = `nutri-profile-btn px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer ${match ? 'chip-selected' : 'chip-unselected'}`;
  });

  renderDayToggles();
  renderAllergyChips();
}

function renderFixButtons(container, fixes) {
  container.innerHTML = '';
  (fixes || []).forEach(f => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'px-3 py-1.5 rounded-lg bg-crimson text-white text-xs font-semibold hover:bg-crimson-light cursor-pointer';
    b.textContent = f.label;
    b.addEventListener('click', () => {
      state = mergeState(state, f.patch);
      syncUIFromState();
      runAndRender();
    });
    container.appendChild(b);
  });
}

function renderResults(sol) {
  const schedCount = generateFeasibleSchedules(state).length;
  $('badge-schedules').textContent = `${schedCount} mẫu khả thi`;
  const totalVars = 1393 + (state.enableFreezer ? 126 : 0) + (state.enableGPhu ? 21 : 0);
  const totalInt = 371 + (state.enableGPhu ? 21 : 0);
  $('strip-vars').textContent = `${totalVars.toLocaleString('vi-VN')} (${totalInt} nguyên)`;

  const alertBox = $('constraint-alert-box');
  const badgeStatus = $('badge-status');

  if (!sol.feasible) {
    badgeStatus.textContent = 'Vô nghiệm';
    badgeStatus.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-crimson-bg text-crimson';
    $('strip-z').textContent = 'Vô nghiệm';
    ['strip-cash', 'strip-waste', 'strip-trips', 'strip-fridge'].forEach(id => { $(id).textContent = '—'; });

    alertBox.className = 'rounded-xl border border-crimson/30 bg-crimson-bg p-4 text-sm text-crimson flex flex-wrap items-center justify-between gap-3';
    alertBox.innerHTML = `<div><strong>Cảnh báo Vô nghiệm (Infeasible):</strong> ${sol.reason}</div>`;
    const btnWrap = document.createElement('div');
    btnWrap.className = 'flex flex-wrap gap-2';
    renderFixButtons(btnWrap, sol.fixes);
    alertBox.appendChild(btnWrap);

    $('results-infeasible').classList.remove('hidden');
    $('results-feasible').classList.add('hidden');
    $('infeasible-reason').textContent = sol.reason;
    renderFixButtons($('infeasible-actions'), sol.fixes);
    return;
  }

  alertBox.className = 'hidden';
  badgeStatus.textContent = 'Khả thi';
  badgeStatus.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800';
  $('results-infeasible').classList.add('hidden');
  $('results-feasible').classList.remove('hidden');

  const perPerson = state.S > 1 ? ` (${(sol.zTotal / state.S).toFixed(1)}/ng)` : '';
  const cashPerPerson = state.S > 1 ? ` (${(sol.zCash / state.S).toFixed(1)}/ng)` : '';

  $('strip-z').textContent = `${sol.zTotal.toFixed(1)} kVND`;
  $('strip-cash').textContent = `${sol.zCash.toFixed(1)} kVND`;
  $('strip-waste').textContent = `${Math.round(sol.totalWasteGrams)}g (${sol.totalWastePenalty.toFixed(1)}k)`;
  $('strip-trips').textContent = `${sol.trips} chuyến (${sol.z.join('')})`;
  $('strip-fridge').textContent = `${sol.maxFridge.toFixed(1)} / ${state.V_max} L`;

  $('kpi-z').textContent = `${sol.zTotal.toFixed(1)} kVND`;
  $('kpi-z-sub').textContent = `Chu kỳ 7 ngày · ${state.S} SV${perPerson}`;
  $('kpi-cash').textContent = `${sol.zCash.toFixed(1)} kVND`;
  $('kpi-cash-sub').textContent = `Gói: ${sol.totalPackCost.toFixed(1)}k + Đi chợ: ${sol.tripCost}k${cashPerPerson}`;
  $('kpi-salvage').textContent = `−${sol.totalSalvage.toFixed(1)} kVND`;
  $('kpi-salvage-sub').textContent = state.enableSalvage ? `Hệ số thu hồi α = ${state.alpha.toFixed(2)}` : 'Đang tắt (Bản cơ sở)';
  $('kpi-waste').textContent = `${Math.round(sol.totalWasteGrams)} g`;
  $('kpi-waste-sub').textContent = `Phạt: +${sol.totalWastePenalty.toFixed(1)} kVND (${Math.round(sol.totalWasteGrams / state.S)}g/ng)`;
  $('kpi-sched').textContent = sol.z.join('');
  $('kpi-sched-sub').textContent = `${sol.trips} chuyến · Đỉnh tủ: ${sol.maxFridge.toFixed(1)}/${state.V_max}L`;

  const fmtList = arr => arr.length ? arr.map(d => `<div class="py-0.5">${d.name}</div>`).join('') : '<span class="text-slate-400">—</span>';
  const tbody = $('menu-table-body');
  tbody.innerHTML = '';
  for (let t = 0; t < 7; t++) {
    const m = sol.menu[t];
    const nut = sol.dailyNut[t];
    const isTrip = sol.z[t] === 1;
    const fibOk = nut[4] >= state.nutri.fib[0] - 0.3;
    const tr = document.createElement('tr');
    tr.className = isTrip ? 'bg-tealhus-bg/40' : 'hover:bg-slate-50';
    tr.innerHTML = `
      <td class="p-3 font-bold text-navy whitespace-nowrap">${DAYS[t]} ${isTrip ? '<span class="ml-1 text-tealhus" title="Ngày đi chợ">🛒</span>' : ''}</td>
      <td class="p-3">${fmtList(m.sang)}</td>
      <td class="p-3">${fmtList(m.tinhbot)}</td>
      <td class="p-3 font-medium text-slate-800">${fmtList(m.man)}</td>
      <td class="p-3">${fmtList(m.rau)}</td>
      <td class="p-3 text-tealhus">${fmtList(m.phu)}</td>
      <td class="p-3 text-right font-mono text-[11px] whitespace-nowrap">
        <div><strong>${Math.round(nut[0])}</strong> kcal · Đạm <strong>${nut[1].toFixed(0)}g</strong></div>
        <div class="text-slate-500">Béo ${nut[2].toFixed(0)}g · TB ${nut[3].toFixed(0)}g · <span class="${fibOk ? 'text-emerald-700 font-bold' : 'text-crimson font-bold'}">Xơ ${nut[4].toFixed(1)}g</span></div>
      </td>`;
    tbody.appendChild(tr);
  }

  const shopBody = $('shopping-plan-body');
  shopBody.innerHTML = '';
  let totalPacks = 0;
  for (let t = 0; t < 7; t++) {
    if (sol.z[t] !== 1) continue;
    let dayCost = state.F_trip;
    const rows = Object.entries(sol.purchases[t]).map(([ingId, packs]) => {
      totalPacks += packs;
      const ing = ING_MAP[ingId];
      const cost = packs * ing.c * state.priceMult;
      dayCost += cost;
      return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px]"><strong>${packs}×</strong> ${ing.name} <span class="text-slate-400">(${ing.w}g · ${cost.toFixed(0)}k)</span></span>`;
    }).join(' ');
    const card = document.createElement('div');
    card.className = 'rounded-xl border border-slate-200 p-3 bg-slatebg/60';
    card.innerHTML = `
      <div class="flex items-center justify-between mb-2">
        <span class="font-bold text-navy text-xs">🛒 ${DAYS[t]} (Ngày ${t + 1})</span>
        <span class="font-mono text-xs font-bold text-tealhus">${dayCost.toFixed(1)} kVND</span>
      </div>
      <div class="flex flex-wrap gap-1.5">${rows || '<span class="text-xs text-slate-400">Không phát sinh gói mới</span>'}</div>`;
    shopBody.appendChild(card);
  }
  $('shopping-total-packs').textContent = `${totalPacks} gói bán lẻ`;

  const invBody = $('inventory-table-body');
  invBody.innerHTML = '';
  Object.values(sol.ingSummary)
    .sort((a, b) => b.wasteGrams - a.wasteGrams || b.boughtGrams - a.boughtGrams)
    .forEach(item => {
      const tag = item.type === 'freeze'
        ? '<span class="ml-1 px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px]">Đá</span>'
        : (item.L >= 7 ? '<span class="ml-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">Dài hạn</span>' : '');
      const tr = document.createElement('tr');
      tr.className = 'hover:bg-slate-50';
      tr.innerHTML = `
        <td class="px-4 py-2 font-medium text-slate-800">${item.name}${tag}</td>
        <td class="px-3 py-2 text-right font-mono">${Math.round(item.boughtGrams)}g</td>
        <td class="px-3 py-2 text-right font-mono text-sky-700">${item.frozenTotal > 0 ? Math.round(item.frozenTotal) + 'g' : '—'}</td>
        <td class="px-3 py-2 text-right font-mono text-emerald-700">${Math.round(item.endInv)}g</td>
        <td class="px-4 py-2 text-right font-mono font-bold ${item.wasteGrams > 0 ? 'text-crimson' : 'text-slate-400'}">${Math.round(item.wasteGrams)}g</td>`;
      invBody.appendChild(tr);
    });
}

function setChart(key, canvasId, config) {
  if (charts[key]) charts[key].destroy();
  charts[key] = new Chart($(canvasId).getContext('2d'), config);
}

function renderCharts(sol) {
  if (!sol || !sol.feasible || typeof Chart === 'undefined') return;
  if ($('panel-analytics').classList.contains('hidden')) return;

  setChart('cost', 'chart-cost', {
    type: 'bar',
    data: {
      labels: ['Mua gói bán lẻ', 'Phí đi chợ (F_trip)', 'Phạt hết hạn', 'Thu hồi (-α·q₇)', 'Tổng kinh tế (Z)'],
      datasets: [{
        label: 'kVND / tuần',
        data: [+sol.totalPackCost.toFixed(1), +sol.tripCost.toFixed(1), +sol.totalWastePenalty.toFixed(1), +(-sol.totalSalvage).toFixed(1), +sol.zTotal.toFixed(1)],
        backgroundColor: ['#1B365D', '#1E6B7B', '#8B1E3F', '#10B981', '#334155'],
        borderRadius: 6
      }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { grid: { color: '#F1F5F9' }, title: { display: true, text: 'kVND' } } } }
  });

  setChart('fridge', 'chart-fridge', {
    type: 'bar',
    data: {
      labels: DAY_SHORT,
      datasets: [
        { label: 'Ngăn mát (L)', data: sol.peakFridgeVol.map(v => +v.toFixed(2)), backgroundColor: '#1E6B7B', borderRadius: 4 },
        { label: 'Ngăn đá (L)', data: sol.freezerVol.map(v => +v.toFixed(2)), backgroundColor: '#38BDF8', borderRadius: 4 },
        { label: 'Trần V_max', type: 'line', data: Array(7).fill(state.V_max), borderColor: '#8B1E3F', borderDash: [6, 4], borderWidth: 2, pointRadius: 0 }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, title: { display: true, text: 'Lít (L)' } } } }
  });

  const mins = [state.nutri.kcal[0], state.nutri.pro[0], state.nutri.fat[0], state.nutri.carb[0], state.nutri.fib[0]];
  const avgPct = [0, 1, 2, 3, 4].map(k => {
    const avg = sol.dailyNut.reduce((s, d) => s + d[k], 0) / 7;
    return mins[k] > 0 ? +((avg / mins[k]) * 100).toFixed(1) : 100;
  });
  setChart('nutri', 'chart-nutri', {
    type: 'bar',
    data: {
      labels: ['Năng lượng', 'Chất đạm', 'Chất béo', 'Tinh bột', 'Chất xơ'],
      datasets: [
        { label: 'Trung bình 7 ngày (% N_min)', data: avgPct, backgroundColor: ['#1B365D', '#1E6B7B', '#D97706', '#475569', '#8B1E3F'], borderRadius: 6 },
        { label: 'Ngưỡng 100% N_min', type: 'line', data: [100, 100, 100, 100, 100], borderColor: '#10B981', borderDash: [5, 5], borderWidth: 2, pointRadius: 0 }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, title: { display: true, text: '% cận dưới' } } } }
  });

  setChart('benchmark', 'chart-benchmark', {
    type: 'bar',
    data: {
      labels: BENCHMARKS.map(b => b.label),
      datasets: [
        { label: 'Cận dưới LB (kVND)', data: BENCHMARKS.map(b => b.lb), backgroundColor: '#94A3B8', borderRadius: 4 },
        { label: 'Nghiệm Incumbent (kVND)', data: BENCHMARKS.map(b => b.inc), backgroundColor: '#1B365D', borderRadius: 4 }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, title: { display: true, text: 'kVND / tuần' } } } }
  });
}

function runAndRender() {
  lastSolution = solveMILPSimulation(state);
  renderResults(lastSolution);
  renderCharts(lastSolution);
  try { localStorage.setItem('mat2407_milp_state_v3', JSON.stringify(state)); } catch (e) {}
}

function bindEvents() {
  document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      document.querySelectorAll('.nav-tab').forEach(b => {
        b.className = `nav-tab ${b.dataset.tab === target ? 'tab-active' : 'tab-inactive'} flex items-center gap-2 px-4 py-3 text-sm font-semibold whitespace-nowrap transition cursor-pointer`;
      });
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
      $(`panel-${target}`).classList.remove('hidden');
      if (target === 'analytics' && lastSolution) renderCharts(lastSolution);
    });
  });

  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.preset;
      if (!PRESETS[key]) return;
      state = PRESETS[key]();
      syncUIFromState();
      runAndRender();
      showToast(`Đã nạp kịch bản: ${btn.textContent}`, 'success');
    });
  });

  $('btn-run-solve').addEventListener('click', () => {
    runAndRender();
    document.querySelector('[data-tab="results"]').click();
    showToast(lastSolution.feasible ? 'Đã cập nhật nghiệm tối ưu 7 ngày!' : 'Bộ ràng buộc hiện tại vô nghiệm!', lastSolution.feasible ? 'success' : 'error');
  });

  $('btn-reset-default').addEventListener('click', () => {
    state = DEFAULT_STATE();
    syncUIFromState();
    runAndRender();
    showToast('Đã khôi phục tham số mặc định.', 'info');
  });

  NUM_FIELDS.forEach(([id, key, minVal, maxVal, isInt]) => {
    $(id).addEventListener('change', e => {
      let v = isInt ? parseInt(e.target.value, 10) : parseFloat(e.target.value);
      v = Number.isNaN(v) ? minVal : Math.max(minVal, Math.min(maxVal, v));
      e.target.value = v;
      state[key] = v;
      runAndRender();
    });
  });

  BOOL_FIELDS.forEach(([id, key]) => {
    $(id).addEventListener('change', e => {
      state[key] = e.target.checked;
      syncUIFromState();
      runAndRender();
    });
  });

  [['inp-sched-mode', 'schedMode', renderDayToggles], ['inp-shelf-mode', 'shelfMode'], ['inp-r4-mode', 'r4Mode']].forEach(([id, key, after]) => {
    $(id).addEventListener('change', e => {
      state[key] = e.target.value;
      if (after) after();
      runAndRender();
    });
  });

  document.querySelectorAll('.price-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.priceMult = parseFloat(btn.dataset.price);
      syncUIFromState();
      runAndRender();
    });
  });

  document.querySelectorAll('.nutri-profile-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.nutriProfile = btn.dataset.nutri;
      state.nutri = state.nutriProfile === 'male'
        ? { kcal: [2100, 2450], pro: [65, 120], fat: [40, 75], carb: [260, 360], fib: [12, 40] }
        : { kcal: [1750, 2100], pro: [55, 100], fat: [35, 65], carb: [220, 340], fib: [12, 40] };
      syncUIFromState();
      runAndRender();
    });
  });

  NUTRI_FIELDS.forEach(([id, key, idx]) => {
    $(id).addEventListener('change', e => {
      const val = parseFloat(e.target.value);
      if (Number.isNaN(val) || val < 0) {
        e.target.value = state.nutri[key][idx];
        return;
      }
      state.nutri[key][idx] = val;
      if (idx === 0 && val > state.nutri[key][1]) {
        state.nutri[key][1] = val;
        const maxId = id.replace('-min', '-max');
        if ($(maxId)) $(maxId).value = val;
      } else if (idx === 1 && val < state.nutri[key][0]) {
        state.nutri[key][0] = val;
        const minId = id.replace('-max', '-min');
        if ($(minId)) $(minId).value = val;
      }
      runAndRender();
    });
  });

  MEAL_FIELDS.forEach(([id, key]) => {
    $(id).addEventListener('change', e => {
      state.mealCounts[key] = Math.max(1, Math.min(4, parseInt(e.target.value, 10) || 1));
      e.target.value = state.mealCounts[key];
      runAndRender();
    });
  });
}

window.addEventListener('DOMContentLoaded', () => {
  try {
    const saved = localStorage.getItem('mat2407_milp_state_v3');
    if (saved) state = mergeState(DEFAULT_STATE(), JSON.parse(saved));
  } catch (e) {}
  if (typeof lucide !== 'undefined') lucide.createIcons();
  bindEvents();
  syncUIFromState();
  runAndRender();
});
