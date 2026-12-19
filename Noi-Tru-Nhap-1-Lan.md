# Nội Trú – Nhập Một Lần (userscript VNPT HIS)

Nhập dữ liệu bệnh nhân **1 lần** (hoặc đọc sẵn từ trang chủ HIS), script tự mở các tab làm việc ẩn của phần **Nội trú** rồi điền vào cả 3 nơi. Cuối ngày xuất **báo cáo giao ban PowerPoint**.

Cài: Tampermonkey → mở `Noi-Tru-Nhap-1-Lan.user.js` (raw) → Install. Trên `manager.jsp` sẽ có nút nổi **📝 Nhập 1 lần** (kéo để dời chỗ).

## Cài đặt lần đầu (làm 1 lần, sau đó xuất cấu hình cho máy khác)

Do mỗi bệnh viện có ID ô / tab khác nhau, script không đoán sẵn mà **cho bạn bấm chọn trực tiếp trên HIS**:

1. **⚙ Cài đặt → Nguồn (trang chủ)**: mở màn hình trang chủ HIS có thông tin BN, bấm 🎯 ở từng dòng (Mã BN, Họ tên, Lý do vào viện, Chẩn đoán, HA…) rồi bấm vào ô/chữ tương ứng trên HIS.
2. **⚙ Cài đặt → Đích 1 / 2 / 3** (mỗi đích = 1 nơi cần nhập trong Nội trú):
   - ① **⏺ Ghi bước bấm** → bấm lần lượt các tab / nút trên HIS để mở tới chỗ nhập (tab ẩn, popup…) → **⏹ Dừng ghi**.
   - ② **＋ Thêm 1 ô** (hoặc **＋ Thêm tất cả trường**), chọn trường, bấm 🎯 rồi bấm vào ô trên HIS.
     - Cách điền: *Gán* (mặc định), *Gõ* (ô có gợi ý), *Gõ+Enter* (VD ô mã ICD).
     - *✎ Mẫu tuỳ ý*: `{huyetAp|0}` = số trước dấu `/` (tâm thu), `{huyetAp|1}` = số sau; `{chanDoan} ({maICD})`; `{homNay}`, `{gio}`.
   - ③ (Nên có) **Kiểm tra đúng bệnh nhân**: gán ô hiện Mã BN / Họ tên trong Nội trú. Nếu không khớp, script **dừng, không điền**.
   - ④ (Tuỳ chọn) Bước sau khi điền, VD bấm Lưu. Chỉ chạy khi tick "Chạy bước sau". Mặc định **không tự lưu**.
   - Dùng **▶ Chạy thử** / **▶ Điền thử** để kiểm tra từng phần.
3. **Trường dữ liệu**: thêm / sửa / xoá trường cho đúng mẫu của khoa.
4. **Sao lưu → ⬇ Xuất cấu hình** để gửi cho máy khác (**⬆ Nhập cấu hình**).

## Dùng hằng ngày

1. **✏ Nhập liệu**: bấm **📥 Đọc từ trang HIS** (hoặc **＋ BN mới** rồi nhập tay), bổ sung các trường còn thiếu. Dữ liệu tự lưu khi gõ.
2. Mở bệnh nhân đó trong Nội trú → **▶ Đẩy vào HIS** → **▶▶ Đẩy các đích đã chọn**. Xem nhật ký, kiểm tra trên HIS rồi bấm Lưu.
3. **📊 Giao ban**: nhập số liệu 24 giờ (hiện có tự tính), chọn bệnh nhân và các trường đưa lên slide, ghi kiến nghị → **📊 Xuất PowerPoint**.
   File gồm: bìa, tình hình 24 giờ, danh sách BN (mới vào và nặng xếp trước), mỗi BN 1 slide (khung sinh hiệu + nội dung), tồn tại – kiến nghị.

Dữ liệu chỉ nằm trong trình duyệt (Tampermonkey storage), không gửi đi đâu. Có nút sao lưu / nhập dữ liệu BN dạng JSON ở thẻ Giao ban.
