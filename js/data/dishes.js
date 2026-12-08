// =========================================================================
// js/data/dishes.js — 24 món ăn Việt Nam cơ sở + 3 món nhóm phụ G_phu
// Học phần Tối ưu hóa (MAT2407) — Nhóm 11
// =========================================================================
const DISH_GROUP_LABELS = {
  sang: 'Bữa sáng',
  tinhbot: 'Tinh bột',
  man: 'Món mặn',
  rau: 'Rau & Canh',
  phu: 'Nhóm phụ (G_phụ)'
};

const DISHES = [
  // G_sang (6)
  { id: 's_yenmach', name: 'Yến mạch chuối sữa', group: 'sang', cookTime: 8, recipe: { yen_mach: 65, chuoi: 100, sua_tuoi: 180 } },
  { id: 's_banhmi', name: 'Bánh mì trứng ốp la', group: 'sang', cookTime: 10, recipe: { banh_mi: 100, trung: 100, dua_chuot: 50, dau_an: 6 } },
  { id: 's_mitrung', name: 'Mì trứng cải ngọt', group: 'sang', cookTime: 12, recipe: { mi_trung: 80, trung: 60, cai_ngot: 80, hanh_thom: 10 } },
  { id: 's_khoailang', name: 'Khoai lang luộc & trứng', group: 'sang', cookTime: 18, recipe: { khoai_lang: 220, trung: 100 } },
  { id: 's_bunthit', name: 'Bún thịt băm cà chua', group: 'sang', cookTime: 15, recipe: { bun: 160, thit_xay: 60, ca_chua: 70, hanh_thom: 15 } },
  { id: 's_comrang', name: 'Cơm rang trứng cà rốt', group: 'sang', cookTime: 15, recipe: { gao: 90, trung: 80, ca_rot: 50, dau_an: 8, hanh_thom: 10 } },
  // G_tinhbot (3)
  { id: 'tb_com', name: 'Cơm trắng', group: 'tinhbot', cookTime: 20, allowDouble: true, recipe: { gao: 135 } },
  { id: 'tb_bun', name: 'Bún tươi ăn kèm', group: 'tinhbot', cookTime: 8, recipe: { bun: 220 } },
  { id: 'tb_khoai', name: 'Khoai lang hấp', group: 'tinhbot', cookTime: 20, recipe: { khoai_lang: 240 } },
  // G_man (8)
  { id: 'm_ucga', name: 'Ức gà áp chảo', group: 'man', cookTime: 15, recipe: { uc_ga: 120, dau_an: 6, gia_vi: 10 } },
  { id: 'm_thitnac', name: 'Thịt nạc rang cháy cạnh', group: 'man', cookTime: 18, recipe: { thit_nac: 110, hanh_thom: 15, dau_an: 6, gia_vi: 10 } },
  { id: 'm_bachi', name: 'Ba chỉ kho tiêu', group: 'man', cookTime: 25, recipe: { ba_chi: 100, hanh_thom: 10, gia_vi: 12 } },
  { id: 'm_thitxay', name: 'Thịt xay xào cà chua', group: 'man', cookTime: 15, recipe: { thit_xay: 100, ca_chua: 80, hanh_thom: 10, dau_an: 5 } },
  { id: 'm_cabasa', name: 'Cá basa kho tộ', group: 'man', cookTime: 22, recipe: { ca_basa: 130, hanh_thom: 15, dau_an: 5, gia_vi: 12 } },
  { id: 'm_tomrim', name: 'Tôm thẻ rim mặn ngọt', group: 'man', cookTime: 15, recipe: { tom_the: 100, hanh_thom: 10, dau_an: 6, gia_vi: 10 } },
  { id: 'm_dauphu', name: 'Đậu phụ sốt cà chua', group: 'man', cookTime: 12, recipe: { dau_phu: 150, ca_chua: 80, hanh_thom: 10, dau_an: 6 } },
  { id: 'm_trunglac', name: 'Trứng đúc thịt & lạc rang', group: 'man', cookTime: 15, recipe: { trung: 100, thit_xay: 45, lac_kho: 20, dau_an: 6 } },
  // G_rau (7)
  { id: 'r_caingot', name: 'Cải ngọt luộc', group: 'rau', cookTime: 10, recipe: { cai_ngot: 160, gia_vi: 5 } },
  { id: 'r_raumuong', name: 'Rau muống xào tỏi', group: 'rau', cookTime: 12, recipe: { rau_muong: 170, dau_an: 6, gia_vi: 6 } },
  { id: 'r_bapcai', name: 'Bắp cải luộc cà rốt', group: 'rau', cookTime: 12, recipe: { bap_cai: 150, ca_rot: 40, gia_vi: 5 } },
  { id: 'r_bixanh', name: 'Canh bí xanh thịt băm', group: 'rau', cookTime: 18, recipe: { bi_xanh: 170, thit_xay: 25, hanh_thom: 10, gia_vi: 6 } },
  { id: 'r_duachuot', name: 'Dưa chuột trộn giấm', group: 'rau', cookTime: 8, recipe: { dua_chuot: 150, ca_rot: 30, gia_vi: 5 } },
  { id: 'r_giado', name: 'Giá đỗ xào hành', group: 'rau', cookTime: 10, recipe: { gia_do: 140, hanh_thom: 15, dau_an: 5, gia_vi: 5 } },
  { id: 'r_canhcachua', name: 'Canh cà chua trứng', group: 'rau', cookTime: 12, recipe: { ca_chua: 120, trung: 50, hanh_thom: 15, gia_vi: 6 } },
  // G_phu (3 — mở khóa đạt chất xơ >= 18g/ngày)
  { id: 'p_chuoi', name: 'Chuối tiêu tráng miệng', group: 'phu', cookTime: 2, recipe: { chuoi: 130 } },
  { id: 'p_lac', name: 'Lạc rang nguyên vỏ (hạt)', group: 'phu', cookTime: 10, recipe: { lac_kho: 35 } },
  { id: 'p_yenmach_sua', name: 'Yến mạch sữa phụ chiều', group: 'phu', cookTime: 5, recipe: { yen_mach: 40, sua_tuoi: 120 } }
];

DISHES.forEach(d => {
  const nut = [0, 0, 0, 0, 0];
  for (const [ingId, grams] of Object.entries(d.recipe)) {
    const ing = ING_MAP[ingId];
    if (!ing) continue;
    for (let k = 0; k < 5; k++) nut[k] += (ing.nut[k] / 100) * grams;
  }
  d.nut = nut;
});

const DISH_MAP = Object.fromEntries(DISHES.map(d => [d.id, d]));
