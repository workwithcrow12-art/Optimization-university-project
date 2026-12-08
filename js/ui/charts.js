// =========================================================================
// js/ui/charts.js — Mô-đun đối chiếu phụ trợ (MAT2407 — Nhóm 11)
// Giao diện chính tinh gọn chỉ còn 2 tab (Thiết lập & Thực đơn 7 ngày);
// mô-đun này giữ tương thích cấu trúc thư mục và lưu cache benchmarks.json.
// =========================================================================
function renderCharts(sol, benchmarksData) {
  // Không vẽ biểu đồ khi giao diện đang ở chế độ tinh gọn 2 tab.
  if (!sol || !benchmarksData) return null;
  return {
    solver: benchmarksData.metadata ? benchmarksData.metadata.solver : 'SciPy HiGHS',
    scenarioCount: Array.isArray(benchmarksData.scenarios) ? benchmarksData.scenarios.length : 0
  };
}
