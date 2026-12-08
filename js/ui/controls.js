// =========================================================================
// js/ui/controls.js — Giao diện 2 tab & biến gộp Dị ứng nguyên liệu
// Học phần Tối ưu hóa (MAT2407) — Nhóm 11
// =========================================================================
let state = DEFAULT_STATE();
let lastSolution = null;
let benchmarksCache = null;
let allergyPickerMode = 'ingredients'; // 'ingredients' | 'dishes'
let allergySearchQuery = '';

function showToast(msg, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 260);
  }, 2400);
}

function toggleDiUngId(id) {
  const idx = state.diUngNguyenLieu.indexOf(id);
  if (idx >= 0) state.diUngNguyenLieu.splice(idx, 1);
  else state.diUngNguyenLieu.push(id);
  renderAllergyUnified();
  runAndRender();
}

function renderDayToggles() {
  const grid = document.getElementById('day-toggle-grid');
  const label = document.getElementById('label-day-toggle');
  const isCustom = state.schedMode === 'custom';
  label.textContent = isCustom
    ? 'Chọn các ngày đi chợ cố định (Thứ 2 luôn bật z₁ = 1)'
    : 'Đánh dấu ngày bận không thể đi chợ (Thứ 2 cố định z₁ = 1)';

  grid.innerHTML = '';
  DAY_SHORT.forEach((dLabel, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    if (idx === 0) {
      btn.className = 'day-btn locked';
      btn.innerHTML = `<span>${dLabel}</span><small>z₁=1</small>`;
      btn.disabled = true;
    } else if (isCustom) {
      const active = state.customDays[idx];
      btn.className = `day-btn ${active ? 'custom-on' : ''}`;
      btn.innerHTML = `<span>${dLabel}</span><small>${active ? 'Đi chợ' : 'Nghỉ'}</small>`;
      btn.addEventListener('click', () => {
        state.customDays[idx] = !state.customDays[idx];
        renderDayToggles();
        runAndRender();
      });
    } else {
      const active = state.busyDays[idx];
      btn.className = `day-btn ${active ? 'busy' : ''}`;
      btn.innerHTML = `<span>${dLabel}</span><small>${active ? 'Bận' : 'Rảnh'}</small>`;
      btn.addEventListener('click', () => {
        state.busyDays[idx] = !state.busyDays[idx];
        renderDayToggles();
        runAndRender();
      });
    }
    grid.appendChild(btn);
  });
}

function renderAllergyUnified() {
  const selectedSet = new Set(state.diUngNguyenLieu);
  const { bannedIngs, bannedDishes } = splitDiUngNguyenLieu(state.diUngNguyenLieu);

  let blockedDishCount = 0;
  DISHES.forEach(d => {
    if (getDishBlockReason(d, state).blocked) blockedDishCount += 1;
  });

  document.getElementById('count-di-ung').textContent =
    `${bannedIngs.size} nguyên liệu · ${bannedDishes.size} món chọn loại (khóa ${blockedDishCount}/27 món)`;

  const quickWrap = document.getElementById('allergy-quick-groups');
  quickWrap.innerHTML = '';
  ALLERGY_QUICK_GROUPS.forEach(grp => {
    const allSelected = grp.ids.every(id => selectedSet.has(id));
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chip ${allSelected ? 'selected' : ''}`;
    btn.textContent = grp.label;
    btn.addEventListener('click', () => {
      if (allSelected) {
        state.diUngNguyenLieu = state.diUngNguyenLieu.filter(x => !grp.ids.includes(x));
      } else {
        grp.ids.forEach(id => {
          if (!selectedSet.has(id)) state.diUngNguyenLieu.push(id);
        });
      }
      renderAllergyUnified();
      runAndRender();
    });
    quickWrap.appendChild(btn);
  });

  const tagsBar = document.getElementById('di-ung-selected-tags');
  tagsBar.innerHTML = '';
  if (state.diUngNguyenLieu.length === 0) {
    tagsBar.innerHTML = '<span class="card-sub">Chưa chọn mục nào trong biến Dị ứng nguyên liệu.</span>';
  } else {
    state.diUngNguyenLieu.forEach(id => {
      const ing = ING_MAP[id];
      const dish = DISH_MAP[id];
      if (!ing && !dish) return;
      const tag = document.createElement('span');
      tag.className = 'selected-tag';
      const prefix = ing ? 'Nguyên liệu' : 'Món ăn';
      const label = ing ? ing.name : dish.name;
      tag.innerHTML = `<span>${prefix}: ${label}</span><button type="button" aria-label="Xóa ${label}">×</button>`;
      tag.querySelector('button').addEventListener('click', () => toggleDiUngId(id));
      tagsBar.appendChild(tag);
    });
    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-sm';
    clearBtn.textContent = 'Xóa tất cả';
    clearBtn.addEventListener('click', () => {
      state.diUngNguyenLieu = [];
      renderAllergyUnified();
      runAndRender();
    });
    tagsBar.appendChild(clearBtn);
  }

  document.getElementById('mode-pick-ing').className =
    `chip ${allergyPickerMode === 'ingredients' ? 'active-filter' : ''}`;
  document.getElementById('mode-pick-dish').className =
    `chip ${allergyPickerMode === 'dishes' ? 'active-filter' : ''}`;

  const q = allergySearchQuery.trim().toLowerCase();
  const grid = document.getElementById('di-ung-picker-grid');
  grid.innerHTML = '';

  if (allergyPickerMode === 'ingredients') {
    INGREDIENTS.filter(ing => !q || ing.name.toLowerCase().includes(q) || ing.cat.toLowerCase().includes(q))
      .forEach(ing => {
        const sel = selectedSet.has(ing.id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `chip ${sel ? 'selected' : ''}`;
        btn.textContent = ing.name;
        btn.title = `${ing.cat} · ${ing.w}g/${ing.c}k`;
        btn.addEventListener('click', () => toggleDiUngId(ing.id));
        grid.appendChild(btn);
      });
  } else {
    DISHES.filter(d => !q || d.name.toLowerCase().includes(q) || DISH_GROUP_LABELS[d.group].toLowerCase().includes(q))
      .forEach(dish => {
        const info = getDishBlockReason(dish, state);
        const btn = document.createElement('button');
        btn.type = 'button';
        if (info.direct) {
          btn.className = 'chip selected';
          btn.textContent = `${dish.name} (${DISH_GROUP_LABELS[dish.group]})`;
          btn.addEventListener('click', () => toggleDiUngId(dish.id));
        } else if (info.blocked) {
          btn.className = 'chip auto-locked';
          btn.textContent = `${dish.name} — ${info.reason}`;
          btn.disabled = true;
        } else {
          btn.className = 'chip';
          btn.textContent = `${dish.name} (${DISH_GROUP_LABELS[dish.group]})`;
          btn.addEventListener('click', () => toggleDiUngId(dish.id));
        }
        grid.appendChild(btn);
      });
  }
}

function syncUIFromState() {
  document.getElementById('inp-S').value = state.S;
  document.getElementById('inp-Ftrip').value = state.F_trip;
  document.getElementById('inp-enable-salvage').checked = state.enableSalvage;
  document.getElementById('inp-alpha').value = state.alpha;
  document.getElementById('inp-alpha').disabled = !state.enableSalvage;
  document.getElementById('inp-pi').value = state.p_i;
  document.getElementById('inp-price-mult').value = String(state.priceMult);

  document.getElementById('inp-sched-mode').value = state.schedMode;
  document.getElementById('inp-Kmax').value = state.K_max;

  document.getElementById('inp-Vmax').value = state.V_max;
  document.getElementById('inp-enable-freezer').checked = state.enableFreezer;
  document.getElementById('inp-Vfreeze').value = state.V_freeze;
  document.getElementById('inp-Vfreeze').disabled = !state.enableFreezer;
  document.getElementById('inp-shelf-mode').value = state.shelfMode;
  document.getElementById('inp-r4-mode').value = state.r4Mode;

  document.getElementById('inp-nutri-profile').value = state.nutriProfile;
  document.getElementById('nut-kcal-min').value = state.nutri.kcal[0];
  document.getElementById('nut-kcal-max').value = state.nutri.kcal[1];
  document.getElementById('nut-pro-min').value = state.nutri.pro[0];
  document.getElementById('nut-pro-max').value = state.nutri.pro[1];
  document.getElementById('nut-fat-min').value = state.nutri.fat[0];
  document.getElementById('nut-fat-max').value = state.nutri.fat[1];
  document.getElementById('nut-carb-min').value = state.nutri.carb[0];
  document.getElementById('nut-carb-max').value = state.nutri.carb[1];
  document.getElementById('nut-fib-min').value = state.nutri.fib[0];
  document.getElementById('nut-fib-max').value = state.nutri.fib[1];

  document.getElementById('inp-gsang').value = state.mealCounts.sang;
  document.getElementById('inp-gtb').value = state.mealCounts.tinhbot;
  document.getElementById('inp-gman').value = state.mealCounts.man;
  document.getElementById('inp-grau').value = state.mealCounts.rau;
  document.getElementById('inp-enable-gphu').checked = state.enableGPhu;
  document.getElementById('inp-gphu-max').value = state.gPhuMax;
  document.getElementById('inp-gphu-max').disabled = !state.enableGPhu;

  document.getElementById('inp-delta').value = state.delta;
  document.getElementById('inp-cooktime').value = state.maxCookTime;

  document.getElementById('inp-enable-budget').checked = state.enableBudget;
  document.getElementById('inp-Bmax').value = state.B_max;
  document.getElementById('inp-Bmax').disabled = !state.enableBudget;

  renderDayToggles();
  renderAllergyUnified();
}

function runAndRender() {
  lastSolution = runHeuristicEstimator(state);
  renderResults(lastSolution);
  renderCharts(lastSolution, benchmarksCache);
  try {
    localStorage.setItem(STORAGE_KEY_NHOM11, JSON.stringify(state));
  } catch (e) {}
}

function switchTab(target) {
  document.querySelectorAll('.nav-tab').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === target);
  });
  document.querySelectorAll('.tab-panel').forEach(p => {
    p.classList.toggle('hidden', p.id !== `panel-${target}`);
  });
}

function bindEvents() {
  document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.getElementById('btn-run-solve').addEventListener('click', () => {
    runAndRender();
    switchTab('results');
    showToast(
      lastSolution.feasible ? 'Đã cập nhật thực đơn tối ưu 7 ngày.' : INFEASIBLE_HEADLINE,
      lastSolution.feasible ? 'success' : 'error'
    );
  });

  document.getElementById('btn-reset-default').addEventListener('click', () => {
    state = DEFAULT_STATE();
    allergySearchQuery = '';
    document.getElementById('inp-di-ung-search').value = '';
    syncUIFromState();
    runAndRender();
    showToast('Đã khôi phục cấu hình mặc định.', 'info');
  });

  document.getElementById('mode-pick-ing').addEventListener('click', () => {
    allergyPickerMode = 'ingredients';
    renderAllergyUnified();
  });
  document.getElementById('mode-pick-dish').addEventListener('click', () => {
    allergyPickerMode = 'dishes';
    renderAllergyUnified();
  });
  document.getElementById('inp-di-ung-search').addEventListener('input', e => {
    allergySearchQuery = e.target.value;
    renderAllergyUnified();
  });

  const bindNum = (id, key, minVal, maxVal, isInt = false) => {
    document.getElementById(id).addEventListener('change', e => {
      let v = isInt ? parseInt(e.target.value, 10) : parseFloat(e.target.value);
      if (isNaN(v)) v = minVal;
      v = Math.max(minVal, Math.min(maxVal, v));
      e.target.value = v;
      state[key] = v;
      renderAllergyUnified();
      runAndRender();
    });
  };
  bindNum('inp-S', 'S', 1, 10, true);
  bindNum('inp-Ftrip', 'F_trip', 0, 200, false);
  bindNum('inp-alpha', 'alpha', 0, 1, false);
  bindNum('inp-pi', 'p_i', 0, 50, false);
  bindNum('inp-Kmax', 'K_max', 1, 7, true);
  bindNum('inp-Vmax', 'V_max', 5, 100, false);
  bindNum('inp-Vfreeze', 'V_freeze', 0, 50, false);
  bindNum('inp-delta', 'delta', 0, 6, true);
  bindNum('inp-cooktime', 'maxCookTime', 8, 60, true);
  bindNum('inp-Bmax', 'B_max', 50, 10000, false);

  document.getElementById('inp-price-mult').addEventListener('change', e => {
    state.priceMult = parseFloat(e.target.value) || 1.0;
    runAndRender();
  });
  document.getElementById('inp-enable-salvage').addEventListener('change', e => {
    state.enableSalvage = e.target.checked;
    syncUIFromState();
    runAndRender();
  });
  document.getElementById('inp-enable-freezer').addEventListener('change', e => {
    state.enableFreezer = e.target.checked;
    syncUIFromState();
    runAndRender();
  });
  document.getElementById('inp-sched-mode').addEventListener('change', e => {
    state.schedMode = e.target.value;
    renderDayToggles();
    runAndRender();
  });
  document.getElementById('inp-shelf-mode').addEventListener('change', e => {
    state.shelfMode = e.target.value;
    runAndRender();
  });
  document.getElementById('inp-r4-mode').addEventListener('change', e => {
    state.r4Mode = e.target.value;
    runAndRender();
  });

  document.getElementById('inp-nutri-profile').addEventListener('change', e => {
    state.nutriProfile = e.target.value;
    if (state.nutriProfile === 'male') {
      state.nutri = { kcal: [2100, 2450], pro: [65, 120], fat: [40, 75], carb: [260, 360], fib: [12, 40] };
    } else if (state.nutriProfile === 'female') {
      state.nutri = { kcal: [1750, 2100], pro: [55, 100], fat: [35, 65], carb: [220, 340], fib: [12, 40] };
    }
    syncUIFromState();
    runAndRender();
  });

  [
    ['nut-kcal-min', 'kcal', 0], ['nut-kcal-max', 'kcal', 1],
    ['nut-pro-min', 'pro', 0], ['nut-pro-max', 'pro', 1],
    ['nut-fat-min', 'fat', 0], ['nut-fat-max', 'fat', 1],
    ['nut-carb-min', 'carb', 0], ['nut-carb-max', 'carb', 1],
    ['nut-fib-min', 'fib', 0], ['nut-fib-max', 'fib', 1]
  ].forEach(([id, key, idx]) => {
    document.getElementById(id).addEventListener('change', e => {
      const val = parseFloat(e.target.value);
      if (!isNaN(val) && val >= 0) {
        state.nutri[key][idx] = val;
        state.nutriProfile = 'custom';
        document.getElementById('inp-nutri-profile').value = 'custom';
        runAndRender();
      }
    });
  });

  [['inp-gsang', 'sang'], ['inp-gtb', 'tinhbot'], ['inp-gman', 'man'], ['inp-grau', 'rau']].forEach(([id, key]) => {
    document.getElementById(id).addEventListener('change', e => {
      state.mealCounts[key] = Math.max(1, Math.min(4, parseInt(e.target.value, 10) || 1));
      e.target.value = state.mealCounts[key];
      runAndRender();
    });
  });
  document.getElementById('inp-enable-gphu').addEventListener('change', e => {
    state.enableGPhu = e.target.checked;
    syncUIFromState();
    runAndRender();
  });
  document.getElementById('inp-gphu-max').addEventListener('change', e => {
    state.gPhuMax = Math.max(0, Math.min(3, parseInt(e.target.value, 10) || 0));
    e.target.value = state.gPhuMax;
    runAndRender();
  });
  document.getElementById('inp-enable-budget').addEventListener('change', e => {
    state.enableBudget = e.target.checked;
    syncUIFromState();
    runAndRender();
  });
}

window.addEventListener('DOMContentLoaded', () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_NHOM11);
    if (saved) state = { ...DEFAULT_STATE(), ...JSON.parse(saved) };
  } catch (e) {}
  bindEvents();
  syncUIFromState();

  if (typeof fetch === 'function' && window.location.protocol !== 'file:') {
    fetch('js/data/benchmarks.json')
      .then(r => r.json())
      .then(data => { benchmarksCache = data; runAndRender(); })
      .catch(() => { runAndRender(); });
  } else {
    runAndRender();
  }
});
