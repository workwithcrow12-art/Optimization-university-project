# Tổng hợp Kết quả Thực nghiệm — MAT2407 (Nhóm 11)

Tài liệu này tóm tắt số liệu kiểm chứng từ bộ giải **SciPy HiGHS** (báo cáo `BaoCao_MAT2407_Nhom11_HoanChinh.tex`, giới hạn 15 giây/kịch bản trên bản cơ sở, Nam SV 20–29 tuổi, $N_{\text{xơ}}^{\min} = 12\text{ g/ngày}$).

## 1. Bảng khoảng chứa tối ưu `[LB, Incumbent]` (Bảng 4 báo cáo)

| Kịch bản / Hồ sơ | Khoảng `[LB, Incumbent]` (kVND) | MIP Gap | Mua gói | Tiền mặt `Z_cash` | Đi chợ | Hết hạn (g) | Ghi chú |
|---|---:|---:|---:|---:|---:|---:|---|
| KB1: Cơ sở (Mua gom, 20L) | `[637,99 ; 1.041,25]` | 38,7% | 785,0 | 835,0 | 5 | 4.125 | Đã chứng minh $Z^*_{\text{KB1}} \le 937,00$ |
| KB2: Đi chợ hằng ngày | `[731,13 ; 1.053,25]` | 30,6% | 827,0 | 897,0 | 7 | 3.125 | Chưa hội tụ hoàn toàn ở 15s |
| KB3: Giá +20% (định giá lại) | `[803,33 ; 1.198,25]` | 33,0% | 942,0 | 992,0 | 5 | 4.125 | Cùng giỏ hàng KB1 nhân 1,2 |
| KB4: Tủ lạnh nhỏ 10L | `[628,10 ; 1.041,25]` | 39,7% | 785,0 | 835,0 | 5 | 4.125 | Chưa chạm trần 10L ở công thức cuối ngày |
| Mẫu 3 chuyến `1001001` | `[951,13 ; 970,50]` | 2,0% | 778,0 | 808,0 | 3 | 3.250 | Tối ưu riêng mẫu trong sai số 2% |
| Ở ghép 2 người (Tủ 30L) | `[981,11 ; 1.115,00]` | 12,0% | 994,0 | 1.034,0 | 4 | 1.620 | Bình quân `517 kVND` & `810 g/người` |
| Dị ứng tôm, ≤20p, bận T3/5/7 | `[848,67 ; 937,00]` | 9,4% | 733,0 | 773,0 | 4 | 3.280 | Không gian hẹp, hội tụ sâu hơn |

## 2. Phát hiện cấu trúc về Chất xơ & Đối ngẫu LP
- Trên danh mục 24 món cơ sở (không bật nhóm phụ $G_{\text{phu}}$) khi giữ giãn cách lặp món $\Delta_d \ge 1$, chuẩn chất xơ $18\text{ g/ngày}$ **vô nghiệm (`Status 2` — hiển thị "Không dành cho người")**. Ngưỡng khả thi cực đại là **15,23 g/ngày (Nam)** và **13,30 g/ngày (Nữ)**.
- Trên bản nới lỏng LP ($Z^*_{\text{LP}}(\text{KB1}) = 380,08\text{ kVND}$, Integrality Gap $\le 59,4\%$), hai ràng buộc hoạt động là cận dưới chất xơ (`1,6184 kVND/g/tuần` ở KB1) và cận trên chất béo (`0,3021 kVND/g/tuần` ở KB1).
