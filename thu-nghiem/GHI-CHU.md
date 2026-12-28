# Lưu công việc 28/12/2026

Nhánh này chỉ để cất bộ thử và ghi chú, không đưa vào `main`.

## Đã xong, đang ở `main`
- KKB 0.1.32; May1 đến May4 0.1.32 (chỉ khác KKB ở tên máy và link cập nhật)
- Thận Nhân Tạo 0.1.26 (thêm PTTT979 Tiêm tĩnh mạch)
- Tất cả mới thử trên HIS giả, chưa thử trên HIS thật

## Đang chờ trả lời
- Thêm vào KKB phần nhắc ký tờ điều trị lúc 16h15 hằng ngày? (chưa viết dòng nào)
  - Ô nhắc kèm tiếng báo, bấm vào thì mở danh sách "Ký số hàng loạt"; script không tự ký
  - Nút nhắc lại sau 10 phút, chỉnh được giờ nhắc
  - Cho nhớ thêm các tờ ký bằng nút đỏ "Ký tờ điều trị" (hiện chỉ nhớ tờ ký ở mục hàng loạt: `ghiKyLS`)
  - Cần biết lưới Khám bệnh trên HIS có cột báo tờ đã ký không

## Nên sửa trong KKB
- Chỉ Định KSK: cờ `autoResume` (tự chạy tiếp sau khi tải lại trang) không có hạn giờ. Mới thấy khi đọc code, chưa chạy thử
- Sửa KKB xong thì hỏi có cập nhật May1 đến May4 không

## Bộ thử (Node + Playwright, đường dẫn trong tệp trỏ tới thư mục tạm cũ, cần sửa lại khi dùng)
- `kham.js`: 18 tình huống Kiểu 15, mẫu bệnh, Nhập viện, Chuyển tuyến, Vào khám
- `kkb2.js`, `may2.js`: khoá tháng, nâng cấp giữ dữ liệu
- `gs2.js`, `gsmay.js`: mã đọc, mã ghi
- `a1c.js`, `hinh.js`: khung vàng, hình thức bảng
- `ky1615.js`, `gio1630.js`: tua giờ qua 16h15, giờ kết thúc khám trước 16:30
- `run2.js`, `t2.js`: Thận Nhân Tạo, 45 tình huống
