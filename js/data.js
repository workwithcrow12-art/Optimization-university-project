// =========================================================================
// Bộ dữ liệu thực nghiệm MAT2407 - Nhóm 06 (HUS, ĐHQGHN)
// 28 nguyên liệu, 24 món ăn cơ sở + 3 món nhóm phụ G_phu, bảng đối chiếu HiGHS
// =========================================================================
const DAYS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
const DAY_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const INGREDIENTS = [
  // Tinh bột & đồ khô (6)
  { id: 'gao', name: 'Gạo tẻ', cat: 'Tinh bột & đồ khô', w: 2000, c: 48, v: 0.0, L_usda: 30, L_base: 30, type: 'long', nut: [345, 7.9, 1.0, 76.2, 1.3] },
  { id: 'bun', name: 'Bún tươi', cat: 'Tinh bột & đồ khô', w: 500, c: 12, v: 0.7, L_usda: 2, L_base: 2, type: 'perish', nut: [110, 1.7, 0.2, 25.7, 0.4] },
  { id: 'mi_trung', name: 'Mì trứng', cat: 'Tinh bột & đồ khô', w: 400, c: 18, v: 0.0, L_usda: 30, L_base: 30, type: 'long', nut: [355, 11.5, 2.5, 71.0, 2.5] },
  { id: 'banh_mi', name: 'Bánh mì', cat: 'Tinh bột & đồ khô', w: 300, c: 15, v: 0.8, L_usda: 3, L_base: 2, type: 'perish', nut: [250, 8.0, 1.5, 52.0, 2.4] },
  { id: 'yen_mach', name: 'Yến mạch', cat: 'Tinh bột & đồ khô', w: 500, c: 38, v: 0.0, L_usda: 30, L_base: 30, type: 'long', nut: [389, 16.9, 6.9, 66.3, 10.6] },
  { id: 'khoai_lang', name: 'Khoai lang', cat: 'Tinh bột & đồ khô', w: 1000, c: 24, v: 0.0, L_usda: 14, L_base: 10, type: 'long', nut: [119, 0.8, 0.2, 28.5, 3.0] },
  // Đạm (9)
  { id: 'trung', name: 'Trứng gà', cat: 'Đạm', w: 600, c: 34, v: 1.0, L_usda: 21, L_base: 14, type: 'long', nut: [155, 13.0, 11.0, 1.1, 0.0] },
  { id: 'uc_ga', name: 'Ức gà', cat: 'Đạm', w: 500, c: 45, v: 0.7, L_usda: 2, L_base: 2, type: 'freeze', nut: [165, 31.0, 3.6, 0.0, 0.0] },
  { id: 'thit_nac', name: 'Thịt nạc', cat: 'Đạm', w: 500, c: 72, v: 0.7, L_usda: 3, L_base: 3, type: 'freeze', nut: [143, 21.0, 6.0, 0.0, 0.0] },
  { id: 'ba_chi', name: 'Ba chỉ', cat: 'Đạm', w: 500, c: 78, v: 0.7, L_usda: 3, L_base: 3, type: 'freeze', nut: [260, 16.5, 21.5, 0.0, 0.0] },
  { id: 'thit_xay', name: 'Thịt xay', cat: 'Đạm', w: 300, c: 42, v: 0.5, L_usda: 2, L_base: 2, type: 'freeze', nut: [215, 18.0, 15.0, 0.0, 0.0] },
  { id: 'ca_basa', name: 'Cá basa', cat: 'Đạm', w: 500, c: 42, v: 0.8, L_usda: 2, L_base: 2, type: 'freeze', nut: [124, 15.0, 7.0, 0.0, 0.0] },
  { id: 'tom_the', name: 'Tôm thẻ', cat: 'Đạm', w: 300, c: 68, v: 0.6, L_usda: 2, L_base: 2, type: 'freeze', nut: [99, 21.0, 1.0, 0.5, 0.0] },
  { id: 'dau_phu', name: 'Đậu phụ', cat: 'Đạm', w: 400, c: 12, v: 0.6, L_usda: 3, L_base: 2, type: 'perish', nut: [95, 10.5, 5.2, 1.9, 0.4] },
  { id: 'lac_kho', name: 'Lạc khô', cat: 'Đạm', w: 300, c: 25, v: 0.0, L_usda: 30, L_base: 30, type: 'long', nut: [567, 25.8, 49.2, 16.1, 8.5] },
  // Rau củ tươi (9)
  { id: 'cai_ngot', name: 'Cải ngọt', cat: 'Rau củ tươi', w: 500, c: 14, v: 1.4, L_usda: 3, L_base: 3, type: 'perish', nut: [16, 1.8, 0.2, 2.2, 1.8] },
  { id: 'rau_muong', name: 'Rau muống', cat: 'Rau củ tươi', w: 500, c: 12, v: 1.5, L_usda: 3, L_base: 2, type: 'perish', nut: [23, 3.0, 0.3, 3.1, 2.1] },
  { id: 'bap_cai', name: 'Bắp cải', cat: 'Rau củ tươi', w: 700, c: 16, v: 1.6, L_usda: 7, L_base: 3, type: 'perish', nut: [25, 1.3, 0.1, 5.8, 2.5] },
  { id: 'bi_xanh', name: 'Bí xanh', cat: 'Rau củ tươi', w: 700, c: 15, v: 1.2, L_usda: 7, L_base: 3, type: 'perish', nut: [13, 0.6, 0.2, 2.6, 1.0] },
  { id: 'ca_chua', name: 'Cà chua', cat: 'Rau củ tươi', w: 500, c: 15, v: 0.9, L_usda: 5, L_base: 3, type: 'perish', nut: [20, 0.9, 0.2, 4.0, 1.2] },
  { id: 'ca_rot', name: 'Cà rốt', cat: 'Rau củ tươi', w: 500, c: 14, v: 0.7, L_usda: 14, L_base: 3, type: 'long', nut: [41, 0.9, 0.2, 9.6, 2.8] },
  { id: 'dua_chuot', name: 'Dưa chuột', cat: 'Rau củ tươi', w: 500, c: 13, v: 0.8, L_usda: 5, L_base: 3, type: 'perish', nut: [16, 0.7, 0.1, 3.6, 0.7] },
  { id: 'gia_do', name: 'Giá đỗ', cat: 'Rau củ tươi', w: 300, c: 8, v: 0.9, L_usda: 3, L_base: 2, type: 'perish', nut: [30, 3.0, 0.2, 5.9, 1.8] },
  { id: 'hanh_thom', name: 'Hành thơm', cat: 'Rau củ tươi', w: 150, c: 8, v: 0.4, L_usda: 4, L_base: 3, type: 'perish', nut: [32, 1.8, 0.2, 7.3, 2.6] },
  // Sữa, quả, gia vị (4)
  { id: 'sua_tuoi', name: 'Sữa tươi', cat: 'Sữa, quả, gia vị', w: 1000, c: 34, v: 1.1, L_usda: 4, L_base: 3, type: 'perish', nut: [62, 3.2, 3.3, 4.8, 0.0] },
  { id: 'chuoi', name: 'Chuối tiêu', cat: 'Sữa, quả, gia vị', w: 700, c: 20, v: 0.0, L_usda: 4, L_base: 3, type: 'perish', nut: [89, 1.1, 0.3, 22.8, 2.6] },
  { id: 'dau_an', name: 'Dầu ăn', cat: 'Sữa, quả, gia vị', w: 1000, c: 52, v: 0.0, L_usda: 30, L_base: 30, type: 'long', nut: [884, 0.0, 100.0, 0.0, 0.0] },
  { id: 'gia_vi', name: 'Gia vị', cat: 'Sữa, quả, gia vị', w: 500, c: 22, v: 0.0, L_usda: 30, L_base: 30, type: 'long', nut: [50, 2.0, 0.0, 10.0, 0.0] }
];

const ING_MAP = Object.fromEntries(INGREDIENTS.map(i => [i.id, i]));

const DISHES = [
  // G_sang (6)
  { id: 's_yenmach', name: 'Yến mạch chuối sữa', group: 'sang', cookTime: 8, recipe: { yen_mach: 65, chuoi: 100, sua_tuoi: 180 } },
  { id: 's_banhmi', name: 'Bánh mì trứng ốp la', group: 'sang', cookTime: 10, recipe: { banh_mi: 100, trung: 100, dua_chuot: 50, dau_an: 6 } },
  { id: 's_mitrung', name: 'Mì trứng cải ngọt', group: 'sang', cookTime: 12, recipe: { mi_trung: 80, trung: 60, cai_ngot: 80, hanh_thom: 10 } },
  { id: 's_khoailang', name: 'Khoai lang luộc & trứng', group: 'sang', cookTime: 18, recipe: { khoai_lang: 220, trung: 100 } },
  { id: 's_bunthit', name: 'Bún thịt băm cà chua', group: 'sang', cookTime: 15, recipe: { bun: 160, thit_xay: 60, ca_chua: 70, hanh_thom: 15 } },
  { id: 's_comrang', name: 'Cơm rang trứng cà rốt', group: 'sang', cookTime: 15, recipe: { gao: 90, trung: 80, ca_rot: 50, dau_an: 8, hanh_thom: 10 } },
  // G_tinhbot (3)
  { id: 'tb_com', name: 'Cơm trắng', group: 'tinhbot', cookTime: 20, allowDouble: true, recipe: { gao: 115 } },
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
  // G_phu (3)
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

const BENCHMARKS = [
  { label: 'KB1: Cơ sở', lb: 637.99, inc: 1041.25 },
  { label: 'KB2: Hằng ngày', lb: 731.13, inc: 1053.25 },
  { label: 'KB3: Giá +20%', lb: 803.33, inc: 1198.25 },
  { label: 'KB4: Tủ 10L', lb: 628.10, inc: 1041.25 },
  { label: 'Mẫu 1001001', lb: 951.13, inc: 970.50 },
  { label: 'Ở ghép 2 ng (÷2)', lb: 490.56, inc: 557.50 },
  { label: 'Dị ứng/≤20p/Bận', lb: 848.67, inc: 937.00 }
];
