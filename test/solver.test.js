const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadStudioContext() {
  const root = path.resolve(__dirname, '..');
  const ctx = vm.createContext({ console });

  vm.runInContext(fs.readFileSync(path.join(root, 'js', 'data.js'), 'utf8'), ctx, {
    filename: 'js/data.js'
  });
  vm.runInContext(fs.readFileSync(path.join(root, 'js', 'solver.js'), 'utf8'), ctx, {
    filename: 'js/solver.js'
  });

  const appSrc = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8')
    .split('let state = DEFAULT_STATE();')[0];
  vm.runInContext(appSrc, ctx, { filename: 'js/app.js (state & presets)' });

  return vm.runInContext(
    '({ DAYS, DAY_SHORT, INGREDIENTS, ING_MAP, DISHES, BENCHMARKS, DEFAULT_STATE, PRESETS, mergeState, generateFeasibleSchedules, getShelfLife, solveMILPSimulation })',
    ctx
  );
}

const studio = loadStudioContext();

test('data.js: ingredients, dishes, and benchmarks are consistent', () => {
  assert.equal(studio.DAYS.length, 7);
  assert.equal(studio.DAY_SHORT.length, 7);
  assert.equal(studio.INGREDIENTS.length, 28);
  assert.equal(studio.DISHES.length, 27);
  assert.equal(studio.BENCHMARKS.length, 7);

  const ingIds = new Set();
  for (const ing of studio.INGREDIENTS) {
    assert.ok(!ingIds.has(ing.id), `Duplicate ingredient id: ${ing.id}`);
    ingIds.add(ing.id);
    assert.equal(studio.ING_MAP[ing.id], ing);
    assert.ok(ing.w > 0);
    assert.ok(ing.c >= 0);
    assert.ok(ing.v >= 0);
    assert.ok(['long', 'perish', 'freeze'].includes(ing.type));
    assert.equal(ing.nut.length, 5);
  }

  const dishIds = new Set();
  for (const dish of studio.DISHES) {
    assert.ok(!dishIds.has(dish.id), `Duplicate dish id: ${dish.id}`);
    dishIds.add(dish.id);
    assert.ok(['sang', 'tinhbot', 'man', 'rau', 'phu'].includes(dish.group));
    assert.equal(dish.nut.length, 5);

    const expected = [0, 0, 0, 0, 0];
    for (const [ingId, grams] of Object.entries(dish.recipe)) {
      const ing = studio.ING_MAP[ingId];
      assert.ok(ing, `Missing ingredient ${ingId} in dish ${dish.id}`);
      assert.ok(grams > 0);
      for (let k = 0; k < 5; k++) expected[k] += (ing.nut[k] / 100) * grams;
    }
    for (let k = 0; k < 5; k++) {
      assert.ok(Math.abs(dish.nut[k] - expected[k]) < 1e-9, `Nutrient ${k} mismatch on ${dish.id}`);
    }
  }

  for (const bm of studio.BENCHMARKS) {
    assert.ok(bm.lb <= bm.inc, `Expected LB <= INC for ${bm.label}`);
  }
});

const toHost = val => JSON.parse(JSON.stringify(val));

test('generateFeasibleSchedules handles fixed, custom, and auto modes', () => {
  const base = studio.DEFAULT_STATE();

  assert.deepEqual(
    toHost(studio.generateFeasibleSchedules({ ...base, schedMode: 'daily' })),
    [[1, 1, 1, 1, 1, 1, 1]]
  );
  assert.deepEqual(
    toHost(studio.generateFeasibleSchedules({ ...base, schedMode: 'fixed_1001001' })),
    [[1, 0, 0, 1, 0, 0, 1]]
  );
  assert.deepEqual(
    toHost(studio.generateFeasibleSchedules({
      ...base,
      schedMode: 'custom',
      customDays: [false, true, false, false, true, false, false]
    })),
    [[1, 1, 0, 0, 1, 0, 0]]
  );

  const constrained = studio.generateFeasibleSchedules({
    ...base,
    schedMode: 'auto',
    K_max: 3,
    busyDays: [false, true, false, true, false, true, false],
    enableFreezer: false
  });
  assert.ok(constrained.length > 0);
  for (const z of constrained) {
    assert.equal(z[0], 1);
    assert.ok(z.reduce((a, b) => a + b, 0) <= 3);
    assert.equal(z[1], 0);
    assert.equal(z[3], 0);
    assert.equal(z[5], 0);
  }

  const impossible = toHost(studio.generateFeasibleSchedules({
    ...base,
    schedMode: 'auto',
    K_max: 1,
    enableFreezer: false
  }));
  assert.deepEqual(impossible, []);
});

test('getShelfLife switches between usda and baseline', () => {
  const stUsda = { shelfMode: 'usda' };
  const stBase = { shelfMode: 'baseline' };
  const ing = studio.ING_MAP.rau_muong;
  assert.equal(studio.getShelfLife(ing, stUsda), ing.L_usda);
  assert.equal(studio.getShelfLife(ing, stBase), ing.L_base);
});

test('solveMILPSimulation detects infeasible constraints and returns fixes', () => {
  const base = studio.DEFAULT_STATE();

  // MAT2407 fiber infeasibility without G_phu and delta >= 1
  const highFibMale = {
    ...base,
    enableGPhu: false,
    delta: 1,
    nutriProfile: 'male',
    nutri: { ...base.nutri, fib: [16, 40] }
  };
  const fibRes = studio.solveMILPSimulation(highFibMale);
  assert.equal(fibRes.feasible, false);
  assert.match(fibRes.reason, /chất xơ/i);
  assert.equal(fibRes.fixes.length, 2);
  for (const fix of fibRes.fixes) {
    const patched = studio.mergeState(highFibMale, fix.patch);
    assert.deepEqual(toHost(patched.nutri.kcal), toHost(highFibMale.nutri.kcal));
    assert.equal(studio.solveMILPSimulation(patched).feasible, true, `Fix "${fix.label}" should resolve infeasibility`);
  }

  // Too restrictive cookTime eliminates breakfast/main/veg groups
  const cookTooLow = { ...base, maxCookTime: 5 };
  const cookRes = studio.solveMILPSimulation(cookTooLow);
  assert.equal(cookRes.feasible, false);
  assert.ok(cookRes.fixes.length > 0);

  // Tight fridge limit (KB4)
  const kb4Res = studio.solveMILPSimulation(studio.PRESETS.kb4());
  assert.equal(kb4Res.feasible, false);
  assert.match(kb4Res.reason, /V_max/);

  // Tight budget
  const tightBudget = { ...base, enableBudget: true, B_max: 200 };
  const budgetRes = studio.solveMILPSimulation(tightBudget);
  assert.equal(budgetRes.feasible, false);
  assert.match(budgetRes.reason, /B_max/);

  // No feasible shopping schedule
  const noSched = { ...base, schedMode: 'auto', K_max: 1, enableFreezer: false };
  const schedRes = studio.solveMILPSimulation(noSched);
  assert.equal(schedRes.feasible, false);
  assert.equal(schedRes.fixes.length, 2);
});

test('solveMILPSimulation satisfies accounting, capacity, allergy, and menu invariants across feasible presets', () => {
  const feasibleCases = [
    ['default', studio.DEFAULT_STATE()],
    ['kb1', studio.PRESETS.kb1()],
    ['kb2', studio.PRESETS.kb2()],
    ['kb3', studio.PRESETS.kb3()],
    ['shared2', studio.PRESETS.shared2()],
    ['female', studio.PRESETS.female()],
    ['custom_allergy', studio.PRESETS.custom_allergy()],
    ['upgraded', studio.PRESETS.upgraded()]
  ];

  for (const [name, st] of feasibleCases) {
    const res = studio.solveMILPSimulation(st);
    assert.equal(res.feasible, true, `Expected ${name} to be feasible, got: ${res.reason}`);

    // Cost and trip invariants
    const tripCount = res.z.reduce((a, b) => a + b, 0);
    assert.equal(res.trips, tripCount, `${name}: trips mismatch`);
    assert.ok(Math.abs(res.tripCost - tripCount * st.F_trip) < 1e-6, `${name}: tripCost mismatch`);
    assert.ok(Math.abs(res.zCash - (res.totalPackCost + res.tripCost)) < 1e-6, `${name}: zCash mismatch`);
    assert.ok(
      Math.abs(res.zTotal - (res.zCash - res.totalSalvage + res.totalWastePenalty)) < 1e-6,
      `${name}: zTotal mismatch`
    );

    // Capacity invariants
    assert.ok(res.maxFridge <= st.V_max + 0.05, `${name}: fridge exceeded V_max`);
    if (st.enableFreezer) {
      assert.ok(res.maxFreezer <= st.V_freeze + 0.05, `${name}: freezer exceeded V_freeze`);
    } else {
      assert.equal(res.maxFreezer, 0, `${name}: freezer should be 0 when disabled`);
      for (const info of Object.values(res.ingSummary)) {
        assert.equal(info.frozenTotal, 0, `${name}: frozenTotal should be 0 for ${info.id}`);
      }
    }

    // Purchases only occur on shopping days with positive integer packs
    for (let t = 0; t < 7; t++) {
      const dayPurchases = res.purchases[t];
      if (res.z[t] === 0) {
        assert.equal(Object.keys(dayPurchases).length, 0, `${name}: purchased on non-shopping day ${t}`);
      } else {
        for (const [ingId, packs] of Object.entries(dayPurchases)) {
          assert.ok(studio.ING_MAP[ingId], `${name}: unknown purchased ingredient ${ingId}`);
          assert.ok(Number.isInteger(packs) && packs > 0, `${name}: invalid pack count ${packs}`);
        }
      }
    }

    // Menu structure, cook time, allergy, and G_phu constraints
    assert.equal(res.menu.length, 7);
    const allergySet = new Set(st.allergies);
    for (let t = 0; t < 7; t++) {
      for (const g of ['sang', 'tinhbot', 'man', 'rau']) {
        assert.equal(res.menu[t][g].length, st.mealCounts[g], `${name}: day ${t} group ${g} count`);
      }
      if (!st.enableGPhu) {
        assert.equal(res.menu[t].phu.length, 0, `${name}: G_phu should be empty`);
      }
      for (const g of ['sang', 'tinhbot', 'man', 'rau', 'phu']) {
        for (const dish of res.menu[t][g]) {
          assert.ok(dish.cookTime <= st.maxCookTime, `${name}: dish ${dish.id} exceeded cookTime`);
          for (const ingId of Object.keys(dish.recipe)) {
            assert.ok(!allergySet.has(ingId), `${name}: dish ${dish.id} contains allergen ${ingId}`);
          }
        }
      }
    }
  }
});

test('solveMILPSimulation enforces budget constraint when enabled', () => {
  const st = { ...studio.DEFAULT_STATE(), enableBudget: true, B_max: 900 };
  const res = studio.solveMILPSimulation(st);
  assert.equal(res.feasible, true);
  assert.ok(res.zCash <= st.B_max + 0.05);
});

test('mergeState safely hydrates partial saved state', () => {
  const base = studio.DEFAULT_STATE();
  const merged = studio.mergeState(base, {
    S: 2,
    nutri: { fib: [15, 40] },
    busyDays: [1, 0, 1],
    allergies: ['tom_the', 123]
  });
  assert.equal(merged.S, 2);
  assert.deepEqual(toHost(merged.nutri.kcal), toHost(base.nutri.kcal));
  assert.deepEqual(toHost(merged.nutri.fib), [15, 40]);
  assert.deepEqual(toHost(merged.mealCounts), toHost(base.mealCounts));
  assert.deepEqual(toHost(merged.busyDays), toHost(base.busyDays));
  assert.deepEqual(toHost(merged.allergies), ['tom_the']);
});

test('all DOM element IDs referenced in app.js exist in index.html', () => {
  const root = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
  const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  const referencedIds = new Set([
    ...[...app.matchAll(/\$\('([^']+)'\)/g)].map(m => m[1]),
    ...[...app.matchAll(/['"]((?:inp|nut|strip|kpi|badge|panel|results|infeasible|menu|shopping|inventory|chart|allergy|count|label|day|btn|toast|constraint)-[A-Za-z0-9-]+)['"]/g)]
      .map(m => m[1])
      .filter(id => !id.includes('${'))
  ]);

  for (const id of referencedIds) {
    assert.ok(htmlIds.has(id), `Missing DOM id in index.html: ${id}`);
  }
});
