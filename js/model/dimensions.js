// =========================================================================
// js/model/dimensions.js — Tính quy mô biến MILP động từ dữ liệu (không hard-code)
// Học phần Tối ưu hóa (MAT2407) — Nhóm 11
// =========================================================================
function computeModelDimensions(st) {
  const T = 7;
  const activeDishes = DISHES.filter(d => d.group !== 'phu' || st.enableGPhu);
  const { bannedIngs } = splitDiUngNguyenLieu(st.diUngNguyenLieu);

  const numZ = T;
  const numY = INGREDIENTS.length * T;
  const numX = activeDishes.length * T;
  const totalInt = numZ + numY + numX;

  let lockedY = bannedIngs.size * T;
  let lockedX = 0;
  for (const d of activeDishes) {
    if (getDishBlockReason(d, st).blocked) lockedX += T;
  }

  let numCont = 0;
  let numPerish = 0;
  let numLong = 0;
  let numFreeze = 0;

  for (const ing of INGREDIENTS) {
    const L = getShelfLife(ing, st);
    if (L >= 7) {
      numLong += 1;
      numCont += T;
    } else {
      numPerish += 1;
      numCont += (2 * L + 1) * T;
      if (st.enableFreezer && ing.type === 'freeze') {
        numFreeze += 1;
        numCont += 3 * T;
      }
    }
  }

  return {
    totalVars: totalInt + numCont,
    totalInt,
    totalCont: numCont,
    lockedY,
    lockedX,
    numIngredients: INGREDIENTS.length,
    numDishes: activeDishes.length,
    numLong,
    numPerish,
    numFreeze
  };
}
