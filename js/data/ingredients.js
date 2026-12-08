// =========================================================================
// js/data/ingredients.js — 28 nguyên liệu thực nghiệm (MAT2407 - Nhóm 11)
// Metadata khảo sát giá & dinh dưỡng minh bạch theo Bảng 1 & Bảng 3 báo cáo
// =========================================================================
const DATA_PROVENANCE = {
  group: 'MAT2407 — Nhóm 11 (HUS, ĐHQGHN)',
  price_survey_date: '2026-10-15',
  price_sources: ['WinMart (Hà Nội)', 'Bách Hóa Xanh (kênh trực tuyến)'],
  nutrition_source: 'Bảng thành phần thực phẩm Việt Nam — Viện Dinh dưỡng Quốc gia (2007)',
  shelf_life_source: 'USDA FSIS Cold Food Storage Chart (ngăn mát ≤ 4°C, ngăn đá ≤ -18°C)',
  note: 'Giá c_i (kVND/gói) và quy cách w_i (g/gói) cần đối chiếu cập nhật định kỳ theo địa bàn.'
};

const DAYS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
const DAY_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

// nut = [kcal, đạm (g), béo (g), tinh bột (g), chất xơ (g)] trên 100g ăn được
const INGREDIENTS = [
  // Tinh bột & đồ khô (6)
  { id: 'gao', name: 'Gạo tẻ', cat: 'Tinh bột & đồ khô', w: 2000, c: 48, v: 0.0, L_usda: 30, L_base: 30, type: 'long', nut: [345, 7.9, 1.0, 76.2, 1.3], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  { id: 'bun', name: 'Bún tươi', cat: 'Tinh bột & đồ khô', w: 500, c: 12, v: 0.7, L_usda: 2, L_base: 2, type: 'perish', nut: [110, 1.7, 0.2, 25.7, 0.4], priceSource: 'Bách Hóa Xanh', surveyDate: '2026-10-15' },
  { id: 'mi_trung', name: 'Mì trứng', cat: 'Tinh bột & đồ khô', w: 400, c: 18, v: 0.0, L_usda: 30, L_base: 30, type: 'long', nut: [355, 11.5, 2.5, 71.0, 2.5], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  { id: 'banh_mi', name: 'Bánh mì', cat: 'Tinh bột & đồ khô', w: 300, c: 15, v: 0.8, L_usda: 3, L_base: 2, type: 'perish', nut: [250, 8.0, 1.5, 52.0, 2.4], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  { id: 'yen_mach', name: 'Yến mạch', cat: 'Tinh bột & đồ khô', w: 500, c: 38, v: 0.0, L_usda: 30, L_base: 30, type: 'long', nut: [389, 16.9, 6.9, 66.3, 10.6], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  { id: 'khoai_lang', name: 'Khoai lang', cat: 'Tinh bột & đồ khô', w: 1000, c: 24, v: 0.0, L_usda: 14, L_base: 10, type: 'long', nut: [119, 0.8, 0.2, 28.5, 3.0], priceSource: 'Bách Hóa Xanh', surveyDate: '2026-10-15' },
  // Đạm (9)
  { id: 'trung', name: 'Trứng gà', cat: 'Đạm', w: 600, c: 34, v: 1.0, L_usda: 21, L_base: 14, type: 'long', nut: [155, 13.0, 11.0, 1.1, 0.0], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  { id: 'uc_ga', name: 'Ức gà', cat: 'Đạm', w: 500, c: 45, v: 0.7, L_usda: 2, L_base: 2, type: 'freeze', nut: [165, 31.0, 3.6, 0.0, 0.0], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  { id: 'thit_nac', name: 'Thịt nạc', cat: 'Đạm', w: 500, c: 72, v: 0.7, L_usda: 3, L_base: 3, type: 'freeze', nut: [143, 21.0, 6.0, 0.0, 0.0], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  { id: 'ba_chi', name: 'Ba chỉ', cat: 'Đạm', w: 500, c: 78, v: 0.7, L_usda: 3, L_base: 3, type: 'freeze', nut: [260, 16.5, 21.5, 0.0, 0.0], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  { id: 'thit_xay', name: 'Thịt xay', cat: 'Đạm', w: 300, c: 42, v: 0.5, L_usda: 2, L_base: 2, type: 'freeze', nut: [215, 18.0, 15.0, 0.0, 0.0], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  { id: 'ca_basa', name: 'Cá basa', cat: 'Đạm', w: 500, c: 42, v: 0.8, L_usda: 2, L_base: 2, type: 'freeze', nut: [124, 15.0, 7.0, 0.0, 0.0], priceSource: 'Bách Hóa Xanh', surveyDate: '2026-10-15' },
  { id: 'tom_the', name: 'Tôm thẻ', cat: 'Đạm', w: 300, c: 68, v: 0.6, L_usda: 2, L_base: 2, type: 'freeze', nut: [99, 21.0, 1.0, 0.5, 0.0], priceSource: 'Bách Hóa Xanh', surveyDate: '2026-10-15' },
  { id: 'dau_phu', name: 'Đậu phụ', cat: 'Đạm', w: 400, c: 12, v: 0.6, L_usda: 3, L_base: 2, type: 'perish', nut: [95, 10.5, 5.2, 1.9, 0.4], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  { id: 'lac_kho', name: 'Lạc khô', cat: 'Đạm', w: 300, c: 25, v: 0.0, L_usda: 30, L_base: 30, type: 'long', nut: [567, 25.8, 49.2, 16.1, 8.5], priceSource: 'Bách Hóa Xanh', surveyDate: '2026-10-15' },
  // Rau củ tươi (9)
  { id: 'cai_ngot', name: 'Cải ngọt', cat: 'Rau củ tươi', w: 500, c: 14, v: 1.4, L_usda: 3, L_base: 3, type: 'perish', nut: [16, 1.8, 0.2, 2.2, 1.8], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  { id: 'rau_muong', name: 'Rau muống', cat: 'Rau củ tươi', w: 500, c: 12, v: 1.5, L_usda: 3, L_base: 2, type: 'perish', nut: [23, 3.0, 0.3, 3.1, 2.1], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  { id: 'bap_cai', name: 'Bắp cải', cat: 'Rau củ tươi', w: 700, c: 16, v: 1.6, L_usda: 7, L_base: 3, type: 'perish', nut: [25, 1.3, 0.1, 5.8, 2.5], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  { id: 'bi_xanh', name: 'Bí xanh', cat: 'Rau củ tươi', w: 700, c: 15, v: 1.2, L_usda: 7, L_base: 3, type: 'perish', nut: [13, 0.6, 0.2, 2.6, 1.0], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  { id: 'ca_chua', name: 'Cà chua', cat: 'Rau củ tươi', w: 500, c: 15, v: 0.9, L_usda: 5, L_base: 3, type: 'perish', nut: [20, 0.9, 0.2, 4.0, 1.2], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  { id: 'ca_rot', name: 'Cà rốt', cat: 'Rau củ tươi', w: 500, c: 14, v: 0.7, L_usda: 14, L_base: 3, type: 'long', nut: [41, 0.9, 0.2, 9.6, 2.8], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  { id: 'dua_chuot', name: 'Dưa chuột', cat: 'Rau củ tươi', w: 500, c: 13, v: 0.8, L_usda: 5, L_base: 3, type: 'perish', nut: [16, 0.7, 0.1, 3.6, 0.7], priceSource: 'Bách Hóa Xanh', surveyDate: '2026-10-15' },
  { id: 'gia_do', name: 'Giá đỗ', cat: 'Rau củ tươi', w: 300, c: 8, v: 0.9, L_usda: 3, L_base: 2, type: 'perish', nut: [30, 3.0, 0.2, 5.9, 1.8], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  { id: 'hanh_thom', name: 'Hành thơm', cat: 'Rau củ tươi', w: 150, c: 8, v: 0.4, L_usda: 4, L_base: 3, type: 'perish', nut: [32, 1.8, 0.2, 7.3, 2.6], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  // Sữa, quả, gia vị (4)
  { id: 'sua_tuoi', name: 'Sữa tươi', cat: 'Sữa, quả, gia vị', w: 1000, c: 34, v: 1.1, L_usda: 4, L_base: 3, type: 'perish', nut: [62, 3.2, 3.3, 4.8, 0.0], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  { id: 'chuoi', name: 'Chuối tiêu', cat: 'Sữa, quả, gia vị', w: 700, c: 20, v: 0.0, L_usda: 4, L_base: 3, type: 'perish', nut: [89, 1.1, 0.3, 22.8, 2.6], priceSource: 'Bách Hóa Xanh', surveyDate: '2026-10-15' },
  { id: 'dau_an', name: 'Dầu ăn', cat: 'Sữa, quả, gia vị', w: 1000, c: 52, v: 0.0, L_usda: 30, L_base: 30, type: 'long', nut: [884, 0.0, 100.0, 0.0, 0.0], priceSource: 'WinMart', surveyDate: '2026-10-15' },
  { id: 'gia_vi', name: 'Gia vị', cat: 'Sữa, quả, gia vị', w: 500, c: 22, v: 0.0, L_usda: 30, L_base: 30, type: 'long', nut: [50, 2.0, 0.0, 10.0, 0.0], priceSource: 'WinMart', surveyDate: '2026-10-15' }
];

const ING_MAP = Object.fromEntries(INGREDIENTS.map(i => [i.id, i]));

const ALLERGY_QUICK_GROUPS = [
  { id: 'seafood', label: 'Hải sản', ids: ['tom_the', 'ca_basa'] },
  { id: 'pork', label: 'Thịt lợn', ids: ['thit_nac', 'ba_chi', 'thit_xay'] },
  { id: 'dairy_egg', label: 'Sữa & Trứng', ids: ['sua_tuoi', 'trung'] },
  { id: 'soy_nut', label: 'Đậu & Lạc', ids: ['dau_phu', 'lac_kho'] }
];
