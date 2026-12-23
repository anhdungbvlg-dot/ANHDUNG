// ==UserScript==
// @name         KHOA KHÁM BỆNH LẠNG GIANG
// @namespace    https://bvbacgiang.vncare.vn/his-anhdung
// @version      0.1.21
// @updateURL    https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/kbblg.user.js
// @downloadURL  https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/kbblg.user.js
// @description  KHOA KHÁM BỆNH LẠNG GIANG – VNPT HIS, trang Khám bệnh ngoại trú: 1 bảng gộp danh sách BN (lưới Khám bệnh), dòng việc chạy tự động (bộ máy Phòng Khám 105), khung Khám bệnh + tick CLS, Tóm tắt Quản Lý Bệnh Án, CLS hôm nay, Kiểm tra lỗi, Báo Cáo Trực Ngoài Giờ.
// @author       ANHDUNG
// @match        https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @connect      onehealth2.vncare.vn
// @connect      bvbacgiang.vncare.vn
// @require      https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js
// @require      https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js
// @require      https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js
// @require      https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js
// ==/UserScript==
// Tự cập nhật từ GitHub: @updateURL / @downloadURL trỏ tới kbblg.user.js (Tampermonkey tải bản mới khi @version lớn hơn).
// Gộp từ 5 script (giữ nguyên để dùng song song): Phòng Khám 105 1.3, Quản Lý Bệnh Án 2.9.1, Kiểm Tra Lỗi 6.0.14,
// BVĐK Lạng Giang 1.5.8 (khung bảng + Báo Cáo Trực), HIS - Tra cứu CLS 0.1.4.
// Dữ liệu (dòng việc, lịch trực, báo cáo ca, dữ liệu QLBA, cài đặt) lưu riêng của script này, không đụng dữ liệu script cũ.
//
// 0.1.21 (2026-12-23):
//  • Nút đỏ Kết thúc khám: đang chọn dòng "Khám → Quá trình bệnh lý" (kiểu 15) ở cột xanh → điền khám, ICD, lý do, quá trình bệnh lý
//    rồi nối Kết thúc khám (Xử trí → PP "Khác", xử trí "9-Khác", lãnh đạo khoa / viện → Lưu, chờ HIS báo lưu). Chọn dòng khác / chỉ chọn BN → như cũ.
//    Popup Khám / Phiếu KB đang mở → không điền lại (chạy tiếp từ Xử trí / Phiếu KB như Kết thúc khám).
//
// 0.1.20 (2026-12-23):
//  • Nhiệm vụ mới ở cột xanh "Khám → Quá trình bệnh lý" (kiểu 15, nội dung khung giữa để trống): mở popup Khám → điền khám, ICD,
//    thẻ Hỏi bệnh (lý do, quá trình bệnh lý, tiền sử) → DỪNG, không Lưu / CLS / ký, popup để mở. Tự thêm 1 lần vào cuối cột xanh.
//  • 4 nút nhập viện + chuyển tuyến: popup Khám đang mở đúng BN → không điền lại từ khung giữa, giữ phần sửa tay, bấm Xử trí luôn.
//  • Nút "🚑 Viện Khác" ở hàng chuyển tuyến: như các nút chuyển tuyến nhưng không nhập mã bệnh viện – dừng ở ô mã bệnh viện để tự chọn rồi tự Ký số.
//
// 0.1.19 (2026-12-23):
//  • Chế độ xem khung giữa: bấm tên BN (cột đỏ, lưới HIS, mở bảng khi đã có BN, sau Kết thúc khám) → luôn chế độ xem;
//    bấm nhiệm vụ ở cột xanh / 3 nút đỏ → chế độ nhập; bấm thẻ "Khám bệnh" không đè chế độ xem nữa.
//  • Chọn BN khác → bỏ chọn nhiệm vụ ở cột xanh, xoá trống khung giữa (bấm lại đúng BN đang chọn thì giữ).
//  • Kết quả CLS (khung nâu, ✅ cột đỏ, Báo Cáo Trực): trạng thái có "chưa / đang / chờ / huỷ" = chưa có kết quả; phiếu chưa có dòng
//    chi tiết chỉ tính có khi HIS ghi đã trả / hoàn thành; ô kết quả phải có giá trị thật. Đủ kết quả thật thì báo lại (kể cả BN đã báo nhầm).
//  • Cột đỏ luôn đủ BN Chờ khám + Đang khám: nhớ cách HIS lấy danh sách thẻ "Tất cả" (trong ngày); HIS đang ở thẻ khác / bận thì
//    vẫn đọc danh sách Tất cả theo cách đó (chỉ đọc, không chuyển thẻ). Chip màu ở chú thích chỉ đếm, không ẩn nhóm.
//
// 0.1.18 (2026-12-22):
//  • Khung giữa 2 chế độ: chưa chọn nhiệm vụ ở cột xanh → CHẾ ĐỘ XEM: ẩn phần khám bệnh, tick CLS và chân bảng; khung vàng
//    (QLBA tóm tắt) ở trên, khung nâu (CLS hôm nay) ở dưới, chiếm cả khung giữa. Chọn nhiệm vụ → về bố cục nhập như cũ.
//    Nút 👁 Xem / ✎ Nhập trên thanh thẻ để tự đổi. Ở chế độ xem, 9 nút nhập viện / chuyển tuyến báo chọn nhiệm vụ trước.
//
// 0.1.17 (2026-12-22):
//  • Thanh cạnh thẻ "Khám bệnh": 3 nút đỏ 3D 💊 Cấp thuốc sau CLS (kiểu 6) · ✍ Ký tờ điều trị (kiểu 7) · ✔ Kết thúc khám (kiểu 5):
//    bấm = chạy ngay nhiệm vụ đầu tiên có kiểu đó ở cột xanh, kiểm tra như ▶ Bắt Đầu; Kết thúc khám luôn hỏi tên BN.
//    2 nút vàng 3D 💊 Thuốc (#toolbarIdbtndrug → #toolbarIddrug_khothuoc > a) · 🧪 Dịch vụ (#toolbarIdbtnService):
//    BN lưới = cột đỏ, không popup / không đang chạy; không tự OK; bảng thu thành ô nổi 3D, bấm ô nổi về bảng.
//  • Bỏ nút "🔄 Đọc lại BN trên lưới"; khung Ký số CA (tài khoản, mật khẩu) lên góc đó, bỏ khỏi cột xanh.
//  • Khung đen thu nhỏ được (▸ / ◂, nhớ lựa chọn): dải tên BN + số lỗi; chỗ trống có 4 nút Nhập viện (HSCC, Nội, Nhi,
//    Truyền nhiễm) và 5 nút Chuyển tuyến (BV Đa Khoa, Ung Bướu, Nội Tiết, Sản Nhi, Phổi). Không hỏi xác nhận, vẫn kiểm tra
//    BN lưới = cột đỏ và Mã BN trong popup; điền khung giữa → Xử trí → Phiếu KB; DỪNG trước "Ký số & lưu".
//  • Khung nâu: 🖨 XN (#tabXetNghiemTab) · 🖨 CĐHA (#tabCDHATab) – chỉ mở thẻ HIS để bạn tự in, bảng thu thành ô nổi.
//  • Báo Cáo Trực: dưới mỗi BN nhập viện có CLS lượt vào viện (API chỉ đọc NT.024.DSPHIEUCLS / NT.024.2): XN bất thường,
//    công thức máu chỉ RBC / HGB / WBC khi bất thường, kết luận CĐHA; ✖ bỏ từng kết quả khỏi PowerPoint; 🔄 CLS tải lại.
//    Slide từng BN có ô CLS (bảng tổng hợp 7 cột giữ nguyên). CLS chỉ lưu trên máy này, không gửi Google Sheet.
//
// 0.1.16 (2026-12-22):
//  • Mở bảng (nút 🏥, ô nổi sau khi chạy, thông báo xanh CLS, thông báo đỏ Kiểm tra lỗi) → luôn về "Danh sách bệnh nhân" → thẻ "Tất cả"
//    và TẢI LẠI THẬT lưới HIS: thẻ "Tất cả" đang mở sẵn (HIS không tự tải lại) → lệnh tải lại lưới; lưới chỉ giữ dữ liệu cũ
//    → sang thẻ "Chờ khám" rồi về "Tất cả". Cột đỏ lấy dữ liệu mới, ghi "tải lúc hh:mm". Chỉ cột đỏ, các khung khác giữ nguyên.
//  • Popup Khám / Phiếu KB đang mở hoặc nhiệm vụ đang chạy → không chuyển thẻ HIS, cột đỏ báo vàng "danh sách chưa mới".
//
// 0.1.15 (2026-12-22):
//  • SỬA LỖI TREO / THOÁT HIS khi Lưu & Ký (Kiểu 4): hàm lấy giờ HIS gửi yêu cầu tới trang gốc /vnpthis/ khi chưa ghi nhớ
//    độ lệch giờ → làm mất phiên đăng nhập. Đã bỏ hẳn yêu cầu này; giờ HIS = độ lệch ghi nhớ (học từ giờ HIS trong ô lịch)
//    hoặc giờ trong ô; không có thì giờ máy tính.
//  • Kiểu 4: B10-DT tự nhấp đúp đơn mẫu 02 trở lại.
//
// 0.1.14 (2026-12-22):
//  • THỬ NGHIỆM Kiểu 4: B10-DT tạm dừng để bạn tự nhấp đúp đơn mẫu 02 (nghi tự nhấp đúp làm HIS khoá nút Lưu & Ký).
//  • Chẩn đoán khi Lưu & Ký (chỉ nghe, 90 giây): log ghi 🐞 lỗi JS của HIS, 📡 lệnh gửi máy chủ + trả lời;
//    HIS im lặng 15 giây → ghi nút có bị khoá không và các hộp / lớp che đang hiện.
//
// 0.1.13 (2026-12-22):
//  • Kiểu 4, 14: bỏ hết chỉnh giờ dùng thuốc cũ (#spTG_DUNG / #txtTG_DUNG) và bước chờ 5 giây B12.5 của 0.1.12.
//    Chỉnh ô THỜI GIAN mới: bấm #spTHOI_GIAN → bấm mục "Thời gian" của lịch → giờ (muộn hơn giữa ô và giờ HIS) + 3 phút → Xong,
//    kiểm tra #txtTHOI_GIAN. Là việc cuối cùng trước Lưu & Ký:
//      Kiểu 4: chọn đơn mẫu → chờ lưới thuốc → chỉnh Thời gian → kiểm tra lại → Lưu & Ký.
//      Kiểu 14: kê thuốc (tạm dừng) → F9 / Ctrl → chỉnh Thời gian → kiểm tra lại → Lưu & Ký.
//
// 0.1.12 (2026-12-22):
//  • Kiểu 4, 14: bước mới B12.5 – sau khi chỉnh giờ dùng thuốc, đóng hẳn bảng chọn giờ và chờ 5 giây,
//    rồi B12.9 kiểm tra lại giờ, rồi mới bấm Lưu & Ký CA.
//
// 0.1.11 (2026-12-22):
//  • Kiểu 4: sau khi chọn đơn thuốc mẫu, chờ lưới thuốc có dòng và đứng yên 1,5 giây (ít nhất 3 giây) rồi mới chỉnh giờ / Lưu & Ký.
//  • Lưu & Ký: HIS im lặng 15 giây (không thông báo, không popup CA, popup thuốc vẫn mở) → TẠM DỪNG, không gõ tiếp B15.
//
// 0.1.10 (2026-12-22):
//  • Kiểu 4, 14 – B11 giờ dùng thuốc = giờ MUỘN HƠN giữa giờ HIS có sẵn trong ô và giờ HIS tính được, + 3 phút
//    (0.1.7 chỉ dùng giờ tính được – chậm hơn ô ~10 giây nên chỉ hơn ô 2 phút 50 giây).
//  • HIS báo thuốc không đủ trong kho ("không đủ để cấp", "không còn đủ"…) → KHÔNG tự bấm OK, tạm dừng (ô nổi cam).
//    Bạn bấm OK, sửa đơn, bấm F9 / Ctrl → nếu báo lúc Lưu & Ký: chỉnh lại giờ dùng thuốc (B11) rồi bấm lại Lưu & Ký.
//
// 0.1.9 (2026-12-22):
//  • Rê chuột lên 1 nhiệm vụ (cột xanh) → khung liệt kê CLS đã tick, chia nhóm; chưa tick → ⚠; kiểu không có CLS → ghi rõ.
//  • Cột đỏ: hiện lại BN Đã kết thúc khám, ở dưới cùng sau đường kẻ "✔ Đã kết thúc khám (n)" – thu gọn mặc định, bấm để mở / gọn (nhớ lựa chọn).
//  • BN Đang khám: tra kết quả CLS hôm nay (API chỉ đọc của khung nâu) khi tải danh sách và mỗi 2 phút →
//    ✅ trên tên khi đủ kết quả, ⏳ x/y khi còn chờ (rê chuột xem từng CLS). Vừa đủ → thông báo xanh góc phải dưới (tự tắt 10 giây,
//    bấm = mở bảng + chọn BN) + tiếng "ting" (🔔 / 🔕 ở đầu cột đỏ). Mỗi BN chỉ báo 1 lần trong ngày.
//
// 0.1.8 (2026-12-22):
//  • Đổi tên: "Dòng việc" → "Nhiệm Vụ"; nút "▶ Chạy dòng" → "▶ Bắt Đầu" (tạm dừng vẫn là "▶ Chạy tiếp").
//  • Cột đỏ: số lượng = đủ BN trên lưới "Tất cả"; danh sách chỉ hiện Chờ khám + Đang khám (BN chưa rõ trạng thái ở cuối),
//    ẩn Đã kết thúc (chỉ đếm). Chờ khám trước, trong nhóm xếp theo giờ tiếp đón.
//  • Mọi thao tác (mở bảng, 🔄, chọn BN, B0): dù HIS đang ở thẻ nào → "Danh sách bệnh nhân" (#tabHanhChinhTab) → "Tất cả" (#tabDSTatCa)
//    rồi mới thao tác; B0 sau đó sang thẻ Đang khám như 0.1.6.
//  • BN có trạng thái Kết thúc khám (sau khi chạy xong, popup khám đã đóng; hoặc khi tải lại danh sách) → bỏ chọn BN và nhiệm vụ,
//    xoá trống khung giữa, nút Bắt Đầu mờ tới khi chọn nhiệm vụ mới. BN vẫn Đang khám → giữ nguyên, chọn lại BN trên lưới HIS.
//
// 0.1.7 (2026-12-22):
//  • Kiểu 4, Kiểu 14 – B11 giờ dùng thuốc: = giờ HIS HIỆN TẠI + 3 phút (trước: giờ có sẵn trong ô + 3 phút; giờ trong ô là lúc mở đơn
//    nên kết quả gần như không hơn giờ thật). Kiểm tra đúng ô có ID chứa TG_DUNG (không đoán theo vị trí);
//    chưa nhận → ghi thẳng. Thêm B12.9: ngay trước Lưu & Ký kiểm tra lại, HIS đổi lại thì ghi lại, vẫn sai thì tạm dừng.
//
// 0.1.6 (2026-12-22):
//  • Cột đỏ vẫn lấy danh sách ở thẻ "Tất cả"; khi CHẠY dòng, B0 xuất phát từ thẻ "Đang khám" (#tabDSKham):
//    có BN → chọn → chạy; chưa có → thẻ Chờ khám (#tabChoKham) → nhấp đúp → về Đang khám → chọn → chạy; không có ở cả 2 → dừng.
//    Sau B0 không tải lại cột đỏ (HIS giữ ở thẻ Đang khám).
//
// 0.1.5 (2026-12-22):
//  • Chân khung xanh: hộp 🔐 Ký số CA – ô Tài khoản CA (nhớ trên máy) + Mật khẩu CA (chỉ giữ tới khi đóng trình duyệt), 👁 hiện / ẩn, ✖ xoá.
//    Hộp ký CA hiện mà ô Tài khoản / Mật khẩu còn trống → tự điền (B13 Lưu & Ký, Ký tờ điều trị); tự xác nhận như cũ.
//    Bỏ ô Tài khoản CA trong ⚙ (chuyển ra khung xanh).
//  • Esc = thu gọn cả panel (bảng chính, Báo cáo trực, ⚙, bảng QLBA đầy đủ) ở bất kỳ chỗ nào, kể cả khi chưa bấm vào ô nhập.
//
// 0.1.4 (2026-12-22):
//  • Kiểu 4 (COPD), Kiểu 14: B11 giờ dùng thuốc +3 phút chưa ăn – nay gõ giờ xong BẤM "Xong" của bảng chọn giờ,
//    rồi kiểm tra ô giờ dùng thuốc (ô cạnh #spTG_DUNG); chưa nhận → ghi thẳng giờ mới (giữ phần ngày); vẫn không được → tạm dừng.
//
// 0.1.3 (2026-12-22):
//  • CLS: thêm PTTT1428 Test giãn phế quản (broncho modilator test) – nhóm "Thủ thuật – TDCN" trong 🧪 Chỉ định CLS.
//    B9 tự mở thẻ PTTT của popup Chỉ định dịch vụ (ID quen dùng hoặc thẻ có chữ PTTT / Phẫu thuật / Thủ thuật / Chuyên khoa).
//
// 0.1.2 (2026-12-22):
//  • Khung đỏ + B0: bỏ kiểm tra Chờ khám / Đang khám. Luôn bấm thẻ "Tất cả" (#tabDSTatCa) để tải lưới BN rồi chọn đúng BN
//    (không nhấp đúp, không dừng theo trạng thái). Không bấm thẻ khi popup Khám / Phiếu KB đang mở hoặc đang chạy dòng.
//  • Khung đỏ tô màu theo trạng thái: ⏳ Chờ khám (cam) · 🩺 Đang khám (xanh lá) · ✔ Đã kết thúc (xám);
//    chú thích có số lượng, bấm để lọc từng loại.
//  • Kiểu 4 (COPD): tắt bộ tự bấm OK trước B17 Lưu (trước đây vẫn tự bấm OK thông báo Phiếu KB → phiếu đóng sớm, thoát HIS);
//    B17.1: hộp hỏi → bấm OK; "thành công" → dừng, bạn tự bấm OK; thông báo lỗi → tạm dừng để sửa. Không chờ đóng popup.
//  • Khung vàng: bấm tên BN (cột đỏ / lưới HIS) → tìm ngay, hiện "⏳ Đang tìm…"; vẽ tóm tắt chắc chắn; BN chưa có dữ liệu QLBA
//    thì ghi rõ cách lấy dữ liệu.
//  • ⚙ cài đặt bộ máy (khung xanh): ô 🔐 Tài khoản CA – tự điền ô Tài khoản của hộp ký CA khi còn trống (không lưu mật khẩu).
//
// 0.1.1 (2026-12-21):
//  • Đổi tên script thành KHOA KHÁM BỆNH LẠNG GIANG (cài như script mới – xoá bản KHOA KHÁM BỆNH LẠNG GIANG cũ).
//  • Khung đen: Kiểm Tra Lỗi 6.0.14 (chồng ca, báo ngay giờ kết thúc / BN liền nhau, 📊 thống kê theo BS, lọc theo loại,
//    🛠 Công cụ dò, sửa lỗi Hàng loạt / phiếu huỷ…). Chọn BN ở cột đỏ → 🔔 ghi nhớ phiếu & giờ ngay.
//    Bấm thông báo đỏ → mở bảng, khung đen về tab Ca của đúng BN.
//  • Ngưỡng kiểm tra (tính từ giờ bắt đầu khám): CLS / DV 1 phút 15 giây, kê đơn 3 phút, kết thúc 5 phút;
//    nhập bằng Phút + Giây trong ⚙ khung đen; tự ghi đè 1 lần ngưỡng cũ đã lưu. Hiển thị đơn vị phút, giây.
//  • Bỏ quy tắc Huyết áp theo tuổi (nhãn + hộp hỏi > 18 tuổi); vẫn kiểm tra HA nếu có nhập.
//  • Sinh hiệu theo mẫu P105: ô trống = mặc định của kiểu chạy (hiện mờ), nhập tay = tô vàng, dùng cho lần chạy này;
//    chạy xong / đổi BN tự xoá; 💾 Lưu vào dòng không lưu sinh hiệu.
//  • Nhập ICD hiện tên bệnh (bảng 13 mã như P105); bệnh kèm theo thành thẻ có ✖.
//  • CLS tick chia nhóm: Xét nghiệm · Xét nghiệm theo hợp đồng · Xét Nghiệm Lái Xe · Nhóm Chất Gây Nghiện · CĐHA và TDCN,
//    ô "Chọn cả nhóm", nút + 396K. Kiểu 8 (KSK) bỏ phiếu mẫu M4 → tick CLS, không khoá chéo.
//  • Khung nâu: ⭐ Sinh hóa máu (Glucose → Calci) + FT3 → FT4 → TSH luôn trên đầu, sau đó bất thường / chưa có KQ / bình thường;
//    danh sách sửa được ở ⚙ khung nâu.
//  • Khung 📋 Các bước của kiểu chạy dưới ô chọn kiểu.
//  • B0 – Vào khám trước mọi kiểu cần BN (trừ kiểu 7): chờ khám → thẻ Chờ khám → nhấp đúp → thẻ Đang khám → chọn lại;
//    đang khám → thẻ Đang khám → chọn lại; trạng thái khác / không thấy → dừng. Khung đỏ có nhãn ⏳ / 🩺.
//  • Chạy dòng: bảng ẩn, ô nổi trên HIS (xanh lá mờ chạy, cam tạm dừng, đỏ lỗi, xanh đậm xong); bấm ô = huỷ lệnh & về bảng
//    (xong / lỗi = về bảng); khoá chéo giữ nguyên. Ctrl đổi màu ô ngay khi tạm dừng / chạy tiếp. Dòng lỗi giữ đỏ ở cột xanh.
//
// 0.1.0 (2026-12-21) – bản đầu:
//  • Khung đỏ: danh sách BN trên lưới Khám bệnh (gọi lại lời gọi của lưới, 1000 dòng/trang; không được thì đọc lưới đang hiện),
//    lấy cả BN trái ngày, ô tìm + 🔄; bấm BN → HIS chọn đúng dòng, các khung khác theo BN đó.
//  • Khung xanh: dòng việc. 14 dòng của P105 thành dòng mẫu; thêm / sửa / xoá / đổi tên / nhân bản / lên xuống (chuột phải).
//    Bấm dòng = chọn + điền khung giữa; chạy bằng nút ▶ Chạy dòng. Giữ khoá chéo 75 giây, Ctrl tạm dừng, F9 chạy tiếp, ⏹ huỷ, giờ theo HIS.
//  • Khung giữa: phần Khám bệnh của BVĐK + Chiều cao + 🧪 Chỉ định CLS dạng tick (danh sách CLS của P105). Bỏ phần nhập viện nội trú.
//  • Khung vàng: Tóm tắt Quản Lý Bệnh Án; ▦ Đầy đủ mở bảng QLBA đầy đủ.
//  • Khung nâu: CLS hôm nay (API chỉ đọc NT.024.DSPHIEUCLS, NT.024.2), bất thường lên đầu, chưa có KQ hiện ⏳.
//  • Khung đen: Kiểm Tra Lỗi (ca đang chọn, hàng loạt, cài đặt) – chỉ đọc.
//  • Báo Cáo Trực Ngoài Giờ như BVĐK 1.5.8 (nút trên đầu bảng); không đồng bộ Google Sheet.

(function () {
  'use strict';
  if (window.top !== window.self) return;
  if (!/func=\.\.\/ngoaitru\/NGT02K001_KB_MHC_vs2/i.test(location.search)) return;   // chỉ trang Khám bệnh ngoại trú
  if (document.getElementById('hisad-overlay')) return;   // đã chạy

  // Cầu nối giữa các khung (một Claude bảng, nhiều phần)
  const HAD = {
    version: '0.1.21',
    cur: null,            // BN đang chọn ở khung đỏ
    engine: null,         // bộ máy dòng việc (module B)
    ui: null,             // bảng (module A)
    _ev: {},
    on(e, fn) { (this._ev[e] = this._ev[e] || []).push(fn); },
    emit(e, d) { (this._ev[e] || []).forEach((fn) => { try { fn(d); } catch (err) { console.error('[KHOA KHÁM BỆNH LẠNG GIANG] sự kiện ' + e + ':', err); } }); },
    host(name) { return document.getElementById('hisad-host-' + name); },
  };

  // ######################################################################
  // ##  MODULE B – BỘ MÁY DÒNG VIỆC (P105)
  // ######################################################################
  try {
// ===== MODULE B – BỘ MÁY DÒNG VIỆC (chuyển từ Phòng Khám 105 bản 1.3, bộ máy 1.1.7) =====
// Mọi dòng việc dùng chung bộ máy này. Các khối DÒNG 1–14 của P105 nay là KIỂU CHẠY (TPL[n]);
// nội dung (chẩn đoán, ICD, sinh tồn, khám, hỏi bệnh, CLS tick) lấy từ khung giữa lúc bấm ▶ Chạy.
(function () {
  'use strict';

  /* =====================================================================
   *  TÊN SCRIPT – khi tạo script mới từ mẫu, ĐỔI 3 dòng này (và @name ở trên)
   *  SCRIPT_NS dùng đặt tên sự kiện/thuộc tính trong trang → mỗi script một tên riêng
   *  để 2 script chạy cùng trang không giành nhau phần tự in.
   * ===================================================================== */
  const SCRIPT_ID = 'HISAD';        // tên hiện trên panel, log Console, và lệnh debug: ANHDUNG.run()
  const SCRIPT_VERSION = '1.1.7';    // nhớ đổi cùng @version
  // 1.1.7: dòng 4 COPD – B16 thời gian kết thúc random từ giờ HIS +6 phút đến +1 giờ 30 phút, vẫn trước 11:30 / 16:30.
  // 1.1.4: câu khám phổi "phổi rì rào phế nang rõ, không rales"; dòng 1 chặn tab → B13 → chờ 3 giây → B15, B16;
  //        dòng 5 Kết Thúc Khám không bấm OK, bỏ B18, B19; dòng 7 thêm B5 đóng khung CA ("closeCa"); dòng 9 E88.9 nhập chắc chắn.
  // 1.0.6: khoá chéo 75 giây tính từ lần ĐẦU bấm dòng đó (giống Khoa Khám Bệnh P104 2.0.0): bấm lại chính dòng đó
  //        (chạy tiếp sau tạm dừng, hoặc ⏹ rồi bấm lại) vẫn chạy và KHÔNG tính lại giờ; hết 75 giây thì lần bấm sau là lần đầu mới.
  // 1.0.5: tab bật ra khi ký CA là onehealth2.vncare.vn/api/dreport-his/… (KHÔNG phải blob:); phiếu chỉ định B16 mới là tab blob:.
  //        → chặn tab onehealth2 /api/dreport-his/ (không chặn blob: nữa); dòng 2, 3, 9 bật chặn TRƯỚC B13 (tab mở ngay lúc ký),
  //          tắt trước B15. Dòng 7: B0 bấm #toolbarIdbtnKySO, chờ 1 giây, rồi B1 bấm lại #toolbarIdbtnKySO.
  // 1.0.4: GIỜ THEO HIS – đồng hồ máy tính có thể lệch HIS vài phút, nên không dùng giờ máy tính để tính giờ nữa:
  //        • B11 giờ CLS: lấy giờ đang hiện trong bảng chọn giờ (HIS đưa giờ hiện tại của HIS vào) + 1 phút 15 giây;
  //          đồng thời ghi nhớ độ lệch HIS – máy tính (GM 'his_offset_v1').
  //        • B16 random thời gian kết thúc (dòng 4, 14): giờ HIS = giờ máy + độ lệch đã ghi nhớ trong 6 giờ qua;
  //          chưa có thì đọc giờ máy chủ HIS (tiêu đề Date của 1 yêu cầu HEAD tới chính trang HIS); không được mới dùng giờ máy.
  //        • B11 giờ dùng thuốc (dòng 4, 14): như cũ – giờ trong ô của HIS + 3 phút.
  //        • Bấm Xong mà ô kết quả (#txtTGCHIDINH / #txtTHOIGIANRAVIEN) chưa nhận giờ mới → ghi thẳng giờ mới vào ô (giữ phần ngày),
  //          kiểm tra lại; vẫn không được mới tạm dừng.
  // 1.0.3: phiếu chỉ định (B16) cũng mở tab blob: → bị chặn ở 1.0.2. Nay TẮT chặn ngay trước B15:
  //        dòng 2, 3: vòng 2 Lưu & Đóng → tắt chặn → B15, B16. Dòng 9: B13 → bật chặn → chờ 3 giây → tắt chặn → B15, B16.
  // 1.0.2: bấm nhanh Ctrl = tạm dừng / chạy tiếp (giữ Ctrl, Ctrl+V… không tính); bước tạm dừng: Ctrl = chạy tiếp như F9
  //        khoá chéo 75 giây giữa dòng 1, 2, 3, 9, 10, 11, 12, 13 (tính từ lúc bấm ▶, lưu GM nên tải lại trang vẫn giữ)
  //        B11 giờ CLS: mở #spTGCHIDINH, gõ ở TIME_INPUT_THUOC = giờ hiện tại + 1 phút 15 giây, kiểm tra #txtTGCHIDINH
  //        chặn tab PDF sau ký CA (blob:https://bvbacgiang.vncare.vn/…) ở dòng 2, 3, 9: bật sau B13, tắt trước B15 (1.0.3) – 1.0.5 đã đổi, xem trên;
  //        tab phiếu chỉ định onehealth2 (B15–B16) không bị chặn. Ô tick "Chặn tab PDF sau ký CA" trong cài đặt.
  //        dòng 1, 10–13 kết thúc sau B13 (bỏ B15, B16); dòng 9 mẫu CLS M2; dòng 5 B19 chờ 2 giây; dòng 6 B19 như dòng 5
  //        thêm dòng 10 Viêm Phế quản (M5), 11 Hội chứng tiền đình (M6), 12 Đau Bụng (M7), 13 Siêu Âm Tuyến Giáp (M8),
  //        14 Cấp Thuốc Tuyến Giáp (như dòng 4, không đơn thuốc mẫu, tạm dừng sau B11 để kê thuốc)
  // 1.0.1: dòng 4 – B11 sửa giờ ở ô TIME_INPUT_THUOC; B16 random giờ kết thúc (+6 phút → trước 11:30 / 16:30), kiểm tra #txtTHOIGIANRAVIEN
  //        dòng 9 – Lý do vào viện / Quá trình bệnh lý / Chẩn đoán ban đầu "Mệt mỏi, khó chịu" / ICD E88.9
  const SCRIPT_NS = 'hisad';             // chỉ chữ thường và số, ví dụ 'ad', 'ksk2', 'tm'

  const ATTR = { print: 'data-' + SCRIPT_NS + '-print', hosts: 'data-' + SCRIPT_NS + '-hosts',
                 hooked: 'data-' + SCRIPT_NS + '-hooked', ok: 'data-' + SCRIPT_NS + '-ok',
                 blob: 'data-' + SCRIPT_NS + '-blobblock' };   // '1' = đang chặn tab onehealth2 ký CA (1.0.5; tên thuộc tính giữ như cũ)
  const EVT = { print: SCRIPT_NS + '-print', fallback: SCRIPT_NS + '-fallback' };

  /* =====================================================================
   *  CẤU HÌNH – SỬA PHẦN NÀY CHO ĐÚNG TRANG CỦA BẠN
   * ===================================================================== */
  // Popup Phiếu Khám Bệnh (dùng ở B15)
  const PHIEU_KB = { id: 'dlgPhieuKBifmView', srcMatch: 'NGT02K005_phieukhambenh', timeout: 30000 };

  const CONFIG = {
    timeout: 12000,          // ms chờ tối đa mỗi phần tử
    resumeKey: 'F9',         // phím chạy tiếp sau bước tạm dừng (pause). Ví dụ: 'F9', 'F8', 'Pause', 'ScrollLock'
    stepDelay: 100,          // ms nghỉ giữa các bước
    popupDelay: 200,         // ms nghỉ giữa các popup

    // Chữ trên nút Lưu & Đóng (so khớp không phân biệt hoa thường)
    saveCloseTexts: ['lưu & đóng', 'lưu và đóng', 'lưu&đóng'],

    // Tự bấm OK mọi hộp thoại alertify xuất hiện trong lúc script đang chạy
    autoConfirmAll: true,
    confirmSelector: '#alertify-ok',
    // KHÔNG tự bấm OK khi hộp thoại có các chữ này (cảnh báo trùng chỉ định...) → bạn tự chọn OK / Huỷ
    confirmBlock: ['đã được chỉ định', 'trùng'],

    // Tự in PDF: chặn việc mở tab PDF từ các host này → tải PDF về và mở hộp thoại in
    print: { enabled: false, hosts: ['onehealth2.vncare.vn'] },   // TẮT: bản này bạn tự in (B14 tạm dừng)

    // Dấu hiệu ký xong (một trong các cách, dùng cách nào có thì giữ):
    sign: {
      buttonSelector: '#btnKy',          // nút Ký trong popup (hoặc dùng buttonText)
      buttonText: 'ký số',               // chữ trên nút Ký (nếu không có selector)
      doneTexts: ['ký thành công', 'đã ký'],  // chữ xuất hiện khi ký xong
      signPopupSelector: '',             // selector popup/ cửa sổ ký, biến mất = ký xong (tuỳ chọn)
      timeout: 60000,                    // ký có thể lâu (nhập PIN…) nên cho dài
    },

    // Danh sách popup, mỗi popup có id riêng
    popups: [],   // nạp theo nút bấm trên panel (xem PROFILES bên dưới)
  };

  /* =====================================================================
   *  CÁC BƯỚC CỦA TỪNG LỰA CHỌN (bản 0.5.9) – SỬA Ở ĐÂY
   *  Mỗi lựa chọn là 1 khối riêng, sửa khối nào chỉ ảnh hưởng lựa chọn đó.
   *  Mỗi khối: name (tên nút), print (true = bật tự in PDF), popups: [ vòng 1, (vòng 2) ]
   *  Mỗi vòng: open/openConfirm (mở popup Khám), steps (điền thẻ đầu), afterSteps (các bước sau),
   *            finalClick (nút bấm cuối, ví dụ '#btnLuuDong'). Loại bước: xem hướng dẫn đầu file mẫu ANHDUNG.
   *  Mỗi dòng 1 bước: thêm dòng = thêm bước; đặt // đầu dòng = tắt bước; disabled: true = tắt (afterSteps).
   * ===================================================================== */
  const KHAM = { id: 'dlgKhamifmView', srcMatch: 'NGT02K002_KhamBenhHoiBenh',
                 open: { selector: '#toolbarIdbtnExam' }, openConfirm: { selector: '#alertify-ok' } };
  const TPL = [];   // KHOA KHÁM BỆNH LẠNG GIANG: 14 khối DÒNG của P105 = kiểu chạy mẫu

  // Các nội dung dùng chung
  const TG_CD = 'Bệnh lý tuyến giáp';
  const TG_QT1 = 'Bệnh nhân đang điều trị ngoại trú Bệnh lý tuyến giáp, nay tiếp tục khám và điều trị';   // dòng 1, dòng 3
  const TG_QT2 = 'Bệnh nhân đang điều trị ngoại trú bệnh tuyến giáp, nay tiếp tục khám và điều trị';      // dòng 2
  const COPD_CD = 'Bệnh phổi tắc nghẽn mạn tính';
  const COPD_QT = 'Bệnh nhân đang điều trị ngoại trú Bệnh phổi tắc nghẽn mạn tính, nay tiếp tục khám và điều trị';
  const TIME_INPUT = '#ui-datepicker-div > div.ui-timepicker-div > dl > dd.ui_tpicker_time > input';   // 1.0.2: KHÔNG còn dùng (giữ để tham khảo)
  // Ô giờ trong bảng chọn ngày giờ của đơn thuốc (#spTG_DUNG), giờ chỉ định CLS (#spTGCHIDINH) và Phiếu Khám Bệnh (B16) – script gõ giờ vào ô này
  const TIME_INPUT_THUOC = '#ui-datepicker-div > div:nth-of-type(2) > dl > dd:nth-of-type(1) > input';
  // Ô thời gian kết thúc trên Phiếu Khám Bệnh (dòng 4 – COPD, bước B16).
  // Nút mở bảng chọn giờ = span cạnh ô #txtTHOIGIANRAVIEN (dự phòng: mã theo vị trí). Giờ gõ ở ô TIME_INPUT_THUOC.
  // Không tìm thấy trong 5 giây → script tạm dừng để bạn chỉnh tay, bấm F9 chạy tiếp.
  const COPD_KT_OPEN = '#txtTHOIGIANRAVIEN ~ span, #khambenh > div:nth-child(45) > div:nth-child(1) > div.col-md-4.low-padding > div > span';

  // Sinh tồn + khám chung (dòng 1–4, 9)
  const SINH_TON = [
    {"type":"input","selector":"#txtKHAMBENH_MACH","value":"80","mark":true},
    {"type":"input","selector":"#txtKHAMBENH_NHIETDO","value":"37","mark":true},
    {"type":"input","selector":"#txtKHAMBENH_HUYETAP_HIGH","value":"110","mark":true,"panel":"hah"},
    {"type":"input","selector":"#txtKHAMBENH_HUYETAP_LOW","value":"70","mark":true,"panel":"hal"},
    {"type":"input","selector":"#txtKHAMBENH_NHIPTHO","value":"20","mark":true},
    {"type":"input","selector":"#txtKHAMBENH_SPO2","value":"98","mark":true},
    {"type":"input","selector":"#txtKHAMBENH_CANNANG","value":"50","mark":true,"panel":"cannang"},
    {"type":"input","selector":"#txtKHAMBENH_CHIEUCAO","value":"160","mark":true},
    {"type":"input","selector":"#txtKHAMBENH_TOANTHAN","value":"bệnh nhân tỉnh, da niêm mạc hồng, không phù không xuất huyết, hạch ngoại vi không to, tuyến giáp không sờ thấy","mark":true,"overwrite":true},
    {"type":"input","selector":"#txtKHAMBENH_BOPHAN","value":"tim nhịp đều rõ, phổi rì rào phế nang rõ, không rales, không khó thở","mark":true,"overwrite":true},
  ];
  const BENH_PHU = () => ({"type":"comboMulti","label":"B3","bp":true,"selector":"#txtMACHANDOANRAVIEN_KEMTHEO","listSelector":"#txtCHANDOANRAVIEN_KEMTHEO, #txtCHANDOANRAVIEN_KHAC","values":[]});   // bệnh phụ – chọn ở cài đặt (chuột phải); trống = bỏ qua
  const KY_CLS = {"type":"saveSign","label":"B13","selector":"#btnKyCa","maxConfirm":1,"doneAlert":["thành công"],"exclude":["NGT02K002_KhamBenhHoiBenh","NGT02K018_DonThuocMau"],"loginMatch":["ausca.vnpt.vn"],"timeout":300000,"confirmSelector":"#btnConfirm","confirmIn":{"id":"divCALOGINifmView","srcMatch":"CA_LOGIN_FORM"},"confirmNeeds":"input[type=password]"};
  const KY_THUOC = {"type":"saveSign","label":"B13","selector":"#btnSaveCA","maxConfirm":1,"exclude":["NGT02K002_KhamBenhHoiBenh","NGT02K018_DonThuocMau"],"loginMatch":["ausca.vnpt.vn"],"timeout":300000,"confirmSelector":"#btnConfirm","confirmIn":{"id":"divCALOGINifmView","srcMatch":"CA_LOGIN_FORM"},"confirmNeeds":"input[type=password]"};
  // B11 giờ chỉ định CLS (1.0.2): #spTGCHIDINH chỉ mở bảng → gõ giờ hiện tại + 1 phút 15 giây vào TIME_INPUT_THUOC (ô không có giây: + 2 phút)
  //   → bấm Xong → kiểm tra #txtTGCHIDINH đã có giờ mới, chưa có thì tạm dừng để chỉnh tay
  // 1.0.4: base "his" = giờ đang hiện trong bảng chọn (giờ HIS), không dùng giờ máy tính; "learn" = ghi nhớ độ lệch HIS – máy tính
  const GIO_CLS = {"type":"timeShift","label":"B11","open":"#spTGCHIDINH","timeInput":TIME_INPUT_THUOC,"base":"his","learn":true,"addMinutes":1,"addSeconds":15,"noSecMinutes":2,
                   "doneSelector":"#ui-datepicker-div .ui-datepicker-close","verify":"#txtTGCHIDINH","fallbackPause":"chỉnh giờ chỉ định CLS"};
  // 1.0.5: bật / tắt chặn tab onehealth2.vncare.vn/api/dreport-his/… bật ra khi ký CA. Tab blob: (phiếu chỉ định B16) KHÔNG bị chặn.
  const CHAN_TAB_BAT = {"type":"blockTabs","label":"Chặn tab","on":true};
  const CHAN_TAB_TAT = {"type":"blockTabs","label":"Chặn tab","on":false};
  const CLS = (mau) => [   // B8–B11: chỉ định dịch vụ theo phiếu mẫu (mau = số dòng mẫu)
    {"type":"click","label":"B8","selector":"#btnCDDV","discover":true,"discoverWait":8000,"discoverDump":true},
    {"type":"click","label":"B9","selector":"#btnPhieuMau","global":true,"discover":true,"discoverWait":8000,"discoverDump":true},
    {"type":"click","label":"B10","double":true,"selector":"#\\3" + mau + " > td.jqgrid-rownum","in":{"discovered":true}},
    {"type":"waitClosed","discovered":true,"timeout":60000},
    {"type":"wait","ms":1000},
  ];
  // 1.1.0: B8 + B9 chỉ định CLS theo danh sách tick ở cài đặt (chuột phải lên tên dòng) – thay Phiếu mẫu (trừ dòng 8 KSK)
  const CLS_B9 = {"type":"cls","label":"B9"};
  const CLS_CD = () => [
    {"type":"click","label":"B8","selector":"#btnCDDV","discover":true,"discoverWait":8000,"discoverDump":true},
    CLS_B9,
    {"type":"wait","ms":1000},
  ];
  const HOI_BENH = (qt, lydo) => [   // lydo = lý do vào viện (bỏ trống = "Khám bệnh ngoại trú")
    {"type":"click","selector":"#liHoiBenh > a","expectActive":"#liHoiBenh"},
    {"type":"input","selector":"#txtLYDOVAOVIEN","value":lydo || "Khám bệnh ngoại trú","mark":true},
    {"type":"input","selector":"#txtQUATRINHBENHLY","value":qt,"mark":true,"overwrite":true},
  ];
  const IN_CHI_DINH = [
    {"type":"click","label":"B15","selector":"#toolbarIdbtnPrint","global":true},   // mở menu In
    {"type":"click","label":"B16","selector":"#toolbarIdgroup_2_1 > a","global":true},   // in phiếu chỉ định
  ];
  const ICD = (code) => ({"type":"combo","selector":"#txtMACHANDOANRAVIEN","value":code,"nameSelector":"#txtCHANDOANRAVIEN","hidSelector":"#hidICD_RAVIEN","overwrite":true,"mark":true});
  // 1.1.1: bệnh chính nhập chắc chắn (như P104) – không được → DỪNG ✖
  const ICD_CHAC = (code, label) => ({"type":"combo","label":label,"selector":"#txtMACHANDOANRAVIEN","value":code,"nameSelector":"#txtCHANDOANRAVIEN","hidSelector":"#hidICD_RAVIEN","overwrite":true,"mark":true,
                                      "robust":true,"suggestTimeout":10000,"retry":1,"required":true});
  const CD_BD = (txt) => ({"type":"input","selector":"#txtCHANDOANBANDAU","value":txt,"overwrite":true});
  // Vòng 2 (dòng 2, 3): mở lại popup Khám, nhập bệnh phụ, Lưu & Đóng, TẮT chặn tab PDF (1.0.3), rồi in phiếu chỉ định
  const VONG2 = () => Object.assign({}, KHAM, {
    steps: [ BENH_PHU() ],
    afterSteps: [],
    finalClick: "#btnLuuDong",
    endSteps: [ CHAN_TAB_TAT, ...IN_CHI_DINH ],   // 1.0.3: tắt chặn TRƯỚC B15 – phiếu chỉ định cũng là tab blob:
    sign: false });
  // Khối "như dòng 1" (dòng 1, 10–13): khám → hỏi bệnh → CLS mẫu M → giờ CLS → ký CA → KẾT THÚC (không in, không chặn tab)
  const KHAM_CLS = (cd, icd, qt, lydo, mau) => [
    Object.assign({}, KHAM, {
      steps: [ CD_BD(cd), ...SINH_TON, ICD(icd), BENH_PHU() ],
      afterSteps: [ ...HOI_BENH(qt, lydo), ...CLS_CD(), GIO_CLS, KY_CLS ],   // 1.1.0: CLS theo cài đặt (mau không dùng nữa)
      sign: false }),
  ];

  // ######################################################################
  // ##  DÒNG 1 – Tuyến Giáp 3 chỉ số – như dòng 1 P104: chặn tab → B13 → chờ 3 giây → tắt chặn → B15, B16 in phiếu chỉ định
  // ######################################################################
  TPL[1] = { name: "Tuyến Giáp 3 chỉ số", print: false, popups: [
    Object.assign({}, KHAM, {
      steps: [ CD_BD(TG_CD), ...SINH_TON, ICD("E03.9"), BENH_PHU() ],
      afterSteps: [ ...HOI_BENH(TG_QT1, ""), ...CLS_CD(), GIO_CLS,
        CHAN_TAB_BAT, KY_CLS,                                 // bật chặn tab onehealth2 TRƯỚC B13
        {"type":"wait","label":"Chờ tab ký CA","ms":3000},   // chờ 3 giây chặn nốt tab onehealth2 mở muộn
        CHAN_TAB_TAT, ...IN_CHI_DINH,                        // tắt chặn TRƯỚC B15 – phiếu chỉ định (tab blob:) in được
      ],
      sign: false }),
  ] };

  // ######################################################################
  // ##  DÒNG 2 – Tuyến Giáp Full - Time (mẫu CLS M1, tạm dừng kiểm tra giờ ở B11.1)
  // ######################################################################
  TPL[2] = { name: "Tuyến Giáp Full - Time", print: false, popups: [
    Object.assign({}, KHAM, {
      steps: [ CD_BD(TG_CD), ...SINH_TON, ICD("E03.9") ],
      afterSteps: [ ...HOI_BENH(TG_QT2), ...CLS_CD(), GIO_CLS,
        {"type":"pause","label":"B11.1","message":"kiểm tra giờ chỉ định / xét nghiệm"},
        CHAN_TAB_BAT, KY_CLS ],   // 1.0.5: bật chặn tab onehealth2 TRƯỚC B13 – tắt ở vòng 2, sau Lưu & Đóng, trước B15
      sign: false }),
    VONG2(),
  ] };

  // ######################################################################
  // ##  DÒNG 3 – Tuyến Giáp Full - Auto (mẫu CLS M1)
  // ######################################################################
  TPL[3] = { name: "Tuyến Giáp Full - Auto", print: false, popups: [
    Object.assign({}, KHAM, {
      steps: [ CD_BD(TG_CD), ...SINH_TON, ICD("E03.9") ],
      afterSteps: [ ...HOI_BENH(TG_QT1), ...CLS_CD(), GIO_CLS, CHAN_TAB_BAT, KY_CLS ],   // 1.0.5: bật chặn tab onehealth2 TRƯỚC B13
      sign: false }),
    VONG2(),
  ] };

  // ######################################################################
  // ##  DÒNG 4 – COPD (kê đơn thuốc mẫu 02, tự chỉnh giờ, không tạm dừng)
  // ######################################################################
  TPL[4] = { name: "COPD", print: false, popups: [
    Object.assign({}, KHAM, {
      // 1.1.1: bệnh chính J44.9 nhập chắc chắn – chờ gợi ý 10 giây, Enter → ↓+Enter → bấm chuột, thử lại 1 lượt; không được → DỪNG ✖
      steps: [ CD_BD(COPD_CD), ...SINH_TON, ICD_CHAC("J44.9", "Bệnh chính"), BENH_PHU() ],
      afterSteps: [
        ...HOI_BENH(COPD_QT),
        ICD_CHAC("J44.9", "Kiểm tra bệnh chính"),   // 1.1.1: kiểm tra lại trước B8 – bị xoá → nhập lại
        {"type":"click","label":"B8","selector":"#btnThuoc","discover":true},                      // Chỉ Định Thuốc
        {"type":"click","label":"B9","selector":"#btnDTMau","global":true,"discover":true,"discoverWait":8000},   // Đơn thuốc mẫu
        {"type":"click","label":"B10-DT","double":true,"selector":"#\\32 > td.jqgrid-rownum","in":{"discovered":true}},   // nhấp đúp đơn thuốc mẫu 02 (0.1.15: trả lại tự nhấp đúp)   // nhấp đúp đơn thuốc mẫu 02 (nhãn khác B10 để không hiện chữ M cạnh ⏹)
        {"type":"waitClosed","discovered":true,"timeout":60000},
        {"type":"waitStable","label":"B10.9","in":{"srcMatch":"NTU02D010_CapThuoc"},"min":3000,"stable":1500,"timeout":20000},   // 0.1.11: chờ HIS tải xong thuốc của đơn mẫu
        {"type":"timeShift","label":"B11","open":"#spTHOI_GIAN","timeTab":"#ui-datepicker-div > div:nth-of-type(2) > dl > dt:nth-of-type(1)","timeInput":TIME_INPUT_THUOC,"addMinutes":3,
         "base":"max","verify":"#txtTHOI_GIAN","verifySel":"#txtTHOI_GIAN",
         "doneSelector":"#ui-datepicker-div .ui-datepicker-close","verifyNear":true,"fallbackPause":"chỉnh ô Thời gian (+3 phút)"},   // 0.1.13: ô Thời gian #txtTHOI_GIAN (không còn chỉnh #txtTG_DUNG)
        {"type":"recheckTime","label":"B12.9"},   // 0.1.7: kiểm tra lại giờ dùng thuốc ngay trước khi Lưu & Ký (HIS đổi lại → ghi lại)
        KY_THUOC,
        {"type":"print","label":"B14","timeout":20000,"settle":1500},
        {"type":"input","label":"B15.1","selector":"#txtKHAMBENH_PPDIEUTRI","value":"Cấp toa cho về","overwrite":true,"mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.2","selector":"#cboXUTRIKHAMBENHID","match":["1-cấp toa cho về","1 - cấp toa cho về","cấp toa cho về"],"mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.3","selector":"#cboLANHDAOKHOAID","mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.4","selector":"#cboLANHDAOVIENID","mark":true,"in":PHIEU_KB},
        {"type":"timeShift","label":"B16","open":COPD_KT_OPEN,"timeInput":TIME_INPUT_THUOC,"base":"hisClock","in":PHIEU_KB,
         // 1.1.7: thời gian kết thúc = random từ giờ HIS +6 phút đến giờ HIS +1 giờ 30 phút, và TRƯỚC mốc:
         //        chạy trước 11:30 → trước 11:30; còn lại → trước 16:30 (lấy giới hạn nào sớm hơn)
         "random":{"minAdd":6,"maxAdd":90,"caps":[{"before":"11:30","cap":"11:30"},{"cap":"16:30"}]},
         "doneSelector":"#ui-datepicker-div .ui-datepicker-close","verify":"#txtTHOIGIANRAVIEN",
         "findTimeout":5000,"fallbackPause":"chỉnh thời gian kết thúc Phiếu Khám Bệnh"},
        // 0.1.2: TẮT bộ tự bấm OK trước khi Lưu – trước đây bộ tự bấm vẫn bấm OK ngay thông báo của Phiếu KB
        //        (dù B17.1 ghi "không bấm OK") → phiếu đóng sớm / chưa lưu xong → thoát HIS.
        {"type":"autoConfirm","label":"B17.0","on":false},
        {"type":"click","label":"B17","selector":"#btnLuu","in":PHIEU_KB},
        // 0.1.2: chờ HIS báo (tối đa 20 giây): hộp HỎI (có muốn / chắc chắn…) → bấm OK rồi chờ tiếp;
        //        "thành công" → dừng ở đây, KHÔNG bấm OK (bạn tự bấm & đóng phiếu); thông báo LỖI → tạm dừng để sửa, F9 / Ctrl chạy tiếp.
        {"type":"confirm","label":"B17.1","selector":"#alertify-ok","timeout":20000,"noClick":true,"askClick":true,"errPause":true},
      ],
      noWaitClose: true,   // 0.1.2: không chờ popup Khám đóng (phiếu còn mở để bạn kiểm tra)
      sign: false }),
  ] };

  // ######################################################################
  // ##  DÒNG 5 – Kết Thúc Khám
  // ##  Tự chọn điểm bắt đầu: Phiếu KB đang mở → từ B15 | popup Khám đang mở → từ B2 | chưa mở gì → từ B1
  // ######################################################################
  const KHAM_POPUP = { id: 'dlgKhamifmView', srcMatch: 'NGT02K002_KhamBenhHoiBenh', timeout: 15000 };
  // B19 đóng Phiếu Khám Bệnh (dòng 5, dòng 6 – 1.0.2: chờ 2 giây rồi bấm Đóng, chờ 2 giây rồi bấm X)
  const B19_DONG = [
    { type: 'wait', label: 'B19 (chờ 2 giây)', ms: 2000 },
    { type: 'click', label: 'B19', selector: '#btnDong', in: PHIEU_KB },
    { type: 'wait', label: 'B19.1 (chờ 2 giây)', ms: 2000 },
    { type: 'closePopup', label: 'B19.1', popup: PHIEU_KB,
      fallback: '#jBoxID10 > div > div.jBox-title.jBox-draggable > div.jBox-closeButton.jBox-noDrag' },
  ];
  const KTK_B2 = [
    { type: 'click', label: 'B2', selector: '#btnXutri', in: KHAM_POPUP },
  ];
  const KTK_KB = [
    { type: 'wait', label: 'B15', ms: 500, in: PHIEU_KB },
    { type: 'input', label: 'B15.1', selector: '#txtKHAMBENH_PPDIEUTRI', value: 'Khác', overwrite: true, mark: true, in: PHIEU_KB },
    { type: 'pick', label: 'B15.2', selector: '#cboXUTRIKHAMBENHID', match: ['9-khác', '9 - khác', 'khác'], mark: true, in: PHIEU_KB },
    { type: 'pick', label: 'B15.3', selector: '#cboLANHDAOKHOAID', mark: true, in: PHIEU_KB },
    { type: 'pick', label: 'B15.4', selector: '#cboLANHDAOVIENID', mark: true, in: PHIEU_KB },
    { type: 'click', label: 'B17', selector: '#btnLuu', in: PHIEU_KB },
    // 1.1.4: như dòng 4 – chờ HIS báo lưu xong (tối đa 15 giây), KHÔNG bấm OK; kết thúc tại đây – bỏ B18, B19 (đóng phiếu sớm làm thoát HIS)
    { type: 'confirm', label: 'B17.1', selector: '#alertify-ok', timeout: 15000, noClick: true },
  ];
  TPL[5] = { name: "Kết Thúc Khám", print: false,
    smart: { kb: KTK_KB, b2: KTK_B2 },
    popups: [ Object.assign({}, KHAM, { steps: [], afterSteps: [].concat(KTK_B2, KTK_KB), sign: false }) ] };

  // ######################################################################
  // ##  DÒNG 6 – Cấp thuốc sau CLS (không điền chẩn đoán/sinh tồn – vào kê thuốc luôn)
  // ######################################################################
  TPL[6] = { name: "Cấp thuốc sau CLS", print: false, popups: [
    Object.assign({}, KHAM, {
      steps: [],
      afterSteps: [
        {"type":"click","label":"B8","selector":"#btnThuoc","discover":true},
        {"type":"pause","label":"B11","message":"kê thuốc và chỉnh Ngày dùng (giờ dùng thuốc)"},
        KY_THUOC,
        {"type":"print","label":"B14","timeout":20000,"settle":1500},
        {"type":"input","label":"B15.1","selector":"#txtKHAMBENH_PPDIEUTRI","value":"Cấp toa cho về","overwrite":true,"mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.2","selector":"#cboXUTRIKHAMBENHID","match":["1-cấp toa cho về","1 - cấp toa cho về","cấp toa cho về"],"mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.3","selector":"#cboLANHDAOKHOAID","mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.4","selector":"#cboLANHDAOVIENID","mark":true,"in":PHIEU_KB},
        {"type":"click","label":"B17","selector":"#btnLuu","in":PHIEU_KB},
        {"type":"confirm","label":"B17.1","selector":"#alertify-ok","timeout":8000},
        {"type":"print","label":"B18","timeout":20000,"settle":1500},
        ...B19_DONG,   // 1.0.2: B19 giống dòng 5
      ],
      sign: false }),
  ] };

  /* ===== DÒNG 7 – Ký tờ điều trị =====
   * Chạy từ TRANG CHỦ: B1 nút Ký số → B2 mục ký tờ điều trị → B3 bấm #btnKyCa trên popup CA
   * (chỉ bấm khi ô mật khẩu/PIN – nếu có – đã điền; script không tự nhập) → B4 bấm OK. */
  TPL[7] = { name: "Ký tờ điều trị", print: false, popups: [], home: [
    {"type":"click","label":"B0","selector":"#toolbarIdbtnKySO","global":true},   // 1.0.5: bấm Ký số lần 1
    {"type":"wait","label":"B0","ms":1000},
    {"type":"click","label":"B1","selector":"#toolbarIdbtnKySO","global":true},
    {"type":"click","label":"B2","selector":"#toolbarIdgroup_2_6_CA > a","global":true,"hoverMenu":true},   // 1.1.0: rê chuột mở menu con rồi bấm
    {"type":"caSign","label":"B3","selector":"#btnKyCa","timeout":300000},
    {"type":"confirm","label":"B4","selector":"#alertify-ok","timeout":3000},
    {"type":"closeCa","label":"B5","selector":"#btnKyCa","timeout":3000},   // 1.1.4: bấm X đóng khung CA còn trên trang
  ] };

  // ######################################################################
  // ##  DÒNG 8 – CĐ Khám Sức Khỏe (mẫu CLS M4)
  // ######################################################################
  TPL[8] = { name: "CĐ Khám Sức Khỏe", print: false, popups: [
    Object.assign({}, KHAM, {
      steps: [
        CD_BD("Khám sức khỏe"),
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_HIGH","value":"","panel":"hah"},
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_LOW","value":"","panel":"hal"},
        {"type":"input","selector":"#txtKHAMBENH_CANNANG","value":"55","mark":true,"panel":"cannang"},
        ICD("Z00.0"),
      ],
      afterSteps: [
        {"type":"click","selector":"#liHoiBenh > a","expectActive":"#liHoiBenh"},
        {"type":"input","selector":"#txtLYDOVAOVIEN","value":"Khám sức khỏe","mark":true},
        {"type":"input","selector":"#txtQUATRINHBENHLY","value":"Khám sức khỏe","mark":true,"overwrite":true},
        ...CLS_CD(), KY_CLS,   // 0.1.1: bỏ phiếu mẫu M4 – chỉ định CLS theo tick ở khung giữa
      ],
      sign: false }),
  ] };

  // ######################################################################
  // ##  DÒNG 9 – Khám Bệnh Tổng Thể (Mệt mỏi, chán ăn, đau đầu – ICD E88.9, mẫu CLS M2)
  // ##  1.0.5: bật chặn tab onehealth2 trước B13, sau B13 chờ 3 giây, tắt chặn rồi mới B15–B16 (in phiếu chỉ định)
  // ######################################################################
  TPL[9] = { name: "Khám Bệnh Tổng Thể", print: false, popups: [
    Object.assign({}, KHAM, {
      // 1.1.4: bệnh chính E88.9 nhập chắc chắn (như COPD) – không được → DỪNG ✖
      steps: [ CD_BD("Mệt mỏi, khó chịu"), ...SINH_TON, ICD_CHAC("E88.9", "Bệnh chính") ],
      afterSteps: [
        ...HOI_BENH("Bệnh nhân ở nhà mệt mỏi, chán ăn, đau đầu, vào viện khám và điều trị", "Mệt mỏi, chán ăn, đau đầu"),
        ICD_CHAC("E88.9", "Kiểm tra bệnh chính"),   // 1.1.4: kiểm tra lại trước B8 – bị xoá → nhập lại
        ...CLS_CD(), GIO_CLS, CHAN_TAB_BAT, KY_CLS,             // 1.0.5: bật chặn TRƯỚC B13
        {"type":"wait","label":"Chờ tab ký CA","ms":3000},   // chờ 3 giây để chặn nốt tab onehealth2 mở muộn
        CHAN_TAB_TAT, ...IN_CHI_DINH,                        // 1.0.3: tắt chặn trước B15 – phiếu chỉ định in được
      ],
      sign: false }),
    Object.assign({}, KHAM, {
      steps: [
        {"type":"comboMulti","label":"B3","bp":true,"selector":"#txtMACHANDOANRAVIEN_KEMTHEO","listSelector":"#txtCHANDOANRAVIEN_KEMTHEO, #txtCHANDOANRAVIEN_KHAC","values":["K76.9","R73.9","E78.9","N39.9","M13.00","R10.1","I20.9","H81.1","J20.9"]},
      ],
      afterSteps: [],
      finalClick: "#btnLuuDong",
      sign: false }),
  ] };

  // ######################################################################
  // ##  DÒNG 10–13 – cấu trúc như dòng 1 (kết thúc sau B13)
  // ######################################################################
  TPL[10] = { name: "Viêm Phế quản", print: false, popups: KHAM_CLS("viêm phế quản", "J20.9",
    "Bệnh nhân ở nhà ho nhiều kèm theo tức ngực, vào viện khám và điều trị", "Viêm phế quản", 5) };
  TPL[11] = { name: "Hội chứng tiền đình", print: false, popups: KHAM_CLS("Hội chứng tiền đình", "H81.1",
    "Bệnh nhân ở nhà đau đầu kèm theo chóng mặt, vào viện khám và điều trị", "đau đầu", 6) };
  TPL[12] = { name: "Đau Bụng", print: false, popups: KHAM_CLS("đau bụng", "R10.1",
    "Bệnh nhân ở nhà đau bụng, vào viện khám và điều trị", "đau bụng", 7) };
  TPL[13] = { name: "Siêu Âm Tuyến Giáp", print: false, popups: KHAM_CLS(TG_CD, "E03.9", TG_QT1, "", 8) };

  // ######################################################################
  // ##  DÒNG 15 (0.1.20, mục 44) – Khám → Quá trình bệnh lý: điền khám, ICD, Hỏi bệnh rồi DỪNG (không Lưu, không ký, popup để mở)
  // ##  Nội dung khung giữa để trống (user tự gõ mỗi BN); ô trống thì bỏ qua
  // ######################################################################
  TPL[15] = { name: "Khám → Quá trình bệnh lý", print: false, canQT: true, popups: [
    Object.assign({}, KHAM, {
      steps: [ CD_BD(""), ...SINH_TON.map((x) => Object.assign({}, x, { value: "", optional: 3000 })), ICD(""), BENH_PHU() ],
      afterSteps: [
        {"type":"click","selector":"#liHoiBenh > a","expectActive":"#liHoiBenh"},
        {"type":"input","selector":"#txtLYDOVAOVIEN","value":"","mark":true,"overwrite":true},
        {"type":"input","selector":"#txtQUATRINHBENHLY","value":"","mark":true,"overwrite":true},
      ],
      sign: false,
      noWaitClose: true }),
  ] };

  // 0.1.21 (46): kiểu 16 ẨN (không có trong danh sách kiểu, không tạo dòng) = kiểu 15 + Kết thúc khám – chỉ chạy từ nút đỏ Kết thúc khám
  TPL[16] = { name: "Khám → Quá trình bệnh lý + Kết thúc khám", print: false, canQT: true,
    smart: { kb: KTK_KB, b2: KTK_B2 },
    popups: [ Object.assign({}, KHAM, {
      steps: TPL[15].popups[0].steps,
      afterSteps: [].concat(TPL[15].popups[0].afterSteps, KTK_B2, KTK_KB),
      sign: false }) ] };

  // ######################################################################
  // ##  DÒNG 14 – Cấp Thuốc Tuyến Giáp (như dòng 4, KHÔNG chọn đơn thuốc mẫu; tạm dừng sau B11 để kê thuốc)
  // ######################################################################
  TPL[14] = { name: "Cấp Thuốc Tuyến Giáp", print: false, popups: [
    Object.assign({}, KHAM, {
      steps: [ CD_BD(TG_CD), ...SINH_TON, ICD("E03.9"), BENH_PHU() ],
      afterSteps: [
        ...HOI_BENH("Bệnh nhân đang điều trị bệnh lý tuyến giáp, nay tiếp tục khám và điều trị", "Khám Bệnh ngoại trú"),
        {"type":"click","label":"B8","selector":"#btnThuoc","discover":true},                      // Chỉ Định Thuốc
        {"type":"pause","label":"B11.1","message":"kê thuốc, xong bấm F9 / Ctrl → script chỉnh ô Thời gian +3 phút rồi Lưu & ký CA"},
        {"type":"timeShift","label":"B11","open":"#spTHOI_GIAN","timeTab":"#ui-datepicker-div > div:nth-of-type(2) > dl > dt:nth-of-type(1)","timeInput":TIME_INPUT_THUOC,"addMinutes":3,
         "base":"max","verify":"#txtTHOI_GIAN","verifySel":"#txtTHOI_GIAN",
         "doneSelector":"#ui-datepicker-div .ui-datepicker-close","verifyNear":true,"fallbackPause":"chỉnh ô Thời gian (+3 phút)"},   // 0.1.13: ô Thời gian #txtTHOI_GIAN (không còn chỉnh #txtTG_DUNG)
        {"type":"recheckTime","label":"B12.9"},   // 0.1.7: kiểm tra lại giờ dùng thuốc ngay trước khi Lưu & Ký (HIS đổi lại → ghi lại)
        KY_THUOC,
        {"type":"print","label":"B14","timeout":20000,"settle":1500},
        {"type":"input","label":"B15.1","selector":"#txtKHAMBENH_PPDIEUTRI","value":"Cấp toa cho về","overwrite":true,"mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.2","selector":"#cboXUTRIKHAMBENHID","match":["1-cấp toa cho về","1 - cấp toa cho về","cấp toa cho về"],"mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.3","selector":"#cboLANHDAOKHOAID","mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.4","selector":"#cboLANHDAOVIENID","mark":true,"in":PHIEU_KB},
        {"type":"timeShift","label":"B16","open":COPD_KT_OPEN,"timeInput":TIME_INPUT_THUOC,"base":"hisClock","in":PHIEU_KB,
         "random":{"minAdd":6,"caps":[{"before":"11:30","cap":"11:30"},{"cap":"16:30"}]},
         "doneSelector":"#ui-datepicker-div .ui-datepicker-close","verify":"#txtTHOIGIANRAVIEN",
         "findTimeout":5000,"fallbackPause":"chỉnh thời gian kết thúc Phiếu Khám Bệnh"},
        {"type":"click","label":"B17","selector":"#btnLuu","in":PHIEU_KB},
        {"type":"confirm","label":"B17.1","selector":"#alertify-ok","timeout":8000},
        {"type":"print","label":"B18","timeout":20000,"settle":1500},
        {"type":"closePopup","label":"B19","popup":PHIEU_KB,"fallback":"#jBoxID10 > div > div.jBox-title.jBox-draggable > div.jBox-closeButton.jBox-noDrag"},
      ],
      sign: false }),
  ] };

  // Khoá chéo (1.0.2): chạy 1 dòng trong nhóm → các dòng còn lại trong nhóm bị khoá 75 giây
  const KIEU_LOCK = [1, 2, 3, 9, 10, 11, 12, 13];   // kiểu chạy thuộc nhóm khoá chéo 75 giây
  let LOCK_NOS = new Set();   // số dòng việc (no) thuộc nhóm khoá chéo – khung đặt qua HAD.engine.setLockNos
  const LOCK_MS = 75000;
  const XLOCK_KEY = 'hisad.crosslock.v1';

  CONFIG.popups = TPL[1].popups;   // mặc định (để chẩn đoán lỗi) – bấm dòng nào thì nạp dòng đó
  const PROFILES = [];   // KHOA KHÁM BỆNH LẠNG GIANG: profile dựng lúc chạy, theo số dòng việc (no)
  let RUN_CLS = [];      // KHOA KHÁM BỆNH LẠNG GIANG: dịch vụ CLS tick ở khung giữa cho lượt đang chạy

  /* =====================================================================
   *  TRANG ĐĂNG NHẬP ausca.vnpt.vn (khác origin → xử lý riêng, đơn giản)
   * ===================================================================== */
  // Trang HIS có nhiều frame → chỉ chạy bot ở cửa sổ trên cùng (nó đọc được các iframe cùng origin)
  if (window.top !== window.self) return;

  /* =====================================================================
   *  TIỆN ÍCH
   * ===================================================================== */
  let running = false, stopFlag = false;
  let userPause = false;   // 1.0.2: tạm dừng bằng bấm nhanh Ctrl (khác bước 'pause' cài sẵn)
  const rawSleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // Đang tạm dừng bằng Ctrl → đứng chờ tới khi bấm Ctrl / F9 lần nữa (hoặc ⏹). Trả về số ms đã đứng chờ.
  async function holdUser() {
    if (!userPause) return 0;
    const p = Date.now();
    pauseKey = 'Ctrl'; setState('pause');
    log('  ⏸ TẠM DỪNG (Ctrl) → bấm nhanh Ctrl lần nữa (hoặc F9 / bấm lại tên dòng) để chạy tiếp');
    while (userPause && !stopFlag) await rawSleep(100);
    userPause = false; pauseKey = '';
    if (stopFlag) throw new Error('Đã dừng');
    setState('run'); log('  ▶ chạy tiếp');
    return Date.now() - p;
  }
  // Nghỉ ms; nếu trong lúc nghỉ bị tạm dừng bằng Ctrl thì đứng chờ ở đây
  const sleep = async (ms) => { await rawSleep(ms); if (userPause && running) await holdUser(); };
  // Chờ cố định (bước 'wait'): dừng được bằng ⏹, tạm dừng bằng Ctrl thì thời gian chờ không bị trừ
  async function waitMs(ms) {
    let left = ms;
    while (left > 0) {
      if (stopFlag) throw new Error('Đã dừng');
      if (userPause) { await holdUser(); continue; }
      const d = Math.min(100, left);
      await rawSleep(d); left -= d;
    }
  }
  const norm = (s) => (s || '').replace(/\s+/g, ' ').trim().toLowerCase();

  // Lấy document hiện tại + mọi iframe cùng origin (đệ quy)
  function allDocs(root = document, acc = []) {
    acc.push(root);
    root.querySelectorAll('iframe, frame').forEach((f) => {
      try { if (f.contentDocument) allDocs(f.contentDocument, acc); } catch (_) { /* khác origin */ }
    });
    return acc;
  }

  function visible(el) {
    if (!el) return false;
    const w = el.ownerDocument.defaultView;
    const s = w.getComputedStyle(el);
    return s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0' &&
           (el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0);
  }

  function qs(selector, scope) {
    if (scope) return scope.querySelector(selector);
    for (const d of allDocs()) {
      const el = d.querySelector(selector);
      if (el) return el;
    }
    return null;
  }

  // Nội dung hộp thoại alertify đang hiện (để log biết hệ thống báo gì)
  // Nút OK alertify ĐANG HIỆN ở bất kỳ khung nào (trang chính và mỗi popup đều có #alertify-ok riêng,
  // nút đầu tiên tìm thấy thường là nút ẩn → phải duyệt hết và lấy nút đang hiện)
  function visibleConfirm(sel = CONFIG.confirmSelector) {
    for (const d of allDocs()) {
      for (const b of d.querySelectorAll(sel)) {
        if (visible(b) && !b.closest('.alertify-hidden')) return b;
      }
    }
    return null;
  }
  let lastAutoConfirmAt = 0;
  let lastShift = null;   // 0.1.7: { el, out, label, at } – giờ vừa chỉnh ở timeShift (để recheckTime kiểm tra lại)
  // 0.1.5: Tài khoản CA (GM, nhớ lâu) + Mật khẩu CA (sessionStorage – tự xoá khi đóng trình duyệt), nhập ở chân khung xanh.
  //        Hộp ký CA hiện mà ô còn trống → script tự điền (ô đã có chữ thì giữ nguyên).
  const CA_USER_KEY = 'hisad.ca.user.v1', CA_PWD_SS = 'hisad.ca.pwd.session';
  const CA_USER_SEL = '#username, #txtUsername, #txtUserName, #userName, #user, input[name="username" i], input[name="userName"], input[name*="user" i]:not([type=password]):not([type=hidden])';
  const caPwd = () => { try { return sessionStorage.getItem(CA_PWD_SS) || ''; } catch (_) { return ''; } };
  function fillCaUser(doc) {
    try {
      if (!doc || !doc.querySelector('input[type=password]')) return false;   // chỉ trong hộp ký CA (có ô mật khẩu)
      let did = false;
      const v = String(GM_getValue(CA_USER_KEY, '') || '').trim();
      const u = v ? [...doc.querySelectorAll(CA_USER_SEL)].find((e) => visible(e) && !e.disabled && !e.readOnly) : null;
      if (u && !String(u.value || '').trim()) { u.focus(); setValue(u, v); log('  🔐 đã điền Tài khoản CA "' + v + '"'); did = true; }
      const pw = caPwd();
      const pEl = pw ? [...doc.querySelectorAll('input[type=password]')].find((e) => visible(e) && !e.disabled && !e.readOnly) : null;
      if (pEl && !String(pEl.value || '').trim()) { pEl.focus(); setValue(pEl, pw); log('  🔐 đã điền Mật khẩu CA'); did = true; }
      return did;
    } catch (_) { return false; }
  }
  let lastAlert = { text: '', at: 0 };   // nội dung hộp thoại vừa được tự bấm OK (để biết HIS báo "thành công")   // lần cuối tự bấm OK (để bước 'confirm' biết hộp thoại đã được bấm)

  function alertText() {
    try {
      const b = visibleConfirm();
      const d = b ? b.ownerDocument : document;
      const m = d.querySelector('.alertify-message');
      return m ? norm(m.textContent).slice(0, 80) : '';
    } catch (_) { return ''; }
  }

  const CLICKABLE = 'button, a, input[type=button], input[type=submit], span, div, li, td';
  function byText(texts, scope) {
    const list = (Array.isArray(texts) ? texts : [texts]).map(norm);
    const docs = scope ? [scope.ownerDocument || scope] : allDocs();
    for (const d of docs) {
      const root = scope && scope.querySelectorAll ? scope : d;
      const nodes = root.querySelectorAll(CLICKABLE);
      // ưu tiên phần tử nhỏ nhất (lá) khớp chữ và đang hiển thị
      let best = null;
      for (const n of nodes) {
        const t = norm(n.value || n.textContent);
        if (!t || !visible(n)) continue;
        if (list.some((x) => t === x || (t.includes(x) && t.length <= x.length + 6))) {
          if (!best || n.textContent.length < best.textContent.length) best = n;
        }
      }
      if (best) return best;
    }
    return null;
  }

  async function waitUntil(fn, timeout = CONFIG.timeout, label = '') {
    let t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (stopFlag) throw new Error('Đã dừng');
      if (userPause && running) { t0 += await holdUser(); continue; }   // 1.0.2: thời gian tạm dừng không tính vào thời gian chờ
      const v = fn();
      if (v) return v;
      await rawSleep(70);
    }
    throw new Error('Hết thời gian chờ ' + label);
  }

  function clickEl(el) {
    el.scrollIntoView({ block: 'center' });
    ['mousedown', 'mouseup', 'click'].forEach((t) =>
      el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: el.ownerDocument.defaultView })));
  }

  function setValue(el, value) {
    const w = el.ownerDocument.defaultView;
    const proto = el instanceof w.HTMLTextAreaElement ? w.HTMLTextAreaElement.prototype
                : el instanceof w.HTMLSelectElement   ? w.HTMLSelectElement.prototype
                : w.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    ['input', 'change', 'blur'].forEach((t) => el.dispatchEvent(new w.Event(t, { bubbles: true })));
  }

  // ---- 1.0.4: GIỜ HIS ----
  // Độ lệch = giờ HIS − giờ máy tính (ms). Học từ bảng chọn giờ CLS (B11), lưu GM, dùng trong 6 giờ.
  const HIS_OFF_KEY = 'his_offset_v1', HIS_OFF_TTL = 6 * 3600 * 1000;
  function hisOffsetSaved() {
    try { const r = JSON.parse(GM_getValue(HIS_OFF_KEY, 'null')); if (r && Date.now() - r.at < HIS_OFF_TTL) return r; } catch (_) { /* bỏ qua */ }
    return null;
  }
  // Ghi nhớ độ lệch từ giờ "hh:mm[:ss]" HIS đang hiện (cùng ngày)
  function hisOffsetLearn(h, mi, sec) {
    const n = new Date(), t = new Date(n);
    t.setHours(h, mi, sec == null ? 0 : sec, 0);
    let off = t - n;
    if (off > 12 * 3600e3) off -= 86400e3; else if (off < -12 * 3600e3) off += 86400e3;   // qua nửa đêm
    if (Math.abs(off) > 3 * 3600e3) return;   // lệch quá 3 giờ → không tin, bỏ qua
    try { GM_setValue(HIS_OFF_KEY, JSON.stringify({ off, at: Date.now(), withSec: sec != null })); } catch (_) { /* bỏ qua */ }
    log('  (giờ HIS ' + (off >= 0 ? 'nhanh' : 'chậm') + ' hơn máy tính ' + Math.round(Math.abs(off) / 1000) + ' giây – đã ghi nhớ)');
  }
  // Giờ HIS hiện tại (Date). Thứ tự: độ lệch đã ghi nhớ → giờ máy chủ HIS (tiêu đề Date) → giờ máy tính
  async function hisClockNow() {
    const s = hisOffsetSaved();
    if (s) { log('  dùng giờ HIS (độ lệch đã ghi nhớ ' + Math.round(s.off / 1000) + ' giây)'); return new Date(Date.now() + s.off); }
    // 0.1.15: KHÔNG gọi trang gốc /vnpthis/ để đọc giờ máy chủ nữa – yêu cầu đó làm MẤT PHIÊN đăng nhập HIS
    //         (Lưu & Ký bị khoá, HIS thoát). Chưa có độ lệch ghi nhớ → giờ máy tính (bước 'max' vẫn lấy giờ HIS trong ô nếu muộn hơn).
    log('  (chưa ghi nhớ độ lệch giờ HIS → tạm dùng giờ máy tính; không gửi gì lên máy chủ)');
    return new Date();
  }

  /* =====================================================================
   *  NÚT "COPD": ô chữ nhật nền vàng chữ đỏ, kích thước vừa chữ, KÉO THẢ được (nhớ vị trí)
   *    • Chuột TRÁI  = chạy toàn bộ các bước (nhấn giữ rồi kéo = dời nút, không chạy)
   *    • Chuột PHẢI  = mở / đóng bảng cài đặt (ô tick, 3 ô nhập tay, Dừng, Copy log)
   *  Rê chuột lên nút để xem dòng trạng thái mới nhất.
   * ===================================================================== */
  const PANEL_TITLE = 'KHOA KHÁM BỆNH LẠNG GIANG – bộ máy nhiệm vụ';
  let PANEL_LABEL = PANEL_TITLE;      // tên nút đang chạy (dùng trong log tạm dừng)
  let activeIdx = -1;                 // profile đang chạy / vừa chạy
  // Vị trí mặc định lần đầu (px). Sau đó dùng vị trí bạn kéo tới (lưu lại).
  const PANEL_POS_DEFAULT = { left: 463, top: 560 };
  const savedPos = GM_getValue('copd_pos', PANEL_POS_DEFAULT);

  const panel = document.createElement('div');   // "panel" = khung 6 nút + bảng cài đặt
  panel.style.cssText = 'position:fixed;z-index:2147483647;left:0;top:0;width:0;height:0';
  panel.id = 'hisad-engine';
  panel.innerHTML = `
    <div id="hisad-e-btn" title="Bấm 1 nút để chạy • Kéo tiêu đề/khung để dời • Chuột phải: cài đặt" style="position:fixed;left:${savedPos.left}px;top:${savedPos.top}px;
      box-sizing:border-box;padding:4px;white-space:nowrap;display:flex;flex-direction:column;gap:3px;
      background:#ffeb3b;color:#d50000;border:2px solid #d50000;font:bold 14px/1.2 Arial,sans-serif;user-select:none;
      box-shadow:0 2px 6px rgba(0,0,0,.35)">
      <div id="hisad-e-head" style="text-align:center;cursor:move;padding:2px 6px;border-bottom:1px solid #d50000">${PANEL_TITLE}</div>
    </div>
    <div id="hisad-e-menu" style="display:none;position:fixed;left:0;top:0;width:300px;
      box-sizing:border-box;padding:6px 8px;background:#ffeb3b;color:#d50000;border:2px solid #d50000;font:12px/1.4 Arial,sans-serif;
      box-shadow:0 2px 8px rgba(0,0,0,.4)">
      <div style="font-weight:bold;margin-bottom:4px">${PANEL_TITLE} – cài đặt (bộ máy P105 v${SCRIPT_VERSION})</div>
      <label style="display:block;font-weight:bold;cursor:pointer"><input type="checkbox" id="hisad-e-autosign"> Tự xác nhận ký CA (#btnConfirm)</label>
      <label style="display:none"><input type="checkbox" id="hisad-e-autoprint"> Tự in PDF (đã tắt)</label>
      <div style="margin-top:2px">Tự in PDF: TẮT (in bằng tay)</div>
      <label style="display:block;font-weight:bold;cursor:pointer;margin-top:2px" title="Dòng 2, 3, 9: từ ngay trước khi ký CA (B13) tới ngay trước B15, không cho mở tab onehealth2 (/api/dreport-his/) bật ra khi ký CA. Tới B15 thì tắt chặn để in phiếu chỉ định (tab blob:)."><input type="checkbox" id="hisad-e-blobblock"> Chặn tab onehealth2 khi ký CA (dòng 2, 3, 9)</label>
      <div style="margin-top:6px">🔐 Tài khoản / Mật khẩu CA: nhập ở chân khung xanh (Nhiệm Vụ).</div>
      <div id="hisad-e-bp" style="margin-top:6px;display:none"></div>
      <div id="hisad-e-cls" style="margin-top:6px;display:none"></div>
      <div style="margin-top:6px">
        <button id="hisad-e-stop" style="${btnCss()}" title="Huỷ bỏ lượt đang chạy (khoá chéo vẫn giữ; bấm lại dòng = chạy lại từ đầu)">■ Dừng</button>
        <button id="hisad-e-copy" style="${btnCss()}">⧉ Copy log</button>
      </div>
    </div>`;
  function inCss() {
    return 'width:30%;min-width:0;box-sizing:border-box;background:#fffde7;color:#d50000;border:1px solid #d50000;padding:2px 4px;font-weight:bold';
  }
  function btnCss() {
    return 'background:#ffeb3b;color:#d50000;border:1px solid #d50000;padding:2px 10px;margin-right:4px;cursor:pointer;font-weight:bold';
  }
  document.body.appendChild(panel);
  panel.querySelector('#hisad-e-btn').style.display = 'none';   // trong KSK Auto: không hiện khung nút riêng, chạy từ các hàng Lựa chọn

  const runBtn = panel.querySelector('#hisad-e-btn');
  const menu = panel.querySelector('#hisad-e-menu');

  /* ===== BỆNH PHỤ (bản 1.9.6) – cài đặt riêng từng dòng, mở bằng chuột phải lên tên dòng =====
   * Danh sách mặc định = "values" của bước comboMulti có "bp":true trong khối DÒNG n.
   * Dòng chưa có mã nào (danh sách trống) → bỏ qua bước bệnh phụ, chạy như cũ. */
  const BP_KEY = 'p104.benhphu.v1';
  const ICD_NAME = { 'I10': 'Tăng huyết áp', 'K76.9': 'Bệnh gan', 'E78.9': 'Rối loạn chuyển hóa lipid', 'N39.9': 'Rối loạn hệ tiết niệu',
    'M13.00': 'Viêm đa khớp', 'R10.1': 'Đau bụng trên', 'I20.9': 'Cơn đau thắt ngực', 'H81.1': 'Chóng mặt kịch phát lành tính',
    'J20.9': 'Viêm phế quản cấp', 'R73.9': 'Tăng đường huyết', 'E11.9': 'Đái tháo đường type 2',
    'E03.9': 'Suy giáp', 'J44.9': 'Bệnh phổi tắc nghẽn mạn tính' };
  const BP_DEF = {};
  PROFILES.forEach((p, n) => (p && p.popups || []).forEach((po) => ['steps', 'afterSteps'].forEach((k) => (po[k] || []).forEach((st) => {
    if (st.type === 'comboMulti' && st.bp && !BP_DEF[n]) BP_DEF[n] = (st.values || []).slice();
  }))));
  const bpAll = () => { try { return JSON.parse(GM_getValue(BP_KEY, '') || '{}') || {}; } catch (_) { return {}; } };
  function bpGet(n) {
    const v = bpAll()[n];
    if (v && Array.isArray(v.codes)) return { codes: v.codes, off: !!v.off };
    return { codes: (BP_DEF[n] || []).map((c) => ({ c, on: true })), off: false };
  }
  function bpSave(n, v) { const a = bpAll(); a[n] = v; GM_setValue(BP_KEY, JSON.stringify(a)); bpBadges(); }
  function bpReset(n) { const a = bpAll(); delete a[n]; GM_setValue(BP_KEY, JSON.stringify(a)); bpBadges(); }
  function bpValues(n) { const v = bpGet(n); return v.off ? [] : v.codes.filter((x) => x.on).map((x) => x.c); }
  function bpBadges() {   // "B3: n mã" cạnh tên dòng (ô do thanh Panel tạo, lưu ở window.__bpBadges)
    const b = window.__bpBadges || {};
    Object.keys(b).forEach((n) => { if (!(n in BP_DEF)) return; const k = bpValues(+n).length; b[n].textContent = k ? 'B3: ' + k + ' mã' : ''; });
  }
  let menuIdx = -1;
  function renderBp(n) {
    const box = menu.querySelector('#hisad-e-bp');
    box.innerHTML = '';
    if (!(n in BP_DEF)) { box.style.display = 'none'; return; }
    box.style.display = 'block';
    const v = bpGet(n);
    const el = (tag, css, txt) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; };
    box.appendChild(el('div', 'font-weight:bold', '🩺 Bệnh phụ (B3) – ' + PROFILES[n].name));
    const offL = el('label', 'display:block;cursor:pointer'); const off = el('input'); off.type = 'checkbox'; off.checked = v.off;
    off.onchange = () => { v.off = off.checked; bpSave(n, v); renderBp(n); };
    offL.append(off, ' Không nhập bệnh phụ'); box.appendChild(offL);
    const list = el('div', 'max-height:170px;overflow-y:auto;border:1px solid #d50000;background:#fffde7;padding:2px 4px;margin:2px 0;' + (v.off ? 'opacity:.45' : ''));
    if (!v.codes.length) list.appendChild(el('div', 'color:#795548', '(trống – bước bệnh phụ bỏ qua, chạy như cũ)'));
    v.codes.forEach((x, i) => {
      const row = el('div', 'display:flex;align-items:center;gap:4px');
      const cb = el('input'); cb.type = 'checkbox'; cb.checked = x.on; cb.disabled = v.off;
      cb.onchange = () => { x.on = cb.checked; bpSave(n, v); };
      const lb = el('span', 'flex:1;cursor:pointer', x.c + (ICD_NAME[x.c] ? ' – ' + ICD_NAME[x.c] : ''));
      lb.onclick = () => { if (!cb.disabled) { cb.checked = !cb.checked; cb.onchange(); } };
      const del = el('span', 'cursor:pointer;font-weight:bold;padding:0 4px', '✖'); del.title = 'Xoá mã ' + x.c;
      del.onclick = () => { v.codes.splice(i, 1); bpSave(n, v); renderBp(n); log('Bệnh phụ ' + PROFILES[n].name + ': xoá ' + x.c); };
      row.append(cb, lb, del); list.appendChild(row);
    });
    box.appendChild(list);
    const add = el('div', 'display:flex;gap:4px');
    const inp = el('input', 'flex:1;min-width:0;box-sizing:border-box;background:#fffde7;color:#d50000;border:1px solid #d50000;padding:2px 4px;font-weight:bold');
    inp.placeholder = 'Mã ICD, ví dụ I10, E78.9';
    const go = () => {
      const have = new Set(v.codes.map((x) => x.c.toUpperCase()));
      const neu = inp.value.split(/[,;\s]+/).map((c) => c.trim().toUpperCase()).filter((c) => c && /^[A-Z]\d{2}(\.\d{1,2})?$/.test(c));
      const bad = inp.value.split(/[,;\s]+/).map((c) => c.trim()).filter((c) => c && !/^[A-Za-z]\d{2}(\.\d{1,2})?$/.test(c));
      neu.forEach((c) => { if (!have.has(c)) { v.codes.push({ c, on: true }); have.add(c); } });
      bpSave(n, v); renderBp(n);
      if (bad.length) log('⚠ Bệnh phụ: bỏ qua mã không đúng dạng ICD: ' + bad.join(', '));
      if (neu.length) log('Bệnh phụ ' + PROFILES[n].name + ': thêm ' + neu.join(', '));
    };
    inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    const bAdd = el('button', btnCss(), 'Thêm'); bAdd.onclick = go;
    add.append(inp, bAdd); box.appendChild(add);
    // 1.1.0: bỏ nút ↺ Mặc định – mặc định luôn là lựa chọn lần trước (giống mục Chỉ định CLS)

  }
  /* ===== P105 1.1.0: chuyển từ P104 2.0.8 – Chỉ định CLS theo cài đặt (B9), 300 dòng/trang, menu con Ký số ===== */
  /* ===== 2.0.2: CHỈ ĐỊNH CLS (B9) – thay Phiếu mẫu =====
   * Cài đặt riêng từng dòng (chuột phải lên tên dòng): tick dịch vụ cần chỉ định, chỉ hiện TÊN.
   * Tick / bỏ tick là lưu ngay; lần sau mở ra = lựa chọn lần trước.
   * P105 1.1.0: lần đầu chưa lưu = chưa tick gì → chạy sẽ dừng ✖ và nhắc tick ở cài đặt.
   * Thêm dịch vụ mới: thêm 1 dòng vào CLS_LIST (mã HIS + tên). Đầu mã XETNGHIEM → tab Xét nghiệm (F6), CDHA → tab CĐHA (F7),
   * PTTT → thẻ PTTT (0.1.3, tự dò thẻ theo chữ PTTT / Phẫu thuật / Thủ thuật / Chuyên khoa). */
  const CLS_LIST = [
    ['XETNGHIEM100', 'Đo hoạt độ AST (GOT) [Máu]'],
    ['XETNGHIEM98',  'Đo hoạt độ ALT (GPT) [Máu]'],
    ['XETNGHIEM88',  'Định lượng Glucose [Máu]'],
    ['XETNGHIEM96',  'Định lượng Urê máu [Máu]'],
    ['XETNGHIEM75',  'Định lượng Acid Uric [Máu]'],
    ['XETNGHIEM82',  'Định lượng Cholesterol toàn phần (máu)'],
    ['XETNGHIEM90',  'Định lượng HDL-C [Máu]'],
    ['XETNGHIEM95',  'Định lượng Triglycerid (máu) [Máu]'],
    ['XETNGHIEM83',  'Định lượng Creatinin (máu)'],
    ['XETNGHIEM91',  'Định lượng LDL-C [Máu]'],
    ['XETNGHIEM108', 'Điện giải đồ (Na, K, Cl) [Máu]'],   // 2.0.8
    ['XETNGHIEM89',  'Định lượng HbA1c [Máu]'],
    ['XETNGHIEM114', 'Định lượng FT3 (Free Triiodothyronine) [Máu]'],
    ['XETNGHIEM60',  'Định lượng FT4 (Free Thyroxine) [Máu]'],
    ['XETNGHIEM58',  'Định lượng TSH (Thyroid Stimulating hormone) [Máu]'],
    ['XETNGHIEM33',  'Tổng phân tích tế bào máu ngoại vi (bằng máy đếm laser)'],   // 1.1.5
    ['XETNGHIEM55',  'Tổng phân tích nước tiểu (Bằng máy tự động)'],   // 1.1.5
    // 0.1.1: Xét nghiệm theo hợp đồng
    ['XETNGHIEM49',  'Tổng phân tích tế bào máu ngoại vi (bằng máy đếm laser) (Theo Hợp Đồng)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM53',  'Tổng phân tích nước tiểu (Bằng máy tự động) (Theo Hợp Đồng)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM71',  'Đo hoạt độ AST (GOT) [Máu] (Theo hợp đồng)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM67',  'Đo hoạt độ ALT (GPT) [Máu] (Theo hợp đồng)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM72',  'Định lượng Triglycerid (máu) [Máu] (Theo hợp đồng)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM68',  'Định lượng Cholesterol toàn phần (máu) (Theo hợp đồng)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM900', 'Định lượng HDL-C (High density lipoprotein Cholesterol) [Máu](Theo HĐ)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM901', 'Định lượng LDL-C (Low density lipoprotein Cholesterol) [Máu](TheoHĐ)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM74',  'Định lượng Glucose [Máu] (Theo hợp dồng)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM69',  'Đo hoạt độ GGT (Gama Glutamyl Transferase) [Máu] (Theo hợp đồng', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM64',  'Định lượng Creatinin (máu) (Theo hợp đồng)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM65',  'Định lượng Urê máu [Máu] (Theo hợp đồng)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM70',  'Định lượng Acid Uric [Máu] (Theo hợp đồng)', 'Xét nghiệm theo hợp đồng'],
    // 0.1.1: Xét Nghiệm Lái Xe (hợp đồng)
    ['XETNGHIEM184', 'Định tính codein (test nhanh)[theo hợp đồng]', 'Xét Nghiệm Lái Xe'],
    ['XETNGHIEM195', 'Định tính Amphetamin (test nhanh) [niệu](hợp đồng)', 'Xét Nghiệm Lái Xe'],
    ['XETNGHIEM266', 'Định tính Heroin (test nhanh) (niệu) theo hợp đồng', 'Xét Nghiệm Lái Xe'],
    ['XETNGHIEM144', 'Định tính Morphin (test nhanh) [niệu][theo hợp đồng]', 'Xét Nghiệm Lái Xe'],
    ['XETNGHIEM265', 'Định tính Marijuana (THC) (test nhanh)(hợp đồng)', 'Xét Nghiệm Lái Xe'],
    // 0.1.1: Nhóm Chất Gây Nghiện
    ['XETNGHIEM157', 'Định tính Marijuana (THC) (test nhanh)', 'Nhóm Chất Gây Nghiện'],
    ['XETNGHIEM156', 'Định tính Amphetamin (test nhanh) [niệu]', 'Nhóm Chất Gây Nghiện'],
    ['XETNGHIEM197', 'Định tính Morphin (test nhanh) [niệu]', 'Nhóm Chất Gây Nghiện'],
    ['XETNGHIEM158', 'Định tính codein (test nhanh)', 'Nhóm Chất Gây Nghiện'],
    ['XETNGHIEM500', 'Định tính Heroin (test nhanh) (niệu)', 'Nhóm Chất Gây Nghiện'],
    ['CDHA188',      'Siêu âm Doppler tim'],
    ['CDHA239',      'Siêu âm ổ bụng (gan mật, tụy, lách, thận, bàng quang)'],
    ['CDHA253',      'Điện tim thường'],
    ['CDHA263',      'Đo lưu huyết não'],
    ['CDHA9901',     '[NQ07] Chụp X-quang ngực thẳng [số hóa 2 phim] (không in phim)'],   // 1.1.6: thay CDHA10100
    ['CDHA228',      'Siêu âm tuyến giáp'],
    // 0.1.3: Phẫu thuật – thủ thuật (đầu mã PTTT → thẻ PTTT của popup Chỉ định dịch vụ)
    ['PTTT1428',     'Test giãn phế quản (broncho modilator test)'],
  ];
  const CLS_NAME = Object.fromEntries(CLS_LIST);
  const CLS_KEY = 'pk105.cls.v1';
  const CLS_COMMON = ['XETNGHIEM100', 'XETNGHIEM98', 'XETNGHIEM88', 'XETNGHIEM96', 'XETNGHIEM75', 'XETNGHIEM82', 'XETNGHIEM90', 'XETNGHIEM95', 'XETNGHIEM83', 'XETNGHIEM91'];
  const CLS_396K = ['XETNGHIEM33', 'XETNGHIEM96', 'XETNGHIEM83', 'XETNGHIEM88', 'XETNGHIEM55', 'XETNGHIEM100', 'XETNGHIEM98', 'CDHA9901'];   // 0.1.1: bộ 396K
  const clsGroup = (x) => x[2] || (/^CDHA/i.test(x[0]) ? 'CĐHA và TDCN' : /^PTTT/i.test(x[0]) ? 'Thủ thuật – TDCN' : 'Xét nghiệm');   // 0.1.1: nhóm hiển thị (0.1.3: + PTTT)
  const CLS_FIRST = {};   // P105 1.1.0: lần đầu chưa lưu = CHƯA TICK dịch vụ nào (tick 1 lần ở cài đặt)
  const CLS_ROWS = new Set();   // các lựa chọn có bước "cls"
  PROFILES.forEach((p, n) => (p && p.popups || []).forEach((po) => (po.afterSteps || []).forEach((st) => { if (st.type === 'cls') CLS_ROWS.add(n); })));
  const clsAll = () => { try { return JSON.parse(GM_getValue(CLS_KEY, '') || '{}') || {}; } catch (_) { return {}; } };
  function clsValues(n) {   // KHOA KHÁM BỆNH LẠNG GIANG: danh sách tick ở khung giữa (lượt đang chạy)
    const on = RUN_CLS || [];
    return CLS_LIST.map((x) => x[0]).filter((c) => on.includes(c)).concat(on.filter((c) => !CLS_NAME[c]));
  }
  function clsSave(n, codes) { const a = clsAll(); a[n] = codes; GM_setValue(CLS_KEY, JSON.stringify(a)); }
  function renderCls(n) {
    const box = menu.querySelector('#hisad-e-cls');
    box.innerHTML = '';
    if (!CLS_ROWS.has(n)) { box.style.display = 'none'; return; }
    box.style.display = 'block';
    const el = (tag, css, txt) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; };
    box.appendChild(el('div', 'font-weight:bold', '🧪 Chỉ định CLS (B9) – ' + PROFILES[n].name));
    const list = el('div', 'max-height:260px;overflow-y:auto;border:1px solid #d50000;background:#fffde7;padding:2px 4px;margin:2px 0');
    const cur = new Set(clsValues(n));
    const boxes = [];
    const save = () => { const codes = boxes.filter((b) => b.cb.checked).map((b) => b.c); clsSave(n, codes); };
    let lastGroup = '';
    CLS_LIST.forEach((x) => {
      const [c, name] = x, g = clsGroup(x);
      if (g !== lastGroup) { list.appendChild(el('div', 'font-weight:bold;border-bottom:1px solid #d50000;margin-top:3px', g)); lastGroup = g; }
      const row = el('label', 'display:flex;align-items:flex-start;gap:4px;cursor:pointer;font-weight:normal');
      const cb = el('input'); cb.type = 'checkbox'; cb.checked = cur.has(c); cb.style.marginTop = '2px';
      cb.onchange = save;
      row.append(cb, el('span', 'flex:1', name)); list.appendChild(row);
      boxes.push({ c, cb, g });
    });
    box.appendChild(list);
    const bar = el('div', '');
    const mk = (txt, fn) => { const b = el('button', btnCss() + ';margin-top:3px', txt); b.onclick = () => { fn(); save(); }; return b; };
    bar.append(mk('Chọn hết XN', () => boxes.forEach((b) => { if (b.g === 'Xét nghiệm') b.cb.checked = true; })),
               mk('Bỏ hết', () => boxes.forEach((b) => { b.cb.checked = false; })));
    box.appendChild(bar);
  }
  // Tìm dòng dịch vụ theo MÃ trong lưới đang hiện của popup chỉ định (ô có chữ đúng bằng mã)
  function findClsRow(doc, code) {
    const want = code.toUpperCase();
    for (const tr of doc.querySelectorAll('table.ui-jqgrid-btable tr.jqgrow, table[id^="grd"] > tbody > tr[id]')) {   // 2.0.5: nhận cả lưới không có class jqGrid chuẩn
      if (!visible(tr)) continue;
      for (const td of tr.children) if ((td.textContent || '').trim().toUpperCase() === want) return tr;
    }
    return null;
  }
  // 2.0.5: ô lọc "Mã dịch vụ" (gs_MADICHVU) nằm trong khung của từng lưới (2 lưới trùng ID ô lọc → lấy theo khung lưới)
  function gridFilterInput(doc, gridId) {
    const g = doc.getElementById(gridId);
    const box = g && (g.closest('.ui-jqgrid') || doc.getElementById('gbox_' + gridId));
    return box ? box.querySelector('input[id="gs_MADICHVU"], input[name="MADICHVU"]') : null;
  }
  async function filterGrid(doc, gridId, text) {
    const inp = gridFilterInput(doc, gridId);
    if (!inp) return false;
    if (inp.value === text) return true;
    inp.focus();
    setValue(inp, text);
    const w = inp.ownerDocument.defaultView;
    ['keydown', 'keypress', 'keyup'].forEach((ty) =>
      inp.dispatchEvent(new w.KeyboardEvent(ty, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true })));
    log('  🔎 lọc #' + gridId + ' theo mã: "' + text + '"');
    await sleep(600);
    return true;
  }
  // 2.0.6: lưới chia trang 20 dòng → chọn 300 dòng/trang ở ô dưới chân lưới (#pager_<lưới>_center … select)
  async function gridPageSize(doc, gridId, want) {
    const sel = doc.querySelector('#pager_' + gridId + '_center select') || doc.querySelector('#pager_' + gridId + ' select.ui-pg-selbox');
    if (!sel) { log('  ⚠ không thấy ô chọn số dòng/trang của lưới #' + gridId); return; }
    const opts = [...sel.options].map((o) => o.value);
    let v = opts.includes(String(want)) ? String(want) : opts.slice().sort((a, b) => Number(b) - Number(a))[0];
    if (!v) return;
    if (sel.value === v) { log('  lưới #' + gridId + ': đã là ' + v + ' dòng/trang'); return; }
    const before = doc.querySelectorAll('#' + gridId + ' tr.jqgrow').length;
    setValue(sel, v);   // jqGrid đổi số dòng/trang theo sự kiện change
    log('  lưới #' + gridId + ': chọn ' + v + ' dòng/trang' + (v !== String(want) ? ' (không có ' + want + ', lấy số lớn nhất)' : ''));
    try { await waitUntil(() => doc.querySelectorAll('#' + gridId + ' tr.jqgrow').length > before, 5000, 'lưới tải lại'); }
    catch (e) { if (stopFlag) throw e; }
    await sleep(300);
    log('  lưới #' + gridId + ': ' + doc.querySelectorAll('#' + gridId + ' tr.jqgrow').length + ' dòng');
  }
  // 2.0.7: bấm mục nằm trong menu con của thanh công cụ (vd Ký số → Tờ điều trị). Menu con chỉ hiện khi rê chuột qua
  //        tên nhóm → chờ mục CÓ trong trang (kể cả ẩn), giả lập rê chuột qua các tầng cha, rồi bấm.
  async function clickMenuItem(step) {
    const sel = step.selector;
    const el = await waitUntil(() => qsVisible(sel) || document.querySelector(sel), CONFIG.timeout * 2, sel);
    const w = el.ownerDocument.defaultView;
    const hover = (x) => ['pointerover', 'mouseover', 'mouseenter', 'pointermove', 'mousemove'].forEach((ty) =>
      x.dispatchEvent(new w.MouseEvent(ty, { bubbles: ty !== 'mouseenter', cancelable: true, view: w })));
    if (!qsVisible(sel)) {
      const chain = [];
      for (let p = el.parentElement; p && p !== el.ownerDocument.body; p = p.parentElement) {
        if (p.matches('li, .dropdown, .dropdown-submenu, .btn-group')) chain.unshift(p);
      }
      for (const p of chain) {
        hover(p);
        const a = p.querySelector(':scope > a, :scope > button');
        if (a) hover(a);
        if (p.classList.contains('dropdown-submenu') || p.classList.contains('dropdown')) p.classList.add('open');
        await sleep(150);
      }
      hover(el);
      try { await waitUntil(() => qsVisible(sel), 2000, sel + ' hiện ra'); } catch (e) { if (stopFlag) throw e; }
    }
    const vis = !!qsVisible(sel);
    const tgt = qsVisible(sel) || el;
    hover(tgt);
    clickEl(tgt);
    if (!vis) {   // vẫn ẩn → gọi thẳng lệnh bấm của trang (jQuery) cho chắc
      try { const $ = w.jQuery; if ($) $(tgt).trigger('click'); else tgt.click(); } catch (e) {}
    }
    log('  ✔ bấm ' + sel + (vis ? ' (đã mở menu con)' : ' (mục đang ẩn – bấm thẳng)') + ': "' + norm(tgt.textContent).slice(0, 40) + '"');
  }
  // 2.0.11 / P105 1.1.2: chuyển trang lưới jqGrid bằng nút ở chân lưới (first_/next_pager_<lưới>)
  function gridPageInfo(doc, gridId) {
    const inp = doc.querySelector('#pager_' + gridId + '_center input.ui-pg-input, #pager_' + gridId + ' input.ui-pg-input');
    const tot = doc.getElementById('sp_1_pager_' + gridId);
    return (inp ? inp.value : '?') + '/' + (tot ? tot.textContent.trim() : '?');
  }
  async function gridGoPage(doc, gridId, which) {   // which = 'first' | 'next'
    const icon = which === 'first' ? 'ui-icon-seek-first' : 'ui-icon-seek-next';
    let b = doc.getElementById(which + '_pager_' + gridId);
    if (!b) { const s = doc.querySelector('#pager_' + gridId + ' .' + icon); b = s ? (s.closest('td') || s) : null; }
    if (!b || b.classList.contains('ui-state-disabled')) return false;
    const sig = () => { const r = doc.querySelector('#' + gridId + ' tr.jqgrow'); return r ? r.id + '|' + (r.textContent || '').slice(0, 60) : ''; };
    const before = sig();
    clickEl(b);
    try { await waitUntil(() => sig() !== '' && sig() !== before, 6000, 'lưới #' + gridId + ' sang trang'); }
    catch (e) { if (stopFlag) throw e; log('  ⚠ lưới #' + gridId + ': bấm ' + (which === 'first' ? 'trang đầu' : 'trang sau') + ' nhưng lưới không đổi'); return false; }
    await sleep(300);
    return true;
  }
  async function findClsPaged(doc, gridId, code) {
    let tr = null;
    if (await gridGoPage(doc, gridId, 'first')) {
      log('  lưới #' + gridId + ': về trang đầu ' + gridPageInfo(doc, gridId));
      tr = findClsRow(doc, code); if (tr) return tr;
    }
    for (let k = 0; k < 30; k++) {
      if (!(await gridGoPage(doc, gridId, 'next'))) break;
      log('  lưới #' + gridId + ': sang trang ' + gridPageInfo(doc, gridId));
      tr = findClsRow(doc, code); if (tr) return tr;
    }
    return null;
  }
  // 0.1.3: thẻ PTTT trong popup Chỉ định dịch vụ – thử ID quen dùng, không có thì tìm thẻ theo chữ
  function PTTT_TAB(doc) {
    for (const s of ['#liPTTT > a', '#liPhauThuatThuThuat > a', '#liPhauThuat > a', '#liThuThuat > a', '#liChuyenKhoa > a']) {
      const e = doc.querySelector(s); if (e && visible(e)) return e;
    }
    const vn = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
    return [...doc.querySelectorAll('li > a, .nav a, [role=tab]')].find((a) => visible(a) && /pttt|phau thuat|thu thuat|chuyen khoa/.test(vn(a.textContent))) || null;
  }
  function pttGridId(doc) {
    const gs = [...doc.querySelectorAll('table.ui-jqgrid-btable[id]')].filter((t) => visible(t) && !/^(grdXetNghiem|grdCDHA)$/.test(t.id));
    const g = gs.find((t) => /PTTT|PHAUTHUAT|THUTHUAT|CHUYENKHOA/i.test(t.id)) || gs.find((t) => doc.getElementById('pager_' + t.id));
    return g ? g.id : null;
  }
  async function runCls(step) {    const n = activeIdx;
    const codes = clsValues(n);
    if (!codes.length) throw new Error('chưa tick dịch vụ CLS nào – tick ở mục 🧪 Chỉ định CLS của khung giữa rồi chạy lại');
    const doc = await popupDoc({ discovered: true });
    const groups = [['Xét nghiệm', '#liXetNghiem > a', codes.filter((c) => !/^(CDHA|PTTT)/i.test(c)), 'grdXetNghiem'],
                    ['CĐHA', '#liCDHA > a', codes.filter((c) => /^CDHA/i.test(c)), 'grdCDHA'],
                    ['PTTT', PTTT_TAB, codes.filter((c) => /^PTTT/i.test(c)), null]];   // 0.1.3: thẻ / lưới PTTT tự dò
    let ticked = 0, had = 0;
    for (let [gname, tabSel, list, gridId] of groups) {
      if (!list.length) continue;
      const tab = await waitUntil(() => (typeof tabSel === 'function' ? tabSel(doc) : qs(tabSel, doc)), CONFIG.timeout,
        'tab ' + gname + (typeof tabSel === 'function' ? ' (thẻ có chữ PTTT / Phẫu thuật / Thủ thuật / Chuyên khoa)' : ''));
      clickEl(tab);
      log('  tab ' + gname + ': chọn ' + list.length + ' dịch vụ' + (typeof tabSel === 'function' ? ' [thẻ "' + norm(tab.textContent).slice(0, 30) + '"' + (tab.closest('li') && tab.closest('li').id ? ' #' + tab.closest('li').id : '') + ']' : ''));
      await sleep(800);
      if (!gridId) { gridId = pttGridId(doc); log('  lưới ' + gname + ': ' + (gridId ? '#' + gridId : '(chưa nhận ra – tìm trên lưới đang hiện)')); }
      if (gridId) await gridPageSize(doc, gridId, 300);   // 2.0.6
      for (const code of list) {
        const name = CLS_NAME[code] || code;
        // 2.0.6: đã mở 300 dòng/trang → tìm thẳng theo mã (bỏ ô lọc của 2.0.5 – không có tác dụng)
        // 2.0.11 / P105 1.1.2: lưới hơn 300 dòng → không thấy ở trang đang hiện thì tìm qua các trang (về trang đầu, sang trang sau tới hết)
        let tr = findClsRow(doc, code);
        if (!tr) { try { tr = await waitUntil(() => findClsRow(doc, code), 3000, name); } catch (e) { if (stopFlag) throw e; } }
        if (!tr && gridId) tr = await findClsPaged(doc, gridId, code);
        if (!tr) {
          {
            const sel = gridId === 'grdCDHA' ? doc.getElementById('cboNHOMCDHAID') : gridId === 'grdXetNghiem' ? doc.getElementById('cboNHOMXETNGHIEMID') : null;   // ghi nhóm đang chọn để dò tiếp
            if (sel) log('  [dò] nhóm đang chọn: "' + (sel.selectedIndex >= 0 ? norm(sel.options[sel.selectedIndex].text) : '') + '" – các nhóm: ' + [...sel.options].map((o) => norm(o.text)).filter(Boolean).slice(0, 15).join(' | '));
            const rows = [...doc.querySelectorAll('#' + gridId + ' tr.jqgrow')].length;
            const ps = doc.querySelector('#pager_' + gridId + '_center select');
            throw new Error('không thấy "' + name + '" (' + code + ') trong lưới ' + gname + ' (lưới có ' + rows + ' dòng, ' + (ps ? ps.value : '?') + ' dòng/trang, đã tìm hết các trang)');
          }
        }
        // 2.0.4: HIS chọn dịch vụ khi BẤM 1 LẦN vào ô dịch vụ (ô mã) – không bấm ô tick, không bao giờ bấm lần 2
        const cb = tr.querySelector('input[type=checkbox]');
        const isSel = () => (cb && cb.checked) || tr.classList.contains('ui-state-highlight') || tr.getAttribute('aria-selected') === 'true';
        if (isSel()) { had++; log('  · đã có: ' + name); continue; }
        const codeCell = [...tr.children].find((td) => (td.textContent || '').trim().toUpperCase() === code.toUpperCase()) || tr;
        clickEl(codeCell);
        await sleep(800);   // chờ HIS xử lý xong rồi mới sang dịch vụ tiếp
        if (!isSel()) { log('  ⚠ đã bấm "' + name + '", chưa thấy dấu chọn – kiểm tra lại trên lưới'); ticked++; continue; }
        ticked++;
        log('  ☑ ' + name + '  [dòng ' + tr.id + ' – lưới #' + (tr.closest('table') || {}).id + ']');
      }

    }
    log('  ✔ B9 chỉ định CLS: đã bấm ' + ticked + (had ? ', đã có sẵn ' + had : '') + ' / ' + codes.length + ' dịch vụ');
  }
  // ---- Tạm dừng / chạy tiếp bằng phím vật lý ----
  let paused = false, pauseKey = '';
  const keyDocs = new WeakSet();
  function onResumeKey(e) {
    if (!paused && !userPause) return;
    const k = CONFIG.resumeKey;
    const own = pauseKey && pauseKey !== 'Ctrl' && (e.key === pauseKey || e.code === pauseKey);
    if (!own && e.key !== k && e.code !== k) return;
    e.preventDefault(); e.stopPropagation();
    const wasUser = userPause && !paused;
    paused = false; userPause = false;
    if (wasUser && running) setState('run');   // 0.1.1: chưa tới chỗ dừng mà đã chạy tiếp → trạng thái về "đang chạy"
  }
  // 1.0.2: BẤM NHANH Ctrl (nhấn rồi thả trong 0,4 giây, không kèm phím / chuột khác) = tạm dừng / chạy tiếp.
  //   Giữ Ctrl, Ctrl+V, Ctrl+C, Ctrl+bấm chuột… KHÔNG tính. Ctrl trái hay phải đều được.
  //   Đang ở bước tạm dừng cài sẵn (⏸) → bấm Ctrl = chạy tiếp (như F9).
  const CTRL_TAP_MS = 400;
  let ctrlTap = null;
  function ctrlToggle() {
    if (paused) { paused = false; log('  (Ctrl) chạy tiếp'); return; }
    if (userPause) { userPause = false; if (running) setState('run'); return; }   // 0.1.1
    if (running) { userPause = true; pauseKey = 'Ctrl'; setState('pause'); log('⏸ Ctrl: tạm dừng – bấm nhanh Ctrl lần nữa để chạy tiếp'); }   // 0.1.1: ô nổi chuyển cam ngay
  }
  function onKeyDown(e) {
    onResumeKey(e);
    if (e.key === 'Control') { if (!e.repeat) ctrlTap = { t: Date.now(), ok: true }; }
    else if (ctrlTap) ctrlTap.ok = false;
  }
  function onKeyUp(e) {
    if (e.key !== 'Control') return;
    const c = ctrlTap; ctrlTap = null;
    if (c && c.ok && Date.now() - c.t <= CTRL_TAP_MS) ctrlToggle();
  }
  function onMouseKey() { if (ctrlTap) ctrlTap.ok = false; }
  // Nghe phím ở trang chính và mọi popup (iframe) – con trỏ đang ở khung nào cũng nhận
  function attachKeys() {
    for (const d of allDocs()) {
      if (keyDocs.has(d)) continue;
      keyDocs.add(d);
      try {
        d.addEventListener('keydown', onKeyDown, true);
        d.addEventListener('keyup', onKeyUp, true);
        d.addEventListener('mousedown', onMouseKey, true);
      } catch (_) { /* bỏ qua */ }
    }
  }
  attachKeys();
  setInterval(attachKeys, 500);

  const logLines = [];   // log không hiện trên màn hình nữa; vẫn giữ để "Copy log" và xem trong Console (F12)
  let lastLogLine = '';

  // Trạng thái hiện trên nút: idle | run | ok | err
  let stateTimer = null;
  function pauseLabel() { const k = pauseKey || CONFIG.resumeKey; return k === 'Ctrl' ? 'Ctrl' : k + '/Ctrl'; }
  function setState(st) {
    clearTimeout(stateTimer);
    const map = { idle: ['', '#ffeb3b'], run: [' ⏳', '#c8e6c9'], ok: [' ✔', '#a5d6a7'],
                  err: [' ✖', '#ef9a9a'], pause: [' ⏸ ' + pauseLabel(), '#ffcc80'] };   // 0.1.1: chạy xanh lá mờ, dừng cam, lỗi đỏ
    const [suf, bg] = map[st] || map.idle;
    panel.querySelectorAll('.hisad-e-pbtn').forEach((el) => {
      const i = Number(el.dataset.i);
      const on = i === activeIdx && st !== 'idle';
      el.textContent = PROFILES[i].name + (on ? suf : '');
      el.style.background = on ? bg : '#ffeb3b';
      el.style.opacity = running && i !== activeIdx ? '0.5' : '1';
      el.style.cursor = running ? (i === activeIdx ? (st === 'pause' ? 'pointer' : 'progress') : 'not-allowed') : 'pointer';
    });
    try { HAD.emit('engine', { idx: activeIdx, st, key: pauseLabel(), running, name: PANEL_LABEL }); } catch (_) { /* bỏ qua */ }
    if (st === 'ok' || st === 'err') stateTimer = setTimeout(() => setState('idle'), st === 'ok' ? 3000 : 8000);
  }

  // Giữ nút trong màn hình (khi đổi cỡ cửa sổ / vị trí lưu cũ nằm ngoài)
  function clampBtn() {
    const maxL = Math.max(0, window.innerWidth - runBtn.offsetWidth);
    const maxT = Math.max(0, window.innerHeight - runBtn.offsetHeight);
    runBtn.style.left = Math.min(Math.max(0, runBtn.offsetLeft), maxL) + 'px';
    runBtn.style.top = Math.min(Math.max(0, runBtn.offsetTop), maxT) + 'px';
  }
  clampBtn();
  window.addEventListener('resize', () => { clampBtn(); if (menu.style.display !== 'none') placeMenu(); });

  // Bảng cài đặt hiện ngay dưới nút (không đủ chỗ thì hiện phía trên)
  function placeMenu() {
    const r = runBtn.getBoundingClientRect();
    const h = menu.offsetHeight || 180, w = menu.offsetWidth || 300;
    const top = r.bottom + 4 + h > window.innerHeight ? Math.max(0, r.top - 4 - h) : r.bottom + 4;
    menu.style.left = Math.max(0, Math.min(r.left, window.innerWidth - w)) + 'px';
    menu.style.top = top + 'px';
  }

  // Kéo thả: nhấn giữ chuột trái và di chuyển > 4px = kéo (không chạy); thả ra thì lưu vị trí
  let drag = null, suppressClick = false;
  runBtn.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, l: runBtn.offsetLeft, t: runBtn.offsetTop, moved: false };
    e.preventDefault();
  });
  document.addEventListener('mousemove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
    drag.moved = true;
    runBtn.style.left = (drag.l + dx) + 'px';
    runBtn.style.top = (drag.t + dy) + 'px';
    runBtn.style.cursor = 'move';
    if (menu.style.display !== 'none') placeMenu();
  });
  document.addEventListener('mouseup', () => {
    if (!drag) return;
    if (drag.moved) {
      clampBtn();
      GM_setValue('copd_pos', { left: runBtn.offsetLeft, top: runBtn.offsetTop });
      suppressClick = true;   // thả sau khi kéo thì không tính là bấm chạy
      runBtn.style.cursor = running ? 'progress' : 'pointer';
    }
    drag = null;
  });

  // Chuột trái lên 1 nút = chạy profile đó; chuột phải = bật/tắt bảng cài đặt
  runBtn.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (suppressClick) { suppressClick = false; return; }
    menu.style.display = 'none';
    const btn = e.target.closest && e.target.closest('.hisad-e-pbtn');
    if (!btn) return;                              // bấm vào tiêu đề: không chạy
    const i = Number(btn.dataset.i);
    if (paused) {                                  // đang tạm dừng: chỉ nút đang chạy mới chạy tiếp
      if (i === activeIdx) paused = false;
      else log('⚠ Đang tạm dừng ở "' + PROFILES[activeIdx].name + '" → bấm nút đó hoặc ' + (pauseKey || CONFIG.resumeKey) + ' để chạy tiếp');
      return;
    }
    if (running) { log('⚠ Đang chạy "' + PROFILES[activeIdx].name + '" – chờ xong hoặc bấm Dừng'); return; }
    activeIdx = i;
    PANEL_LABEL = PROFILES[i].name;
    CONFIG.popups = PROFILES[i].popups;
    CONFIG.print.enabled = !!PROFILES[i].print;   // chỉ nút có in tự động (Đơn thuốc huyết áp) mới bật móc in
    syncPrintAttr();
    log('▶ Chạy: ' + PROFILES[i].name + (PROFILES[i].print ? ' (tự in PDF: theo ô tick)' : ''));
    runAll().finally(() => { CONFIG.print.enabled = false; syncPrintAttr(); });
  });
  runBtn.addEventListener('contextmenu', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (menu.style.display === 'none') { menu.style.display = 'block'; placeMenu(); }
    else menu.style.display = 'none';
  });
  // Bấm ra ngoài thì đóng bảng cài đặt
  document.addEventListener('mousedown', (e) => {
    if (menu.style.display !== 'none' && !panel.contains(e.target)) menu.style.display = 'none';
  }, true);

  // Không cho phím gõ trong panel kích hoạt phím tắt của trang HIS
  panel.addEventListener('keydown', (e) => e.stopPropagation());

  // Ô tick "Tự in PDF": nhớ lựa chọn (mặc định BẬT)
  const autoPrintBox = panel.querySelector('#hisad-e-autoprint');
  autoPrintBox.checked = !!GM_getValue('autoprint_v1', true);
  autoPrintBox.onchange = () => {
    GM_setValue('autoprint_v1', autoPrintBox.checked);
    syncPrintAttr();
    log('Tự in PDF: ' + (autoPrintBox.checked ? 'BẬT' : 'TẮT'));
  };

  // Ô tick "Tự xác nhận ký CA": nhớ lựa chọn (mặc định BẬT: script tự bấm Xác nhận; bỏ tick nếu muốn tự xác nhận bằng tay)
  const autoSignBox = panel.querySelector('#hisad-e-autosign');
  autoSignBox.checked = !!GM_getValue('autosign_v2', true);
  autoSignBox.onchange = () => {
    GM_setValue('autosign_v2', autoSignBox.checked);
    log('Tự xác nhận ký CA: ' + (autoSignBox.checked ? 'BẬT' : 'TẮT'));
  };

  // Ô tick "Chặn tab onehealth2 khi ký CA" (1.0.2, đổi chữ 1.0.5): nhớ lựa chọn (mặc định BẬT)
  const blobBlockBox = panel.querySelector('#hisad-e-blobblock');
  blobBlockBox.checked = blobBlockAllowed();
  blobBlockBox.onchange = () => {
    GM_setValue('blobblock_v1', blobBlockBox.checked);
    if (!blobBlockBox.checked && blobBlockOn()) setBlobBlock(false);
    log('Chặn tab onehealth2 khi ký CA: ' + (blobBlockBox.checked ? 'BẬT' : 'TẮT'));
  };

  // ---- 3 ô nhập tay trên panel ----
  function panelVal(key) { return ''; }   // KHOA KHÁM BỆNH LẠNG GIANG: không còn 3 ô nhập tay – giá trị lấy từ khung giữa
  // Giá trị thực dùng cho 1 bước: ô panel (nếu có nhập) thay cho mặc định
  function effective(step) {
    if (step.panel) {
      const v = panelVal(step.panel);
      if (v) return { value: v, forced: true };
    }
    return { value: step.value, forced: false };
  }
  // Kiểm tra số nhập tay hợp lý trước khi chạy (chống gõ nhầm)
  function validatePanel() {
    const cn = panelVal('cannang'), hh = panelVal('hah'), hl = panelVal('hal');
    const isNum = (v) => /^\d+(\.\d+)?$/.test(v);
    const rules = [['Cân nặng', cn, 2, 300], ['HA trên', hh, 50, 300], ['HA dưới', hl, 30, 200]];
    for (const [name, v, min, max] of rules) {
      if (!v) continue;
      if (!isNum(v)) return name + ' phải là số';
      if (Number(v) < min || Number(v) > max) return name + ' ngoài khoảng hợp lý (' + min + '–' + max + ')';
    }
    if (hh && hl && Number(hh) <= Number(hl)) return 'HA trên phải lớn hơn HA dưới';
    return '';
  }
  // Xoá 3 ô sau khi điền xong để bệnh nhân sau không bị dùng nhầm số cũ
  function clearPanelInputs() {
    let had = false;
    ['cannang', 'hah', 'hal'].forEach((k) => {
      const e = panel.querySelector('#hisad-e-p-' + k);
      if (e && e.value) { had = true; e.value = ''; }
    });
    if (had) log('  đã xoá 3 ô nhập tay (tránh dùng nhầm cho bệnh nhân sau)');
  }
  function log(msg) {
    const t = new Date().toLocaleTimeString('vi-VN');
    lastLogLine = `[${t}] ${msg}`;
    logLines.push(lastLogLine);
    if (logLines.length > 3000) logLines.splice(0, 1000);
    runBtn.title = lastLogLine + '\n(Chuột trái: chạy • Chuột phải: cài đặt)';
    console.log('[' + SCRIPT_ID + ']', msg);
    try { HAD.emit('elog', msg); } catch (_) {}
  }


  /* =====================================================================
   *  THỰC THI
   * ===================================================================== */
  // ---- Ô mã bệnh dạng gợi ý (combo): gõ mã → chờ gợi ý → Enter để lấy tên bệnh ----
  function typeInto(el, value) {          // gõ mà KHÔNG blur/change để danh sách gợi ý không bị đóng
    const w = el.ownerDocument.defaultView;
    el.focus();
    Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set.call(el, value);
    el.dispatchEvent(new w.Event('input', { bubbles: true }));
    const last = value.slice(-1);
    ['keydown', 'keypress', 'keyup'].forEach((t) =>
      el.dispatchEvent(new w.KeyboardEvent(t, { key: last, bubbles: true, cancelable: true })));
  }
  function pressEnter(el) {
    const w = el.ownerDocument.defaultView;
    ['keydown', 'keypress', 'keyup'].forEach((t) =>
      el.dispatchEvent(new w.KeyboardEvent(t, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true })));
  }
  // Tìm dòng gợi ý (có chữ mã bệnh) đang hiện ngay bên dưới ô nhập
  function findSuggestion(el, code) {
    const r = el.getBoundingClientRect();
    const needle = code.toLowerCase();
    for (const n of el.ownerDocument.querySelectorAll('li, tr, td, a, div, span')) {
      if (n === el || n.contains(el) || !visible(n)) continue;
      const t = (n.textContent || '').trim();
      if (!t || t.length > 300 || !t.toLowerCase().includes(needle)) continue;
      const nr = n.getBoundingClientRect();
      if (nr.top >= r.bottom - 6 && nr.top - r.bottom < 400) return n;
    }
    return null;
  }

  function findSuggestionExact(el, code) {
    const r = el.getBoundingClientRect();
    const re = new RegExp('^\\s*' + code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![.\\d])', 'i');   // I10 khớp "I10 - Tăng…", "I10Tăng…"; không khớp I10.0, I100
    const near = (n) => { const nr = n.getBoundingClientRect(); return (nr.top >= r.bottom - 6 && nr.top - r.bottom < 400) || (nr.bottom <= r.top + 6 && r.top - nr.bottom < 400); };
    for (const sel of ['li', 'tr', 'a, td, div, span']) {
      for (const n of el.ownerDocument.querySelectorAll(sel)) {
        if (n === el || n.contains(el) || !visible(n)) continue;
        const t = (n.textContent || '').trim();
        if (!t || t.length > 300 || !re.test(t)) continue;
        if (near(n)) return n;
      }
    }
    return null;
  }
  function pressKey(el, key, keyCode) {
    const w = el.ownerDocument.defaultView;
    ['keydown', 'keypress', 'keyup'].forEach((t) =>
      el.dispatchEvent(new w.KeyboardEvent(t, { key, code: key, keyCode, which: keyCode, bubbles: true, cancelable: true })));
  }
  async function runComboRobust(step, el, nameEl, hidEl, oldCode, oldName, want) {
    const ok = () => {
      const code = String(el.value || '').trim().toLowerCase(), w = want.toLowerCase();
      const hidOk = hidEl && hidEl.value.trim().toLowerCase() === w;
      const nameOk = nameEl && nameEl.value.trim() && (nameEl.value !== oldName || oldCode.trim().toLowerCase() === w);
      return (code === w || hidOk) && (nameEl ? nameOk : true);
    };
    const tries = 1 + (step.retry == null ? 1 : step.retry);
    const methods = [
      ['Enter', async () => { pressEnter(el); }],
      ['↓ rồi Enter', async () => { pressKey(el, 'ArrowDown', 40); await sleep(250); pressEnter(el); }],
      ['bấm chuột vào gợi ý', async (sug) => { clickEl(sug); const a = sug.querySelector('a, td'); if (a) clickEl(a); }],
    ];
    for (let k = 1; k <= tries; k++) {
      for (const [mname, act] of methods) {
        if (k > 1 || mname !== 'Enter') { setValue(el, ''); await sleep(300); }
        typeInto(el, want);
        let sug = null;
        try { sug = await waitUntil(() => findSuggestionExact(el, want), step.suggestTimeout || 10000, 'gợi ý ' + want); }
        catch (e) { if (stopFlag) throw e; sug = null; }
        if (!sug) { log('  ⚠ lần ' + k + ': không thấy gợi ý đúng mã ' + want + ' (đã chờ ' + Math.round((step.suggestTimeout || 10000) / 1000) + ' giây)'); break; }
        log('  lần ' + k + ': thấy gợi ý "' + norm(sug.textContent).slice(0, 70) + '" → ' + mname);
        await act(sug);
        try { await waitUntil(ok, 3000, 'tên bệnh'); }
        catch (e) { if (stopFlag) throw e; log('  ⚠ ' + mname + ': tên bệnh chưa đổi'); continue; }
        log('  ✔ ' + step.selector + ': "' + oldCode + '" → "' + el.value + '"' +
            (nameEl ? ' | tên: "' + nameEl.value + '"' : '') + (hidEl ? ' | ' + step.hidSelector + '="' + hidEl.value + '"' : ''));
        if (step.mark) { el.style.outline = '2px solid #ff9800'; if (nameEl) nameEl.style.outline = '2px solid #ff9800'; }
        return;
      }
    }
    if (step.required) {
      el.style.outline = '3px solid #d50000';
      throw new Error('không nhập được ' + want + ' vào ' + (step.label ? step.label + ' ' : '') + step.selector + ' – nhập tay rồi chạy lại');
    }
    log('  ⚠ không nhập được ' + want + ' → khôi phục mã cũ "' + oldCode + '"');
    setValue(el, oldCode);
  }

  async function runCombo(step, scope) {
    const el = await waitUntil(() => qs(step.selector, scope), CONFIG.timeout, step.selector);
    if (el.ownerDocument === document) throw new Error('Ô ' + step.selector + ' nằm ở trang chủ, không phải popup');
    const nameEl = step.nameSelector ? qs(step.nameSelector, scope) : null;
    const hidEl = step.hidSelector ? qs(step.hidSelector, scope) : null;
    const oldCode = el.value, oldName = nameEl ? nameEl.value : '';
    const want = String(step.value).trim();

    if (oldCode.trim().toLowerCase() === want.toLowerCase() && (!nameEl || oldName.trim())) {
      log('  ' + step.selector + ' đã là ' + want + ', bỏ qua');
      return;
    }
    if (step.overwrite !== true && oldCode.trim() !== '') {
      log('  bỏ qua (đã có mã): ' + step.selector + ' = "' + oldCode + '"');
      return;
    }
    if (step.robust) return runComboRobust(step, el, nameEl, hidEl, oldCode, oldName, want);   // 1.1.1: nhập chắc chắn (từ P104)

    typeInto(el, want);
    log('  đã gõ mã ' + want + ', chờ tên bệnh xuất hiện…');
    let sug = null;
    try { sug = await waitUntil(() => findSuggestion(el, want), step.suggestTimeout || 5000, 'gợi ý ' + want); }
    catch (_) { sug = null; }
    if (!sug) {
      log('  ⚠ không thấy gợi ý cho ' + want + ' → khôi phục mã cũ "' + oldCode + '" (tránh lệch mã/tên)');
      setValue(el, oldCode);
      return;
    }
    log('  thấy gợi ý: "' + norm(sug.textContent).slice(0, 70) + '" → bấm Enter');
    pressEnter(el);

    try {
      await waitUntil(() =>
        (nameEl && nameEl.value.trim() && nameEl.value !== oldName) ||
        (hidEl && hidEl.value.trim().toLowerCase() === want.toLowerCase()), 3000, 'tên bệnh');
    } catch (_) {
      log('  ⚠ đã Enter nhưng tên bệnh chưa đổi → khôi phục mã cũ "' + oldCode + '"');
      setValue(el, oldCode);
      return;
    }
    log('  ✔ ' + step.selector + ': "' + oldCode + '" → "' + el.value + '"' +
        (nameEl ? ' | tên: "' + nameEl.value + '"' : '') +
        (hidEl ? ' | ' + step.hidSelector + '="' + hidEl.value + '"' : ''));
    if (step.mark) { el.style.outline = '2px solid #ff9800'; if (nameEl) nameEl.style.outline = '2px solid #ff9800'; }
  }

  // Lấy document của một popup khác (theo id / địa chỉ trang), chờ tải xong
  // Popup (iframe) vừa mở ra ở bước có discover: true gần nhất → dùng khi chưa biết ID cố định của popup
  let lastDiscovered = null;
  const discoveredAlive = () => (lastDiscovered && lastDiscovered.isConnected && visible(lastDiscovered) ? lastDiscovered : null);

  async function popupDoc(spec) {
    const name = spec.discovered ? 'vừa mở (bước dò trước)' : (spec.id || spec.srcMatch);
    const f = await waitUntil(() => (spec.discovered ? discoveredAlive() : findPopup(spec)), spec.timeout || CONFIG.timeout * 2, 'popup ' + name);
    if (f.tagName !== 'IFRAME') return f;
    return waitUntil(() => {
      const x = f.contentDocument;
      return x && x.readyState === 'complete' && x.body && x.body.querySelector('table, input, button') ? x : null;
    }, CONFIG.timeout * 2, 'nội dung popup ' + name);
  }

  let diagHen = 0;   // 0.1.14: bật / tắt cờ chẩn đoán cho đoạn móc trong trang
  function setDiag(on) {
    clearTimeout(diagHen);
    try { const r = document.documentElement; if (on) r.setAttribute('data-' + SCRIPT_NS + '-diag', '1'); else r.removeAttribute('data-' + SCRIPT_NS + '-diag'); } catch (_) {}
    if (on) { log('  🐞 bật ghi lỗi HIS (90 giây)'); diagHen = setTimeout(() => setDiag(false), 90000); }
  }
  async function runStep(step, popup) {
    // step.in = { id, srcMatch }: làm việc trong popup khác (không phải popup Khám)
    if (step.in) popup = await popupDoc(step.in);
    switch (step.type) {
      case 'click': {
        if (step.hoverMenu) { await clickMenuItem(step); break; }   // 1.1.0: mục nằm trong menu con (chỉ hiện khi rê chuột)
        const el = step.selector ? await waitUntil(() => (step.global ? qsVisible(step.selector) : qs(step.selector, popup)), CONFIG.timeout * (step.global ? 2 : 1), step.selector)
                                 : await waitUntil(() => byText(step.text, popup), CONFIG.timeout, step.text);
        clickEl(el);
        if (step.double) {   // nhấp đúp
          // Mặc định: 1 lần bấm (chọn dòng) + 1 sự kiện dblclick → trang chỉ nhận ĐÚNG 1 lần nhấp đúp.
          // (Bản cũ bấm 2 lần rồi mới dblclick: có trang tính 2 lần bấm nhanh là 1 nhấp đúp + dblclick là lần nữa
          //  → chọn mẫu 2 lần.) Muốn kiểu cũ: double: 'legacy'.
          if (step.double === 'legacy') clickEl(el);
          const w = el.ownerDocument.defaultView;
          el.dispatchEvent(new w.MouseEvent('dblclick', { bubbles: true, cancelable: true, detail: 2, view: w }));
          log('  nhấp đúp ' + (step.selector || step.text));
        }
        break;
      }
      case 'input':
      case 'select': {
        // KHOA KHÁM BỆNH LẠNG GIANG: step.optional = số ms chờ; không thấy ô thì bỏ qua (ví dụ Tiền sử bản thân/gia đình)
        const el = step.optional
          ? await waitUntil(() => qs(step.selector, popup), step.optional, step.label || step.selector).catch((e) => { if (stopFlag) throw e; return null; })
          : await waitUntil(() => qs(step.selector, popup), CONFIG.timeout, step.selector);
        if (!el) { log('  (không thấy ô ' + (step.label || step.selector) + ' trên popup → bỏ qua)'); break; }
        // MẶC ĐỊNH chỉ điền ô đang TRỐNG; muốn đè dữ liệu có sẵn thì khai báo overwrite: true
        const eff = effective(step);   // ô panel (nếu có nhập) thay cho giá trị mặc định
        if (!eff.forced && String(eff.value) === '') break;   // không có mặc định và không nhập ở panel → bỏ qua
        if (!eff.forced && step.overwrite !== true && String(el.value || '').trim() !== '') { log('  bỏ qua (đã có dữ liệu): ' + step.selector); break; }
        // Chốt chặn: ô phải nằm TRONG iframe popup, không phải trang chủ
        if (el.ownerDocument === document) throw new Error('Ô ' + step.selector + ' nằm ở trang chủ, không phải popup');
        const before = el.value;
        el.focus(); setValue(el, eff.value);
        await sleep(50);
        if (el.value !== String(eff.value)) {   // trang có thể xoá/ghi đè lại → điền lần nữa
          log('  ' + step.selector + ' bị ghi đè thành "' + el.value + '", điền lại');
          setValue(el, eff.value);
        }
        log('  ' + step.selector + ': "' + before + '" → "' + el.value + '"');
        if (step.mark) el.style.outline = '2px solid #ff9800';   // viền cam = giá trị mặc định, cần kiểm tra
        break;
      }
      case 'check': {
        const el = await waitUntil(() => qs(step.selector, popup), CONFIG.timeout, step.selector);
        if (el.checked !== !!step.value) clickEl(el); break;
      }
      case 'combo':    await runCombo(step, popup); break;
      case 'cls':      await runCls(step); break;   // 1.1.0: B9 chỉ định CLS theo danh sách tick ở cài đặt
      case 'comboMulti': {   // nhập NHIỀU mã ICD vào cùng 1 ô gợi ý (bệnh kèm theo): gõ mã → chờ gợi ý → Enter, lần lượt
        const vals = step.bp ? bpValues(activeIdx) : (step.values || []);   // 1.9.6: danh sách lấy từ cài đặt Bệnh phụ
        if (!vals.length) { log('  bệnh phụ: ' + (step.bp && bpGet(activeIdx).off ? 'đang tắt' : 'danh sách trống') + ' → bỏ qua'); break; }
        const el = await waitUntil(() => qs(step.selector, popup), CONFIG.timeout, step.selector);
        if (el.ownerDocument === document) throw new Error('Ô ' + step.selector + ' nằm ở trang chủ, không phải popup');
        const listText = () => {
          const l = step.listSelector ? qs(step.listSelector, popup) : null;
          return l ? String(l.value || l.textContent || '').toLowerCase() : '';
        };
        let ok = 0, skip = 0, fail = 0;
        for (const raw of vals) {
          if (stopFlag) throw new Error('Đã dừng');
          const code = String(raw).trim();
          if (listText().includes(code.toLowerCase())) { skip++; log('  ' + code + ': đã có trong danh sách, bỏ qua'); continue; }
          // 2.0.5: nhập chắc chắn – gợi ý đúng mã (trên/dưới ô, chờ 10 giây), lần lượt Enter → ↓ rồi Enter → bấm chuột,
          //        thử lại 1 lượt; vẫn không được → ⚠ bỏ qua mã này (bệnh phụ không dừng ✖)
          const got = () => el.value.trim().toLowerCase() !== code.toLowerCase() || listText().includes(code.toLowerCase());
          const methods = [
            ['Enter', async () => { pressEnter(el); }],
            ['↓ rồi Enter', async () => { pressKey(el, 'ArrowDown', 40); await sleep(250); pressEnter(el); }],
            ['bấm chuột vào gợi ý', async (sug) => { clickEl(sug); const a = sug.querySelector('a, td'); if (a) clickEl(a); }],
          ];
          let done = false;
          for (let k = 1; k <= 2 && !done; k++) {
            for (const [mname, act] of methods) {
              if (stopFlag) throw new Error('Đã dừng');
              setValue(el, ''); await sleep(250);
              typeInto(el, code);
              let sug = null;
              try { sug = await waitUntil(() => findSuggestionExact(el, code), step.suggestTimeout || 10000, 'gợi ý ' + code); }
              catch (e) { if (stopFlag) throw e; sug = null; }
              if (!sug) { log('  ⚠ ' + code + ' lần ' + k + ': không thấy gợi ý đúng mã'); break; }
              await act(sug);
              try { await waitUntil(got, 3000, 'nhận mã ' + code); }
              catch (e) { if (stopFlag) throw e; log('  ⚠ ' + code + ' lần ' + k + ': ' + mname + ' – ô chưa nhận'); continue; }
              ok++; done = true;
              log('  ✔ ' + code + ' (' + mname + '): "' + norm(sug.textContent).slice(0, 60) + '"');
              break;
            }
          }
          if (!done) {
            fail++;
            log('  ⚠ ' + code + ': không nhập được sau 2 lượt → xoá ô, bỏ qua mã này');
            setValue(el, '');
          }          await sleep(step.gap || 400);
        }
        log('  bệnh kèm theo: ' + ok + ' mã đã nhập, ' + skip + ' mã có sẵn, ' + fail + ' mã lỗi');
        break;
      }
      case 'pick': {   // chọn một lựa chọn trong ô danh sách <select>: khớp chữ trong match, không có thì lấy lựa chọn đầu tiên
        // Lựa chọn "thật" = bỏ dòng trống / "-- Chọn --" / giá trị -1
        const real = (o) => {
          const v = String(o.value).trim(), t = norm(o.textContent);
          return !o.disabled && v !== '' && v !== '-1' && t !== '' && !/^-*\s*(chọn|tất cả)/.test(t);
        };
        const el = await waitUntil(() => {   // chờ ô có danh sách (danh sách có thể nạp chậm)
          const x = qs(step.selector, popup);
          return x && x.tagName === 'SELECT' && [...x.options].some(real) ? x : null;
        }, step.timeout || 10000, step.selector + ' có danh sách lựa chọn');
        if (el.ownerDocument === document) throw new Error('Ô ' + step.selector + ' nằm ở trang chủ, không phải popup');
        const opts = [...el.options].filter(real);
        const wants = (step.match || []).map(norm);
        let target = null;
        for (const w of wants) {
          target = opts.find((o) => norm(o.textContent) === w) || opts.find((o) => norm(o.textContent).startsWith(w));
          if (target) break;
        }
        if (!target && wants.length) log('  (không thấy lựa chọn khớp "' + step.match[0] + '" → lấy lựa chọn đầu tiên)');
        target = target || opts[0];
        const cur = el.options[el.selectedIndex];
        if (cur === target) { log('  ' + step.selector + ' đã là "' + norm(target.textContent) + '", bỏ qua'); break; }
        const before = cur ? norm(cur.textContent) : '';
        el.focus();
        setValue(el, target.value);   // phát input/change/blur → HIS cập nhật ô mã đi kèm (nếu có)
        await sleep(150);
        if (el.value !== target.value) { log('  ' + step.selector + ' bị đổi lại, chọn lần nữa'); setValue(el, target.value); }
        log('  ' + step.selector + ': "' + before + '" → "' + norm(el.options[el.selectedIndex].textContent) + '"');
        if (step.mark) el.style.outline = '2px solid #ff9800';
        break;
      }
      case 'timeShift': {   // mở bảng chọn ngày giờ rồi cộng thêm N phút vào ô giờ
        const step0 = step;   // 0.1.10: bước gốc (để chạy lại B11 sau khi sửa đơn thiếu thuốc)
        // step.in → chỉ tìm trong popup đó (tránh trúng phần tử cùng selector ở khung khác)
        const findVis = (sel) => {
          if (!step.in) return qsVisible(sel);
          for (const x of popup.querySelectorAll(sel)) if (visible(x)) return x;   // 1.0.1: selector nhiều lựa chọn → lấy cái đang hiện
          return null;
        };
        let opener = null;
        if (step.open) {
          try { opener = await waitUntil(() => findVis(step.open), step.findTimeout || CONFIG.timeout * 2, step.open); }
          catch (e) { if (stopFlag || !step.fallbackPause) throw e; }
        }
        if (!opener) {   // chưa khai báo / không thấy ô giờ → tạm dừng để chỉnh tay
          if (!step.fallbackPause) throw new Error('bước timeShift chưa khai báo ô mở bảng giờ');
          log('  ⚠ ' + (step.open ? 'không thấy ' + step.open : 'chưa có mã ô giờ') + ' → tạm dừng để bạn chỉnh tay');
          await runStep({ type: 'pause', message: step.fallbackPause }, popup);
          break;
        }
        log('  bấm ' + step.open + ' (mở bảng chọn thời gian)');
        clickEl(opener);
        if (step.timeTab) {   // 0.1.13: bảng lịch có mục "Thời gian" phải bấm mới hiện ô giờ
          try {
            const tab = await waitUntil(() => findVis(step.timeTab) || qsVisible(step.timeTab), 4000, 'mục "Thời gian" trong bảng lịch');
            await sleep(200);
            if (!(findVis(step.timeInput) || qsVisible(step.timeInput))) { log('  bấm mục "Thời gian" của bảng lịch'); clickEl(tab); await sleep(300); }
          } catch (e) { if (stopFlag) throw e; log('  (không thấy mục "Thời gian" – tìm thẳng ô giờ)'); }
        }
        const timeInput = await waitUntil(() => findVis(step.timeInput) || qsVisible(step.timeInput), 5000, 'ô giờ trong bảng chọn thời gian');
        const old = String(timeInput.value || '').trim();
        const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(old);
        let h, mi, sec = null;
        // 1.0.4: giờ HIS. base "his" = giờ trong ô của bảng chọn (HIS đưa giờ HIS vào); "hisClock" = hisClockNow()
        let hisNow = null;
        if (step.base === 'max') {   // 0.1.10: lấy giờ MUỘN HƠN giữa giờ HIS có sẵn trong ô và giờ HIS tính được (giờ máy + độ lệch)
          hisNow = await hisClockNow();
          const sClock = hisNow.getHours() * 3600 + hisNow.getMinutes() * 60 + hisNow.getSeconds();
          const sO = m ? (+m[1]) * 3600 + (+m[2]) * 60 + (m[3] != null ? +m[3] : 0) : -1;
          if (m && !hisOffsetSaved()) hisOffsetLearn(+m[1], +m[2], m[3] != null ? +m[3] : null);   // 0.1.15: ghi nhớ độ lệch từ giờ HIS trong ô
          if (sO >= sClock) { h = +m[1]; mi = +m[2]; sec = m[3] != null ? +m[3] : null; log('  mốc = giờ trong ô ' + old + ' (muộn hơn giờ HIS tính được)'); }
          else {
            h = hisNow.getHours(); mi = hisNow.getMinutes(); sec = m && m[3] == null ? null : hisNow.getSeconds();
            log('  mốc = giờ HIS ' + String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0') + ':' + String(hisNow.getSeconds()).padStart(2, '0') + (m ? ' (muộn hơn giờ trong ô ' + old + ')' : ' (không đọc được giờ trong ô)'));
          }
        } else if (step.base === 'hisClock' || (step.base === 'his' && !m)) {
          hisNow = await hisClockNow();
          h = hisNow.getHours(); mi = hisNow.getMinutes();
          sec = m && m[3] != null ? hisNow.getSeconds() : (m ? null : hisNow.getSeconds());
        } else if (m) {
          h = +m[1]; mi = +m[2]; sec = m[3] != null ? +m[3] : null;
          if (step.base === 'his') { log('  dùng giờ HIS trong bảng chọn: ' + old); if (step.learn) hisOffsetLearn(h, mi, sec); }
        } else {
          hisNow = await hisClockNow(); h = hisNow.getHours(); mi = hisNow.getMinutes(); sec = hisNow.getSeconds();
          log('  (không đọc được giờ trong ô → dùng giờ HIS)');
        }
        // 1.9.6: cộng phút + giây (addSeconds); ô không có giây thì cộng noSecMinutes phút (nếu có khai báo)
        const p2 = (x) => String(x).padStart(2, '0');
        let out, addTxt;
        if (step.random) {   // 1.0.1: random từ giờ hiện tại + minAdd phút đến TRƯỚC mốc (caps: mốc đầu tiên có "before" > giờ hiện tại, cuối cùng là mốc mặc định)
          const R = step.random, n = hisNow || await hisClockNow();   // 1.0.4: giờ HIS
          const nowS = n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds();
          const toS = (x) => { const a = String(x).split(':'); return (+a[0]) * 3600 + (+a[1] || 0) * 60; };
          const capT = ((R.caps || []).find((c) => !c.before || nowS < toS(c.before)) || {}).cap;
          const withSec = m ? m[3] != null : true;                       // giữ kiểu có/không có giây như ô đang hiện
          let hi = capT ? toS(capT) - (withSec ? 1 : 60) : -1;            // "trước" mốc
          if (capT && R.maxAdd != null) hi = Math.min(hi, nowS + R.maxAdd * 60);   // 1.1.7: không quá giờ HIS + maxAdd phút
          let lo = nowS + (R.minAdd || 0) * 60;
          if (!withSec) lo = Math.ceil(lo / 60) * 60;
          if (!capT || lo > hi) {
            log('  ⚠ giờ hiện tại +' + (R.minAdd || 0) + ' phút đã chạm mốc ' + (capT || '?') + ' → KHÔNG đổi giờ, tạm dừng để bạn chỉnh tay');
            await runStep({ type: 'pause', message: step.fallbackPause || 'chỉnh giờ tay' }, popup);
            break;
          }
          const pick = withSec ? lo + Math.floor(Math.random() * (hi - lo + 1))
                               : (lo / 60 + Math.floor(Math.random() * (Math.floor(hi / 60) - lo / 60 + 1))) * 60;
          out = p2(Math.floor(pick / 3600)) + ':' + p2(Math.floor(pick / 60) % 60) + (withSec ? ':' + p2(pick % 60) : '');
          addTxt = 'random ' + p2(n.getHours()) + ':' + p2(n.getMinutes()) + ' +' + (R.minAdd || 0) +
                   (R.maxAdd != null ? '…+' + R.maxAdd : '') + ' phút, trước ' + capT;
        } else if (sec != null) {
          const tot = h * 3600 + mi * 60 + sec + (step.addMinutes || 0) * 60 + (step.addSeconds || 0);
          addTxt = (step.addMinutes || 0) + ' phút' + (step.addSeconds ? ' ' + step.addSeconds + ' giây' : '');
          if (tot >= 86400) { log('  ⚠ cộng ' + addTxt + ' sẽ qua nửa đêm → KHÔNG đổi giờ, bạn chỉnh tay'); break; }
          out = p2(Math.floor(tot / 3600)) + ':' + p2(Math.floor(tot / 60) % 60) + ':' + p2(tot % 60);
        } else {
          const addM = step.addSeconds && step.noSecMinutes != null ? step.noSecMinutes : (step.addMinutes || 0);
          addTxt = addM + ' phút' + (step.addSeconds && step.noSecMinutes != null ? ' (ô không có giây)' : '');
          const total = h * 60 + mi + addM;
          if (total >= 24 * 60) { log('  ⚠ cộng ' + addTxt + ' sẽ qua nửa đêm → KHÔNG đổi giờ, bạn chỉnh tay'); break; }
          out = p2(Math.floor(total / 60)) + ':' + p2(total % 60);
        }
        timeInput.focus();
        setValue(timeInput, out);
        timeInput.dispatchEvent(new (timeInput.ownerDocument.defaultView.KeyboardEvent)('keyup', { key: '0', bubbles: true }));
        await sleep(150);
        log('  giờ: "' + old + '" → "' + timeInput.value + '" (+' + addTxt + ')');
        const done = step.doneSelector ? qsVisible(step.doneSelector) : null;
        if (done) { clickEl(done); log('  bấm nút Xong của bảng chọn thời gian'); await sleep(200); }
        else if (step.doneSelector) { log('  (không thấy nút Xong; bảng chọn thời gian vẫn mở)'); }
        // 0.1.4: verifyNear = ô kết quả là ô nhập nằm cạnh nút mở bảng giờ (vd #spTG_DUNG → ô giờ dùng thuốc)
        const nearEl = step.verifyNear ? (() => {
          if (step.verifySel) {   // 0.1.7: ô giờ dùng thuốc theo ID (vd #txtTG_DUNG) – không đoán theo vị trí nữa
            const c = [...opener.ownerDocument.querySelectorAll(step.verifySel)].filter((e) => e.tagName === 'INPUT');
            const v = c.find((e) => visible(e)) || c[0];
            if (v) return v;
          }
          const box = opener.closest('.input-group, .input-append, td, div');
          const ins = box ? [...box.querySelectorAll('input:not([type=hidden]):not([type=checkbox])')] : [];
          let prev = opener.previousElementSibling;
          while (prev && prev.tagName !== 'INPUT') prev = prev.previousElementSibling;
          return prev || ins[0] || null;
        })() : null;
        if (step.verifyNear && !nearEl) log('  ⚠ không thấy ô giờ cạnh ' + step.open + ' để kiểm tra');
        if (step.verify || nearEl) {   // 1.0.1: ô kết quả (vd #txtTHOIGIANRAVIEN) phải có giờ mới, chưa có → tạm dừng
          await sleep(300);
          const vEl = nearEl || (step.in ? qs(step.verify, popup) : qs(step.verify));
          step = Object.assign({}, step, { verify: step.verify || ('ô cạnh ' + step.open + (vEl && vEl.id ? ' (#' + vEl.id + ')' : '')) });
          const got = vEl ? String(vEl.value || '').trim() : '';
          if (vEl) lastShift = { el: vEl, out, label: step.verify, at: Date.now(), step: step0 };   // 0.1.7: cho bước recheckTime (0.1.10: + bước gốc)
          if (vEl && got.includes(out.slice(0, 5))) log('  ✔ ' + step.verify + ' = "' + got + '"');
          else if (vEl && !vEl.disabled) {
            // 1.0.4: Xong không ăn → ghi thẳng giờ mới vào ô (giữ phần ngày đang có), kiểm tra lại
            log('  ⚠ ' + step.verify + ' chưa nhận giờ mới (đang "' + got + '", cần ' + out + ') → ghi thẳng vào ô');
            const tRe = /\d{1,2}:\d{2}(?::\d{2})?/;
            const keepSec = (tRe.exec(got) || [''])[0].split(':').length === 3;
            const t = keepSec ? (out.length === 5 ? out + ':00' : out) : out.slice(0, 5);
            let nv;
            if (tRe.test(got)) nv = got.replace(tRe, t);
            else { const d = hisNow || new Date(); nv = p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + t; }
            setValue(vEl, nv);
            try { const jq = vEl.ownerDocument.defaultView.jQuery; if (jq) jq(vEl).trigger('change'); } catch (_) { /* bỏ qua */ }
            await sleep(300);
            const got2 = String(vEl.value || '').trim();
            if (got2.includes(out.slice(0, 5))) log('  ✔ ghi thẳng: ' + step.verify + ' = "' + got2 + '"');
            else {
              log('  ⚠ ghi thẳng không được (đang "' + got2 + '") → tạm dừng để bạn chỉnh tay');
              await runStep({ type: 'pause', message: step.fallbackPause || ('kiểm tra ' + step.verify) }, popup);
            }
          } else {
            log('  ⚠ ' + step.verify + (vEl ? ' đang bị khoá' : ' không thấy') + ' → tạm dừng để bạn chỉnh tay');
            await runStep({ type: 'pause', message: step.fallbackPause || ('kiểm tra ' + step.verify) }, popup);
          }
        }
        break;
      }
      case 'saveSign': {   // Lưu & Ký CA: bấm nút; nếu chưa đăng nhập CA thì chờ bạn đăng nhập
        const btn = await waitUntil(() => qsVisible(step.selector), CONFIG.timeout * 2, step.selector);
        const frame = lastVisibleIframe(step.exclude);            // popup chứa nút (Chỉ Định Thuốc)
        const isLogin = () => {                                   // đang hiện khung đăng nhập CA?
          const m = step.loginMatch || [];
          return [...snapPopups()].some((n) => n.tagName === 'IFRAME' && m.some((x) => (n.getAttribute('src') || '').includes(x)));
        };
        log('  bấm ' + step.selector + ' (Lưu & Ký CA)');
        const before = snapPopups();
        log('  tự xác nhận ký CA: ' + (GM_getValue('autosign_v2', true) ? 'BẬT' : 'TẮT (bạn xác nhận tay)'));
        setDiag(true);   // 0.1.14: ghi lỗi JS / lệnh gửi máy chủ của HIS trong 90 giây
        clickEl(btn);
        const t0 = Date.now();
        let waitingLogin = false, lastConfirm = 0, confirms = 0, reported = false, warned = false;
        let caSeen = false, caGoneAt = 0, caGoneLogged = false, hisImAt = 0, dungMs = 0;   // 0.1.11: hisImAt = lúc chạy tiếp sau khi dừng vì HIS im lặng
        while (Date.now() - t0 - dungMs < (step.timeout || 300000)) {   // 0.1.11: thời gian tạm dừng không tính
          if (stopFlag) throw new Error('Đã dừng');
          await sleep(500);
          if (thieuThuoc.at > t0 && !caSeen) {   // 0.1.10: HIS không lưu vì thiếu thuốc → sau khi bạn sửa đơn và chạy tiếp
            if (userPause || paused) continue;
            log('  ↻ đơn đã sửa → chỉnh lại giờ dùng thuốc rồi bấm lại ' + step.selector);
            if (lastShift && lastShift.step && Date.now() - lastShift.at < 30 * 60 * 1000) await runStep(lastShift.step, popup);
            return await runStep(step, popup);
          }
          // Báo một lần các popup mới (popup CA) để biết ID thật
          if (!reported && Date.now() - t0 > 1800) {
            reported = true;
            const fresh = [...snapPopups()].filter((n) => !before.has(n));
            log('  🔎 popup mới sau khi bấm (' + fresh.length + '):');
            fresh.forEach((n) => log('     • ' + descPopup(n)));
          }
          // Chẩn đoán: popup CA đã hiện nhưng chưa thấy nút xác nhận → liệt kê ID một lần
          if (!warned && step.confirmIn && Date.now() - t0 > 5000) {
            const f = findPopup(step.confirmIn);
            const d = f && f.contentDocument;
            if (d && d.readyState === 'complete') {
              const el = d.querySelector(step.confirmSelector);
              if (!el || !visible(el)) {
                warned = true;
                log('  ⚠ popup CA đang hiện nhưng chưa thấy ' + step.confirmSelector + ' đang hiện; các ID trong popup CA:');
                [...d.querySelectorAll('input[id], button[id], a[id], select[id]')].slice(0, 60).forEach((e) =>
                  log('     ' + e.id + ' <' + e.tagName.toLowerCase() + '>' + (visible(e) ? '' : ' (ẩn)') +
                      ((e.tagName === 'BUTTON' || e.tagName === 'A') ? ' "' + norm(e.textContent).slice(0, 25) + '"' : '')));
              }
            }
          }
          // 0.1.2: điền Tài khoản CA nếu hộp ký CA đang trống
          if (step.confirmIn) { const fCa = findPopup(step.confirmIn); const dCa = fCa && fCa.contentDocument; if (dCa && dCa.readyState === 'complete') fillCaUser(dCa); }
          // Tự bấm nút xác nhận ký của popup CA (khi đã tick ở panel)
          if (GM_getValue('autosign_v2', true) && step.confirmSelector && confirms < (step.maxConfirm || 3) &&
              Date.now() - lastConfirm > 2500 && !isLogin()) {
            let c = null;
            if (step.confirmIn) {   // chỉ tìm nút trong đúng popup CA (tránh bấm nhầm nút cùng ID nơi khác)
              const f = findPopup(step.confirmIn);
              const d = f && f.contentDocument;
              const el = d && d.readyState === 'complete' ? d.querySelector(step.confirmSelector) : null;
              c = el && visible(el) ? el : null;
              // Chỉ bấm "Xác nhận" khi ô mật khẩu đã có nội dung (script không tự nhập mật khẩu)
              if (c && step.confirmNeeds) {
                const need = d.querySelector(step.confirmNeeds);
                if (need && !String(need.value || '').trim()) c = null;
              }
            } else {
              c = qsVisible(step.confirmSelector);
            }
            if (c) {
              log('  bấm ' + step.confirmSelector + ' (xác nhận ký)');
              clickEl(c);
              lastConfirm = Date.now(); confirms++;
              continue;
            }
          }
          if (isLogin()) {
            if (!waitingLogin) { waitingLogin = true; log('  ⏳ Chưa đăng nhập CA → chờ bạn đăng nhập (script không tự nhập mật khẩu/PIN)…'); }
            continue;
          }
          if (waitingLogin) { waitingLogin = false; log('  đã đăng nhập CA, chờ hoàn tất ký… (nếu hệ thống không tự ký, bạn bấm lại Lưu & Ký)'); }
          // Nhận biết "xong" chặt hơn: theo dõi popup CA hiện → đóng, rồi mới kết luận
          const caNow = !!(step.confirmIn && findPopup(step.confirmIn));
          if (caNow && !caSeen) { caSeen = true; log('  popup CA đã hiện'); }
          if (!caNow && caSeen && !caGoneLogged) { caGoneLogged = true; caGoneAt = Date.now(); log('  popup CA đã đóng'); }
          const dialogClosed = (frame && !visible(frame)) || !qsVisible(step.selector);
          let finishNote = '';
          if (step.doneAlert && lastAlert.at > t0 && step.doneAlert.some((x) => lastAlert.text.includes(norm(x)))) {
            await sleep(1000);
            finishNote = 'HIS báo "' + lastAlert.text + '" → lưu & ký xong';
          } else if (caSeen && !caNow && Date.now() - caGoneAt > 1500 && dialogClosed) {
            finishNote = 'popup CA và popup Chỉ Định Thuốc đã đóng (lưu & ký xong)';
          } else if (!caSeen && Date.now() - t0 > 6000 && dialogClosed) {
            finishNote = 'popup Chỉ Định Thuốc đã đóng nhưng KHÔNG thấy popup CA → hãy kiểm tra đơn đã ký chưa';
          } else if (!caSeen && !dialogClosed && !hisImAt && Date.now() - t0 > (step.noCaAfter || 15000) && !(lastAlert.at > t0)) {
            // 0.1.11: HIS không báo gì, không có CA, popup thuốc vẫn mở → KHÔNG đi tiếp B15 (dễ treo / thoát HIS), tạm dừng
            try {   // 0.1.14: chẩn đoán – nút còn khoá? hộp thoại / lớp che nào đang hiện?
              log('  🔎 nút ' + step.selector + ': ' + (btn.disabled || btn.classList.contains('disabled') ? 'ĐANG BỊ KHOÁ' : 'không khoá') + ' · chữ "' + String(btn.textContent || btn.value || '').trim().slice(0, 30) + '"');
              const hien = [];
              allDocs().forEach((d) => d.querySelectorAll('.jBox-wrapper, .modal, .ui-dialog, .alertify, .ajs-modal, .blockUI, .blockMsg, .loading, [id^="load_"], .bootbox, .swal2-container, [role=dialog]').forEach((x) => {
                if (visible(x)) hien.push((x.id ? '#' + x.id : x.className.toString().split(' ')[0]) + ': "' + String(x.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80) + '"');
              }));
              log('  🔎 đang hiện ' + hien.length + ' hộp / lớp che' + (hien.length ? ':' : ''));
              hien.slice(0, 12).forEach((t) => log('     • ' + t));
            } catch (_) {}
            log('  ⚠ HIS chưa trả lời sau ' + Math.round((step.noCaAfter || 15000) / 1000) + ' giây khi bấm ' + step.selector + ' (không thông báo, không popup CA, popup thuốc vẫn mở) → tạm dừng');
            log('  ⏸ kiểm tra đơn (HIS còn xử lý? cần bấm lại Lưu & Ký?) rồi bấm F9 / Ctrl để chạy tiếp');
            userPause = true; pauseKey = 'Ctrl'; setState('pause');
            const dungLuc = Date.now();
            await sleep(100);   // giữ ở đây tới khi bạn chạy tiếp
            hisImAt = Date.now(); dungMs += hisImAt - dungLuc;
            continue;
          } else if (hisImAt && !caSeen && Date.now() - hisImAt > 4000) {
            finishNote = 'đã chạy tiếp sau khi bạn kiểm tra' + (dialogClosed ? ' (popup thuốc đã đóng)' : ' (popup thuốc vẫn mở – hãy chắc đơn đã lưu)');
          } else if (!caSeen && !hisImAt && Date.now() - t0 > (step.noCaAfter || 15000)) {
            finishNote = 'không thấy popup CA sau ' + Math.round((step.noCaAfter || 15000) / 1000) + ' giây → hãy kiểm tra phiếu đã ký chưa';
          } else if (caSeen && !caNow && Date.now() - caGoneAt > 6000) {
            finishNote = 'popup CA đã đóng nhưng popup Chỉ Định Thuốc vẫn mở → hãy kiểm tra đã ký chưa';
          }
          if (finishNote) {
            log('  ✔ ' + step.selector + ': ' + finishNote);
            return;
          }
        }
        throw new Error('Hết thời gian chờ Lưu & Ký (kiểm tra bằng mắt đã ký xong chưa)');
      }
      case 'print': {   // B14: in các phiếu PDF đã giữ lại (hoặc chờ HIS mở phiếu)
        if (!printOn()) { log('  tự in PDF đang TẮT (ô tick trên panel) → bỏ qua'); break; }
        if (!heldPrints.length) {
          log('  chờ HIS mở phiếu in (tối đa ' + Math.round((step.timeout || 20000) / 1000) + ' giây)…');
          try { await waitUntil(() => heldPrints.length > 0, step.timeout || 20000, 'phiếu in'); }
          catch (e) {
            if (stopFlag) throw e;
            log('  ⚠ không thấy phiếu in nào → bỏ qua B14 (kiểm tra HIS có mở phiếu sau khi ký không)');
            checkHooks(true);
            break;
          }
        }
        await sleep(step.settle || 1500);   // chờ thêm phòng HIS mở nhiều phiếu liền nhau
        const n = heldPrints.length;
        log('  in ' + n + ' phiếu');
        while (heldPrints.length) enqueuePrint(heldPrints.shift());
        try {
          await waitUntil(() => !printBusy && !printQueue.length, 60000, 'in xong');
          log('  ✔ đã gửi lệnh in ' + n + ' phiếu');
        } catch (e) {
          if (stopFlag) throw e;
          log('  ⚠ in quá 60 giây chưa xong, đi tiếp');
        }
        break;
      }
      case 'settleWait': {   // 0.1.12: đóng hẳn bảng chọn giờ (bỏ con trỏ khỏi ô giờ) rồi chờ N giây
        for (const d of allDocs()) {
          try {
            const dp = d.getElementById('ui-datepicker-div');
            if (dp && visible(dp)) { const c = dp.querySelector('.ui-datepicker-close'); if (c) clickEl(c); }
            const a = d.activeElement;
            if (a && a !== d.body && /INPUT|TEXTAREA/.test(a.tagName)) { a.dispatchEvent(new d.defaultView.Event('change', { bubbles: true })); a.blur(); }
          } catch (_) {}
        }
        log('  đã đóng bảng chọn giờ · ⏳ chờ ' + Math.round((step.ms || 5000) / 1000) + ' giây trước khi Lưu & Ký');
        await waitMs(step.ms || 5000);
        break;
      }
      case 'recheckTime': {   // 0.1.7: ngay trước Lưu & Ký – giờ dùng thuốc còn đúng giờ đã chỉnh không; HIS đổi lại → ghi lại
        const L = lastShift;
        if (!L || !L.el || Date.now() - L.at > 30 * 60 * 1000) { log('  (chưa có giờ đã chỉnh ở B11 để kiểm tra)'); break; }
        if (!L.el.isConnected) { log('  ⚠ ô giờ dùng thuốc không còn trên trang – kiểm tra bằng mắt'); break; }
        const got = String(L.el.value || '').trim();
        if (got.includes(L.out.slice(0, 5))) { log('  ✔ giờ dùng thuốc vẫn đúng: "' + got + '"'); break; }
        const tRe = /\d{1,2}:\d{2}(?::\d{2})?/;
        const keepSec = (tRe.exec(got) || [''])[0].split(':').length === 3;
        const t = keepSec ? (L.out.length === 5 ? L.out + ':00' : L.out) : L.out.slice(0, 5);
        log('  ⚠ HIS đã đổi giờ dùng thuốc thành "' + got + '" → ghi lại ' + t);
        if (tRe.test(got)) {
          setValue(L.el, got.replace(tRe, t));
          try { const jq = L.el.ownerDocument.defaultView.jQuery; if (jq) jq(L.el).trigger('change'); } catch (_) { /* bỏ qua */ }
          await sleep(300);
        }
        const got2 = String(L.el.value || '').trim();
        if (got2.includes(L.out.slice(0, 5))) log('  ✔ giờ dùng thuốc = "' + got2 + '"');
        else { log('  ⚠ chưa ghi lại được (đang "' + got2 + '") → tạm dừng'); await runStep({ type: 'pause', message: 'chỉnh giờ dùng thuốc rồi bấm F9 / Ctrl để Lưu & Ký' }, popup); }
        break;
      }
      case 'autoConfirm': {   // 0.1.2: bật / tắt bộ tự bấm OK (alertify) trong lượt đang chạy
        if (step.on) { startAutoConfirm(); log('  bật tự bấm OK'); }
        else { stopAutoConfirm(); log('  ⛔ tắt tự bấm OK (từ đây script không tự bấm OK thông báo của HIS)'); }
        break;
      }
      case 'confirm': {   // chờ hộp thoại alertify hiện rồi bấm OK (nếu bộ tự bấm đã bấm trước thì coi như xong)
        if (step.noClick && step.askClick) {   // 0.1.2: (Kiểu 4) xử lý từng thông báo sau khi bấm Lưu
          const tEnd = Date.now() + (step.timeout || 20000);
          let lastAsk = '';
          while (Date.now() < tEnd) {
            if (stopFlag) throw new Error('Đã dừng');
            const b = visibleConfirm(step.selector || CONFIG.confirmSelector);
            if (!b) { await sleep(200); continue; }
            const t = alertText();
            if (/thanh cong|thành công|đã lưu|da luu/.test(t)) {
              log('  ✔ HIS báo: "' + t + '" – đã lưu. Bạn tự bấm OK và đóng phiếu.');
              return;
            }
            if (/có muốn|co muon|chắc chắn|chac chan|xác nhận|xac nhan|đồng ý|dong y|tiếp tục|tiep tuc|\?/.test(t)) {
              if (t !== lastAsk) { lastAsk = t; log('  HIS hỏi: "' + t + '" → bấm OK'); clickEl(b); await sleep(600); }
              else await sleep(300);
              continue;
            }
            log('  ⚠ HIS báo: "' + (t || '(không đọc được chữ)') + '" – CHƯA thấy lưu thành công');
            if (step.errPause) {
              await runStep({ type: 'pause', message: 'đọc thông báo HIS, sửa phiếu rồi tự bấm Lưu – xong bấm F9 / Ctrl (script không bấm gì thêm)' }, popup);
            }
            return;
          }
          log('  ⚠ ' + Math.round((step.timeout || 20000) / 1000) + ' giây chưa thấy HIS báo lưu – kiểm tra lại Phiếu Khám Bệnh (chưa lưu thì tự bấm Lưu)');
          return;
        }
        const t0 = Date.now();
        let b = null;
        try {
          await waitUntil(() => {
            if (lastAutoConfirmAt >= t0) return true;
            b = visibleConfirm(step.selector || CONFIG.confirmSelector);
            return !!b;
          }, step.timeout || 8000, 'hộp thoại xác nhận');
        } catch (e) {
          if (stopFlag) throw e;
          log('  ' + (step.noClick ? '⚠ chưa thấy thông báo lưu trong ' + Math.round((step.timeout || 8000) / 1000) + ' giây – kiểm tra lại phiếu' : 'không thấy hộp thoại xác nhận trong ' + Math.round((step.timeout || 8000) / 1000) + ' giây → đi tiếp'));
          break;
        }
        if (step.noClick) {   // chỉ CHỜ HIS báo lưu xong, KHÔNG bấm OK (bạn tự bấm)
          if (!b) log('  ✔ đã có thông báo lưu (bộ tự xác nhận đã bấm OK)');
          else log('  ✔ HIS đã hiện thông báo lưu: "' + norm((b.closest('.alertify, .ajs-dialog, .ajs-modal, [role=dialog]') || b.parentElement || b).textContent).slice(0, 80) + '" – bạn tự bấm OK và đóng phiếu');
          break;
        }
        if (b && visible(b)) {
          log('  bấm ' + (step.selector || CONFIG.confirmSelector) + (alertText() ? ': "' + alertText() + '"' : ''));
          clickEl(b);
          lastAutoConfirmAt = Date.now();
        } else {
          log('  ✔ hộp thoại xác nhận đã được tự bấm OK');
        }
        await sleep(300);
        break;
      }
      case 'closePopup': {   // bấm nút X (jBox) của khung chứa popup rồi chờ popup đóng
        const spec = step.popup;
        const f = findPopup(spec);
        if (!f) { log('  popup ' + (spec.id || spec.srcMatch) + ' đã đóng sẵn, bỏ qua'); break; }
        const box = f.closest('.jBox-wrapper, [id^="jBoxID"]');
        let btn = box ? box.querySelector('.jBox-closeButton') : null;
        if (btn && !visible(btn)) btn = null;
        if (!btn && step.fallback) { btn = qsVisible(step.fallback); if (btn) log('  (dùng selector dự phòng ' + step.fallback + ')'); }
        if (!btn) throw new Error('không thấy nút đóng (X) của popup ' + (spec.id || spec.srcMatch));
        log('  bấm nút X đóng popup' + (box && box.id ? ' #' + box.id : ''));
        clickEl(btn);
        try {
          await waitUntil(() => !findPopup(spec), step.timeout || 6000, 'popup đóng');
          log('  ✔ popup ' + (spec.id || spec.srcMatch) + ' đã đóng');
        } catch (e) {
          if (stopFlag) throw e;
          log('  ⚠ đã bấm X nhưng popup chưa đóng (có thể đang có hộp thoại hỏi) → kiểm tra bằng mắt');
        }
        break;
      }
      case 'closeCa': {   // 1.1.4 (như P104 2.0.13): đóng khung CA còn nằm trên trang HIS sau khi ký (tìm khung chứa nút Ký rồi bấm X của khung)
        const closeOf = (n) => {   // nút X của khung (jBox / jQuery UI dialog / bootstrap modal) bọc phần tử n
          for (let el = n; el; ) {
            const box = el.closest && el.closest('.jBox-wrapper, [id^="jBoxID"], .ui-dialog, .modal');
            if (box) {
              const b = [...box.querySelectorAll('.jBox-closeButton, .ui-dialog-titlebar-close, [data-dismiss="modal"], .modal-header .close')].find(visible);
              if (b) return b;
            }
            let fe = null; try { fe = el.ownerDocument.defaultView.frameElement; } catch (_) {}
            el = fe;   // không thấy trong tài liệu này → lên khung iframe chứa nó
          }
          return null;
        };
        const find = () => {
          for (const d of allDocs()) {
            const k = d.querySelector(step.selector || '#btnKyCa');
            if (k) { const b = closeOf(k); if (b) return b; }
          }
          const f = findPopup({ id: 'divCALOGINifmView', srcMatch: 'CA_LOGIN_FORM' });
          return f ? closeOf(f) : null;
        };
        let btn = null;
        try { btn = await waitUntil(find, step.timeout || 3000, 'khung CA'); } catch (e) { if (stopFlag) throw e; }
        if (!btn) { log('  khung CA đã đóng sẵn (hoặc không thấy nút X) → bỏ qua'); break; }
        log('  bấm nút X đóng khung CA');
        clickEl(btn);
        await sleep(800);
        if (find()) log('  ⚠ đã bấm X nhưng khung CA vẫn còn → kiểm tra bằng mắt');
        else log('  ✔ đã đóng khung CA');
        break;
      }
      case 'caSign': {   // bản 1.4.0: bấm nút xác nhận ký trên popup CA – CHỈ 1 LẦN, không tự nhập mật khẩu/PIN
        const t0 = Date.now(), lim = step.timeout || 300000;
        let told = false;
        while (true) {
          if (stopFlag) throw new Error('Đã dừng');
          if (Date.now() - t0 > lim) throw new Error('quá ' + Math.round(lim / 1000) + ' giây chưa ký được (' + step.selector + ')');
          const btn = qsVisible(step.selector);
          if (btn) {
            const d = btn.ownerDocument;
            fillCaUser(d);   // 0.1.2
            const emptyPwd = [...d.querySelectorAll('input[type=password]')].some((p) => visible(p) && !String(p.value || '').trim());
            if (!emptyPwd) {
              log('  bấm ' + step.selector + ' (xác nhận ký CA)');
              clickEl(btn);
              break;
            }
            if (!told) { told = true; log('  ⏳ popup CA cần mật khẩu/PIN → anh nhập tay, script sẽ tự bấm ' + step.selector + ' khi ô đã có nội dung'); }
          }
          await sleep(200);
        }
        await sleep(500);
        break;
      }
      case 'pause': {   // tạm dừng, chờ bạn bấm phím resumeKey (hoặc bấm nút COPD) để chạy tiếp
        const key = step.key || CONFIG.resumeKey;
        pauseKey = key; paused = true;
        setState('pause');
        log('  ⏸ TẠM DỪNG' + (step.message ? ': ' + step.message : '') + ' → bấm phím ' + key + ' hoặc bấm nhanh Ctrl (hoặc bấm nút ' + PANEL_LABEL + ') để chạy tiếp');
        try {
          while (paused) {
            if (stopFlag) throw new Error('Đã dừng');
            await sleep(100);
          }
        } finally { paused = false; }
        setState('run');
        log('  ▶ chạy tiếp');
        break;
      }
      case 'waitClosed':   // chờ một popup đóng lại (discovered: true = popup vừa mở ở bước dò trước)
        if (step.discovered) {
          await waitUntil(() => !discoveredAlive(), step.timeout || 10000, 'popup vừa mở đóng lại (nhấp đúp có thể chưa được nhận)');
          log('  ✔ popup vừa mở đã đóng');
          break;
        }
        await waitUntil(() => !findPopup({ id: step.id || '', srcMatch: step.srcMatch }), step.timeout || 10000,
          'popup ' + (step.id || step.srcMatch) + ' đóng (nhấp đúp có thể chưa được nhận)');
        log('  ✔ popup ' + (step.id || step.srcMatch) + ' đã đóng');
        break;
      case 'dump': {   // liệt kê ID các ô/nút trong một popup khác ra log (để biết ID khi viết bước tiếp theo)
        const f = await waitUntil(() => (step.last ? lastVisibleIframe(step.exclude) : findPopup({ id: step.id || '', srcMatch: step.srcMatch })),
          step.timeout || CONFIG.timeout * 2, 'popup ' + (step.id || step.srcMatch || 'để dò ID'));
        if (step.label) {   // bước có nhãn (B15…): dùng bản dò chi tiết (tiêu đề, chữ trên nút, ô ẩn)
          log('  ✔ thấy popup ' + descPopup(f));
          await sleep(800);
          await dumpPopup(f);
          break;
        }
        const d = f.tagName === 'IFRAME'
          ? await waitUntil(() => {
              const x = f.contentDocument;
              return x && x.readyState === 'complete' && x.body && x.body.querySelector('input, button, select, textarea, table') ? x : null;
            }, CONFIG.timeout * 2, 'nội dung popup')
          : f;
        await sleep(500);
        const rows = [...d.querySelectorAll('input[id], select[id], textarea[id], button[id], a[id], table[id]')].map((e) =>
          e.id + ' <' + e.tagName.toLowerCase() + (e.type ? ':' + e.type : '') + '>' +
          (e.tagName === 'BUTTON' || e.tagName === 'A' ? ' "' + norm(e.textContent).slice(0, 25) + '"' : ''));
        log('  [dò ID] ' + rows.length + ' phần tử trong popup ' + (f.id || step.srcMatch) + ':');
        rows.slice(0, 120).forEach((r) => log('     ' + r));
        break;
      }
      case 'wait':     await waitMs(step.ms || 500); break;   // 1.0.2: dừng / tạm dừng được giữa chừng
      case 'waitStable': {   // 0.1.11: chờ lưới trong popup có dòng và đứng yên (HIS tải xong thuốc / kiểm tra tồn kho)
        const d = popup, t0 = Date.now(), min = step.min || 3000, yen = step.stable || 1500, het = step.timeout || 20000;
        const ban = () => [...d.querySelectorAll('.loading, [id^="load_"], .blockUI, .blockOverlay, .ui-widget-overlay.loading')].some((x) => { try { return visible(x); } catch (_) { return false; } });
        const chup = () => { const r = d.querySelectorAll('tr.jqgrow'); return r.length + ':' + [...r].map((x) => x.textContent.length).join(','); };
        let cu = chup(), luc = Date.now(), soDong = 0;
        while (true) {
          await waitMs(250);
          const m = chup(); soDong = +m.split(':')[0];
          if (m !== cu || ban()) { cu = m; luc = Date.now(); }
          const qua = Date.now() - t0;
          if (qua >= min && Date.now() - luc >= yen && soDong > 0) { log('  ✔ lưới thuốc đã tải xong (' + soDong + ' dòng, sau ' + (qua / 1000).toFixed(1) + ' giây)'); break; }
          if (qua >= het) {
            log('  ⚠ sau ' + Math.round(het / 1000) + ' giây lưới thuốc ' + (soDong ? 'vẫn còn thay đổi' : 'chưa có dòng nào') + ' → tạm dừng');
            await runStep({ type: 'pause', message: 'kiểm tra đơn thuốc đã tải đủ chưa' }, popup);
            break;
          }
        }
        break;
      }
      case 'blockTabs': {   // 1.0.5: bật / tắt chặn tab onehealth2 /api/dreport-his/ bật ra khi ký CA
        if (step.on && !blobBlockAllowed()) { log('  (ô "Chặn tab onehealth2 khi ký CA" đang tắt → không chặn)'); break; }
        setBlobBlock(!!step.on);
        log(step.on ? '  🚫 BẬT chặn tab onehealth2 (/api/dreport-his/) khi ký CA – sẽ tắt trước B15 để in phiếu chỉ định'
                    : '  🚫 TẮT chặn tab onehealth2');
        break;
      }
      case 'waitText': await waitUntil(() => byText(step.text), step.timeout || CONFIG.timeout, step.text); break;
      case 'custom':   await step.fn(popup); break;
      default: throw new Error('Loại bước lạ: ' + step.type);
    }
  }

  // Ký → chờ xong → bấm Lưu & Đóng
  async function signAndClose(popup) {
    const S = CONFIG.sign;
    const btn = await waitUntil(
      () => (S.buttonSelector && (qs(S.buttonSelector, popup) || qs(S.buttonSelector))) || byText(S.buttonText),
      CONFIG.timeout, 'nút Ký');
    log('Bấm Ký…');
    clickEl(btn);

    // Chờ dấu hiệu ký xong (nhập PIN/chọn chứng thư là việc của bạn hoặc phần mềm ký)
    log('Chờ ký xong…');
    await waitUntil(() => {
      if (S.doneTexts && S.doneTexts.length && byText(S.doneTexts)) return true;
      if (S.signPopupSelector) {
        const p = qs(S.signPopupSelector);
        if (!p || !visible(p)) return true;
      }
      // nếu không cấu hình dấu hiệu nào: coi nút Ký biến mất là xong
      if (!(S.doneTexts && S.doneTexts.length) && !S.signPopupSelector) return !visible(btn);
      return false;
    }, S.timeout, 'ký xong');
    log('Ký xong.');
    await sleep(CONFIG.stepDelay);

    const save = await waitUntil(() => qs('#btnLuuDong') || byText(CONFIG.saveCloseTexts), CONFIG.timeout, 'nút Lưu & Đóng');
    log('Bấm Lưu & Đóng.');
    clickEl(save);
  }

  // Tìm popup: có thể có nhiều phần tử trùng ID (bản cũ đã ẩn + bản mới) → chọn cái đang HIỆN
  function findPopups(cfg) {
    const out = [];
    for (const d of allDocs()) {
      if (cfg.id) d.querySelectorAll('[id="' + cfg.id + '"]').forEach((n) => out.push(n));
      if (cfg.srcMatch) {
        d.querySelectorAll('iframe[src*="' + cfg.srcMatch + '"]').forEach((n) => { if (!out.includes(n)) out.push(n); });
      }
    }
    return out;
  }
  const findPopup = (cfg) => findPopups(cfg).filter(visible).pop() || null;

  async function runPopup(cfg) {
    log('▶ Popup ' + cfg.id);

    // Ghi nhớ nội dung popup của lần mở trước để nhận ra khi nào đã chuyển sang bệnh nhân mới
    let prevDoc = null, prevMabn = '';
    try {
      const old = findPopups(cfg).pop();
      if (old && old.tagName === 'IFRAME' && old.contentDocument) {
        prevDoc = old.contentDocument;
        prevMabn = ((prevDoc.querySelector('#txtMABENHNHAN') || {}).value || '').trim();
      }
    } catch (_) { /* bỏ qua */ }

    if (cfg.open) {
      const opener = await waitUntil(
        () => cfg.open.selector ? qs(cfg.open.selector) : byText(cfg.open.text),
        CONFIG.timeout, 'nút mở ' + cfg.id);
      log('  bấm mở popup: ' + (cfg.open.selector || cfg.open.text) +
          ' [class="' + (opener.className || '') + '", disabled=' +
          !!(opener.disabled || opener.classList.contains('disabled') || opener.getAttribute('disabled')) + ']');
      clickEl(opener);

      // Bước xác nhận tuỳ chọn (có thì bấm, không có thì bỏ qua)
      if (cfg.openConfirm) {
        try {
          const c = await waitUntil(
            () => {
              if (!cfg.openConfirm.selector) return byText(cfg.openConfirm.text);
              // chỉ nhận nút ĐANG HIỆN ở bất kỳ khung nào (tránh bấm nhầm nút OK ẩn của alertify)
              return visibleConfirm(cfg.openConfirm.selector);
            },
            1200, 'nút xác nhận');
          log('  bấm xác nhận' + (alertText() ? ': "' + alertText() + '"' : ''));
          clickEl(c);
        } catch (_) { log('  không có hộp xác nhận, đi tiếp'); }
      }
    }

    const popup = await waitUntil(() => {
      return findPopup(cfg);
    }, CONFIG.timeout, 'popup #' + cfg.id + ' (popup không mở: kiểm tra đã chọn bệnh nhân chưa / popup cũ đã đóng chưa / có hộp thoại cảnh báo không)');
    log('  thấy popup #' + cfg.id);
    // Popup dạng iframe → làm việc trong document của iframe
    const waitStart = Date.now();
    // "Mới" = nội dung của bệnh nhân hiện tại, không phải nội dung cũ của lần mở trước
    const isFresh = (d) => {
      const mabn = ((d.querySelector('#txtMABENHNHAN') || {}).value || '').trim();
      if (!mabn) return false;                                  // dữ liệu bệnh nhân chưa nạp xong
      if (d !== prevDoc || mabn !== prevMabn) return true;      // đã chuyển sang nội dung mới
      return Date.now() - waitStart > 8000;                     // cùng trang/cùng bệnh nhân: chấp nhận sau 8 giây
    };
    let scope = popup;
    if (popup.tagName === 'IFRAME') {
      // Đợi iframe tải xong nội dung. Nếu điền sớm sẽ điền nhầm vào trang chủ (trùng ID).
      scope = await waitUntil(() => {
        const f = findPopup(cfg) || popup;          // lấy lại iframe mỗi lần (có thể bị tạo mới)
        const d = f && f.contentDocument;
        if (d && d.readyState === 'complete' && d.body && !isFresh(d)) return null;
        return d && d.readyState === 'complete' && d.body &&
               (d.querySelector(cfg.readySelector || '#btnLuuDong') || d.querySelector('#txtLYDOVAOVIEN')) ? d : null;
      }, CONFIG.timeout * 2, 'nội dung popup (iframe) tải xong');
      log('  iframe đã tải: ' + (popup.getAttribute('src') || '(không có src)'));
      log('  nội dung: ' + (scope !== prevDoc ? 'MỚI (bệnh nhân hiện tại)' : 'cùng trang lần trước (đã chờ đủ 8 giây)'));
      await sleep(500);
      log('  popup có ' + scope.querySelectorAll('input,textarea,select').length + ' ô nhập');
    }
    await sleep(CONFIG.stepDelay);

    for (let i = 0; i < (cfg.steps || []).length; i++) {
      if (stopFlag) throw new Error('Đã dừng');
      const s = cfg.steps[i];
      log(`  bước ${i + 1}/${cfg.steps.length}: ${s.type} ${s.selector || s.text || ''}`);
      await runStep(s, scope);
      await sleep(CONFIG.stepDelay);
    }

    // Kiểm tra lại: trang có thể nạp/ghi đè dữ liệu muộn sau khi mình điền
    await sleep(700);
    for (const s of cfg.steps || []) {
      if (s.type !== 'input' || !s.selector) continue;
      const el = qs(s.selector, scope);
      if (!el) continue;
      const eff = effective(s);
      if (!eff.forced && String(eff.value) === '') continue;
      if (!eff.forced && s.overwrite !== true && String(el.value || '').trim() !== '') continue;   // giữ dữ liệu có sẵn
      if (el.value !== String(eff.value)) {
        log('  ⚠ ' + s.selector + ' bị đổi thành "' + el.value + '", điền lại');
        setValue(el, eff.value);
        if (s.mark) el.style.outline = '2px solid #ff9800';
      }
    }
    log('  kiểm tra lại xong');
    clearPanelInputs();

    // Các bước tiếp theo trong popup (ví dụ chuyển sang thẻ Hỏi Bệnh)
    for (const s of cfg.afterSteps || []) {
      if (stopFlag) throw new Error('Đã dừng');
      if (s.disabled) { log('  (đang tắt) bỏ qua bước ' + s.type + ' ' + (s.selector || '')); continue; }
      log('  ' + (s.label ? '[' + s.label + '] ' : 'tiếp theo: ') + s.type + ' ' + (s.selector || s.text || ''));
      const before = s.discover ? snapPopups() : null;
      await runStep(s, scope);
      if (before) {
        // Tìm popup mới xuất hiện sau khi bấm, để biết ID thật của nó
        let fresh = [];
        const t0 = Date.now(), wait = s.discoverWait || 4000;
        if (wait > 4000) log('  🔎 chờ popup mới (tối đa ' + Math.round(wait / 1000) + ' giây)…');
        while (Date.now() - t0 < wait) {
          if (stopFlag) throw new Error('Đã dừng');
          await sleep(500);
          fresh = [...snapPopups()].filter((n) => !before.has(n));
          if (fresh.length && Date.now() - t0 >= 1500) break;
        }
        if (fresh.length) {
          log('  🔎 POPUP MỚI (' + fresh.length + ' phần tử):');
          fresh.forEach((n) => log('     • ' + descPopup(n)));
          const ifr = fresh.filter((n) => n.tagName === 'IFRAME').pop();
          if (ifr) lastDiscovered = ifr;   // nhớ popup mới để bước sau làm việc trong đúng popup này
          if (s.discoverDump) for (const n of fresh) await dumpPopup(n);
        } else {
          log('  🔎 không thấy popup mới sau ' + Math.round(wait / 1000) + ' giây (kiểm tra có hộp thoại cảnh báo không)');
        }
      }
      if (s.expectActive) {
        try {
          await waitUntil(() => {
            const t = scope.querySelector(s.expectActive);
            return t && t.classList.contains('active');
          }, 1500, 'thẻ chuyển sang active');
          log('  ✔ đã sang thẻ ' + s.expectActive);
        } catch (_) {
          log('  ⚠ chưa thấy ' + s.expectActive + ' có class active (trang có thể dùng class khác, kiểm tra bằng mắt)');
        }
      }
      await sleep(CONFIG.stepDelay);
    }

    if (cfg.sign) {
      await signAndClose(scope);
    } else if (cfg.finalClick) {
      const b = await waitUntil(() => qs(cfg.finalClick, scope), CONFIG.timeout, cfg.finalClick);
      log('Bấm ' + cfg.finalClick);
      clickEl(b);
    } else if (cfg.closeText) {
      clickEl(await waitUntil(() => byText(cfg.closeText), CONFIG.timeout, cfg.closeText));
    }

    // chờ popup đóng hẳn (0.1.2: noWaitClose = bỏ qua, ví dụ Kiểu 4 để phiếu mở cho bạn kiểm tra)
    if (!cfg.noWaitClose) await waitUntil(() => !findPopup(cfg), 8000, 'đóng popup')
      .catch(() => log('  (popup chưa đóng hẳn, bỏ qua)'));
    log('✔ Xong ' + cfg.id);
    // bản 1.9.1: các bước chạy SAU KHI popup đã đóng (ví dụ mở menu In ở trang chủ)
    for (const st of cfg.endSteps || []) {
      if (stopFlag) throw new Error('Đã dừng');
      if (st.disabled) { log('  (đang tắt) bỏ qua bước ' + (st.label || st.type)); continue; }
      log('  ' + (st.label ? '[' + st.label + '] ' : 'cuối: ') + st.type + ' ' + (st.selector || st.text || ''));
      await runStep(st, document);
      await sleep(CONFIG.stepDelay);
    }
  }

  // Tự bấm #alertify-ok cho mọi hộp thoại hiện ra khi đang chạy
  let confirmTimer = null;
  // 0.1.10: HIS báo thuốc không đủ trong kho → KHÔNG tự bấm OK, tạm dừng để sửa đơn
  const THIEU_THUOC = /không (còn )?đủ|khong (con )?du|hết tồn|het ton|hết thuốc|het thuoc|vượt quá tồn|vuot qua ton/;
  let thieuThuoc = { text: '', at: 0 };
  function startAutoConfirm() {
    if (!CONFIG.autoConfirmAll || confirmTimer) return;
    let blockedShown = '', thieuShown = '';
    confirmTimer = setInterval(() => {
      const b = visibleConfirm();
      if (!b) { blockedShown = ''; thieuShown = ''; return; }
      const txt = alertText();
      if (THIEU_THUOC.test(txt)) {
        if (thieuShown !== txt) {
          thieuShown = txt;
          thieuThuoc = { text: txt, at: Date.now() };
          log('⚠ Thuốc không đủ trong kho: "' + txt + '" → KHÔNG tự bấm OK. Bạn bấm OK, sửa đơn (đổi thuốc / số lượng) rồi bấm F9 / Ctrl để chạy tiếp');
          if (running && !userPause && !paused) { userPause = true; pauseKey = 'Ctrl'; setState('pause'); }
        }
        return;
      }
      if ((CONFIG.confirmBlock || []).some((x) => txt.includes(norm(x)))) {
        if (blockedShown !== txt) {   // ghi log 1 lần cho mỗi hộp thoại
          blockedShown = txt;
          log('⚠ KHÔNG tự bấm OK: "' + txt + '" → bạn tự chọn OK hoặc Huỷ');
        }
        return;
      }
      lastAutoConfirmAt = Date.now();
      lastAlert = { text: txt, at: Date.now() };
      log('Tự bấm ' + CONFIG.confirmSelector + (txt ? ': "' + txt + '"' : ''));
      clickEl(b);
    }, 150);
  }
  function stopAutoConfirm() { clearInterval(confirmTimer); confirmTimer = null; }

  // iframe đang hiện cuối cùng trong trang (bỏ qua các iframe có địa chỉ chứa chuỗi trong excludes)
  function lastVisibleIframe(excludes) {
    let last = null;
    for (const d of allDocs()) {
      d.querySelectorAll('iframe').forEach((f) => {
        const src = f.getAttribute('src') || '';
        if (visible(f) && !(excludes || []).some((x) => src.includes(x))) last = f;
      });
    }
    return last;
  }

  // Tìm phần tử ĐANG HIỆN ở bất kỳ khung nào (dùng khi nút nằm trong popup khác, không thuộc popup Khám)
  function qsVisible(selector) {
    for (const d of allDocs()) {
      for (const n of d.querySelectorAll(selector)) if (visible(n)) return n;
    }
    return null;
  }

  // Liệt kê ID ô/nút bên trong một popup (iframe hoặc khung div) ra log
  async function dumpPopup(n) {
    let d = n;
    if (n.tagName === 'IFRAME') {
      try {
        d = await waitUntil(() => {
          const x = n.contentDocument;
          return x && x.readyState === 'complete' && x.body && x.body.querySelector('input, button, select, textarea, table, a') ? x : null;
        }, 8000, 'nội dung popup');
      } catch (e) {
        if (stopFlag) throw e;
        log('     (không đọc được nội dung ' + descPopup(n).slice(0, 60) + ')');
        return;
      }
    }
    const title = d.querySelector && d.querySelector('.ui-dialog-title, .modal-title, h1, h2, h3, legend');
    const rows = [...d.querySelectorAll('input[id], select[id], textarea[id], button[id], a[id], table[id], li[id]')]
      .filter((e) => e.type !== 'hidden')
      .map((e) => e.id + ' <' + e.tagName.toLowerCase() + (e.type ? ':' + e.type : '') + '>' + (visible(e) ? '' : ' (ẩn)') +
        (/^(BUTTON|A|LI)$/.test(e.tagName) || e.type === 'button' ? ' "' + norm(e.value || e.textContent).slice(0, 25) + '"' : ''));
    log('  [dò ID] ' + (n.id || n.tagName.toLowerCase()) + (title ? ' – "' + norm(title.textContent).slice(0, 40) + '"' : '') +
        ': ' + rows.length + ' phần tử');
    rows.slice(0, 100).forEach((r) => log('     ' + r));
  }

  // ---- Dò popup mới xuất hiện (để biết ID thật) ----
  function snapPopups() {
    const s = new Set();
    for (const d of allDocs()) {
      d.querySelectorAll('iframe, [id^="dlg"], .ui-dialog, [role="dialog"], .modal').forEach((n) => { if (visible(n)) s.add(n); });
    }
    return s;
  }
  function descPopup(n) {
    const title = n.querySelector && n.querySelector('.ui-dialog-title, .modal-title');
    const cls = typeof n.className === 'string' ? n.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    return n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (cls ? '.' + cls : '') +
      (n.getAttribute('aria-describedby') ? ' mô tả→#' + n.getAttribute('aria-describedby') : '') +
      (n.tagName === 'IFRAME' ? ' src=' + (n.getAttribute('src') || '') : '') +
      (title ? ' tiêu đề="' + norm(title.textContent) + '"' : '');
  }

  // Khi popup không mở: ghi lại trạng thái trang để biết vì sao
  function diagnose() {
    try {
      const seen = [];
      for (const d of allDocs()) {
        d.querySelectorAll('[id^="dlg"], .ui-dialog, #alertify').forEach((n) => {
          if (visible(n)) seen.push(n.id || String(n.className).slice(0, 30));
        });
      }
      log('  [chẩn đoán] hộp thoại đang hiện: ' + (seen.length ? seen.join(', ') : 'không có'));
      const ps = findPopups(CONFIG.popups[0]);
      log('  [chẩn đoán] phần tử popup khớp: ' + ps.length + ' (đang hiện: ' + ps.filter(visible).length + ')');
      const row = qs('tr.ui-state-highlight, tr[aria-selected="true"], .jqgrow.ui-state-highlight');
      log('  [chẩn đoán] dòng bệnh nhân đang chọn: ' + (row ? 'có' : 'KHÔNG thấy'));
    } catch (_) { /* bỏ qua */ }
  }

  /* ===== B0 – CHỌN BN (0.1.2) =====
   * 0.1.6: cột đỏ lấy danh sách ở thẻ "Tất cả"; khi CHẠY: thẻ Đang khám (#tabDSKham) → chọn BN; chưa có thì Chờ khám (#tabChoKham) → nhấp đúp → về Đang khám.
   * 0.1.8: trước đó luôn bấm "Danh sách bệnh nhân" (#tabHanhChinhTab) → "Tất cả" (#tabDSTatCa). */
  let RUN_BN = null, RUN_VK = false;
  const B0_TAB_DANG = '#tabDSKham', B0_TAB_CHO = '#tabChoKham', B0_GRID = 'grdDSBenhNhan';   // 0.1.6: chạy từ thẻ Đang khám
  const b0vn = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toUpperCase();
  function b0Grid() {
    let any = null;
    for (const d of allDocs()) { const g = d.getElementById(B0_GRID); if (g) { if (visible(g)) return g; any = any || g; } }
    return any;
  }
  function b0Load() { for (const d of allDocs()) { const x = d.getElementById('load_' + B0_GRID); if (x) return x; } return null; }
  function b0Cell(tr, n) { const td = tr.querySelector('td[aria-describedby$="_' + n + '"]'); return td ? (td.getAttribute('title') || td.textContent || '').trim() : ''; }
  function b0Row(bn) {
    const g = b0Grid(); if (!g) return null;
    return [...g.querySelectorAll('tr.jqgrow')].find((tr) =>
      (bn.khamBenhId && b0Cell(tr, 'KHAMBENHID') === bn.khamBenhId) ||
      (bn.tiepNhanId && b0Cell(tr, 'TIEPNHANID') === bn.tiepNhanId) ||
      (!bn.khamBenhId && !bn.tiepNhanId && bn.maBN && (b0Cell(tr, 'MABENHNHAN') === bn.maBN || b0Cell(tr, 'MABN') === bn.maBN))) ||
      // 0.1.6: thẻ Đang khám / Chờ khám có thể không có cột KHAMBENHID → dự phòng theo mã BN
      (bn.maBN ? [...g.querySelectorAll('tr.jqgrow')].find((tr) => b0Cell(tr, 'MABENHNHAN') === bn.maBN || b0Cell(tr, 'MABN') === bn.maBN) : null) || null;
  }
  function b0Chon(tr) {
    const td = [...tr.querySelectorAll('td')].find((c) => visible(c) && (c.textContent || '').trim() && !c.querySelector('input')) || tr.querySelector('td');
    if (td) clickEl(td);
    try {
      const w = tr.ownerDocument.defaultView, $ = w.jQuery || w.$, g = tr.closest('table');
      if ($ && g && tr.id && tr.getAttribute('aria-selected') !== 'true') $(g).jqGrid('setSelection', tr.id, true);
    } catch (_) { /* bỏ qua */ }
    return td;
  }
  async function b0Tab(sel, ten) {
    const g0 = b0Grid(), first = g0 && g0.querySelector('tr.jqgrow');
    let tab;
    try { tab = await waitUntil(() => qsVisible(sel) || qs(sel), 5000, 'thẻ ' + ten); }
    catch (e) { if (stopFlag) throw e; throw new Error('B0: không thấy thẻ "' + ten + '" (' + sel + ') trên trang'); }
    log('  B0: bấm thẻ ' + ten);
    clickEl(tab);
    const t0 = Date.now();
    await waitUntil(() => { const ld = b0Load(); return !(ld && visible(ld)) && ((first && !first.isConnected) || Date.now() - t0 > 2500); }, 15000, 'lưới tải lại');
    await sleep(300);
  }
  // 0.1.6: B0 – danh sách ở cột đỏ lấy từ thẻ "Tất cả", nhưng CHẠY thì xuất phát từ thẻ "Đang khám" (HIS chạy chắc nhất ở đây):
  //   1) bấm thẻ Đang khám → thấy BN → chọn dòng → chạy.
  //   2) không thấy → thẻ Chờ khám → chọn + nhấp đúp (vào khám) → về thẻ Đang khám → chọn lại BN → chạy.
  //   3) không thấy ở cả 2 thẻ (BN đã kết thúc / chưa tiếp đón) → DỪNG, báo lỗi.
  async function runVaoKham(bn) {
    log('[B0] Vào khám (thẻ Đang khám): ' + (bn.hoTen || bn.maBN || ''));
    // 0.1.8: dù HIS đang ở thẻ nào → "Danh sách bệnh nhân" (#tabHanhChinhTab) → "Tất cả" (#tabDSTatCa) → rồi mới sang Đang khám
    const thDS = qsVisible('#tabHanhChinhTab') || qs('#tabHanhChinhTab');
    if (thDS) { log('  B0: bấm thẻ Danh sách bệnh nhân'); clickEl(thDS.matches('a') ? thDS : (thDS.querySelector('a') || thDS)); await sleep(600); }
    else log('  ⚠ B0: không thấy thẻ "Danh sách bệnh nhân" (#tabHanhChinhTab)');
    try { await b0Tab('#tabDSTatCa', 'Tất cả'); } catch (e) { if (stopFlag) throw e; log('  ⚠ ' + e.message); }
    await b0Tab(B0_TAB_DANG, 'Đang khám');
    let tr = b0Row(bn);
    if (!tr) { try { tr = await waitUntil(() => b0Row(bn), 2500, 'BN ở thẻ Đang khám'); } catch (e) { if (stopFlag) throw e; } }
    if (!tr) {
      log('  B0: BN chưa có ở thẻ Đang khám → tìm ở thẻ Chờ khám');
      await b0Tab(B0_TAB_CHO, 'Chờ khám');
      try { tr = await waitUntil(() => b0Row(bn), 5000, 'BN ở thẻ Chờ khám'); }
      catch (e) { if (stopFlag) throw e; throw new Error('B0: không thấy BN ở thẻ Đang khám và Chờ khám (BN đã kết thúc khám?) → dừng'); }
      const td = b0Chon(tr);
      await sleep(400);
      const t = td || tr, w = t.ownerDocument.defaultView;
      t.dispatchEvent(new w.MouseEvent('dblclick', { bubbles: true, cancelable: true, detail: 2, view: w }));
      log('  B0: đã nhấp đúp BN ở Chờ khám (vào khám)');
      await sleep(1500);
      await b0Tab(B0_TAB_DANG, 'Đang khám');
      try { tr = await waitUntil(() => b0Row(bn), 15000, 'BN ở thẻ Đang khám'); }
      catch (e) { if (stopFlag) throw e; throw new Error('B0: sau 15 giây chưa thấy BN ở thẻ Đang khám → dừng'); }
    }
    b0Chon(tr);
    await sleep(600);
    log('  ✔ B0: đã chọn BN ở thẻ Đang khám');
    try { HAD.emit('vaoKham', bn); } catch (_) {}
  }

  // Chạy kiểu "Kết Thúc Khám": chọn điểm bắt đầu theo popup đang mở
  async function runSmart(p) {
    if (running) return;
    running = true; stopFlag = false; cancelFlag = false;   // 1.1.0
    let hadError = false;
    setState('run');
    holdPrint = true; heldPrints.length = 0;
    startAutoConfirm();
    const runList = async (list) => {
      for (const st of list) {
        if (stopFlag) throw new Error('Đã dừng');
        log('  [' + (st.label || st.type) + '] ' + st.type + ' ' + (st.selector || ''));
        await runStep(st, null);
        await sleep(CONFIG.stepDelay);
      }
    };
    try {
      if (p.home) { log('  chạy từ trang chủ'); await runList(p.home); }
      else if (findPopup(PHIEU_KB)) { log('  Phiếu Khám Bệnh đang mở → chạy từ B15'); await runList(p.smart.kb); }
      else if (findPopup(KHAM_POPUP)) { log('  popup Khám đang mở → chạy từ B2'); await runList(p.smart.b2.concat(p.smart.kb)); }
      else {
        log('  chưa mở popup Khám → chạy từ B1');
        if (RUN_VK && RUN_BN) await runVaoKham(RUN_BN);   // 0.1.1: B0
        await runPopup(p.popups[0]);
      }
      log(stopFlag ? '■ Đã dừng.' : '=== Hoàn tất ===');
    } catch (e) {
      hadError = true; if (!cancelFlag) { log('✖ ' + e.message); diagnose(); }   // 1.1.0: huỷ bỏ → không báo lỗi
    } finally {
      running = false; stopAutoConfirm();
      userPause = false; if (blobBlockOn()) { setBlobBlock(false); log('🚫 TẮT chặn tab onehealth2 (nhiệm vụ kết thúc)'); }
      setState(cancelFlag ? 'idle' : stopFlag || hadError ? 'err' : 'ok');   // 1.1.0
      if (cancelFlag) { log('■ Đã huỷ bỏ. Bấm lại nhiệm vụ này = chạy lại từ đầu (khoá chéo vẫn tính từ lần bấm đầu).'); heldPrints.length = 0; paused = false; userPause = false; }
      holdPrint = false;
    }
  }

  async function runAll() {
    if (running) return;
    const bad = validatePanel();
    if (bad) { log('✖ ' + bad + ' → chưa chạy'); setState('err'); menu.style.display = 'block'; placeMenu(); return; }
    running = true; stopFlag = false; cancelFlag = false;   // 1.1.0
    let hadError = false;
    setState('run');
    holdPrint = true; heldPrints.length = 0;   // trong lúc chạy: phiếu in được giữ lại cho B14
    startAutoConfirm();
    try {
      if (RUN_VK && RUN_BN) {   // 0.1.1: B0 – Vào khám (bỏ qua nếu popup Khám / Phiếu KB đang mở)
        if (findPopup(KHAM_POPUP) || findPopup(PHIEU_KB)) log('  B0: popup khám đang mở → bỏ qua B0');
        else {
          try { await runVaoKham(RUN_BN); }
          catch (e) { hadError = true; stopFlag = true; if (!cancelFlag) log('✖ ' + e.message); }
        }
      }
      for (const cfg of CONFIG.popups) {
        if (stopFlag) break;
        try { await runPopup(cfg); }
        catch (e) { hadError = true; if (!cancelFlag) { log('✖ ' + cfg.id + ': ' + e.message); diagnose(); } if (stopFlag) break; }
        await sleep(CONFIG.popupDelay);
      }
      log(stopFlag ? '■ Đã dừng.' : '=== Hoàn tất ===');
    } finally {
      running = false; stopAutoConfirm();
      userPause = false; if (blobBlockOn()) { setBlobBlock(false); log('🚫 TẮT chặn tab onehealth2 (nhiệm vụ kết thúc / lỗi / dừng)'); }
      setState(cancelFlag ? 'idle' : stopFlag || hadError ? 'err' : 'ok');   // 1.1.0
      if (cancelFlag) { log('■ Đã huỷ bỏ. Bấm lại nhiệm vụ này = chạy lại từ đầu (khoá chéo vẫn tính từ lần bấm đầu).'); heldPrints.length = 0; paused = false; userPause = false; }
      holdPrint = false;
      if (heldPrints.length) {   // B14 không chạy (lỗi/dừng/tắt) → không để mất phiếu
        log('🖨 còn ' + heldPrints.length + ' phiếu chưa in (B14 không chạy) → in luôn');
        while (heldPrints.length) enqueuePrint(heldPrints.shift());
      }
    }
  }

  /* 1.1.0: ⏹ / ■ Dừng = HUỶ BỎ – dừng ngay, không báo lỗi, không chẩn đoán, bỏ phiếu in đang giữ.
   * Khoá chéo 75 giây GIỮ NGUYÊN (tính từ lần đầu bấm). Bấm lại dòng đó = chạy lại từ đầu. */
  let cancelFlag = false;
  function cancelRun() {
    if (!running) { setState('idle'); log('⏹ Không có lượt nào đang chạy'); return; }
    cancelFlag = true; stopFlag = true;
    heldPrints.length = 0;
    log('⏹ Huỷ bỏ – đang dừng…');
  }
  panel.querySelector('#hisad-e-stop').onclick = cancelRun;
  panel.querySelector('#hisad-e-copy').onclick = () => {
    const txt = logLines.join('\n');
    const done = () => log('(đã copy log vào clipboard)');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, () => prompt('Copy log:', txt));
    else prompt('Copy log:', txt);
  };

  /* =====================================================================
   *  TỰ IN PDF (onehealth2.vncare.vn) – bản 0.5.31
   *  VÌ SAO BẢN CŨ KHÔNG IN: Tampermonkey chạy script trong "thế giới riêng". Móc window.open
   *  trên iframe từ thế giới đó chỉ đổi bản sao của script, mã của HIS trong iframe vẫn gọi
   *  window.open gốc → tab PDF vẫn mở, không in.
   *  CÁCH MỚI: chèn một đoạn <script> nhỏ vào TỪNG khung (trang chính + mọi iframe) để móc ngay
   *  trong mã của trang. Đoạn đó báo URL về cho script qua sự kiện '<SCRIPT_NS>-print'.
   *  Bắt được: window.open(url), window.open('') rồi gán location sau, liên kết target=_blank,
   *  form gửi sang onehealth2 với target mới (GET hoặc POST).
   *  Hộp thoại in vẫn hiện; muốn in thẳng không hỏi: chạy Chrome với --kiosk-printing.
   * ===================================================================== */
  const printOn = () => !!CONFIG.print.enabled && !!GM_getValue('autoprint_v1', true);
  function syncPrintAttr() {   // trạng thái bật/tắt + danh sách host để đoạn móc trong trang đọc
    document.documentElement.setAttribute(ATTR.print, printOn() ? '1' : '0');
    document.documentElement.setAttribute(ATTR.hosts, CONFIG.print.hosts.join(','));
  }
  syncPrintAttr();
  // 1.0.2: cờ chặn tab PDF blob: sau ký CA – đoạn móc trong trang (mọi khung) đọc thuộc tính này ở trang chính
  function blobBlockAllowed() { return !!GM_getValue('blobblock_v1', true); }
  function blobBlockOn() { return document.documentElement.getAttribute(ATTR.blob) === '1'; }
  function setBlobBlock(on) { document.documentElement.setAttribute(ATTR.blob, on ? '1' : '0'); }
  setBlobBlock(false);

  // ---- Đoạn mã chạy TRONG trang (mỗi khung một lần) ----
  function pageHook(NS) {   // NS = SCRIPT_NS, truyền vào khi chèn
    var FLAG = '__' + NS + 'PageHooked';
    if (window[FLAG]) return;
    window[FLAG] = true;
    var topDoc;
    try { topDoc = window.top.document; } catch (e) { return; }
    var isTop = window === window.top;
    var fidPrefix = Math.random().toString(36).slice(2) + '-';
    var forms = {}, seq = 0;
    var cfg = function () {
      var d = topDoc.documentElement;
      return { on: d.getAttribute('data-' + NS + '-print') === '1', hosts: (d.getAttribute('data-' + NS + '-hosts') || '').split(',') };
    };
    var abs = function (u) { try { return new URL(String(u), location.href).href; } catch (e) { return ''; } };
    var host = function (u) { try { return new URL(u).hostname; } catch (e) { return ''; } };
    var printable = function (a) { var c = cfg(); return !!a && c.on && c.hosts.indexOf(host(a)) >= 0; };
    var send = function (o) { topDoc.dispatchEvent(new CustomEvent(NS + '-print', { detail: JSON.stringify(o) })); };
    var origOpen = window.open;
    // 1.0.2: chặn tab PDF dạng blob: (HIS tạo sau khi ký CA) khi trang chính bật cờ data-<NS>-blobblock="1"
    var blobOn = function () { return topDoc.documentElement.getAttribute('data-' + NS + '-blobblock') === '1'; };
    var isBlob = function (u) { return /^blob:/i.test(String(u || '')); };
    // 1.0.5: tab bật ra khi ký CA = onehealth2.vncare.vn/api/dreport-his/… (blob: là phiếu chỉ định → KHÔNG chặn)
    var isOH = function (u) { return /^https?:\/\/onehealth2\.vncare\.vn\/api\/dreport-his\//i.test(String(u || '')); };
    var blocked = function (u) { return isOH(u) && blobOn(); };
    var tellBlock = function (how) { send({ log: '🚫 chặn tab onehealth2 khi ký CA (' + how + ')' }); };
    // 0.1.14: CHẨN ĐOÁN – khi trang chính bật data-<NS>-diag="1" (lúc Lưu & Ký): ghi lỗi JS của HIS và lệnh gửi máy chủ (chỉ nghe)
    try {
      var diagOn = function () { return topDoc.documentElement.getAttribute('data-' + NS + '-diag') === '1'; };
      var khung = function () { var m = /func=([^&]+)/.exec(location.href); return m ? decodeURIComponent(m[1]).split('/').pop() : (isTop ? 'trang chính' : location.pathname.split('/').pop()); };
      var ngan = function (x, n) { x = String(x == null ? '' : x).replace(/\s+/g, ' '); return x.length > n ? x.slice(0, n) + '…' : x; };
      window.addEventListener('error', function (e) {
        if (!diagOn()) return;
        send({ log: '  🐞 LỖI JS HIS [' + khung() + ']: ' + ngan(e.message || (e.target && e.target.src ? 'không tải được ' + e.target.src : '?'), 220) + (e.filename ? ' @ ' + String(e.filename).split('/').pop().split('?')[0] + ':' + e.lineno : '') });
      }, true);
      window.addEventListener('unhandledrejection', function (e) {
        if (!diagOn()) return;
        var r = e.reason; send({ log: '  🐞 LỖI (promise) HIS [' + khung() + ']: ' + ngan(r && (r.stack || r.message) || r, 220) });
      });
      var cErr = console.error;
      console.error = function () {
        try { if (diagOn()) send({ log: '  🐞 console.error [' + khung() + ']: ' + ngan([].slice.call(arguments).map(function (a) { return a && a.message ? a.message : typeof a === 'object' ? JSON.stringify(a) : String(a); }).join(' '), 220) }); } catch (_) {}
        return cErr.apply(this, arguments);
      };
      var tenLenh = function (u, b) {
        var t = ''; try { t = decodeURIComponent(String(u || '')) + ' ' + decodeURIComponent(String(typeof b === 'string' ? b : '')); } catch (_) { t = String(u || '') + ' ' + String(b || ''); }
        var f = /"func"\s*:\s*"([^"]+)"/.exec(t), p = /"params"\s*:\s*\[\s*"([^"]+)"/.exec(t);
        return (f ? f[1] : String(u || '').split('?')[0].split('/').pop()) + (p ? ' ' + p[1] : '');
      };
      var XO = XMLHttpRequest.prototype.open, XS = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function (m, u) { this.__hadU = u; this.__hadM = m; return XO.apply(this, arguments); };
      XMLHttpRequest.prototype.send = function (b) {
        if (diagOn()) {
          var x = this, ten = tenLenh(x.__hadU, b), t0 = Date.now();
          send({ log: '  📡 [' + khung() + '] gửi ' + (x.__hadM || '') + ' ' + ten });
          x.addEventListener('loadend', function () {
            var tl = ''; try { tl = ngan(x.responseText, 140); } catch (_) {}
            send({ log: '  📡 [' + khung() + '] ' + ten + ' → ' + (x.status || 'KHÔNG trả lời / bị huỷ') + ' sau ' + ((Date.now() - t0) / 1000).toFixed(1) + 's' + (tl ? ': ' + tl : '') });
          });
        }
        return XS.apply(this, arguments);
      };
    } catch (_) {}
    // Cửa sổ "chết": mã HIS gọi focus()/print()/close() không bị lỗi, không mở gì
    function deadWin() {
      var noop = function () {};
      var loc = { assign: noop, replace: noop, reload: noop, toString: function () { return ''; } };
      Object.defineProperty(loc, 'href', { get: function () { return ''; }, set: noop });
      var w = { closed: false, opener: window, focus: noop, blur: noop, close: function () { w.closed = true; }, postMessage: noop, print: noop,
                addEventListener: noop, removeEventListener: noop,
                document: { open: noop, write: noop, writeln: noop, close: noop, body: null } };
      Object.defineProperty(w, 'location', { get: function () { return loc; }, set: noop });
      return w;
    }

    // Cửa sổ giả: mã HIS gọi focus()/close()/gán location... không bị lỗi
    function stub(name, feat) {
      var real = null;
      var getReal = function (u) { if (!real) real = origOpen.call(window, u || '', name || '_blank', feat); return real; };
      var go = function (u) {
        var a = abs(u);
        if (blocked(a)) { tellBlock('mở tab trống rồi gán địa chỉ'); if (real) { try { real.close(); } catch (e) {} } return; }
        if (printable(a)) send({ url: a, log: 'window.open(\'\') rồi gán địa chỉ → ' + host(a) });
        else if (real) real.location.href = a; else getReal(a);
      };
      var loc = { assign: go, replace: go, toString: function () { return ''; } };
      Object.defineProperty(loc, 'href', { get: function () { return ''; }, set: go });
      var w = {
        closed: false, opener: window,
        focus: function () { if (real) real.focus(); }, blur: function () {},
        close: function () { if (real) real.close(); }, postMessage: function () {},
        print: function () { if (real) real.print(); },
        document: {
          open: function () { return getReal().document.open(); },
          write: function (s) { getReal().document.write(s); },
          writeln: function (s) { getReal().document.writeln(s); },
          close: function () { if (real) real.document.close(); },
        },
      };
      Object.defineProperty(w, 'location', { get: function () { return loc; }, set: go });
      return w;
    }

    window.open = function (url, name, feat) {
      var a = url ? abs(url) : '';
      if (blocked(a)) { tellBlock('window.open'); return deadWin(); }   // không mở tab
      send({ log: 'window.open → ' + (a ? (isBlob(a) ? 'blob:' : host(a)) : '(trống)') });
      if (printable(a)) { send({ url: a }); return stub(name, feat); }
      if (!a && (cfg().on || blobOn())) return stub(name, feat);   // URL trống: chờ trang gán địa chỉ sau
      return origOpen.apply(window, arguments);
    };

    // 1.0.2: liên kết blob: mở tab mới bằng a.click() (kể cả liên kết không gắn vào trang)
    var origAClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      var a = abs(this.getAttribute('href'));
      if (blocked(a) && (this.target === '_blank' || !this.hasAttribute('download'))) { tellBlock('liên kết'); return; }
      return origAClick.apply(this, arguments);
    };

    // Liên kết mở tab PDF
    document.addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!el) return;
      var a = abs(el.getAttribute('href'));
      if (blocked(a) && (el.target === '_blank' || !el.hasAttribute('download'))) {   // 1.0.2
        e.preventDefault(); e.stopPropagation(); tellBlock('liên kết'); return;
      }
      if (printable(a) && (el.target === '_blank' || /\.pdf/i.test(a))) {
        e.preventDefault(); e.stopPropagation();
        send({ url: a, log: 'chặn liên kết mở tab PDF' });
      }
    }, true);

    // Form gửi sang onehealth2 mở ở tab mới
    function formReq(f) {
      var t = (f.getAttribute('target') || '').trim();
      if (!t || /^_(self|parent|top)$/i.test(t)) return null;
      if (t !== '_blank' && document.querySelector('iframe[name="' + t + '"], frame[name="' + t + '"]')) return null;
      var a = abs(f.getAttribute('action') || location.href);
      if (!printable(a)) return null;
      var params = new URLSearchParams();
      new FormData(f).forEach(function (v, k) { if (typeof v === 'string') params.append(k, v); });
      var fid = fidPrefix + (++seq);
      forms[fid] = f;
      if ((f.getAttribute('method') || 'get').toLowerCase() === 'post') return { url: a, method: 'POST', body: params.toString(), fid: fid };
      var u = new URL(a);
      params.forEach(function (v, k) { u.searchParams.append(k, v); });
      return { url: u.href, fid: fid };
    }
    // 1.0.5: form mở tab onehealth2 /api/dreport-his/ lúc đang chặn → bỏ
    var formBlocked = function (f) {
      var t = (f.getAttribute('target') || '').trim();
      if (!t || /^_(self|parent|top)$/i.test(t)) return false;
      if (t !== '_blank' && document.querySelector('iframe[name="' + t + '"], frame[name="' + t + '"]')) return false;
      return blocked(abs(f.getAttribute('action') || location.href));
    };
    var origSubmit = HTMLFormElement.prototype.submit;
    HTMLFormElement.prototype.submit = function () {
      if (formBlocked(this)) { tellBlock('form'); return; }
      var r = formReq(this);
      if (r) { r.log = 'chặn form mở tab → ' + host(r.url); send(r); return; }
      return origSubmit.apply(this, arguments);
    };
    document.addEventListener('submit', function (e) {
      if (formBlocked(e.target)) { e.preventDefault(); e.stopPropagation(); tellBlock('form'); return; }
      var r = formReq(e.target);
      if (r) { e.preventDefault(); r.log = 'chặn form mở tab → ' + host(r.url); send(r); }
    }, true);

    // In lỗi → mở tab như bình thường
    topDoc.addEventListener(NS + '-fallback', function (e) {
      var o; try { o = JSON.parse(e.detail); } catch (x) { return; }
      if (o.fid) {
        var f = forms[o.fid];
        if (f) { delete forms[o.fid]; origSubmit.call(f); }
      } else if (isTop && o.url) {
        origOpen.call(window, o.url, '_blank');
      }
    });
    document.documentElement.setAttribute('data-' + NS + '-ok', '1');   // dấu hiệu: đoạn móc đã chạy trong khung này
  }
  const PAGE_HOOK = '(' + pageHook.toString() + ')(' + JSON.stringify(SCRIPT_NS) + ');';

  // Chèn đoạn móc vào một khung (bỏ qua nếu đã chèn)
  function injectHook(doc) {
    try {
      const root = doc.documentElement;
      if (!root || root.hasAttribute(ATTR.hooked)) return;
      root.setAttribute(ATTR.hooked, '1');
      const s = doc.createElement('script');
      s.textContent = PAGE_HOOK;
      (doc.head || root).appendChild(s);
      s.remove();
    } catch (_) { /* khung khác nguồn: bỏ qua */ }
  }
  const scanFrames = () => allDocs().forEach(injectHook);
  scanFrames();
  setInterval(scanFrames, 300);   // iframe mới / iframe tải trang mới → chèn lại
  document.addEventListener('load', (e) => {
    if (e.target && /^i?frame$/i.test(e.target.tagName)) { try { injectHook(e.target.contentDocument); } catch (_) {} }
  }, true);

  // Nhận yêu cầu in từ đoạn móc trong trang
  // Khi đang chạy lượt (holdPrint = true): giữ phiếu lại để bước B14 in. Không chạy: in ngay.
  let holdPrint = false;
  const heldPrints = [];
  let hookWarned = false;
  document.addEventListener(EVT.print, (e) => {
    let o; try { o = JSON.parse(e.detail); } catch (_) { return; }
    if (o.log) log(o.log);
    if (!o.url) return;
    if (holdPrint) { heldPrints.push(o); log('🖨 đã bắt phiếu in → giữ lại, B14 sẽ in'); }
    else enqueuePrint(o);
  });
  // Kiểm tra thật trên trang: khung nào đã đánh dấu "đã chèn" mà đoạn móc không chạy (trang chặn script chèn)
  function checkHooks(report) {
    const docs = allDocs().filter((d) => d.documentElement && d.documentElement.hasAttribute(ATTR.hooked));
    const bad = docs.filter((d) => !d.documentElement.hasAttribute(ATTR.ok));
    if (report) log('🖨 móc in: ' + (docs.length - bad.length) + '/' + docs.length + ' khung OK');
    return bad.length;
  }
  setTimeout(() => {
    if (checkHooks(false) && !hookWarned) {
      hookWarned = true;
      log('⚠ có khung chưa chèn được đoạn móc in (trang chặn script chèn) → tự in có thể không chạy ở khung đó');
    }
  }, 3000);

  function fetchBlob(req) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: req.method || 'GET', url: req.url, responseType: 'blob', timeout: 30000,
        data: req.body,
        headers: req.body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : undefined,
        onload: (r) => (r.status >= 200 && r.status < 300 ? resolve(r.response) : reject(new Error('HTTP ' + r.status))),
        onerror: () => reject(new Error('lỗi mạng khi tải PDF')),
        ontimeout: () => reject(new Error('hết thời gian tải PDF')),
      });
    });
  }

  // Nạp PDF vào iframe gần như vô hình (vẫn có kích thước để Chrome dựng trình xem PDF) rồi gọi in
  function printBlobUrl(burl) {
    return new Promise((resolve) => {
      const f = document.createElement('iframe');
      f.style.cssText = 'position:fixed;right:0;bottom:0;width:4px;height:4px;opacity:0;border:0;pointer-events:none';
      let done = false;
      const go = () => {
        if (done) return; done = true;
        try { f.contentWindow.focus(); f.contentWindow.print(); }
        catch (e) { log('✖ gọi in lỗi: ' + e.message); }
        resolve();
        setTimeout(() => { f.remove(); URL.revokeObjectURL(burl); }, 60000);
      };
      f.onload = () => setTimeout(go, 600);
      setTimeout(go, 5000);   // phòng khi onload không chạy
      f.src = burl;
      document.body.appendChild(f);
    });
  }

  const printQueue = [], printedAt = new Map();
  let printBusy = false;
  function enqueuePrint(req) {
    const key = req.url + '|' + (req.body || '');
    const last = printedAt.get(key);
    if (last && Date.now() - last < 15000) { log('🖨 bỏ qua (vừa in file này)'); return; }
    printedAt.set(key, Date.now());
    printQueue.push(req);
    pumpPrint();
  }
  async function pumpPrint() {
    if (printBusy) return;
    printBusy = true;
    while (printQueue.length) {
      const req = printQueue.shift();
      try {
        log('🖨 tải PDF… ' + (req.method === 'POST' ? '(POST) ' : '') + req.url.slice(-20));
        const blob = await fetchBlob(req);
        const type = (blob.type || '').toLowerCase();
        if (!type.includes('pdf')) throw new Error('không phải PDF (' + (type || 'không rõ loại') + ')');
        const burl = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
        log('🖨 mở hộp thoại in (' + Math.round(blob.size / 1024) + ' KB)');
        await printBlobUrl(burl);
      } catch (e) {
        log('✖ ' + e.message + ' → mở tab như bình thường');
        document.dispatchEvent(new CustomEvent(EVT.fallback, { detail: JSON.stringify({ url: req.url, fid: req.fid }) }));
      }
    }
    printBusy = false;
  }

  // Khoá chéo (1.0.2): đọc lần chạy gần nhất trong nhóm LOCK_GROUP (lưu GM → tải lại trang vẫn giữ)
  function xlockRec() { try { return JSON.parse(GM_getValue(XLOCK_KEY, '') || 'null'); } catch (_) { return null; } }
  function lockLeft(i) {
    if (!LOCK_NOS.has(i)) return 0;
    const r = xlockRec();
    if (!r || !LOCK_NOS.has(r.idx) || r.idx === i || typeof r.at !== 'number') return 0;
    const left = r.at + LOCK_MS - Date.now();
    return left > 0 && left <= LOCK_MS ? left : 0;   // đồng hồ máy bị chỉnh lùi → không khoá quá 75 giây
  }

  /* =====================================================================
   *  KHOA KHÁM BỆNH LẠNG GIANG – CẦU NỐI BỘ MÁY ↔ KHUNG (thay window.__ahd của P105)
   *  Kiểu chạy = TPL[n] (n = số khối DÒNG của P105). Dòng việc = { no, name, kieu, data, cls }.
   *  Lúc chạy: chép TPL[kieu], thay giá trị từng bước theo ô của khung giữa (ô trống = bỏ qua bước đó).
   * ===================================================================== */
  const FIELD_SEL = {
    '#txtCHANDOANBANDAU': 'chanDoanBanDau',
    '#txtKHAMBENH_MACH': 'mach', '#txtKHAMBENH_NHIETDO': 'nhietDo',
    '#txtKHAMBENH_HUYETAP_HIGH': 'haHigh', '#txtKHAMBENH_HUYETAP_LOW': 'haLow',
    '#txtKHAMBENH_NHIPTHO': 'nhipTho', '#txtKHAMBENH_SPO2': 'spo2',
    '#txtKHAMBENH_CANNANG': 'canNang', '#txtKHAMBENH_CHIEUCAO': 'chieuCao',
    '#txtKHAMBENH_TOANTHAN': 'khamToanThan', '#txtKHAMBENH_BOPHAN': 'khamBoPhan',
    '#txtLYDOVAOVIEN': 'lyDoVaoVien', '#txtQUATRINHBENHLY': 'quaTrinhBenhLy',
  };
  // Tiền sử: popup Khám chưa xác nhận ID → thử nhiều ID, không thấy trong 3 giây thì bỏ qua (không dừng)
  const TIENSU = [
    ['tienSuBanThan', '#txtTIENSUBANTHAN, #txtTIENSU_BANTHAN, #txtTIENSUBENHBANTHAN, #txtTIENSUBENH_BANTHAN', 'Tiền sử bản thân'],
    ['tienSuGiaDinh', '#txtTIENSUGIADINH, #txtTIENSU_GIADINH, #txtTIENSUBENHGIADINH, #txtTIENSUBENH_GIADINH', 'Tiền sử gia đình'],
  ];
  const KIEU = [
    { n: 1, ten: 'Khám → CLS → ký CA → in phiếu chỉ định (như Tuyến Giáp 3 chỉ số)' },
    { n: 2, ten: 'Khám → CLS → dừng kiểm tra giờ → ký CA; vòng 2 bệnh phụ → in chỉ định (như TG Full - Time)' },
    { n: 3, ten: 'Khám → CLS → ký CA; vòng 2 bệnh phụ → in chỉ định (như TG Full - Auto)' },
    { n: 4, ten: 'Khám → đơn thuốc mẫu 02 → ký → cấp toa, giờ kết thúc, Lưu (như COPD)' },
    { n: 14, ten: 'Khám → dừng để kê thuốc → ký → cấp toa, giờ kết thúc, Lưu (như Cấp Thuốc Tuyến Giáp)' },
    { n: 5, ten: 'Kết thúc khám – xử trí Khác, Lưu (như Kết Thúc Khám)' },
    { n: 6, ten: 'Cấp thuốc sau CLS – dừng để kê thuốc → ký → cấp toa, Lưu, đóng' },
    { n: 7, ten: 'Ký tờ điều trị (từ trang chủ)' },
    { n: 8, ten: 'Khám → CLS theo tick → ký CA, không khoá chéo (như CĐ Khám Sức Khỏe)' },
    { n: 9, ten: 'Khám → CLS → ký CA → in chỉ định; vòng 2 bệnh phụ (như Khám Bệnh Tổng Thể)' },
    { n: 10, ten: 'Khám → CLS → ký CA (như Viêm Phế quản, Tiền đình, Đau Bụng, SA Tuyến Giáp)' },
    { n: 15, ten: 'Khám → dừng ở Quá trình bệnh lý (không Lưu, không ký, popup để mở)' },   // 0.1.20 (44)
  ];
  // 0.1.1: các bước chi tiết từng kiểu chạy (hiện ở khung 📋 dưới ô chọn kiểu). Nhãn: 🔒 khoá chéo ⏱ chỉnh giờ ⏸ tạm dừng ✍ ký CA 🖨 in
  const MO_KHAM = 'Mở popup Khám (bấm Khám bệnh, có hộp xác nhận thì bấm OK)';
  const KIEU_BUOC = {
    15: { tag: '⏸', b: [MO_KHAM + ' → điền chẩn đoán ban đầu, sinh hiệu, khám toàn thân / bộ phận, ICD bệnh chính, bệnh phụ (ô trống thì bỏ qua)',
      'Thẻ Hỏi bệnh: lý do vào viện, quá trình bệnh lý, tiền sử', 'DỪNG: không Lưu, không CLS, không ký – popup Khám để mở cho bạn làm tiếp',
      '(Muốn đi tiếp nhập viện / chuyển tuyến: bấm 1 nút ở bước Xử trí – popup đang mở đúng BN thì giữ nguyên phần bạn sửa tay)'] },
    1: { tag: '🔒 ⏱ ✍ 🖨', b: [MO_KHAM + ' → điền chẩn đoán ban đầu, sinh hiệu, khám toàn thân / bộ phận, ICD bệnh chính, bệnh phụ (B3)',
      'Thẻ Hỏi bệnh: lý do vào viện, quá trình bệnh lý, tiền sử', 'B8 Chỉ định DV → B9 tick CLS theo khung giữa',
      'B11 giờ chỉ định CLS = giờ HIS + 1 phút 15 giây', 'Bật chặn tab ký CA → B13 Lưu & Ký CA → chờ 3 giây → tắt chặn',
      'B15–B16 mở menu In → in phiếu chỉ định'] },
    2: { tag: '🔒 ⏱ ⏸ ✍ 🖨', b: [MO_KHAM + ' → điền chẩn đoán, sinh hiệu, khám, ICD (chưa nhập bệnh phụ)',
      'Hỏi bệnh → B8–B9 CLS → B11 giờ CLS + 1 phút 15 giây', '⏸ B11.1 tạm dừng để kiểm tra giờ chỉ định (Ctrl / F9 chạy tiếp)',
      'Bật chặn tab → B13 Lưu & Ký CA', 'Vòng 2: mở lại popup Khám → nhập bệnh phụ → Lưu & Đóng', 'Tắt chặn tab → B15–B16 in phiếu chỉ định'] },
    3: { tag: '🔒 ⏱ ✍ 🖨', b: [MO_KHAM + ' → điền chẩn đoán, sinh hiệu, khám, ICD (chưa nhập bệnh phụ)',
      'Hỏi bệnh → B8–B9 CLS → B11 giờ CLS + 1 phút 15 giây', 'Bật chặn tab → B13 Lưu & Ký CA',
      'Vòng 2: mở lại popup Khám → nhập bệnh phụ → Lưu & Đóng', 'Tắt chặn tab → B15–B16 in phiếu chỉ định'] },
    4: { tag: '⏱ ✍ 🖨', b: [MO_KHAM + ' → chẩn đoán, sinh hiệu, khám, ICD nhập chắc chắn (không được thì dừng ✖), bệnh phụ',
      'Hỏi bệnh → kiểm tra lại ICD (bị xoá thì nhập lại)', 'B8 Chỉ định thuốc → B9 Đơn thuốc mẫu → B10 nhấp đúp mẫu 02 → chờ popup đóng',
      'B11 giờ dùng thuốc = giờ trong ô + 3 phút', 'B13 Lưu & Ký CA đơn thuốc → B14 in đơn thuốc',
      'B15 Phiếu Khám Bệnh: PP điều trị "Cấp toa cho về", xử trí "1-Cấp toa cho về", lãnh đạo khoa / viện đầu tiên',
      'B16 giờ kết thúc = random giờ HIS + 6 → + 90 phút, trước 11:30 / 16:30 (sau 16:30: ⏸ chỉnh tay)',
      'B17 Lưu → chờ HIS báo lưu xong (không bấm OK, không đóng phiếu)'] },
    14: { tag: '⏱ ⏸ ✍ 🖨', b: [MO_KHAM + ' → chẩn đoán, sinh hiệu, khám, ICD, bệnh phụ → Hỏi bệnh',
      'B8 Chỉ định thuốc → B11 giờ dùng thuốc + 3 phút', '⏸ B11.1 tạm dừng để tự kê thuốc',
      'B13 Lưu & Ký CA → B14 in đơn', 'B15 cấp toa (như kiểu 4)', 'B16 giờ kết thúc random giờ HIS + 6 phút, trước 11:30 / 16:30',
      'B17 Lưu → bấm OK → B18 in phiếu khám → B19 đóng phiếu'] },
    5: { tag: '', b: ['Không điền nội dung khám. Tự chọn điểm bắt đầu: Phiếu Khám Bệnh đang mở → từ B15; popup Khám đang mở → từ B2; chưa mở gì → mở popup Khám',
      'B2 bấm Xử trí → mở Phiếu Khám Bệnh', 'B15: PP điều trị "Khác", xử trí "9-Khác", lãnh đạo khoa / viện',
      'B17 Lưu → chờ HIS báo lưu xong (không bấm OK)', 'Không chỉnh giờ kết thúc'] },
    6: { tag: '⏸ ✍ 🖨', b: ['Không điền nội dung khám. ' + MO_KHAM + ' → B8 Chỉ định thuốc',
      '⏸ B11 tạm dừng để kê thuốc và chỉnh ngày giờ dùng', 'B13 Lưu & Ký CA → B14 in đơn',
      'B15 cấp toa (như kiểu 4) → B17 Lưu → bấm OK → B18 in phiếu khám', 'B19 chờ 2 giây → bấm Đóng → chờ 2 giây → đóng phiếu', 'Không chỉnh giờ kết thúc'] },
    7: { tag: '✍', b: ['Chạy từ trang chủ, không cần chọn BN (không chạy B0)', 'Bấm Ký số (2 lần) → rê chuột mở menu → chọn mục Ký tờ điều trị',
      'B3 bấm Ký CA – chờ tối đa 5 phút; có ô mật khẩu / PIN thì tự nhập', 'B4 bấm OK → B5 đóng khung CA'] },
    8: { tag: '✍ · không khoá chéo – luôn chạy được', b: [MO_KHAM + ' → chẩn đoán ban đầu "Khám sức khỏe", HA để trống, cân nặng 55, ICD Z00.0',
      'Hỏi bệnh: lý do vào viện và quá trình bệnh lý "Khám sức khỏe"', 'B8 Chỉ định DV → B9 tick CLS theo khung giữa (chưa tick thì không chạy)',
      'B13 Lưu & Ký CA', 'Không chỉnh giờ CLS'] },
    9: { tag: '🔒 ⏱ ✍ 🖨', b: [MO_KHAM + ' → chẩn đoán, sinh hiệu, khám, ICD nhập chắc chắn',
      'Hỏi bệnh → kiểm tra lại ICD → B8–B9 CLS → B11 giờ CLS + 1 phút 15 giây',
      'Bật chặn tab → B13 Lưu & Ký CA → chờ 3 giây → tắt chặn → B15–B16 in phiếu chỉ định',
      'Vòng 2: mở lại popup Khám → bệnh phụ (mặc định 9 mã) → Lưu & Đóng'] },
    10: { tag: '🔒 ⏱ ✍', b: [MO_KHAM + ' → chẩn đoán, sinh hiệu, khám, ICD, bệnh phụ → Hỏi bệnh',
      'B8–B9 CLS → B11 giờ CLS + 1 phút 15 giây → B13 Lưu & Ký CA', 'Kết thúc tại đây, không in'] },
  };
  const cloneJ = (o) => JSON.parse(JSON.stringify(o));
  function stepLists(p) {
    const out = [];
    (p.popups || []).forEach((po) => ['steps', 'afterSteps', 'endSteps'].forEach((k) => { if (Array.isArray(po[k])) out.push([po, k]); }));
    if (p.smart) ['kb', 'b2'].forEach((k) => { if (Array.isArray(p.smart[k])) out.push([p.smart, k]); });
    if (Array.isArray(p.home)) out.push([p, 'home']);
    return out;
  }
  function kieuInfo(n) {
    const p = TPL[n];
    const info = { kham: false, cls: false, icd: false, icdBatBuoc: false, ha: false, bp: false, hoiBenh: false, mau: '', canQT: false };
    if (!p) return info;
    info.canQT = !!p.canQT;   // 0.1.20 (44)
    stepLists(p).forEach(([o, k]) => o[k].forEach((s) => {
      if (s.type === 'input' && FIELD_SEL[s.selector] && !s.in) info.kham = true;
      if (s.type === 'input' && /HUYETAP/.test(s.selector || '')) info.ha = true;
      if (s.type === 'input' && s.selector === '#txtQUATRINHBENHLY') info.hoiBenh = true;
      if (s.type === 'cls') info.cls = true;
      if (s.type === 'combo' && s.selector === '#txtMACHANDOANRAVIEN') { info.icd = true; if (s.required) info.icdBatBuoc = true; }
      if (s.type === 'comboMulti' && s.bp) info.bp = true;
      if (s.label === 'B10') { const m = /^#\\3(\d)\s/.exec(s.selector || ''); if (m) info.mau = 'M' + m[1]; }
    }));
    return info;
  }
  // Nội dung mặc định của khối DÒNG n trong P105 (dùng làm dòng mẫu ban đầu)
  function tplData(n) {
    const d = {};
    const p = TPL[n];
    if (!p) return d;
    stepLists(p).forEach(([o, k]) => o[k].forEach((s) => {
      const f = s.type === 'input' && !s.in ? FIELD_SEL[s.selector] : '';
      if (f && !(f in d)) d[f] = String(s.value == null ? '' : s.value);
      if (s.type === 'combo' && s.selector === '#txtMACHANDOANRAVIEN' && !d.icdChinh) d.icdChinh = s.value;
      if (s.type === 'comboMulti' && s.bp && (s.values || []).length && !d.icdPhu) d.icdPhu = s.values.join(', ');
    }));
    return d;
  }
  function seeds() {
    const out = [];
    for (let n = 1; n <= 15; n++) {   // 16 = kiểu ẩn, không tạo dòng
      if (!TPL[n]) continue;
      out.push({ no: n, name: TPL[n].name, kieu: n >= 11 && n <= 13 ? 10 : n, data: tplData(n), cls: [] });
    }
    return out;
  }
  function buildProfile(line, f) {
    const base = TPL[line.kieu];
    if (!base) throw new Error('không có kiểu chạy số ' + line.kieu);
    const p = cloneJ(base);
    p.name = line.name || base.name;
    p.vaoKham = !p.home;   // 0.1.1: B0 – Vào khám trước mọi kiểu cần BN (kiểu 7 chạy từ trang chủ thì không)
    const icd = String(f.icdChinh || '').trim().toUpperCase();
    const phu = String(f.icdPhu || '').split(/[,;\s]+/).map((s) => s.trim().toUpperCase()).filter(Boolean);
    stepLists(p).forEach(([o, k]) => {
      const out = [];
      o[k].forEach((s) => {
        if (s.type === 'input' && !s.in && FIELD_SEL[s.selector]) { s.value = String(f[FIELD_SEL[s.selector]] == null ? '' : f[FIELD_SEL[s.selector]]).trim(); delete s.panel; }
        if (s.type === 'combo' && s.selector === '#txtMACHANDOANRAVIEN') { if (!icd) return; s.value = icd; }
        if (s.type === 'comboMulti' && s.bp) { s.bp = false; s.values = phu; }
        out.push(s);
        if (s.type === 'input' && s.selector === '#txtQUATRINHBENHLY') {
          TIENSU.forEach(([key, sel, label]) => {
            const v = String(f[key] || '').trim();
            if (v) out.push({ type: 'input', label, selector: sel, value: v, overwrite: true, mark: true, optional: 3000 });
          });
        }
      });
      o[k] = out;
    });
    return p;
  }

  HAD.engine = {
    KIEU, KIEU_LOCK, KIEU_BUOC, CLS_LIST, CLS_COMMON, CLS_396K, clsGroup, TPL,
    kieuInfo, seeds, build: buildProfile, tplData, ICD_NAME,   // 0.1.1
    setLockNos(arr) { LOCK_NOS = new Set((arr || []).map(Number)); },
    isRunning: () => running,
    isPaused: () => paused || userPause,
    activeIdx: () => activeIdx,
    lockLeft,
    // Chạy dòng việc số i với profile đã dựng. Trả về 'run' | 'resume' | 'busy' | 'lock' | 'paused-other'
    run(i, prof, cls) {
      if (paused || userPause) {
        if (i === activeIdx) { paused = false; userPause = false; log('  ▶ chạy tiếp (nút ▶)'); return 'resume'; }
        log('⚠ Đang tạm dừng ở "' + PANEL_LABEL + '" → bấm ▶ ở dòng đó, ' + CONFIG.resumeKey + ' hoặc bấm nhanh Ctrl để chạy tiếp');
        return 'paused-other';
      }
      if (running) { log('⚠ Đang chạy "' + PANEL_LABEL + '" – chờ xong hoặc bấm ⏹'); return 'busy'; }
      const left = lockLeft(i);   // khoá chéo 75 giây (như P105 1.0.2/1.0.6)
      if (left > 0) {
        const r = xlockRec();
        log('🔒 "' + prof.name + '" đang bị khoá chéo, còn ' + Math.ceil(left / 1000) + ' giây' + (r && PROFILES[r.idx] ? ' (vừa chạy "' + PROFILES[r.idx].name + '")' : ''));
        return 'lock';
      }
      if (LOCK_NOS.has(i)) {
        const r = xlockRec();
        const keep = r && r.idx === i && typeof r.at === 'number' && Date.now() - r.at < LOCK_MS && Date.now() >= r.at;
        if (keep) log('  (khoá chéo vẫn tính từ lần bấm đầu, còn ' + Math.ceil((r.at + LOCK_MS - Date.now()) / 1000) + ' giây)');
        else GM_setValue(XLOCK_KEY, JSON.stringify({ idx: i, at: Date.now() }));
      }
      PROFILES[i] = prof;
      RUN_CLS = (cls || []).slice();
      RUN_BN = prof.bn || null; RUN_VK = !!prof.vaoKham;   // 0.1.1: B0
      activeIdx = i;
      PANEL_LABEL = prof.name;
      CONFIG.popups = prof.popups;
      CONFIG.print.enabled = false;   // P105 1.0.1: tắt tự in – in bằng tay
      syncPrintAttr();
      log('▶ Chạy: ' + prof.name);
      ((prof.smart || prof.home) ? runSmart(prof) : runAll()).finally(() => { CONFIG.print.enabled = false; syncPrintAttr(); });
      return 'run';
    },
    stop() { cancelRun(); },
    resume() { if (paused || userPause) { paused = false; userPause = false; log('  ▶ chạy tiếp'); } },
    onKeyDown, onKeyUp, onMouseKey,
    openMenu(anchor) {   // bảng cài đặt chung của bộ máy: tự xác nhận CA, chặn tab, Dừng, Copy log
      if (menu.style.display !== 'none') { menu.style.display = 'none'; return; }
      menuIdx = -1; renderBp(-1); renderCls(-1);
      menu.style.display = 'block';
      const r = anchor ? anchor.getBoundingClientRect() : { left: 20, top: 20, bottom: 20 };
      const h = menu.offsetHeight || 180, w = menu.offsetWidth || 300;
      const top = r.bottom + 4 + h > window.innerHeight ? Math.max(0, r.top - 4 - h) : r.bottom + 4;
      menu.style.left = Math.max(0, Math.min(r.left - w + 40, window.innerWidth - w)) + 'px';
      menu.style.top = top + 'px';
    },
    logText: () => logLines.join('\n'),
  };
  // Tiện cho dò lỗi trong Console (F12): HISAD_ENGINE.PROFILES, HISAD_ENGINE.TPL
  try { unsafeWindow.HISAD_ENGINE = { PROFILES, TPL, CONFIG, checkHooks: () => checkHooks(true) }; } catch (_) {}
  log('Bộ máy nhiệm vụ sẵn sàng.');
})();

  } catch (e) { console.error('[KHOA KHÁM BỆNH LẠNG GIANG] MODULE B – BỘ MÁY DÒNG VIỆC (P105) lỗi:', e); }

  // ######################################################################
  // ##  MODULE A – KHUNG BẢNG + BÁO CÁO TRỰC (BVĐK Lạng Giang 1.5.8)
  // ######################################################################
  try {
(function () {
  'use strict';
  if (window.top !== window.self) return;

  const SCRIPT_NAME = 'KHOA KHÁM BỆNH LẠNG GIANG';
  const SCRIPT_VER = HAD.version;
  const ORIGIN_BASE = location.origin + '/vnpthis/main/manager.jsp';

  // ===== PHÂN LOẠI TRANG HIỆN TẠI =====
  const URL_FULL = location.href;
  const IS_NGOAITRU = /func=\.\.\/ngoaitru\/NGT02K001_KB_MHC_vs2/i.test(URL_FULL);
  const IS_SELDEPT  = /func=\.\.\/admin\/SelDept/i.test(URL_FULL);
  const IS_FRMMAIN  = /func=\.\.\/main\/frmMain/i.test(URL_FULL);
  const IS_PHC      = /func=\.\.\/noitru\/NTU01H001_PhongHanhChinh/i.test(URL_FULL);
  const IS_DTNT     = /func=\.\.\/noitru\/NTU02D021_BuongDieuTri/i.test(URL_FULL);
  const IS_NOITRU   = /func=\.\.\/noitru\//i.test(URL_FULL);
  const DTNT_URL    = ORIGIN_BASE + '?func=../noitru/NTU02D021_BuongDieuTri&loaitiepnhan=0';
  const PHC_URL     = ORIGIN_BASE + '?func=../noitru/NTU01H001_PhongHanhChinh&loaitiepnhan=0';
  const KB2_URL     = ORIGIN_BASE + '?func=../ngoaitru/NGT02K001_KB_MHC_vs2'; // Ngoại trú → Khám Bệnh 2
  const SELDEPT_URL = ORIGIN_BASE + '?func=../admin/SelDept';

  // B (v1.0.1): đối chiếu tên khoa hiện ra với tên khoa mong muốn (không dấu, không phân biệt hoa thường)
  function khoaNameMatches(optText, expected) {
    const a = String(optText || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/\s+/g, ' ').trim().toLowerCase();
    const b = String(expected || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!a || !b) return false;
    return a === b || a.startsWith(b + ' ') || b.startsWith(a + ' ');
  }

  // ===== TRANG THIẾT LẬP PHÒNG (SelDept) — ID CỐ ĐỊNH =====
  const SD_KHOA_SEL  = '#divSelectcboDEPT_ID';
  const SD_KHOA_TXT  = '#divSelecttxtDEPT_ID';
  const SD_PHONG_SEL = '#divSelectcboSUBDEPT_ID';
  const SD_PHONG_TXT = '#divSelecttxtSUBDEPT_ID';
  const SD_BTN_OK    = '#divSelectbtnOK';
  // v1.2.0: ID nút In phiếu, bấm sau khi tự ký CA xong ở Phiếu Khám (chỉ mở phiếu in, bạn tự in).
  // HIS dùng ID khác thì sửa ở đây (VD '#btnIn'); có thể ghi nhiều ID cách nhau dấu phẩy.
  const N1_PRINT_BTN = '#btnINPHIEU';
  // Phòng khám xuất phát cố định
  const ORIGIN_DEPT_CODE    = '139535'; // Khoa khám bệnh
  const ORIGIN_SUBDEPT_CODE = '139984'; // Phòng khám xuất phát
  // Mã khoa Nội trú (Cấp 1) theo id khoa
  const KHOA_CODES = {
    k_hscc:  '139537', // Khoa Hồi Sức cấp cứu - chống độc
    k_noi:   '139538', // Khoa Nội
    k_nhi:   '139541', // Khoa Nhi
    k_ngoai: '139539'  // Khoa Truyền Nhiễm
  };

  // ===== KHO LƯU TRỮ DÙNG CHUNG (GM) =====
  const K_KHOA     = 'hisad.khoa.v1';        // Cấp 1: [{ id, tenKhoa, maKhoa, tenPhong }]
  const K_MAU      = 'hisad.mau.v1';         // Cấp 2: [{ id, khoaId, tenMau, data: { ... } }]
  const K_CASES    = 'hisad.cases.v1';       // Hàng đợi ca bệnh theo mã BN (đẩy sang Bệnh Án, 3 & PPT)
  const K_ORIGIN   = 'hisad.origin.v1';      // Phòng xuất phát tại Khoa Khám bệnh
  const K_NAV      = 'hisad.nav.v1';         // Tác vụ chuyển tiếp xuyên trang
  const K_UI       = 'hisad.ui.v1';          // Vị trí thanh nổi & trạng thái đang chọn
  const K_TEST_CFG = 'hisad.testcfg.v1';     // Cấu hình ghép BN mẫu Test (Phiếu Khám <-> Bệnh Án)
  const K_REPORT   = 'hisad.report.v1';      // Báo cáo: thành phần trực, BN hiện có, số chuyển tuyến
  const K_REPORT_CT = 'hisad.report.ct.v1';  // BN chuyển tuyến (đọc từ PDF) theo ca trực: { key, items }
  const K_MAU_DEL  = 'hisad.mau.deleted.v1'; // id mẫu đã xóa trên máy, chờ đồng bộ lên Google Sheet
  const K_ACCOUNTS = 'hisad.accounts.v1';    // Danh sách tài khoản cục bộ: [{ username, password, writeCode }]
  const K_AUTH     = 'hisad.auth.v1';        // Tài khoản đang đăng nhập: { username } | null (Khách)
  const K_GS_CFG   = 'hisad.gsheet.v1';      // Cấu hình kết nối Google Sheet Web App (đã gắn cố định)
  const FIXED_GS_URL = 'https://script.google.com/macros/s/AKfycbyXgzngTX3719Jto9ViYhEkakyV1rCSvheKpcbcQv_mjLEZ16R-o44_tPQT1aea2E0B/exec';
  const K_CA_AUTO1 = 'hisad.ca.autosign1.v1';// Tùy chọn tự ký số ở Phiếu Khám
  const SS_CA_USER = 'hisad.ca.user.session';// Tài khoản CA lưu tạm trong phiên trình duyệt
  const SS_CA_PWD  = 'hisad.ca.pwd.session'; // Mật khẩu CA lưu tạm trong phiên trình duyệt

  const getCaUsername = () => {   // 0.1.2: dự phòng = Tài khoản CA nhập ở ⚙ cài đặt bộ máy
    try { return sessionStorage.getItem(SS_CA_USER) || String(GM_getValue('hisad.ca.user.v1', '') || ''); } catch (_) { return ''; }
  };
  const setCaUsername = (u) => {
    try {
      const v = String(u || '').trim();
      if (v) sessionStorage.setItem(SS_CA_USER, v);
      else sessionStorage.removeItem(SS_CA_USER);
    } catch (_) {}
  };
  const getCaPassword = () => {
    try { return sessionStorage.getItem(SS_CA_PWD) || ''; } catch (_) { return ''; }
  };
  const setCaPassword = (pwd) => {
    try {
      if (pwd) sessionStorage.setItem(SS_CA_PWD, String(pwd));
      else sessionStorage.removeItem(SS_CA_PWD);
    } catch (_) {}
  };
  const getAutoSignN1 = () => !!readJSON(K_CA_AUTO1, false);
  const setAutoSignN1 = (v) => writeJSON(K_CA_AUTO1, !!v);

  // ===== PHÂN QUYỀN TÀI KHOẢN & MẪU CẤP 2 =====
  const getCurrentUser = () => {
    const a = readJSON(K_AUTH, null);
    return (a && a.username) ? String(a.username).trim() : '';
  };
  const getCurrentAccountObj = () => {
    const u = getCurrentUser();
    if (!u) return null;
    const accs = readJSON(K_ACCOUNTS, []);
    return accs.find((a) => String(a.username || '').toLowerCase() === u.toLowerCase()) || null;
  };
  const getCurrentWriteCode = () => {
    const acc = getCurrentAccountObj();
    return (acc && acc.writeCode) ? String(acc.writeCode).trim() : '';
  };
  const setCurrentWriteCode = (code) => {
    const u = getCurrentUser();
    if (!u) return false;
    const accs = readJSON(K_ACCOUNTS, []);
    const idx = accs.findIndex((a) => String(a.username || '').toLowerCase() === u.toLowerCase());
    if (idx < 0) return false;
    accs[idx].writeCode = String(code || '').trim();
    writeJSON(K_ACCOUNTS, accs);
    return true;
  };
  const hasWriteCode = () => !!(getCurrentUser() && getCurrentWriteCode());
  const getGSheetCfg = () => ({ url: FIXED_GS_URL });
  const setGSheetCfg = (patch) => {
    const next = Object.assign(getGSheetCfg(), patch);
    writeJSON(K_GS_CFG, next);
    return next;
  };
  function callGoogleSheetAPI(url, payload) {
    return new Promise((resolve, reject) => {
      if (!url || !/^https:\/\/script\.google\.com\//i.test(url.trim())) {
        reject(new Error('URL Google Apps Script không hợp lệ (phải bắt đầu bằng https://script.google.com/...).'));
        return;
      }
      if (typeof GM_xmlhttpRequest !== 'function') {
        reject(new Error('Thiếu quyền GM_xmlhttpRequest trong Tampermonkey.'));
        return;
      }
      GM_xmlhttpRequest({
        method: 'POST',
        url: url.trim(),
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        data: JSON.stringify(payload),
        timeout: 25000,
        onload: (res) => {
          try {
            const data = JSON.parse(res.responseText || '{}');
            resolve(data);
          } catch (_) {
            reject(new Error('Phản hồi từ Google Sheet không phải JSON hợp lệ (kiểm tra quyền triển khai "Bất kỳ ai").'));
          }
        },
        onerror: () => reject(new Error('Lỗi kết nối mạng tới Google Apps Script.')),
        ontimeout: () => reject(new Error('Hết thời gian chờ Google Apps Script (25 giây).'))
      });
    });
  }
  const getCurrentAuthorLabel = () => getCurrentUser() || 'Khách';
  const getMauAuthor = (m) => (m && m.createdBy && String(m.createdBy).trim()) ? String(m.createdBy).trim() : 'Khách';
  const isGuestMau = (m) => getMauAuthor(m) === 'Khách';
  // Quyền xóa mẫu:
  // - Khách: chỉ xóa được mẫu do Khách tạo (không xóa được mẫu do Tài khoản tạo)
  // - Đã đăng nhập (user): xóa được mẫu do chính user tạo VÀ mẫu do Khách tạo
  const canDeleteMau = (m) => {
    const user = getCurrentUser();
    if (!user) return isGuestMau(m);
    return isGuestMau(m) || getMauAuthor(m) === user;
  };
  // Quyền sửa (ghi đè) mẫu: tương tự quyền xóa để Khách không sửa đè mẫu của Tài khoản
  const canEditMau = (m) => canDeleteMau(m);

  const DEFAULT_TEST_CFG = {
    enabled: false,
    n1MaBN: '',
    n1Ten:  '',
    n2MaBN: '',
    n2Ten:  ''
  };

  // ===== CẤP 4: CÁC Ô MẶC ĐỊNH CỦA BỆNH ÁN NỘI KHOA (NƠI 2 - BAN01NK01_NoiKhoa) =====
  const NOI2_DEFAULT_TEXT = 'hiện tại chưa phát hiện bất thường';
  const NOI2_EXTRA_FIELDS = [
    { key: 'n2_tuanHoan',   id: '#txtTUANHOAN',           label: 'Tuần hoàn',              def: 'Tim nhịp đều, T1T2 rõ, nghe không có tiếng tim bệnh lý' },
    { key: 'n2_hoHap',      id: '#txtHOHAP',              label: 'Hô hấp',                 def: 'Phổi rì rào phế nang êm, thông khí tốt,' },
    { key: 'n2_tieuHoa',    id: '#txtTIEUHOA',            label: 'Tiêu hóa',               def: 'Bụng mềm không chướng, gan lách không sờ thấy' },
    { key: 'n2_daVaMoDuoi', id: '#txtDAVAMODUOI',         label: 'Da và mô dưới da',       def: 'Da mềm, không khô, không bong' },
    { key: 'n2_thanTietNieu', id: '#txtTHANTIETNIEUSINHDUC', label: 'Thận - Tiết niệu - Sinh dục', def: 'hố thận 2 bên không sưng nóng' },
    { key: 'n2_thanKinh',   id: '#txtTHANKINH',           label: 'Thần kinh',              def: 'Không liệt thần kinh khu trú, ' },
    { key: 'n2_coXuongKhop',id: '#txtCOSUONGKHOP',        label: 'Cơ - Xương - Khớp',      def: 'Trương lực cơ tốt' },
    { key: 'n2_taiMuiHong', id: '#txtTAIMUIHONG',         label: 'Tai - Mũi - Họng',       def: 'hiện tại chưa phát hiện bất thường' },
    { key: 'n2_rangHamMat', id: '#txtRANGHAMMAT',         label: 'Răng - Hàm - Mặt',       def: 'hiện tại chưa phát hiện bất thường' },
    { key: 'n2_mat',        id: '#txtMAT',                label: 'Mắt',                    def: 'hiện tại chưa phát hiện bất thường' },
    { key: 'n2_ntddKhac',   id: '#txtNTDDKHAC',           label: 'Nội tiết, dinh dưỡng & khác', def: 'hiện tại chưa phát hiện bất thường' },
    { key: 'n2_cls',        id: '#txtXETNGHIEMCLS',       label: 'Xét nghiệm CLS cần làm', def: 'Tổng phân tích tế bào máu, Tổng phân tích nước tiểu, Creatinim, Glucose, GOT, GPT' },
    { key: 'n2_tienLuong',  id: '#txtTIENLUONG',          label: 'Tiên lượng',             def: 'Dè Dặt' },
    { key: 'n2_hdDieuTri',  id: '#txtHDDIEUTRI',          label: 'Hướng điều trị',         def: 'Nội Khoa' }
  ];
  // v1.5.0: lấy riêng 14 ô Bệnh Án Chi Tiết đã lưu trong mẫu
  function pickN2Fields(data) {
    const out = {};
    NOI2_EXTRA_FIELDS.forEach((f) => { const v = String((data || {})[f.key] || '').trim(); if (v) out[f.key] = v; });
    return out;
  }
  // v1.0.2: đã bỏ chế độ ghép BN Test — luôn tắt, bỏ qua cấu hình cũ còn lưu trên máy
  const getTestCfg = () => Object.assign({}, DEFAULT_TEST_CFG, { enabled: false });
  function mapTargetForNoi2(maBN, hoTen) {
    return { maBN: maBN || '', hoTen: hoTen || '', aliased: false };
  }
  // Tìm ca Phiếu Khám khớp với BN đang chọn (ưu tiên maBN -> họ tên + năm sinh/ngày sinh -> ca cục bộ gần nhất)
  function findCaseForNoi2(selectedMaBN, selectedHoTen, selectedNamSinh) {
    const cases = readJSON(K_CASES, []);
    if (!cases.length) return null;
    const m = String(selectedMaBN || '').trim().toUpperCase();
    const t = stripVN(selectedHoTen || '');
    const y = extractBirthYear(selectedNamSinh);

    if (m && !m.startsWith('TEMP_')) {
      const exact = cases.find((c) => String(c.maBN || '').trim().toUpperCase() === m);
      if (exact) return exact;
    }
    if (t) {
      const byName = cases.filter((c) => stripVN(c.hoTen || '') === t);
      if (byName.length === 1) return byName[0];
      if (byName.length > 1 && y) {
        const byYear = byName.filter((c) => extractBirthYear(c.ngaySinh || c.namSinh) === y);
        if (byYear.length === 1) return byYear[0];
      }
    }
    const localLast = typeof getLastLocalCase === 'function' ? getLastLocalCase() : null;
    if (localLast && (!m || m.startsWith('TEMP_')) && !t) return localLast;
    return null;
  }
  // Đối chiếu BN đang chọn trên lưới với ca dữ liệu — lệch thì báo lỗi (dừng)
  function assertGridPatientMatches(caseRec, stepLabel) {
    const sel = readSelectedPatientFromGrid();
    if (!sel.maBN && !sel.hoTen && !sel.maBA) {
      throw new Error(`[${stepLabel}] Chưa chọn bệnh nhân trên lưới — đã dừng.`);
    }
    const cm = String(caseRec.maBN || '').trim().toUpperCase();
    const sm = String(sel.maBN || '').trim().toUpperCase();
    if (cm && sm && !cm.startsWith('TEMP_') && !sm.startsWith('TEMP_')) {
      if (cm !== sm) {
        throw new Error(`[${stepLabel}] BN đang chọn (${sel.maBN} - ${sel.hoTen}) KHÁC ca dữ liệu (${caseRec.maBN} - ${caseRec.hoTen}) — đã dừng, không điền/ký.`);
      }
      return;
    }
    const cn = stripVN(caseRec.hoTen || ''), sn = stripVN(sel.hoTen || '');
    if (cn && sn && cn === sn) {
      const cy = extractBirthYear(caseRec.ngaySinh || caseRec.namSinh);
      const sy = extractBirthYear(sel.ngaySinh || sel.namSinh);
      if (!cy || !sy || cy === sy) return;
    }
    throw new Error(`[${stepLabel}] Không xác nhận được BN đang chọn (${sel.hoTen || sel.maBN || sel.maBA || '?'}) trùng ca dữ liệu (${caseRec.hoTen || caseRec.maBN || '?'}) — đã dừng.`);
  }

  const readJSON = (k, def) => {
    try { const v = GM_getValue(k, ''); return v ? JSON.parse(v) : def; }
    catch (_) { return def; }
  };
  const writeJSON = (k, v) => GM_setValue(k, JSON.stringify(v));
  const uid = () => 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);

  // ===== TIỆN ÍCH CHUNG =====
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const stripVN = (s) => String(s || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .replace(/\s+/g, ' ').trim().toLowerCase();
  const extractBirthYear = (val) => {
    const m = /(\d{4})/.exec(String(val || ''));
    return m ? m[1] : '';
  };

  const logLines = [];
  function log(msg) {
    const t = new Date().toLocaleTimeString('vi-VN');
    const line = `[${t}] ${msg}`;
    logLines.push(line);
    if (logLines.length > 2000) logLines.splice(0, 500);
    console.log(`[${SCRIPT_NAME}]`, msg);
    const st = document.getElementById('hisad-mini-status');
    if (st) st.textContent = msg;
    const lg = document.getElementById('hisad-log-line');
    if (lg) lg.textContent = line;
  }

  function allDocs(root = document, acc = []) {
    acc.push(root);
    root.querySelectorAll('iframe, frame').forEach((f) => {
      try { if (f.contentDocument) allDocs(f.contentDocument, acc); } catch (_) {}
    });
    return acc;
  }

  function visible(el) {
    if (!el || !el.ownerDocument) return false;
    try {
      const w = el.ownerDocument.defaultView;
      const s = w.getComputedStyle(el);
      return s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0' &&
             (el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0);
    } catch (_) { return false; }
  }

  function qs(sel, scope) {
    if (scope) return scope.querySelector(sel);
    for (const d of allDocs()) {
      const el = d.querySelector(sel);
      if (el) return el;
    }
    return null;
  }

  function qsVisible(sel, scope) {
    const docs = scope ? [scope] : allDocs();
    for (const d of docs) {
      for (const el of d.querySelectorAll(sel)) {
        if (visible(el)) return el;
      }
    }
    return null;
  }

  function clickEl(el) {
    if (!el) return;
    try { el.scrollIntoView({ block: 'center', behavior: 'instant' }); } catch (_) {}
    const w = el.ownerDocument.defaultView;
    ['mousedown', 'mouseup', 'click'].forEach((t) =>
      el.dispatchEvent(new w.MouseEvent(t, { bubbles: true, cancelable: true, view: w })));
  }

  function setValue(el, value) {
    if (!el) return;
    const w = el.ownerDocument.defaultView;
    const proto = el instanceof w.HTMLTextAreaElement ? w.HTMLTextAreaElement.prototype
                : el instanceof w.HTMLSelectElement   ? w.HTMLSelectElement.prototype
                : w.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, String(value ?? ''));
    ['input', 'change', 'blur'].forEach((t) => el.dispatchEvent(new w.Event(t, { bubbles: true })));
    try { if (w.jQuery) w.jQuery(el).trigger('change'); } catch (_) {}
  }

  function typeInto(el, value) {
    const w = el.ownerDocument.defaultView;
    el.focus();
    Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set.call(el, value);
    el.dispatchEvent(new w.Event('input', { bubbles: true }));
    const last = String(value).slice(-1);
    ['keydown', 'keypress', 'keyup'].forEach((t) =>
      el.dispatchEvent(new w.KeyboardEvent(t, { key: last, bubbles: true, cancelable: true })));
  }

  function pressKey(el, key, keyCode) {
    const w = el.ownerDocument.defaultView;
    ['keydown', 'keypress', 'keyup'].forEach((t) =>
      el.dispatchEvent(new w.KeyboardEvent(t, { key, code: key, keyCode, which: keyCode, bubbles: true, cancelable: true })));
  }

  function byText(texts, scope, selector = 'button, a, input[type=button], input[type=submit], span, div, li') {
    const list = (Array.isArray(texts) ? texts : [texts]).map(stripVN);
    const docs = scope ? [scope] : allDocs();
    for (const d of docs) {
      let best = null;
      for (const n of d.querySelectorAll(selector)) {
        if (!visible(n)) continue;
        const t = stripVN(n.value || n.textContent);
        if (!t) continue;
        if (list.some((x) => t === x || (t.includes(x) && t.length <= x.length + 12))) {
          if (!best || (n.textContent || '').length < (best.textContent || '').length) best = n;
        }
      }
      if (best) return best;
    }
    return null;
  }

  let running = false, stopFlag = false;
  function notifyBusy() {
    log('⏳ Script đang chạy — bấm "⛔ Stop" nếu bị kẹt.');
    alert('⏳ Script đang chạy một tác vụ khác.\nChờ chạy xong, hoặc bấm "⛔ Stop" nếu bị kẹt rồi chạy lại.');
  }
  async function waitUntil(fn, timeout = 12000, label = '') {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (stopFlag) throw new Error('Đã dừng theo yêu cầu');
      const v = fn();
      if (v) return v;
      await sleep(80);
    }
    throw new Error('Hết thời gian chờ ' + label);
  }

  function visibleConfirm(sel = '#alertify-ok') {
    for (const d of allDocs()) {
      for (const b of d.querySelectorAll(sel)) {
        if (visible(b) && !b.closest('.alertify-hidden')) return b;
      }
    }
    return null;
  }

  let confirmTimer = null;
  function startAutoConfirm() {
    if (confirmTimer) return;
    confirmTimer = setInterval(() => {
      const b = visibleConfirm();
      if (!b) return;
      const m = b.ownerDocument.querySelector('.alertify-message');
      const txt = norm(m ? m.textContent : '');
      if (txt.includes('trùng') || txt.includes('đã được chỉ định')) return;
      log('Tự bấm OK hộp thoại: ' + (txt.slice(0, 60) || '(trống)'));
      clickEl(b);
    }, 150);
  }
  function stopAutoConfirm() {
    if (confirmTimer) { clearInterval(confirmTimer); confirmTimer = null; }
  }

  // ===== CHẶN TAB IN (CHỈ DÙNG RIÊNG Ở NƠI 2 KHI KÝ SỐ) =====
  let printBlockBackups = [];
  function blockPrintTabs(extraWins = []) {
    restorePrintTabs();
    const wins = [window];
    try { if (typeof unsafeWindow !== 'undefined' && unsafeWindow && !wins.includes(unsafeWindow)) wins.push(unsafeWindow); } catch (_) {}
    (Array.isArray(extraWins) ? extraWins : [extraWins]).forEach((w) => {
      if (w && !wins.includes(w)) wins.push(w);
    });
    wins.forEach((w) => {
      try {
        const origOpen = w.open;
        w.open = function () {
          log('🚫 [Bệnh Án] Đã chặn tự mở tab in sau khi ký số.');
          return null;
        };
        printBlockBackups.push({ win: w, origOpen });
      } catch (_) {}
    });
  }
  function restorePrintTabs() {
    while (printBlockBackups.length) {
      const item = printBlockBackups.pop();
      try { item.win.open = item.origOpen; } catch (_) {}
    }
  }

  // ===== HỦY TOÀN BỘ QUÁ TRÌNH (NGẮT KHẨN CẤP MỌI BƯỚC & CHUYỂN TRANG) =====
  function cancelAllWorkflow(showAlert = false) {
    stopFlag = true;
    running = false;
    stopAutoConfirm();
    restorePrintTabs();
    log('⛔ Đã Stop toàn bộ quá trình!');
    if (showAlert) alert('⛔ Đã Stop toàn bộ quá trình tự động!');
  }

  // Tùy chọn hợp lệ (bỏ dòng "-- Chọn --", rỗng, -1)
  const isRealOption = (o) => {
    const v = String(o.value || '').trim(), t = stripVN(o.textContent);
    return !o.disabled && v !== '' && v !== '-1' && t !== '' && !/^-*\s*(chon|tat ca)/.test(t);
  };

  // ===== ĐỌC KHOA/PHÒNG HIỆN TẠI Ở THANH ĐÁY VNPT HIS =====
  function readCurrentDeptRoom() {
    const bodyText = (document.body ? document.body.innerText : '') || '';
    // Định dạng đáy HIS: "Khoa: Khoa khám bệnh đa khoa - Phòng: Nội 5"
    const m = /Khoa\s*:\s*([^\n\r-]+?(?:\s*-\s*[^\n\r]+?)?)\s*-\s*Phòng\s*:\s*([^\n\r]+)/i.exec(bodyText);
    if (m) {
      return { khoa: m[1].trim(), phong: m[2].replace(/Nhấn F2.*$/i, '').trim() };
    }
    // Dự phòng: tìm trong footer / span đáy
    const nodes = [...document.querySelectorAll('footer, .footer, #footer, span, div')];
    for (const n of nodes) {
      const t = (n.textContent || '').replace(/\s+/g, ' ').trim();
      if (t.length < 180 && /Khoa\s*:/i.test(t) && /Phòng\s*:/i.test(t)) {
        const km = /Khoa\s*:\s*(.+?)\s*-\s*Phòng\s*:\s*(.+)$/i.exec(t);
        if (km) return { khoa: km[1].trim(), phong: km[2].replace(/Nhấn F2.*$/i, '').trim() };
      }
    }
    return { khoa: '', phong: '' };
  }

  // ===== DỮ LIỆU MẶC ĐỊNH BAN ĐẦU (Cấp 1 & Cấp 2) =====
  function ensureSeedData() {
    let khoas = readJSON(K_KHOA, null);
    if (!Array.isArray(khoas) || !khoas.length) {
      khoas = [
        { id: 'k_hscc',  tenKhoa: 'Khoa Hồi Sức cấp cứu - chống độc', maKhoa: KHOA_CODES.k_hscc },
        { id: 'k_noi',   tenKhoa: 'Khoa Nội', maKhoa: KHOA_CODES.k_noi },
        { id: 'k_nhi',   tenKhoa: 'Khoa Nhi', maKhoa: KHOA_CODES.k_nhi },
        { id: 'k_ngoai', tenKhoa: 'Khoa Truyền Nhiễm', maKhoa: KHOA_CODES.k_ngoai }
      ];
      writeJSON(K_KHOA, khoas);
    } else {
      let changed = false;
      khoas.forEach((k) => {
        if (k.id === 'k_ngoai' || stripVN(k.tenKhoa) === 'khoa ngoai tong hop') {
          if (k.tenKhoa !== 'Khoa Truyền Nhiễm') {
            k.tenKhoa = 'Khoa Truyền Nhiễm';
            changed = true;
          }
        }
        // v1.0.22: ghi đè mã khoa đúng cho máy đang dùng (giữ nguyên tên & mẫu bệnh)
        if (KHOA_CODES[k.id] && k.maKhoa !== KHOA_CODES[k.id]) {
          k.maKhoa = KHOA_CODES[k.id];
          changed = true;
        }
      });
      if (changed) writeJSON(K_KHOA, khoas);
    }
    let maus = readJSON(K_MAU, null);
    if (!Array.isArray(maus)) {
      maus = [];
      writeJSON(K_MAU, maus);
    }
  }
  ensureSeedData();

  // ===== TÌM FIELD THEO SELECTOR HOẶC NHÃN TIẾNG VIỆT (DỰ PHÒNG CHẮC CHẮN) =====
  // v1.0.4: exclude = Set các ô đã được điền bởi mục khác (không cho 2 mục ghi đè cùng 1 ô)
  function findFieldBySelectorsOrLabel(doc, selectors, labelKeywords, tagFilter = 'input, textarea, select', exclude = null) {
    const ok = (el) => el && !(exclude && exclude.has(el));
    for (const sel of selectors) {
      const el = [...doc.querySelectorAll(sel)].find((e) => ok(e) && visible(e));
      if (el) return el;
    }
    for (const sel of selectors) {
      const el = [...doc.querySelectorAll(sel)].find(ok);
      if (el) return el;
    }
    // Dự phòng tìm theo nhãn tiếng Việt cạnh ô nhập
    const keys = labelKeywords.map(stripVN);
    const allLabels = [...doc.querySelectorAll('label, td, th, span, div')];
    for (const lb of allLabels) {
      if (lb.children.length > 2) continue;
      const t = stripVN(lb.textContent);
      if (!t || t.length > 60) continue;
      if (!keys.some((k) => t.includes(k))) continue;
      const row = lb.closest('tr, .form-group, .row') || lb.parentElement;
      if (!row) continue;
      // v1.0.4: chỉ nhận ô nằm SAU nhãn (tránh lấy nhầm ô của mục phía trên cùng hàng/khối)
      const candidates = [...row.querySelectorAll(tagFilter)].filter((e) =>
        e.type !== 'hidden' && !e.readOnly && !e.disabled && ok(e) &&
        (lb.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING || lb.contains(e)));
      const vis = candidates.find(visible);
      if (vis) return vis;
      if (candidates[0]) return candidates[0];
    }
    return null;
  }

  // ===== CHỌN OPTION TRONG <SELECT> THÔNG MINH (THEO MÃ HOẶC TÊN KHÔNG DẤU) =====
  function matchSelectOption(sel, targetValue, targetTexts = []) {
    if (!sel || sel.tagName !== 'SELECT') return null;
    const realOpts = [...sel.options].filter((o) => {
      const v = String(o.value || '').trim();
      const t = stripVN(o.textContent);
      return !o.disabled && v !== '' && v !== '-1' && t !== '' && !/^-*\s*(chon|tat ca)/.test(t);
    });
    if (!realOpts.length) return null;

    if (targetValue) {
      const tv = String(targetValue).trim().toLowerCase();
      const byVal = realOpts.find((o) => String(o.value).trim().toLowerCase() === tv);
      if (byVal) return byVal;
      const byTextCode = realOpts.find((o) => stripVN(o.textContent).includes(tv));
      if (byTextCode) return byTextCode;
    }

    const wants = (Array.isArray(targetTexts) ? targetTexts : [targetTexts])
      .filter(Boolean).map(stripVN);
    for (const w of wants) {
      let f = realOpts.find((o) => stripVN(o.textContent) === w);
      if (f) return f;
      f = realOpts.find((o) => stripVN(o.textContent).startsWith(w));
      if (f) return f;
      f = realOpts.find((o) => stripVN(o.textContent).includes(w));
      if (f) return f;
      // So khớp đảo chiều (tên ngắn gọn trong option)
      f = realOpts.find((o) => w.includes(stripVN(o.textContent)) && stripVN(o.textContent).length >= 4);
      if (f) return f;
    }
    return null;
  }

  async function pickSelect(doc, selOrFn, targetValue, targetTexts, fallbackFirst = false, timeout = 10000, label = '') {
    const getSel = typeof selOrFn === 'function' ? selOrFn : () => doc.querySelector(selOrFn);
    const sel = await waitUntil(() => {
      const x = getSel();
      if (!x || x.tagName !== 'SELECT') return null;
      const hasReal = [...x.options].some((o) => {
        const v = String(o.value || '').trim(), t = stripVN(o.textContent);
        return !o.disabled && v !== '' && v !== '-1' && t !== '' && !/^-*\s*(chon|tat ca)/.test(t);
      });
      return hasReal ? x : null;
    }, timeout, label || 'ô chọn');

    let opt = matchSelectOption(sel, targetValue, targetTexts);
    if (!opt && fallbackFirst) {
      opt = [...sel.options].find((o) => {
        const v = String(o.value || '').trim(), t = stripVN(o.textContent);
        return !o.disabled && v !== '' && v !== '-1' && t !== '' && !/^-*\s*(chon|tat ca)/.test(t);
      });
    }
    if (!opt) throw new Error(`Không tìm thấy lựa chọn "${targetTexts || targetValue}" trong ${label || sel.id}`);
    if (sel.value !== opt.value) {
      sel.focus();
      setValue(sel, opt.value);
      await sleep(150);
      if (sel.value !== opt.value) setValue(sel, opt.value);
    }
    log(`  ✔ chọn ${label || sel.id}: "${opt.textContent.trim()}"`);
    return opt;
  }

  // ===== TÌM POPUP (IFRAME) GIỐNG P104 =====
  const KHAM_SPEC = { id: 'dlgKhamifmView', srcMatch: 'NGT02K002_KhamBenhHoiBenh' };
  const PHIEU_KB_SPEC = { id: 'dlgPhieuKBifmView', srcMatch: 'NGT02K005_phieukhambenh' };
  const BENH_AN_SPEC  = { id: 'divDlgBenhAnDetailifmView', srcMatch: 'BAN01NK01_NoiKhoa' };
  const CA_LOGIN_SPEC = { id: 'divCALOGINifmView', srcMatch: 'CA_LOGIN_FORM_KYCAP' };
  const PHIEU_DT_SPEC = { id: 'divDlgPhieuDieuTriifmView', srcMatch: 'NGT02K015_PhieuDT' };

  // ===== CHỈ NHẬN POPUP ĐANG HIỂN THỊ & CÓ NỘI DUNG MỚI (v1.0) =====
  // HIS chỉ ẩn iframe khi đóng popup → phải bỏ qua khung cũ đã ẩn / tài liệu cũ
  const frameDoc = (f) => { try { return f ? f.contentDocument : null; } catch (_) { return null; } };
  function snapshotPopupDocs(spec) {
    return findPopups(spec).map(frameDoc).filter(Boolean);
  }
  // Chờ popup đang hiển thị có tài liệu MỚI (khác prevDocs). Sau graceMs vẫn cùng tài liệu cũ
  // nhưng popup đang hiện thì chấp nhận (HIS có thể dùng lại khung mà không tải lại).
  async function waitFreshPopupDoc(spec, extraSel, prevDocs, ready, timeout, label, graceMs = 5000) {
    const t0 = Date.now();
    return waitUntil(() => {
      const f = findPopup(spec) || (extraSel ? qsVisible(extraSel) : null);
      const d = frameDoc(f);
      if (!d || d.readyState !== 'complete' || !d.body) return null;
      if (prevDocs && prevDocs.includes(d) && Date.now() - t0 < graceMs) return null;
      return ready(d) ? d : null;
    }, timeout, label);
  }

  // ===== HÀM TỰ KÝ SMART CA DÙNG CHUNG (PHIẾU KHÁM & BỆNH ÁN) =====
  // prevCaDocs: chụp bằng snapshotPopupDocs(CA_LOGIN_SPEC) TRƯỚC khi bấm nút ký
  async function handleSmartCASign(contextLabel = 'Ký số CA', prevCaDocs = []) {
    const pwd = getCaPassword();
    if (!pwd) {
      throw new Error(`Chưa nhập Mật khẩu CA (${contextLabel}). Hãy nhập Mật khẩu CA trước khi chạy.`);
    }
    log(`🔐 [${contextLabel}] Đang chờ hộp thoại Smart CA mới...`);
    const caDoc = await waitFreshPopupDoc(
      CA_LOGIN_SPEC,
      'iframe[src*="CA_LOGIN_FORM_KYCAP" i]',
      prevCaDocs,
      (d) => d.querySelector('#password') && d.querySelector('#btnConfirm'),
      20000,
      'hộp thoại Smart CA (ô #password & nút #btnConfirm)'
    );
    const caFrameEl = (caDoc.defaultView && caDoc.defaultView.frameElement) || null;

    await sleep(300);
    const userVal = getCaUsername();
    const userEl = caDoc.querySelector('#username');
    if (userEl && userVal) {
      userEl.focus();
      setValue(userEl, userVal);
      await sleep(150);
    }
    const pwdEl = caDoc.querySelector('#password');
    const btnOk = caDoc.querySelector('#btnConfirm');
    pwdEl.focus();
    setValue(pwdEl, pwd);
    await sleep(200);

    log(`✍ [${contextLabel}] Đã điền ${userVal ? 'Tài khoản & ' : ''}Mật khẩu CA → Bấm "Xác nhận" (#btnConfirm)...`);
    if (typeof btnOk.click === 'function') btnOk.click();
    else clickEl(btnOk);

    // Chờ ĐÚNG hộp thoại Smart CA vừa điền đóng lại (ẩn, bị gỡ, hoặc tải sang tài liệu khác)
    await waitUntil(() => {
      if (!caFrameEl || !caFrameEl.isConnected) return true;
      if (!visible(caFrameEl)) return true;
      return frameDoc(caFrameEl) !== caDoc;
    }, 25000, 'đóng hộp thoại Smart CA sau khi ký');
    await sleep(500);
    log(`✔ [${contextLabel}] Đã hoàn tất ký số Smart CA!`);
  }

  function findPopups(spec) {
    const out = [];
    for (const d of allDocs()) {
      if (spec.id) d.querySelectorAll(`[id="${spec.id}"]`).forEach((n) => out.push(n));
      if (spec.srcMatch) {
        d.querySelectorAll(`iframe[src*="${spec.srcMatch}"]`).forEach((n) => {
          if (!out.includes(n)) out.push(n);
        });
      }
    }
    return out;
  }
  const findPopup = (spec) => findPopups(spec).filter(visible).pop() || null;

  // ===== NHẬP MÃ ICD CHẮC CHẮN (TÁI SỬ DỤNG LÕI P104) =====
  function findSuggestionExact(el, code) {
    const r = el.getBoundingClientRect();
    const re = new RegExp('^\\s*' + code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![.\\d])', 'i');
    const near = (n) => {
      const nr = n.getBoundingClientRect();
      return (nr.top >= r.bottom - 6 && nr.top - r.bottom < 400) ||
             (nr.bottom <= r.top + 6 && r.top - nr.bottom < 400);
    };
    for (const sel of ['li', 'tr', 'a, td, div, span']) {
      for (const n of el.ownerDocument.querySelectorAll(sel)) {
        if (n === el || n.contains(el) || !visible(n)) continue;
        const t = (n.textContent || '').trim();
        if (!t || t.length > 300 || !re.test(t)) continue;
        if (near(n)) return n;
      }
    }
    return null;
  }

  async function fillIcdMain(doc, code) {
    const want = String(code || '').trim().toUpperCase();
    if (!want) return;
    const el = await waitUntil(() => doc.querySelector('#txtMACHANDOANRAVIEN'), 10000, '#txtMACHANDOANRAVIEN');
    const nameEl = doc.querySelector('#txtCHANDOANRAVIEN');
    const hidEl = doc.querySelector('#hidICD_RAVIEN');
    const oldCode = el.value, oldName = nameEl ? nameEl.value : '';

    if (oldCode.trim().toUpperCase() === want && (!nameEl || oldName.trim())) {
      log(`  Bệnh chính đã là ${want}, giữ nguyên`);
      return;
    }

    const ok = () => {
      const c = String(el.value || '').trim().toUpperCase();
      const hidOk = hidEl && hidEl.value.trim().toUpperCase() === want;
      const nameOk = nameEl && nameEl.value.trim() && (nameEl.value !== oldName || oldCode.trim().toUpperCase() === want);
      return (c === want || hidOk) && (nameEl ? nameOk : true);
    };

    const methods = [
      ['Enter', async () => pressKey(el, 'Enter', 13)],
      ['↓ + Enter', async () => { pressKey(el, 'ArrowDown', 40); await sleep(250); pressKey(el, 'Enter', 13); }],
      ['Click gợi ý', async (sug) => { clickEl(sug); const a = sug.querySelector('a, td'); if (a) clickEl(a); }]
    ];

    for (let attempt = 1; attempt <= 2; attempt++) {
      for (const [mName, act] of methods) {
        if (attempt > 1 || mName !== 'Enter') { setValue(el, ''); await sleep(250); }
        typeInto(el, want);
        let sug = null;
        try { sug = await waitUntil(() => findSuggestionExact(el, want), 9000, 'gợi ý ICD ' + want); }
        catch (e) { if (stopFlag) throw e; sug = null; }
        if (!sug) { log(`  ⚠ lần ${attempt}: không thấy gợi ý ICD ${want}`); break; }
        await act(sug);
        try { await waitUntil(ok, 3000, 'tên bệnh chính'); }
        catch (e) { if (stopFlag) throw e; continue; }
        el.style.outline = '2px solid #ff9800';
        if (nameEl) nameEl.style.outline = '2px solid #ff9800';
        log(`  ✔ Bệnh chính: ${el.value} - ${nameEl ? nameEl.value : ''}`);
        return;
      }
    }
    el.style.outline = '3px solid #d50000';
    throw new Error(`Không nhập được mã bệnh chính ${want} – kiểm tra lại mã ICD`);
  }

  async function fillIcdSecondary(doc, rawCodes) {
    const codes = String(rawCodes || '').split(/[,;\s]+/).map((s) => s.trim().toUpperCase()).filter(Boolean);
    if (!codes.length) return;
    const el = await waitUntil(() => doc.querySelector('#txtMACHANDOANRAVIEN_KEMTHEO'), 8000, '#txtMACHANDOANRAVIEN_KEMTHEO');
    const listText = () => {
      const l = doc.querySelector('#txtCHANDOANRAVIEN_KEMTHEO, #txtCHANDOANRAVIEN_KHAC');
      return l ? String(l.value || l.textContent || '').toUpperCase() : '';
    };
    for (const code of codes) {
      if (stopFlag) throw new Error('Đã dừng');
      if (listText().includes(code)) { log(`  Bệnh phụ ${code} đã có`); continue; }
      const got = () => el.value.trim().toUpperCase() !== code || listText().includes(code);
      let done = false;
      const methods = [
        async () => pressKey(el, 'Enter', 13),
        async () => { pressKey(el, 'ArrowDown', 40); await sleep(250); pressKey(el, 'Enter', 13); },
        async (sug) => { clickEl(sug); const a = sug.querySelector('a, td'); if (a) clickEl(a); }
      ];
      for (let k = 0; k < 2 && !done; k++) {
        for (const act of methods) {
          setValue(el, ''); await sleep(200);
          typeInto(el, code);
          let sug = null;
          try { sug = await waitUntil(() => findSuggestionExact(el, code), 7000, 'gợi ý ' + code); }
          catch (e) { if (stopFlag) throw e; sug = null; }
          if (!sug) break;
          await act(sug);
          try { await waitUntil(got, 2500, 'nhận ' + code); done = true; log(`  ✔ Bệnh phụ: ${code}`); break; }
          catch (e) { if (stopFlag) throw e; }
        }
      }
      if (!done) { setValue(el, ''); log(`  ⚠ Bỏ qua bệnh phụ lỗi: ${code}`); }
      await sleep(300);
    }
  }

  // ===== ĐỌC THÔNG TIN BỆNH NHÂN ĐANG CHỌN TRÊN LƯỚI NGOẠI TRÚ / NỘI TRÚ =====
  function readSelectedPatientFromGrid() {
    const res = { maBN: '', maBA: '', hoTen: '', ngaySinh: '', namSinh: '', tuoi: null, donViTuoi: 'Tuổi' };
    try {
      let row = null;
      for (const d of allDocs()) {
        row = d.querySelector('tr.jqgrow.ui-state-highlight, tr.jqgrow[aria-selected="true"]');
        if (row && visible(row)) break;
      }
      if (!row) return res;
      const getByDesc = (pats) => {
        for (const td of row.querySelectorAll('td[aria-describedby]')) {
          const ad = (td.getAttribute('aria-describedby') || '').toUpperCase();
          if (pats.some((p) => ad.endsWith('_' + p) || ad.includes(p))) {
            const v = (td.textContent || '').replace(/\s+/g, ' ').trim();
            if (v) return v;
          }
        }
        return '';
      };
      const getExact = (name) => {
        for (const td of row.querySelectorAll('td[aria-describedby]')) {
          const ad = (td.getAttribute('aria-describedby') || '').toUpperCase();
          if (ad.endsWith('_' + name)) { const v = (td.textContent || '').trim(); if (v) return v; }
        }
        return '';
      };
      res.khamBenhId = getExact('KHAMBENHID');
      res.hoSoBenhAnId = getExact('HOSOBENHANID');
      res.maBN = getByDesc(['MABENHNHAN', 'MABN']);
      res.maBA = getByDesc(['MABENHAN', 'SOBA']);
      res.hoTen = getByDesc(['TENBENHNHAN', 'HOTEN', 'TENNGUOIBENH']);
      res.ngaySinh = getByDesc(['NGAYSINH']);
      res.namSinh = getByDesc(['NAMSINH', 'NS']);
      const tuoiRaw = getByDesc(['TUOI']);
      const dvtRaw = getByDesc(['DONVITUOI', 'DVTUOI']);

      if (dvtRaw) res.donViTuoi = dvtRaw;
      if (tuoiRaw) {
        const m = /(\d+)/.exec(tuoiRaw);
        if (m) res.tuoi = parseInt(m[1], 10);
        if (/tháng|thang/i.test(tuoiRaw)) res.donViTuoi = 'Tháng';
        else if (/ngày|ngay/i.test(tuoiRaw)) res.donViTuoi = 'Ngày';
      }
      if (res.tuoi === null) {
        const yr = extractBirthYear(res.namSinh || res.ngaySinh);
        if (yr) res.tuoi = Math.max(0, new Date().getFullYear() - parseInt(yr, 10));
      }
    } catch (_) {}
    return res;
  }

  function calcEffectiveAgeYears(tuoiVal, donVi) {
    if (tuoiVal === '' || tuoiVal === null || tuoiVal === undefined || isNaN(Number(tuoiVal))) return null;
    const n = Number(tuoiVal);
    const u = stripVN(donVi || 'tuoi');
    if (u.includes('thang')) return n / 12;
    if (u.includes('ngay')) return n / 365;
    return n;
  }

  // 0.1.1: bỏ quy tắc Huyết áp theo tuổi (HA để trống ở mọi tuổi vẫn chạy được)

  // =====================================================================
  // ===== BÁO CÁO TRỰC NGOÀI GIỜ & XUẤT POWERPOINT GIAO BAN (v1.0.2) =====
  // =====================================================================
  const RP_COLORS = {
    primary: '0F4C5C', accent: 'E36414', ink: '1B2A30', muted: '5F8D96',
    light: 'EEF4F5', border: 'DBE4E6', peach: 'F9C9A8', red: '9A031E', pink: 'FBE3D3', white: 'FFFFFF'
  };
  const RP_HEAD_FONT = 'Cambria';
  const RP_BODY_FONT = 'Calibri';

  // --- Chuẩn hoá chuỗi để so khớp (không dấu, bỏ hết ký tự không phải chữ/số) ---
  const rpPlain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const rpKey = (s) => rpPlain(s).replace(/[^a-z0-9]/g, '');
  const rpClean = (s) => String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  const rpEsc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const rpCap = (s) => { const t = rpClean(s); return t ? t.charAt(0).toUpperCase() + t.slice(1) : ''; };
  const pad2 = (n) => String(n).padStart(2, '0');
  const fmtDMY = (d) => `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
  const fmtHM = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

  // --- Ca trực ngoài giờ ---
  // • Ngày thường: mùa hè 15/04 → hết 14/10 bắt đầu 17h00; mùa đông bắt đầu 16h30; kết thúc 07h00 hôm sau
  // • Ngày nghỉ (Thứ 7, Chủ nhật, ngày lễ — v1.0.5): trực 24 giờ 07h00 → 06h59 hôm sau, hai mùa cùng giờ
  function rpIsSummer(d) {
    const md = (d.getMonth() + 1) * 100 + d.getDate();
    return md >= 415 && md <= 1014;
  }
  // Danh sách ngày lễ — gắn cứng năm 2027 (năm sau cập nhật thêm vào đây). Khoảng ngày tính cả 2 đầu.
  const RP_HOLIDAYS = [
    ['2027-01-01', '2027-01-03', 'Tết Dương lịch'],
    ['2027-02-04', '2027-02-10', 'Tết Nguyên đán'],
    ['2027-04-16', '2027-04-18', 'Giỗ Tổ Hùng Vương'],
    ['2027-04-30', '2027-05-03', 'Lễ 30/4 & 1/5'],
    ['2027-07-27', '2027-07-27', 'Ngày Tri ân 27/7'],
    ['2027-09-02', '2027-09-05', 'Quốc khánh 2/9'],
    ['2027-11-24', '2027-11-24', 'Ngày Văn hóa 24/11']
  ];
  const rpYMD = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  function rpHolidayName(d) {
    const k = rpYMD(d);
    const h = RP_HOLIDAYS.find(([a, b]) => k >= a && k <= b);
    return h ? h[2] : '';
  }
  // Loại ngày: '' = ngày thường; còn lại là tên ngày nghỉ (ưu tiên tên ngày lễ)
  function rpOffDayName(d) {
    const hol = rpHolidayName(d);
    if (hol) return hol;
    const wd = d.getDay();
    if (wd === 6) return 'Thứ 7';
    if (wd === 0) return 'Chủ nhật';
    return '';
  }
  function rpShiftStartOn(day) {
    const d = new Date(day.getFullYear(), day.getMonth(), day.getDate());
    if (rpOffDayName(d)) d.setHours(7, 0, 0, 0);
    else if (rpIsSummer(d)) d.setHours(17, 0, 0, 0);
    else d.setHours(16, 30, 0, 0);
    return d;
  }
  // Trước giờ bắt đầu ca hôm nay (kể cả giờ hành chính) → ca trực đêm vừa qua; sau giờ bắt đầu → ca đang diễn ra
  function autoReportShift(now = new Date()) {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startToday = rpShiftStartOn(today);
    let start;
    if (now >= startToday) start = startToday;
    else {
      const y = new Date(today); y.setDate(y.getDate() - 1);
      start = rpShiftStartOn(y);
    }
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1, 7, 0, 0, 0);
    const summer = rpIsSummer(start);
    const offName = rpOffDayName(start);
    const endShow = offName ? new Date(end.getTime() - 60 * 1000) : end; // ngày nghỉ hiển thị 06:59
    return {
      start, end, summer, offDay: !!offName, dayType: offName,
      key: `${start.getFullYear()}${pad2(start.getMonth() + 1)}${pad2(start.getDate())}`,
      label: `${fmtHM(start)} ${fmtDMY(start)} → ${fmtHM(endShow)} ${fmtDMY(endShow)} (${offName || (summer ? 'giờ mùa hè' : 'giờ mùa đông')})`
    };
  }
  // v1.5.6: phiên trực tự chọn (Bắt đầu, Kết thúc). Mã ca = ngày bắt đầu (như cũ) nên dữ liệu ca đã lưu vẫn đọc được.
  // Giữ phiên tự chọn đến khi sang phiên trực mới theo quy tắc cũ, khi đó tự về phiên gần nhất.
  const K_RP_SESSION = 'hisad.report.session.v1'; // { start, end, autoKey }
  function makeReportShift(start, end) {
    const offName = rpOffDayName(start);
    return {
      start, end, summer: rpIsSummer(start), offDay: !!offName, dayType: offName, custom: true,
      key: `${start.getFullYear()}${pad2(start.getMonth() + 1)}${pad2(start.getDate())}`,
      label: `${fmtHM(start)} ${fmtDMY(start)} → ${fmtHM(end)} ${fmtDMY(end)}`
    };
  }
  function getReportShift(now) {
    if (now) return autoReportShift(now);
    const a = autoReportShift();
    const s = readJSON(K_RP_SESSION, null);
    if (s && s.autoKey === a.key && Number(s.start) && Number(s.end) > Number(s.start)) return makeReportShift(new Date(Number(s.start)), new Date(Number(s.end)));
    return a;
  }
  const caseTime = (c) => Number(c && (c.createdAt || c.updatedAt)) || 0;
  const caseInShift = (c, sh) => { const t = caseTime(c); return t >= sh.start.getTime() && t < sh.end.getTime(); };

  // --- Chẩn đoán: bỏ mã ICD, bỏ chữ "khác", bỏ ", không xác định" ---
  function cleanDxName(s) {
    let x = rpClean(s);
    if (!x) return '';
    x = x.replace(/^[A-Z]\d{2}(?:\.\d{1,3})?\s*[*†]?\s*[-–:]?\s*/i, '');
    x = x.replace(/[,;]?\s*không\s+xác\s+định(?=$|[\s,.;)])/gi, '');
    x = x.replace(/(^|\s)khác(?=$|[\s,.;)])/gi, '$1');
    x = x.replace(/\(\s*\)/g, '').replace(/\s+([,.;])/g, '$1').replace(/[\s,.;:–-]+$/g, '').replace(/^[\s,.;:–-]+/g, '');
    return rpCap(x);
  }
  function splitDxList(raw) {
    return String(raw || '').split(/[;\n]+/).map(cleanDxName).filter(Boolean);
  }
  function uniqList(arr) {
    const out = [], seen = new Set();
    arr.forEach((x) => { const k = rpKey(x); if (k && !seen.has(k)) { seen.add(k); out.push(x); } });
    return out;
  }

  // --- Lọc bỏ kết quả khám bình thường (bổ sung cụm vào danh sách này nếu cần) ---
  const NORMAL_PHRASES = [
    'benh nhan tinh tiep xuc tot', 'tinh tiep xuc tot', 'tiep xuc tot',
    'da niem mac hong', 'niem mac hong', 'da hong',
    'khong phu khong xuat huyet duoi da', 'khong phu', 'khong xuat huyet duoi da', 'khong xuat huyet',
    'tuyen giap khong to', 'hach ngoai vi khong to', 'hach ngoai vi khong so thay', 'hach ngoai vi khong so thay to',
    'tim t1 t2 ro', 't1 t2 ro', 'tim deu', 'tim nhip deu', 'tim nhip deu ro', 'nhip tim deu', 'tim deu ro',
    'phoi thong khi ro', 'phoi thong khi tot', 'phoi thong khi duoc', 'phoi thong khi ro 2 ben', 'phoi thong khi deu 2 ben',
    'phoi ri rao phe nang em', 'ri rao phe nang em', 'ri rao phe nang em diu',
    'khong co rale', 'khong rale', 'khong co ral', 'khong ral', 'khong co ran', 'khong ran', 'khong nghe ran',
    'phoi khong rale', 'phoi khong ral', 'phoi khong ran', 'phoi khong co rale', 'phoi khong co ran',
    'bung mem khong chuong', 'bung mem', 'khong chuong', 'bung khong chuong',
    'gan lach khong to', 'gan lach khong so thay', 'gan lach khong so thay to',
    'mach quay bat ro', 'mach ngoai vi bat ro'
  ].map(rpKey).sort((a, b) => b.length - a.length);
  function isNormalSegment(seg) {
    let k = rpKey(seg);
    if (!k) return true;
    for (const p of NORMAL_PHRASES) {
      if (!p) continue;
      while (k.includes(p)) k = k.replace(p, '');
      if (!k) return true;
    }
    return !k;
  }
  function filterAbnormal(text) {
    const src = String(text || '').normalize('NFC')
      .replace(/\bT1\s*,\s*T2\b/gi, 'T1 T2');
    const segs = src.split(/[,.;\n]+/).map(rpClean).filter(Boolean);
    const keep = segs.filter((s) => !isNormalSegment(s));
    return keep.length ? rpCap(keep.join(', ')) : 'Không ghi nhận bất thường';
  }

  // --- Tuổi hiển thị: < 72 tháng ghi "tháng", còn lại ghi "tuổi" ---
  function parseDMY(s) {
    const m = /(\d{1,2})\s*[\/.-]\s*(\d{1,2})\s*[\/.-]\s*(\d{4})/.exec(String(s || ''));
    if (!m) return null;
    const d = new Date(+m[3], +m[2] - 1, +m[1]);
    return isNaN(d) ? null : d;
  }
  function ageLabel(dob, at, fallback) {
    if (dob instanceof Date && !isNaN(dob)) {
      const ref = at instanceof Date && !isNaN(at) ? at : new Date();
      let months = (ref.getFullYear() - dob.getFullYear()) * 12 + (ref.getMonth() - dob.getMonth());
      if (ref.getDate() < dob.getDate()) months -= 1;
      if (months < 0) months = 0;
      // Quy ước bệnh án: dưới 72 tháng ghi tháng, còn lại tuổi = năm vào viện − năm sinh
      return months < 72 ? `${months} tháng` : `${ref.getFullYear() - dob.getFullYear()} tuổi`;
    }
    const f = rpClean(fallback);
    if (!f) return '';
    return /^\d+$/.test(f) ? `${f} tuổi` : f;
  }
  const normGender = (g) => {
    const k = rpPlain(g);
    if (/\bnu\b/.test(k)) return 'Nữ';
    if (/\bnam\b/.test(k)) return 'Nam';
    return rpCap(g);
  };

  // =====================================================================
  // ===== v1.0.7: LẤY BN NHẬP VIỆN TỪ LƯỚI DANH SÁCH TRANG CHỦ (KHÁM BỆNH) =====
  // Quét lưới → lọc dòng có "Nhập viện" trong ca trực → mở từng popup Khám bệnh để ĐỌC (không sửa, không lưu)
  // =====================================================================
  function parseDMYHM(s) {
    const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(String(s || ''));
    if (!m) return null;
    const d = new Date(+m[3], +m[2] - 1, +m[1], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0);
    return isNaN(d) ? null : { d, hasTime: !!m[4] };
  }
  const cellText = (td) => (td.textContent || '').replace(/\s+/g, ' ').trim();
  function rowCellsByDesc(row) {
    return [...row.querySelectorAll('td[aria-describedby]')].map((td) => ({
      key: (td.getAttribute('aria-describedby') || '').toUpperCase(), text: cellText(td), td
    }));
  }
  const pickCell = (cells, pats) => {
    for (const p of pats) { const c = cells.find((x) => p.test(x.key) && x.text); if (c) return c.text; }
    return '';
  };
  // Lưới danh sách BN trang chủ: tài liệu có nhiều dòng jqGrid kèm cột Mã BN
  function mainGridRows() {
    let best = [];
    for (const d of allDocs()) {
      const fe = d.defaultView && d.defaultView.frameElement;
      if (fe && !visible(fe)) continue;
      const rows = [...d.querySelectorAll('tr.jqgrow')].filter((r) => visible(r) &&
        r.querySelector('td[aria-describedby$="_MABENHNHAN" i], td[aria-describedby$="_MABN" i]'));
      if (rows.length > best.length) best = rows;
    }
    return best;
  }
  // HIS (grdDSBenhNhan): THOIGIANBD = giờ bắt đầu khám, NGAYTIEPNHAN = giờ tiếp nhận
  const RE_TIME_PREF = [/_THOIGIANBD$/, /RAVIEN|KETTHUC|NHAPVIEN/, /_NGAYTIEPNHAN$|TIEPNHAN|VAOVIEN|THOIGIANKHAM|NGAYKHAM/, /NGAY|THOIGIAN|TG/];
  function rowAdmitTime(cells) {
    for (const re of RE_TIME_PREF) {
      for (const c of cells) {
        if (!re.test(c.key)) continue;
        const t = parseDMYHM(c.text);
        if (t && t.hasTime) return t.d;
      }
    }
    for (const c of cells) { const t = parseDMYHM(c.text); if (t && t.hasTime) return t.d; }
    return null;
  }
  // Danh sách BN có xử trí Nhập viện trong ca trực (đọc trên lưới đang hiện)
  function scanGridAdmissions(sh) {
    const rows = mainGridRows();
    const out = { rows: rows.length, items: [], outShift: 0, noTime: 0, hasXuTriCol: false };
    const seen = new Set();
    for (const r of rows) {
      const cells = rowCellsByDesc(r);
      // HIS: XUTRIKHAMBENHID / HINHTHUCXUTRIID = 6 là "6 - Nhập viện"
      const xtId = cells.find((c) => /_XUTRIKHAMBENHID$/.test(c.key)) || cells.find((c) => /_HINHTHUCXUTRIID$/.test(c.key));
      let isAdmit;
      if (xtId) { out.hasXuTriCol = true; isAdmit = xtId.text === '6'; }
      else {
        const xt = cells.filter((c) => /XUTRI|HUONGXULY|KETQUAKHAM|KETLUAN/.test(c.key));
        if (xt.length) out.hasXuTriCol = true;
        isAdmit = (xt.length ? xt : cells).some((c) => /nhap vien|vao vien dieu tri|chuyen noi tru/.test(stripVN(c.text)));
      }
      if (!isAdmit) continue;
      const maBN = pickCell(cells, [/_MABENHNHAN$/, /_MABN$/]);
      if (!maBN || seen.has(maBN)) continue;
      const t = rowAdmitTime(cells);
      if (t && (t < sh.start || t >= sh.end)) { out.outShift++; continue; }
      if (!t) out.noTime++;
      seen.add(maBN);
      out.items.push({
        maBN, rowId: r.id,
        hoTen: pickCell(cells, [/TENBENHNHAN|HOTEN|TENNGUOIBENH/]),
        gioiTinh: pickCell(cells, [/GIOITINH/]),
        ngaySinh: pickCell(cells, [/NGAYSINH/]) || pickCell(cells, [/NAMSINH/]),
        tuoi: pickCell(cells, [/_TUOI$/]),
        diaChi: pickCell(cells, [/DIACHI/]),
        khoa: '', // lưới trang chủ không có cột Khoa → đọc trên phiếu khi Đọc phiếu
        khamBenhId: rowHiddenId(r, cells, 'KHAMBENHID'), hoSoBenhAnId: rowHiddenId(r, cells, 'HOSOBENHANID'),
        benhNhanId: rowHiddenId(r, cells, 'BENHNHANID'),   // 0.1.17: tra CLS lượt vào viện
        vaoVien: t ? t.getTime() : null
      });
    }
    return out;
  }
  // Chọn đúng dòng BN trên lưới trang chủ
  async function selectMainGridRow(item) {
    const row = mainGridRows().find((r) => rowCellsByDesc(r).some((c) => /_MABENHNHAN$|_MABN$/.test(c.key) && c.text === item.maBN));
    if (!row) throw new Error(`Không thấy dòng BN ${item.maBN} trên lưới`);
    const td = [...row.querySelectorAll('td')].find((c) => visible(c) && cellText(c) && !c.querySelector('input')) || row.querySelector('td');
    clickEl(td);
    try {
      const w = row.ownerDocument.defaultView;
      const $p = w.jQuery || w.$;
      const tbl = row.closest('table.ui-jqgrid-btable');
      if ($p && tbl && row.id && row.getAttribute('aria-selected') !== 'true') $p(tbl).jqGrid('setSelection', row.id, true);
    } catch (_) {}
    await waitUntil(() => String(readSelectedPatientFromGrid().maBN || '').trim() === item.maBN, 5000, `chọn dòng BN ${item.maBN}`);
    await sleep(500);
  }
  // Đóng popup Khám bệnh KHÔNG lưu (nếu HIS hỏi lưu → chọn Không/Hủy)
  async function closeKhamPopupNoSave(doc) {
    const fe = doc.defaultView && doc.defaultView.frameElement;
    const box = fe && fe.closest('.jBox-wrapper, [id^="jBoxID"], .ui-dialog');
    const btn = (box && box.querySelector('.jBox-closeButton, .ui-dialog-titlebar-close')) ||
      doc.querySelector('#btnDong, #btnClose, #btn_Close') || byText(['đóng'], doc, 'button, a');
    if (btn) clickEl(btn);
    for (let k = 0; k < 20; k++) {
      await sleep(200);
      for (const d of allDocs()) {
        const cancel = [...d.querySelectorAll('#alertify-cancel, .alertify-button-cancel')].find(visible);
        if (cancel) { log('  ↩ HIS hỏi khi đóng → chọn Không/Hủy (không lưu)'); clickEl(cancel); }
      }
      if (!fe || !fe.isConnected || !visible(fe)) return true;
    }
    return false;
  }
  // Mở popup Khám bệnh của BN đang chọn và ĐỌC nội dung phiếu (không điền, không lưu)
  // Tên khoa đang chọn trong ô Khoa (bỏ Lãnh đạo khoa, Xử trí, Đối tượng...)
  // Nhận theo mã khoa (KHOA_CODES) hoặc tên khoa Cấp 1; ô có thể là <select> hoặc ô ẩn chứa mã
  function khoaByCodeOrName(val, text) {
    const khoas = readJSON(K_KHOA, []);
    const v = String(val || '').trim(), t = stripVN(text || '');
    const byCode = khoas.find((k) => (KHOA_CODES[k.id] || k.maKhoa) && String(KHOA_CODES[k.id] || k.maKhoa) === v);
    if (byCode) return byCode.tenKhoa;
    if (t) {
      const byName = khoas.find((k) => { const n = stripVN(k.tenKhoa); return t === n || t.includes(n) || khoaNameMatches(text, k.tenKhoa); });
      if (byName) return byName.tenKhoa;
    }
    return '';
  }
  // v1.2.0: chỉ đọc ô Khoa nhập viện #cboKHOA trong popup Xử trí (bỏ dò mọi ô có chữ KHOA)
  function khoaFromDoc(d) {
    if (!d) return '';
    const sel = d.querySelector('#cboKHOA');
    if (!sel || sel.tagName !== 'SELECT') return '';
    const o = sel.options[sel.selectedIndex];
    if (!o || !isRealOption(o)) return '';
    const k = khoaByCodeOrName(o.value, o.textContent);
    if (k) return k;
    // Khoa ngoài 4 khoa Cấp 1 (Ngoại, Sản...) → lấy đúng tên HIS đang chọn
    const raw = rpClean(o.textContent).replace(/^\s*\d+\s*[-–:]\s*/, '');
    return raw && !/kham benh/.test(stripVN(raw)) ? rpCap(raw) : '';
  }
  // v1.5.4: trong lúc chờ popup Khám bệnh / Xử trí mở, tự bấm Đồng ý MỌI hộp thông báo/xác nhận HIS (vd BN còn thuốc), ghi nội dung vào log.
  // Chỉ chạy giữa lúc bấm nút và lúc popup mở xong; tắt trước khi đóng popup (đóng vẫn chọn Không lưu).
  function startAcceptAllDialogs(tag) {
    const okWords = ['đồng ý', 'ok', 'có', 'yes', 'tiếp tục', 'xác nhận', 'chấp nhận'];
    const findOk = () => {
      for (const d of allDocs()) {
        for (const b of d.querySelectorAll('#alertify-ok, .alertify-button-ok, .jBox-Confirm-button-submit, .bootbox .modal-footer .btn-primary')) {
          if (visible(b) && !b.closest('.alertify-hidden')) return b;
        }
        for (const b of d.querySelectorAll('.ui-dialog .ui-dialog-buttonpane button')) {
          if (!visible(b)) continue;
          const t = norm(b.textContent);
          if (okWords.includes(t)) return b;
        }
      }
      return null;
    };
    const msgOf = (b) => {
      const box = b.closest('.alertify, .jBox-container, .bootbox, .ui-dialog') || b.ownerDocument;
      const m = box.querySelector('.alertify-message, .jBox-content, .bootbox-body, .ui-dialog-content') || box;
      return String(m.textContent || '').replace(/\s+/g, ' ').trim();
    };
    let last = 0;
    const timer = setInterval(() => {
      if (Date.now() - last < 300) return;
      const b = findOk();
      if (!b) return;
      last = Date.now();
      log(`  ☑ ${tag}: HIS hỏi «${msgOf(b).slice(0, 200) || '(trống)'}» → bấm Đồng ý`);
      clickEl(b);
    }, 150);
    return () => clearInterval(timer);
  }
  async function readPhieuFromKhamPopup(item) {
    await selectMainGridRow(item);
    const lbl = (sel) => { const n = qs(sel); return n ? String(n.textContent || n.value || '').replace(/\s+/g, ' ').trim() : ''; };
    const gioiTinh = item.gioiTinh || lbl('#lblMSG_GIOITINH');
    const diaChi = item.diaChi || lbl('#lblMSG_DIACHI');
    const prev = snapshotPopupDocs(KHAM_SPEC);
    const btnExam = await waitUntil(() => qs('#toolbarIdbtnExam'), 8000, 'nút Khám bệnh (#toolbarIdbtnExam)');
    const stopAcc = startAcceptAllDialogs('Mở Khám bệnh');
    let doc;
    try {
      clickEl(btnExam);
      doc = await waitFreshPopupDoc(KHAM_SPEC, null, prev,
        (d) => String((d.querySelector('#txtMABENHNHAN') || {}).value || '').trim() === item.maBN && d.querySelector('#txtCHANDOANBANDAU'),
        20000, `popup Khám bệnh của BN ${item.maBN}`, 8000);
    } finally { stopAcc(); }
    await sleep(700);
    const v = (sel) => { const n = doc.querySelector(sel); return n ? String(n.value || n.textContent || '').trim() : ''; };
    const vAny = (sels) => { for (const s2 of sels) { const x = v(s2); if (x) return x; } return ''; };
    let lyDo = v('#txtLYDOVAOVIEN'), quaTrinh = v('#txtQUATRINHBENHLY');
    if (!lyDo && !quaTrinh) {
      const tab = doc.querySelector('#liHoiBenh > a');
      if (tab) { clickEl(tab); await sleep(600); lyDo = v('#txtLYDOVAOVIEN'); quaTrinh = v('#txtQUATRINHBENHLY'); }
    }
    const data = {
      hoTen: v('#txtTENBENHNHAN') || v('#txtHOTEN') || item.hoTen,
      ngaySinh: v('#txtNGAYSINH') || item.ngaySinh,
      tuoi: v('#txtTUOI') || item.tuoi,
      lyDo, quaTrinh,
      tsBanThan: vAny(['#txtTIENSUBENH_BANTHAN', '#txtTIENSUBANTHAN', '#txtTIENSU_BANTHAN', '#txtTIENSUBENHBANTHAN']),
      tsGiaDinh: vAny(['#txtTIENSUBENH_GIADINH', '#txtTIENSUGIADINH', '#txtTIENSU_GIADINH', '#txtTIENSUBENHGIADINH']),
      toanThan: v('#txtKHAMBENH_TOANTHAN'), boPhan: v('#txtKHAMBENH_BOPHAN'),
      cdBanDau: v('#txtCHANDOANBANDAU'),
      dxChinh: v('#txtCHANDOANRAVIEN'), dxKem: v('#txtCHANDOANRAVIEN_KEMTHEO') || v('#txtCHANDOANRAVIEN_KHAC'),
      mach: v('#txtKHAMBENH_MACH'), nhiet: v('#txtKHAMBENH_NHIETDO'), haH: v('#txtKHAMBENH_HUYETAP_HIGH'), haL: v('#txtKHAMBENH_HUYETAP_LOW'),
      nhipTho: v('#txtKHAMBENH_NHIPTHO'), canNang: v('#txtKHAMBENH_CANNANG')
    };
    // Khoa nhập viện: lưới trang chủ không có cột Khoa → luôn mở popup Xử trí để đọc #cboKHOA (chỉ đọc, đóng không lưu)
    let khoa = item.khoa || '';
    if (!khoa) {
      try {
        const prevKb = snapshotPopupDocs(PHIEU_KB_SPEC);
        const bx = doc.querySelector('#btnXutri');
        if (bx) {
          let kbDoc;
          const stopAcc2 = startAcceptAllDialogs('Mở Xử trí');
          try {
            clickEl(bx);
            kbDoc = await waitFreshPopupDoc(PHIEU_KB_SPEC, null, prevKb, (d) => d.querySelector('#cboXUTRIKHAMBENHID'), 15000, 'popup Xử trí (đọc Khoa)', 6000);
            try { khoa = await waitUntil(() => khoaFromDoc(kbDoc), 5000, 'ô Khoa nhập viện'); } catch (e) { if (stopFlag) throw e; }
          } finally { stopAcc2(); }
          if (khoa) {
            const inC1 = readJSON(K_KHOA, []).some((k) => rpKey(k.tenKhoa) === rpKey(khoa));
            log(`  🏥 Khoa nhập viện: ${khoa}${inC1 ? '' : ' (ngoài 4 khoa Cấp 1)'}`);
          }
          if (!khoa) {
            log('  ⚠ Không đọc được Khoa ở ô #cboKHOA trong popup Xử trí — bạn chọn khoa tay ở danh sách BN.');
          }
          const c2 = await closeKhamPopupNoSave(kbDoc);
          if (!c2) log('  ⚠ Chưa tự đóng được popup Xử trí — bạn bấm Đóng (không lưu) giúp');
          await sleep(400);
        }
      } catch (e) { if (stopFlag) throw e; log('  ⚠ Không đọc được Khoa ở Xử trí: ' + e.message); }
    }
    const closed = await closeKhamPopupNoSave(doc);
    if (!closed) log(`  ⚠ Chưa tự đóng được popup Khám bệnh của ${item.maBN} — bạn bấm Đóng (không lưu) giúp`);
    const vao = item.vaoVien ? new Date(item.vaoVien) : null;
    const dob = parseDMY(data.ngaySinh);
    let dx = [];
    if (data.dxChinh) dx.push(cleanDxName(data.dxChinh));
    dx = uniqList(dx.concat(splitDxList(data.dxKem)).filter(Boolean));
    if (!dx.length) dx = splitDxList(data.cdBanDau);
    return {
      id: 'grid_' + item.maBN + '_' + (item.vaoVien || 'x'),
      fromGrid: true, maBN: item.maBN,
      hoTen: rpClean(data.hoTen).toUpperCase(),
      gioiTinh: normGender(gioiTinh),
      tuoi: ageLabel(dob, vao, data.tuoi),
      ngaySinh: dob ? fmtDMY(dob) : rpClean(data.ngaySinh),
      diaChi: rpClean(diaChi),
      vaoVien: item.vaoVien,
      khoa: khoa || '—',
      lyDo: rpCap(data.lyDo), quaTrinh: rpCap(data.quaTrinh),
      tsBanThan: rpClean(data.tsBanThan), tsGiaDinh: rpClean(data.tsGiaDinh),
      toanThan: filterAbnormal(data.toanThan), boPhan: filterAbnormal(data.boPhan),
      vitals: { mach: data.mach, nhiet: data.nhiet, haH: data.haH, haL: data.haL, nhipTho: data.nhipTho, canNang: data.canNang },
      dx, chuyenTuyen: false
    };
  }

  // v1.5.0: chỉ tính BN nhập viện vào 4 khoa nội trú (HSCC, Nội, Nhi, Truyền nhiễm)
  function inpatientKhoaKey(name) {
    const t = stripVN(name).replace(/^khoa\s+/, '').trim();
    if (!t || t === '—' || t === '-') return '';
    if (/^(hoi suc|hscc)/.test(t)) return 'hscc';
    if (/^truyen nhiem/.test(t)) return 'tn';
    if (/^nhi(\b|$)/.test(t)) return 'nhi';
    if (/^noi(\s+khoa|\s+tong hop)?$/.test(t) || /^noi\s*[-–(]/.test(t)) return 'noi';
    return '';
  }
  const khoaUnknown = (k) => { const t = String(k || '').trim(); return !t || t === '—' || t === '-'; };

  // --- Ca Phiếu Khám (lưu trên máy) → dữ liệu báo cáo ---
  function caseToReportPatient(c) {
    const d = c.data || {};
    const vao = new Date(caseTime(c));
    const dob = parseDMY(c.ngaySinh);
    let dx = [];
    if (c.chanDoanChinhTen) dx.push(cleanDxName(c.chanDoanChinhTen));
    dx = dx.concat(splitDxList(c.chanDoanKemTheo));
    dx = uniqList(dx.filter(Boolean));
    if (!dx.length) dx = splitDxList(d.chanDoanBanDau);
    return {
      hoTen: rpClean(c.hoTen).toUpperCase(),
      gioiTinh: normGender(c.gioiTinh),
      tuoi: ageLabel(dob, vao, c.tuoi),
      ngaySinh: dob ? fmtDMY(dob) : rpClean(c.ngaySinh),
      diaChi: rpClean(c.diaChi),
      vaoVien: vao,
      khoa: rpClean(c.tenKhoa),
      lyDo: rpCap(d.lyDoVaoVien),
      quaTrinh: rpCap(d.quaTrinhBenhLy),
      tsBanThan: rpClean(d.tienSuBanThan),
      tsGiaDinh: rpClean(d.tienSuGiaDinh),
      toanThan: filterAbnormal(d.khamToanThan),
      boPhan: filterAbnormal(d.khamBoPhan),
      vitals: { mach: d.mach, nhiet: d.nhietDo, haH: d.haHigh, haL: d.haLow, nhipTho: d.nhipTho, canNang: d.canNang },
      dx,
      chuyenTuyen: false
    };
  }

  // --- Sinh hiệu bất thường (tô đỏ trên slide) ---
  function vitalAbnormal(kind, v, p) {
    const n = Number(String(v ?? '').replace(',', '.'));
    if (!isFinite(n) || !String(v ?? '').trim()) return false;
    const isChild = /tháng/.test(p.tuoi || '') || (parseInt(p.tuoi, 10) < 16);
    if (kind === 'nhiet') return n >= 37.5 || n < 35.5;
    if (isChild) return false;
    if (kind === 'mach') return n > 100 || n < 60;
    if (kind === 'nhipTho') return n > 24 || n < 12;
    return false;
  }
  function haAbnormal(p) {
    const h = Number(p.vitals.haH), l = Number(p.vitals.haL);
    if (!h || !l) return false;
    const isChild = /tháng/.test(p.tuoi || '') || (parseInt(p.tuoi, 10) < 16);
    if (isChild) return false;
    return h >= 140 || l >= 90 || h < 90 || l < 60;
  }

  // --- v1.3.0: Dựng file Excel (.xlsx) tối giản bằng JSZip có sẵn trong thư viện PowerPoint ---
  async function buildXlsxBlob(sheets) {
    const Z = (typeof JSZip !== 'undefined') ? JSZip : (window.JSZip || null);
    if (!Z) throw new Error('Chưa nạp được thư viện nén (JSZip, đi kèm PptxGenJS).');
    const x = (v) => String(v ?? '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
    const col = (i) => { let s = ''; i++; while (i) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); } return s; };
    const sheetXml = (rows) => {
      const body = rows.map((r, ri) => `<row r="${ri + 1}">` + (r || []).map((v, ci) => {
        const ref = col(ci) + (ri + 1);
        if (typeof v === 'number' && isFinite(v)) return `<c r="${ref}"><v>${v}</v></c>`;
        if (v === '' || v == null) return '';
        return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
      }).join('') + '</row>').join('');
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`;
    };
    const zip = new Z();
    zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
    zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
    zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map(([name], i) => `<sheet name="${x(String(name).slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
    zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`);
    sheets.forEach(([, rows], i) => zip.file(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(rows)));
    return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  // --- Dựng file PowerPoint ---
  function buildGiaoBanPptx(rp) {
    const Lib = (typeof PptxGenJS !== 'undefined') ? PptxGenJS : (window.PptxGenJS || null);
    if (!Lib) throw new Error('Chưa nạp được thư viện PowerPoint (PptxGenJS). Kiểm tra mạng tới cdn.jsdelivr.net.');
    const C = RP_COLORS;
    const pptx = new Lib();
    pptx.layout = 'LAYOUT_WIDE'; // 13.33 x 7.5 in
    pptx.title = 'Giao ban khối Nội';
    pptx.defineSlideMaster({
      title: 'HISAD_CONTENT',
      background: { color: C.white },
      slideNumber: { x: 12.3, y: 7.0, w: 0.6, h: 0.3, fontFace: RP_BODY_FONT, fontSize: 9, color: C.muted, align: 'right' }
    });
    const W = 13.333;
    const title = (s, text, sub) => {
      s.addText(text, { x: 0.5, y: 0.35, w: sub ? 9.3 : 12.3, h: 0.75, fontFace: RP_HEAD_FONT, fontSize: 30, bold: true, color: C.primary, fit: 'shrink', margin: 0 });
      if (sub) s.addText(sub, { x: 9.8, y: 0.35, w: 3.0, h: 0.75, fontFace: RP_BODY_FONT, fontSize: 13, color: C.muted, align: 'right', valign: 'middle', margin: 0 });
    };
    const sh = rp.shift;

    // 1. Bìa
    {
      const s = pptx.addSlide();
      s.background = { color: C.primary };
      s.addShape(pptx.ShapeType.roundRect, { x: 0.8, y: 1.0, w: 0.8, h: 0.8, fill: { color: C.accent }, line: { color: C.accent }, rectRadius: 0.15 });
      s.addText('+', { x: 0.8, y: 1.0, w: 0.8, h: 0.8, fontFace: RP_BODY_FONT, fontSize: 36, bold: true, color: C.white, align: 'center', valign: 'middle', margin: 0 });
      s.addText('GIAO BAN KHỐI NỘI', { x: 0.8, y: 2.0, w: 11.7, h: 1.6, fontFace: RP_HEAD_FONT, fontSize: 44, bold: true, color: C.white, valign: 'middle', margin: 0 });
      const d = sh.start;
      s.addText(`Ngày ${pad2(d.getDate())} tháng ${pad2(d.getMonth() + 1)} năm ${d.getFullYear()}`, { x: 0.8, y: 3.8, w: 11.7, h: 0.6, fontFace: RP_BODY_FONT, fontSize: 20, color: C.white, margin: 0 });
      s.addText(`Ca trực: ${sh.label}`, { x: 0.8, y: 4.4, w: 11.7, h: 0.5, fontFace: RP_BODY_FONT, fontSize: 14, color: C.peach, margin: 0 });
    }

    // 2. Thành phần trực
    {
      const s = pptx.addSlide({ masterName: 'HISAD_CONTENT' });
      title(s, 'I. Thành phần trực');
      const roles = [
        ['TRỰC LÃNH ĐẠO', 'lanhDao'], ['TRỰC KHỐI NỘI', 'khoiNoi'],
        ['TRỰC CÁC KHOA', 'cacKhoa'], ['ĐIỀU DƯỠNG CHUNG', 'dieuDuong'],
        ['X-QUANG', 'xQuang'], ['SIÊU ÂM', 'sieuAm'],
        ['XÉT NGHIỆM', 'xetNghiem'], ['KẾ TOÁN', 'keToan']
      ];
      roles.forEach(([label, key], i) => {
        const col = i % 2, row = Math.floor(i / 2);
        const x = 0.5 + col * 6.2, y = 1.35 + row * 1.38, w = 6.0, h = 1.18;
        const dark = i < 2;
        s.addShape(pptx.ShapeType.roundRect, { x, y, w, h, fill: { color: dark ? C.primary : C.light }, line: { color: dark ? C.primary : C.light }, rectRadius: 0.08 });
        s.addShape(pptx.ShapeType.ellipse, { x: x + 0.3, y: y + 0.29, w: 0.6, h: 0.6, fill: { color: dark ? C.accent : C.primary }, line: { color: dark ? C.accent : C.primary } });
        s.addText(String(i + 1), { x: x + 0.3, y: y + 0.29, w: 0.6, h: 0.6, fontFace: RP_BODY_FONT, fontSize: 16, bold: true, color: C.white, align: 'center', valign: 'middle', margin: 0 });
        s.addText([
          { text: label, options: { fontSize: 11, bold: true, color: dark ? C.peach : C.muted, breakLine: true } },
          { text: rpClean(rp.thanhPhan[key]) || ' ', options: { fontSize: 17, bold: true, color: dark ? C.white : C.ink } }
        ], { x: x + 1.15, y, w: w - 1.35, h, fontFace: RP_BODY_FONT, valign: 'middle', margin: 0, fit: 'shrink' });
      });
    }

    // 3. Tình hình bệnh nhân
    {
      const s = pptx.addSlide({ masterName: 'HISAD_CONTENT' });
      title(s, 'II. Tình hình bệnh nhân');
      const stats = [
        [String(rp.soTuVong || 0), 'Tử vong', false],
        [String(rp.soChuyenTuyen || 0), 'Chuyển viện', false],
        ['0', 'Xin về', false],
        [String(rp.patients.length), 'Bệnh nhân vào', true]
      ];
      stats.forEach(([n, label, hi], i) => {
        const y = 1.35 + i * 1.15;
        s.addShape(pptx.ShapeType.roundRect, { x: 0.5, y, w: 3.9, h: 0.98, fill: { color: hi ? C.accent : C.light }, line: { color: hi ? C.accent : C.light }, rectRadius: 0.08 });
        s.addText(n, { x: 0.75, y, w: 1.1, h: 0.98, fontFace: RP_HEAD_FONT, fontSize: 34, bold: true, color: hi ? C.white : C.primary, valign: 'middle', margin: 0 });
        s.addText(label, { x: 1.9, y, w: 2.4, h: 0.98, fontFace: RP_BODY_FONT, fontSize: 18, bold: true, color: hi ? C.white : C.ink, valign: 'middle', margin: 0 });
      });
      const hc = rp.hienCo;
      const cats = [['Nội', hc.noi], ['Truyền nhiễm', hc.tn], ['Đông Y', hc.dongy], ['Nhi', hc.nhi], ['HSCC', hc.hscc]]
        .map(([k, v]) => [k, Number(v) || 0]).sort((a, b) => b[1] - a[1]);
      const total = cats.reduce((a, b) => a + b[1], 0);
      s.addShape(pptx.ShapeType.roundRect, { x: 4.7, y: 1.35, w: 8.13, h: 5.43, fill: { color: C.white }, line: { color: C.border, width: 1 }, rectRadius: 0.08 });
      s.addText([
        { text: 'Bệnh nhân hiện có – toàn khối Nội: ', options: { color: C.ink } },
        { text: String(total), options: { color: C.accent, fontSize: 22 } }
      ], { x: 5.0, y: 1.5, w: 7.6, h: 0.6, fontFace: RP_BODY_FONT, fontSize: 18, bold: true, valign: 'middle', margin: 0 });
      s.addChart(pptx.ChartType.bar, [{ name: 'Bệnh nhân hiện có', labels: cats.map((c) => c[0]), values: cats.map((c) => c[1]) }], {
        x: 5.0, y: 2.2, w: 7.6, h: 4.4, barDir: 'bar', chartColors: [C.primary],
        catAxisOrientation: 'maxMin', valAxisHidden: true, valGridLine: { style: 'none' },
        catAxisLabelFontFace: RP_BODY_FONT, catAxisLabelFontSize: 12, catAxisLabelColor: C.ink,
        showValue: true, dataLabelFontSize: 11, dataLabelColor: C.ink, dataLabelPosition: 'outEnd',
        barGapWidthPct: 60, showLegend: false
      });
    }

    // 4. Tổng hợp bệnh nhân — v1.5.6: 7 cột, ghi đủ nội dung không cắt chữ; dòng dài thì cao lên, chia trang theo chiều cao thực
    const all = rp.patients.slice().sort((a, b) => (a.vaoVien ? a.vaoVien.getTime() : 0) - (b.vaoVien ? b.vaoVien.getTime() : 0));
    {
      const byKhoa = new Map();
      all.forEach((p) => { const k = p.khoa || '—'; byKhoa.set(k, (byKhoa.get(k) || 0) + 1); });
      const statList = [...byKhoa.entries()].sort((a, b) => b[1] - a[1]);
      const COLS = ['Họ tên', 'Giới · Tuổi', 'Vào viện', 'Lý do vào viện', 'Triệu chứng', 'Chẩn đoán', 'Nhập khoa'];
      const colW = [1.75, 1.15, 1.45, 2.05, 2.6, 2.13, 1.2]; // tổng 12.33 in
      const FS = 11, MARGIN = 0.06;
      const LINE_H = FS * 1.25 / 72; // in
      // Ước độ rộng chữ (in) để biết dòng xuống mấy lần — ước rộng hơn thực tế một chút cho chắc không tràn trang
      const chW = (ch) => (/\s/.test(ch) ? 0.26 : /[0-9]/.test(ch) ? 0.52 : /[il.,;:'|!()\-–\/]/.test(ch) ? 0.3 : ch !== ch.toLowerCase() ? 0.66 : 0.53) * FS / 72;
      const textW = (t) => [...String(t)].reduce((s2, ch) => s2 + chW(ch), 0) * 1.06;
      const linesFor = (text, w) => {
        const avail = w - 2 * MARGIN - 0.03;
        let n = 0;
        String(text || '').split('\n').forEach((par) => {
          n++;
          let cur = 0;
          par.split(/\s+/).filter(Boolean).forEach((word) => {
            const ww = textW(word), sp = textW(' ');
            if (cur && cur + sp + ww > avail) { n++; cur = ww; } else cur = cur ? cur + sp + ww : ww;
            while (cur > avail) { n++; cur -= avail; }
          });
        });
        return Math.max(1, n);
      };
      const rowHeight = (cells) => Math.max(0.4, Math.max(...cells.map((t, i) => linesFor(t, colW[i]))) * LINE_H + 2 * MARGIN + 0.06);
      const rowsData = all.map((p) => [
        p.hoTen, [p.gioiTinh, p.tuoi].filter(Boolean).join(' · '),
        p.vaoVien ? `${fmtHM(p.vaoVien)} – ${fmtDMY(p.vaoVien)}` : '',
        rpClean(p.lyDo), rpClean(p.boPhan), (p.dx || []).join('; '), p.khoa
      ].map((t) => String(t || '')));
      const hdrH = rowHeight(COLS);
      const BOTTOM = 6.95, TOP_NEXT = 1.35;
      const firstY = statList.length ? 2.55 : 1.35;
      const pages = [];
      let cur = [], y = firstY + hdrH;
      rowsData.forEach((cells, i) => {
        const h = rowHeight(cells);
        if (cur.length && y + h > BOTTOM) { pages.push(cur); cur = []; y = TOP_NEXT + hdrH; }
        cur.push({ cells, h, i });
        y += h;
      });
      if (cur.length || !pages.length) pages.push(cur);
      pages.forEach((rows, pi) => {
        const s = pptx.addSlide({ masterName: 'HISAD_CONTENT' });
        title(s, `Tổng hợp ${all.length} bệnh nhân${pi ? ' (tiếp)' : ''}`);
        let tableY = TOP_NEXT;
        if (pi === 0 && statList.length) {
          const per = Math.min(statList.length, 4);
          const cw = (12.33 - (per - 1) * 0.25) / per;
          statList.slice(0, 4).forEach(([k, n], i) => {
            const x = 0.5 + i * (cw + 0.25);
            s.addShape(pptx.ShapeType.roundRect, { x, y: 1.3, w: cw, h: 1.0, fill: { color: C.light }, line: { color: C.light }, rectRadius: 0.08 });
            s.addText(String(n), { x: x + 0.2, y: 1.3, w: 0.9, h: 1.0, fontFace: RP_HEAD_FONT, fontSize: 38, bold: true, color: C.accent, valign: 'middle', margin: 0 });
            s.addText(k, { x: x + 1.1, y: 1.3, w: cw - 1.25, h: 1.0, fontFace: RP_BODY_FONT, fontSize: 15, color: C.ink, valign: 'middle', margin: 0, fit: 'shrink' });
          });
          tableY = firstY;
        }
        if (!all.length) {
          s.addText('Không có bệnh nhân nhập viện trong ca trực.', { x: 0.5, y: 2.6, w: 12.3, h: 0.8, fontFace: RP_BODY_FONT, fontSize: 18, color: C.muted, align: 'center' });
          return;
        }
        const hdr = COLS.map((t) => ({ text: t, options: { bold: true, color: C.white, fill: { color: C.primary } } }));
        const body = rows.map((r) => r.cells.map((t) => ({ text: t, options: { fill: { color: r.i % 2 ? 'F3F7F8' : C.white }, color: C.ink } })));
        s.addTable([hdr].concat(body), {
          x: 0.5, y: tableY, w: 12.33, colW,
          fontFace: RP_BODY_FONT, fontSize: FS, border: { type: 'solid', pt: 0.75, color: C.border },
          valign: 'top', rowH: [hdrH].concat(rows.map((r) => r.h)), margin: MARGIN, autoPage: false
        });
      });
    }

    // 5. Mỗi bệnh nhân 1 trang — v1.2.0: slide khung trống Tử Vong → Chuyển Viện trước, rồi BN nhập viện
    // kind: 'tv' (tử vong, khung trống) | 'cv' (chuyển viện, khung trống) | '' (BN nhập viện)
    const blankP = () => ({ hoTen: '', gioiTinh: '', tuoi: '', ngaySinh: '', diaChi: '', vaoVien: null, khoa: '', lyDo: '', quaTrinh: '', tsBanThan: '', tsGiaDinh: '', toanThan: '', boPhan: '', vitals: {}, dx: [] });
    const patientSlide = (p, kind, idx, cnt) => {
      const blank = !!kind;
      const D = blank ? ' ' : '—';
      const s = pptx.addSlide({ masterName: 'HISAD_CONTENT' });
      if (blank) title(s, kind === 'tv' ? 'Bệnh Nhân Tử Vong' : 'Bệnh Nhân Chuyển Viện', cnt > 1 ? `${idx}/${cnt}` : '');
      else title(s, p.hoTen || '(Chưa có tên)', [p.gioiTinh, p.tuoi].filter(Boolean).join(' · '));
      // Thẻ hành chính bên trái
      s.addShape(pptx.ShapeType.roundRect, { x: 0.5, y: 1.3, w: 3.9, h: 5.6, fill: { color: C.light }, line: { color: C.light }, rectRadius: 0.08 });
      const info = [['Ngày sinh', p.ngaySinh], ['Địa chỉ', p.diaChi], ['Vào viện lúc', p.vaoVien ? `${fmtHM(p.vaoVien)} – ${fmtDMY(p.vaoVien)}` : '']];
      info.forEach(([lb, v], i) => {
        const y = 1.5 + i * 1.3;
        s.addShape(pptx.ShapeType.ellipse, { x: 0.75, y: y + 0.12, w: 0.42, h: 0.42, fill: { color: C.primary }, line: { color: C.primary } });
        s.addText([
          { text: lb, options: { fontSize: 11, bold: true, color: C.muted, breakLine: true } },
          { text: v || D, options: { fontSize: 14, color: C.ink } }
        ], { x: 1.35, y, w: 2.9, h: 1.15, fontFace: RP_BODY_FONT, valign: 'top', margin: 0, fit: 'shrink' });
      });
      const badgeRed = blank || p.chuyenTuyen;
      const badgeTop = kind === 'tv' ? 'TỬ VONG' : kind === 'cv' ? 'CHUYỂN VIỆN' : (p.chuyenTuyen ? 'CHUYỂN TUYẾN' : 'NHẬP KHOA');
      const badgeVal = blank ? ' ' : (p.chuyenTuyen ? 'Chuyển tuyến trên' : (p.khoa || '—'));
      s.addShape(pptx.ShapeType.roundRect, { x: 0.75, y: 5.45, w: 3.4, h: 1.2, fill: { color: badgeRed ? C.red : C.accent }, line: { color: badgeRed ? C.red : C.accent }, rectRadius: 0.06 });
      s.addText([
        { text: badgeTop, options: { fontSize: 11, bold: true, color: C.white, breakLine: true } },
        { text: badgeVal, options: { fontSize: 16, bold: true, color: C.white } }
      ], { x: 0.95, y: 5.45, w: 3.1, h: 1.2, fontFace: RP_BODY_FONT, valign: 'middle', margin: 0, fit: 'shrink' });

      // Cột phải
      const X = 4.7, RW = 8.13;
      s.addText([
        { text: 'Lý do vào viện: ', options: { bold: true, color: C.primary } },
        { text: p.lyDo || D, options: { color: C.ink } }
      ], { x: X, y: 1.3, w: RW, h: 0.45, fontFace: RP_BODY_FONT, fontSize: 16, valign: 'middle', margin: 0, fit: 'shrink' });
      const ts = [];
      if (p.tsBanThan) ts.push(`Bản thân: ${p.tsBanThan}`);
      if (p.tsGiaDinh) ts.push(`Gia đình: ${p.tsGiaDinh}`);
      const bsRuns = [
        { text: 'Bệnh sử: ', options: { bold: true, color: C.primary } },
        { text: (p.quaTrinh || D) + ' ', options: { color: C.ink } }
      ];
      if (ts.length) bsRuns.push({ text: `Tiền sử – ${ts.join('. ')}.`, options: { italic: true, color: C.muted } });
      s.addText(bsRuns, { x: X, y: 1.8, w: RW, h: 1.25, fontFace: RP_BODY_FONT, fontSize: 13, valign: 'top', margin: 0, fit: 'shrink' });

      s.addText('Triệu chứng lúc vào', { x: X, y: 3.1, w: RW, h: 0.35, fontFace: RP_BODY_FONT, fontSize: 15, bold: true, color: C.primary, margin: 0 });
      const v = p.vitals || {};
      const NA = blank ? ' ' : '–';
      const show = (x) => { const t = String(x ?? '').trim(); return t || NA; };
      const ha = (String(v.haH || '').trim() && String(v.haL || '').trim()) ? `${v.haH}/${v.haL}` : NA;
      const boxes = [
        [show(v.mach), 'Mạch (l/ph)', vitalAbnormal('mach', v.mach, p)],
        [show(v.nhiet), 'Nhiệt độ (°C)', vitalAbnormal('nhiet', v.nhiet, p)],
        [ha, ha === '–' ? 'Huyết áp' : 'Huyết áp (mmHg)', !blank && haAbnormal(p)],
        [show(v.nhipTho), 'Nhịp thở (l/ph)', vitalAbnormal('nhipTho', v.nhipTho, p)],
        [show(v.canNang), 'Cân nặng (kg)', false]
      ];
      const bw = (RW - 4 * 0.15) / 5;
      boxes.forEach(([val, lb, bad], i) => {
        const x = X + i * (bw + 0.15);
        s.addShape(pptx.ShapeType.roundRect, { x, y: 3.5, w: bw, h: 0.85, fill: { color: bad ? C.pink : C.light }, line: { color: bad ? C.pink : C.light }, rectRadius: 0.06 });
        s.addText([
          { text: val, options: { fontSize: 20, bold: true, color: bad ? C.red : C.primary, breakLine: true } },
          { text: lb, options: { fontSize: 10, color: C.muted } }
        ], { x, y: 3.5, w: bw, h: 0.85, fontFace: RP_BODY_FONT, align: 'center', valign: 'middle', margin: 0 });
      });

      const clsT = !blank && Array.isArray(p.clsTxt) && p.clsTxt.length ? p.clsTxt : null;   // 0.1.17: ô CLS
      s.addText([
        { text: 'Toàn thân: ', options: { bold: true, color: C.ink } },
        { text: p.toanThan || ' ', options: { color: C.ink, breakLine: true } },
        { text: 'Các bộ phận: ', options: { bold: true, color: C.ink } },
        { text: p.boPhan || ' ', options: { color: C.ink } }
      ], { x: X, y: 4.5, w: RW, h: clsT ? 0.55 : 1.15, fontFace: RP_BODY_FONT, fontSize: clsT ? 11 : 13, valign: 'top', margin: 0, fit: 'shrink', paraSpaceAfter: clsT ? 1 : 3 });
      if (clsT) {
        s.addShape(pptx.ShapeType.roundRect, { x: X, y: 5.08, w: RW, h: 0.6, fill: { color: C.light }, line: { color: C.light }, rectRadius: 0.06 });
        const runs = [{ text: 'CLS: ', options: { bold: true, color: C.primary } }];
        clsT.forEach((c, i) => runs.push({ text: (i ? ' · ' : '') + c.t, options: { color: c.red ? C.red : C.ink, bold: !!c.red } }));
        s.addText(runs, { x: X + 0.12, y: 5.08, w: RW - 0.24, h: 0.6, fontFace: RP_BODY_FONT, fontSize: 12, valign: 'middle', margin: 0, fit: 'shrink' });
      }

      s.addShape(pptx.ShapeType.roundRect, { x: X, y: 5.75, w: RW, h: 1.15, fill: { color: C.primary }, line: { color: C.primary }, rectRadius: 0.08 });
      s.addText([
        { text: 'CHẨN ĐOÁN VÀO VIỆN', options: { fontSize: 11, bold: true, color: C.peach, breakLine: true } },
        { text: p.dx.length ? p.dx.join('; ') : D, options: { fontSize: 15, bold: true, color: C.white } }
      ], { x: X + 0.25, y: 5.75, w: RW - 0.5, h: 1.15, fontFace: RP_BODY_FONT, valign: 'middle', margin: 0, fit: 'shrink' });
    };
    for (let i = 1; i <= (rp.soTuVong || 0); i++) patientSlide(blankP(), 'tv', i, rp.soTuVong);
    for (let i = 1; i <= (rp.soChuyenTuyen || 0); i++) patientSlide(blankP(), 'cv', i, rp.soChuyenTuyen);
    all.forEach((p) => patientSlide(p, '', 0, 0));

    return pptx;
  }

  async function exportGiaoBanPptx(rp) {
    const pptx = buildGiaoBanPptx(rp);
    const d = rp.shift.start;
    const fileName = `Giao-ban-khoi-Noi__${pad2(d.getDate())}-${pad2(d.getMonth() + 1)}-${d.getFullYear()}.pptx`;
    await pptx.writeFile({ fileName });
    return fileName;
  }

  // =====================================================================
  // ===== ĐỒNG BỘ NHIỀU MÁY QUA GOOGLE SHEET (v1.0.3) =====
  // Máy đã đăng nhập + có Mã ghi: tự đẩy & tự tải (mẫu bệnh, ca nhập viện, báo cáo ca trực)
  // Máy Khách: chỉ dùng dữ liệu trên máy này
  // =====================================================================
  const K_SYNC       = 'hisad.sync.v1';            // { mauRev, mauSentRev, dirtyCases:{maBN:ts}, dirtyReports:{key:ts}, lastSyncAt, lastMsg, lastOk }
  const K_CASE_HIDE  = 'hisad.cases.hidden.v1';    // caseId đã "Xóa" trên máy này (không tải lại từ Sheet)
  const K_LAST_LOCAL = 'hisad.cases.lastlocal.v1'; // mã BN của ca vừa chạy ▶ Nhập Viện trên CHÍNH máy này
  const K_RP_EXPORTED = 'hisad.report.exported.v1'; // v1.3.0: { [shiftKey]: ts đã xuất PowerPoint | 'skip' }
  const K_RP_NAMES    = 'hisad.report.names.v1';    // v1.3.0: { [roleKey]: [tên đã nhập, mới nhất trước] }
  const K_REPORT_SHIFT = 'hisad.report.shift.v1';  // { [shiftKey]: { key, updatedAt, thanhPhan, hienCo, soChuyenTuyen, coChuyenTuyen, pkItems, ctItems } }
  // ===== v1.5.6: ĐỌC LỊCH TRỰC CẤP CỨU THÁNG (PDF) =====
  // Chia cột theo toạ độ x của chữ so với tiêu đề cột (tên có khoảng trắng như "N. Thị Hiếu" vẫn đúng cột).
  // Trang sau không lặp tiêu đề → dùng lại vị trí cột của trang trước.
  const LICH_COLS = [
    ['ngay', 'Ngày', /^ngay$/], ['thu', 'Thứ', /^thu$/],
    ['lanhDao', 'Lãnh đạo', /^lanh(?: dao)?$/], ['truongPhien', 'Trưởng phiên trực', /^truong phien/],
    ['ngoai', 'Khối ngoại – Cọc 1', /^ngoai$|^khoi ngoai/], ['noi', 'Khối nội – Cọc 1', /^khoi noi/],
    ['coc2', 'Cọc 2', /^coc 2/], ['dieuDuong', 'Trực chung ĐD', /chung dd/], ['hc', 'Trực HC', /^hc$|^truc hc$/],
    ['xetNghiem', 'Trực Xét nghiệm', /^(?:truc )?xet(?: nghiem)?$/], ['bs', 'CĐHA Bác sĩ', /^bac si$/], ['kty', 'CĐHA KTY', /^kty$/],
    ['baoVe', 'Bảo vệ', /^bao ve$/], ['laiXe', 'Lái xe', /^lai xe$/]
  ];
  function parseLichPages(pages, fileName) {
    const rowsOf = (items) => {
      const its = items.filter((it) => String(it.s || '').trim()).sort((a, b) => b.y - a.y || a.x - b.x);
      const rows = [];
      for (const it of its) {
        const r = rows.find((rw) => Math.abs(rw.y - it.y) <= 3);
        if (r) r.items.push(it); else rows.push({ y: it.y, items: [it] });
      }
      rows.forEach((r) => r.items.sort((a, b) => a.x - b.x));
      return rows.sort((a, b) => b.y - a.y);
    };
    const joinItems = (its) => {
      let out = '', prevEnd = null;
      for (const it of its) {
        const t = String(it.s || '');
        if (prevEnd !== null && it.x > prevEnd + 1.5 && !/\s$/.test(out) && !/^\s/.test(t)) out += ' ';
        out += t;
        prevEnd = it.x + (it.w || 0);
      }
      return out.replace(/\s+/g, ' ').trim();
    };
    const isDayRow = (r) => {
      const f = String(r.items[0].s || '').trim();
      return r.items.length >= 4 && /^\d{1,2}$/.test(f) && +f >= 1 && +f <= 31;
    };
    let month = 0, year = 0;
    const allRows = pages.map(rowsOf);
    // Tháng, năm: ưu tiên dòng tiêu đề "LỊCH TRỰC ... THÁNG 12 NĂM 2026"
    const texts = allRows.flat().map((r) => stripVN(joinItems(r.items)));
    const mm = texts.map((t) => /lich truc[^]*?thang\s*(\d{1,2})\s*nam\s*(\d{4})/.exec(t)).find(Boolean) ||
      texts.map((t) => /thang\s*(\d{1,2})\s*nam\s*(\d{4})/.exec(t)).find(Boolean) ||
      /(?:thang|_|-|\s)(\d{1,2})[\s_-]*(?:nam[\s_-]*)?(20\d{2})/.exec(stripVN(fileName || ''));
    if (mm && +mm[1] >= 1 && +mm[1] <= 12) { month = +mm[1]; year = +mm[2]; }
    let centers = null;
    const days = {};
    const warn = [];
    allRows.forEach((rows, pi) => {
      const dayRows = rows.filter(isDayRow);
      if (!dayRows.length) return;
      // Tiêu đề cột: các chữ nằm ngay trên dòng ngày đầu tiên của trang
      const topY = dayRows[0].y;
      const head = rows.filter((r) => r.y > topY && r.y <= topY + 95).flatMap((r) => r.items);
      const found = LICH_COLS.map(([, , re]) => {
        const it = head.find((h) => re.test(stripVN(h.s)));
        return it ? it.x + (it.w || 0) / 2 : null;
      });
      if (found.every((v) => v !== null)) centers = found;
      if (!centers) {
        // Không thấy đủ tiêu đề: lấy vị trí cột từ các dòng đủ ô nhất
        const groups = (r) => {
          const g = [];
          r.items.forEach((it) => {
            const last = g[g.length - 1];
            if (last && it.x <= last.end + 3) { last.end = it.x + (it.w || 0); } else g.push({ x: it.x, end: it.x + (it.w || 0) });
          });
          return g.map((x) => (x.x + x.end) / 2);
        };
        const gs = dayRows.map(groups);
        const full = gs.filter((g) => g.length === LICH_COLS.length);
        if (full.length) centers = LICH_COLS.map((_, i) => full.reduce((s, g) => s + g[i], 0) / full.length);
      }
      if (!centers) { warn.push(`Trang ${pi + 1}: không xác định được vị trí các cột`); return; }
      const colOf = (it) => {
        const c = it.x + (it.w || 0) / 2;
        let best = 0;
        centers.forEach((v, i) => { if (Math.abs(v - c) < Math.abs(centers[best] - c)) best = i; });
        return best;
      };
      dayRows.forEach((r) => {
        const cells = LICH_COLS.map(() => []);
        r.items.forEach((it) => cells[colOf(it)].push(it));
        const vals = cells.map(joinItems);
        const d = parseInt(vals[0], 10);
        if (!(d >= 1 && d <= 31)) return;
        const rec = {};
        LICH_COLS.forEach(([k], i) => { if (i >= 1) rec[k] = vals[i]; });
        if (days[d]) warn.push(`Ngày ${d} xuất hiện 2 lần, lấy dòng sau`);
        days[d] = rec;
      });
    });
    return { month, year, days, warn, fileName: fileName || '' };
  }
  // Thành phần trực ← cột lịch trực (user chốt 2026-12-21). Trực các khoa: không lấy, tự điền.
  const LICH_TO_ROLE = { lanhDao: 'lanhDao', khoiNoi: 'noi', dieuDuong: 'dieuDuong', sieuAm: 'bs', xQuang: 'kty', xetNghiem: 'xetNghiem', keToan: 'hc' };
  const K_RP_LICH = 'hisad.report.lich.v1'; // { 'YYYY-MM': { month, year, fileName, importedAt, days: { [ngày]: { cột: tên } }, warn } }
  function lichRowForShift(sh) {
    const all = readJSON(K_RP_LICH, {}) || {};
    const m = all[`${sh.start.getFullYear()}-${pad2(sh.start.getMonth() + 1)}`];
    return m && m.days ? (m.days[sh.start.getDate()] || null) : null;
  }
  function lichNamesForShift(sh, col) {
    const all = readJSON(K_RP_LICH, {}) || {};
    const m = all[`${sh.start.getFullYear()}-${pad2(sh.start.getMonth() + 1)}`];
    if (!m || !m.days) return [];
    const out = [], seen = new Set();
    Object.keys(m.days).sort((a, b) => a - b).forEach((d) => {
      const v = rpClean(m.days[d][col]);
      if (v && !seen.has(rpKey(v))) { seen.add(rpKey(v)); out.push(v); }
    });
    return out;
  }
  const PDFJS_WORKER_URL = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
  async function readLichPdf(file) {
    const lib = (typeof pdfjsLib !== 'undefined' && pdfjsLib) || globalThis.pdfjsLib || window.pdfjsLib || null;
    if (!lib || !lib.getDocument) throw new Error('chưa nạp được thư viện đọc PDF (pdf.js), kiểm tra mạng tới cdn.jsdelivr.net');
    // pdf.worker được nạp sẵn (@require) nên pdf.js đọc ngay trên trang, không cần tải thêm
    try { if (lib.GlobalWorkerOptions && !lib.GlobalWorkerOptions.workerSrc) lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL; } catch (_) {}
    // Phòng khi thư viện khác thay Promise bằng bản thiếu allSettled (pdf.js cần)
    if (typeof Promise.allSettled !== 'function') {
      Promise.allSettled = (arr) => Promise.all([...arr].map((p) => Promise.resolve(p).then((value) => ({ status: 'fulfilled', value }), (reason) => ({ status: 'rejected', reason }))));
    }
    const data = new Uint8Array(await file.arrayBuffer());
    const doc = await lib.getDocument({ data, isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise;
    const pages = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const tc = await (await doc.getPage(p)).getTextContent();
      pages.push(tc.items.filter((it) => it && typeof it.str === 'string').map((it) => ({ s: it.str, x: it.transform[4], y: it.transform[5], w: it.width || 0 })));
    }
    // không gọi doc.destroy(): tệp nhỏ, để trình duyệt tự dọn
    return parseLichPages(pages, file.name);
  }

  const caseIdOf = (c) => `${String(c && c.maBN || '').trim()}|${caseTime(c)}`;
  const canSync = () => false;   // KHOA KHÁM BỆNH LẠNG GIANG 0.1.0: không đồng bộ Google Sheet, mọi dữ liệu lưu trên máy này
  const readSync = () => Object.assign({ mauRev: 0, mauSentRev: 0, dirtyCases: {}, dirtyReports: {}, lastSyncAt: 0, lastMsg: '', lastOk: null }, readJSON(K_SYNC, {}));
  const writeSync = (s) => writeJSON(K_SYNC, s);

  let syncTimer = null, syncBusy = false, syncLastAttempt = 0;
  function scheduleSync(delay = 3000) {
    if (!canSync()) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => { syncNow('auto').catch(() => {}); }, delay);
  }
  function markMauDirty() {
    const s = readSync(); s.mauRev = (s.mauRev || 0) + 1; writeSync(s); scheduleSync(3000);
  }
  // v1.5.0: ngừng đồng bộ ca chạy qua script lên Google Sheet (mẫu bệnh & báo cáo ca trực vẫn đồng bộ)
  function markCaseDirty(maBN) { /* không gửi ca lên Sheet nữa */ }
  function markReportDirty(key) {
    if (!key) return;
    const s = readSync(); s.dirtyReports[key] = Date.now(); writeSync(s); scheduleSync(2500);
  }
  const hasDirty = (s) => s.mauRev !== s.mauSentRev || Object.keys(s.dirtyReports).length > 0;

  // --- Báo cáo theo ca trực (Thành phần trực, BN hiện có làm mới mỗi ca) ---
  function getShiftReport(key) {
    const all = readJSON(K_REPORT_SHIFT, {});
    return all && all[key] ? all[key] : null;
  }
  function ensureShiftReport(sh) {
    const cur = getShiftReport(sh.key);
    if (cur) return Object.assign({ thanhPhan: {}, hienCo: {}, soChuyenTuyen: '', soTuVong: '', coChuyenTuyen: false, pkItems: [], ctItems: [] }, cur);
    const rep = { key: sh.key, updatedAt: 0, thanhPhan: {}, hienCo: {}, soChuyenTuyen: '', soTuVong: '', coChuyenTuyen: false, pkItems: [], ctItems: [] };
    return rep;
  }
  function saveShiftReport(rep, dirty = true, keepTime = false) {
    const all = readJSON(K_REPORT_SHIFT, {}) || {};
    if (!keepTime) rep.updatedAt = Date.now();
    all[rep.key] = rep;
    // Chỉ giữ 4 ca trực gần nhất trên máy
    Object.keys(all).sort().reverse().slice(4).forEach((k) => { delete all[k]; });
    writeJSON(K_REPORT_SHIFT, all);
    if (dirty) markReportDirty(rep.key);
  }


  // --- Ca vừa nhập viện trên chính máy này (không lẫn với ca tải về từ máy khác) ---
  function getLastLocalCase() {
    const ma = readJSON(K_LAST_LOCAL, '');
    if (!ma) return null;
    return readJSON(K_CASES, []).find((c) => c.maBN === ma) || null;
  }

  // --- Gộp dữ liệu tải về ---
  function mergePulledMaus(remote, deletedIds) {
    if (!Array.isArray(remote)) return 0;
    const local = readJSON(K_MAU, []);
    const map = new Map(local.map((x) => [x.id, x]));
    remote.forEach((m) => { if (m && m.id) map.set(m.id, m); });
    (Array.isArray(deletedIds) ? deletedIds : []).forEach((id) => map.delete(String(id)));
    writeJSON(K_MAU, Array.from(map.values()));
    return remote.length;
  }
  function mergePulledCases(remote) {
    if (!Array.isArray(remote) || !remote.length) return 0;
    const hidden = new Set(readJSON(K_CASE_HIDE, []));
    const s = readSync();
    const list = readJSON(K_CASES, []);
    let changed = 0;
    remote.forEach((r) => {
      const c = r && r.data;
      if (!c || !c.maBN || hidden.has(r.caseId)) return;
      const idx = list.findIndex((x) => x.maBN === c.maBN);
      if (idx < 0) { list.push(c); changed++; return; }
      const loc = list[idx];
      if (s.dirtyCases[c.maBN]) return; // máy này đang có thay đổi chưa gửi → giữ bản trên máy
      const lu = Number(loc.updatedAt) || 0, ru = Number(c.updatedAt) || 0;
      const st = {
        n1: !!(loc.status?.n1 || c.status?.n1),
        n2: !!(loc.status?.n2 || c.status?.n2),
        n3: !!(loc.status?.n3 || c.status?.n3)
      };
      if (ru > lu) list[idx] = Object.assign({}, c, { status: st });
      else list[idx] = Object.assign({}, loc, { status: st });
      changed++;
    });
    list.sort((a, b) => caseTime(b) - caseTime(a));
    writeJSON(K_CASES, list.slice(0, 200));
    return changed;
  }
  function mergePulledReport(r) {
    if (!r || !r.shiftKey || !r.data) return;
    const s = readSync();
    if (s.dirtyReports[r.shiftKey]) return; // đang sửa trên máy này, chưa gửi
    const loc = getShiftReport(r.shiftKey);
    if (!loc || (Number(r.data.updatedAt) || 0) > (Number(loc.updatedAt) || 0)) {
      saveShiftReport(Object.assign({}, r.data, { key: r.shiftKey }), false, true);
    }
  }

  // --- Một vòng đồng bộ: đẩy phần thay đổi + tải dữ liệu mới về ---
  async function syncNow(reason = 'manual') {
    if (!canSync()) return { ok: false, skipped: true, msg: 'Khách — chỉ dùng dữ liệu trên máy này.' };
    if (syncBusy) return { ok: false, busy: true };
    syncBusy = true;
    syncLastAttempt = Date.now();
    const sentAt = Date.now();
    try {
      const s = readSync();
      const sh = getReportShift();
      const payload = {
        action: 'sync',
        username: getCurrentUser(),
        writeCode: getCurrentWriteCode(),
        since: sh.start.getTime() - 24 * 3600 * 1000, // ca trực hiện tại & ca trực trước
        pullReportKey: sh.key
      };
      const sentMauRev = s.mauRev;
      if (s.mauRev !== s.mauSentRev) {
        payload.maus = readJSON(K_MAU, []).filter((m) => getMauAuthor(m) !== 'Khách'); // mẫu Khách không đẩy
        payload.khoas = readJSON(K_KHOA, []);
        payload.deletedIds = readJSON(K_MAU_DEL, []);
      }
      const dirtyMa = []; // v1.5.0: không gửi ca chạy qua script
      const dirtyKeys = Object.keys(s.dirtyReports);
      if (dirtyKeys.length) {
        payload.reports = dirtyKeys.map((k) => getShiftReport(k)).filter(Boolean)
          .map((rep) => ({ shiftKey: rep.key, updatedAt: Number(rep.updatedAt) || Date.now(), data: rep }));
      }

      const res = await callGoogleSheetAPI(FIXED_GS_URL, payload);
      if (!res || !res.ok) throw new Error((res && res.msg) || 'Google Sheet từ chối đồng bộ');

      // Xoá cờ "chưa gửi" cho phần đã gửi xong (phần sửa trong lúc gửi vẫn giữ lại)
      const s2 = readSync();
      if (payload.maus && s2.mauRev === sentMauRev) {
        s2.mauSentRev = sentMauRev;
        writeJSON(K_MAU_DEL, []);
      }
      dirtyMa.forEach((ma) => { if ((s2.dirtyCases[ma] || 0) <= sentAt) delete s2.dirtyCases[ma]; });
      dirtyKeys.forEach((k) => { if ((s2.dirtyReports[k] || 0) <= sentAt) delete s2.dirtyReports[k]; });
      s2.dirtyCases = {};
      writeSync(s2);

      mergePulledMaus(res.maus, res.deletedIds);
      mergePulledReport(res.report);

      const s3 = readSync();
      s3.lastSyncAt = Date.now();
      s3.lastOk = true;
      s3.lastMsg = `Đồng bộ lúc ${fmtHM(new Date())}`;
      writeSync(s3);
      if (reason !== 'auto-silent') log('☁ ' + s3.lastMsg);
      try { if (typeof window.__hisadOnSynced === 'function') window.__hisadOnSynced(); } catch (_) {}
      return { ok: true };
    } catch (e) {
      const s4 = readSync();
      s4.lastOk = false;
      s4.lastMsg = `Chưa đồng bộ được (${fmtHM(new Date())}): ${e.message} — sẽ tự thử lại`;
      writeSync(s4);
      log('⚠ ' + s4.lastMsg);
      try { if (typeof window.__hisadOnSynced === 'function') window.__hisadOnSynced(); } catch (_) {}
      return { ok: false, msg: e.message };
    } finally {
      syncBusy = false;
    }
  }

  // Đánh dấu các ca của ca trực hiện tại (trên máy này) cần gửi lên — dùng khi vừa đăng nhập / lần đầu dùng bản 1.0.3
  function markShiftCasesDirty() {
    const sh = getReportShift();
    const s = readSync();
    const rep = getShiftReport(sh.key);
    if (rep && rep.updatedAt) s.dirtyReports[sh.key] = Date.now();
    s.mauRev = (s.mauRev || 0) + 1;
    writeSync(s);
  }

  // Vòng lặp nền: còn dữ liệu chưa gửi → thử lại mỗi 2 phút; không có gì → tải mới mỗi 5 phút
  function startSyncLoop() {
    if (window.__hisadSyncLoop) return;
    window.__hisadSyncLoop = true;
    setTimeout(() => {
      if (!canSync()) return;
      if (!readJSON('hisad.sync.firstrun.v1', false)) { markShiftCasesDirty(); writeJSON('hisad.sync.firstrun.v1', true); }
      syncNow('auto-silent').catch(() => {});
    }, 2500);
    setInterval(() => {
      if (!canSync() || syncBusy) return;
      const s = readSync();
      const now = Date.now();
      if (hasDirty(s) && now - syncLastAttempt >= 2 * 60 * 1000) syncNow('auto-silent').catch(() => {});
      else if (now - (s.lastSyncAt || 0) >= 5 * 60 * 1000 && now - syncLastAttempt >= 60 * 1000) syncNow('auto-silent').catch(() => {});
    }, 30 * 1000);
  }

  const RP_ROLES = [
    ['Trực lãnh đạo', 'lanhDao'], ['Trực khối Nội', 'khoiNoi'], ['Trực các khoa', 'cacKhoa'], ['Điều dưỡng chung', 'dieuDuong'],
    ['X-quang', 'xQuang'], ['Siêu âm', 'sieuAm'], ['Xét nghiệm', 'xetNghiem'], ['Kế toán', 'keToan']
  ];
  const RP_HIENCO = [['HSCC', 'hscc'], ['Truyền nhiễm', 'tn'], ['Nhi', 'nhi'], ['Nội', 'noi'], ['Đông Y', 'dongy']];

  // ===== v1.4.0: LẤY SỐ BN HIỆN CÓ CÁC KHOA QUA API HIS (CHỈ ĐỌC) =====
  // Dùng đúng lời gọi của lưới Buồng điều trị (NTU02D021.EV001), chỉ đổi KHOAID.
  // uuid lấy từ phiên đăng nhập đang mở trên trang, không lưu lại.
  const RP_HC_KHOAID = { hscc: '139537', tn: '139539', nhi: '139541', noi: '139538', dongy: '139555' };
  const HC_QUERY = 'NTU02D021.EV001';
  const HC_ROWS = 200, HC_MAX_PAGES = 50, HC_TIMEOUT = 20000;
  function hcPageWins() {
    const out = [];
    const add = (w) => {
      if (!w || out.includes(w)) return;
      try { void w.document; } catch (_) { return; } // khác nguồn → bỏ
      out.push(w);
      try { for (let i = 0; i < w.frames.length; i++) add(w.frames[i]); } catch (_) {}
    };
    try { add(typeof unsafeWindow !== 'undefined' ? unsafeWindow : null); } catch (_) {}
    add(window);
    try { add(window.top); } catch (_) {}
    return out;
  }
  function hcSession() {
    for (const w of hcPageWins()) {
      for (const f of [() => w.RestInfo && w.RestInfo.uuid, () => w.ajaxSvc && w.ajaxSvc.uuid, () => w.jsonrpc && w.jsonrpc.AjaxJson && w.jsonrpc.AjaxJson.uuid]) {
        try {
          const v = f();
          if (v) {
            let u = '';
            try { u = w.jsonrpc && w.jsonrpc.AjaxJson && w.jsonrpc.AjaxJson.serviceURL; } catch (_) {}
            let url;
            try { url = new URL(u || '/vnpthis/RestService', w.location.href).href.split('?')[0]; } catch (_) { url = location.origin + '/vnpthis/RestService'; }
            return { uuid: String(v), url };
          }
        } catch (_) {}
      }
    }
    throw new Error('không thấy phiên đăng nhập HIS trên trang (hãy mở HIS đã đăng nhập rồi thử lại)');
  }
  async function hcFetchJson(url, opt) {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), HC_TIMEOUT);
    try {
      const r = await fetch(url, Object.assign({ credentials: 'same-origin', signal: ac.signal }, opt));
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const txt = await r.text();
      try { return JSON.parse(txt); } catch (_) { throw new Error('HIS trả về dữ liệu không đọc được'); }
    } catch (e) {
      throw new Error(e && e.name === 'AbortError' ? `HIS không trả lời sau ${HC_TIMEOUT / 1000} giây` : (e && e.message) || String(e));
    } finally { clearTimeout(t); }
  }
  function hcOptions(khoaId) {
    return {
      TG_NHAPVIEN_TU: '-1', TG_NHAPVIEN_DEN: '-1', TRANGTHAIKHAMBENH: '4', KHOAID: String(khoaId), PHONGID: '-1',
      LOAITIEPNHANID: '0', BACSYDIEUTRIID: '0', DIEUDUONGID: '0', LOAINGAY: '-1', TRANGTHAITIEPNHAN: '-1',
      DIEUTRIKETHOP: '-1', NGUOINHA: '2', MABENHAN: '-1', MABENHNHAN: '-1', TENBENHNHAN: '-1', MABHYT: '-1',
      CHUATAOPDT: '-1', CHUATAOTHUOC: '-1', LOAI_DTRI_NTU: '-1'
    };
  }
  // Gọi 1 trang: thử GET (như thư viện HIS-API) rồi POST dạng form nếu GET không được
  async function hcFetchPage(sess, khoaId, page) {
    const pd = JSON.stringify({ func: 'ajaxExecuteQueryPaging', uuid: sess.uuid, params: [HC_QUERY], options: [{ name: '[0]', value: JSON.stringify(hcOptions(khoaId)) }] });
    const qs = 'postData=' + encodeURIComponent(pd) + '&_search=false&nd=' + Date.now() + '&rows=' + HC_ROWS + '&page=' + page + '&sidx=&sord=asc';
    const ok = (kq) => kq && Array.isArray(kq.rows);
    let err1 = null;
    try {
      const kq = await hcFetchJson(sess.url + '?' + qs, { method: 'GET' });
      if (ok(kq)) return kq;
      err1 = new Error((kq && (kq.error_msg || kq.msg)) || 'kết quả không đúng dạng');
    } catch (e) { err1 = e; }
    if (/HTTP 40[13]/.test(err1.message)) throw new Error('phiên HIS hết hạn hoặc không có quyền (' + err1.message + ')');
    const kq2 = await hcFetchJson(sess.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      body: qs
    });
    if (ok(kq2)) return kq2;
    throw new Error((kq2 && (kq2.error_msg || kq2.msg)) || err1.message || 'kết quả không đúng dạng');
  }
  // v1.4.2: BN đã xử trí ra viện (còn trên lưới) → không tính.
  // Chỉ dựa vào cột XUTRI = "Ra viện". Không dùng THOIGIANRAVIEN: BN còn nằm khoa HIS ghi sẵn ngày giả 01/01/2000.
  const HC_XUTRI_RE = /^(TEN_?)?XU_?TRI$/i;
  function hcDischargeInfo(row) {
    let hasCol = false, out = false;
    if (!row || typeof row !== 'object' || Array.isArray(row)) return { hasCol, out };
    for (const k of Object.keys(row)) {
      if (!HC_XUTRI_RE.test(k)) continue;
      hasCol = true;
      if (stripVN(row[k]) === 'ra vien') out = true;
    }
    return { hasCol, out };
  }
  // Đếm BN hiện có của 1 khoa: gọi lần lượt hết các trang, bỏ BN đã xử trí ra viện
  async function countKhoaPatients(khoaId) {
    const sess = hcSession();
    let count = 0, raw = 0, excluded = 0, colFound = false, records = null;
    for (let page = 1; page <= HC_MAX_PAGES; page++) {
      const kq = await hcFetchPage(sess, khoaId, page);
      hcRemember(khoaId, kq.rows, page === 1); // để Đọc phiếu đối chiếu khoa theo Mã BN
      for (const row of kq.rows) {
        raw++;
        const d = hcDischargeInfo(row);
        if (d.hasCol) colFound = true;
        if (d.out) excluded++; else count++;
      }
      if (page === 1 && kq.records != null && kq.records !== '' && !isNaN(Number(kq.records))) records = Number(kq.records);
      const totalPages = Number(kq.total);
      if (!kq.rows.length || !(totalPages > page)) {
        // Chốt an toàn: bộ lọc loại hết BN của khoa → bỏ lọc, điền tổng trên lưới
        const allOut = raw > 0 && excluded === raw;
        if (allOut) count = raw;
        return { count, raw, excluded, colFound, allOut, records, pages: page };
      }
    }
    throw new Error(`quá ${HC_MAX_PAGES} trang, dừng để tránh đếm sai`);
  }

  // ===== GIAO DIỆN CHUNG (CSS) =====
  function injectStyles() {
    if (document.getElementById('hisad-style')) return;
    const css = `
      #hisad-fab { position:fixed; z-index:2147482500; background:#0d47a1; color:#fff; border:2px solid #fff;
        border-radius:8px; padding:6px 10px; font:bold 13px/1.3 Arial,sans-serif; box-shadow:0 3px 10px rgba(0,0,0,.35);
        user-select:none; max-width:340px; }
      #hisad-fab-head { display:flex; align-items:center; justify-content:space-between; gap:8px; cursor:move; }
      #hisad-fab-body { margin-top:6px; display:flex; flex-wrap:wrap; gap:4px; }
      .hisad-btn { border:none; border-radius:4px; padding:5px 9px; font:bold 12px Arial,sans-serif; cursor:pointer; color:#fff; background:#1976d2; }
      .hisad-btn:hover { filter:brightness(1.08); }
      .hisad-btn-green { background:#2e7d32; }
      .hisad-btn-orange { background:#ef6c00; }
      .hisad-btn-red { background:#c62828; }
      .hisad-btn-gray { background:#546e7a; }
      .hisad-btn-light { background:#eceff1; color:#263238; border:1px solid #b0bec5; }
      .hisad-btn-sm { padding:3px 7px; font-size:11px; }

      #hisad-overlay { position:fixed; inset:0; z-index:2147482600; background:rgba(0,0,0,.45);
        display:none; align-items:center; justify-content:center; padding:10px; box-sizing:border-box; }
      #hisad-modal { background:#f5f7fa; width:min(1720px, 99vw); height:min(900px, 97vh); border-radius:8px;
        display:flex; flex-direction:column; overflow:hidden; box-shadow:0 8px 28px rgba(0,0,0,.4);
        font:13px/1.35 Arial,sans-serif; color:#222; }
      #hisad-mhead { background:#0d47a1; color:#fff; padding:8px 12px; display:flex; align-items:center; justify-content:space-between; gap:10px; }
      #hisad-mbody { flex:1; display:grid; grid-template-columns: 200px 215px minmax(0, 1fr) 330px; min-height:0; overflow:hidden; }
      .hisad-col { display:flex; flex-direction:column; border-right:1px solid #cfd8dc; background:#fff; min-height:0; }
      .hisad-col:last-child { border-right:none; background:#f8fafc; }
      .hisad-col { min-width:0; }
      .hisad-c-red { border-top:3px solid #e53935; }
      .hisad-c-green { border-top:3px solid #43a047; }
      .hisad-c-black { border-top:3px solid #212121; background:#fff !important; }
      #hisad-host-black { flex:1; min-height:0; display:flex; flex-direction:column; overflow:hidden; }
      #hisad-bottom { display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); gap:6px; padding:6px; height:215px; flex:none; background:#eef2f7; border-top:1px solid #cfd8dc; }
      .hisad-box { background:#fff; border:1px solid #cfd8dc; border-radius:5px; display:flex; flex-direction:column; min-height:0; min-width:0; overflow:hidden; }
      .hisad-box-y { border-top:3px solid #fbc02d; }
      .hisad-box-n { border-top:3px solid #8d6e63; }
      .hisad-box-h { display:flex; justify-content:space-between; align-items:center; gap:6px; padding:3px 7px; background:#fafafa; border-bottom:1px solid #eee; font:bold 12px Arial,sans-serif; color:#37474f; flex:none; }
      .hisad-box-b { flex:1; overflow:auto; padding:5px 7px; font:12px/1.4 Arial,sans-serif; color:#222; min-height:0; }
      #hisad-modal input.hisad-inp, #hisad-modal select.hisad-inp { width:100%; box-sizing:border-box; padding:4px 7px; border:1px solid #90a4ae; border-radius:4px; font:12px Arial,sans-serif; height:auto; }
      #hisad-mfoot input.hisad-inp, #hisad-mfoot select.hisad-inp { display:inline-block; }
      .hisad-ticks { display:grid; grid-template-columns:repeat(auto-fill, minmax(250px, 1fr)); gap:2px 12px; margin-top:4px; }
      .hisad-ticks label { display:flex; align-items:flex-start; gap:6px; font-size:12px; cursor:pointer; line-height:1.3; margin:0; font-weight:normal; }
      #hisad-modal .hisad-ticks input[type=checkbox] { width:auto !important; min-width:0 !important; height:auto !important; margin:2px 0 0 !important; padding:0 !important; flex:none; box-shadow:none !important; }
      .hisad-col-head { padding:7px 9px; background:#e3f2fd; border-bottom:1px solid #bbdefb; font-weight:bold; color:#0d47a1;
        display:flex; align-items:center; justify-content:space-between; gap:4px; }
      .hisad-list { flex:1; overflow-y:auto; padding:6px; }
      .hisad-item { padding:6px 8px; border:1px solid #e0e0e0; border-radius:5px; margin-bottom:5px; cursor:pointer; background:#fff; }
      .hisad-item:hover { background:#f1f8e9; }
      .hisad-item.active { background:#e3f2fd; border-color:#1565c0; box-shadow:inset 3px 0 0 #1565c0; }
      .hisad-item-sub { font-size:11px; color:#546e7a; margin-top:2px; }
      .hisad-item-acts { display:flex; gap:4px; margin-top:4px; }

      .hisad-pbar { background:#fffde7; border-bottom:1px solid #ffe082; padding:6px 10px;
        display:flex; flex-wrap:wrap; align-items:center; gap:8px; font-size:12px; }
      .hisad-badge { padding:2px 7px; border-radius:12px; font-weight:bold; font-size:11px; }
      .hisad-b-ok { background:#e8f5e9; color:#1b5e20; border:1px solid #a5d6a7; }
      .hisad-b-warn { background:#fff3e0; color:#e65100; border:1px solid #ffcc80; }
      .hisad-b-req { background:#ffebee; color:#b71c1c; border:1px solid #ef9a9a; }

      .hisad-tabs { display:flex; gap:4px; padding:6px 10px 0; border-bottom:1px solid #cfd8dc; background:#eef2f7; }
      .hisad-tab { padding:6px 14px; border:1px solid #cfd8dc; border-bottom:none; border-radius:5px 5px 0 0;
        background:#e0e7ef; cursor:pointer; font-weight:bold; color:#37474f; }
      .hisad-tab.active { background:#fff; color:#0d47a1; border-color:#90caf9; }

      .hisad-form-wrap { flex:1; overflow-y:auto; padding:10px 12px; background:#fff; }
      .hisad-fld { margin-bottom:8px; }
      .hisad-fld label { display:block; font-weight:bold; font-size:12px; margin-bottom:3px; color:#263238; }
      .hisad-fld label .req, .hisad-lbl .req { color:#d32f2f; }
      .hisad-fld input, .hisad-fld textarea, .hisad-fld select,
      .hisad-his-table input, .hisad-his-table textarea {
        width:100%; box-sizing:border-box; padding:4px 7px; border:1px solid #b0bec5; border-radius:3px;
        font:13px/1.3 Arial,sans-serif; color:#222; background:#fff; }
      .hisad-fld textarea, .hisad-his-table textarea { resize:vertical; min-height:46px; }
      .hisad-his-table { display:flex; flex-direction:column; gap:7px; }
      .hisad-his-split { display:grid; grid-template-columns: minmax(0, 1fr) 265px; gap:12px; align-items:start; }
      .hisad-his-left { display:flex; flex-direction:column; gap:7px; min-width:0; }
      .hisad-his-right { display:flex; flex-direction:column; gap:6px; min-width:0; }
      .hisad-his-row { display:grid; grid-template-columns: 122px minmax(0, 1fr); align-items:center; gap:8px; }
      .hisad-his-row.align-top { align-items:start; }
      .hisad-his-row.align-top .hisad-lbl { padding-top:5px; }
      .hisad-lbl { font-size:12px; font-weight:bold; color:#263238; text-align:left; line-height:1.25; }
      .hisad-vital-row { display:grid; grid-template-columns: 108px minmax(0, 1fr); align-items:center; gap:6px; min-width:0; }
      .hisad-vital-row .hisad-lbl { margin:0; font-size:12px; font-weight:bold; }
      .hisad-vital-row input { width:100%; min-width:0; box-sizing:border-box; }
      .hisad-manual { border:2px solid #ef6c00 !important; background:#fff8e1 !important; }
      #hisad-modal input.hisad-typed, input.hisad-typed { background:#fff59d !important; font-weight:bold; }   /* 0.1.1: sinh hiệu nhập tay */
      .hisad-icd-name { font-size:11px; color:#1b5e20; margin-top:2px; } .hisad-icd-name.unk { color:#8d6e63; }
      .hisad-icd-chips { display:flex; flex-wrap:wrap; gap:4px; margin-top:3px; }
      .hisad-icd-chip { background:#fffde7; border:1px solid #d50000; color:#b71c1c; border-radius:10px; padding:1px 6px; font-size:11px; }
      .hisad-icd-chip b { cursor:pointer; margin-left:4px; }
      .hisad-cls-g { grid-column:1/-1; display:flex; justify-content:space-between; align-items:center; font-weight:bold; color:#0d47a1; border-bottom:1px solid #90caf9; margin-top:4px; font-size:12px; }
      .hisad-cls-g label { font-weight:normal; font-size:11px; color:#455a64; }
      .hisad-hd-tag { font-size:10px; color:#6a1b9a; font-weight:bold; }
      .hisad-ha-wrap { display:grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items:center; gap:4px; }
      .hisad-icd-main { display:grid; grid-template-columns: 105px minmax(0, 1fr); gap:6px; }
      .hisad-icd-sub { display:grid; grid-template-columns: minmax(0, 1fr) 150px; gap:6px; align-items:center; }
      .hisad-note-box { font-size:11px; color:#bf360c; margin-top:4px; line-height:1.35; background:#fff3e0;
        border:1px solid #ffe0b2; padding:5px 8px; border-radius:4px; }

      #hisad-ctx-menu { position:fixed; z-index:2147482800; background:#fff; border:1px solid #90a4ae;
        border-radius:6px; box-shadow:0 6px 20px rgba(0,0,0,.28); min-width:225px; padding:4px 0;
        font:12.5px/1.35 Arial,sans-serif; color:#222; }
      .hisad-ctx-hdr { padding:5px 10px; font-weight:bold; color:#0d47a1; background:#e3f2fd;
        border-bottom:1px solid #bbdefb; font-size:12px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:260px; }
      .hisad-ctx-sec { padding:4px 10px 2px; font-size:11px; font-weight:bold; color:#607d8b; text-transform:uppercase; }
      .hisad-ctx-item { padding:6px 12px; cursor:pointer; display:flex; align-items:center; gap:6px; }
      .hisad-ctx-item:hover { background:#e3f2fd; color:#0d47a1; }
      .hisad-ctx-item.danger { color:#c62828; }
      .hisad-ctx-item.danger:hover { background:#ffebee; }
      .hisad-ctx-item.disabled { color:#90a4ae; cursor:not-allowed; }
      .hisad-ctx-item.disabled:hover { background:transparent; color:#90a4ae; }
      .hisad-ctx-div { height:1px; background:#e0e0e0; margin:4px 0; }

      #hisad-mfoot { padding:8px 10px; background:#eceff1; border-top:1px solid #cfd8dc;
        display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; }
      #hisad-log-line { font-size:11px; color:#37474f; background:#fff; border-top:1px solid #e0e0e0;
        padding:3px 10px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      #hisad-rp-panel { display:none; flex:1; min-height:0; overflow:auto; padding:10px 14px; background:#f5f7fa; box-sizing:border-box; }
      #hisad-rp-panel * { box-sizing:border-box; }
      .hisad-rp-top { position:sticky; top:-10px; z-index:2; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px;
        background:#e3f2fd; border:1px solid #bbdefb; border-radius:6px; padding:7px 10px; margin-bottom:8px; }
      .hisad-rp-title { font-weight:bold; font-size:15px; color:#0d47a1; }
      .hisad-rp-shift { font-size:12px; color:#263238; margin-top:2px; }
      /* v1.5.8: ô sửa giờ ca trực nằm ngay trên dòng Ca trực; ép CSS (kể cả của HIS) để không bị kéo giãn */
      #rp-s-row { display:block !important; line-height:24px; }
      #rp-s-view { font-weight:bold; cursor:pointer; border-bottom:1px dashed #90a4ae; }
      #rp-s-view:hover { color:#0d47a1; border-bottom-color:#0d47a1; }
      #rp-s-edit { display:none; white-space:nowrap; }
      #hisad-rp-panel #rp-s-row input.hisad-sx, #rp-s-row input.hisad-sx.form-control, #rp-s-row input.hisad-sx[type=text] {
        display:inline-block !important; float:none !important; flex:none !important; position:static !important;
        width:5.6ch !important; min-width:0 !important; max-width:none !important; height:20px !important; min-height:0 !important;
        margin:0 2px !important; padding:0 3px !important; box-sizing:content-box !important; vertical-align:middle !important;
        font:bold 12px/18px Arial,sans-serif !important; text-align:center !important; color:#263238 !important;
        background:#fff !important; border:1px solid #90a4ae !important; border-radius:3px !important; box-shadow:none !important; }
      #hisad-rp-panel #rp-s-row input.hisad-sx.hisad-sd { width:10.6ch !important; }
      #hisad-rp-panel #rp-s-row input.hisad-sx.hisad-bad { border-color:#c62828 !important; box-shadow:0 0 0 1px #c62828 !important; }
      #hisad-rp-panel #rp-s-row .hisad-btn { display:inline-block !important; float:none !important; width:auto !important; margin:0 1px !important; padding:0 7px !important; height:22px !important; line-height:20px !important; vertical-align:middle !important; }
      .hisad-rp-actions { display:flex; flex-wrap:wrap; align-items:center; gap:6px; }
      .hisad-rp-sync { font-size:11px; color:#37474f; max-width:420px; }
      .hisad-rp-stats { font-size:12px; margin:0 2px 8px; }
      .hisad-rp-card { border:1px solid #cfd8dc; border-radius:6px; padding:8px 10px; margin-bottom:8px; background:#fff; }
      .hisad-rp-h { font-weight:bold; color:#0d47a1; margin-bottom:6px; }
      .hisad-rp-note { font-size:11px; font-weight:normal; color:#607d8b; }
      .hisad-rp-grid2 { display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:6px 16px; }
      .hisad-rp-row { display:grid; grid-template-columns:125px minmax(0, 1fr); align-items:center; gap:6px; font-size:12px; }
      .hisad-rp-grid6 { display:grid; grid-template-columns:repeat(auto-fit, minmax(110px, 1fr)); gap:6px 10px; }
      .hisad-rp-num { display:flex; flex-direction:column; gap:2px; font-size:11px; font-weight:bold; min-width:0; }
      #hisad-rp-panel input:not([type=checkbox]):not([type=file]) { width:100%; min-width:0; padding:4px 7px; border:1px solid #b0bec5; border-radius:3px; font:12px Arial,sans-serif; }
      #hisad-rp-panel input[type=file] { font-size:12px; max-width:100%; }
      .hisad-rp-list { margin-top:5px; font-size:12px; }
      .hisad-rp-li { display:flex; justify-content:space-between; align-items:center; gap:6px; padding:4px 7px; border:1px solid #e0e0e0; border-radius:4px; margin-bottom:4px; background:#fafafa; }
      /* 0.1.17: nút 3D */
      .hisad-3d { border:none; border-radius:8px; padding:6px 12px; font:bold 12px Arial,sans-serif; cursor:pointer; position:relative; top:0;
        transition:top .08s, box-shadow .08s, filter .1s; box-shadow:0 4px 0 var(--d3, #555), 0 6px 12px rgba(0,0,0,.28);
        text-shadow:0 1px 0 rgba(0,0,0,.25); white-space:nowrap; }
      .hisad-3d:hover:not(:disabled) { top:-2px; box-shadow:0 6px 0 var(--d3, #555), 0 9px 16px rgba(0,0,0,.32); filter:brightness(1.07); }
      .hisad-3d:active:not(:disabled) { top:3px; box-shadow:0 1px 0 var(--d3, #555), 0 2px 5px rgba(0,0,0,.3); }
      .hisad-3d:disabled { opacity:.45; cursor:not-allowed; filter:grayscale(.45); }
      .hisad-3d-red { background:linear-gradient(180deg, #ff5252, #c62828); color:#fff; --d3:#8e0000; }
      .hisad-3d-yel { background:linear-gradient(180deg, #ffe259, #ffa000); color:#4e342e; text-shadow:0 1px 0 rgba(255,255,255,.55); --d3:#c67c00; }
      .hisad-3d-blue { background:linear-gradient(180deg, #42a5f5, #1565c0); color:#fff; --d3:#0d3c7a; }
      .hisad-3d-bv { color:#fff; background-color:var(--bv); background-image:linear-gradient(180deg, rgba(255,255,255,.28), rgba(0,0,0,.14)); --d3:rgba(0,0,0,.5); }
      .hisad-qbar { display:flex; gap:8px; align-items:center; margin-left:auto; padding:0 2px 9px; flex-wrap:wrap; }
      .hisad-qbar .hisad-qsep { width:1px; align-self:stretch; background:#b0bec5; margin:0 2px; }
      #hisad-ca-box input.hisad-inp { width:auto !important; padding:2px 6px !important; }
      #hisad-blk-bar { display:flex; align-items:center; justify-content:space-between; gap:4px; padding:2px 6px; background:#263238; color:#eceff1; font:bold 11px Arial,sans-serif; flex:none; }
      #hisad-blk-bar .hisad-btn { padding:0 7px; }
      #hisad-blk-strip, #hisad-xt { display:none; }
      #hisad-mbody.blk-gon { grid-template-columns: 200px 215px minmax(0, 1fr) 178px; }
      #hisad-mbody.blk-gon #hisad-host-black { display:none; }
      #hisad-mbody.blk-gon #hisad-blk-strip { display:block; cursor:pointer; padding:7px 8px; background:#1b1b1b; color:#a5d6a7; font:bold 12px Arial,sans-serif; word-break:break-word; flex:none; }
      #hisad-blk-strip.loi { color:#ff8a80; }
      #hisad-mbody.blk-gon #hisad-xt { display:block; flex:1; overflow-y:auto; padding:4px 9px 10px; }
      #hisad-xt .hisad-xt-g { font:bold 11px Arial,sans-serif; color:#37474f; margin:9px 0 6px; text-transform:uppercase; letter-spacing:.3px; }
      #hisad-xt .hisad-3d { display:block; width:100%; margin:0 0 10px; text-align:left; overflow:hidden; text-overflow:ellipsis; }
      /* 0.1.18: chế độ xem */
      #hisad-modal.che-xem #hisad-pane-kb, #hisad-modal.che-xem #hisad-mfoot { display:none !important; }
      #hisad-modal.che-xem #hisad-bottom { flex:1; height:auto; min-height:0; grid-template-columns:minmax(0, 1fr); grid-template-rows:minmax(0, 1fr) minmax(0, 1fr); }
      #hisad-modal.che-xem #hisad-bottom .hisad-box-h { font-size:13px; padding:5px 9px; }
      #hisad-modal.che-xem #hisad-bottom .hisad-box-b { font-size:13px; }
      #hisad-xem-tgl { align-self:center; margin-left:6px; }
      @media (max-width: 900px) {
        #hisad-mbody { grid-template-columns: 165px 175px minmax(0, 1fr) 260px; }
        .hisad-his-split { grid-template-columns: 1fr; }
      }
    `;
    const st = document.createElement('style');
    st.id = 'hisad-style';
    st.textContent = css;
    document.head.appendChild(st);
  }

  // ===== THANH NỔI GỌN NHẸ (HIỆN TRÊN CÁC MÀN HÌNH LIÊN QUAN) =====
  function makeDraggable(el, handle, saveKey) {
    const pos = readJSON(saveKey, null);
    if (pos && typeof pos.x === 'number' && typeof pos.y === 'number') {
      el.style.left = Math.min(Math.max(0, pos.x), Math.max(0, window.innerWidth - 100)) + 'px';
      el.style.top  = Math.min(Math.max(0, pos.y), Math.max(0, window.innerHeight - 40)) + 'px';
    } else {
      el.style.right = '14px';
      el.style.bottom = '48px';
    }
    handle.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || e.target.tagName === 'BUTTON') return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - r.left, dy = e.clientY - r.top;
      const mv = (ev) => {
        el.style.left = Math.min(Math.max(0, ev.clientX - dx), window.innerWidth - 60) + 'px';
        el.style.top  = Math.min(Math.max(0, ev.clientY - dy), window.innerHeight - 36) + 'px';
        el.style.right = 'auto'; el.style.bottom = 'auto';
      };
      const up = () => {
        document.removeEventListener('mousemove', mv);
        document.removeEventListener('mouseup', up);
        const r2 = el.getBoundingClientRect();
        writeJSON(saveKey, { x: Math.round(r2.left), y: Math.round(r2.top) });
      };
      document.addEventListener('mousemove', mv);
      document.addEventListener('mouseup', up);
      e.preventDefault();
    });
  }

  // ===== BUILD WORKSPACE 3 CẤP CHO NƠI 1 =====
  function initNgoaiTruUI() {
    injectStyles();
    const uiState = readJSON(K_UI, { lineNo: 0 }) || {};
    let activeTab = 'kb'; // 'kb' | 'hb' | 'cases'
    let curPatient = { maBN: '', hoTen: '', ngaySinh: '', tuoi: '', donViTuoi: 'Tuổi' };

    // 1. Nút mở nhanh ngoài trang chủ Ngoại trú
    const fab = document.createElement('div');
    fab.id = 'hisad-fab';
    fab.innerHTML = `
      <div id="hisad-fab-head">
        <span>🏥 ${SCRIPT_NAME} v${SCRIPT_VER}</span>
        <button id="hisad-fab-tgl" class="hisad-btn hisad-btn-sm hisad-btn-light" title="Thu gọn/Mở rộng">▾</button>
      </div>
      <div id="hisad-fab-body">
        <button id="hisad-open-ws" class="hisad-btn hisad-btn-green">🏥 Mở bảng KHOA KHÁM BỆNH LẠNG GIANG</button>
        <button id="hisad-fab-abort" class="hisad-btn hisad-btn-red" title="Huỷ nhiệm vụ đang chạy và mọi tác vụ đang chạy của bảng">⏹ Dừng</button>
      </div>
      <div id="hisad-fab-state" style="font:bold 11px Arial,sans-serif;color:#ffe082;margin-top:3px;max-width:320px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></div>
      <div id="hisad-mini-status" style="font:11px Arial,sans-serif;color:#bbdefb;margin-top:4px;max-width:320px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Sẵn sàng</div>
    `;
    document.body.appendChild(fab);
    makeDraggable(fab, fab.querySelector('#hisad-fab-head'), 'hisad.fabpos.nt');

    fab.querySelector('#hisad-fab-tgl').onclick = () => {
      const b = fab.querySelector('#hisad-fab-body');
      const hidden = b.style.display === 'none';
      b.style.display = hidden ? 'flex' : 'none';
      fab.querySelector('#hisad-fab-tgl').textContent = hidden ? '▾' : '▸';
    };
    fab.querySelector('#hisad-fab-abort').onclick = () => { if (HAD.engine && HAD.engine.isRunning()) HAD.engine.stop(); if (running) cancelAllWorkflow(false); };

    /* ===== 0.1.1: Ô NỔI KHI CHẠY DÒNG VIỆC =====
     * Bảng tự ẩn khi chạy; ô nổi trên HIS và trên mọi popup. Xanh lá mờ = đang chạy, cam = tạm dừng, đỏ = lỗi, xanh đậm = xong.
     * Bấm vào ô: đang chạy / tạm dừng → HUỶ lệnh rồi về bảng; xong / lỗi → về bảng. Khoá chéo giữ nguyên. */
    const runbox = document.createElement('div');
    runbox.id = 'hisad-runbox';
    runbox.style.cssText = 'position:fixed;z-index:2147483647;display:none;min-width:230px;max-width:380px;border-radius:10px;padding:8px 12px;' +
      'box-shadow:0 10px 22px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.55);font:12px Arial,sans-serif;cursor:pointer;user-select:none;' +
      'border:2px solid rgba(255,255,255,.45);border-bottom:6px solid rgba(0,0,0,.32);';   // 0.1.17: kiểu 3D
    runbox.innerHTML = '<div id="hisad-rb-title" style="font-weight:bold;font-size:13px;"></div>' +
      '<div id="hisad-rb-bn" style="margin-top:1px;"></div>' +
      '<div id="hisad-rb-step" style="margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:356px;"></div>' +
      '<div id="hisad-rb-hint" style="margin-top:3px;font-size:10px;opacity:.85;"></div>';
    document.body.appendChild(runbox);
    const rb = { mode: '', name: '', bn: '', step: '', err: '', no: 0, tTitle: '', hint: '', a: false };   // 0.1.17: tool, hint, a = việc riêng của bảng
    let rbErrNo = 0;
    (function () {   // vị trí: kéo thả, nhớ chỗ
      const pos = readJSON('hisad.runbox.pos', null);
      if (pos && typeof pos.x === 'number') { runbox.style.left = Math.max(0, Math.min(pos.x, window.innerWidth - 120)) + 'px'; runbox.style.top = Math.max(0, Math.min(pos.y, window.innerHeight - 40)) + 'px'; }
      else { runbox.style.right = '14px'; runbox.style.top = '70px'; }
      let d = null;
      runbox.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        const r = runbox.getBoundingClientRect();
        d = { x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false };
        const mv = (ev) => {
          if (!d) return;
          if (!d.moved && Math.abs(ev.clientX - d.x) + Math.abs(ev.clientY - d.y) < 5) return;
          d.moved = true;
          runbox.style.left = Math.min(Math.max(0, ev.clientX - d.dx), window.innerWidth - 60) + 'px';
          runbox.style.top = Math.min(Math.max(0, ev.clientY - d.dy), window.innerHeight - 30) + 'px';
          runbox.style.right = 'auto';
        };
        const up = () => {
          document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up);
          if (d && d.moved) { const r2 = runbox.getBoundingClientRect(); writeJSON('hisad.runbox.pos', { x: Math.round(r2.left), y: Math.round(r2.top) }); runbox.__keo = true; setTimeout(() => { runbox.__keo = false; }, 0); }
          d = null;
        };
        document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
        e.preventDefault();
      });
    })();
    function rbVe() {
      if (!rb.mode) { runbox.style.display = 'none'; fab.style.display = ''; return; }
      const M = { run: ['#c8e6c9', '#1b5e20', '⏳ Đang chạy', 'Ctrl: tạm dừng · bấm vào ô: HUỶ lệnh & về bảng'],
                  pause: ['#ffb74d', '#3e2723', '⏸ Đang dừng', 'Ctrl / F9: chạy tiếp · bấm vào ô: HUỶ lệnh & về bảng'],
                  err: ['#e53935', '#ffffff', '✖ Lỗi', 'Bấm vào ô để về bảng (khoá chéo vẫn giữ)'],
                  ok: ['#2e7d32', '#ffffff', '✔ Xong', 'In trên HIS xong thì bấm vào ô để về bảng'],
                  tool: ['linear-gradient(180deg,#ffe259,#ffa000)', '#4e342e', rb.tTitle || '🛠 Đang làm trên HIS', 'Làm xong trên HIS thì bấm vào ô để về bảng'] }[rb.mode];
      runbox.style.background = M[0]; runbox.style.color = M[1];
      runbox.querySelector('#hisad-rb-title').textContent = M[2] + (rb.name ? ': ' + rb.name : '');
      runbox.querySelector('#hisad-rb-bn').textContent = rb.bn ? '👤 ' + rb.bn : '';
      runbox.querySelector('#hisad-rb-step').textContent = rb.mode === 'err' && rb.err ? rb.err : rb.step;
      runbox.querySelector('#hisad-rb-step').title = rb.mode === 'err' && rb.err ? rb.err : rb.step;
      runbox.querySelector('#hisad-rb-hint').textContent = rb.hint || M[3];
      runbox.style.display = 'block'; fab.style.display = 'none';
    }
    function rbStart(name, bn, no) { rb.mode = 'run'; rb.name = name || ''; rb.bn = bn || ''; rb.step = 'Bắt đầu…'; rb.err = ''; rb.no = no || 0; rb.hint = ''; rb.a = false; rbErrNo = 0; rbVe(); }
    function rbEngine(s, prev) {
      if (s.st === 'run' || s.st === 'pause') { if (!rb.mode || rb.mode === 'ok' || rb.mode === 'err') { rb.err = ''; rbErrNo = 0; } rb.mode = s.st; if (s.name) rb.name = s.name; }
      else if (s.st === 'ok') rb.mode = 'ok';
      else if (s.st === 'err') { rb.mode = 'err'; rbErrNo = s.idx || rb.no; }
      else if (s.st === 'idle' && (rb.mode === 'run' || rb.mode === 'pause')) rb.mode = '';   // huỷ bỏ → ẩn ô nổi
      rbVe();
    }
    function rbLog(m) {
      const t = String(m || '').replace(/^\[[^\]]*\]\s*/, '');
      if (/^✖/.test(t.trim())) rb.err = t.trim();
      rb.step = t.trim();
      if (rb.mode) rbVe();
    }
    runbox.addEventListener('click', () => {
      if (runbox.__keo) return;
      const E = HAD.engine;
      if ((rb.mode === 'run' || rb.mode === 'pause') && E && (E.isRunning() || E.isPaused())) E.stop();   // huỷ lệnh
      if (rb.mode === 'run' && rb.a && running) { HAD._xtHuy = true; cancelAllWorkflow(false); }   // 0.1.17: huỷ nhập viện / chuyển tuyến
      rb.mode = ''; rb.a = false; rbErrNo = 0; rbVe();
      const open = fab.querySelector('#hisad-open-ws'); if (open) open.click();   // về bảng
    });

    // 2. Modal 3 Cấp
    const overlay = document.createElement('div');
    overlay.id = 'hisad-overlay';
    overlay.innerHTML = `
      <div id="hisad-modal">
        <div id="hisad-mhead">
          <div style="font-weight:bold;font-size:14px;">🏥 KHOA KHÁM BỆNH LẠNG GIANG <span style="font-weight:normal;font-size:12px;color:#ffe082;">v${SCRIPT_VER}</span> <span style="font-weight:normal;font-size:12px;color:#bbdefb;margin-left:8px;">Design by BS Dũng</span></div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            <button id="hisad-btn-report" class="hisad-btn hisad-btn-sm hisad-btn-orange" title="Báo Cáo Trực Ngoài Giờ & xuất PowerPoint giao ban">📋 Báo Cáo Trực (<span id="hisad-case-cnt">0</span>)<span id="hisad-rp-badge" style="display:none;margin-left:3px;" title="Ca trực trước chưa xuất PowerPoint">⚠</span></button>
            <button id="hisad-close-ws" class="hisad-btn hisad-btn-sm hisad-btn-red">✖ Đóng (Esc)</button>
          </div>
        </div>

        <div id="hisad-mbody">
          <!-- KHUNG ĐỎ: DANH SÁCH BỆNH NHÂN TRÊN LƯỚI KHÁM BỆNH -->
          <div class="hisad-col hisad-c-red">
            <div class="hisad-col-head">
              <span>Bệnh nhân <span id="hisad-bn-cnt" style="color:#1565c0;"></span></span>
              <span style="display:flex;gap:3px;">
                <button id="hisad-bn-am" class="hisad-btn hisad-btn-sm hisad-btn-light" title="Âm báo khi BN đủ kết quả CLS: bấm để bật / tắt">🔔</button>
                <button id="hisad-bn-reload" class="hisad-btn hisad-btn-sm" title="Bấm thẻ &quot;Tất cả&quot; của HIS rồi tải lại danh sách BN">🔄</button>
              </span>
            </div>
            <div style="padding:5px 6px 2px;"><input id="hisad-bn-q" class="hisad-inp" placeholder="Tìm tên / mã BN..." autocomplete="off"></div>
            <div id="hisad-bn-info" class="hisad-item-sub" style="padding:0 8px 3px;"></div>
            <div id="hisad-bn-legend" style="padding:0 6px 2px;font-size:11px;"></div>
            <div id="hisad-bn-list" class="hisad-list"></div>
          </div>

          <!-- KHUNG XANH: DÒNG VIỆC (BỘ MÁY P105 DÙNG CHUNG) -->
          <div class="hisad-col hisad-c-green">
            <div class="hisad-col-head">
              <span>Nhiệm Vụ</span>
              <span style="display:flex;gap:3px;">
                <button id="hisad-ln-new" class="hisad-btn hisad-btn-sm hisad-btn-green" title="Tạo nhiệm vụ mới (kiểu chạy theo ô Kiểu ở chân bảng)">+ Nhiệm vụ mới</button>
                <button id="hisad-eng-cfg" class="hisad-btn hisad-btn-sm hisad-btn-light" title="Cài đặt bộ máy: tự xác nhận ký CA, chặn tab onehealth2, Copy log">⚙</button>
              </span>
            </div>
            <div id="hisad-ln-list" class="hisad-list"></div>
          </div>

          <!-- CẤP 3: BẢNG NHẬP LIỆU CHI TIẾT (MÔ PHỎNG KHÁM HỎI BỆNH) -->
          <div class="hisad-col">
            <div class="hisad-pbar">
              <span><b>BN:</b> <span id="hisad-p-mabn" style="color:#0d47a1;font-weight:bold;">(chưa chọn)</span></span>
              <span id="hisad-p-hoten" style="font-weight:bold;"></span>
              <span>Tuổi:
                <input id="hisad-p-tuoi" type="number" min="0" max="150" style="width:52px;padding:2px 4px;border:1px solid #90a4ae;border-radius:3px;">
                <select id="hisad-p-dvt" style="padding:2px;border:1px solid #90a4ae;border-radius:3px;">
                  <option value="Tuổi">Tuổi</option>
                  <option value="Tháng">Tháng</option>
                  <option value="Ngày">Ngày</option>
                </select>
              </span>
              <!-- 0.1.17: TÀI KHOẢN & MẬT KHẨU CA (thay nút Đọc lại BN) -->
              <div id="hisad-ca-box" title="Tự điền vào hộp ký CA khi ô còn trống. Mật khẩu chỉ giữ tới khi đóng trình duyệt." style="margin-left:auto;display:flex;align-items:center;gap:4px;flex-wrap:wrap;background:#f1f8e9;border:1px solid #a5d6a7;border-radius:5px;padding:3px 6px;">
                <span style="font-weight:bold;color:#1b5e20;">🔐 Ký số CA</span>
                <input id="hisad-ca-user" class="hisad-inp" type="text" autocomplete="off" spellcheck="false" placeholder="Tài khoản CA" style="width:125px;">
                <input id="hisad-ca-pwd" class="hisad-inp" type="password" autocomplete="new-password" placeholder="Mật khẩu CA" style="width:110px;">
                <button id="hisad-ca-eye" class="hisad-btn hisad-btn-sm hisad-btn-light" type="button" title="Hiện / ẩn mật khẩu">👁</button>
                <button id="hisad-ca-clr" class="hisad-btn hisad-btn-sm hisad-btn-light" type="button" title="Xoá tài khoản và mật khẩu CA">✖</button>
                <span id="hisad-ca-st" style="font-size:11px;"></span>
              </div>
            </div>

            <div class="hisad-tabs">
              <div class="hisad-tab active" data-tab="kb">Khám bệnh</div>
              <button type="button" id="hisad-xem-tgl" class="hisad-btn hisad-btn-sm hisad-btn-light"></button>
              <span id="hisad-kieu-hint" style="align-self:center;margin-left:8px;font-size:11px;color:#e65100;font-weight:bold;"></span>
              <div class="hisad-qbar">
                <button type="button" class="hisad-3d hisad-3d-red" data-qk="6">💊 Cấp thuốc sau CLS</button>
                <button type="button" class="hisad-3d hisad-3d-red" data-qk="7">✍ Ký tờ điều trị</button>
                <button type="button" class="hisad-3d hisad-3d-red" data-qk="5">✔ Kết thúc khám</button>
                <span class="hisad-qsep"></span>
                <button type="button" id="hisad-q-thuoc" class="hisad-3d hisad-3d-yel" title="Mở Thuốc → Tạo đơn thuốc từ kho trên HIS (bảng thu thành ô nổi)">💊 Thuốc</button>
                <button type="button" id="hisad-q-dv" class="hisad-3d hisad-3d-yel" title="Mở Dịch vụ (chỉ định CLS) trên HIS (bảng thu thành ô nổi)">🧪 Dịch vụ</button>
              </div>
            </div>

            <!-- TAB KHÁM BỆNH (BỐ CỤC GIỐNG VNPT HIS) -->
            <div id="hisad-pane-kb" class="hisad-form-wrap">
              <div class="hisad-his-table">
                <div class="hisad-his-split">
                  <div class="hisad-his-left">
                    <div class="hisad-his-row align-top">
                      <label class="hisad-lbl" for="f-toanthan">Khám toàn thân</label>
                      <textarea id="f-toanthan" rows="3" placeholder="Tỉnh, tiếp xúc tốt, da niêm mạc hồng..."></textarea>
                    </div>
                    <div class="hisad-his-row align-top">
                      <label class="hisad-lbl" for="f-bophan">Khám bộ phận</label>
                      <textarea id="f-bophan" rows="3" placeholder="Tim đều, phổi thông khí rõ..."></textarea>
                    </div>
                    <div class="hisad-his-row align-top">
                      <label class="hisad-lbl" for="f-cdbandau">Chẩn đoán ban đầu <span class="req">(*)</span></label>
                      <textarea id="f-cdbandau" rows="2" placeholder="Nhập chẩn đoán ban đầu..."></textarea>
                    </div>
                  </div>

                  <div class="hisad-his-right">
                    <div class="hisad-vital-row">
                      <label class="hisad-lbl" for="f-mach">Mạch (l/p) <span class="req">*</span></label>
                      <input id="f-mach" inputmode="numeric" placeholder="Theo nhiệm vụ">
                    </div>
                    <div class="hisad-vital-row">
                      <label class="hisad-lbl" for="f-nhietdo">Nhiệt độ (°C) <span class="req">*</span></label>
                      <input id="f-nhietdo" class="hisad-manual" inputmode="decimal" placeholder="Kiểm tra cho BN">
                    </div>
                    <div class="hisad-vital-row">
                      <label class="hisad-lbl">Huyết áp</label>
                      <div class="hisad-ha-wrap">
                        <input id="f-hah" class="hisad-manual" inputmode="numeric" placeholder="Trên">
                        <b>/</b>
                        <input id="f-hal" class="hisad-manual" inputmode="numeric" placeholder="Dưới">
                      </div>
                    </div>
                    <div class="hisad-vital-row">
                      <label class="hisad-lbl" for="f-spo2">SpO2 (%) <span class="req">*</span></label>
                      <input id="f-spo2" inputmode="numeric" placeholder="Theo nhiệm vụ">
                    </div>
                    <div class="hisad-vital-row">
                      <label class="hisad-lbl" for="f-nhiptho">Nhịp thở (l/p) <span class="req">*</span></label>
                      <input id="f-nhiptho" inputmode="numeric" placeholder="Theo nhiệm vụ">
                    </div>
                    <div class="hisad-vital-row">
                      <label class="hisad-lbl" for="f-cannang">Cân nặng (kg) <span class="req">*</span></label>
                      <input id="f-cannang" class="hisad-manual" inputmode="decimal" placeholder="Kiểm tra cho BN">
                    </div>
                    <div class="hisad-vital-row">
                      <label class="hisad-lbl" for="f-chieucao">Chiều cao (cm)</label>
                      <input id="f-chieucao" inputmode="decimal" placeholder="Theo nhiệm vụ">
                    </div>
                  </div>
                </div>

                <div class="hisad-his-row">
                  <label class="hisad-lbl" for="f-icdchinh">Bệnh chính <span class="req">(*)</span></label>
                  <div class="hisad-icd-main">
                    <input id="f-icdchinh" placeholder="VD: I10" style="text-transform:uppercase;font-weight:bold;">
                    <input id="f-tenbenh" placeholder="Tên bệnh (tự hiện theo mã ICD)">
                  </div>
                  <div id="hisad-icd-name" class="hisad-icd-name"></div>
                </div>

                <div class="hisad-his-row">
                  <label class="hisad-lbl" for="f-icdphu">Bệnh kèm theo</label>
                  <div class="hisad-icd-sub">
                    <input id="f-icdphu" placeholder="VD: E11.9, K76.9 (cách nhau dấu phẩy, để trống nếu không có)" style="text-transform:uppercase;">
                    <button id="f-clear-icdphu" type="button" class="hisad-btn hisad-btn-sm hisad-btn-light" style="height:28px;">Xóa trắng Bệnh kèm theo</button>
                  </div>
                  <div id="hisad-icd-chips" class="hisad-icd-chips"></div>
                </div>

                <hr style="border:none;border-top:2px solid #cfd8dc;margin:10px 0 6px;">
                <div style="font-weight:bold;color:#0d47a1;font-size:13px;margin-bottom:4px;">Hỏi bệnh &amp; Tiền sử</div>

                <div class="hisad-his-row align-top">
                  <label class="hisad-lbl" for="f-lydo">Lý do vào viện <span class="req">(*)</span></label>
                  <textarea id="f-lydo" rows="2" placeholder="Nhập lý do vào viện..."></textarea>
                </div>
                <div class="hisad-his-row align-top">
                  <label class="hisad-lbl" for="f-quatrinh">Quá trình bệnh lý <span class="req">(*)</span></label>
                  <textarea id="f-quatrinh" rows="3" placeholder="Nhập quá trình bệnh lý..."></textarea>
                </div>
                <div class="hisad-his-row align-top">
                  <label class="hisad-lbl" for="f-tsbt">Tiền sử bản thân</label>
                  <textarea id="f-tsbt" rows="2" placeholder="VD: Khỏe mạnh / Tăng huyết áp..."></textarea>
                </div>
                <div class="hisad-his-row align-top">
                  <label class="hisad-lbl" for="f-tsgd">Tiền sử gia đình</label>
                  <textarea id="f-tsgd" rows="2" placeholder="VD: Khỏe mạnh..."></textarea>
                </div>

                <hr style="border:none;border-top:2px solid #cfd8dc;margin:10px 0 6px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                  <div style="font-weight:bold;color:#0d47a1;font-size:13px;">🧪 Chỉ định CLS (tick chọn) <span id="hisad-cls-note" class="hisad-rp-note"></span></div>
                  <span style="display:flex;gap:4px;">
                    <button id="hisad-cls-common" type="button" class="hisad-btn hisad-btn-sm hisad-btn-light" title="Tick thêm 10 xét nghiệm máu thường quy">+ Bộ thường quy</button>
                    <button id="hisad-cls-396k" type="button" class="hisad-btn hisad-btn-sm hisad-btn-light" title="Tick thêm bộ 396K: tế bào máu, Urê, Creatinin, Glucose, nước tiểu, AST, ALT, X-quang ngực">+ 396K</button>
                    <button id="hisad-cls-none" type="button" class="hisad-btn hisad-btn-sm hisad-btn-light">Bỏ tick hết</button>
                  </span>
                </div>
                <div id="hisad-cls-ticks" class="hisad-ticks"></div>
              </div>
            </div>

            <!-- KHUNG VÀNG (QLBA tóm tắt) & KHUNG NÂU (CLS hôm nay) -->
            <div id="hisad-bottom">
              <div id="hisad-host-yellow" class="hisad-box hisad-box-y"></div>
              <div id="hisad-host-brown" class="hisad-box hisad-box-n"></div>
            </div>

            <!-- CHÂN BẢNG: LƯU DÒNG VIỆC & CHẠY -->
            <div id="hisad-mfoot">
              <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                <input id="f-tenmau" class="hisad-inp" placeholder="Tên nhiệm vụ..." style="width:160px;">
                <select id="hisad-f-kieu" class="hisad-inp" title="Kiểu chạy: các bước bộ máy sẽ làm trên HIS" style="width:250px;"></select>
                <button id="hisad-save-mau" class="hisad-btn hisad-btn-sm" title="Lưu nội dung khung giữa, tick CLS và kiểu chạy vào nhiệm vụ đang chọn">💾 Lưu vào nhiệm vụ</button>
                <button id="hisad-save-as-mau" class="hisad-btn hisad-btn-sm hisad-btn-light">➕ Lưu thành nhiệm vụ mới</button>
              </div>
              <details id="hisad-kieu-steps" style="flex-basis:100%;order:3;background:#fff;border:1px solid #cfd8dc;border-radius:4px;padding:2px 8px;font-size:12px;">
                <summary style="cursor:pointer;font-weight:bold;color:#0d47a1;">📋 Các bước của kiểu này <span id="hisad-kieu-tag" style="font-weight:normal;color:#6d4c41;margin-left:6px;"></span></summary>
                <ol id="hisad-kieu-list" style="margin:4px 0 4px 18px;padding:0;max-height:180px;overflow-y:auto;line-height:1.45;"></ol>
              </details>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span id="hisad-run-state" style="font-size:12px;font-weight:bold;max-width:330px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></span>
                <button id="hisad-run" class="hisad-btn hisad-btn-green" title="Bắt đầu nhiệm vụ đang chọn cho BN đang chọn (Ctrl bấm nhanh = tạm dừng, F9 = chạy tiếp)">▶ Bắt Đầu</button>
                <button id="hisad-stop" class="hisad-btn hisad-btn-red" title="Huỷ lượt đang chạy (khoá chéo vẫn giữ)">⏹ Dừng</button>
              </div>
            </div>
          </div>

          <!-- KHUNG ĐEN: KIỂM TRA LỖI -->
          <div class="hisad-col hisad-c-black">
            <div id="hisad-blk-bar"><span id="hisad-blk-ttl">🕵️ Kiểm tra lỗi</span><button id="hisad-blk-tgl" type="button" class="hisad-btn hisad-btn-sm hisad-btn-light">▸</button></div>
            <div id="hisad-blk-strip" title="Bấm để mở lại khung Kiểm tra lỗi"></div>
            <div id="hisad-host-black"></div>
            <div id="hisad-xt">
              <div class="hisad-xt-g">🏥 Nhập viện</div>
              <button type="button" class="hisad-3d hisad-3d-blue" data-nv="k_hscc" title="Điền khung giữa → Xử trí nhập viện HSCC → dừng trước Ký số &amp; lưu">🏥 HSCC</button>
              <button type="button" class="hisad-3d hisad-3d-blue" data-nv="k_noi" title="Điền khung giữa → Xử trí nhập viện Nội → dừng trước Ký số &amp; lưu">🏥 Nội</button>
              <button type="button" class="hisad-3d hisad-3d-blue" data-nv="k_nhi" title="Điền khung giữa → Xử trí nhập viện Nhi → dừng trước Ký số &amp; lưu">🏥 Nhi</button>
              <button type="button" class="hisad-3d hisad-3d-blue" data-nv="k_ngoai" title="Điền khung giữa → Xử trí nhập viện Truyền nhiễm → dừng trước Ký số &amp; lưu">🏥 Truyền nhiễm</button>
              <div class="hisad-xt-g">🚑 Chuyển tuyến</div>
              <button type="button" class="hisad-3d hisad-3d-bv" data-ct="0" style="--bv:#1565c0;" title="24011 – Bệnh viện Đa khoa Bắc Ninh số 1 · điền khung giữa → Xử trí chuyển tuyến → dừng trước Ký số &amp; lưu">🚑 BV Đa Khoa</button>
              <button type="button" class="hisad-3d hisad-3d-bv" data-ct="1" style="--bv:#6a1b9a;" title="24279 – Bệnh viện Ung Bướu Bắc Ninh · điền khung giữa → Xử trí chuyển tuyến → dừng trước Ký số &amp; lưu">🚑 BV Ung Bướu</button>
              <button type="button" class="hisad-3d hisad-3d-bv" data-ct="2" style="--bv:#2e7d32;" title="24023 – Bệnh viện Nội tiết Bắc Ninh · điền khung giữa → Xử trí chuyển tuyến → dừng trước Ký số &amp; lưu">🚑 BV Nội Tiết</button>
              <button type="button" class="hisad-3d hisad-3d-bv" data-ct="3" style="--bv:#c2185b;" title="24022 – Bệnh viện Sản - Nhi Bắc Ninh số 1 · điền khung giữa → Xử trí chuyển tuyến → dừng trước Ký số &amp; lưu">🚑 BV Sản Nhi</button>
              <button type="button" class="hisad-3d hisad-3d-bv" data-ct="4" style="--bv:#e65100;" title="24254 – Bệnh viện Phổi Bắc Ninh số 1 · điền khung giữa → Xử trí chuyển tuyến → dừng trước Ký số &amp; lưu">🚑 BV Phổi</button>
              <button type="button" class="hisad-3d hisad-3d-bv" data-ct="khac" style="--bv:#616161;" title="Viện Khác · điền khung giữa → Xử trí chuyển tuyến → dừng ở ô mã bệnh viện để bạn tự chọn, rồi tự Ký số &amp; lưu">🚑 Viện Khác</button>
            </div>
          </div>
        </div>
        <!-- KHUNG BÁO CÁO TRỰC NGOÀI GIỜ (phủ kín thân bảng, tách riêng khỏi Mẫu bệnh) -->
        <div id="hisad-rp-panel">
          <div class="hisad-rp-top">
            <div>
              <div class="hisad-rp-title">📋 Báo Cáo Trực Ngoài Giờ</div>
              <div class="hisad-rp-shift" id="rp-s-row">
                📅 Ca trực: <b id="hisad-rp-shift" style="display:none;"></b><span id="rp-s-view" title="Bấm để sửa giờ, ngày của ca trực"></span>
                <span id="rp-s-edit"><input id="rp-s-start-t" class="hisad-sx" type="text" inputmode="numeric" maxlength="5" placeholder="17:00" autocomplete="off" title="Giờ bắt đầu (24 giờ, vd 17:00)"><input id="rp-s-start-d" class="hisad-sx hisad-sd" type="text" maxlength="10" placeholder="20/12/2026" autocomplete="off" title="Ngày bắt đầu (dd/mm/yyyy)"> → <input id="rp-s-end-t" class="hisad-sx" type="text" inputmode="numeric" maxlength="5" placeholder="07:00" autocomplete="off" title="Giờ kết thúc (24 giờ, vd 07:00)"><input id="rp-s-end-d" class="hisad-sx hisad-sd" type="text" maxlength="10" placeholder="21/12/2026" autocomplete="off" title="Ngày kết thúc (dd/mm/yyyy)">
                  <button id="rp-s-auto" class="hisad-btn hisad-btn-sm hisad-btn-light" title="Về phiên trực gần nhất">↺</button><button id="rp-s-ok" class="hisad-btn hisad-btn-sm hisad-btn-green" title="Lưu (Enter). Esc để bỏ sửa">✓</button>
                </span>
                <span id="rp-s-msg" class="hisad-rp-note"></span>
              </div>
            </div>
            <div class="hisad-rp-actions">
              <span id="hisad-rp-sync" class="hisad-rp-sync"></span>
              <button id="rp-sync-now" class="hisad-btn hisad-btn-sm hisad-btn-light" style="display:none;">↻ Đồng bộ ngay</button>
              <button id="rp-export" class="hisad-btn hisad-btn-green">📊 Xuất PowerPoint</button>
              <button id="rp-close" class="hisad-btn hisad-btn-sm hisad-btn-red" title="Đóng (Esc)">✖ Đóng</button>
            </div>
          </div>
          <div id="rp-prev-warn" class="hisad-rp-card" style="display:none;border-color:#ef6c00;background:#fff3e0;">
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
              <span id="rp-prev-text" style="flex:1;min-width:200px;color:#bf360c;font-size:12px;"></span>
              <button id="rp-prev-export" class="hisad-btn hisad-btn-sm hisad-btn-green">📊 Xuất ca trước</button>
              <button id="rp-prev-skip" class="hisad-btn hisad-btn-sm hisad-btn-light" title="Không nhắc nữa cho ca này (VD đã xuất ở máy khác)">Bỏ qua</button>
            </div>
          </div>
          <div id="hisad-rp-stats" class="hisad-rp-stats"></div>

          <div class="hisad-rp-card">
            <div class="hisad-rp-h">I. Thành phần trực <span class="hisad-rp-note">(làm mới mỗi ca trực)</span></div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:6px;">
              <button id="rp-lich-btn" class="hisad-btn hisad-btn-sm" title="Chọn file PDF lịch trực cấp cứu của tháng. Tên trực được điền sẵn theo ngày của giờ Bắt đầu phiên trực, vẫn sửa tay được.">📅 Nhập lịch trực (PDF)</button>
              <button id="rp-lich-view" class="hisad-btn hisad-btn-sm hisad-btn-light" style="display:none;">👁 Xem lịch đã nhập</button>
              <input id="rp-lich-file" type="file" accept="application/pdf,.pdf" style="display:none;">
              <span id="rp-lich-info" class="hisad-rp-note"></span>
            </div>
            <div class="hisad-rp-grid2">
              ${RP_ROLES.map(([lb, key]) => `
                <label class="hisad-rp-row"><b>${lb}</b><input id="rp-tp-${key}" list="rp-dl-${key}" autocomplete="off"><datalist id="rp-dl-${key}"></datalist></label>`).join('')}
            </div>
          </div>

          <div class="hisad-rp-card">
            <div class="hisad-rp-h">II. Bệnh nhân hiện có các khoa <span class="hisad-rp-note">(làm mới mỗi ca trực)</span></div>
            <div class="hisad-rp-grid6">
              ${RP_HIENCO.map(([lb, key]) => `
                <label class="hisad-rp-num">${lb}<input id="rp-hc-${key}" type="number" min="0"></label>`).join('')}
            </div>
            <div class="hisad-rp-hcapi" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:6px;font-size:12px;">
              <button id="rp-hc-api" class="hisad-btn hisad-btn-sm hisad-btn-green" title="Gọi lưới Buồng điều trị của HIS cho từng khoa đã tick (chỉ đọc), điền tổng số vào ô. Vẫn sửa tay được.">🔄 Lấy số BN hiện có từ HIS</button>
              <label style="cursor:pointer;"><input type="checkbox" id="rp-hc-all" checked> <b>Cả 5 khoa</b></label>
              ${RP_HIENCO.map(([lb, key]) => `<label style="cursor:pointer;"><input type="checkbox" class="rp-hc-pick" data-k="${key}" checked> ${lb}</label>`).join('')}
            </div>
            <div id="rp-hc-api-info" class="hisad-rp-note" style="margin-top:2px;"></div>
            <div id="rp-hc-total" style="margin-top:6px;font-size:13px;color:#0d47a1;"></div>
          </div>

          <div class="hisad-rp-card">
            <div class="hisad-rp-h">🖥 Lấy BN nhập viện từ lưới HIS</div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
              <button id="rp-grid-scan" class="hisad-btn hisad-btn-sm">🔎 Quét lưới</button>
              <button id="rp-grid-read" class="hisad-btn hisad-btn-sm hisad-btn-green" style="display:none;">📥 Đọc phiếu các BN đã tick</button>
              <span id="rp-grid-info" class="hisad-rp-note">Lọc lưới HIS hiện đủ BN của ca trực (ngày, số dòng/trang) rồi bấm Quét lưới.</span>
            </div>
            <div id="rp-grid-list" class="hisad-rp-list"></div>
          </div>

          <div class="hisad-rp-card">
            <div class="hisad-rp-h" style="color:#9a031e;">🕯 Tử vong &amp; 🚑 Chuyển viện</div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px;">
              <label class="hisad-rp-num" style="width:150px;color:#9a031e;">Số BN tử vong<input id="rp-tv-count" type="number" min="0" placeholder="0"></label>
              <label class="hisad-rp-num" style="width:150px;color:#9a031e;">Số BN chuyển tuyến<input id="rp-ct-count" type="number" min="0" placeholder="0"></label>
            </div>
          </div>

          <div class="hisad-rp-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
              <div class="hisad-rp-h" style="margin:0;">Bệnh nhân nhập viện trong ca trực</div>
              <button id="hisad-clear-cases" class="hisad-btn hisad-btn-sm hisad-btn-red" title="Xóa danh sách ca trên máy này">Xóa</button>
            </div>
            <div id="hisad-cases-list"></div>
          </div>
        </div>
        <div id="hisad-log-line">[Sẵn sàng] Chọn bệnh nhân (cột đỏ) → chọn nhiệm vụ (cột xanh) → xem, sửa nội dung khung giữa → ▶ Bắt Đầu.</div>
      </div>
    `;
    document.body.appendChild(overlay);

    // Ngăn phím gõ trong modal kích hoạt phím tắt HIS
    // 0.1.5: Esc = THU GỌN CẢ PANEL (bảng chính, Báo cáo trực, ⚙ cài đặt bộ máy, menu chuột phải, bảng QLBA đầy đủ) – về nút nổi
    function thuGonPanel() {
      const pnl = overlay.querySelector('#hisad-rp-panel');
      if (pnl && pnl.style.display === 'block') { pnl.style.display = 'none'; overlay.querySelector('#hisad-mbody').style.display = ''; }
      overlay.style.display = 'none';
      const em = document.getElementById('hisad-e-menu'); if (em) em.style.display = 'none';
      try { HAD.emit('thuGon'); } catch (_) {}
    }
    overlay.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); thuGonPanel(); }
    });
    // Esc khi con trỏ không nằm trong ô nào của bảng (bấm vào chỗ trống) – nghe ở trang chính và các khung HIS
    const escDocs = new WeakSet();
    const onEscDoc = (e) => {
      if (e.key !== 'Escape' || overlay.style.display !== 'flex') return;
      const t = e.target, d = t && t.ownerDocument;
      if (d === document && t !== document.body && t !== document.documentElement && !overlay.contains(t)) return;   // hộp thoại riêng đang mở → để nó tự đóng
      e.preventDefault(); thuGonPanel();
    };
    const ganEsc = () => allDocs().forEach((d) => { if (escDocs.has(d)) return; escDocs.add(d); try { d.addEventListener('keydown', onEscDoc); } catch (_) {} });
    ganEsc(); setInterval(ganEsc, 1500);

    const el = (id) => overlay.querySelector('#' + id);

    // --- 0.1.1: SINH HIỆU THEO MẪU P105 – ô trống = mặc định của kiểu chạy; nhập tay = dùng cho lần chạy này ---
    const VITAL = [['mach', 'f-mach'], ['nhietDo', 'f-nhietdo'], ['haHigh', 'f-hah'], ['haLow', 'f-hal'],
                   ['spo2', 'f-spo2'], ['nhipTho', 'f-nhiptho'], ['canNang', 'f-cannang'], ['chieuCao', 'f-chieucao']];
    const curKieu = () => Number(el('hisad-f-kieu') && el('hisad-f-kieu').value) || 10;
    function vitalDefaults(kieu) {
      try { return (HAD.engine && HAD.engine.tplData) ? (HAD.engine.tplData(kieu) || {}) : {}; } catch (_) { return {}; }
    }
    function markVital(inp) { inp.classList.toggle('hisad-typed', !!String(inp.value || '').trim()); }
    function setVitalPlaceholders() {
      const d = vitalDefaults(curKieu());
      VITAL.forEach(([k, id]) => {
        const inp = el(id); if (!inp) return;
        const v = String(d[k] == null ? '' : d[k]).trim();
        inp.placeholder = v ? v + ' (mặc định)' : '(để trống)';
        inp.title = 'Để trống = dùng mặc định của kiểu chạy' + (v ? ' (' + v + ')' : ' (không điền)') + ' · nhập tay = dùng số này cho lần chạy này, chạy xong / đổi BN tự xoá';
        markVital(inp);
      });
    }
    function clearVitals() {
      let had = false;
      VITAL.forEach(([, id]) => { const inp = el(id); if (inp && inp.value) { had = true; inp.value = ''; } if (inp) markVital(inp); });
      return had;
    }
    VITAL.forEach(([, id]) => { const inp = el(id); if (inp) inp.addEventListener('input', () => markVital(inp)); });
    let vitalBN = '';
    HAD.on('bn', (x) => {   // đổi BN → xoá sinh hiệu nhập tay (tránh dùng nhầm cho BN sau)
      const k = (x && (x.key || x.maBN)) || '';
      if (k && k !== vitalBN) { if (vitalBN && clearVitals()) log('  đã xoá sinh hiệu nhập tay (đổi bệnh nhân)'); vitalBN = k; }
    });

    // --- Helper đọc/ghi Form Cấp 3 ---
    function getFormData() {
      const out = {
        khamToanThan: el('f-toanthan').value,
        khamBoPhan: el('f-bophan').value,
        chanDoanBanDau: el('f-cdbandau').value,
        icdChinh: el('f-icdchinh').value.trim().toUpperCase(),
        tenBenh: el('f-tenbenh').value,
        icdPhu: el('f-icdphu').value.trim().toUpperCase(),
        mach: el('f-mach').value.trim(),
        nhietDo: el('f-nhietdo').value.trim(),
        haHigh: el('f-hah').value.trim(),
        haLow: el('f-hal').value.trim(),
        spo2: el('f-spo2').value.trim(),
        nhipTho: el('f-nhiptho').value.trim(),
        canNang: el('f-cannang').value.trim(),
        chieuCao: el('f-chieucao').value.trim(),
        lyDoVaoVien: el('f-lydo').value,
        quaTrinhBenhLy: el('f-quatrinh').value,
        tienSuBanThan: el('f-tsbt').value,
        tienSuGiaDinh: el('f-tsgd').value
      };
      const d = vitalDefaults(curKieu());
      VITAL.forEach(([k]) => { if (!String(out[k] || '').trim()) out[k] = String(d[k] == null ? '' : d[k]).trim(); });
      return out;
    }

    // 0.1.1: dòng việc KHÔNG lưu sinh hiệu (luôn lấy mặc định theo mẫu P105 của kiểu chạy)
    function extractTemplateData() {
      const f = getFormData();
      const out = Object.assign({}, f, { icdChinh: f.icdChinh, icdPhu: f.icdPhu });
      VITAL.forEach(([k]) => { delete out[k]; });
      return out;
    }

    function loadTemplateToForm(line) {
      const d = (line && line.data) || {};
      el('f-tenmau').value = (line && line.name) || '';
      el('f-toanthan').value = d.khamToanThan || '';
      el('f-bophan').value = d.khamBoPhan || '';
      el('f-cdbandau').value = d.chanDoanBanDau || '';
      el('f-icdchinh').value = d.icdChinh || '';
      el('f-tenbenh').value = d.tenBenh || '';
      el('f-icdphu').value = d.icdPhu || '';
      clearVitals();   // 0.1.1: sinh hiệu không lưu theo dòng – ô trống = mặc định của kiểu chạy
      el('f-lydo').value = d.lyDoVaoVien || '';
      el('f-quatrinh').value = d.quaTrinhBenhLy || '';
      el('f-tsbt').value = d.tienSuBanThan || '';
      el('f-tsgd').value = d.tienSuGiaDinh || '';
      renderClsTicks((line && line.cls) || []);
      fillKieuSelect(line ? line.kieu : 10);
      setVitalPlaceholders();
      icdRender();
    }

    function updateHaBadge() { /* 0.1.1: bỏ nhãn HA theo tuổi */ }

    function refreshPatientInfo() {
      curPatient = readSelectedPatientFromGrid();
      el('hisad-p-mabn').textContent = curPatient.maBN || '(chưa chọn dòng trên lưới)';
      el('hisad-p-hoten').textContent = curPatient.hoTen ? ('— ' + curPatient.hoTen) : '';
      el('hisad-p-tuoi').value = curPatient.tuoi !== null ? curPatient.tuoi : '';
      el('hisad-p-dvt').value = ['Tuổi', 'Tháng', 'Ngày'].includes(curPatient.donViTuoi) ? curPatient.donViTuoi : 'Tuổi';
      updateHaBadge();
    }

    el('hisad-p-tuoi').oninput = updateHaBadge;
    el('hisad-p-dvt').onchange = updateHaBadge;
    el('f-clear-icdphu').onclick = () => { el('f-icdphu').value = ''; icdRender(); };
    // 0.1.1: hiện tên bệnh theo mã ICD (bảng mã như P105)
    const icdTen = (c) => { const t = HAD.engine && HAD.engine.ICD_NAME; return (t && t[String(c || '').trim().toUpperCase()]) || ''; };
    const icdPhuList = () => el('f-icdphu').value.split(/[,;\s]+/).map((x) => x.trim().toUpperCase()).filter(Boolean);
    function icdRender() {
      const c = el('f-icdchinh').value.trim().toUpperCase();
      const nm = el('hisad-icd-name'), tb = el('f-tenbenh');
      const t = icdTen(c);
      if (nm) {
        nm.className = 'hisad-icd-name' + (c && !t ? ' unk' : '');
        nm.textContent = !c ? '' : t ? '✔ ' + c + ' – ' + t : c + ': (chưa rõ tên – HIS tự lấy khi chạy)';
      }
      if (tb && t && (!tb.value.trim() || tb.dataset.auto === '1')) { tb.value = t; tb.dataset.auto = '1'; }
      const box = el('hisad-icd-chips');
      if (box) {
        box.innerHTML = '';
        icdPhuList().forEach((m, i) => {
          const chip = document.createElement('span');
          chip.className = 'hisad-icd-chip';
          chip.textContent = m + ' – ' + (icdTen(m) || '(chưa rõ tên)');
          const x = document.createElement('b'); x.textContent = '✖'; x.title = 'Xoá mã ' + m;
          x.onclick = () => { const a = icdPhuList(); a.splice(i, 1); el('f-icdphu').value = a.join(', '); icdRender(); };
          chip.appendChild(x); box.appendChild(chip);
        });
      }
    }
    el('f-icdchinh').addEventListener('input', icdRender);
    el('f-icdphu').addEventListener('input', icdRender);
    el('f-tenbenh').addEventListener('input', () => { el('f-tenbenh').dataset.auto = ''; });
    el('f-clear-icdphu').title = 'Xóa trắng bệnh kèm theo';

    // --- Chuyển tab trong Cấp 3 ---
    function switchTab(t) {
      activeTab = t;
      overlay.querySelectorAll('.hisad-tab').forEach((x) => x.classList.toggle('active', x.dataset.tab === t));
      el('hisad-pane-kb').style.display = t === 'kb' ? '' : 'none';   // 0.1.19 (40): không đè chế độ xem
    }
    overlay.querySelectorAll('.hisad-tab').forEach((t) => { t.onclick = () => switchTab(t.dataset.tab); });

    // =====================================================================
    // ===== KHOA KHÁM BỆNH LẠNG GIANG: KHUNG ĐỎ – DANH SÁCH BỆNH NHÂN (lưới Khám bệnh grdDSBenhNhan) =====
    // Lấy MỌI BN có trên lưới (kể cả trái ngày): gọi lại đúng lời gọi của lưới (chỉ đọc, 1000 dòng/trang),
    // không được thì đọc các dòng lưới đang hiện. Bấm 1 BN → HIS chọn đúng dòng đó.
    // =====================================================================
    const BN_GRID = 'grdDSBenhNhan';
    let bnList = [], bnSrc = '', bnApi = false, bnLoading = false, bnBan = '';   // 0.1.16: bnBan = lý do chưa tải mới (báo vàng)
    const curKey = () => (HAD.cur && HAD.cur.key) || '';
    const upK = (k) => String(k || '').toUpperCase();
    function gridEl() {
      for (const d of allDocs()) { const g = d.getElementById(BN_GRID); if (g && g.querySelector) return g; }
      return null;
    }
    function gridJq(g) {
      const w = g && g.ownerDocument.defaultView;
      let $ = w && (w.jQuery || w.$);
      if (!$ && g && g.ownerDocument === document) { try { $ = unsafeWindow.jQuery || unsafeWindow.$; } catch (_) {} }
      return typeof $ === 'function' ? $ : null;
    }
    function normRow(o, prefix) {
      const r = {};
      for (const [k, v] of Object.entries(o || {})) {
        let K = upK(k);
        if (prefix && K.startsWith(prefix)) K = K.slice(prefix.length);
        if (v == null || typeof v === 'object') continue;
        r[K] = String(v).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
      }
      return r;
    }
    const pickF = (r, pats) => {
      for (const p of pats) for (const k of Object.keys(r)) if (p.test(k) && r[k] && r[k] !== '-') return r[k];
      return '';
    };
    function toItem(r) {
      const maBN = pickF(r, [/^MABENHNHAN$/, /^MABN$/]);
      const kb = pickF(r, [/^KHAMBENHID$/]), tn = pickF(r, [/^TIEPNHANID$/]);
      let tt = pickF(r, [/^TEN_?TRANGTHAI/, /^TRANGTHAI(KHAMBENH)?_?TEN/, /^TRANGTHAI(KHAMBENH)?$/]);
      if (!tt || /^-?\d+$/.test(tt)) {
        const x = pickF(r, [/^TEN_?XUTRI/, /^XUTRI$/]);
        tt = x && !/^-?\d+$/.test(x) ? x : '';
      }
      return {
        key: kb || tn || maBN, maBN, khamBenhId: kb, tiepNhanId: tn,
        benhNhanId: pickF(r, [/^BENHNHANID$/]), hoSoBenhAnId: pickF(r, [/^HOSOBENHANID$/]),
        hoTen: pickF(r, [/^TENBENHNHAN$/, /^HOTEN$/, /TENNGUOIBENH/]),
        gio: pickF(r, [/^THOIGIANBD$/, /^NGAYTIEPNHAN$/, /THOIGIANKHAM|NGAYKHAM|TIEPNHAN/]),
        ngaySinh: pickF(r, [/^NGAYSINH$/, /^NAMSINH$/]), trangThai: tt,
        st: phanLoaiTT(r, tt)   // 0.1.2: 'cho' | 'dang' | 'xong' | ''
      };
    }
    // 0.1.2: phân loại Chờ khám / Đang khám / Đã kết thúc – theo chữ trạng thái; không có chữ thì theo mã TRANGTHAIKHAMBENH
    function phanLoaiTT(r, tt) {
      const v = stripVN(tt).toUpperCase();
      if (/CHO KHAM/.test(v)) return 'cho';
      if (/DANG KHAM/.test(v)) return 'dang';
      if (/KET THUC|DA KHAM|HOAN THANH|XU TRI|CAP TOA|CHUYEN|NHAP VIEN|TRON VIEN|TU VONG|HEN|KHAC/.test(v)) return 'xong';
      const ma = pickF(r, [/^TRANGTHAIKHAMBENH$/, /^TRANGTHAI_?KB$/, /^TRANGTHAIID$/]);
      if (ma === '1') return 'cho';
      if (ma === '4') return 'dang';
      if (ma === '9') return 'xong';
      const xt = pickF(r, [/^XUTRIKHAMBENHID$/, /^XUTRIID$/]);
      if (xt && xt !== '0' && xt !== '-1') return 'xong';
      return '';
    }
    const TT_MAU = {   // 0.1.2: màu theo trạng thái
      cho:  { ten: 'Chờ khám',     icon: '⏳', bg: '#fff8e1', bd: '#ff8f00', fg: '#e65100' },
      dang: { ten: 'Đang khám',    icon: '🩺', bg: '#e8f5e9', bd: '#2e7d32', fg: '#1b5e20' },
      xong: { ten: 'Đã kết thúc',  icon: '✔',  bg: '#eceff1', bd: '#90a4ae', fg: '#546e7a' },
    };
    let bnLoc = '';   // 0.1.2: lọc theo trạng thái (bấm chú thích màu)
    const K_XONG_MO = 'hisad.bn.xongMo.v1';   // 0.1.9: nhóm Đã kết thúc đang mở?
    // 0.1.9: KẾT QUẢ CLS HÔM NAY của BN Đang khám (API chỉ đọc của khung nâu – HAD.clsTomTat), mỗi 2 phút + khi tải danh sách
    const clsSt = new Map();   // clsKey → { tong, co, ds:[{ten, co}], at }
    const clsKey = (x) => (x && (x.khamBenhId || x.key)) || '';
    const clsTip = (c) => (c.co >= c.tong ? '✅ Đã đủ kết quả CLS (' + c.co + '/' + c.tong + ')' : '⏳ Đã có ' + c.co + '/' + c.tong + ' kết quả CLS') + '\n' +
      c.ds.map((d) => (d.co ? '✔ ' : '⏳ ') + d.ten).join('\n');
    const K_CLS_BAO = 'hisad.cls.baoDu.v2', K_CLS_AM = 'hisad.cls.amBao.v1';   // 0.1.19 (41): v2 – bỏ dấu đã báo cũ (có thể báo nhầm)
    const ngayNay = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
    function daBao() { const o = readJSON(K_CLS_BAO, {}) || {}; return o.ngay === ngayNay() ? o : { ngay: ngayNay(), ds: {} }; }
    function amBao() {
      if (!GM_getValue(K_CLS_AM, true)) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        const ac = new AC(), o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, ac.currentTime);
        g.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.6);
        o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.65); setTimeout(() => { try { ac.close(); } catch (_) {} }, 1000);
      } catch (_) {}
    }
    let toastBox = null;
    function baoDuCLS(x, c) {
      if (!toastBox) {
        toastBox = document.createElement('div');
        toastBox.id = 'hisad-cls-toasts';
        toastBox.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:2147483647;display:flex;flex-direction:column;gap:6px;align-items:flex-end;';
        document.body.appendChild(toastBox);
      }
      while (toastBox.children.length >= 5) toastBox.firstChild.remove();
      const t = document.createElement('div');
      t.style.cssText = 'background:#2e7d32;color:#fff;border-radius:8px;padding:9px 14px;font:bold 13px Arial,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.35);cursor:pointer;max-width:360px;';
      t.title = 'Bấm để mở bảng và chọn BN này\n' + clsTip(c);
      t.innerHTML = '✅ ' + rpEsc(x.hoTen || x.maBN) + ' – đã đủ kết quả CLS (' + c.co + '/' + c.tong + ')<div style="font-weight:normal;font-size:11px;opacity:.9;margin-top:2px;">Bấm để mở bảng và chọn BN</div>';
      t.onclick = () => {
        t.remove();
        if (overlay.style.display !== 'flex') { const o = fab.querySelector('#hisad-open-ws'); if (o) o.click(); }
        const it = bnList.find((y) => clsKey(y) === clsKey(x)) || x;
        setTimeout(() => pickBN(it), 600);
      };
      toastBox.appendChild(t);
      setTimeout(() => { try { t.remove(); } catch (_) {} }, 10000);
      amBao();
      log('✅ ' + (x.hoTen || x.maBN) + ': đã đủ kết quả CLS (' + c.co + '/' + c.tong + ')');
    }
    let clsDangTra = false;
    async function traCLSDanhSach() {
      if (clsDangTra || typeof HAD.clsTomTat !== 'function') return;
      const ds = bnList.filter((x) => x.st === 'dang' && x.khamBenhId && x.benhNhanId);
      if (!ds.length) return;
      clsDangTra = true;
      try {
        for (const x of ds) {
          let c;
          try { c = await HAD.clsTomTat({ kb: x.khamBenhId, bn: x.benhNhanId, ten: x.hoTen }); } catch (e) { continue; }
          if (!c) continue;
          c.at = Date.now();
          clsSt.set(clsKey(x), c);
          if (c.tong && c.co >= c.tong) {
            const b = daBao();
            if (!(Number(b.ds[clsKey(x)]) >= c.tong)) { b.ds[clsKey(x)] = c.tong; writeJSON(K_CLS_BAO, b); baoDuCLS(x, c); }   // 0.1.19: thêm CLS mới mà đủ → báo lại
          }
          await sleep(250);
        }
      } finally { clsDangTra = false; renderBN(); }
    }
    setInterval(() => { traCLSDanhSach().catch(() => {}); }, 2 * 60 * 1000);
    // 0.1.8: khoá sắp xếp theo giờ tiếp đón "dd/mm/yyyy hh:mm[:ss]" (không đọc được → xếp sau, giữ thứ tự lưới)
    function khoaGio(g) {
      const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(String(g || ''));
      if (!m) { const t = /(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String(g || '')); return t ? (+t[1]) * 3600 + (+t[2]) * 60 + (+t[3] || 0) : 9e15; }
      return Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4] || 0, +m[5] || 0, +m[6] || 0) / 1000;
    }
    // Gọi lại lời gọi dữ liệu của chính lưới (cùng tham số lọc của HIS), mỗi trang 1000 dòng – chỉ đọc
    // 0.1.19 (42): tham số gọi danh sách của thẻ "Tất cả" (nhớ trong ngày) – để HIS ở thẻ khác vẫn đọc đủ danh sách
    const K_TATCA_PD = 'hisad.bn.tatcaPD.v1';
    const ngayPD = () => new Date().toDateString();
    function ghiTatCaPD(g, $) {
      try {
        const p = $(g).jqGrid('getGridParam') || {};
        if (!p.url) return;
        const pd = {};
        for (const [k, v] of Object.entries(p.postData || {})) { const x = typeof v === 'function' ? v() : v; if (x == null || ['string', 'number', 'boolean'].includes(typeof x)) pd[k] = x; }
        writeJSON(K_TATCA_PD, { ngay: ngayPD(), url: p.url, mtype: p.mtype || 'GET', postData: pd, prmNames: p.prmNames || {},
          jsonReader: { root: p.jsonReader && typeof p.jsonReader.root === 'string' ? p.jsonReader.root : 'rows' }, sortname: p.sortname || '', sortorder: p.sortorder || 'asc' });
      } catch (_) {}
    }
    function docTatCaPD() { const o = readJSON(K_TATCA_PD, null); return o && o.ngay === ngayPD() && o.url ? o : null; }
    async function fetchGridApi(g, $, layMoi, nho) {   // 0.1.16: layMoi = lưới chưa tải lại → bỏ dữ liệu cũ, gọi lại máy chủ; 0.1.19: nho = tham số thẻ Tất cả đã nhớ
      const p = nho || $(g).jqGrid('getGridParam') || {};
      const recs = Number(p.records) || 0;
      const coSan = !nho && Array.isArray(p.data) && p.data.length && (String(p.datatype) === 'local' || p.data.length >= recs);
      if (coSan && !(layMoi && p.url)) return { rows: p.data, how: 'dữ liệu lưới' };
      if (!p.url || (!layMoi && String(p.datatype) === 'local')) return null;
      const pn = Object.assign({ page: 'page', rows: 'rows', sort: 'sidx', order: 'sord', search: '_search', nd: 'nd' }, p.prmNames || {});
      const data = {};
      for (const [k, v] of Object.entries(p.postData || {})) data[k] = typeof v === 'function' ? v() : v;
      data[pn.search] = false; data[pn.rows] = 1000; data[pn.sort] = p.sortname || ''; data[pn.order] = p.sortorder || 'asc';
      const all = [];
      let total = 1;
      for (let page = 1; page <= Math.min(total, 10); page++) {
        data[pn.page] = page; data[pn.nd] = Date.now();
        const res = await new Promise((ok, no) => $.ajax({
          url: p.url, type: p.mtype || 'GET', data, dataType: 'json', timeout: 20000,
          success: ok, error: (x, s, e) => no(new Error('HTTP ' + (x && x.status) + ' ' + (e || s || '')))
        }));
        const root = (p.jsonReader && typeof p.jsonReader.root === 'string') ? p.jsonReader.root : 'rows';
        const rows = res && (res[root] || res.rows);
        if (!Array.isArray(rows)) throw new Error('kết quả không đúng dạng');
        if (rows.length && Array.isArray(rows[0].cell)) return null;   // dạng ô theo cột → đọc lưới
        all.push(...rows);
        total = Number(res.total) || 1;
      }
      return { rows: all, how: 'API lưới' };
    }
    function domRows(g) {
      const $ = gridJq(g);
      const out = [];
      g.querySelectorAll('tr.jqgrow').forEach((tr) => {
        const o0 = {};
        tr.querySelectorAll('td[aria-describedby]').forEach((td) => { o0[td.getAttribute('aria-describedby')] = td.getAttribute('title') || td.textContent || ''; });
        const o = normRow(o0, upK(BN_GRID) + '_');
        try {
          if ($ && tr.id) {
            [$(g).jqGrid('getLocalRow', tr.id), $(g).jqGrid('getRowData', tr.id)].forEach((src) => {
              for (const [k, v] of Object.entries(normRow(src))) if (!o[k] && v) o[k] = v;
            });
          }
        } catch (_) {}
        out.push(o);
      });
      return out;
    }
    // 0.1.2: luôn bấm thẻ "Tất cả" (#tabDSTatCa) để lưới tải đủ BN (chờ khám + đang khám + đã kết thúc).
    // Bỏ qua khi popup Khám / Phiếu Khám Bệnh đang mở hoặc đang chạy dòng việc (tránh tải lại lưới giữa chừng).
    const coPopupKham = () => allDocs().some((d) => [...d.querySelectorAll('[id="dlgKhamifmView"], [id="dlgPhieuKBifmView"], iframe[src*="NGT02K002_KhamBenhHoiBenh"], iframe[src*="NGT02K005_phieukhambenh"]')].some(visible));
    // 0.1.8: thẻ HIS đang mở? (li / a có class active, ui-tabs-active hoặc aria-selected)
    const theMo = (t) => { if (!t) return false; const li = t.closest('li') || t; return [t, li].some((x) => x.classList.contains('active') || x.classList.contains('ui-tabs-active') || x.classList.contains('ui-state-active') || x.getAttribute('aria-selected') === 'true'); };
    const timThe = (sel) => { let tab = null; for (const d of allDocs()) { const t = d.querySelector(sel); if (t) { tab = t; if (visible(t)) break; } } return tab; };
    // 0.1.8: dù HIS đang ở thẻ nào (Thuốc, Xét nghiệm…) → bấm "Danh sách bệnh nhân" (#tabHanhChinhTab) về lưới danh sách
    async function veDanhSachBN() {
      const t = timThe('#tabHanhChinhTab');
      if (!t) { log('⚠ Không thấy thẻ "Danh sách bệnh nhân" (#tabHanhChinhTab)'); return false; }
      if (theMo(t) && visible(gridEl() || t)) return true;
      clickEl(t.matches('a') ? t : (t.querySelector('a') || t));
      log('🗂 Bấm thẻ "Danh sách bệnh nhân" (#tabHanhChinhTab)');
      await sleep(600);
      return true;
    }
    // 0.1.8: về lưới danh sách + thẻ "Tất cả"; tatCaLai = true → luôn bấm "Tất cả" (tải lại), false → chỉ bấm khi chưa mở
    // 0.1.16: lý do lần tải gần nhất không chuyển được thẻ HIS (cột đỏ báo vàng) + lưới đã tải lại thật chưa
    let tatCaBan = '', tatCaMoi = false;
    async function veLuoiTatCa(tatCaLai) {
      tatCaBan = ''; tatCaMoi = false;
      if (HAD.engine && HAD.engine.isRunning()) { tatCaBan = 'đang chạy nhiệm vụ'; return false; }
      if (coPopupKham()) { tatCaBan = 'popup Khám / Phiếu KB đang mở'; log('ℹ Popup khám đang mở → không chuyển thẻ HIS, đọc lưới đang có'); return false; }
      await veDanhSachBN();
      if (!tatCaLai && theMo(timThe('#tabDSTatCa'))) return true;
      return bamTatCa();
    }
    async function bamTatCa() {
      if (HAD.engine && HAD.engine.isRunning()) return false;
      if (coPopupKham()) { log('ℹ Popup khám đang mở → không bấm thẻ "Tất cả", đọc lưới đang có'); return false; }
      let tab = null;
      for (const d of allDocs()) { const t = d.querySelector('#tabDSTatCa'); if (t) { tab = t; if (visible(t)) break; } }
      if (!tab) { log('⚠ Không thấy thẻ "Tất cả" (#tabDSTatCa) trên trang – đọc lưới đang có'); return false; }
      const daMo = theMo(tab);   // 0.1.16: thẻ "Tất cả" đang mở sẵn → HIS có thể không tải lại khi bấm
      const a = tab.matches('a') ? tab : (tab.querySelector('a') || tab);
      let moi = await choLuoiTai(() => clickEl(a), daMo ? 1500 : 2500);
      log('🗂 Bấm thẻ "Tất cả" (#tabDSTatCa) – ' + (moi ? 'lưới đã tải lại' : daMo ? 'thẻ đang mở sẵn, lưới chưa tải lại' : 'tải lưới bệnh nhân'));
      if (!moi) moi = await epLuoiTaiLai(a);   // 0.1.16
      tatCaMoi = moi;
      await sleep(300);
      return true;
    }
    // 0.1.16: làm 1 thao tác rồi chờ lưới tải lại thật (dòng cũ bị thay / hiện "đang tải" rồi tắt). Trả về true nếu thấy tải lại.
    const loadEl = () => { for (const d of allDocs()) { const x = d.getElementById('load_' + BN_GRID); if (x) return x; } return null; };
    async function choLuoiTai(lam, choiMs) {
      const g0 = gridEl(), first = g0 && g0.querySelector('tr.jqgrow');
      lam();
      const t0 = Date.now();
      let thay = false;
      while (Date.now() - t0 < 15000) {
        await sleep(150);
        const l = loadEl(), ban = !!(l && visible(l));
        if (ban || (first && !first.isConnected)) thay = true;
        if (thay && !ban) break;
        if (!thay && Date.now() - t0 > choiMs) break;
      }
      return thay;
    }
    // 0.1.16: thẻ "Tất cả" không tự tải lại → (1) lưới gọi máy chủ: ra lệnh tải lại lưới (giữ bộ lọc của HIS);
    //         (2) lưới chỉ giữ dữ liệu cũ / lệnh không ăn: sang thẻ "Chờ khám" rồi bấm lại "Tất cả" (dùng đúng thao tác của HIS)
    async function epLuoiTaiLai(aTatCa) {
      const g = gridEl(), $ = gridJq(g);
      let p = null; try { p = $ ? $(g).jqGrid('getGridParam') : null; } catch (_) { p = null; }
      if ($ && p && p.url && String(p.datatype) !== 'local') {
        const moi = await choLuoiTai(() => { try { $(g).trigger('reloadGrid'); } catch (_) {} }, 2500);
        log('🗂 ' + (moi ? 'Đã ra lệnh tải lại lưới "Tất cả"' : 'Lệnh tải lại lưới chưa thấy tác dụng'));
        if (moi) return true;
      }
      const cho = timThe('#tabChoKham');
      if (!cho) { log('⚠ Không thấy thẻ "Chờ khám" (#tabChoKham) để tải lại – đọc dữ liệu lưới đang có'); return false; }
      await choLuoiTai(() => clickEl(cho.matches('a') ? cho : (cho.querySelector('a') || cho)), 2500);
      if (coPopupKham() || (HAD.engine && HAD.engine.isRunning())) return false;
      const moi = await choLuoiTai(() => clickEl(aTatCa), 2500);
      log('🗂 Sang thẻ "Chờ khám" rồi về "Tất cả" – ' + (moi ? 'lưới đã tải lại' : 'chưa thấy lưới tải lại'));
      return moi;
    }
    async function loadBN() {
      if (bnLoading) return;
      bnLoading = true; renderBN();
      try { await veLuoiTatCa(true); } catch (e) { log('⚠ Chuyển về lưới "Tất cả" lỗi: ' + e.message); }   // 0.1.8
      bnLoading = false;
      const g = gridEl();
      if (!g) { bnList = []; bnSrc = '⚠ Không thấy lưới Khám bệnh (grdDSBenhNhan) trên trang.'; renderBN(); return; }
      bnLoading = true; renderBN();
      let rows = null, how = '', daNhoTC = false;
      const $ = gridJq(g);
      try {
        if ($) {
          const laTatCa = theMo(timThe('#tabDSTatCa')), nho = laTatCa ? null : docTatCaPD();   // 0.1.19 (42)
          let r = null;
          if (nho) { try { r = await fetchGridApi(g, $, true, nho); if (r) { r.how = 'API thẻ Tất cả (đã nhớ)'; daNhoTC = true; } } catch (e) { log('⚠ Đọc danh sách Tất cả đã nhớ chưa được (' + e.message + ')'); r = null; } }
          if (!r) { r = await fetchGridApi(g, $, !tatCaMoi && !tatCaBan); if (r && laTatCa) ghiTatCaPD(g, $); }
          if (r) { rows = r.rows.map((x) => normRow(x)); how = r.how; }
        }
      } catch (e) { log('⚠ Gọi API lưới Khám bệnh chưa được (' + e.message + ') → đọc lưới đang hiện'); }
      const dom = domRows(g);
      if (!rows) { rows = dom; how = 'lưới đang hiện'; }
      else {
        // chữ trạng thái đang hiện trên lưới (đã định dạng) đè lên dữ liệu thô
        const byK = new Map(dom.map((d) => [d.KHAMBENHID || d.MABENHNHAN, d]));
        rows = rows.map((r) => Object.assign({}, r, byK.get(r.KHAMBENHID || r.MABENHNHAN) || {}));
      }
      const seen = new Set();
      bnList = rows.map(toItem).filter((x) => x.key && !seen.has(x.key) && seen.add(x.key));
      bnApi = how !== 'lưới đang hiện';
      bnSrc = `${bnList.length} BN · ${how}` + (bnApi ? '' : ' (chỉ trang lưới đang mở)') + ' · tải lúc ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
      bnBan = daNhoTC ? '' : tatCaBan;   // 0.1.16; 0.1.19: đọc được danh sách Tất cả đã nhớ → không báo vàng
      bnLoading = false;
      if (HAD.cur) { const k = bnList.find((x) => x.key === HAD.cur.key); if (k) HAD.cur = k; }
      renderBN();
      kiemTraKetThuc();   // 0.1.8
      setTimeout(() => { traCLSDanhSach().catch(() => {}); }, 300);   // 0.1.9
    }
    function renderBN() {
      const box = el('hisad-bn-list');
      if (!box) return;
      const q = stripVN(el('hisad-bn-q').value);
      el('hisad-bn-cnt').textContent = bnList.length ? '(' + bnList.length + ')' : '';
      {   // 0.1.16: đang bận (popup Khám / đang chạy) → báo vàng danh sách chưa mới
        const inf = el('hisad-bn-info'), vang = !bnLoading && !!bnBan;
        inf.textContent = bnLoading ? '⏳ Đang tải…' : (vang ? '⚠ Chưa về thẻ Tất cả của HIS (' + bnBan + ') – danh sách có thể chưa mới, xong thì bấm 🔄 · ' : '') + bnSrc;
        inf.style.background = vang ? '#fff59d' : '';
        inf.style.color = vang ? '#e65100' : '';
        inf.style.fontWeight = vang ? 'bold' : '';
      }
      // 0.1.2: chú thích màu + số lượng, bấm để lọc
      const lg = el('hisad-bn-legend');
      if (lg) {
        const dem = { cho: 0, dang: 0, xong: 0, '': 0 };
        bnList.forEach((x) => { dem[x.st || ''] = (dem[x.st || ''] || 0) + 1; });
        lg.innerHTML = ['cho', 'dang', 'xong'].map((k) => { const m = TT_MAU[k];
          return `<span data-st="${k}" title="Bấm để chỉ hiện ${m.ten} (bấm lại = hiện tất cả)" style="cursor:pointer;display:inline-block;margin:0 3px 3px 0;padding:1px 6px;border-radius:10px;border:1px solid ${m.bd};background:${bnLoc === k ? m.bd : m.bg};color:${bnLoc === k ? '#fff' : m.fg};font-weight:bold;">${m.icon} ${m.ten} ${dem[k]}</span>`; }).join('') +
          (dem[''] ? `<span title="Không đọc được trạng thái" style="color:#78909c;">? ${dem['']}</span>` : '');
        lg.querySelectorAll('[data-st]').forEach((sp) => { sp.style.cursor = 'default'; sp.title = 'Số BN ' + (TT_MAU[sp.dataset.st] ? TT_MAU[sp.dataset.st].ten : ''); });   // 0.1.19 (42): chỉ đếm, không lọc
        bnLoc = '';
      }
      // 0.1.9: Chờ khám → Đang khám → chưa rõ → (đường kẻ) Đã kết thúc khám ở dưới cùng, thu gọn mặc định (nhớ lựa chọn).
      //        Trong mỗi nhóm xếp theo giờ tiếp đón.
      const THU_TU = { cho: 0, dang: 1, '': 2, xong: 3 };
      let list = bnList.map((x, i) => ({ x, i }));
      if (q) list = list.filter(({ x }) => stripVN(x.hoTen + ' ' + x.maBN).includes(q));
      if (bnLoc) list = list.filter(({ x }) => x.st === bnLoc);
      list.sort((a, b) => (THU_TU[a.x.st || ''] - THU_TU[b.x.st || '']) || (khoaGio(a.x.gio) - khoaGio(b.x.gio)) || (a.i - b.i));
      list = list.map(({ x }) => x);
      box.innerHTML = '';
      if (!list.length) {
        box.innerHTML = `<div style="color:#78909c;font-size:12px;">${bnLoading ? '⏳ Đang tải…' : bnList.length ? 'Không có BN khớp ô tìm / bộ lọc.' : 'Chưa có BN. Lọc lưới Khám bệnh của HIS (ngày, phòng) rồi bấm 🔄.'}</div>`;
        return;
      }
      const xongMo = !!bnLoc || !!q || !!GM_getValue(K_XONG_MO, false);
      let daKe = false;
      list.forEach((x) => {
        if (x.st === 'xong' && !daKe) {   // đường kẻ ngăn + tiêu đề nhóm Đã kết thúc
          daKe = true;
          const nXong = list.filter((y) => y.st === 'xong').length, mx = TT_MAU.xong;
          const hd = document.createElement('div');
          hd.style.cssText = `margin:8px 0 5px;padding:3px 6px;border-top:2px solid ${mx.bd};color:${mx.fg};font-weight:bold;font-size:12px;cursor:pointer;user-select:none;`;
          hd.title = 'Bấm để mở / thu gọn nhóm Đã kết thúc khám';
          hd.textContent = (xongMo ? '▾ ' : '▸ ') + mx.icon + ' Đã kết thúc khám (' + nXong + ')';
          hd.onclick = () => { GM_setValue(K_XONG_MO, !GM_getValue(K_XONG_MO, false)); renderBN(); };
          box.appendChild(hd);
        }
        if (x.st === 'xong' && !xongMo && x.key !== curKey()) return;
        const div = document.createElement('div');
        const m = TT_MAU[x.st] || null, act = x.key === curKey();
        div.className = 'hisad-item' + (act ? ' active' : '');
        div.title = 'Bấm để chọn BN này trên lưới HIS' + (m ? ' · ' + m.ten : '');
        if (m && !act) { div.style.background = m.bg; div.style.borderColor = m.bd; div.style.boxShadow = 'inset 4px 0 0 ' + m.bd; }
        else if (m) div.style.boxShadow = 'inset 4px 0 0 ' + m.bd + ', 0 0 0 2px #1565c0';
        const c = clsSt.get(clsKey(x));   // 0.1.9: ✅ đủ kết quả CLS · ⏳ x/y còn chờ
        const huy = !c || !c.tong ? '' : c.co >= c.tong
          ? `<span class="hisad-cls-badge" title="${rpEsc(clsTip(c))}" style="margin-left:5px;color:#2e7d32;font-size:14px;">✅</span>`
          : `<span class="hisad-cls-badge" title="${rpEsc(clsTip(c))}" style="margin-left:5px;color:#e65100;font-size:11px;font-weight:bold;white-space:nowrap;">⏳ ${c.co}/${c.tong}</span>`;
        div.innerHTML = `<div style="font-weight:bold;${x.st === 'xong' ? 'color:#546e7a;' : ''}">${rpEsc(x.hoTen || '(không tên)')}${huy}</div>
          <div class="hisad-item-sub">${rpEsc(x.maBN || '—')}${x.gio ? ' · ' + rpEsc(x.gio) : ''}</div>
          ${m || x.trangThai ? `<div class="hisad-item-sub" style="color:${m ? m.fg : '#6a1b9a'};font-weight:bold;">${m ? m.icon + ' ' : ''}${rpEsc(x.trangThai || (m ? m.ten : ''))}</div>` : ''}`;
        div.onclick = () => pickBN(x);
        box.appendChild(div);
      });
      const act = box.querySelector('.hisad-item.active');
      if (act) try { act.scrollIntoView({ block: 'nearest' }); } catch (_) {}
    }
    function gridRowFor(g, x) {
      const cellOf = (tr, n) => { const td = tr.querySelector(`td[aria-describedby="${BN_GRID}_${n}"]`); return td ? (td.getAttribute('title') || td.textContent || '').trim() : ''; };
      return [...g.querySelectorAll('tr.jqgrow')].find((tr) => (x.khamBenhId && cellOf(tr, 'KHAMBENHID') === x.khamBenhId) ||
        (!x.khamBenhId && x.maBN && (cellOf(tr, 'MABENHNHAN') === x.maBN || cellOf(tr, 'MABN') === x.maBN))) || null;
    }
    async function selectGridRowFor(x) {
      const g = gridEl();
      if (!g) throw new Error('Không thấy lưới Khám bệnh trên trang HIS.');
      let tr = gridRowFor(g, x);
      if (!tr && bnApi) {   // BN ở trang lưới khác → chuyển trang lưới HIS tới BN đó
        const $ = gridJq(g);
        const p = $ ? $(g).jqGrid('getGridParam') : null;
        const idx = bnList.indexOf(x);
        if ($ && p && idx >= 0) {
          const page = Math.floor(idx / (Number(p.rowNum) || 20)) + 1;
          if (page !== Number(p.page)) {
            log(`↪ Chuyển lưới HIS sang trang ${page} để chọn ${x.hoTen}`);
            $(g).jqGrid('setGridParam', { page }).trigger('reloadGrid');
            try { tr = await waitUntil(() => gridRowFor(g, x), 8000, 'dòng BN trên lưới'); } catch (_) { tr = null; }
          }
        }
      }
      if (!tr) throw new Error(`Không thấy ${x.hoTen || x.maBN} ở trang lưới HIS đang hiện – chuyển trang / lọc lưới HIS tới BN này rồi bấm lại.`);
      const td = [...tr.querySelectorAll('td')].find((c) => visible(c) && (c.textContent || '').trim() && !c.querySelector('input')) || tr.querySelector('td');
      clickEl(td);
      try {
        const $ = gridJq(g);
        if ($ && tr.id && tr.getAttribute('aria-selected') !== 'true') $(g).jqGrid('setSelection', tr.id, true);
      } catch (_) {}
      try { await waitUntil(() => tr.getAttribute('aria-selected') === 'true' || tr.classList.contains('ui-state-highlight'), 4000, 'chọn dòng'); } catch (_) {}
      await sleep(250);
    }
    // 0.1.8: BN đang chọn có trạng thái "Kết thúc khám" → bỏ chọn BN (cột đỏ) và nhiệm vụ (cột xanh), xoá trống khung giữa
    function kiemTraKetThuc() {
      if (!HAD.cur || (HAD.engine && HAD.engine.isRunning())) return false;
      const k = bnList.find((x) => x.key === HAD.cur.key);
      if (!k || k.st !== 'xong') return false;
      log(`✔ ${k.hoTen || k.maBN} đã Kết thúc khám → bỏ chọn bệnh nhân và nhiệm vụ`);
      HAD.cur = null;
      renderBN();
      try { boChonNhiemVu(); } catch (e) { console.error(e); }
      try { HAD.emit('bnClear', k); } catch (_) {}
      return true;
    }
    // 0.1.8: chạy xong 1 nhiệm vụ → chờ popup khám đóng hết, tải lại danh sách "Tất cả" để đọc trạng thái mới của BN
    let choKT = null;
    setInterval(async () => {
      if (!choKT) return;
      if (Date.now() > choKT.until) { choKT = null; return; }
      if ((HAD.engine && (HAD.engine.isRunning() || HAD.engine.isPaused())) || coPopupKham() || bnLoading) return;
      const keep = HAD.cur; choKT = null;
      await loadBN();
      if (HAD.cur && keep && HAD.cur.key === keep.key) {   // BN chưa kết thúc → chọn lại dòng BN trên lưới HIS (lưới vừa tải lại)
        try { await selectGridRowFor(HAD.cur); refreshPatientInfo(); } catch (e) { log('⚠ ' + e.message); }
      }
    }, 2000);
    async function pickBN(x) {
      if (HAD.engine && HAD.engine.isRunning()) { alert('Đang chạy một nhiệm vụ – chờ xong hoặc bấm ⏹ Dừng rồi mới đổi bệnh nhân.'); return; }
      const doiBN = !HAD.cur || HAD.cur.key !== x.key;
      HAD.cur = x;
      if (doiBN && !(HAD.engine && HAD.engine.isPaused())) { try { boChonNhiemVu(); } catch (e) { console.error(e); } }   // 0.1.19 (43)
      renderBN();
      try { await veLuoiTatCa(false); } catch (e) { log('⚠ Chuyển về lưới "Tất cả" lỗi: ' + e.message); }   // 0.1.8
      try { await selectGridRowFor(x); log(`👤 Đã chọn trên lưới HIS: ${x.hoTen} (${x.maBN})`); }
      catch (e) { log('⚠ ' + e.message); alert('⚠ ' + e.message); }
      refreshPatientInfo();
      HAD.emit('bn', x);
    }
    // BN chọn thẳng trên lưới HIS (bấm ngoài panel) → các khung theo BN đó
    function onHisRowPicked() {
      const p = readSelectedPatientFromGrid();
      if (!p.maBN) return;
      const k = bnList.find((x) => (p.khamBenhId && x.khamBenhId === p.khamBenhId) || (!p.khamBenhId && x.maBN === p.maBN));
      const it = k || { key: p.khamBenhId || p.maBN, maBN: p.maBN, hoTen: p.hoTen, khamBenhId: p.khamBenhId || '', hoSoBenhAnId: p.hoSoBenhAnId || '', tiepNhanId: '', benhNhanId: '', gio: '', trangThai: '' };
      if (HAD.cur && HAD.cur.key === it.key) return;
      HAD.cur = it;
      if (!running && !(HAD.engine && (HAD.engine.isRunning() || HAD.engine.isPaused()))) { try { boChonNhiemVu(); } catch (e) { console.error(e); } }   // 0.1.19 (43)
      renderBN();
      HAD.emit('bn', it);
    }
    el('hisad-bn-reload').onclick = () => loadBN();
    const veNutAm = () => { const b = el('hisad-bn-am'); if (b) { const on = !!GM_getValue(K_CLS_AM, true); b.textContent = on ? '🔔' : '🔕'; b.title = 'Âm báo khi BN đủ kết quả CLS: ' + (on ? 'BẬT' : 'TẮT') + ' (bấm để đổi)'; } };
    el('hisad-bn-am').onclick = () => { GM_setValue(K_CLS_AM, !GM_getValue(K_CLS_AM, true)); veNutAm(); if (GM_getValue(K_CLS_AM, true)) amBao(); };
    veNutAm();
    el('hisad-bn-q').oninput = () => renderBN();

    // =====================================================================
    // ===== KHOA KHÁM BỆNH LẠNG GIANG: KHUNG XANH – DÒNG VIỆC (bộ máy P105 dùng chung) =====
    // Mỗi dòng = { no, name, kieu, data (nội dung khung giữa), cls (mã dịch vụ tick) }.
    // Bấm dòng = CHỌN và điền khung giữa. Chạy bằng nút ▶ Chạy dòng riêng.
    // =====================================================================
    const K_LINES = 'hisad.lines.v1', K_LINE_SEQ = 'hisad.lines.seq.v1';
    let selLineNo = Number(uiState.lineNo) || 0;
    let engState = { idx: -1, st: 'idle', key: '', running: false, name: '' };
    function getLines() {
      let a = readJSON(K_LINES, null);
      if (!Array.isArray(a) || !a.length) {
        if (!HAD.engine) return [];
        a = HAD.engine.seeds();
        writeJSON(K_LINES, a);
        log('ℹ Đã tạo ' + a.length + ' nhiệm vụ mẫu từ Phòng Khám 105.');
        GM_setValue('hisad.lines.k15.v1', 1);
      }
      if (!GM_getValue('hisad.lines.k15.v1', 0) && HAD.engine && HAD.engine.TPL[15]) {   // 0.1.20 (44): thêm dòng "Khám → Quá trình bệnh lý" 1 lần
        GM_setValue('hisad.lines.k15.v1', 1);
        if (!a.some((l) => Number(l.kieu) === 15)) {
          const sd = HAD.engine.seeds().find((x) => x.kieu === 15);
          if (sd) { sd.no = nextNo(a); a.push(sd); writeJSON(K_LINES, a); log('ℹ Đã thêm nhiệm vụ «' + sd.name + '» vào cuối cột xanh.'); }
        }
      }
      return a;
    }
    function syncLockNos(a) {
      if (!HAD.engine) return;
      HAD.engine.setLockNos((a || getLines()).filter((l) => HAD.engine.KIEU_LOCK.includes(Number(l.kieu))).map((l) => l.no));
    }
    function saveLines(a) { writeJSON(K_LINES, a); syncLockNos(a); }
    function nextNo(a) {
      const n = Math.max(Number(readJSON(K_LINE_SEQ, 100)) || 100, ...a.map((l) => Number(l.no) || 0)) + 1;
      writeJSON(K_LINE_SEQ, n);
      return n;
    }
    const kieuOf = (n) => ((HAD.engine && HAD.engine.KIEU.find((k) => k.n === Number(n))) || { n, ten: 'Kiểu ' + n });
    const curLine = () => getLines().find((l) => l.no === selLineNo) || null;
    let lockSig = '';
    // 0.1.9: KHUNG CLS KHI RÊ CHUỘT LÊN NHIỆM VỤ (khung tự vẽ: chia nhóm như phần tick CLS ở khung giữa)
    let tipCLS = null, tipHen = 0, tipXY = { x: 0, y: 0 };
    function veTipCLS(l, info) {
      const E = HAD.engine, cls = Array.isArray(l.cls) ? l.cls : [];
      const ten = Object.fromEntries((E.CLS_LIST || []).map((x) => [x[0], x]));
      let h = `<div style="font-weight:bold;color:#1b5e20;margin-bottom:3px;">🧪 ${rpEsc(l.name)}`;
      if (!info.cls) {
        h += '</div><div style="color:#546e7a;">' + (info.mau ? 'Chỉ định CLS theo phiếu mẫu ' + rpEsc(info.mau) : 'Nhiệm vụ này không chỉ định CLS') + '</div>';
      } else if (!cls.length) {
        h += '</div><div style="color:#e65100;font-weight:bold;">⚠ Chưa tick CLS nào</div>';
      } else {
        h += ` – ${cls.length} dịch vụ CLS</div>`;
        const nhom = [];
        cls.forEach((c) => { const x = ten[c] || [c, c]; const g = E.clsGroup ? E.clsGroup(x) : ''; let o = nhom.find((n) => n.g === g); if (!o) nhom.push(o = { g, ds: [] }); o.ds.push(x[1]); });
        const thuTu = [...new Set((E.CLS_LIST || []).map((x) => (E.clsGroup ? E.clsGroup(x) : '')))];
        nhom.sort((a, b) => thuTu.indexOf(a.g) - thuTu.indexOf(b.g));
        nhom.forEach((n) => { h += `<div style="font-weight:bold;color:#0d47a1;margin-top:3px;">${rpEsc(n.g)}</div>` + n.ds.map((t) => `<div style="padding-left:8px;">• ${rpEsc(t)}</div>`).join(''); });
      }
      h += '<div style="margin-top:5px;padding-top:3px;border-top:1px solid #c8e6c9;font-size:10px;color:#78909c;">Chuột trái: chọn nhiệm vụ · Chuột phải: đổi tên, nhân bản, lên/xuống, xoá</div>';
      return h;
    }
    function datViTriTip() {
      if (!tipCLS) return;
      const r = tipCLS.getBoundingClientRect();
      let x = tipXY.x + 16, y = tipXY.y + 14;
      if (x + r.width > window.innerWidth - 6) x = Math.max(6, tipXY.x - r.width - 12);
      if (y + r.height > window.innerHeight - 6) y = Math.max(6, window.innerHeight - r.height - 6);
      tipCLS.style.left = x + 'px'; tipCLS.style.top = y + 'px';
    }
    function hienTipCLS(l, info, e) {
      clearTimeout(tipHen);
      tipXY = { x: e.clientX, y: e.clientY };
      tipHen = setTimeout(() => {
        if (!tipCLS) {
          tipCLS = document.createElement('div');
          tipCLS.id = 'hisad-tip-cls';
          tipCLS.style.cssText = 'position:fixed;z-index:2147483647;max-width:380px;background:#fff;border:2px solid #2e7d32;border-radius:7px;padding:7px 10px;font:12px/1.45 Arial,sans-serif;color:#263238;box-shadow:0 6px 18px rgba(0,0,0,.3);pointer-events:none;';
          document.body.appendChild(tipCLS);
        }
        tipCLS.innerHTML = veTipCLS(l, info);
        tipCLS.style.display = 'block';
        datViTriTip();
      }, 450);
    }
    function diTipCLS(e) { tipXY = { x: e.clientX, y: e.clientY }; if (tipCLS && tipCLS.style.display === 'block') datViTriTip(); }
    function anTipCLS() { clearTimeout(tipHen); if (tipCLS) tipCLS.style.display = 'none'; }
    function renderLines() {
      anTipCLS();
      const box = el('hisad-ln-list');
      if (!box) return;
      const lines = getLines();
      box.innerHTML = '';
      if (!lines.length) { box.innerHTML = '<div style="color:#78909c;font-size:12px;">Bộ máy nhiệm vụ chưa sẵn sàng – tải lại trang.</div>'; return; }
      const E = HAD.engine;
      const sig = [];
      lines.forEach((l, i) => {
        const info = E.kieuInfo(l.kieu);
        const on = engState.idx === l.no && engState.st !== 'idle';
        const suf = on ? ({ run: ' ⏳', ok: ' ✔', err: ' ✖', pause: ' ⏸ ' + engState.key }[engState.st] || '') : '';
        const left = E.lockLeft(l.no);
        sig.push(left > 0 ? Math.ceil(left / 1000) : 0);
        const d = l.data || {};
        const div = document.createElement('div');
        div.className = 'hisad-item' + (l.no === selLineNo ? ' active' : '');
        // 0.1.9: rê chuột → khung danh sách CLS đã tick (thay chú thích mặc định)
        div.onmouseenter = (e) => hienTipCLS(l, info, e);
        div.onmousemove = (e) => diTipCLS(e);
        div.onmouseleave = anTipCLS;
        // 0.1.1: chạy xanh lá mờ, tạm dừng cam, lỗi đỏ (giữ đến khi bấm ô nổi / chạy lại / chọn dòng khác), xong xanh đậm
        if (on) div.style.background = { run: '#c8e6c9', ok: '#81c784', err: '#ef9a9a', pause: '#ffcc80' }[engState.st] || '';
        else if (rbErrNo === l.no) div.style.background = '#ef9a9a';
        const clsTxt = info.cls ? (l.cls && l.cls.length ? `CLS: ${l.cls.length} dịch vụ` : '<span style="color:#e65100;">CLS: chưa tick</span>')
          : info.mau ? `CLS: phiếu mẫu ${info.mau}` : '';
        div.innerHTML = `
          <div style="font-weight:bold;display:flex;justify-content:space-between;gap:4px;"><span>${rpEsc(l.name)}${suf}</span>${left > 0 ? `<span style="color:#c62828;font-size:11px;white-space:nowrap;" title="Khoá chéo 75 giây">🔒 ${Math.ceil(left / 1000)}s</span>` : ''}</div>
          <div class="hisad-item-sub">${info.icd ? `ICD: <b style="color:#d50000;">${rpEsc(d.icdChinh || '—')}</b>` : ''}${info.icd && clsTxt ? ' • ' : ''}${clsTxt}</div>
          <div class="hisad-item-sub" style="color:#1565c0;" title="${rpEsc(kieuOf(l.kieu).ten)}">⚙ Kiểu ${l.kieu}${E.KIEU_LOCK.includes(Number(l.kieu)) ? ' · khoá chéo' : ''}</div>`;
        div.onclick = () => { anTipCLS(); closeLineMenu(); selectLine(l.no); };
        div.oncontextmenu = (e) => { anTipCLS(); e.preventDefault(); e.stopPropagation(); openLineMenu(e, l, i); };
        box.appendChild(div);
      });
      lockSig = sig.join(',');
      capNhatNutBatDau();   // 0.1.8
    }
    // Đếm ngược khoá chéo trên cột xanh (chỉ vẽ lại khi số giây thay đổi)
    setInterval(() => {
      if (overlay.style.display !== 'flex' || !HAD.engine) return;
      const s = getLines().map((l) => { const x = HAD.engine.lockLeft(l.no); return x > 0 ? Math.ceil(x / 1000) : 0; }).join(',');
      if (s !== lockSig) renderLines();
    }, 1000);

    // 0.1.8: bỏ chọn nhiệm vụ (BN kết thúc khám) – không lưu ô đã bấm, khung giữa xoá trống, nút Bắt Đầu mờ
    function boChonNhiemVu() {
      selLineNo = 0;
      writeJSON(K_UI, { lineNo: 0 });
      loadTemplateToForm(null);
      renderLines();
      refreshPatientInfo();
      const lg = document.getElementById('hisad-log-line'); if (lg) lg.textContent = 'Chọn bệnh nhân (cột đỏ) và nhiệm vụ (cột xanh) → ▶ Bắt Đầu.';
    }
    function capNhatNutBatDau() {
      const b = el('hisad-run'); if (!b) return;
      const E = HAD.engine, ok = !!curLine() || !!(E && (E.isPaused() || E.isRunning()));
      b.disabled = !ok; b.style.opacity = ok ? '' : '0.45'; b.style.cursor = ok ? '' : 'not-allowed';
      b.title = ok ? 'Bắt đầu nhiệm vụ đang chọn cho BN đang chọn (Ctrl bấm nhanh = tạm dừng, F9 = chạy tiếp)' : 'Chọn 1 nhiệm vụ ở cột xanh trước';
    }
    function selectLine(no) {
      const l = getLines().find((x) => x.no === no);
      if (!l) return;
      if (rbErrNo && rbErrNo !== no) rbErrNo = 0;   // 0.1.1
      selLineNo = no;
      writeJSON(K_UI, { lineNo: selLineNo });
      loadTemplateToForm(l);
      renderLines();
      log(`Đã chọn nhiệm vụ "${l.name}" – xem, sửa nội dung rồi bấm ▶ Bắt Đầu.`);
    }

    // --- Menu chuột phải cho dòng việc ---
    function closeLineMenu() {
      const old = document.getElementById('hisad-ctx-menu');
      if (old) old.remove();
    }
    document.addEventListener('click', closeLineMenu);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLineMenu(); });
    function openLineMenu(ev, l, idx) {
      closeLineMenu();
      const menu = document.createElement('div');
      menu.id = 'hisad-ctx-menu';
      const lines = getLines();
      menu.innerHTML = `
        <div class="hisad-ctx-hdr">⚙ ${rpEsc(l.name)}</div>
        <div class="hisad-ctx-item" data-act="ren">✎ Đổi tên</div>
        <div class="hisad-ctx-item" data-act="dup">⧉ Nhân bản</div>
        <div class="hisad-ctx-item ${idx > 0 ? '' : 'disabled'}" data-act="up">▲ Lên</div>
        <div class="hisad-ctx-item ${idx < lines.length - 1 ? '' : 'disabled'}" data-act="down">▼ Xuống</div>
        <div class="hisad-ctx-div"></div>
        <div class="hisad-ctx-item" data-act="seed">↺ Thêm lại 14 nhiệm vụ mẫu P105</div>
        <div class="hisad-ctx-div"></div>
        <div class="hisad-ctx-item danger" data-act="del">🗑 Xoá nhiệm vụ</div>`;
      document.body.appendChild(menu);
      const w = menu.offsetWidth || 230, h = menu.offsetHeight || 200;
      menu.style.left = Math.min(ev.clientX, window.innerWidth - w - 6) + 'px';
      menu.style.top = Math.min(ev.clientY, window.innerHeight - h - 6) + 'px';
      menu.addEventListener('click', (e) => e.stopPropagation());
      menu.querySelectorAll('.hisad-ctx-item').forEach((it) => {
        it.onclick = () => {
          if (it.classList.contains('disabled')) return;
          const act = it.dataset.act;
          closeLineMenu();
          const a = getLines();
          const i = a.findIndex((x) => x.no === l.no);
          if (i < 0) return;
          if (act === 'ren') {
            const ten = (prompt('Tên mới cho nhiệm vụ:', a[i].name) || '').trim();
            if (!ten) return;
            a[i].name = ten; saveLines(a);
            if (selLineNo === l.no) el('f-tenmau').value = ten;
            log(`✎ Đổi tên dòng thành "${ten}"`);
          } else if (act === 'dup') {
            const c = JSON.parse(JSON.stringify(a[i]));
            c.no = nextNo(a); c.name = a[i].name + ' (bản sao)';
            a.splice(i + 1, 0, c); saveLines(a);
            log(`⧉ Đã nhân bản "${a[i].name}"`);
          } else if (act === 'up' || act === 'down') {
            const j = act === 'up' ? i - 1 : i + 1;
            if (j < 0 || j >= a.length) return;
            [a[i], a[j]] = [a[j], a[i]]; saveLines(a);
          } else if (act === 'seed') {
            if (!confirm('Thêm lại 14 nhiệm vụ mẫu của Phòng Khám 105 vào cuối danh sách?\n(Các nhiệm vụ đang có giữ nguyên.)')) return;
            HAD.engine.seeds().forEach((s) => { s.no = nextNo(a); a.push(s); });
            saveLines(a);
            log('↺ Đã thêm lại 14 nhiệm vụ mẫu P105.');
          } else if (act === 'del') {
            if (!confirm(`Xoá nhiệm vụ "${a[i].name}"?`)) return;
            a.splice(i, 1); saveLines(a);
            if (selLineNo === l.no) selLineNo = 0;
            log(`🗑 Đã xoá dòng "${l.name}"`);
          }
          renderLines();
        };
      });
    }

    // --- Mục Chỉ định CLS (tick chọn) ở khung giữa ---
    function renderClsTicks(sel) {
      const box = el('hisad-cls-ticks');
      if (!box || !HAD.engine) return;
      const on = new Set(sel || []);
      // 0.1.1: chia nhóm có tiêu đề + ô "Chọn cả nhóm"; mã hợp đồng có nhãn (HĐ)
      const E = HAD.engine, groups = [];
      E.CLS_LIST.forEach((x) => { const g = E.clsGroup(x); let o = groups.find((y) => y.g === g); if (!o) groups.push(o = { g, items: [] }); o.items.push(x); });
      box.innerHTML = groups.map((o, gi) => `<div class="hisad-cls-g"><span>${rpEsc(o.g)}</span><label><input type="checkbox" data-gall="${gi}"> Chọn cả nhóm</label></div>`
        + o.items.map(([c, t, g]) => `<label title="${rpEsc(c)}"><input type="checkbox" data-g="${gi}" value="${rpEsc(c)}" ${on.has(c) ? 'checked' : ''}><span>${rpEsc(t)}${g && g !== 'Nhóm Chất Gây Nghiện' ? ' <span class="hisad-hd-tag">(HĐ)</span>' : ''}</span></label>`).join('')).join('');
      const syncAll = () => box.querySelectorAll('[data-gall]').forEach((a) => {
        const cs = [...box.querySelectorAll(`input[data-g="${a.dataset.gall}"]`)];
        a.checked = cs.length > 0 && cs.every((c) => c.checked);
      });
      box.querySelectorAll('[data-gall]').forEach((a) => { a.onchange = () => { box.querySelectorAll(`input[data-g="${a.dataset.gall}"]`).forEach((c) => { c.checked = a.checked; }); }; });
      box.querySelectorAll('input[data-g]').forEach((c) => { c.addEventListener('change', syncAll); });
      syncAll();
    }
    const getClsTicks = () => [...el('hisad-cls-ticks').querySelectorAll('input[type=checkbox][data-g]:checked')].map((x) => x.value);
    el('hisad-cls-common').onclick = () => renderClsTicks(Array.from(new Set(getClsTicks().concat(HAD.engine ? HAD.engine.CLS_COMMON : []))));
    el('hisad-cls-none').onclick = () => renderClsTicks([]);
    el('hisad-cls-396k').onclick = () => renderClsTicks(Array.from(new Set(getClsTicks().concat(HAD.engine ? HAD.engine.CLS_396K : []))));

    // Kiểu chạy đang chọn → ghi chú khung giữa dùng những ô nào
    function fillKieuSelect(n) {
      const s = el('hisad-f-kieu');
      if (!s || !HAD.engine) return;
      s.innerHTML = HAD.engine.KIEU.map((k) => `<option value="${k.n}">${k.n}. ${rpEsc(k.ten)}</option>`).join('');
      s.value = String(n || 10);
      updateKieuHint();
    }
    function updateKieuSteps(n) {   // 0.1.1: khung 📋 Các bước
      const kb = HAD.engine && HAD.engine.KIEU_BUOC && HAD.engine.KIEU_BUOC[n];
      const ol = el('hisad-kieu-list'), tg = el('hisad-kieu-tag');
      if (!ol) return;
      const b = kb ? kb.b.slice() : ['(chưa có mô tả cho kiểu ' + n + ')'];
      if (Number(n) !== 7) b.unshift('B0 – Vào khám: Danh sách bệnh nhân → Tất cả → thẻ Đang khám → chọn BN (chưa có thì thẻ Chờ khám → nhấp đúp → về Đang khám)');
      ol.innerHTML = b.map((x) => `<li>${rpEsc(x)}</li>`).join('');
      if (tg) tg.textContent = kb && kb.tag ? kb.tag : '';
    }
    function updateKieuHint() {
      if (!HAD.engine) return;
      const n = Number(el('hisad-f-kieu').value) || 10;
      updateKieuSteps(n);
      const info = HAD.engine.kieuInfo(n);
      el('hisad-kieu-hint').textContent = info.kham ? '' : '⚠ Kiểu chạy này không điền nội dung khám – các ô dưới chỉ để tham khảo.';
      el('hisad-cls-note').textContent = info.cls ? '' : info.mau ? `(kiểu này chỉ định theo phiếu mẫu ${info.mau}, không dùng ô tick)` : '(kiểu này không có bước chỉ định CLS)';
      el('hisad-cls-ticks').style.opacity = info.cls ? '1' : '.45';
    }
    el('hisad-f-kieu').onchange = () => { updateKieuHint(); setVitalPlaceholders(); };

    // --- Render Danh sách ca đã đẩy ---
    // ===== KHUNG BÁO CÁO TRỰC NGOÀI GIỜ =====
    const rpPanel = el('hisad-rp-panel');
    const rpIsOpen = () => rpPanel.style.display === 'block';
    function openReportPanel(opts = {}) {
      el('hisad-mbody').style.display = 'none';
      rpPanel.style.display = 'block';
      renderCases();
      if (canSync()) syncNow('manual').catch(() => {});
      // v1.3.0: tự quét lưới HIS khi mở (nếu trang có lưới danh sách BN)
      if (!opts.noScan && !running) {
        try { if (mainGridRows().length) el('rp-grid-scan').onclick(); } catch (e) { log('⚠ Tự quét lưới chưa được: ' + e.message); }
      }
    }
    function closeReportPanel() {
      rpPanel.style.display = 'none';
      el('hisad-mbody').style.display = '';
    }
    el('hisad-btn-report').onclick = () => (rpIsOpen() ? closeReportPanel() : openReportPanel());
    el('rp-close').onclick = closeReportPanel;
    el('rp-sync-now').onclick = async () => {
      if (!canSync()) { alert('Máy đang ở chế độ Khách (hoặc tài khoản chưa có Mã ghi) — chỉ dùng dữ liệu trên máy này.\nĐăng nhập tài khoản có Mã ghi để đồng bộ nhiều máy.'); return; }
      el('hisad-rp-sync').textContent = '⏳ Đang đồng bộ...';
      await syncNow('manual');
      renderCases();
    };

    const hiddenSet = () => new Set(readJSON(K_CASE_HIDE, []));
    function shiftCases(sh) {
      const hid = hiddenSet();
      return readJSON(K_CASES, []).filter((c) => caseInShift(c, sh) && !hid.has(caseIdOf(c))).sort((a, b) => caseTime(a) - caseTime(b));
    }
    // v1.5.0: BN nhập viện = BN đọc từ lưới HIS, chỉ 4 khoa nội trú (khoa khác bỏ qua)
    function shiftAdmitItems(rep) {
      return (rep.pkItems || []).filter((p) => inpatientKhoaKey(p.khoa));
    }
    function shiftUnknownKhoaItems(rep) {
      return (rep.pkItems || []).filter((p) => khoaUnknown(p.khoa));
    }

    function renderSyncStatus() {
      const box = el('hisad-rp-sync');
      if (!canSync()) { box.textContent = '💻 Lưu trên máy này'; box.style.color = '#607d8b'; return; }
      const s = readSync();
      const pending = hasDirty(s) ? ' · còn dữ liệu chờ gửi' : '';
      box.textContent = '☁ ' + (s.lastMsg || 'Chưa đồng bộ') + pending;
      box.style.color = s.lastOk === false ? '#c62828' : '#1b5e20';
    }

    function renderCases() {
      const sh = getReportShift();
      const rep = ensureShiftReport(sh);
      const list = shiftCases(sh); // v1.5.0: ca chạy qua script chỉ để tham khảo
      const pk = shiftAdmitItems(rep);
      const unk = shiftUnknownKhoaItems(rep);
      const total = pk.length;
      el('hisad-case-cnt').textContent = String(total);
      el('hisad-rp-shift').textContent = sh.label;
      el('rp-s-view').textContent = sh.label;
      fillSessionInputs(sh);
      renderSyncStatus();
      // Thống kê theo khoa
      const byKhoa = new Map();
      const addK = (name) => { const k = rpClean(name) || '—'; const key = rpKey(k); const cur = byKhoa.get(key) || { name: k, n: 0 }; cur.n++; byKhoa.set(key, cur); };
      pk.forEach((p) => addK(p.khoa));
      checkPrevShiftExport();
      el('hisad-rp-stats').innerHTML = (total
        ? `<b>Tổng: ${total} BN nhập viện</b> · ` + [...byKhoa.values()].map((x) => `${x.name} <b style="color:#e36414;">${x.n}</b>`).join(' · ')
        : '<span style="color:#78909c;">Chưa có bệnh nhân nhập viện trong ca trực này.</span>')
        + (unk.length ? ` · <span style="color:#c62828;">⚠ ${unk.length} BN chưa rõ khoa (chưa tính, chọn khoa bên dưới)</span>` : '');
      if (!rpIsOpen()) return;
      renderReportForm(sh, rep, list);
      const box = el('hisad-cases-list');
      box.innerHTML = '';
      if (!total && !unk.length && !list.length) { box.innerHTML = '<div style="color:#78909c;font-size:12px;">Chưa có ca nào.</div>'; return; }
      const renderRefCase = (c) => {
        const div = document.createElement('div');
        div.className = 'hisad-item';
        const timeStr = new Date(caseTime(c)).toLocaleString('vi-VN');
        div.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div><b>${c.maBN}</b> — ${c.hoTen || '(chưa có tên)'} • <span style="color:#0d47a1;">${c.tenKhoa}</span> <span style="color:#6a1b9a;font-size:11px;" title="Tài khoản làm Phiếu Khám">👤 ${rpEsc(c.createdBy || '—')}</span></div>
            <div style="font-size:11px;">
              <span class="hisad-badge hisad-b-ok">Phiếu Khám ✔</span>
              <span class="hisad-badge ${c.status?.n2 ? 'hisad-b-ok' : 'hisad-b-warn'}">Bệnh Án ${c.status?.n2 ? '✔' : '⬜'}</span>
              <span class="hisad-badge ${c.status?.n3 ? 'hisad-b-ok' : 'hisad-b-warn'}">Điều trị ${c.status?.n3 ? '✔' : '⬜'}</span>
            </div>
          </div>
          <div class="hisad-item-sub">CĐ: ${c.data?.chanDoanBanDau || ''} (<b style="color:#d50000;">${c.data?.icdChinh || ''}</b>) • Vào viện: ${timeStr}</div>
          <div class="hisad-item-acts">
            <button class="hisad-btn hisad-btn-sm hisad-btn-light act-del" title="Bỏ bệnh nhân này khỏi báo cáo (chỉ trên máy này)">🗑 Xóa</button>
          </div>
        `;
        div.querySelector('.act-del').onclick = () => removeOneCase(c);
        box.appendChild(div);
      };
      pk.concat(unk).forEach((p) => {
        const div = document.createElement('div');
        div.className = 'hisad-item';
        div.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div><b>${p.hoTen}</b> · ${[p.gioiTinh, p.tuoi].filter(Boolean).join(' · ')} • <span style="color:#0d47a1;">${p.khoa || '—'}</span>${p.readBy ? ` <span style="color:#6a1b9a;font-size:11px;" title="Tài khoản đọc phiếu từ lưới HIS">👤 đọc bởi ${rpEsc(p.readBy)}</span>` : ''}</div>
            <span style="display:flex;align-items:center;gap:6px;">
              ${p.fromGrid ? `<select class="act-khoa" title="Chọn Khoa nhập viện" style="font-size:11px;padding:1px 3px;border:1px solid ${p.khoa && p.khoa !== '—' ? '#b0bec5' : '#ef6c00'};border-radius:3px;">
                <option value="">— Chọn khoa —</option>
                ${readJSON(K_KHOA, []).filter((k) => inpatientKhoaKey(k.tenKhoa)).map((k) => `<option ${rpKey(k.tenKhoa) === rpKey(p.khoa) ? 'selected' : ''}>${k.tenKhoa}</option>`).join('')}
                ${p.khoa && p.khoa !== '—' && !readJSON(K_KHOA, []).some((k) => rpKey(k.tenKhoa) === rpKey(p.khoa)) ? `<option selected>${p.khoa}</option>` : ''}
                <option value="__other">✎ Khoa khác (không tính)...</option>
              </select>` : ''}
              <span class="hisad-badge hisad-b-warn">${p.fromGrid ? '🖥 Từ lưới HIS' : '📄 Từ Phiếu vào viện'}</span>
            </span>
          </div>
          <div class="hisad-item-sub">CĐ: ${(p.dx || []).join('; ') || '—'} • Vào viện: ${p.vaoVien ? new Date(p.vaoVien).toLocaleString('vi-VN') : '?'}</div>
          <div class="rp-cls"></div>
          <div class="hisad-item-acts">
            <button class="hisad-btn hisad-btn-sm hisad-btn-light act-cls" title="Tải lại CLS lượt vào viện (kết quả bất thường, kết luận CĐHA)">🔄 CLS</button>
            <button class="hisad-btn hisad-btn-sm hisad-btn-light act-del" title="Bỏ phiếu này khỏi báo cáo">🗑 Xóa</button>
          </div>`;
        veClsBC(div.querySelector('.rp-cls'), p);   // 0.1.17
        div.querySelector('.act-cls').onclick = (e) => { e.stopPropagation(); taiClsBC(p, false); };
        const selK = div.querySelector('.act-khoa');
        if (selK) selK.onchange = () => {
          const r2 = ensureShiftReport(getReportShift());
          const it = (r2.pkItems || []).find((x) => x.id === p.id);
          let val = selK.value;
          if (val === '__other') { val = (prompt('Nhập tên khoa nhập viện:', p.khoa && p.khoa !== '—' ? p.khoa : 'Khoa ') || '').trim(); if (!val) { renderCases(); return; } }
          if (it) { it.khoa = rpCap(val) || '—'; saveShiftReport(r2); renderCases(); log(`✔ ${p.hoTen}: Khoa nhập viện = ${it.khoa}`); }
        };
        div.querySelector('.act-del').onclick = () => {
          if (!confirm(`Bỏ ${p.hoTen || '(không đọc được tên)'} khỏi báo cáo ca này?`)) return;
          const r2 = ensureShiftReport(getReportShift());
          r2.pkItems = (r2.pkItems || []).filter((x) => x.id !== p.id);
          saveShiftReport(r2);
          renderCases();
          log(`🗑 Đã bỏ phiếu vào viện của ${p.hoTen || '(không tên)'} khỏi báo cáo.`);
        };
        box.appendChild(div);
      });
      if (list.length) {
        const hd = document.createElement('div');
        hd.style.cssText = 'margin:10px 0 4px;font-size:12px;font-weight:bold;color:#546e7a;border-top:1px dashed #b0bec5;padding-top:6px;';
        hd.textContent = `Ca chạy qua script (tham khảo, không tính vào báo cáo): ${list.length}`;
        box.appendChild(hd);
        list.forEach(renderRefCase);
      }
    }
    // v1.0.5: Xóa từng bệnh nhân khỏi báo cáo — chỉ trên máy này (giống nút "Xóa"), không tải lại từ Google Sheet
    function removeOneCase(c) {
      if (!confirm(`Bỏ ${c.hoTen || c.maBN} khỏi báo cáo ca này?\n\n• Chỉ xóa trên MÁY NÀY (máy khác và Google Sheet vẫn còn).\n• Ca này sẽ không tải lại về máy này nữa.`)) return;
      const id = caseIdOf(c);
      const hid = readJSON(K_CASE_HIDE, []);
      if (!hid.includes(id)) hid.push(id);
      writeJSON(K_CASE_HIDE, hid.slice(-1000));
      writeJSON(K_CASES, readJSON(K_CASES, []).filter((x) => caseIdOf(x) !== id));
      if (readJSON(K_LAST_LOCAL, '') === c.maBN) writeJSON(K_LAST_LOCAL, '');
      const s = readSync(); if (s.dirtyCases) delete s.dirtyCases[c.maBN]; writeSync(s);
      renderCases();
      log(`🗑 Đã bỏ ${c.hoTen || c.maBN} khỏi báo cáo (trên máy này).`);
    }

    // --- Form Báo Cáo: lưu theo từng ca trực (sang ca mới thì để trống) ---
    let rpPending = false; // đang có thay đổi chưa lưu → không ghi đè ô đang nhập khi đồng bộ về
    function renderReportForm(sh, rep, cases) {
      if (!rpPending) {
        // v1.5.6: điền sẵn từ lịch trực (dòng ngày của giờ Bắt đầu); không đè ô đã sửa tay cho phiên này
        const lrow = lichRowForShift(sh);
        let changed = false;
        RP_ROLES.forEach(([, key]) => {
          const i = el('rp-tp-' + key);
          let v = rep.thanhPhan[key] || '';
          const col = LICH_TO_ROLE[key];
          const lv = lrow && col ? rpClean(lrow[col]) : '';
          const edited = !!(rep.tpEdited && rep.tpEdited[key]);
          if (lv && !edited && (!v || v === (rep.tpLich || {})[key]) && v !== lv) {
            v = lv;
            rep.thanhPhan[key] = lv;
            rep.tpLich = Object.assign({}, rep.tpLich, { [key]: lv });
            changed = true;
          }
          if (i && document.activeElement !== i) i.value = v;
        });
        if (changed) saveShiftReport(rep);
      }
      if (!rpPending) RP_HIENCO.forEach(([, key]) => { const i = el('rp-hc-' + key); if (i && document.activeElement !== i) i.value = rep.hienCo[key] ?? ''; });
      if (!rpPending && document.activeElement !== el('rp-ct-count')) el('rp-ct-count').value = rep.soChuyenTuyen ?? '';
      if (!rpPending && document.activeElement !== el('rp-tv-count')) el('rp-tv-count').value = rep.soTuVong ?? '';
      fillNameLists();
      updateHcTotal();
    }
    // v1.5.0: Tổng BN hiện có của cả 5 khoa (tự cộng khi số thay đổi)
    function updateHcTotal() {
      const box = el('rp-hc-total');
      if (!box) return;
      let sum = 0, filled = 0;
      RP_HIENCO.forEach(([, key]) => {
        const v = parseInt((el('rp-hc-' + key) || {}).value, 10);
        if (!isNaN(v) && v >= 0) { sum += v; filled++; }
      });
      box.innerHTML = `Tổng BN hiện có 5 khoa: <b style="font-size:15px;">${sum}</b>` + (filled < RP_HIENCO.length ? ` <span class="hisad-rp-note">(còn ${RP_HIENCO.length - filled} khoa chưa có số)</span>` : '');
    }
    let rpSaveTimer = null;
    const rpTpEdited = new Set(); // v1.5.6: ô Thành phần trực sửa tay → không điền đè từ lịch trực
    function flushReportFields() {
      clearTimeout(rpSaveTimer);
      rpPending = false;
      const rep = ensureShiftReport(getReportShift());
      RP_ROLES.forEach(([, key]) => { rep.thanhPhan[key] = el('rp-tp-' + key).value.trim(); });
      if (rpTpEdited.size) {
        rep.tpEdited = Object.assign({}, rep.tpEdited);
        rpTpEdited.forEach((k) => { rep.tpEdited[k] = true; });
        rpTpEdited.clear();
      }
      RP_HIENCO.forEach(([, key]) => { rep.hienCo[key] = el('rp-hc-' + key).value.trim(); });
      rep.soChuyenTuyen = el('rp-ct-count').value.trim();
      rep.soTuVong = el('rp-tv-count').value.trim();
      saveShiftReport(rep);
    }
    const saveReportFields = () => {
      clearTimeout(rpSaveTimer);
      rpPending = true;
      rpSaveTimer = setTimeout(flushReportFields, 400);
    };
    RP_ROLES.forEach(([, key]) => {
      el('rp-tp-' + key).oninput = () => { rpTpEdited.add(key); saveReportFields(); };
      el('rp-tp-' + key).onchange = () => { rememberRoleName(key, el('rp-tp-' + key).value); fillNameLists(); };
    });
    RP_HIENCO.forEach(([, key]) => { el('rp-hc-' + key).oninput = () => { saveReportFields(); updateHcTotal(); }; });

    // --- v1.4.0: Lấy số BN hiện có từ HIS (tick 1 khoa hoặc cả 5) ---
    const hcPicks = () => [...document.querySelectorAll('.rp-hc-pick')];
    el('rp-hc-all').onchange = () => { const v = el('rp-hc-all').checked; hcPicks().forEach((c) => { c.checked = v; }); };
    hcPicks().forEach((c) => { c.onchange = () => { el('rp-hc-all').checked = hcPicks().every((x) => x.checked); }; });
    el('rp-hc-api').onclick = async () => {
      const btn = el('rp-hc-api'), info = el('rp-hc-api-info');
      const keys = hcPicks().filter((c) => c.checked).map((c) => c.dataset.k);
      if (!keys.length) { info.textContent = 'Chưa tick khoa nào.'; return; }
      btn.disabled = true;
      const okParts = [], errParts = [], noColParts = [];
      try {
        for (const key of keys) {
          const lb = (RP_HIENCO.find((x) => x[1] === key) || [key])[0];
          info.textContent = `Đang lấy ${lb}…`;
          info.style.color = '';
          try {
            const r = await countKhoaPatients(RP_HC_KHOAID[key]);
            const inp = el('rp-hc-' + key);
            if (inp) inp.value = String(r.count);
            let note = '';
            if (r.records != null && r.records !== r.raw) note = ` (HIS báo tổng ${r.records})`;
            if (r.raw && !r.colFound) {
              note += ' (chưa loại được BN ra viện: không thấy cột Xử trí)';
              noColParts.push(lb);
            } else if (r.allOut) {
              note += ' (mọi BN đều là Ra viện nên chưa lọc khoa này, kiểm tra lại lưới)';
              noColParts.push(lb);
            }
            okParts.push(`${lb} ${r.count}${note}`);
            log(`🔄 BN hiện có ${lb}: ${r.count} (lưới ${r.raw}, bỏ ${r.allOut ? 0 : r.excluded} đã xử trí ra viện, ${r.pages} trang)${note}`);
          } catch (e) {
            errParts.push(`${lb}: ${e.message}`);
            log(`⚠ Không lấy được BN hiện có ${lb}: ${e.message}`);
          }
        }
        if (okParts.length) { saveReportFields(); updateHcTotal(); }
        const t = new Date();
        const hhmm = String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
        info.textContent = (okParts.length ? `✔ ${hhmm} đã điền: ${okParts.join(', ')}.` : '')
          + (errParts.length ? ` ✖ Lỗi, nhập tay: ${errParts.join('; ')}.` : '');
        info.style.color = (errParts.length || noColParts.length) ? '#c62828' : '';
      } finally { btn.disabled = false; }
    };
    el('rp-ct-count').oninput = saveReportFields;
    el('rp-tv-count').oninput = saveReportFields;

    // --- v1.0.7: Lấy BN nhập viện từ lưới HIS ---
    let gridCands = [];
    el('rp-grid-scan').onclick = () => {
      const sh = getReportShift();
      const r = scanGridAdmissions(sh);
      const rep0 = ensureShiftReport(sh);
      const cases = shiftCases(sh);
      // Khoa đã biết: ca chạy qua script (khoa lúc Nhập Viện) hoặc phiếu đã đọc trước đó
      const caseBy = new Map(readJSON(K_CASES, []).map((c) => [String(c.maBN || '').trim(), c]));
      const caseMa = new Set(cases.map((c) => String(c.maBN || '').trim()));
      const gotBy = new Map((rep0.pkItems || []).filter((p) => p.maBN).map((p) => [p.maBN, p]));
      gridCands = r.items.map((it) => {
        const c = caseBy.get(it.maBN), g = gotBy.get(it.maBN);
        const khoa = it.khoa || (g && g.khoa !== '—' ? g.khoa : '') || (c && c.tenKhoa) || '';
        return Object.assign(it, { khoa, status: gotBy.has(it.maBN) ? 'done' : caseMa.has(it.maBN) ? 'script' : 'new' });
      }).filter((it) => !it.khoa || inpatientKhoaKey(it.khoa)); // v1.5.0: khoa khác không tính
      const info = el('rp-grid-info');
      if (!r.rows) { info.textContent = '✖ Không thấy lưới danh sách BN (cần cột Mã BN) trên trang này.'; el('rp-grid-list').innerHTML = ''; el('rp-grid-read').style.display = 'none'; return; }
      info.textContent = `Lưới có ${r.rows} dòng → ${gridCands.length} BN nhập viện trong ca` +
        (r.outShift ? ` · bỏ ${r.outShift} BN ngoài giờ ca trực` : '') +
        (r.noTime ? ` · ${r.noTime} BN không đọc được giờ (vẫn liệt kê)` : '') +
        (r.hasXuTriCol ? '' : ' · ⚠ không thấy cột Xử trí, đang dò chữ "Nhập viện" trên cả dòng') +
        (gridCands.some((x) => !x.khoa) ? ' · Khoa của BN chưa rõ sẽ được đọc trên phiếu khi Đọc phiếu' : '');
      const box = el('rp-grid-list');
      box.innerHTML = '';
      gridCands.forEach((it, i) => {
        const row = document.createElement('label');
        row.className = 'hisad-rp-li';
        row.style.cursor = 'pointer';
        const tag = it.status === 'script' ? '<span class="hisad-badge hisad-b-warn" title="Lấy dữ liệu từ ca chạy qua script, không cần mở phiếu">mới · có ca script</span>'
          : it.status === 'done' ? '<span class="hisad-badge hisad-b-ok">đã đọc</span>' : '<span class="hisad-badge hisad-b-warn">mới</span>';
        row.innerHTML = `<span><input type="checkbox" data-i="${i}" ${it.status !== 'done' ? 'checked' : ''}> <b>${it.hoTen || it.maBN}</b> (${it.maBN}) · ${it.vaoVien ? new Date(it.vaoVien).toLocaleString('vi-VN') : 'không rõ giờ'} · <i>${it.khoa || 'chưa rõ khoa'}</i></span>${tag}`;
        box.appendChild(row);
      });
      el('rp-grid-read').style.display = gridCands.length ? '' : 'none';
      log(`🔎 Quét lưới: ${gridCands.length} BN nhập viện trong ca (${gridCands.filter((x) => x.status !== 'done').length} chưa đọc).`);
    };
    el('rp-grid-read').onclick = async () => {
      if (running) { notifyBusy(); return; }
      const picks = [...el('rp-grid-list').querySelectorAll('input[type=checkbox]:checked')].map((c) => gridCands[+c.dataset.i]).filter(Boolean);
      if (!picks.length) { alert('Chưa tick bệnh nhân nào.'); return; }
      running = true; stopFlag = false;
      const ctx = { sh: getReportShift() };
      let ok = 0, nApi = 0, nPop = 0, nScript = 0, hidden = false;
      const nameOf = (it) => `${it.hoTen || ''} (${it.maBN})`.trim();
      const savePk = (p, it) => {
        if (!inpatientKhoaKey(p.khoa) && !khoaUnknown(p.khoa)) log(`  ℹ ${p.hoTen || it.maBN} vào ${p.khoa} — không thuộc 4 khoa nội trú, không tính`);
        const rep1 = ensureShiftReport(getReportShift());
        rep1.pkItems = (rep1.pkItems || []).filter((x) => x.maBN !== p.maBN && x.id !== p.id);
        if (!p.readBy) p.readBy = getCurrentAuthorLabel(); // v1.3.0
        if (!p.khamBenhId && it.khamBenhId) p.khamBenhId = it.khamBenhId;   // 0.1.17: mã lượt khám để tra CLS
        if (!p.benhNhanId && it.benhNhanId) p.benhNhanId = it.benhNhanId;
        rep1.pkItems.push(p);
        saveShiftReport(rep1);
        it.status = 'done'; ok++;
        taiClsBC(p, true);   // 0.1.17: tải CLS ngay khi đọc phiếu (chỉ đọc, chạy nền)
      };
      try {
        const apiItems = [];
        for (const it of picks) {
          if (stopFlag) break;
          const cRef = it.status === 'script' ? shiftCases(getReportShift()).find((c) => String(c.maBN || '').trim() === it.maBN) : null;
          if (cRef) {
            const p = Object.assign(caseToReportPatient(cRef), { id: 'grid_' + it.maBN + '_' + (it.vaoVien || 'x'), fromGrid: true, maBN: it.maBN, vaoVien: it.vaoVien || caseTime(cRef), khoa: rpClean(cRef.tenKhoa) || '—', readVia: 'script' });
            p.readBy = cRef.createdBy || '';
            savePk(p, it); nScript++;
            log(`  ✔ ${p.hoTen} (${it.maBN}) · lấy từ ca chạy qua script · ${p.dx.join('; ') || 'chưa có chẩn đoán'}`);
            continue;
          }
          apiItems.push(it);
        }
        // 1) Đọc nhanh qua Phiếu khám vào viện, 3 BN cùng lúc, không mở popup
        const popupQ = [];
        if (apiItems.length && !stopFlag) {
          log(`⚡ Đọc nhanh ${apiItems.length} phiếu qua HIS (${FR_PARALLEL} BN cùng lúc, không mở popup)...`);
          await frPool(apiItems, FR_PARALLEL, async (it, i) => {
            const tag = `[${i + 1}/${apiItems.length}]`;
            try {
              const r = await readPhieuViaApi(it, ctx);
              savePk(r.p, it); nApi++;
              log(`  ✔ ${tag} ${r.p.hoTen} (${it.maBN}) · lấy qua Phiếu khám vào viện · ${r.p.khoa} (${r.khoaSrc}) · ${r.p.dx.join('; ') || 'chưa có chẩn đoán'}`);
              r.notes.forEach((n) => log(`  ⚠ ${r.p.hoTen}: ${n}`));
            } catch (e) {
              if (stopFlag) return;
              popupQ.push(it);
              log(`  ↪ ${tag} ${nameOf(it)}: ${e.message} → dự phòng: mở popup Khám bệnh/Xử trí`);
            }
          });
        }
        // 2) Dự phòng: mở popup Khám bệnh → Xử trí (như bản trước) cho BN không đọc nhanh được
        if (popupQ.length && !stopFlag) {
          log(`🪟 Mở popup cho ${popupQ.length} BN không đọc nhanh được...`);
          overlay.style.display = 'none'; hidden = true;
          for (const [i, it] of popupQ.entries()) {
            if (stopFlag) break;
            log(`📥 [${i + 1}/${popupQ.length}] Mở popup ${nameOf(it)}...`);
            try {
              const p = await readPhieuFromKhamPopup(it);
              p.readVia = 'popup';
              savePk(p, it); nPop++;
              log(`  ✔ ${p.hoTen} · lấy qua popup Khám bệnh/Xử trí · ${p.dx.join('; ') || 'chưa có chẩn đoán'}`);
            } catch (e) {
              if (stopFlag) break;
              log(`  ✖ ${it.maBN}: ${e.message}`);
            }
            await sleep(600);
          }
        }
      } finally {
        running = false;
        if (hidden) overlay.style.display = 'flex';
        openReportPanel({ noScan: true });
        el('rp-grid-scan').onclick();
        log(`✔ Đã đọc ${ok}/${picks.length} phiếu vào báo cáo: ${nApi} đọc nhanh qua HIS, ${nPop} qua popup${nScript ? `, ${nScript} từ ca chạy qua script` : ''}.`);
      }
    };

    // ===== v1.5.6: PHIÊN TRỰC TỰ CHỌN =====
    // v1.5.8: chữ đậm khoảng ca; bấm vào thì sửa ngay tại chỗ (4 ô nhỏ gõ chữ), ✓/Enter lưu, Esc bỏ
    const SESS_IDS = ['rp-s-start-t', 'rp-s-start-d', 'rp-s-end-t', 'rp-s-end-d'];
    const sessEditing = () => !!el('rp-s-edit') && el('rp-s-edit').style.display === 'inline';
    function fillSessionInputs(sh) {
      if (!el('rp-s-start-t') || sessEditing()) return;
      el('rp-s-start-t').value = fmtHM(sh.start); el('rp-s-start-d').value = fmtDMY(sh.start);
      el('rp-s-end-t').value = fmtHM(sh.end); el('rp-s-end-d').value = fmtDMY(sh.end);
    }
    // giờ 24 giờ: 17:00, 17h00, 1700, 17
    function parseHM(v) {
      const m = /^\s*(\d{1,2})\s*[:hH.]?\s*(\d{2})?\s*$/.exec(String(v || ''));
      if (!m) return null;
      const h = +m[1], mi = m[2] === undefined ? 0 : +m[2];
      return h <= 23 && mi <= 59 ? { h, mi } : null;
    }
    // ngày: 20/12/2026, 20-12-2026, 20.12.2026, 20122026
    function parseDMYText(v) {
      const t = String(v || '').trim();
      const m = /^(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{4})$/.exec(t) || /^(\d{2})(\d{2})(\d{4})$/.exec(t);
      if (!m) return null;
      const d = new Date(+m[3], +m[2] - 1, +m[1]);
      return d.getFullYear() === +m[3] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[1] ? d : null;
    }
    const markBad = (id, bad) => { const n = el(id); if (n) n.classList.toggle('hisad-bad', !!bad); };
    const sessMsg = (t) => { const msg = el('rp-s-msg'); msg.textContent = t || ''; msg.style.color = t ? '#c62828' : ''; };
    const readSessInput = (dId, tId) => {
      const d = parseDMYText(el(dId).value), t = parseHM(el(tId).value);
      markBad(tId, !t); markBad(dId, !d);
      if (!d || !t) return null;
      el(tId).value = `${pad2(t.h)}:${pad2(t.mi)}`;
      el(dId).value = fmtDMY(d);
      return new Date(d.getFullYear(), d.getMonth(), d.getDate(), t.h, t.mi, 0, 0);
    };
    function openSessEdit() {
      fillSessionInputs(getReportShift());
      SESS_IDS.forEach((id) => markBad(id, false));
      sessMsg('');
      el('rp-s-view').style.display = 'none';
      el('rp-s-edit').style.display = 'inline';
      el('rp-s-start-t').focus();
      try { el('rp-s-start-t').select(); } catch (_) {}
    }
    function closeSessEdit() {
      el('rp-s-edit').style.display = 'none';
      el('rp-s-view').style.display = '';
      SESS_IDS.forEach((id) => markBad(id, false));
      fillSessionInputs(getReportShift());
    }
    function applySession(startD, endD, auto) {
      if (rpPending) flushReportFields(); // lưu ô đang nhập vào phiên cũ trước khi đổi
      if (!auto) {
        if (!startD || !endD) { sessMsg('⚠ Giờ dạng 17:00, ngày dạng 20/12/2026.'); return false; }
        if (endD <= startD) { markBad('rp-s-end-t', true); markBad('rp-s-end-d', true); sessMsg('⚠ Kết thúc phải sau bắt đầu.'); return false; }
        if (endD - startD > 72 * 3600 * 1000) { markBad('rp-s-end-d', true); sessMsg('⚠ Phiên trực dài quá 3 ngày.'); return false; }
        writeJSON(K_RP_SESSION, { start: startD.getTime(), end: endD.getTime(), autoKey: autoReportShift().key });
      } else writeJSON(K_RP_SESSION, null);
      sessMsg('');
      closeSessEdit();
      const sh = getReportShift();
      gridCands = [];
      el('rp-grid-list').innerHTML = '';
      el('rp-grid-read').style.display = 'none';
      renderCases();
      log(`📅 Phiên trực: ${sh.label}`);
      try { if (!running && mainGridRows().length) el('rp-grid-scan').onclick(); } catch (_) {}
      return true;
    }
    const commitSess = () => applySession(readSessInput('rp-s-start-d', 'rp-s-start-t'), readSessInput('rp-s-end-d', 'rp-s-end-t'), false);
    el('rp-s-view').onclick = openSessEdit;
    el('rp-s-ok').onclick = commitSess;
    el('rp-s-auto').onclick = () => applySession(null, null, true);
    SESS_IDS.forEach((id) => {
      el(id).onkeydown = (e) => {
        if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); commitSess(); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); sessMsg(''); closeSessEdit(); }
      };
    });
    // đổi ngày bắt đầu → ngày kết thúc tự thành hôm sau (vẫn sửa được)
    el('rp-s-start-d').onchange = () => {
      const d = parseDMYText(el('rp-s-start-d').value);
      markBad('rp-s-start-d', !d);
      if (d) { el('rp-s-start-d').value = fmtDMY(d); el('rp-s-end-d').value = fmtDMY(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)); markBad('rp-s-end-d', false); }
    };
    ['rp-s-start-t', 'rp-s-end-t'].forEach((id) => { el(id).onchange = () => { const t = parseHM(el(id).value); markBad(id, !t); if (t) el(id).value = `${pad2(t.h)}:${pad2(t.mi)}`; }; });

    // ===== v1.5.6: NHẬP LỊCH TRỰC (PDF) → ĐIỀN SẴN THÀNH PHẦN TRỰC =====
    function lichMonthKey(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`; }
    function renderLichStatus() {
      if (!el('rp-lich-info')) return;
      const sh = getReportShift();
      const all = readJSON(K_RP_LICH, {}) || {};
      const m = all[lichMonthKey(sh.start)];
      const box = el('rp-lich-info');
      el('rp-lich-view').style.display = m ? '' : 'none';
      if (!m) { box.textContent = `Chưa nhập lịch trực tháng ${pad2(sh.start.getMonth() + 1)}/${sh.start.getFullYear()}.`; box.style.color = ''; return; }
      const row = m.days[sh.start.getDate()];
      box.textContent = `Lịch tháng ${pad2(m.month)}/${m.year} (${Object.keys(m.days).length} ngày) · ` +
        (row ? `điền theo dòng ngày ${pad2(sh.start.getDate())}` : `⚠ lịch không có dòng ngày ${pad2(sh.start.getDate())}`);
      box.style.color = row ? '' : '#c62828';
    }
    function showLichSummary(mk) {
      const all = readJSON(K_RP_LICH, {}) || {};
      const m = all[mk];
      if (!m) return;
      const old = document.getElementById('hisad-lich-dlg');
      if (old) old.remove();
      const used = {};
      Object.entries(LICH_TO_ROLE).forEach(([role, col]) => { used[col] = (RP_ROLES.find((r) => r[1] === role) || [''])[0]; });
      const cols = LICH_COLS.slice(1);
      const nDays = new Date(m.year, m.month, 0).getDate();
      const sh = getReportShift();
      const curDay = lichMonthKey(sh.start) === mk ? sh.start.getDate() : 0;
      const dlg = document.createElement('div');
      dlg.id = 'hisad-lich-dlg';
      dlg.style.cssText = 'position:fixed;inset:0;z-index:2147482900;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:10px;box-sizing:border-box;';
      const head = cols.map(([k, lb]) => `<th style="padding:3px 5px;border:1px solid #90a4ae;background:${used[k] ? '#0d47a1' : '#eceff1'};color:${used[k] ? '#fff' : '#263238'};font-size:11px;">${rpEsc(lb)}${used[k] ? `<div style="font-weight:normal;color:#ffe082;">→ ${rpEsc(used[k])}</div>` : ''}</th>`).join('');
      let body = '';
      for (let d = 1; d <= nDays; d++) {
        const r = m.days[d];
        const bg = d === curDay ? '#fff8e1' : (d % 2 ? '#fff' : '#f5f7f8');
        body += `<tr style="background:${bg};"><td style="padding:2px 5px;border:1px solid #cfd8dc;font-weight:bold;">${d}</td>` +
          (r ? cols.map(([k]) => `<td style="padding:2px 5px;border:1px solid #cfd8dc;white-space:nowrap;">${rpEsc(r[k] || '')}</td>`).join('')
            : `<td colspan="${cols.length}" style="padding:2px 5px;border:1px solid #cfd8dc;color:#c62828;">không đọc được dòng ngày này</td>`) + '</tr>';
      }
      dlg.innerHTML = `
        <div style="background:#fff;max-width:98vw;max-height:94vh;border-radius:8px;display:flex;flex-direction:column;overflow:hidden;font:12px Arial,sans-serif;color:#222;box-shadow:0 8px 28px rgba(0,0,0,.4);">
          <div style="background:#0d47a1;color:#fff;padding:8px 12px;display:flex;justify-content:space-between;align-items:center;gap:12px;">
            <b>📅 Lịch trực tháng ${pad2(m.month)}/${m.year} — kiểm tra tên đã vào đúng cột chưa</b>
            <button id="hisad-lich-close" class="hisad-btn hisad-btn-sm hisad-btn-light">✖ Đóng</button>
          </div>
          <div style="padding:6px 12px;font-size:11px;color:#546e7a;">Cột xanh đậm là cột dùng để điền sẵn Thành phần trực. Trực các khoa không lấy từ lịch.${(m.warn || []).length ? ` <span style="color:#c62828;">⚠ ${rpEsc(m.warn.join('; '))}</span>` : ''}${curDay ? ' Dòng vàng là ngày của phiên trực đang chọn.' : ''}</div>
          <div style="overflow:auto;padding:0 12px 12px;"><table style="border-collapse:collapse;">
            <thead><tr><th style="padding:3px 5px;border:1px solid #90a4ae;background:#eceff1;font-size:11px;">Ngày</th>${head}</tr></thead><tbody>${body}</tbody></table></div>
        </div>`;
      document.body.appendChild(dlg);
      dlg.querySelector('#hisad-lich-close').onclick = () => dlg.remove();
      dlg.onclick = (e) => { if (e.target === dlg) dlg.remove(); };
    }
    el('rp-lich-btn').onclick = () => { el('rp-lich-file').value = ''; el('rp-lich-file').click(); };
    el('rp-lich-view').onclick = () => showLichSummary(lichMonthKey(getReportShift().start));
    el('rp-lich-file').onchange = async () => {
      const f = el('rp-lich-file').files && el('rp-lich-file').files[0];
      if (!f) return;
      const info = el('rp-lich-info');
      info.textContent = '⏳ Đang đọc lịch trực...'; info.style.color = '';
      try {
        const r = await readLichPdf(f);
        const nDays = Object.keys(r.days).length;
        if (!nDays) throw new Error('không thấy bảng lịch trực (dòng ngày 1–31) trong file');
        if (!r.month || !r.year) {
          const sh = getReportShift();
          const ans = prompt('Không đọc được tháng, năm trên lịch. Nhập tháng/năm của lịch (vd 12/2026):', `${pad2(sh.start.getMonth() + 1)}/${sh.start.getFullYear()}`);
          const mm = /^\s*(\d{1,2})\s*\/\s*(\d{4})\s*$/.exec(ans || '');
          if (!mm || +mm[1] < 1 || +mm[1] > 12) throw new Error('chưa có tháng/năm của lịch');
          r.month = +mm[1]; r.year = +mm[2];
        }
        const all = readJSON(K_RP_LICH, {}) || {};
        const mk = `${r.year}-${pad2(r.month)}`;
        all[mk] = { month: r.month, year: r.year, fileName: f.name, importedAt: Date.now(), days: r.days, warn: r.warn };
        Object.keys(all).sort().reverse().slice(3).forEach((k) => { delete all[k]; }); // giữ 3 tháng gần nhất
        writeJSON(K_RP_LICH, all);
        log(`📅 Đã nhập lịch trực tháng ${pad2(r.month)}/${r.year}: ${nDays} ngày${r.warn.length ? ' · ⚠ ' + r.warn.join('; ') : ''}`);
        renderCases();
        showLichSummary(mk);
      } catch (e) {
        info.textContent = '✖ Không đọc được lịch trực: ' + e.message; info.style.color = '#c62828';
        log('✖ Không đọc được lịch trực: ' + e.message);
      }
    };

    // v1.3.0: xuất PowerPoint cho 1 ca trực (ca hiện tại, hoặc ca trước khi được nhắc)
    async function exportShiftPptx(sh, isCurrent) {
      try {
        clearTimeout(rpSaveTimer);
        if (isCurrent) {
          // Lưu ngay các ô đang nhập
          const rep0 = ensureShiftReport(sh);
          RP_ROLES.forEach(([, key]) => { rep0.thanhPhan[key] = el('rp-tp-' + key).value.trim(); rememberRoleName(key, rep0.thanhPhan[key]); });
          RP_HIENCO.forEach(([, key]) => { rep0.hienCo[key] = el('rp-hc-' + key).value.trim(); });
          rep0.soChuyenTuyen = el('rp-ct-count').value.trim();
          rep0.soTuVong = el('rp-tv-count').value.trim();
          saveShiftReport(rep0);
        }
        // Máy đã đăng nhập: đồng bộ trước để lấy đủ dữ liệu các máy
        if (canSync()) {
          log('☁ Đồng bộ dữ liệu các máy trước khi xuất...');
          const sr = await syncNow('manual');
          if (!sr.ok && !confirm(`Chưa đồng bộ được với Google Sheet (${sr.msg || 'lỗi mạng'}).\nVẫn xuất báo cáo bằng dữ liệu đang có trên máy này?`)) return false;
        }
        const rep = ensureShiftReport(sh);
        const pk = shiftAdmitItems(rep).map((p) => Object.assign({ dx: [], vitals: {} }, p, { vaoVien: p.vaoVien ? new Date(p.vaoVien) : null, clsTxt: clsChoSlide(p.id) }));   // 0.1.17: CLS
        const nUnk = shiftUnknownKhoaItems(rep).length;
        if (nUnk && !confirm(`Còn ${nUnk} BN nhập viện chưa rõ khoa nên chưa được tính.\nVẫn xuất PowerPoint?`)) return false;
        const num = (v) => { const n = parseInt(v, 10); return isNaN(n) || n < 0 ? 0 : n; };
        const rp = {
          shift: sh,
          thanhPhan: rep.thanhPhan,
          hienCo: { hscc: num(rep.hienCo.hscc), tn: num(rep.hienCo.tn), nhi: num(rep.hienCo.nhi), noi: num(rep.hienCo.noi), dongy: num(rep.hienCo.dongy) },
          soChuyenTuyen: Math.min(num(rep.soChuyenTuyen), 50),
          soTuVong: Math.min(num(rep.soTuVong), 50),
          patients: pk
        };
        log(`📊 Đang tạo file PowerPoint giao ban (ca ${sh.label})...`);
        const name = await exportGiaoBanPptx(rp);
        markShiftExported(sh.key, Date.now());
        log(`✔ Đã xuất ${name} (${rp.patients.length} BN nhập viện${rp.soTuVong ? `, ${rp.soTuVong} slide tử vong` : ''}${rp.soChuyenTuyen ? `, ${rp.soChuyenTuyen} slide chuyển viện` : ''}).`);
        renderCases();
        return true;
      } catch (e) {
        log('✖ Lỗi xuất PowerPoint: ' + e.message);
        alert('✖ Lỗi xuất PowerPoint:\n' + e.message);
        return false;
      }
    }
    el('rp-export').onclick = () => exportShiftPptx(getReportShift(), true);

    // --- v1.3.0: Nhắc xuất PowerPoint ca trực trước ---
    function prevShiftOf(sh) { return getReportShift(new Date(sh.start.getTime() - 60 * 1000)); }
    function markShiftExported(key, val) {
      const all = readJSON(K_RP_EXPORTED, {}) || {};
      all[key] = val;
      Object.keys(all).sort().reverse().slice(40).forEach((k) => { delete all[k]; });
      writeJSON(K_RP_EXPORTED, all);
    }
    function checkPrevShiftExport() {
      const prev = prevShiftOf(getReportShift());
      const done = (readJSON(K_RP_EXPORTED, {}) || {})[prev.key];
      const repP = ensureShiftReport(prev);
      const n = shiftAdmitItems(repP).length;
      const show = !done && n > 0;
      el('rp-prev-warn').style.display = show ? 'block' : 'none';
      el('hisad-rp-badge').style.display = show ? '' : 'none';
      if (show) el('rp-prev-text').textContent = `⚠ Ca trực trước (${prev.label}) có ${n} BN nhập viện nhưng máy này chưa xuất PowerPoint.`;
    }
    el('rp-prev-export').onclick = () => exportShiftPptx(prevShiftOf(getReportShift()), false);
    el('rp-prev-skip').onclick = () => { markShiftExported(prevShiftOf(getReportShift()).key, 'skip'); checkPrevShiftExport(); };

    // --- v1.3.0: Gợi ý tên ở Thành phần trực ---
    function rememberRoleName(key, val) {
      const v = rpClean(val);
      if (!v) return;
      const all = readJSON(K_RP_NAMES, {}) || {};
      const cur = (all[key] || []).filter((x) => rpKey(x) !== rpKey(v));
      cur.unshift(v);
      all[key] = cur.slice(0, 15);
      writeJSON(K_RP_NAMES, all);
    }
    function fillNameLists() {
      const all = readJSON(K_RP_NAMES, {}) || {};
      const sh = getReportShift();
      RP_ROLES.forEach(([, key]) => {
        const dl = el('rp-dl-' + key);
        if (!dl) return;
        // v1.5.6: tên của cột đó trong lịch trực cả tháng, rồi tới tên đã nhập trước đây
        const col = LICH_TO_ROLE[key];
        const names = uniqList((col ? lichNamesForShift(sh, col) : []).concat(all[key] || []));
        dl.innerHTML = names.map((v) => `<option value="${rpEsc(v)}"></option>`).join('');
      });
      renderLichStatus();
    }

    window.__hisadOnSynced = () => { try { renderLines(); renderCases(); } catch (_) {} };

    // --- Các nút dòng việc & chạy ---
    el('hisad-ln-new').onclick = () => {
      const a = getLines();
      const ten = (prompt('Tên nhiệm vụ mới:', '') || '').trim();
      if (!ten) return;
      const kieu = Number(el('hisad-f-kieu').value) || 10;
      const l = { no: nextNo(a), name: ten, kieu, data: { lyDoVaoVien: 'Khám bệnh ngoại trú' }, cls: [] };
      a.push(l); saveLines(a);
      selectLine(l.no);
      log(`+ Đã tạo nhiệm vụ "${ten}" (kiểu ${kieu}) – điền nội dung ở khung giữa rồi bấm 💾 Lưu vào nhiệm vụ.`);
    };

    el('hisad-save-mau').onclick = () => {
      const a = getLines();
      const i = a.findIndex((l) => l.no === selLineNo);
      if (i < 0) { alert('Chưa chọn nhiệm vụ nào ở cột xanh. Bấm "➕ Lưu thành nhiệm vụ mới" để tạo nhiệm vụ mới.'); return; }
      const ten = el('f-tenmau').value.trim();
      if (!ten) { alert('Hãy nhập tên nhiệm vụ ở ô dưới trước khi lưu.'); el('f-tenmau').focus(); return; }
      a[i].name = ten;
      a[i].kieu = Number(el('hisad-f-kieu').value) || a[i].kieu;
      a[i].data = extractTemplateData();
      a[i].cls = getClsTicks();
      saveLines(a);
      renderLines();
      log(`💾 Đã lưu dòng "${ten}".`);
    };

    el('hisad-save-as-mau').onclick = () => {
      const ten = (prompt('Tên cho nhiệm vụ mới:', el('f-tenmau').value.trim() || '') || '').trim();
      if (!ten) return;
      const a = getLines();
      const l = { no: nextNo(a), name: ten, kieu: Number(el('hisad-f-kieu').value) || 10, data: extractTemplateData(), cls: getClsTicks() };
      const i = a.findIndex((x) => x.no === selLineNo);
      a.splice(i >= 0 ? i + 1 : a.length, 0, l);
      saveLines(a);
      selLineNo = l.no;
      writeJSON(K_UI, { lineNo: selLineNo });
      el('f-tenmau').value = ten;
      renderLines();
      log(`➕ Đã tạo nhiệm vụ mới "${ten}".`);
    };

    el('hisad-clear-cases').onclick = () => {
      if (!confirm('Xóa TOÀN BỘ danh sách ca đã lưu trên MÁY NÀY?')) return;
      const all = readJSON(K_CASES, []);
      const hid = readJSON(K_CASE_HIDE, []);
      all.forEach((c) => { const id = caseIdOf(c); if (!hid.includes(id)) hid.push(id); });
      writeJSON(K_CASE_HIDE, hid.slice(-1000));
      writeJSON(K_CASES, []);
      writeJSON(K_LAST_LOCAL, '');
      renderCases();
      log('🗑 Đã xóa danh sách ca trên máy này.');
    };

    // Kiểm tra số trước khi chạy (giống P105: chống gõ nhầm; HA theo tuổi như BVĐK nhưng chỉ cảnh báo)
    function validateLineRun(f, info, ageYears) {
      const isNum = (v) => /^\d+(\.\d+)?$/.test(String(v || '').trim().replace(',', '.'));
      if (info.kham) {
        const rules = [['Mạch', f.mach, 20, 260], ['Nhiệt độ', f.nhietDo, 33, 43], ['Nhịp thở', f.nhipTho, 5, 100], ['SpO2', f.spo2, 40, 100],
          ['Cân nặng', f.canNang, 0.5, 300], ['Chiều cao', f.chieuCao, 30, 250], ['HA trên', f.haHigh, 40, 300], ['HA dưới', f.haLow, 20, 200]];
        for (const [label, raw, min, max] of rules) {
          const v = String(raw || '').trim().replace(',', '.');
          if (!v) continue;
          if (!isNum(v) || Number(v) < min || Number(v) > max) return `"${label}" không hợp lệ (cần số từ ${min} đến ${max}).`;
        }
        const hh = String(f.haHigh || '').trim(), hl = String(f.haLow || '').trim();
        if (!!hh !== !!hl) return 'Huyết áp phải nhập đủ cả trên và dưới, hoặc để trống cả hai.';
        if (hh && hl && Number(hh) <= Number(hl)) return 'Huyết áp trên phải lớn hơn huyết áp dưới.';
      }
      if (info.icdBatBuoc && !String(f.icdChinh || '').trim()) return 'Kiểu chạy này cần mã Bệnh chính (ICD).';
      if (info.canQT && !String(f.quaTrinhBenhLy || '').trim()) return 'Chưa có Quá trình bệnh lý ở khung giữa.';   // 0.1.20 (44)
      if (info.cls && !getClsTicks().length) return 'Chưa tick dịch vụ CLS nào ở mục 🧪 Chỉ định CLS.';
      return '';
    }

    let runConfirmed = false;   // hỏi xác nhận tên BN + tên dòng ở lần chạy đầu tiên của phiên
    // 0.1.17: dùng chung cho ▶ Bắt Đầu và 3 nút đỏ; o.khongBN = cho chạy khi chưa chọn BN (kiểu 7), o.hoiTen = luôn hỏi tên BN (kiểu 5)
    function chayDong(o) {
      o = o || {};
      const E = HAD.engine;
      if (!E) { alert('Bộ máy nhiệm vụ chưa sẵn sàng – tải lại trang.'); return; }
      const line = curLine();
      if (!line) { alert('Chọn 1 nhiệm vụ ở cột xanh trước.'); return; }
      const kieu = o.kieu || Number(el('hisad-f-kieu').value) || line.kieu;   // 0.1.21: o.kieu = kiểu chạy thay (16)
      const name = (el('f-tenmau').value.trim() || line.name) + (o.kieu === 16 ? ' + Kết thúc khám' : '');
      if (E.isPaused()) {   // đang tạm dừng: ▶ = chạy tiếp đúng dòng đang chạy
        const r = E.run(line.no, { name, popups: [] }, []);
        if (r === 'resume') overlay.style.display = 'none';
        else alert('Đang tạm dừng ở nhiệm vụ khác – bấm ▶ ở đúng nhiệm vụ đó, F9 hoặc bấm nhanh Ctrl để chạy tiếp.');
        return;
      }
      if (E.isRunning()) { alert('Đang chạy một nhiệm vụ – chờ xong hoặc bấm ⏹ Dừng.'); return; }
      const p = readSelectedPatientFromGrid();
      if (!p.maBN && !o.khongBN) { alert('Chưa chọn bệnh nhân trên lưới HIS – bấm 1 BN ở cột đỏ.'); return; }
      if (p.maBN && HAD.cur && HAD.cur.maBN && p.maBN !== HAD.cur.maBN) {
        alert(`Lưới HIS đang chọn ${p.hoTen || ''} (${p.maBN}), khác BN ở cột đỏ (${HAD.cur.hoTen} – ${HAD.cur.maBN}).\nBấm lại BN ở cột đỏ rồi chạy.`);
        return;
      }
      const form = getFormData();
      const info = E.kieuInfo(kieu);
      if (o.kieu === 16 && coPopupKham()) { info.canQT = false; info.kham = false; }   // 0.1.21: popup đang mở → không điền lại, không cần khung giữa
      const ageYears = calcEffectiveAgeYears(el('hisad-p-tuoi').value, el('hisad-p-dvt').value);
      const bad = validateLineRun(form, info, ageYears);
      if (bad) { alert('✖ Chưa thể chạy:\n' + bad); return; }
      if (o.hoiTen) {
        if (!confirm(`✔ Kết thúc khám cho bệnh nhân ${p.hoTen || ''} (${p.maBN})?`)) return;
      } else if (!runConfirmed) {
        if (!confirm(`Bắt đầu nhiệm vụ «${name}»` + (p.maBN ? ` cho bệnh nhân ${p.hoTen || ''} (${p.maBN})` : ' (chưa chọn bệnh nhân)') + '?\n\n(Chỉ hỏi ở lần chạy đầu tiên của phiên này.)')) return;
        runConfirmed = true;
      }
      let prof;
      try { prof = E.build({ name, kieu }, form); } catch (e) { alert('✖ ' + e.message); return; }
      const cur = HAD.cur || {};
      prof.bn = p.maBN ? { maBN: p.maBN, hoTen: p.hoTen || cur.hoTen || '', khamBenhId: p.khamBenhId || cur.khamBenhId || '', tiepNhanId: cur.tiepNhanId || '' } : null;   // 0.1.1: B0
      const r = E.run(line.no, prof, info.cls ? getClsTicks() : []);
      if (r === 'run') { overlay.style.display = 'none'; rbStart(name, (prof.bn && prof.bn.hoTen) || p.maBN, line.no); log(`▶ Chạy "${name}"` + (p.maBN ? ` cho ${p.hoTen || p.maBN}` : '')); }
      else if (r === 'lock') alert('🔒 Nhiệm vụ này đang bị khoá chéo (75 giây kể từ lần chạy nhiệm vụ khác trong nhóm) – xem số giây còn lại ở cột xanh.');
      else if (r === 'busy') alert('Đang chạy một nhiệm vụ – chờ xong hoặc bấm ⏹ Dừng.');
    }
    el('hisad-run').onclick = () => chayDong();
    el('hisad-stop').onclick = () => { if (HAD.engine) HAD.engine.stop(); };
    el('hisad-eng-cfg').onclick = (e) => { e.stopPropagation(); if (HAD.engine) HAD.engine.openMenu(e.currentTarget); };
    // =====================================================================
    // ===== 0.1.17: NÚT NHANH 3D (29–31), NHẬP VIỆN (35), CHUYỂN TUYẾN (36), IN CLS (37), KHUNG ĐEN THU NHỎ (33)
    // =====================================================================
    // Việc đang bận (bộ máy nhiệm vụ, hoặc việc riêng của bảng: nhập viện / chuyển tuyến / Báo Cáo Trực)
    function dangBan() {
      const E = HAD.engine;
      if (E && E.isPaused()) return 'Đang tạm dừng một nhiệm vụ – bấm ▶ chạy tiếp hoặc ⏹ Dừng trước.';
      if (E && E.isRunning()) return 'Đang chạy một nhiệm vụ – chờ xong hoặc bấm ⏹ Dừng.';
      if (running) return 'Đang chạy một việc khác (nhập viện / chuyển tuyến / đọc phiếu Báo Cáo Trực) – chờ xong.';
      return '';
    }
    // BN đang chọn trên lưới HIS phải trùng BN ở cột đỏ (không hỏi gì thêm)
    function bnKhop() {
      const p = readSelectedPatientFromGrid();
      if (!p.maBN) { alert('Chưa chọn bệnh nhân trên lưới HIS – bấm 1 BN ở cột đỏ.'); return null; }
      if (HAD.cur && HAD.cur.maBN && p.maBN !== HAD.cur.maBN) {
        alert(`Lưới HIS đang chọn ${p.hoTen || ''} (${p.maBN}), khác BN ở cột đỏ (${HAD.cur.hoTen} – ${HAD.cur.maBN}).\nBấm lại BN ở cột đỏ rồi bấm nút.`);
        return null;
      }
      return p;
    }
    // Ô nổi 3D kiểu 'tool': bảng thu nhỏ, bạn làm trên HIS, bấm ô nổi về bảng (không huỷ gì)
    function rbTool(tieuDe, bn, hint) {
      rb.mode = 'tool'; rb.tTitle = tieuDe; rb.name = ''; rb.bn = bn || ''; rb.step = ''; rb.err = ''; rb.hint = hint || ''; rb.no = 0; rb.a = false;
      overlay.style.display = 'none';
      rbVe();
    }

    // ----- 29: 3 nút đỏ – chạy ngay nhiệm vụ đầu tiên có kiểu đó ở cột xanh -----
    function chayNhanh(kieu) {
      if (!HAD.engine) { alert('Bộ máy nhiệm vụ chưa sẵn sàng – tải lại trang.'); return; }
      const ban = dangBan(); if (ban) { alert(ban); return; }
      if (kieu === 5) {   // 0.1.21 (46): đang chọn dòng kiểu 15 → nối Kết thúc khám sau Quá trình bệnh lý
        const cl = curLine(), kCl = cl ? (Number(el('hisad-f-kieu').value) || Number(cl.kieu)) : 0;
        if (kCl === 15) { if (HAD._cheDo) HAD._cheDo(false); chayDong({ hoiTen: true, kieu: 16 }); return; }
      }
      const line = getLines().find((l) => Number(l.kieu) === kieu);
      if (!line) { alert(`Chưa có nhiệm vụ nào ở cột xanh dùng «${kieuOf(kieu).ten}».\nTạo 1 nhiệm vụ kiểu ${kieu} trước.`); return; }
      if (line.no !== selLineNo) selectLine(line.no);
      if (HAD._cheDo) HAD._cheDo(false);   // 0.1.19 (40)
      chayDong({ khongBN: kieu === 7, hoiTen: kieu === 5 });
    }

    // ----- 30–31: 2 nút vàng – mở thẳng Thuốc / Dịch vụ trên HIS -----
    async function moToolbar(loai) {
      const ban = dangBan(); if (ban) { alert(ban); return; }
      if (coPopupKham()) { alert('Popup Khám / Phiếu KB đang mở trên HIS – đóng popup trước rồi bấm lại.'); return; }
      const p = bnKhop(); if (!p) return;
      const sel = loai === 'thuoc' ? '#toolbarIdbtndrug' : '#toolbarIdbtnService';
      const nut = qsVisible(sel) || qs(sel);
      if (!nut) { alert(`Không thấy nút ${loai === 'thuoc' ? '"Thuốc"' : '"Dịch vụ"'} (${sel}) trên thanh công cụ HIS.`); return; }
      rbTool(loai === 'thuoc' ? '💊 Đang kê thuốc' : '🧪 Đang chỉ định dịch vụ', p.hoTen || p.maBN, 'Làm xong trên HIS thì bấm vào ô để về bảng');
      log(`▶ ${loai === 'thuoc' ? 'Mở Thuốc' : 'Mở Dịch vụ'} cho ${p.hoTen || p.maBN}`);
      clickEl(nut);
      if (loai !== 'thuoc') return;
      let a = null;
      for (let t0 = Date.now(); Date.now() - t0 < 5000 && !a; await sleep(100)) a = qsVisible('#toolbarIddrug_khothuoc > a');
      a = a || qs('#toolbarIddrug_khothuoc > a');
      if (a) { clickEl(a); log('  ✔ Đã bấm "Tạo đơn thuốc từ kho"'); }
      else { rb.step = '⚠ Không thấy mục "Tạo đơn thuốc từ kho" – bạn tự chọn trong menu Thuốc'; rbVe(); }
    }

    // ----- 37: 🖨 XN / 🖨 CĐHA ở khung nâu – chỉ mở thẻ trên HIS để bạn tự in -----
    HAD.inCLS = (kind) => {
      const ban = dangBan(); if (ban) { alert(ban); return; }
      if (coPopupKham()) { alert('Popup Khám / Phiếu KB đang mở trên HIS – đóng popup trước rồi bấm lại.'); return; }
      const p = bnKhop(); if (!p) return;
      const sel = kind === 'cdha' ? '#tabCDHATab' : '#tabXetNghiemTab';
      const the = qsVisible(sel) || qs(sel);
      if (!the) { alert(`Không thấy thẻ ${kind === 'cdha' ? '"CĐHA"' : '"Xét nghiệm"'} (${sel}) trên trang HIS.`); return; }
      rbTool(kind === 'cdha' ? '🖨 In kết quả CĐHA' : '🖨 In kết quả Xét nghiệm', p.hoTen || p.maBN, 'Chọn phiếu và in trên HIS, xong thì bấm vào ô để về bảng');
      log(`▶ Mở thẻ ${kind === 'cdha' ? 'CĐHA' : 'Xét nghiệm'} trên HIS cho ${p.hoTen || p.maBN}`);
      clickEl(the);
    };

    // ----- 35–36: chạy 1 việc Xử trí (điền khung giữa → Xử trí → Phiếu KB), DỪNG trước Ký số -----
    // 0.1.20 (44b): popup Khám đang mở đúng Mã BN → tài liệu popup (để giữ phần sửa tay), không thì null
    function khamMoDungBN(maBN) {
      try {
        const f = findPopup(KHAM_SPEC), d = f && frameDoc(f);
        if (!d || !d.body || !maBN) return null;
        const ma = ((d.querySelector('#txtMABENHNHAN') || {}).value || '').trim();
        return ma === maBN && (d.querySelector('#btnXutri') || d.querySelector('#txtCHANDOANBANDAU')) ? d : null;
      } catch (_) { return null; }
    }
    async function chayXuTri(ten, viec) {
      const ban = dangBan(); if (ban) { alert(ban); return; }
      const pGiu = readSelectedPatientFromGrid(), dGiu = khamMoDungBN(pGiu && pGiu.maBN);
      if (!dGiu && el('hisad-modal').classList.contains('che-xem')) { alert('Đang ở chế độ xem: chọn nhiệm vụ ở cột xanh (hoặc bấm ✎ Nhập) để có nội dung khung giữa, rồi bấm lại.'); return; }
      const p = bnKhop(); if (!p) return;
      const form = getFormData();
      const giu = !!(dGiu && p.maBN === pGiu.maBN);
      if (giu) {   // 0.1.20 (44b): lấy lý do vào viện trong popup (khung giữa có thể trống)
        form._giuKham = true;
        const ld = ((dGiu.querySelector('#txtLYDOVAOVIEN') || {}).value || '').trim();
        if (ld) form.lyDoVaoVien = ld;
      } else {
        const ageYears = calcEffectiveAgeYears(el('hisad-p-tuoi').value, el('hisad-p-dvt').value);
        const bad = validateLineRun(form, { kham: true, icdBatBuoc: true }, ageYears);
        if (bad) { alert('✖ Chưa thể chạy:\n' + bad); return; }
        if (!String(form.lyDoVaoVien || '').trim()) { alert('✖ Chưa thể chạy:\nChưa có Lý do vào viện ở khung giữa.'); return; }
      }
      running = true; stopFlag = false; HAD._xtHuy = false;
      overlay.style.display = 'none';
      rbStart(ten, p.hoTen || p.maBN, 0);
      rb.a = true; rb.hint = 'Bấm vào ô: HUỶ & về bảng'; rbVe();
      const buoc = (m) => { log(m); rb.step = String(m).trim(); rbVe(); };
      try {
        const kq = await viec(form, p, buoc);
        stopAutoConfirm();
        const r = typeof kq === 'string' ? { msg: kq } : kq;
        log('✔ ' + r.msg);
        if (r.warn) { rb.mode = 'err'; rb.err = r.warn; rb.hint = r.msg + ' · bấm vào ô để về bảng'; }
        else { rb.mode = 'ok'; rb.step = r.msg; rb.hint = 'Kiểm tra trên HIS rồi tự bấm "Ký số & lưu" · bấm vào ô để về bảng'; }
        rbVe();
      } catch (e) {
        stopAutoConfirm();
        if (HAD._xtHuy) { log('⛔ Đã huỷ ' + ten); return; }
        const m = '✖ ' + ten + ': ' + ((e && e.message) || e);
        log(m);
        rb.mode = 'err'; rb.err = m; rb.hint = ''; rbVe();
      } finally {
        stopAutoConfirm();
        running = false; rb.a = false;
      }
    }
    const danhDauNut = (b) => { try { b.style.outline = '3px solid #ff1744'; b.style.boxShadow = '0 0 0 5px rgba(255,23,68,.35)'; b.scrollIntoView({ block: 'center' }); } catch (_) {} };

    // Mở popup Khám (đúng Mã BN), điền khung giữa, ICD, Hỏi bệnh, tiền sử → bấm Xử trí → trả về tài liệu Phiếu KB
    async function xuTriMoKham(form, p, buoc) {
      let prevDoc = null, prevMa = '';
      try {
        const old = findPopups(KHAM_SPEC).pop();
        if (old && old.contentDocument) { prevDoc = old.contentDocument; prevMa = ((prevDoc.querySelector('#txtMABENHNHAN') || {}).value || '').trim(); }
      } catch (_) {}
      startAutoConfirm();   // bấm Đồng ý các hộp HIS trong lúc mở và điền (tắt trước Ký số)
      let khamFrame = findPopup(KHAM_SPEC);
      if (!khamFrame) {
        const btnExam = await waitUntil(() => qs('#toolbarIdbtnExam'), 10000, 'nút Khám bệnh (#toolbarIdbtnExam)');
        buoc('▶ Mở popup Khám bệnh…');
        clickEl(btnExam);
        khamFrame = await waitUntil(() => findPopup(KHAM_SPEC), 15000, 'popup Khám bệnh (NGT02K002)');
      } else buoc(form._giuKham ? '▶ Popup Khám đang mở đúng BN – giữ nguyên nội dung đang có' : '▶ Popup Khám bệnh đang mở sẵn');
      const tWait = Date.now();
      const khamDoc = await waitUntil(() => {
        const f = findPopup(KHAM_SPEC) || khamFrame;
        const d = frameDoc(f);
        if (!d || d.readyState !== 'complete' || !d.body) return null;
        const ma = ((d.querySelector('#txtMABENHNHAN') || {}).value || '').trim();
        if (!ma) return null;
        if (form._giuKham || d !== prevDoc || ma !== prevMa || Date.now() - tWait > 5000) {
          if (d.querySelector('#txtCHANDOANBANDAU') || d.querySelector('#btnXutri')) return d;
        }
        return null;
      }, 20000, 'nội dung popup Khám bệnh');
      await sleep(450);
      const maPop = ((khamDoc.querySelector('#txtMABENHNHAN') || {}).value || '').trim();
      if (maPop !== p.maBN) throw new Error(`Popup Khám đang mở BN mã ${maPop}, khác BN đang chọn ${p.hoTen || ''} (${p.maBN}) – đã dừng, chưa điền gì`);
      if (!form._giuKham) {   // 0.1.20 (44b): popup mở sẵn đúng BN → không điền lại
      buoc('▶ Điền khám bệnh cho ' + (p.hoTen || p.maBN));
      const fillPairs = [
        ['#txtKHAMBENH_TOANTHAN', form.khamToanThan], ['#txtKHAMBENH_BOPHAN', form.khamBoPhan], ['#txtCHANDOANBANDAU', form.chanDoanBanDau],
        ['#txtKHAMBENH_MACH', form.mach], ['#txtKHAMBENH_NHIETDO', form.nhietDo], ['#txtKHAMBENH_NHIPTHO', form.nhipTho],
        ['#txtKHAMBENH_SPO2', form.spo2], ['#txtKHAMBENH_CANNANG', form.canNang],
      ];
      if (String(form.haHigh || '').trim() && String(form.haLow || '').trim()) fillPairs.push(['#txtKHAMBENH_HUYETAP_HIGH', form.haHigh], ['#txtKHAMBENH_HUYETAP_LOW', form.haLow]);
      for (const [sel, val] of fillPairs) {
        if (stopFlag) throw new Error('Đã dừng');
        const e = khamDoc.querySelector(sel);
        if (!e) { log(`  ⚠ Không thấy ô ${sel}`); continue; }
        e.focus(); setValue(e, String(val == null ? '' : val).replace(',', '.')); e.style.outline = '2px solid #ff9800';
      }
      await fillIcdMain(khamDoc, form.icdChinh);
      if (String(form.icdPhu || '').trim()) await fillIcdSecondary(khamDoc, form.icdPhu);
      await sleep(600);   // HIS có thể ghi đè sau khi nhận ICD → kiểm tra lại
      for (const [sel, val] of fillPairs) {
        const e = khamDoc.querySelector(sel), want = String(val == null ? '' : val).replace(',', '.');
        if (e && e.value !== want) { log(`  ↻ ${sel} bị HIS đổi thành "${e.value}", điền lại`); setValue(e, want); }
      }
      const tabHB = await waitUntil(() => khamDoc.querySelector('#liHoiBenh > a') || byText(['hỏi bệnh'], khamDoc, 'a, li'), 8000, 'tab Hỏi bệnh');
      clickEl(tabHB);
      await sleep(300);
      const elLyDo = await waitUntil(() => khamDoc.querySelector('#txtLYDOVAOVIEN'), 8000, '#txtLYDOVAOVIEN');
      setValue(elLyDo, form.lyDoVaoVien); elLyDo.style.outline = '2px solid #ff9800';
      const elQT = await waitUntil(() => khamDoc.querySelector('#txtQUATRINHBENHLY'), 8000, '#txtQUATRINHBENHLY');
      setValue(elQT, form.quaTrinhBenhLy); elQT.style.outline = '2px solid #ff9800';
      [['tienSuBanThan', ['#txtTIENSUBENH_BANTHAN', '#txtTIENSUBANTHAN', '#txtTIENSU_BANTHAN', '#txtTIENSUBENHBANTHAN', 'textarea[id*="BANTHAN" i]'], ['bản thân', '+bản thân'], 'Tiền sử bản thân'],
       ['tienSuGiaDinh', ['#txtTIENSUBENH_GIADINH', '#txtTIENSUGIADINH', '#txtTIENSU_GIADINH', '#txtTIENSUBENHGIADINH', 'textarea[id*="GIADINH" i]'], ['gia đình', '+gia đình'], 'Tiền sử gia đình']]
        .forEach(([k, sels, nhan, ten]) => {
          if (!String(form[k] || '').trim()) return;
          const e = findFieldBySelectorsOrLabel(khamDoc, sels, nhan, 'textarea, input');
          if (e) { setValue(e, form[k]); e.style.outline = '2px solid #ff9800'; log(`  ✔ Đã điền ${ten}`); } else log(`  ⚠ Không thấy ô ${ten} trong tab Hỏi bệnh`);
        });
      } else log('  ✔ Giữ nguyên nội dung popup Khám (không điền lại từ khung giữa)');
      await sleep(300);
      const prevKB = snapshotPopupDocs(PHIEU_KB_SPEC);
      const btnXutri = await waitUntil(() => khamDoc.querySelector('#btnXutri') || byText(['xử trí'], khamDoc, 'button, a'), 10000, 'nút Xử trí (#btnXutri)');
      buoc('▶ Bấm Xử trí…');
      clickEl(btnXutri);
      const kbDoc = await waitFreshPopupDoc(PHIEU_KB_SPEC, null, prevKB, (d) => d.querySelector('#cboXUTRIKHAMBENHID'), 25000, 'popup Phiếu khám bệnh (NGT02K005)', 4000);
      await sleep(500);
      return kbDoc;
    }
    // Lãnh đạo khoa / viện: người đầu tiên trong danh sách
    async function chonLanhDao(kbDoc, batBuoc) {
      for (const [id, ten] of [['#cboLANHDAOKHOAID', 'Lãnh đạo khoa'], ['#cboLANHDAOVIENID', 'Lãnh đạo viện']]) {
        try { await pickSelect(kbDoc, id, '', [], true, 6000, ten); } catch (e) { if (batBuoc) throw new Error(ten + ': danh sách trống, không có người để chọn'); log('  ⚠ ' + ten + ': ' + e.message); }
      }
    }

    // 35: 4 nút nhập viện (luồng nhập viện BVĐK Lạng Giang 1.5.8), dừng trước "Ký số & lưu"
    function nhapVien(khoaId) {
      const goc = { k_hscc: 'Khoa Hồi Sức cấp cứu - chống độc', k_noi: 'Khoa Nội', k_nhi: 'Khoa Nhi', k_ngoai: 'Khoa Truyền Nhiễm' };
      const khoa = (readJSON(K_KHOA, []) || []).find((k) => k.id === khoaId) || { id: khoaId, tenKhoa: goc[khoaId] };
      const maKhoa = KHOA_CODES[khoaId] || khoa.maKhoa || '';
      return chayXuTri('🏥 Nhập viện ' + khoa.tenKhoa, async (form, p, buoc) => {
        const kbDoc = await xuTriMoKham(form, p, buoc);
        buoc('▶ Điền Phiếu khám bệnh: Nhập viện ' + khoa.tenKhoa);
        const elPP = kbDoc.querySelector('#txtKHAMBENH_PPDIEUTRI');
        if (elPP) { setValue(elPP, 'Nhập viện'); elPP.style.outline = '2px solid #ff9800'; }
        const elLyDoNT = findFieldBySelectorsOrLabel(kbDoc, ['#txtLYDOVAONOITRU', '#txtLYDOVAOVIEN', '#txtLYDO_VAONOITRU', 'textarea[id*="LYDO" i]'], ['lý do vào nội trú'], 'textarea, input');
        if (elLyDoNT) { setValue(elLyDoNT, form.lyDoVaoVien); elLyDoNT.style.outline = '2px solid #ff9800'; }
        try {
          await pickSelect(kbDoc, () => findFieldBySelectorsOrLabel(kbDoc, ['#cboKETQUADIEUTRIID', '#cboKETQUADIEUTRI', 'select[id*="KETQUA" i]'], ['kết quả điều trị'], 'select'),
            '3', ['không thay đổi', '3 - không thay đổi', '3-không thay đổi'], false, 8000, 'Kết quả điều trị');
        } catch (e) { log('  ⚠ ' + e.message); }
        await pickSelect(kbDoc, '#cboXUTRIKHAMBENHID', '6', ['6-nhập viện', '6 - nhập viện', 'nhập viện'], false, 10000, 'Xử trí (Nhập viện)');
        await sleep(700);
        const timKhoa = () => {
          for (const id of ['#cboKHOA', '#cboKHOACHUYENDENID', '#cboKHOANHAPVIENID', '#cboKHOADIEUTRIID', '#cboKHOANOITRUID', '#cboKHOAID', '#cboPHONGKHOAID']) {
            const s = kbDoc.querySelector(id); if (s && visible(s)) return s;
          }
          return [...kbDoc.querySelectorAll('select')].find((s) => {
            if (!visible(s)) return false;
            const id = (s.id || '').toUpperCase();
            if (/LANHDAO|XUTRI|DOITUONG|TUYEN|KETQUA/.test(id)) return false;
            return id.includes('KHOA') || [...s.options].some((o) => stripVN(o.textContent).includes('khoa '));
          }) || null;
        };
        const opt = await pickSelect(kbDoc, timKhoa, maKhoa, [khoa.tenKhoa], false, 10000, `Khoa nhập viện (${khoa.tenKhoa})`);
        if (!khoaNameMatches(opt.textContent, khoa.tenKhoa)) {
          throw new Error(`Ô Khoa nhập viện chọn ra "${opt.textContent.trim()}" (mã ${opt.value}) – không khớp "${khoa.tenKhoa}". Đã dừng, bạn kiểm tra lại ô Khoa`);
        }
        await chonLanhDao(kbDoc, false);
        await sleep(300);
        stopAutoConfirm();
        const nut = findFieldBySelectorsOrLabel(kbDoc, ['#btnKySoLuu', '#btnKyLuu', '#btnLuuKySo', '#btnKySoVaLuu', '#btnLuuVaKySo', '#btnSaveCA', '#btnKyCa'], [], 'button, a')
          || byText(['ký số & lưu', 'ký số và lưu', 'ký & lưu'], kbDoc, 'button, a');
        if (nut) danhDauNut(nut);
        return `Đã điền Nhập viện ${khoa.tenKhoa} – DỪNG trước "Ký số & lưu"` + (nut ? '' : ' (không thấy nút Ký số & lưu)');
      });
    }

    // 36: 5 nút chuyển tuyến (luồng chuyen-tuyen 1.1.2), dừng trước "Ký số & lưu"
    const CT_BV = [
      { ten: 'BV Đa Khoa', ma: '24011', day: 'Bệnh viện Đa khoa Bắc Ninh số 1', mau: '#1565c0' },
      { ten: 'BV Ung Bướu', ma: '24279', day: 'Bệnh viện Ung Bướu Bắc Ninh', mau: '#6a1b9a' },
      { ten: 'BV Nội Tiết', ma: '24023', day: 'Bệnh viện Nội tiết Bắc Ninh', mau: '#2e7d32' },
      { ten: 'BV Sản Nhi', ma: '24022', day: 'Bệnh viện Sản - Nhi Bắc Ninh số 1', mau: '#c2185b' },
      { ten: 'BV Phổi', ma: '24254', day: 'Bệnh viện Phổi Bắc Ninh số 1', mau: '#e65100' },
    ];
    const ctBoDau = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
    const ctGon = (s) => ctBoDau(s).replace(/[^a-z0-9]+/g, ' ').replace(/\bbenh vien\b/g, 'bv').replace(/\s+/g, ' ').trim();
    async function ctCho(fn, ms, buocMs = 250) {
      const het = Date.now() + ms;
      for (;;) {
        if (stopFlag) throw new Error('Đã dừng theo yêu cầu');
        const v = fn(); if (v) return v;
        if (Date.now() > het) return null;
        await sleep(buocMs);
      }
    }
    const ctLay = (doc, id) => { const e = doc.getElementById(id); if (!e) throw new Error('không thấy ô #' + id); return e; };
    const ctGT = (doc, id) => { const e = doc.getElementById(id); return e ? String(e.value == null ? '' : e.value).trim() : ''; };
    function ctPhim(doc, e, key, code) {
      let $ = null;
      try { $ = doc.defaultView.jQuery; } catch (_) {}
      if ($) { try { ['keydown', 'keypress', 'keyup'].forEach((t) => $(e).trigger($.Event(t, { keyCode: code, which: code, key }))); return; } catch (_) {} }
      ['keydown', 'keypress', 'keyup'].forEach((t) => e.dispatchEvent(new doc.defaultView.KeyboardEvent(t, { key, code: key, keyCode: code, which: code, bubbles: true, cancelable: true })));
    }
    function ctDocBV(d) {
      const c = d.getElementById('cboCHUYENVIENDEN'), o = c && c.options && c.options[c.selectedIndex];
      return { ma: ctGT(d, 'txtMABENHVIENCHUYENDEN'), maChon: ctGT(d, 'hidMABENHVIENCHUYENDEN'), id: ctGT(d, 'hidBENHVIENID'), ten: o ? o.text.trim() : '', maTen: o ? String(o.value).trim() : '', diaChi: ctGT(d, 'txtDIACHIBV') };
    }
    const ctDungBV = (d, bv) => { const t = ctDocBV(d); return t.ma === bv.ma && t.maChon === bv.ma && t.maTen === bv.ma && !!t.id && t.id !== '0' && !!t.ten; };
    function ctXoaBV(d) {
      ['txtMABENHVIENCHUYENDEN', 'hidMABENHVIENCHUYENDEN', 'hidBENHVIENID', 'txtMACHUYENVIEN', 'txtDIACHIBV'].forEach((id) => { const e = d.getElementById(id); if (e) e.value = ''; });
      const c = d.getElementById('cboCHUYENVIENDEN'); if (c) c.selectedIndex = -1;
    }
    function ctTimDong(d, ma, ten) {
      const $ = d.defaultView.jQuery, ra = [];
      d.querySelectorAll('.cg-autocomplete, .combogrid, [class*="cg-menu"], .ui-autocomplete').forEach((m) => {
        if (!visible(m)) return;
        m.querySelectorAll('*').forEach((o) => {
          if (o.children.length || (o.textContent || '').trim() !== ma || !visible(o)) return;
          const dong = o.closest('.cg-colItem, .cg-menu-item, .ui-menu-item, li, tr') || o.parentElement;
          if (ra.some((x) => x.dong === dong)) return;
          let it = null;
          try { for (let e = dong; $ && e && e !== m && !it; e = e.parentElement) it = $(e).data('item.combogrid') || null; } catch (_) {}
          if (it && it.BENHVIENKCBBD != null && String(it.BENHVIENKCBBD).trim() !== ma) return;
          ra.push({ o, dong });
        });
      });
      return ra.find((x) => ctGon(x.dong.textContent).includes(ctGon(ten))) || ra[0] || null;
    }
    async function ctChonBV(d, bv, buoc) {
      const oMa = ctLay(d, 'txtMABENHVIENCHUYENDEN');
      ['hidMABENHVIENCHUYENDEN', 'hidBENHVIENID', 'cboCHUYENVIENDEN', 'txtDIACHIBV'].forEach((id) => ctLay(d, id));
      let thayDong = false;
      for (let lan = 1; lan <= 3; lan++) {
        buoc('▶ Nhập mã ' + bv.ma + ' – ' + bv.day + (lan > 1 ? ' (thử lại ' + (lan - 1) + '/2)' : '') + '…');
        if (lan > 1) { ctPhim(d, oMa, 'Escape', 27); await sleep(400); }
        ctXoaBV(d);
        oMa.focus(); oMa.value = bv.ma;
        oMa.dispatchEvent(new d.defaultView.Event('input', { bubbles: true }));
        const so = bv.ma.slice(-1);
        ctPhim(d, oMa, so, 48 + +so);
        if (lan > 1) {
          await sleep(600);
          try { const $ = d.defaultView.jQuery; if ($ && $.fn.combogrid && !ctTimDong(d, bv.ma, bv.day)) $(oMa).combogrid('search', bv.ma); } catch (_) {}
        }
        let truoc = null, tu = 0;
        const x = await ctCho(() => {
          if (ctDungBV(d, bv)) return 'xong';
          const r = ctTimDong(d, bv.ma, bv.day);
          if (!r) { truoc = null; return null; }
          if (r.dong !== truoc) { truoc = r.dong; tu = Date.now(); return null; }
          return Date.now() - tu >= 300 ? r : null;
        }, 8000, 100);
        if (!x) continue;
        if (x !== 'xong') {
          thayDong = true;
          const W = d.defaultView;
          ['mouseover', 'mousemove', 'mousedown', 'mouseup', 'click'].forEach((t) => x.o.dispatchEvent(new W.MouseEvent(t, { bubbles: true, cancelable: true, view: W })));
        }
        if (await ctCho(() => ctDungBV(d, bv), 2500, 100)) { await sleep(300); if (ctDungBV(d, bv)) return ctDocBV(d); }
      }
      const t = ctDocBV(d);
      ctXoaBV(d);
      throw new Error(thayDong ? 'HIS chưa nhận đúng mã ' + bv.ma + ' (đang nhận: ' + (t.maChon || 'trống') + ') – CHƯA Ký số, hãy tự chọn bệnh viện'
        : 'không thấy mã ' + bv.ma + ' trong danh sách bệnh viện của HIS – CHƯA Ký số');
    }
    function chuyenTuyen(i) {
      const khac = i === 'khac';   // 0.1.20 (45): Viện Khác – không nhập mã bệnh viện, bạn tự chọn
      const bv = khac ? { ten: 'Viện Khác' } : CT_BV[i];
      if (!bv) return;
      return chayXuTri('🚑 Chuyển tuyến ' + bv.ten, async (form, p, buoc) => {
        const kbDoc = await xuTriMoKham(form, p, buoc);
        buoc('▶ Điền Phiếu khám bệnh: Chuyển tuyến');
        setValue(ctLay(kbDoc, 'txtKHAMBENH_PPDIEUTRI'), 'Chuyển tuyến');
        await chonLanhDao(kbDoc, true);
        const xt = ctLay(kbDoc, 'cboXUTRIKHAMBENHID'), ops = [...xt.options];
        const o = ops.find((x) => x.value === '7') || ops[4];
        if (!o) throw new Error('#cboXUTRIKHAMBENHID: không có lựa chọn chuyển viện');
        if (!/chuyen/.test(ctBoDau(o.text))) throw new Error('Xử trí sẽ chọn là "' + o.text.trim() + '", không phải chuyển viện – đã dừng');
        const XT_SPEC = { id: 'dlgXuTriifmView' };
        const prevXT = snapshotPopupDocs(XT_SPEC);
        setValue(xt, o.value);
        log('  ✔ chọn Xử trí: "' + o.text.trim() + '"');
        buoc('▶ Chờ popup Thông tin chuyển viện…');
        const dXT = await waitFreshPopupDoc(XT_SPEC, null, prevXT, (d) => d.querySelector('#txtQUATRINHBENHLY'), 20000, 'popup Thông tin chuyển viện', 4000);
        await sleep(1000);
        buoc('▶ Điền Thông tin chuyển viện…');
        setValue(ctLay(dXT, 'txtDAUHIEULAMSANG'), ctLay(dXT, 'txtQUATRINHBENHLY').value);
        ['txtTENDICHVUKT', 'txtTHUOC', 'txtHUONGDIEUTRI'].forEach((id) => setValue(ctLay(dXT, id), 'Chuyển tuyến'));
        const rad = ctLay(dXT, 'radCHUYEN1NAM_CO');
        if (!rad.checked) rad.click();
        const oGio = ctLay(dXT, 'txtTHOIGIANCHUYENVIEN');
        const m = String(oGio.value || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
        const goc = m ? new Date(+m[3], m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0)) : new Date();
        const g = new Date(goc.getTime() + 10 * 60000), p2 = (n) => String(n).padStart(2, '0');
        setValue(oGio, `${p2(g.getDate())}/${p2(g.getMonth() + 1)}/${g.getFullYear()} ${p2(g.getHours())}:${p2(g.getMinutes())}:${p2(g.getSeconds())}`);
        if (khac) {
          ctXoaBV(dXT);
          stopAutoConfirm();
          const oMa = dXT.getElementById('txtMABENHVIENCHUYENDEN');
          if (oMa) { danhDauNut(oMa); try { oMa.focus(); } catch (_) {} }
          const nutK = dXT.getElementById('btnKyCa');
          if (nutK) { nutK.style.outline = '3px solid #ff1744'; }
          return 'Đã điền chuyển tuyến – CHỌN BỆNH VIỆN CHUYỂN ĐẾN ở ô viền đỏ, rồi tự bấm "Ký số & lưu"';
        }
        const kq = await ctChonBV(dXT, bv, buoc);
        if (!kq.diaChi) throw new Error('HIS không có địa chỉ của ' + kq.ten + ' – CHƯA Ký số, hãy nhập địa chỉ rồi tự ký');
        stopAutoConfirm();
        const nut = dXT.getElementById('btnKyCa');
        if (nut) danhDauNut(nut);
        const msg = `Đã điền chuyển tuyến ${kq.ten} (mã ${kq.maChon}) – DỪNG trước "Ký số & lưu"`;
        if (ctGon(kq.ten) !== ctGon(bv.day)) return { msg, warn: `⚠ TÊN BỆNH VIỆN KHÁC NÚT ĐÃ BẤM: HIS nhận «${kq.ten}», nút là «${bv.day}» – kiểm tra kỹ trước khi ký` };
        return msg;
      });
    }

    // Trạng thái các nút 3D: mờ khi đang chạy / khoá chéo
    function ve3D() {
      const E = HAD.engine, ban = !!dangBan();
      let lines = [];
      try { lines = getLines(); } catch (_) {}
      overlay.querySelectorAll('.hisad-qbar [data-qk]').forEach((b) => {
        const k = Number(b.dataset.qk), l = lines.find((x) => Number(x.kieu) === k);
        const left = l && E && E.lockLeft ? E.lockLeft(l.no) : 0;
        b.disabled = ban || !l || left > 0;
        b.title = !l ? `Chưa có nhiệm vụ kiểu ${k} ở cột xanh` : left > 0 ? `🔒 Khoá chéo còn ${Math.ceil(left / 1000)} giây` : `Chạy ngay nhiệm vụ «${l.name}»` + (k === 5 ? ' (hỏi xác nhận tên BN)' : '');
      });
      overlay.querySelectorAll('#hisad-q-thuoc, #hisad-q-dv, #hisad-xt .hisad-3d').forEach((b) => { b.disabled = ban; });
    }
    overlay.querySelectorAll('.hisad-qbar [data-qk]').forEach((b) => { b.onclick = () => chayNhanh(Number(b.dataset.qk)); });
    el('hisad-q-thuoc').onclick = () => moToolbar('thuoc');
    el('hisad-q-dv').onclick = () => moToolbar('dv');
    overlay.querySelectorAll('#hisad-xt [data-nv]').forEach((b) => { b.onclick = () => nhapVien(b.dataset.nv); });
    overlay.querySelectorAll('#hisad-xt [data-ct]').forEach((b) => { b.onclick = () => chuyenTuyen(b.dataset.ct === 'khac' ? 'khac' : Number(b.dataset.ct)); });
    HAD.on('engine', () => ve3D());
    setInterval(() => { if (overlay.style.display === 'flex') ve3D(); }, 1000);
    ve3D();

    // ----- 0.1.18 (39): khung giữa chế độ xem khi chưa chọn nhiệm vụ; nút 👁 Xem / ✎ Nhập đổi tay tới khi đổi nhiệm vụ -----
    (function () {
      // 0.1.19 (40): bấm tên BN → xem; bấm nhiệm vụ / nút đỏ → nhập; bỏ chọn nhiệm vụ → xem
      const modal = el('hisad-modal'), tgl = el('hisad-xem-tgl');
      let xem = !selLineNo || !!HAD.cur, selCu = selLineNo;
      const ve = () => {
        if (selLineNo !== selCu) { selCu = selLineNo; xem = !selLineNo; }
        modal.classList.toggle('che-xem', xem);
        tgl.textContent = xem ? '✎ Nhập' : '👁 Xem';
        tgl.title = xem ? 'Về bố cục nhập (khám bệnh, tick CLS, chân bảng)' : 'Chế độ xem: khung vàng QLBA và khung nâu CLS chiếm cả khung giữa';
      };
      tgl.onclick = () => { xem = !xem; ve(); };
      HAD._cheDo = (v) => { selCu = selLineNo; xem = !!v; ve(); };
      el('hisad-ln-list').addEventListener('click', () => setTimeout(() => { if (selLineNo) HAD._cheDo(false); }, 0));
      HAD.on('bn', () => HAD._cheDo(true));
      HAD.on('bnClear', () => HAD._cheDo(true));
      HAD.on('open', () => { if (HAD.cur) HAD._cheDo(true); });
      setInterval(ve, 300);
      ve();
    })();

    // ----- 33: khung đen thu nhỏ (nhớ lựa chọn) -----
    (function () {
      const K_BLK = 'hisad.blk.gon.v1';
      const body = el('hisad-mbody'), strip = el('hisad-blk-strip'), tgl = el('hisad-blk-tgl');
      const veStrip = () => {
        const t = document.getElementById('hak-title');
        const s = t ? String(t.textContent || '').trim() : '';
        strip.textContent = s || '🕵️ Kiểm Tra Lỗi';
        strip.classList.toggle('loi', /\(\d+\s*lỗi\)/.test(s) || /cảnh báo/.test(s));
      };
      function datGon(g) {
        body.classList.toggle('blk-gon', g);
        GM_setValue(K_BLK, g ? '1' : '');
        tgl.textContent = g ? '◂' : '▸';
        tgl.title = g ? 'Mở lại khung Kiểm tra lỗi' : 'Thu nhỏ khung Kiểm tra lỗi (chỗ trống hiện nút Nhập viện / Chuyển tuyến)';
        el('hisad-blk-ttl').textContent = g ? '' : '🕵️ Kiểm tra lỗi';
        veStrip();
      }
      tgl.onclick = () => datGon(!body.classList.contains('blk-gon'));
      strip.onclick = () => datGon(false);
      setInterval(() => { if (body.classList.contains('blk-gon') && overlay.style.display === 'flex') veStrip(); }, 1000);
      datGon(GM_getValue(K_BLK, '') === '1');
    })();

    // ----- CLS trong Báo Cáo Trực: lưu trên máy (không gửi Sheet), theo mã phiếu BN trong ca -----
    function clsDoc() { return readJSON('hisad.rp.cls.v1', {}) || {}; }
    function clsDang() { return HAD._clsDang || (HAD._clsDang = new Set()); }
    function clsGhi(pid, v) {
      const a = clsDoc(), het = Date.now() - 14 * 864e5;
      Object.keys(a).forEach((k) => { if (!a[k] || (a[k].at || 0) < het) delete a[k]; });
      if (v) a[pid] = v; else delete a[pid];
      writeJSON('hisad.rp.cls.v1', a);
    }
    function clsIdsTuLuoi(maBN) {
      try {
        const r = mainGridRows().find((x) => rowCellsByDesc(x).some((c) => /_MABENHNHAN$|_MABN$/.test(c.key) && c.text === maBN));
        if (!r) return null;
        const cells = rowCellsByDesc(r);
        return { kb: rowHiddenId(r, cells, 'KHAMBENHID'), bn: rowHiddenId(r, cells, 'BENHNHANID') };
      } catch (_) { return null; }
    }
    async function taiClsBC(p, nhanh) {
      if (typeof HAD.clsBaoCao !== 'function' || clsDang().has(p.id)) return;
      let kb = p.khamBenhId, bnid = p.benhNhanId;
      if (!kb || !bnid) {
        const x = clsIdsTuLuoi(p.maBN);
        if (x && x.kb && x.bn) { kb = x.kb; bnid = x.bn; }
        else { if (!nhanh) alert(`Không lấy được mã lượt khám của ${p.hoTen || p.maBN} – BN này không có trên lưới HIS đang hiện.`); return; }
      }
      const cu = clsDoc()[p.id] || {};
      clsDang().add(p.id); renderCases();
      try {
        const r = await HAD.clsBaoCao({ kb, bn: bnid });
        clsGhi(p.id, { at: Date.now(), ds: r.ds, n: r.soPhieu, loi: r.loi || [], bo: cu.bo || [] });
        log(`🧪 CLS ${p.hoTen || p.maBN}: ${r.ds.length} kết quả đưa lên (${r.soPhieu} phiếu)`);
      } catch (e) {
        clsGhi(p.id, { at: Date.now(), ds: cu.ds || [], n: cu.n || 0, loi: [String((e && e.message) || e)], bo: cu.bo || [] });
        log(`  ⚠ CLS ${p.hoTen || p.maBN}: ${(e && e.message) || e}`);
      } finally { clsDang().delete(p.id); renderCases(); }
    }
    function clsBo(pid, k, bo) {
      const a = clsDoc(), c = a[pid]; if (!c) return;
      const s = new Set(c.bo || []);
      if (bo) s.add(k); else s.delete(k);
      c.bo = [...s]; a[pid] = c; writeJSON('hisad.rp.cls.v1', a);
      renderCases();
    }
    function clsChu(d) { return d.loai === 'XN' ? `${d.ten} ${d.kq}${d.dv ? ' ' + d.dv : ''}${d.co ? ' ' + d.co : ''}` : `${d.ten}: ${d.kq}`; }
    function clsChoSlide(pid) {
      const c = clsDoc()[pid]; if (!c || !Array.isArray(c.ds)) return [];
      const bo = new Set(c.bo || []);
      return c.ds.filter((d) => !bo.has(d.k)).map((d) => ({ t: clsChu(d), red: d.loai === 'XN' && !!d.co }));
    }
    function veClsBC(box, p) {
      box.innerHTML = '';
      const c = clsDoc()[p.id];
      const dong = (html, st) => { const d = document.createElement('div'); d.style.cssText = st || ''; d.innerHTML = html; box.appendChild(d); return d; };
      if (clsDang().has(p.id)) { dong('🧪 ⏳ đang tải CLS lượt vào viện…', 'color:#8d6e63;font-size:11px;'); return; }
      if (!c) { dong('🧪 CLS: chưa tải – bấm 🔄 CLS', 'color:#90a4ae;font-size:11px;'); return; }
      const bo = new Set(c.bo || []), con = (c.ds || []).filter((d) => !bo.has(d.k));
      dong(`🧪 <b>CLS</b> · ${con.length}/${(c.ds || []).length} đưa vào PowerPoint` + (c.loi && c.loi.length ? ` · <span style="color:#c62828;">⚠ ${rpEsc(c.loi.join(' · '))}</span>` : '')
        + (!(c.ds || []).length ? ' · <span style="color:#78909c;">không có kết quả bất thường / kết luận CĐHA</span>' : ''), 'font-size:11px;color:#5d4037;margin-top:3px;');
      (c.ds || []).forEach((d) => {
        const bi = bo.has(d.k);
        const r = dong('', `display:flex;align-items:flex-start;gap:5px;font-size:11px;padding:1px 0 1px 8px;${bi ? 'opacity:.45;text-decoration:line-through;' : ''}`);
        const t = document.createElement('span');
        t.style.cssText = 'flex:1;min-width:0;' + (d.loai === 'XN' && d.co ? 'color:#c62828;font-weight:bold;' : '');
        t.textContent = (d.loai === 'XN' ? '• ' : '🩻 ') + clsChu(d);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'hisad-btn hisad-btn-sm hisad-btn-light';
        b.style.cssText = 'padding:0 5px;font-size:10px;text-decoration:none;';
        b.textContent = bi ? '↩' : '✖';
        b.title = bi ? 'Đưa lại vào PowerPoint' : 'Bỏ kết quả này khỏi PowerPoint';
        b.onclick = (e) => { e.stopPropagation(); clsBo(p.id, d.k, !bi); };
        r.append(t, b);
      });
    }

    // 0.1.5: Tài khoản CA (GM 'hisad.ca.user.v1', nhớ lâu) + Mật khẩu CA (sessionStorage SS_CA_PWD, hết phiên trình duyệt là xoá)
    (function () {
      const u = el('hisad-ca-user'), pw = el('hisad-ca-pwd'), st = el('hisad-ca-st');
      const ve = () => {
        const cu = String(GM_getValue('hisad.ca.user.v1', '') || ''), cp = getCaPassword();
        st.textContent = cu && cp ? '✔ đã có tài khoản & mật khẩu' : cu ? '⚠ chưa có mật khẩu' : cp ? '⚠ chưa có tài khoản' : '(chưa nhập)';
        st.style.color = cu && cp ? '#2e7d32' : '#e65100';
      };
      u.value = String(GM_getValue('hisad.ca.user.v1', '') || getCaUsername() || '');
      pw.value = getCaPassword();
      u.addEventListener('change', () => { const v = u.value.trim(); u.value = v; GM_setValue('hisad.ca.user.v1', v); setCaUsername(v); ve(); log('🔐 Tài khoản CA: ' + (v ? 'đã lưu' : 'đã xoá')); });
      pw.addEventListener('change', () => { setCaPassword(pw.value); ve(); log('🔐 Mật khẩu CA: ' + (pw.value ? 'đã lưu (tới khi đóng trình duyệt)' : 'đã xoá')); });
      el('hisad-ca-eye').onclick = () => { pw.type = pw.type === 'password' ? 'text' : 'password'; };
      el('hisad-ca-clr').onclick = () => { if (!confirm('Xoá tài khoản và mật khẩu CA đã nhập?')) return; u.value = ''; pw.value = ''; GM_setValue('hisad.ca.user.v1', ''); setCaUsername(''); setCaPassword(''); ve(); log('🔐 Đã xoá tài khoản & mật khẩu CA'); };
      HAD.on('open', () => { if (document.activeElement !== pw) pw.value = getCaPassword(); ve(); });
      ve();
    })();

    // Trạng thái bộ máy → cột xanh, chân bảng, thanh nổi
    function renderRunState() {
      const s = engState;
      const txt = s.st === 'run' ? `⏳ Đang chạy: ${s.name}` : s.st === 'pause' ? `⏸ Tạm dừng: ${s.name} – bấm ▶, ${s.key} để chạy tiếp`
        : s.st === 'ok' ? `✔ Xong: ${s.name}` : s.st === 'err' ? `✖ Dừng/lỗi: ${s.name} – xem dòng log` : '';
      const col = { run: '#2e7d32', pause: '#e65100', ok: '#1b5e20', err: '#c62828' }[s.st] || '#37474f';   // 0.1.1
      [el('hisad-run-state'), fab.querySelector('#hisad-fab-state')].forEach((b) => { if (b) { b.textContent = txt; b.style.color = col === '#37474f' ? '' : (b.id === 'hisad-fab-state' ? '#ffe082' : col); } });
      el('hisad-run').textContent = s.st === 'pause' ? '▶ Chạy tiếp' : '▶ Bắt Đầu';
    }
    HAD.on('engine', (s) => {
      const prev = engState.st;
      engState = s;
      rbEngine(s, prev);   // 0.1.1: ô nổi
      renderLines();
      renderRunState();
      // chạy xong (✔) → nạp lại nội dung gốc của dòng, tránh dùng nhầm số đã sửa cho BN sau
      if (s.st === 'ok' && prev !== 'ok' && s.idx === selLineNo) { const l = curLine(); if (l) loadTemplateToForm(l); }
      // 0.1.8: lượt chạy vừa kết thúc (xong / lỗi / huỷ) → khi popup khám đóng hết thì đọc lại trạng thái BN (tối đa 20 phút)
      if ((prev === 'run' || prev === 'pause') && ['ok', 'err', 'idle'].includes(s.st) && HAD.cur) choKT = { until: Date.now() + 20 * 60 * 1000 };
    });
    // 0.1.6: sau B0 KHÔNG tải lại khung đỏ (giữ HIS ở thẻ Đang khám, danh sách cột đỏ vẫn là thẻ Tất cả)
    HAD.on('elog', (m) => {
      rbLog(m);
      const st = document.getElementById('hisad-mini-status');
      if (st) st.textContent = m;
      const lg = document.getElementById('hisad-log-line');
      if (lg) lg.textContent = m;
    });

    // Tự động lấy thông tin BN mỗi khi bấm chọn dòng bệnh nhân ngoài HIS
    let lastAutoMaBN = '';
    const bindRowAutoSync = (doc) => {
      if (!doc || doc.__hisadRowBound) return;
      doc.__hisadRowBound = true;
      doc.addEventListener('click', (ev) => {
        if (overlay.contains(ev.target) || fab.contains(ev.target)) return;
        const row = ev.target && ev.target.closest ? ev.target.closest('tr.jqgrow') : null;
        if (!row) return;
        setTimeout(() => {
          const p = readSelectedPatientFromGrid();
          if (p.maBN && p.maBN !== lastAutoMaBN) {
            lastAutoMaBN = p.maBN;
            refreshPatientInfo();
            log(`👤 Tự nhận BN từ lưới HIS: ${p.maBN}${p.hoTen ? ' - ' + p.hoTen : ''}`);
          } else if (p.maBN) {
            refreshPatientInfo();
          }
          onHisRowPicked();
        }, 120);
      }, true);
    };
    bindRowAutoSync(document);
    setInterval(() => { allDocs().forEach(bindRowAutoSync); }, 1500);

    fab.querySelector('#hisad-open-ws').onclick = () => {
      refreshPatientInfo();
      renderLines();
      renderCases();
      overlay.style.display = 'flex';
      loadBN();
      HAD.emit('open');
    };
    el('hisad-close-ws').onclick = () => { overlay.style.display = 'none'; };

    syncLockNos();
    renderLines();
    const l0 = curLine();
    if (l0) loadTemplateToForm(l0); else { renderClsTicks([]); fillKieuSelect(10); setVitalPlaceholders(); }
    renderCases();
    renderBN();
    HAD.ui = { overlay, open: () => fab.querySelector('#hisad-open-ws').onclick(), hide: () => { overlay.style.display = 'none'; } };
  }

  // ===== v1.5.0: ĐỌC "PHIẾU KHÁM BỆNH VÀO VIỆN" TỪ HIS (chỉ đọc, không mở cửa sổ in, không lưu lại) =====
  // Cách HIS làm: GET.HSBAID (KHAMBENHID → HOSOBENHANID) → /vnpthis/rptrender → link trang .html trên onehealth2
  const PKVV_RPT_CODE = 'NGT005_PHIEUKBVAOVIENCHUNG_42BV01_QD4069_A4';
  async function hisPostJson(url, bodyObj, contentType) {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), HC_TIMEOUT);
    try {
      const r = await fetch(url, {
        method: 'POST', credentials: 'same-origin', signal: ac.signal,
        headers: { 'Content-Type': contentType || 'application/json; charset=UTF-8' },
        body: JSON.stringify(bodyObj)
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const txt = await r.text();
      try { return JSON.parse(txt); } catch (_) { throw new Error('HIS trả về dữ liệu không đọc được'); }
    } catch (e) {
      throw new Error(e && e.name === 'AbortError' ? `HIS không trả lời sau ${HC_TIMEOUT / 1000} giây` : (e && e.message) || String(e));
    } finally { clearTimeout(t); }
  }
  async function hisGetHsbaId(sess, khamBenhId) {
    const kq = await hisPostJson(sess.url, { func: 'ajaxCALL_SP_S', params: ['GET.HSBAID', JSON.stringify({ KHAMBENHID: String(khamBenhId) })], uuid: sess.uuid },
      'application/x-www-form-urlencoded; charset=UTF-8');
    if (kq && kq.error_code && String(kq.error_code) !== '0') throw new Error('GET.HSBAID: ' + (kq.error_msg || 'HIS báo lỗi'));
    let v = kq ? kq.result : null;
    if (typeof v === 'number') return String(v);
    if (typeof v === 'string') {
      const t = v.trim();
      if (/^\d+$/.test(t)) return t;
      try { v = JSON.parse(t); } catch (_) {}
    }
    if (Array.isArray(v)) v = v[0];
    if (typeof v === 'number' || (typeof v === 'string' && /^\d+$/.test(v.trim()))) return String(v).trim();
    if (v && typeof v === 'object') {
      const k = Object.keys(v).find((x) => /HOSOBENHANID|HSBAID/i.test(x));
      if (k && /^\d+$/.test(String(v[k]).trim())) return String(v[k]).trim();
    }
    throw new Error('HIS không trả về mã hồ sơ bệnh án (GET.HSBAID)');
  }
  function pkvvUrlOk(u) {
    try {
      const x = new URL(String(u));
      return x.protocol === 'https:' && x.hostname === 'onehealth2.vncare.vn' && x.pathname.startsWith('/api/dreport-his/') && /\.html$/i.test(x.pathname);
    } catch (_) { return false; }
  }
  async function hisRenderPhieuVaoVien(sess, khamBenhId, hsbaId) {
    const url = new URL('/vnpthis/rptrender', sess.url).href;
    const body = {
      params: [
        { name: 'khambenhid', type: 'String', value: String(khamBenhId) },
        { name: 'khambenhid', type: 'String', value: String(khamBenhId) },
        { name: 'HOSOBENHANID', type: 'String', value: String(hsbaId) },
        { name: 'RPT_CODE', type: 'String', value: PKVV_RPT_CODE }
      ],
      merge: '0', type: '3'
    };
    const pick = (kq) => {
      if (!kq || String(kq.code) !== '0') return '';
      const r = Array.isArray(kq.result) ? kq.result[0] : kq.result;
      return pkvvUrlOk(r) ? String(r) : '';
    };
    let err = null;
    try { const u = pick(await hisPostJson(url, body)); if (u) return u; } catch (e) { err = e; }
    if (err && /HTTP 40[13]/.test(err.message)) throw new Error('phiên HIS hết hạn hoặc không có quyền (' + err.message + ')');
    // Thử lần 2 kèm mã phiên (một số trang HIS gửi kèm uuid)
    const kq2 = await hisPostJson(url, Object.assign({ uuid: sess.uuid }, body));
    const u2 = pick(kq2);
    if (u2) return u2;
    throw new Error('HIS không tạo được phiếu khám vào viện' + (kq2 && kq2.message && kq2.message !== 'success' ? ` (${kq2.message})` : (err ? ` (${err.message})` : '')));
  }
  function gmGetText(url) {
    return new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest !== 'function') { reject(new Error('Tampermonkey chưa cho phép đọc trang phiếu')); return; }
      GM_xmlhttpRequest({
        method: 'GET', url, timeout: HC_TIMEOUT,
        onload: (r) => (r.status >= 200 && r.status < 300 ? resolve(r.responseText || '') : reject(new Error('Tải phiếu lỗi HTTP ' + r.status))),
        onerror: () => reject(new Error('Không tải được trang phiếu (kiểm tra quyền onehealth2.vncare.vn trong Tampermonkey)')),
        ontimeout: () => reject(new Error('Tải trang phiếu quá lâu'))
      });
    });
  }
  // HTML phiếu → chữ theo dòng
  function pkvvHtmlToText(html) {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    doc.querySelectorAll('script, style, noscript, head').forEach((e) => e.remove());
    const out = [];
    const BLOCK = /^(P|DIV|TR|LI|H[1-6]|TABLE|TBODY|THEAD|SECTION|ARTICLE|UL|OL|HEADER|FOOTER)$/;
    const walk = (n) => {
      if (n.nodeType === 3) { out.push(n.nodeValue); return; }
      if (n.nodeType !== 1) return;
      const tag = n.tagName.toUpperCase();
      if (tag === 'BR') { out.push('\n'); return; }
      if (tag === 'INPUT' || tag === 'TEXTAREA') { out.push(' ' + (n.getAttribute('value') || n.textContent || '') + ' '); return; }
      const blk = BLOCK.test(tag);
      if (blk) out.push('\n');
      for (const c of n.childNodes) walk(c);
      if (tag === 'TD' || tag === 'TH' || tag === 'SPAN') out.push(' ');
      if (blk) out.push('\n');
    };
    walk(doc.body || doc.documentElement);
    return out.join('').normalize('NFC').replace(/\u00a0/g, ' ').replace(/[ \t\f\v]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n').trim();
  }
  // Đọc các mục theo nhãn. Tìm trên bản không dấu (cùng độ dài), cắt giá trị từ bản có dấu.
  function parsePhieuVaoVien(html) {
    const T = pkvvHtmlToText(html);
    let K = '';
    for (let i = 0; i < T.length; i++) {
      const c = T[i].normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
      K += c.length ? c[0] : ' ';
    }
    const clean1 = (v) => String(v || '').replace(/\s*[.…_]{2,}\s*/g, ' ').replace(/^[\s:：.\-–]+/, '').replace(/[\s:：\-–;,]+$/, '').replace(/\s+/g, ' ').trim();
    const BOUND = /\n\s*(?:(?:[ivx]+|\d+)\s*[.)]\s*|[a-z]\)\s*|[-•+]\s*)?(?:(?:ly do vao vien|qua trinh benh ly|benh su|hoi benh|tien su(?: benh)?|ban than|gia dinh|kham xet|kham benh|toan than|cac bo phan|bo phan|tom tat|ket qua|can lam sang|chan doan|da xu ly|xu ly|xu tri|cho vao|huong dieu tri|dieu tri tai|chu y|ho (?:va )?ten|sinh ngay|ngay sinh|gioi|nghe nghiep|dan toc|dia chi|doi tuong)[^\n:：]{0,40}[:：]|(?:mach|nhiet do|huyet ap|nhip tho|can nang|chieu cao|bmi)\b|ngay \d{1,2} thang|bac si)|\n\s*(?:i|ii|iii|iv|v|vi|vii|viii|ix|x)\s*[.)]/g;
    const bounds = [];
    let m;
    while ((m = BOUND.exec(K))) { bounds.push(m.index); if (BOUND.lastIndex === m.index) BOUND.lastIndex++; }
    const BOUND2 = /[\s\d.)](?:mach|nhiet do|huyet ap|nhip tho|can nang|chieu cao|bmi|sinh ngay|ngay sinh|gioi tinh)\s*[:：]/g; // nhãn nằm cùng dòng
    while ((m = BOUND2.exec(K))) bounds.push(m.index);
    // v1.5.2: tiêu đề mục có số thứ tự ("2. Tiền sử bệnh", "IV.Khám xét"), có hoặc không có dấu hai chấm, kể cả nằm giữa dòng
    const BOUND3 = /(?:^|[^a-z0-9])(?:\d{1,2}|i|ii|iii|iv|v|vi|vii|viii|ix|x)\s*[.)]\s*(?:hanh chinh|ly do vao vien|hoi benh|qua trinh benh ly|benh su|tien su benh|tien su|ban than|gia dinh|kham xet|kham benh|toan than|cac bo phan|bo phan|tom tat ket qua|ket qua can lam sang|can lam sang|chan doan|da xu ly|xu ly|xu tri|cho vao dieu tri|cho vao|huong dieu tri|chu y)/g;
    while ((m = BOUND3.exec(K))) bounds.push(m.index + (/[a-z0-9]/.test(K[m.index]) ? 0 : 1));
    bounds.sort((a, b) => a - b);
    const section = (labelRe, from = 0) => {
      const re = new RegExp(labelRe.source, 'g');
      re.lastIndex = from;
      const mm = re.exec(K);
      if (!mm) return { text: '', at: -1 };
      const st = mm.index + mm[0].length;
      const nb = bounds.find((b) => b > st);
      return { text: T.slice(st, nb === undefined ? T.length : nb), at: mm.index };
    };
    const num = (re, lo, hi) => {
      const g = new RegExp(re.source, 'g');
      let mm;
      while ((mm = g.exec(K))) {
        const v = Number(String(mm[1]).replace(',', '.'));
        if (isFinite(v) && v >= lo && v <= hi) return String(mm[1]).replace(',', '.');
      }
      return '';
    };
    const out = {};
    // Hành chính
    const ht = section(/(?:^|\n|\s|\.)ho (?:va )?ten(?: nguoi benh| benh nhan)?\s*(?:\([^)\n]{0,20}\))?\s*[:：]/);
    if (ht.at >= 0) out.hoTen = clean1(ht.text.split('\n').map((x) => x.trim()).find(Boolean) || '');
    if (out.hoTen) {
      const k2 = stripVN(out.hoTen);
      const cutAt = k2.search(/[\s\d.)]+(sinh ngay|ngay sinh|tuoi|gioi tinh|gioi)\b/);
      if (cutAt > 0) out.hoTen = out.hoTen.slice(0, cutAt).trim();
      out.hoTen = out.hoTen.replace(/\s+\d+\s*[.)]?$/, '').trim();
    }
    const sn = /(?:sinh ngay|ngay sinh)\s*[:：]?\s*/g.exec(K);
    if (sn) {
      const tail = K.slice(sn.index + sn[0].length, sn.index + sn[0].length + 40);
      const d = /(\d{1,2})\D{1,10}?(\d{1,2})\D{1,10}?(\d{4})/.exec(tail);
      if (d) out.ngaySinh = `${d[1].padStart(2, '0')}/${d[2].padStart(2, '0')}/${d[3]}`;
      else {
        // v1.5.1: ngày sinh in từng ô, mỗi ô 1 chữ số (d d m m y y y y)
        const li = tail.search(/[a-z]/);
        const digits = (li >= 0 ? tail.slice(0, li) : tail).replace(/\D/g, '');
        if (digits.length >= 8) {
          const dd = +digits.slice(0, 2), mo = +digits.slice(2, 4), yy = +digits.slice(4, 8);
          if (dd >= 1 && dd <= 31 && mo >= 1 && mo <= 12 && yy >= 1900 && yy <= 2100) out.ngaySinh = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
        }
      }
    }
    // Hỏi bệnh
    out.lyDoVaoVien = clean1(section(/ly do vao vien\s*[:：]?/).text);
    out.quaTrinhBenhLy = (clean1(section(/qua trinh benh ly[^:：\n]{0,40}[:：]/).text) || clean1(section(/qua trinh benh ly/).text)).replace(/^\([^)]{0,80}\)\s*/, '');
    const ts = section(/tien su(?: benh)?[^:：\n]{0,20}[:：]?/);
    const tsFrom = ts.at >= 0 ? ts.at : 0;
    out.tienSuBanThan = clean1(section(/ban than\s*[:：]/, tsFrom).text);
    out.tienSuGiaDinh = clean1(section(/gia dinh\s*[:：]/, tsFrom).text);
    out.khamToanThan = clean1(section(/toan than\s*[:：]/).text);
    out.khamBoPhan = clean1(section(/(?:cac )?bo phan\s*[:：]/).text);
    // Sinh hiệu (để trống nếu phiếu không có)
    out.mach = num(/(?:^|[^a-z])mach\s*[:：.…]*\s*(\d{2,3})/, 20, 250);
    out.nhietDo = num(/nhiet do\s*[:：.…]*\s*(\d{2}(?:[.,]\d{1,2})?)/, 33, 43);
    const ha = /huyet ap\s*[:：.…]*\s*(\d{2,3})\s*\/\s*(\d{2,3})/.exec(K);
    out.haHigh = ha ? ha[1] : ''; out.haLow = ha ? ha[2] : '';
    out.nhipTho = num(/nhip tho\s*[:：.…]*\s*(\d{1,3})/, 5, 90);
    out.canNang = num(/can nang\s*[:：.…]*\s*(\d{1,3}(?:[.,]\d{1,2})?)/, 1, 250);
    // Chẩn đoán vào viện: "ICD - tên; ICD - tên"
    let cd = section(/chan doan (?:khi |luc )?vao vien[^:：\n]{0,30}[:：]/);
    if (cd.at < 0) cd = section(/chan doan[^:：\n]{0,30}[:：]/);
    const cdText = clean1(cd.text);
    const items = cdText.split(/\s*;\s*/).map((x) => x.trim()).filter(Boolean);
    const parsed = items.map((x) => { const mm = /^([A-Z]\d{2}(?:\.\d{1,2})?)\s*[-–:]\s*(.+)$/i.exec(x); return mm ? { icd: mm[1].toUpperCase(), ten: mm[2].trim() } : { icd: '', ten: x }; });
    out.chanDoanBanDau = cdText;
    out.icdChinh = (parsed[0] && parsed[0].icd) || '';
    out.tenBenh = (parsed[0] && parsed[0].ten) || '';
    out.icdPhu = parsed.slice(1).map((x) => x.icd).filter(Boolean).join(';');
    // v1.5.5: khoa nhập viện ("6.Cho vào điều trị tại khoa: Khoa Ngoại"), giờ vào viện ("12. Vào viện lúc: 05 giờ 17 phút, ngày 21 tháng 12 năm 2026"),
    // giới tính (ô đánh X) và địa chỉ — dùng cho Đọc phiếu nhanh ở Báo Cáo Trực
    let kv = section(/cho vao (?:dieu tri )?(?:tai )?khoa\s*[:：]/);
    if (kv.at < 0) kv = section(/dieu tri tai khoa\s*[:：]/);
    out.khoaVaoVien = kv.at >= 0 ? clean1(kv.text.split('\n').map((x) => x.trim()).find(Boolean) || '') : '';
    if (/^\d+\s*[.)]/.test(out.khoaVaoVien) || /^chu y/.test(stripVN(out.khoaVaoVien))) out.khoaVaoVien = '';
    // Khám toàn thân / bộ phận giữ ngắt dòng thành dấu phẩy (để lọc ý bình thường theo từng ý)
    const lines1 = (re) => { const x = section(re); return x.at >= 0 ? clean1(x.text.replace(/\s*\n\s*/g, ', ')) : ''; };
    out._toanThanY = lines1(/toan than\s*[:：]/);
    out._boPhanY = lines1(/(?:cac )?bo phan\s*[:：]/);
    out.vaoVienLuc = '';
    const vv = /vao vien luc\s*[:：]?\s*(\d{1,2})\s*(?:gio|h|:)\s*(\d{1,2})(?:\s*phut)?[^\n\d]{0,15}?(?:ngay\s*)?(\d{1,2})\s*(?:thang|\/)\s*(\d{1,2})\s*(?:nam|\/)\s*(\d{4})/.exec(K);
    if (vv && +vv[1] <= 23 && +vv[2] <= 59 && +vv[3] >= 1 && +vv[3] <= 31 && +vv[4] >= 1 && +vv[4] <= 12) {
      out.vaoVienLuc = `${vv[3].padStart(2, '0')}/${vv[4].padStart(2, '0')}/${vv[5]} ${vv[1].padStart(2, '0')}:${vv[2].padStart(2, '0')}`;
    }
    const gt = /gioi tinh\s*[:：]?\s*(?:1\s*[.)]\s*)?nam\s*(x)?\s*(?:2\s*[.)]\s*)?nu\s*(x)?(?![a-z])/.exec(K);
    out.gioiTinh = gt ? (gt[1] && !gt[2] ? 'Nam' : gt[2] && !gt[1] ? 'Nữ' : '') : '';
    out.diaChi = '';
    const dcm = /dia chi\s*[:：]/.exec(K);
    if (dcm) {
      const a = dcm.index + dcm[0].length;
      const endRe = /(?:\d{1,2}\s*[.)]\s*)?(?:noi lam viec|doi tuong|bhyt)/g;
      endRe.lastIndex = a;
      const em = endRe.exec(K);
      const b = em ? em.index : Math.min(T.length, a + 200);
      const ks = K.slice(a, b), ts = T.slice(a, b);
      const labRe = /(?:so nha|thon\s*\/\s*pho|xa\s*,\s*phuong|huyen\s*(?:\([^)\n]{0,12}\))?|tinh\s*,\s*thanh pho)\s*[:：]/g;
      const cuts = [];
      let lm;
      while ((lm = labRe.exec(ks))) cuts.push([lm.index, lm.index + lm[0].length]);
      const parts = [];
      let p0 = 0;
      for (const [s, e] of cuts) { parts.push(ts.slice(p0, s)); p0 = e; }
      parts.push(ts.slice(p0));
      out.diaChi = parts.map((x) => x.replace(/(?:^|\s)\d{1,3}(?=\s|$)/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,;:.\-]+|[\s,;:.\-]+$/g, '').trim())
        .filter((x) => x && /[A-Za-zÀ-ỹ]/.test(x)).join(', ');
    }
    // v1.5.1: nhãn nào tìm thấy / đọc được (chỉ tên nhãn, không có giá trị) để báo trên màn
    const LB = [['Họ tên', /ho (?:va )?ten/, 'hoTen'], ['Sinh ngày', /sinh ngay|ngay sinh/, 'ngaySinh'], ['Lý do vào viện', /ly do vao vien/, 'lyDoVaoVien'],
      ['Quá trình bệnh lý', /qua trinh benh ly/, 'quaTrinhBenhLy'], ['Chẩn đoán', /chan doan/, 'chanDoanBanDau'], ['Mạch', /(?:^|[^a-z])mach(?:[^a-z]|$)/, 'mach'],
      ['Nhiệt độ', /nhiet do/, 'nhietDo'], ['Huyết áp', /huyet ap/, 'haHigh'], ['Nhịp thở', /nhip tho/, 'nhipTho'], ['Cân nặng', /can nang/, 'canNang']];
    out._labels = LB.map(([name, re, key]) => ({ name, label: re.test(K), value: !!String(out[key] || '').trim() }));
    out._textLen = T.length;
    return out;
  }
  async function readPhieuVaoVienFromHis(sel) {
    const kbId = String((sel && sel.khamBenhId) || '').trim();
    if (!/^\d+$/.test(kbId)) throw new Error('không thấy mã khám bệnh (KHAMBENHID) của BN đang chọn trên lưới Buồng điều trị');
    const sess = hcSession();
    let hsId = String((sel && sel.hoSoBenhAnId) || '').trim();
    if (!/^\d+$/.test(hsId)) hsId = await hisGetHsbaId(sess, kbId);
    const url = await hisRenderPhieuVaoVien(sess, kbId, hsId);
    const html = await gmGetText(url);
    return parsePhieuVaoVien(html);
  }
  // So BN trên phiếu với BN đang chọn: lệch hoặc không đọc được thì không dùng
  function checkPhieuPatient(pk, sel) {
    const nP = stripVN(pk.hoTen || ''), nS = stripVN(sel.hoTen || '');
    if (!nP) return 'không đọc được họ tên trên phiếu';
    if (!nS) return 'chưa đọc được họ tên BN đang chọn trên lưới';
    if (nP !== nS) return `họ tên trên phiếu khác BN đang chọn`;
    const dS = String(sel.ngaySinh || '').trim(), yS = extractBirthYear(sel.namSinh || sel.ngaySinh);
    if (pk.ngaySinh) {
      if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dS)) {
        const norm = (x) => x.split('/').map((p, i) => (i < 2 ? p.padStart(2, '0') : p)).join('/');
        if (norm(dS) !== pk.ngaySinh) return 'ngày sinh trên phiếu khác BN đang chọn';
      } else if (yS && String(yS) !== pk.ngaySinh.slice(-4)) return 'năm sinh trên phiếu khác BN đang chọn';
    }
    return '';
  }


  // =====================================================================
  // ===== v1.5.5: ĐỌC PHIẾU NHANH QUA HIS, KHÔNG MỞ POPUP (chỉ đọc, không lưu gì lên HIS) =====
  // Thứ tự: mã khám bệnh (KHAMBENHID, cột ẩn trên lưới Khám bệnh) → Phiếu khám bệnh vào viện (GET.HSBAID + rptrender)
  // → khoa ghi trên phiếu; phiếu không ghi khoa thì đối chiếu Mã BN ở lưới Buồng điều trị (NTU02D021.EV001).
  // Chỉ khi các cách trên không ra mới mở popup Khám bệnh → Xử trí như trước.
  // =====================================================================
  const FR_PARALLEL = 3; // số BN đọc cùng lúc
  const FR_KHOA_DEFAULT = { hscc: 'Khoa Hồi Sức cấp cứu - chống độc', noi: 'Khoa Nội', nhi: 'Khoa Nhi', tn: 'Khoa Truyền Nhiễm' };
  const frKhoaList = () => { try { return (readJSON(K_KHOA, [])) || []; } catch (_) { return []; } };
  function khoaNameByKey(key) {
    const k = frKhoaList().find((x) => x && inpatientKhoaKey(x.tenKhoa) === key);
    return (k && k.tenKhoa) || FR_KHOA_DEFAULT[key] || '';
  }
  // Tên khoa trên phiếu → tên khoa trong danh sách 4 khoa; khoa khác giữ nguyên tên (sẽ không tính)
  function khoaFromPhieuText(raw) {
    const t = rpClean(raw).replace(/[.;,]+$/, '').trim();
    if (!t) return '';
    const key = inpatientKhoaKey(t);
    if (key) return khoaNameByKey(key);
    return rpCap(/^khoa\s/.test(stripVN(t)) ? t : 'Khoa ' + t);
  }
  // Giá trị cột ẩn trên dòng lưới (td aria-describedby kết thúc _TÊNCỘT); không có thì hỏi jqGrid
  function rowHiddenId(r, cells, name) {
    const re = new RegExp('_' + name + '$');
    const c = cells.find((x) => re.test(x.key));
    let v = c ? c.text : '';
    if (!v) {
      try {
        const w = r.ownerDocument.defaultView;
        const $p = w.jQuery || w.$;
        const tbl = r.closest('table.ui-jqgrid-btable');
        if ($p && tbl && r.id) { const d = $p(tbl).jqGrid('getRowData', r.id); v = String((d && d[name]) || '').trim(); }
      } catch (_) {}
    }
    v = String(v || '').trim();
    return /^\d+$/.test(v) && v !== '0' ? v : '';
  }
  // Mã BN đang nằm từng khoa, ghi lại mỗi lần tải lưới Buồng điều trị (nút Lấy số BN hiện có)
  const HC_BN_CACHE = {};
  const HC_MABN_RE = /^MA_?BENH_?NHAN$|^MA_?BN$/i;
  const hcKeyOfId = (id) => Object.keys(RP_HC_KHOAID).find((k) => String(RP_HC_KHOAID[k]) === String(id)) || '';
  function hcRemember(khoaId, rows, reset) {
    const key = hcKeyOfId(khoaId);
    if (!key) return;
    if (reset || !HC_BN_CACHE[key]) HC_BN_CACHE[key] = { at: Date.now(), ma: new Set() };
    for (const row of rows || []) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
      for (const k of Object.keys(row)) {
        if (HC_MABN_RE.test(k) && String(row[k] ?? '').trim()) HC_BN_CACHE[key].ma.add(String(row[k]).trim());
      }
    }
  }
  const FR_HC_KEYS = ['hscc', 'noi', 'nhi', 'tn'];
  async function hcFindKhoaOfBN(maBN, ctx) {
    const find = () => FR_HC_KEYS.find((k) => HC_BN_CACHE[k] && HC_BN_CACHE[k].ma.has(maBN)) || '';
    let k = find();
    if (k) return k;
    // Chưa có trong dữ liệu đã tải → tải lại lưới Buồng điều trị 4 khoa (1 lần cho mỗi lượt Đọc phiếu)
    if (!ctx.hcLoad) {
      ctx.hcLoad = (async () => {
        const errs = [];
        for (const kk of FR_HC_KEYS) {
          try { await countKhoaPatients(RP_HC_KHOAID[kk]); } catch (e) { errs.push(`${khoaNameByKey(kk)}: ${e.message}`); }
        }
        log('  🛏 Đã tải lưới Buồng điều trị 4 khoa để đối chiếu Mã BN' + (errs.length ? ` (lỗi: ${errs.join('; ')})` : ''));
      })();
    }
    await ctx.hcLoad;
    return find();
  }
  // So BN trên phiếu với dòng lưới: lệch hoặc không đối chiếu được thì không dùng phiếu
  function checkPhieuItem(pk, item) {
    const nP = stripVN(pk.hoTen), nG = stripVN(item.hoTen);
    if (!nP) return 'không đọc được họ tên trên phiếu';
    if (!nG) return 'dòng lưới không có họ tên để đối chiếu';
    if (nP !== nG) return 'họ tên trên phiếu khác dòng lưới';
    const g = String(item.ngaySinh || '').trim();
    if (pk.ngaySinh && g) {
      const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(g);
      if (m) {
        if (`${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}/${m[3]}` !== pk.ngaySinh) return 'ngày sinh trên phiếu khác dòng lưới';
      } else {
        const y = extractBirthYear(g);
        if (y && y !== pk.ngaySinh.slice(-4)) return 'năm sinh trên phiếu khác dòng lưới';
      }
    }
    return '';
  }
  const frFail = (msg) => Object.assign(new Error(msg), { frFallback: true });
  // Đọc 1 BN qua Phiếu khám vào viện. Lỗi nào cũng báo để chuyển sang mở popup.
  async function readPhieuViaApi(item, ctx) {
    const kbId = String(item.khamBenhId || '').trim();
    if (!/^\d+$/.test(kbId) || kbId === '0') throw frFail('dòng lưới không có mã khám bệnh (KHAMBENHID)');
    let pk;
    try {
      const sess = hcSession();
      let hsId = '';
      try { hsId = await hisGetHsbaId(sess, kbId); } catch (e) {
        hsId = String(item.hoSoBenhAnId || '').trim();
        if (!/^\d+$/.test(hsId)) throw e;
      }
      const url = await hisRenderPhieuVaoVien(sess, kbId, hsId);
      pk = parsePhieuVaoVien(await gmGetText(url));
    } catch (e) {
      if (stopFlag) throw e;
      throw frFail('không lấy được phiếu (' + e.message + ')');
    }
    const bad = checkPhieuItem(pk, item);
    if (bad) throw frFail(bad + ', không dùng phiếu này');
    let khoa = '', khoaSrc = '';
    if (pk.khoaVaoVien) { khoa = khoaFromPhieuText(pk.khoaVaoVien); khoaSrc = 'theo phiếu'; }
    if (!khoa) {
      let key = '';
      try { key = await hcFindKhoaOfBN(item.maBN, ctx); } catch (e) { log('  ⚠ Không đối chiếu được lưới Buồng điều trị: ' + e.message); }
      if (key) { khoa = khoaNameByKey(key); khoaSrc = 'phiếu không ghi khoa, lấy theo lưới Buồng điều trị'; }
    }
    if (!khoa) throw frFail('phiếu không ghi khoa và không thấy Mã BN trong lưới Buồng điều trị 4 khoa');
    const notes = [];
    const tv = parseDMYHM(pk.vaoVienLuc);
    if (tv && tv.hasTime && ctx.sh && (tv.d < ctx.sh.start || tv.d >= ctx.sh.end)) {
      notes.push(`phiếu ghi vào viện lúc ${pk.vaoVienLuc}, ngoài giờ ca trực. Vẫn giữ vì lưới cho là trong ca, bạn xem lại giúp`);
    }
    const vaoMs = item.vaoVien || (tv ? tv.d.getTime() : null);
    const vao = vaoMs ? new Date(vaoMs) : null;
    const dob = parseDMY(pk.ngaySinh) || parseDMY(item.ngaySinh);
    const dx = uniqList(splitDxList(pk.chanDoanBanDau));
    const p = {
      id: 'grid_' + item.maBN + '_' + (item.vaoVien || 'x'),
      fromGrid: true, maBN: item.maBN, readVia: 'phieu',
      hoTen: rpClean(pk.hoTen || item.hoTen).toUpperCase(),
      gioiTinh: normGender(item.gioiTinh || pk.gioiTinh),
      tuoi: ageLabel(dob, vao, item.tuoi),
      ngaySinh: dob ? fmtDMY(dob) : rpClean(pk.ngaySinh || item.ngaySinh),
      diaChi: rpClean(item.diaChi || pk.diaChi),
      vaoVien: vaoMs,
      khoa,
      lyDo: rpCap(pk.lyDoVaoVien), quaTrinh: rpCap(pk.quaTrinhBenhLy),
      tsBanThan: rpClean(pk.tienSuBanThan), tsGiaDinh: rpClean(pk.tienSuGiaDinh),
      toanThan: filterAbnormal(pk._toanThanY || pk.khamToanThan), boPhan: filterAbnormal(pk._boPhanY || pk.khamBoPhan),
      vitals: { mach: pk.mach, nhiet: pk.nhietDo, haH: pk.haHigh, haL: pk.haLow, nhipTho: pk.nhipTho, canNang: pk.canNang },
      dx, chuyenTuyen: false
    };
    return { p, khoaSrc, notes };
  }
  // Chạy tối đa `limit` việc cùng lúc
  async function frPool(items, limit, fn) {
    let idx = 0;
    const worker = async () => { while (idx < items.length && !stopFlag) { const i = idx++; await fn(items[i], i); } };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker));
  }

  // ===== KHỞI CHẠY (KHOA KHÁM BỆNH LẠNG GIANG: chỉ trang Khám bệnh ngoại trú) =====
  if (IS_NGOAITRU) initNgoaiTruUI();

  unsafeWindow.HISAD = {
    version: SCRIPT_VER,
    getCases: () => readJSON(K_CASES, []),
    cancelAllWorkflow,
    logLines
  };
})();
  } catch (e) { console.error('[KHOA KHÁM BỆNH LẠNG GIANG] MODULE A – KHUNG BẢNG + BÁO CÁO TRỰC (BVĐK Lạng Giang 1.5.8) lỗi:', e); }

  // ######################################################################
  // ##  MODULE C – KIỂM TRA LỖI
  // ######################################################################
  try {
// ===== MODULE C – KIỂM TRA LỖI (chuyển từ Kiểm Tra Lỗi 6.0.14, chỉ đọc) – hiện ở khung đen =====
(function (window) {
    'use strict';
    if (window.top !== window.self) return;

    const SCRIPT_VERSION = '6.0.14';
    const SETTINGS_KEY = 'hisad.kt.settings.v6';
    const HISTORY_KEY = 'hisad.kt.history.v6';

    const DEFAULT_SETTINGS = {
        ruleBnGap: true, thrBnGap: 90,       // giây (1 phút 30 giây): giữa giờ bắt đầu 2 BN liền nhau của cùng bác sĩ
        ruleCls: true, thrCls: 75,           // giây (1 phút 15 giây): giờ bắt đầu → chỉ định CLS / DV sớm nhất
        ruleThuoc: true, thrThuoc: 180,      // giây (3 phút): giờ bắt đầu → kê đơn sớm nhất
        ruleEnd: true, thrEnd: 300,          // giây (5 phút): giờ bắt đầu → giờ kết thúc
        ruleOverlap: true,                   // 6.0.14: bắt đầu BN sau khi BN trước cùng BS chưa kết thúc
        startFields: 'THOIGIANBATDAUKHAM,NGAYBATDAUKHAM,THOIGIANBATDAU,NGAYBATDAU,THOIGIANBD',
        startFallbackKb: true,               // không thấy trường giờ bắt đầu thì dùng giờ phiếu khám (KB) sớm nhất
        endFields: 'THOIGIANKETTHUC,NGAYKETTHUC,THOIGIANRAVIEN,NGAYRAVIEN',
        doctorFields: 'TENBACSIKHAM,TEN_BACSIKHAM,TENBSKHAM,TEN_BS_KHAM,BACSIKHAM,BACSI_KHAM,TENBACSI,TEN_BACSI,TENBS,TEN_BS,BACSI,BACSIDIEUTRI,TENBACSIDIEUTRI,TEN_BACSIDIEUTRI,NGUOIKHAM,TENNGUOIKHAM',
        roomFallback: false,                 // chưa rõ bác sĩ thì so BN liền nhau theo phòng (dễ báo nhầm nếu phòng nhiều BS)
        rowTimeFields: 'NGAYMAUBENHPHAM,NGAYKE,NGAYTAO',
        rowActorFields: 'NGUOITAO_CLS,NGUOITAO,NGUOICAPNHAT,TENNGUOICHIDINH,TEN_NGUOICHIDINH,NGUOICHIDINH,NGUOI_CHIDINH,TENBACSICHIDINH,TEN_BACSICHIDINH,TENBSCHIDINH,BACSICHIDINH,BSCHIDINH,BS_CHIDINH,TENNGUOITAO,TEN_NGUOITAO,NGUOI_TAO,TENNGUOIKE,TEN_NGUOIKE,NGUOIKE,NGUOI_KE,TENNGUOITHUCHIEN,TEN_NGUOITHUCHIEN,NGUOITHUCHIEN,NGUOI_THUCHIEN,TENBACSI,TEN_BACSI,BACSI,TENBS,TEN_BS',
        tiepnhanActorFields: 'TENNGUOITIEPNHAN,TEN_NGUOITIEPNHAN,NGUOITIEPNHAN,NGUOI_TIEPNHAN,TENNVTIEPNHAN,NVTIEPNHAN',
        duyetActorFields: 'TENNGUOIDUYET,TEN_NGUOIDUYET,NGUOIDUYET,NGUOIDUYET_VP,NGUOI_DUYET,NGUOIDUYETVP',
        raVienActorFields: 'TENNGUOIKETTHUC,TEN_NGUOIKETTHUC,NGUOIKETTHUC,NGUOI_KETTHUC,TENNGUOIRAVIEN,NGUOIRAVIEN,TENBACSIRAVIEN,BACSIRAVIEN,BSRAVIEN',
        cancelFlagFields: 'DAHUY,DA_HUY,ISHUY,IS_HUY,FLAG_HUY,HUY',
        cancelTextFields: 'TRANGTHAI,TENTRANGTHAI,TEN_TRANGTHAI,TRANGTHAIDICHVU',
        pageSize: 1000,
        batchDelayMs: 300,
        // 6.0.13: báo ngay sau khi lưu
        bnOn: true, bnLenh: true, bnNut: true, bnPopup: true,
        bnLenhThuoc: 'notify_vncare',
        bnLenhCls: '',
        bnNutThuoc: '#btnSaveCA',
        bnNutCls: '#btnKyCa',
        bnNutKetThuc: '#btnKetthuc'          // 6.0.14
    };

    let settings = loadSettings();
    // KHOA KHÁM BỆNH LẠNG GIANG 0.1.1: ghi đè 1 lần 3 ngưỡng mới (CLS 1 phút 15 giây, kê đơn 3 phút, kết thúc 5 phút)
    try {
        const MIG = 'hisad.kt.migr.nguong011';
        if (!localStorage.getItem(MIG)) {
            settings.thrCls = 75; settings.thrThuoc = 180; settings.thrEnd = 300;
            saveSettings();
            localStorage.setItem(MIG, '1');
        }
    } catch (e) {}

    let lastUuid = '';
    let lastTiepNhanId = '';
    let lastJsonUrl = '';
    let lastPagingUrl = '';
    let lastPagingMethod = 'POST';
    let last21AttemptId = '';
    let lastResult = null;
    let statusMsg = '';
    let quietMsg = '';
    let historyList = loadHistory();
    let panelOpen = false;
    let isLoading = false;
    let autoInspectTimer = null;
    let activeWinName = '';
    let view = 'case'; // case | batch | settings

    const cacheByTn = new Map();
    const gridMetaByTn = new Map(); // Lưu ID & giờ bắt đầu lấy trực tiếp từ lưới jqGrid
    const extraActorsCache = new Map();
    const rowRawByTn = new Map();   // 6.0.7: toàn bộ cột của dòng lưới (để dò trường)
    let rawDump = '';
    let rawBusy = false;
    const caseSummaries = new Map();
    const inflight = new Set();
    const attachedDocs = new WeakSet();

    const batch = {
        running: false, stop: false, list: [], done: 0, results: [], msg: '', gridWarn: '',
        current: '', reuse: true, filterPerson: '', filterType: '', onlyErr: false, finishedAt: ''
    };
    let moCongCu = false;   // 6.0.14: trạng thái mục "🛠 Công cụ dò" trong ⚙️

    // ---------- Cài đặt & lịch sử ----------
    function loadSettings() {
        try {
            const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
            return Object.assign({}, DEFAULT_SETTINGS, s && typeof s === 'object' ? s : {});
        } catch (e) {
            return Object.assign({}, DEFAULT_SETTINGS);
        }
    }

    function saveSettings() {
        try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {}
    }

    function loadHistory() {
        try {
            const arr = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
            return Array.isArray(arr) ? arr.filter(x => x && x.tnId).slice(0, 10) : [];
        } catch (e) {
            return [];
        }
    }

    function saveHistory() {
        try { localStorage.setItem(HISTORY_KEY, JSON.stringify(historyList)); } catch (e) {}
    }

    function clearHistory() {
        if (!confirm('Xoá toàn bộ lịch sử 10 ca đã kiểm tra?')) return;
        historyList = [];
        saveHistory();
        renderPanel();
    }

    function fieldsOf(key) {
        return String(settings[key] || '').split(/[,;\s]+/).map(s => s.trim().toUpperCase()).filter(Boolean);
    }

    function getCache(tnId) {
        if (!cacheByTn.has(tnId)) {
            cacheByTn.set(tnId, { tnId, info: null, items: null, itemsComplete: false });
        }
        return cacheByTn.get(tnId);
    }

    function isCacheReady(c) {
        return !!(c && c.info && c.itemsComplete && Array.isArray(c.items));
    }

    function sleep(ms) {
        return new Promise(r => setTimeout(r, ms));
    }

    // ---------- Tiện ích ----------
    function parseHisTime(val) {
        if (val == null || val === '') return null;
        const s = String(val).trim();
        let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
        if (m) {
            const [, d, mo, y, h = '0', mi = '0', se = '0'] = m;
            const dt = new Date(+y, +mo - 1, +d, +h, +mi, +se);
            return isNaN(dt.getTime()) ? null : { ms: dt.getTime(), raw: s, hasTime: s.includes(':') };
        }
        m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
        if (m) {
            const [, y, mo, d, h = '0', mi = '0', se = '0'] = m;
            const dt = new Date(+y, +mo - 1, +d, +h, +mi, +se);
            return isNaN(dt.getTime()) ? null : { ms: dt.getTime(), raw: s, hasTime: s.includes(':') };
        }
        return null;
    }

    // 0.1.1: đơn vị Phút, Giây
    function fmtDelta(ms) {
        const sign = ms < 0 ? '-' : '+';
        const absSec = Math.round(Math.abs(ms) / 1000);
        if (absSec < 60) return `${sign}${absSec} giây`;
        const min = Math.floor(absSec / 60);
        const sec = absSec % 60;
        if (min < 60) return sec ? `${sign}${min} phút ${sec} giây` : `${sign}${min} phút`;
        const h = Math.floor(min / 60);
        const m = min % 60;
        if (h < 24) return m ? `${sign}${h} giờ ${m} phút` : `${sign}${h} giờ`;
        return `${sign}${Math.floor(h / 24)} ngày ${h % 24} giờ`;
    }

    function fmtSec(sec) {
        sec = Math.round(+sec || 0);
        if (sec < 60) return `${sec} giây`;
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return s ? `${m} phút ${s} giây` : `${m} phút`;
    }

    function pad2(n) {
        return String(n).padStart(2, '0');
    }

    function fmtTime(ms) {
        if (ms == null || !isFinite(ms)) return '';
        const d = new Date(ms);
        return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
    }

    function dayKeyOf(ms) {
        const d = new Date(ms);
        return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    }

    function escHtml(s) {
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function normText(s) {
        return String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
    }

    function getCI(obj, keys) {
        if (!obj || typeof obj !== 'object') return '';
        const map = {};
        for (const [k, v] of Object.entries(obj)) map[k.toUpperCase()] = v;
        for (const k of keys) {
            const val = map[k.toUpperCase()];
            if (val != null && String(val).trim() !== '') return String(val).trim();
        }
        return '';
    }

    function isLikelyPersonName(val) {
        if (val == null) return false;
        const s = String(val).trim();
        if (!s || s === '-' || s === 'null' || s === 'undefined') return false;
        if (/^\d+$/.test(s)) return false;
        if (/^[A-Z]{1,5}\d{4,}$/i.test(s)) return false;
        if (/^\d{1,2}\/\d{1,2}\/\d{4}/.test(s) || /^\d{4}-\d{1,2}-\d{1,2}/.test(s)) return false;
        if (!/[a-zA-ZÀ-ỹ]/.test(s)) return false;
        return s.length >= 2;
    }

    function findPersonSmart(obj, explicitKeys, keywordRegex) {
        if (!obj || typeof obj !== 'object') return '';
        const map = {};
        for (const [k, v] of Object.entries(obj)) map[k.toUpperCase()] = v;
        for (const k of explicitKeys) {
            const val = map[k.toUpperCase()];
            if (isLikelyPersonName(val)) return String(val).trim();
        }
        const skipKeyRe = /(^|_)ID($|_)|MA_|_MA$|MATIEPNHAN|MA_TIEPNHAN|SOPHIEU|SO_PHIEU|BENHNHAN|BENH_NHAN|TENBN|TEN_BN|HOTEN|HO_TEN|DICHVU|THUOC|KHOA|PHONG|TRANGTHAI|NGAY|GIO|THOIGIAN|DATE|TIME/;
        if (keywordRegex) {
            let fallbackVal = '';
            for (const [k, v] of Object.entries(obj)) {
                const K = k.toUpperCase();
                if (skipKeyRe.test(K)) continue;
                if (!keywordRegex.test(K)) continue;
                if (!isLikelyPersonName(v)) continue;
                const s = String(v).trim();
                if (K.includes('TEN')) return s;
                if (!fallbackVal) fallbackVal = s;
            }
            if (fallbackVal) return fallbackVal;
        }
        return '';
    }

    function isThuocRow(x) {
        const mk = getCI(x, ['MAKHOANMUC']).toUpperCase();
        const ln = getCI(x, ['LOAINHOMMAUBENHPHAM']);
        const nh = getCI(x, ['NHOM_MABHYT', 'TENKHOANMUC']).toLowerCase();
        return mk === 'THUOC' || ln === '7' || nh.includes('thuốc') || nh.includes('thuoc');
    }

    function isKbRow(x) {
        const mk = getCI(x, ['MAKHOANMUC']).toUpperCase();
        const ln = getCI(x, ['LOAINHOMMAUBENHPHAM']);
        return mk === 'KB' || ln === '3';
    }

    function isCancelledRow(x) {
        const flag = normText(getCI(x, fieldsOf('cancelFlagFields')));
        if (flag && ['1', 'true', 'y', 'yes', 'x', 'co'].includes(flag)) return true;
        const fields = fieldsOf('cancelTextFields');
        for (const f of fields) {
            const t = normText(getCI(x, [f]));
            if (!t || /^\d+$/.test(t)) continue;
            if (/(^|[^a-z])(da\s*)?huy([^a-z]|$)/.test(t)) return true;
        }
        return false;
    }

    function rowLabel(x) {
        const name = getCI(x, ['TENDICHVU']) || '(không tên)';
        const sp = getCI(x, ['SOPHIEU']);
        return sp ? `${name} • Phiếu ${sp}` : name;
    }

    function isVisible(el) {
        try {
            return !!(el && (el.offsetParent !== null || el.getClientRects().length > 0));
        } catch (e) {
            return false;
        }
    }

    function pushHistory(result) {
        if (!result || !result.tnId) return;
        historyList = historyList.filter(x => x.tnId !== result.tnId);
        historyList.unshift({
            tnId: result.tnId,
            name: result.info?.TENBENHNHAN || activeWinName || 'Chưa rõ tên',
            maBn: result.info?.MABENHNHAN || '',
            errCount: result.issues.length,
            at: new Date().toLocaleString('vi-VN')
        });
        if (historyList.length > 10) historyList.length = 10;
        saveHistory();
    }

    function saveGridMeta(tnId, meta) {
        if (!tnId) return;
        const prev = gridMetaByTn.get(String(tnId)) || {};
        const merged = Object.assign({}, prev);
        for (const [k, v] of Object.entries(meta || {})) {
            if (v != null && String(v).trim() !== '') merged[k] = String(v).trim();
        }
        gridMetaByTn.set(String(tnId), merged);
    }

    // ---------- Bắt click trên lưới ----------
    function extractRowInfo(tr, win) {
        if (!tr) return { tnId: '', name: '', khamBenhId: '', benhNhanId: '', hoSoBenhAnId: '', thoiGianBd: '', ngayTiepNhan: '' };
        let tnId = '';
        let name = '';
        let khamBenhId = '';
        let benhNhanId = '';
        let hoSoBenhAnId = '';
        let thoiGianBd = '';
        let ngayTiepNhan = '';
        let phongId = '';
        let pkId = '';
        const rowRaw = {};
        const tblEl = tr.closest ? tr.closest('table') : null;
        const prefix = tblEl && tblEl.id ? (tblEl.id + '_').toUpperCase() : '';

        const tds = tr.querySelectorAll('td[aria-describedby]');
        for (const td of tds) {
            const desc = (td.getAttribute('aria-describedby') || '').toUpperCase();
            const txt = (td.getAttribute('title') || td.textContent || '').trim();
            if (!txt || txt === '-') continue;
            rowRaw[prefix && desc.startsWith(prefix) ? desc.slice(prefix.length) : desc] = txt;
            if (!phongId && desc.endsWith('_PHONGID') && /^\d+$/.test(txt)) phongId = txt;
            if (!pkId && desc.endsWith('_PHONGKHAMDANGKYID') && /^\d+$/.test(txt)) pkId = txt;
            if (!tnId && desc.endsWith('TIEPNHANID') && /^\d{4,}$/.test(txt)) tnId = txt;
            if (!name && (desc.endsWith('TENBENHNHAN') || desc.endsWith('TEN_BN') || desc.endsWith('HOTEN'))) name = txt;
            if (!khamBenhId && desc.endsWith('KHAMBENHID') && /^\d+$/.test(txt)) khamBenhId = txt;
            if (!benhNhanId && desc.endsWith('BENHNHANID') && /^\d+$/.test(txt)) benhNhanId = txt;
            if (!hoSoBenhAnId && desc.endsWith('HOSOBENHANID') && /^\d+$/.test(txt)) hoSoBenhAnId = txt;
            if (!thoiGianBd && desc.endsWith('THOIGIANBD')) thoiGianBd = txt;
            if (!ngayTiepNhan && desc.endsWith('NGAYTIEPNHAN')) ngayTiepNhan = txt;
        }

        if (!tnId || !name || !khamBenhId || !benhNhanId || !hoSoBenhAnId || !phongId || !pkId) {
            try {
                const $ = (win && (win.jQuery || win.$)) || window.jQuery || window.$;
                const table = tr.closest('table.ui-jqgrid-btable');
                if ($ && table && tr.id) {
                    const rowData = $(table).jqGrid('getRowData', tr.id);
                    const pick = (obj) => {
                        if (!obj) return;
                        if (!tnId) {
                            const v = getCI(obj, ['TIEPNHANID']);
                            if (/^\d{4,}$/.test(v)) tnId = v;
                        }
                        if (!name) name = getCI(obj, ['TENBENHNHAN', 'TEN_BN', 'HOTEN']);
                        if (!khamBenhId) khamBenhId = getCI(obj, ['KHAMBENHID']);
                        if (!benhNhanId) benhNhanId = getCI(obj, ['BENHNHANID']);
                        if (!hoSoBenhAnId) hoSoBenhAnId = getCI(obj, ['HOSOBENHANID']);
                        if (!thoiGianBd) thoiGianBd = getCI(obj, ['THOIGIANBD']);
                        if (!ngayTiepNhan) ngayTiepNhan = getCI(obj, ['NGAYTIEPNHAN']);
                        if (!phongId) { const v = getCI(obj, ['PHONGID']); if (/^\d+$/.test(v)) phongId = v; }
                        if (!pkId) { const v = getCI(obj, ['PHONGKHAMDANGKYID']); if (/^\d+$/.test(v)) pkId = v; }
                    };
                    pick(rowData);
                    if (!tnId || !khamBenhId || !benhNhanId || !hoSoBenhAnId || !phongId || !pkId) {
                        pick($(table).jqGrid('getLocalRow', tr.id));
                    }
                }
            } catch (e) {}
        }

        if (tnId) {
            saveGridMeta(tnId, { name, khamBenhId, benhNhanId, hoSoBenhAnId, thoiGianBd, ngayTiepNhan, phongId, pkId });
            if (Object.keys(rowRaw).length) rowRawByTn.set(String(tnId), rowRaw);
        }

        return { tnId, name, khamBenhId, benhNhanId, hoSoBenhAnId, thoiGianBd, ngayTiepNhan };
    }

    function showCached(tnId) {
        const c = cacheByTn.get(tnId);
        if (!isCacheReady(c)) return false;
        isLoading = false;
        lastResult = analyzeCase(tnId, c.info, c.items, '', false);
        activeWinName = c.info?.TENBENHNHAN || activeWinName;
        pushHistory(lastResult);
        view = 'case';
        renderPanel();
        return true;
    }

    function onDocClick(e, doc, win) {
        if (e.target && e.target.closest && e.target.closest('#hak-root')) return;
        const tr = e.target && e.target.closest ? e.target.closest('tr.jqgrow, tr[role="row"]') : null;
        if (!tr) return;

        const { tnId, name } = extractRowInfo(tr, win);
        if (!tnId) return;

        lastTiepNhanId = tnId;
        activeWinName = name || '';
        statusMsg = '';
        quietMsg = '';
        updateIdInput(true);
        try { bnChonBN(tnId, name); } catch (er) {}

        if (autoInspectTimer) clearTimeout(autoInspectTimer);
        if (showCached(tnId)) return;

        isLoading = true;
        view = 'case';
        renderPanel();

        autoInspectTimer = setTimeout(() => {
            if (!showCached(tnId)) inspectCase(tnId, true, true);
        }, 450);
    }

    function attachListenersToDoc(doc, win) {
        if (!doc || attachedDocs.has(doc)) return;
        attachedDocs.add(doc);
        try {
            doc.addEventListener('click', (e) => onDocClick(e, doc, win), true);
            doc.addEventListener('click', (e) => { try { bnClickNut(e, win); } catch (er) {} }, true);
        } catch (e) {}
        // 6.0.14: chỉ quét lại khung khi có iframe được thêm / bớt
        try {
            const MO = (win && win.MutationObserver) || window.MutationObserver;
            const coIframe = (n) => n && n.nodeType === 1 && (n.tagName === 'IFRAME' || (n.querySelector && n.querySelector('iframe')));
            const mo = new MO(list => {
                for (const m of list) {
                    for (const n of m.addedNodes) if (coIframe(n)) { henQuetKhung(); return; }
                    for (const n of m.removedNodes) if (coIframe(n)) { henQuetKhung(); return; }
                }
            });
            mo.observe(doc.documentElement || doc, { childList: true, subtree: true });
        } catch (e) {}
    }

    let henQuet = null;
    function henQuetKhung() {
        if (henQuet) return;
        henQuet = setTimeout(() => {
            henQuet = null;
            try { hookAllWindows(); } catch (e) {}
            try { bnTheoDoiPopup(); } catch (e) {}
        }, 300);
    }

    // 6.0.13: gắn vào mọi khung, kể cả popup lồng nhiều tầng; gắn ngay khi khung vừa tải xong
    function hookDocTree(doc, depth) {
        if (!doc || depth > 6) return;
        let iframes = [];
        try { iframes = doc.querySelectorAll('iframe'); } catch (e) { return; }
        iframes.forEach(fr => {
            try {
                if (!fr.__hisadKtLoad) {
                    fr.__hisadKtLoad = true;
                    fr.addEventListener('load', () => { try { hookAllWindows(); } catch (e) {} });
                }
                const win = fr.contentWindow;
                const d = fr.contentDocument || (win && win.document);
                if (win && !win.__hisadXhrHooked && win.XMLHttpRequest) hookXhr(win);
                if (d) { attachListenersToDoc(d, win); hookDocTree(d, depth + 1); }
            } catch (e) {}
        });
    }
    function hookAllWindows() {
        attachListenersToDoc(document, window);
        hookDocTree(document, 0);
    }

    // ---------- Chặn XHR của HIS (chỉ đọc) ----------
    function sniffRequest(xhr, method, url, body) {
        if (!url || !url.includes('RestService')) return;
        const str = typeof body === 'string' ? body : '';
        try {
            if (str.startsWith('{')) {
                const j = JSON.parse(str);
                if (j.uuid) lastUuid = j.uuid;
                if (j.func === 'ajaxCALL_SP_O' || j.func === 'ajaxCALL_SP_S') {
                    lastJsonUrl = url;
                }
                if (Array.isArray(j.params) && /^VPI01T001\.(05|06|11)$/.test(j.params[0]) && j.params[1]) {
                    const tn = String(j.params[1]).trim();
                    if (/^\d{4,}$/.test(tn)) {
                        if (j.params[0] === 'VPI01T001.11') {
                            xhr.__hisSp = '11';
                            xhr.__hisTn = tn;
                        }
                        lastTiepNhanId = tn;
                    }
                }
            } else if (str.includes('postData=') || url.includes('postData=')) {
                lastPagingMethod = (method || 'POST').toUpperCase();
                lastPagingUrl = url.split('?')[0];
                const rawSrc = str.includes('postData=') ? str : (url.split('?')[1] || '');
                const m = rawSrc.match(/postData=([^&]+)/);
                if (m) {
                    const j = JSON.parse(decodeURIComponent(m[1].replace(/\+/g, ' ')));
                    if (j.uuid) lastUuid = j.uuid;
                    if (Array.isArray(j.options) && j.params?.[0] === 'VPI01T001.21') {
                        const tn = j.options.find(o => o.name === '[0]')?.value;
                        if (tn) {
                            xhr.__hisSp = '21';
                            xhr.__hisTn = String(tn).trim();
                            try {
                                const p = new URLSearchParams(rawSrc);
                                xhr.__hisPage = p.get('page') || '1';
                            } catch (e) {
                                xhr.__hisPage = '1';
                            }
                            lastTiepNhanId = xhr.__hisTn;
                        }
                    }
                }
            }
        } catch (e) {}
    }

    // ---------- 6.0.11: ⏺ Ghi lệnh HIS (chỉ tên lệnh, không ghi dữ liệu) ----------
    const rec = { on: false, until: 0, list: [], timer: null };
    const REC_GIAY = 60, REC_TOI_DA = 400;
    function moTaLenh(url, body) {
        const o = { path: '', func: '', sp: '' };
        try { o.path = new URL(String(url || ''), location.href).pathname; } catch (e) { o.path = String(url || '').split('?')[0]; }
        const doc = (txt) => {
            if (!txt) return;
            try {
                let j = null;
                const t = String(txt);
                if (t.trim().startsWith('{')) j = JSON.parse(t);
                else {
                    const m = t.match(/(?:^|[?&])postData=([^&]+)/);
                    if (m) j = JSON.parse(decodeURIComponent(m[1].replace(/\+/g, ' ')));
                    else {
                        const f = t.match(/(?:^|[?&])func=([^&]+)/);
                        if (f) o.func = o.func || decodeURIComponent(f[1]);
                    }
                }
                if (j) {
                    o.func = o.func || String(j.func || '');
                    if (Array.isArray(j.params) && j.params.length) o.sp = o.sp || String(j.params[0]).slice(0, 60);
                }
            } catch (e) {}
        };
        doc(typeof body === 'string' ? body : (body && typeof body.toString === 'function' && !(body instanceof Blob) ? body.toString() : ''));
        doc(String(url || '').split('?')[1] || '');
        return o;
    }
    function khungCua(win) {
        try { const fe = win.frameElement; if (fe) return fe.id || fe.name || (fe.src || '').split('?')[0].split('/').pop() || 'iframe'; } catch (e) { return 'iframe khác nguồn'; }
        return 'trang chính';
    }
    function ghiLenh(win, method, url, body, xhr) {
        if (!rec.on || Date.now() > rec.until || rec.list.length >= REC_TOI_DA) return;
        const d = new Date(), mt = moTaLenh(url, body);
        const e = { gio: pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()), khung: khungCua(win), method: String(method || 'GET').toUpperCase(), path: mt.path, func: mt.func, sp: mt.sp, kq: '…' };
        rec.list.push(e);
        if (xhr) xhr.addEventListener('loadend', function () {
            try {
                if (!this.status) { e.kq = '✖ không trả lời'; return; }
                if (this.status >= 400) { e.kq = '✖ HTTP ' + this.status; return; }
                const t = String(this.responseText || '').trim();
                if (t.startsWith('{')) {
                    const j = JSON.parse(t);
                    if (j.error_code && j.error_code !== 0 && j.error_code !== '0') { e.kq = '✖ ' + String(j.error_msg || 'lỗi ' + j.error_code).slice(0, 80); return; }
                }
                e.kq = '✔';
            } catch (er) { e.kq = '✔ (không đọc được kết quả)'; }
        });
    }
    function chuGhi() {
        return ['Kiểm Tra Lỗi ' + SCRIPT_VERSION + ' – ghi lệnh HIS (chỉ tên lệnh, không có dữ liệu) – ' + rec.list.length + ' lệnh']
            .concat(rec.list.map((e, i) => `${i + 1}. ${e.gio} · ${e.khung} · ${e.method} ${e.path}${e.func ? ' · ' + e.func : ''}${e.sp ? ' · ' + e.sp : ''} · ${e.kq}`)).join('\n');
    }
    function capNhatGhi() {
        const st = document.getElementById('hak-recst');
        if (st) st.textContent = rec.on ? `⏺ Đang ghi… còn ${Math.max(0, Math.ceil((rec.until - Date.now()) / 1000))}s · ${rec.list.length} lệnh` : (rec.list.length ? `Đã ghi ${rec.list.length} lệnh` : '');
        const ta = document.getElementById('hak-rectxt');
        if (ta) ta.value = chuGhi();
    }
    function batDauGhi() {
        hookAllWindows();
        rec.list = []; rec.on = true; rec.until = Date.now() + REC_GIAY * 1000;
        if (rec.timer) clearInterval(rec.timer);
        rec.timer = setInterval(() => { if (Date.now() > rec.until) dungGhi(); else capNhatGhi(); }, 1000);
        renderPanel();
    }
    function dungGhi() {
        rec.on = false;
        if (rec.timer) { clearInterval(rec.timer); rec.timer = null; }
        renderPanel();
    }

    function hookXhr(targetWin) {
        if (!targetWin || targetWin.__hisadXhrHooked || !targetWin.XMLHttpRequest) return;
        targetWin.__hisadXhrHooked = true;
        const origOpen = targetWin.XMLHttpRequest.prototype.open;
        const origSend = targetWin.XMLHttpRequest.prototype.send;
        targetWin.XMLHttpRequest.prototype.open = function (method, url) {
            this.__hisMethod = String(method || 'GET').toUpperCase();
            this.__hisUrl = String(url || '');
            this.__hisSp = '';
            this.__hisTn = '';
            this.__hisPage = '';
            return origOpen.apply(this, arguments);
        };
        targetWin.XMLHttpRequest.prototype.send = function (body) {
            try { ghiLenh(targetWin, this.__hisMethod, this.__hisUrl, body, this); } catch (e) {}
            try { bnXhr(this.__hisUrl, body, this); } catch (e) {}
            if (this.__hisUrl && this.__hisUrl.includes('RestService')) {
                sniffRequest(this, this.__hisMethod, this.__hisUrl, body);
                this.addEventListener('load', function () {
                    try {
                        const txt = this.responseText || '';
                        if (this.status && this.status >= 400) return;
                        if (this.__hisSp === '11' && txt.startsWith('{')) {
                            const res = JSON.parse(txt);
                            if (res.error_code && res.error_code !== 0) return;
                            const arr = typeof res.result === 'string'
                                ? JSON.parse(res.result || '[]')
                                : (Array.isArray(res.result) ? res.result : []);
                            if (arr[0]) {
                                if (autoInspectTimer) clearTimeout(autoInspectTimer);
                                const c = getCache(this.__hisTn);
                                c.info = arr[0];
                                lastTiepNhanId = this.__hisTn;
                                activeWinName = arr[0].TENBENHNHAN || activeWinName;
                                isLoading = false;
                                statusMsg = '';
                                const ready = isCacheReady(c);
                                lastResult = analyzeCase(
                                    c.tnId,
                                    c.info,
                                    ready ? c.items : [],
                                    ready ? '' : 'Đang chờ dữ liệu chi tiết...',
                                    !ready
                                );
                                pushHistory(lastResult);
                                updateIdInput(true);
                                renderPanel();
                                ensureExtra(c.tnId);
                            }
                        } else if (this.__hisSp === '21' && txt.startsWith('{')) {
                            const res = JSON.parse(txt);
                            if (res.error_code && res.error_code !== 0) return;
                            if (!Array.isArray(res.rows)) return;
                            const rows = res.rows;
                            const records = Number(res.records) || 0;
                            const page = String(this.__hisPage || '1');
                            const partial = page !== '1' || (records > 0 && records > rows.length);
                            const tn = this.__hisTn;
                            const c = getCache(tn);
                            lastTiepNhanId = tn;
                            if (!partial) {
                                c.items = rows;
                                c.itemsComplete = true;
                                if (c.info) {
                                    isLoading = false;
                                    statusMsg = '';
                                    activeWinName = c.info.TENBENHNHAN || activeWinName;
                                    lastResult = analyzeCase(c.tnId, c.info, c.items, '', false);
                                    pushHistory(lastResult);
                                    updateIdInput(true);
                                    renderPanel();
                                    ensureExtra(c.tnId);
                                }
                            } else if (!isCacheReady(c) && !inflight.has(tn)) {
                                inspectCase(tn, true, true);
                            }
                        }
                    } catch (e) {}
                });
            }
            return origSend.apply(this, arguments);
        };
    }

    // ---------- Gọi dữ liệu ----------
    function findUuid() {
        if (lastUuid) return lastUuid;
        if (typeof window.uuid === 'string' && window.uuid.length > 20) return window.uuid;
        for (const f of [() => window.RestInfo && window.RestInfo.uuid, () => window.ajaxSvc && window.ajaxSvc.uuid, () => window.jsonrpc && window.jsonrpc.AjaxJson && window.jsonrpc.AjaxJson.uuid]) {
            try { const v = f(); if (v) return String(v); } catch (e) {}
        }
        return '';
    }

    async function parseJsonSafe(resp, label) {
        const text = await resp.text();
        if (!resp.ok) {
            const snippet = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180);
            throw new Error(`${label} lỗi HTTP ${resp.status} (${snippet || 'không có chi tiết'})`);
        }
        if (text.trim().startsWith('<')) {
            throw new Error(`${label} trả về HTML thay vì JSON.`);
        }
        return JSON.parse(text);
    }

    function callRestJson(payload, label = 'Dữ liệu ca bệnh') {
        const url = lastJsonUrl || lastPagingUrl || '/vnpthis/RestService';
        return fetch(url, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json; charset=UTF-8',
                'X-Requested-With': 'XMLHttpRequest'
            },
            body: JSON.stringify(payload)
        }).then(r => parseJsonSafe(r, label));
    }

    // Gọi ajaxExecuteQueryPaging (NT.024.DSPHIEUCLS, NT.024.DSTHUOCVT) – 6.0.8: GET trước (như QLBA), lỗi mới thử POST
    async function callPagingQueryRaw(spName, options, uuid, sidx = '', rowsPer = 500) {
        const baseUrl = (lastPagingUrl || lastJsonUrl || '/vnpthis/RestService').split('?')[0];
        const p = new URLSearchParams();
        p.set('postData', JSON.stringify({ func: 'ajaxExecuteQueryPaging', uuid, params: [spName], options }));
        p.set('_search', 'false');
        p.set('nd', String(Date.now()));
        p.set('rows', String(rowsPer));
        p.set('page', '1');
        p.set('sidx', sidx);
        p.set('sord', 'asc');
        const qs = p.toString();
        const tries = [
            () => fetch(`${baseUrl}?${qs}`, { method: 'GET', credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } }),
            () => fetch(baseUrl, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' }, body: qs })
        ];
        let lastErr = null;
        for (const t of tries) {
            try {
                const json = await parseJsonSafe(await t(), spName);
                if (json?.error_code && json.error_code !== 0 && json.error_code !== '0') throw new Error(json.error_msg || 'HIS báo lỗi');
                if (!Array.isArray(json?.rows)) throw new Error('không trả danh sách dòng');
                return json.rows;
            } catch (e) { lastErr = e; }
        }
        throw lastErr || new Error(spName + ': lỗi không rõ');
    }

    async function callPagingQuery(spName, options, uuid, sidx = '', rowsPer = 500) {
        try { return await callPagingQueryRaw(spName, options, uuid, sidx, rowsPer); } catch (e) { return []; }
    }

    // Gọi bổ sung người thực hiện từ NT.024.DSPHIEUCLS & NT.024.DSTHUOCVT (ưu tiên lấy ID từ lưới jqGrid)
    async function fetchExtraActors(tnId, info, uuid) {
        const key = String(tnId);
        if (extraActorsCache.has(key)) return extraActorsCache.get(key);

        const extra = {
            doctor: '',          // người tạo dòng CLS / thuốc đầu tiên (dự phòng thấp)
            bsXuTri: '',         // 6.0.8: EV002 BSXUTRI / BSXUTRI2
            raVienActor: '',
            tiepNhanActor: '',
            ngayBd: '',          // EV002 NGAY_BD
            thoiGianRaVien: '',  // EV002 THOIGIANRAVIEN
            bySoPhieu: {},       // SOPHIEU -> người chỉ định / người kê / người tạo phiếu
            kbBySoPhieu: {},     // SOPHIEU phiếu dịch vụ khám bệnh (DSPHIEUCLS loại 3) -> NGUOITAO
            kbAny: ''            // chỉ 1 người tạo phiếu khám
        };

        const gMeta = gridMetaByTn.get(key) || {};
        const khamBenhId = gMeta.khamBenhId || getCI(info, ['KHAMBENHID', 'KHAMBENH_ID']);
        const benhNhanId = gMeta.benhNhanId || getCI(info, ['BENHNHANID', 'BENHNHAN_ID']);
        const hoSoBenhAnId = gMeta.hoSoBenhAnId || getCI(info, ['HOSOBENHANID', 'HOSOBENHAN_ID']);
        const phongId = gMeta.phongId || getCI(info, ['PHONGID']);

        if (!khamBenhId || !benhNhanId) return extra;   // 6.0.8: không lưu – lần sau có ID từ lưới sẽ gọi lại

        const saveRows = (rows, actorKeys, laKB) => {
            const kbNguoi = new Set();
            for (const row of rows) {
                if (!row || typeof row !== 'object') continue;
                const sp = getCI(row, ['SOPHIEU', 'SO_PHIEU', 'MAPHIEU']);
                const who = findPersonSmart(row, actorKeys, /(NGUOITAO_CLS|NGUOITAO|NGUOICAPNHAT|CHIDINH|NGUOIKE)/);
                if (sp && who && !extra.bySoPhieu[sp]) extra.bySoPhieu[sp] = who;
                if (laKB) {
                    if (sp && who && !extra.kbBySoPhieu[sp]) extra.kbBySoPhieu[sp] = who;
                    if (who) kbNguoi.add(who);
                } else if (!extra.doctor && who) extra.doctor = who;
            }
            if (laKB && kbNguoi.size === 1) extra.kbAny = [...kbNguoi][0];
        };
        const optCls = (loai) => [
            { name: '[0]', value: String(khamBenhId) },
            { name: '[1]', value: String(benhNhanId) },
            { name: '[2]', value: loai },
            { name: '[3]', value: -1 }
        ];

        try {
            const [cls1 = [], cls2 = [], cls3 = [], thuocRows = [], ev2 = []] = await Promise.all([
                callPagingQuery('NT.024.DSPHIEUCLS', optCls(1), uuid, 'KHOADIEUTRI asc, ', 500),
                callPagingQuery('NT.024.DSPHIEUCLS', optCls(2), uuid, 'KHOADIEUTRI asc, ', 500),
                callPagingQuery('NT.024.DSPHIEUCLS', optCls(3), uuid, 'KHOADIEUTRI asc, ', 500),
                hoSoBenhAnId ? callPagingQuery('NT.024.DSTHUOCVT', [
                    { name: '[0]', value: String(khamBenhId) },
                    { name: '[1]', value: String(benhNhanId) },
                    { name: '[2]', value: '7;' },
                    { name: '[3]', value: String(hoSoBenhAnId) }
                ], uuid, '', 200) : Promise.resolve([]),
                phongId ? callSpO('NGT02K001.EV002', khamBenhId + '$' + phongId, uuid).catch(() => []) : Promise.resolve([])
            ]);
            saveRows(cls1, ['NGUOITAO_CLS', 'NGUOITAO', 'NGUOICAPNHAT'], false);
            saveRows(cls2, ['NGUOITAO_CLS', 'NGUOITAO', 'NGUOICAPNHAT'], false);
            saveRows(thuocRows, ['NGUOITAO', 'NGUOICAPNHAT'], false);
            saveRows(cls3, ['NGUOITAO', 'NGUOITAO_CLS', 'NGUOICAPNHAT'], true);
            const a = ev2[0];
            if (a) {
                const bs = [getCI(a, ['BSXUTRI']), getCI(a, ['BSXUTRI2'])].find(isLikelyPersonName) || '';
                extra.bsXuTri = bs;
                extra.raVienActor = bs;
                extra.ngayBd = getCI(a, ['NGAY_BD']);
                extra.thoiGianRaVien = getCI(a, ['THOIGIANRAVIEN']);
            }
        } catch (e) {}

        extraActorsCache.set(key, extra);
        return extra;
    }

    // 6.0.8: khi HIS tự tải ca (chặn XHR) – lấy thêm người thực hiện rồi phân tích lại
    function ensureExtra(tnId) {
        const key = String(tnId);
        if (extraActorsCache.has(key)) return;
        const c = cacheByTn.get(key), uuid = findUuid();
        if (!c || !c.info || !uuid) return;
        fetchExtraActors(key, c.info, uuid).then(() => {
            if (!extraActorsCache.has(key) || !lastResult || String(lastResult.tnId) !== key) return;
            const cc = cacheByTn.get(key);
            lastResult = isCacheReady(cc) ? analyzeCase(key, cc.info, cc.items, '', false)
                : analyzeCase(key, lastResult.info, [...lastResult.kbItems, ...lastResult.clsItems, ...lastResult.thuocItems], lastResult.warning21, lastResult.incomplete);
            renderPanel();
        }).catch(() => {});
    }

    async function callRestPaging21(tnId, uuid, page = 1, rowsPer = 1000) {
        const baseUrl = (lastPagingUrl || lastJsonUrl || '/vnpthis/RestService').split('?')[0];
        const postDataObj = {
            func: 'ajaxExecuteQueryPaging',
            uuid,
            params: ['VPI01T001.21'],
            options: [
                { name: '[0]', value: String(tnId) },
                { name: '[1]', value: '0' }
            ]
        };
        const buildFormStr = (sidxVal) => {
            const p = new URLSearchParams();
            p.set('postData', JSON.stringify(postDataObj));
            p.set('_search', 'false');
            p.set('nd', String(Date.now()));
            p.set('rows', String(rowsPer));
            p.set('page', String(page));
            p.set('sidx', sidxVal);
            p.set('sord', 'asc');
            return p.toString();
        };

        let attempts = [
            { id: 'post', method: 'POST', body: buildFormStr('') },
            { id: 'get', method: 'GET', qs: buildFormStr('') },
            { id: 'post_sidx', method: 'POST', body: buildFormStr('DOITUONG asc, NHOM_MABHYT asc') }
        ];
        const preferId = last21AttemptId || (lastPagingMethod === 'GET' ? 'get' : '');
        if (preferId) {
            attempts = attempts.filter(a => a.id === preferId).concat(attempts.filter(a => a.id !== preferId));
        }

        let lastErr = null;
        for (const a of attempts) {
            try {
                let r;
                if (a.method === 'GET') {
                    r = await fetch(`${baseUrl}?${a.qs}`, {
                        method: 'GET',
                        credentials: 'same-origin',
                        headers: { 'X-Requested-With': 'XMLHttpRequest' }
                    });
                } else {
                    r = await fetch(baseUrl, {
                        method: 'POST',
                        credentials: 'same-origin',
                        headers: {
                            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: a.body
                    });
                }
                const json = await parseJsonSafe(r, 'Dữ liệu chi tiết');
                if (json?.error_code && json.error_code !== 0) {
                    throw new Error(json.error_msg || 'Dữ liệu chi tiết báo lỗi');
                }
                if (!Array.isArray(json?.rows)) {
                    throw new Error('Không trả danh sách dòng chi tiết.');
                }
                last21AttemptId = a.id;
                return { rows: json.rows, records: Number(json.records) || 0, total: Number(json.total) || 0 };
            } catch (e) {
                lastErr = e;
            }
        }
        throw lastErr || new Error('Tải dữ liệu chi tiết thất bại');
    }

    async function fetch21All(tnId, uuid) {
        const size = Math.max(50, Math.round(+settings.pageSize || 1000));
        const MAX_PAGES = 50;
        const first = await callRestPaging21(tnId, uuid, 1, size);
        let rows = first.rows.slice();
        const records = first.records;
        let page = 1;
        let lastLen = first.rows.length;
        let stopReason = '';
        const sig1 = first.rows.length ? JSON.stringify(first.rows[0]) : '';

        while (page < MAX_PAGES) {
            const needMore = records > 0 ? rows.length < records : lastLen >= size;
            if (!needMore) break;
            page++;
            const nx = await callRestPaging21(tnId, uuid, page, size);
            if (!nx.rows.length) { stopReason = 'empty'; break; }
            if (sig1 && JSON.stringify(nx.rows[0]) === sig1) { stopReason = 'dup'; break; }
            rows = rows.concat(nx.rows);
            lastLen = nx.rows.length;
        }
        if (page >= MAX_PAGES) stopReason = stopReason || 'max';

        let complete = true;
        let note = '';
        if (records > 0) {
            complete = rows.length >= records;
            if (!complete) note = `Dữ liệu chưa đủ: mới lấy được ${rows.length}/${records} dòng (${page} trang).`;
        } else if (lastLen >= size && (stopReason === 'dup' || stopReason === 'max')) {
            complete = false;
            note = `Dữ liệu chưa đủ: HIS không trả tổng số dòng và trang sau không đọc được (đã lấy ${rows.length} dòng).`;
        }
        return { rows, records, pages: page, complete, note };
    }

    async function fetchCaseData(tnId, uuid) {
        const res11 = await callRestJson({
            func: 'ajaxCALL_SP_O',
            params: ['VPI01T001.11', tnId, 0],
            uuid
        });
        if (res11?.error_code && res11.error_code !== 0) {
            throw new Error(res11.error_msg || 'Lỗi tải thông tin ca bệnh');
        }
        const infoList = typeof res11?.result === 'string'
            ? JSON.parse(res11.result || '[]')
            : (Array.isArray(res11?.result) ? res11.result : []);
        const info = infoList[0] || null;
        if (!info) throw new Error('Không tìm thấy dữ liệu bệnh nhân.');

        const c = getCache(tnId);
        c.info = info;

        let items = [];
        let warning21 = '';
        let incomplete = false;
        try {
            const [r21] = await Promise.all([
                fetch21All(tnId, uuid),
                fetchExtraActors(tnId, info, uuid)
            ]);
            items = r21.rows;
            if (r21.complete) {
                c.items = items;
                c.itemsComplete = true;
            } else {
                incomplete = true;
                warning21 = r21.note;
            }
        } catch (err21) {
            warning21 = (err21?.message || String(err21)) + ' — chưa lưu, lần sau sẽ tự gọi lại.';
            if (isCacheReady(c)) {
                items = c.items;
                warning21 += ' Đang hiện dữ liệu chi tiết đã lấy trước đó.';
            } else {
                incomplete = true;
            }
        }
        return { info, items, warning21, incomplete };
    }

    async function inspectCase(tiepNhanId, forceFresh = false, silent = false) {
        const tnId = String(tiepNhanId || '').trim();
        const report = (msg) => {
            if (silent) quietMsg = msg;
            else statusMsg = msg;
        };
        if (!tnId) {
            report('Hãy bấm vào tên bệnh nhân trên danh sách HIS để kiểm tra.');
            isLoading = false;
            renderPanel();
            return;
        }
        if (!/^\d+$/.test(tnId)) {
            report('Chưa xác định được bệnh nhân cần kiểm tra. Hãy bấm vào tên bệnh nhân trên danh sách HIS.');
            isLoading = false;
            renderPanel();
            return;
        }

        const cached = cacheByTn.get(tnId);
        if (!forceFresh && isCacheReady(cached)) {
            lastTiepNhanId = tnId;
            activeWinName = cached.info?.TENBENHNHAN || activeWinName;
            statusMsg = '';
            quietMsg = '';
            lastResult = analyzeCase(tnId, cached.info, cached.items, '', false);
            pushHistory(lastResult);
            updateIdInput(true);
            if (!silent) view = 'case';
            renderPanel();
            return;
        }

        const uuid = findUuid();
        if (!uuid) {
            isLoading = false;
            report(`Đã chọn bệnh nhân${activeWinName ? ' ' + activeWinName : ''} nhưng chưa có phiên làm việc. Hãy bấm tải lại 1 thao tác trên HIS rồi nhấn 🔍 Kiểm tra.`);
            renderPanel();
            return;
        }
        if (inflight.has(tnId)) return;
        inflight.add(tnId);

        isLoading = true;
        statusMsg = '';
        quietMsg = '';
        if (!silent) view = 'case';
        renderPanel();

        try {
            const d = await fetchCaseData(tnId, uuid);
            lastTiepNhanId = tnId;
            activeWinName = d.info?.TENBENHNHAN || activeWinName;
            lastResult = analyzeCase(tnId, d.info, d.items, d.warning21, d.incomplete);
            pushHistory(lastResult);
            updateIdInput(true);
        } catch (err) {
            report('Lỗi kiểm tra: ' + (err?.message || err));
        } finally {
            inflight.delete(tnId);
            isLoading = false;
            renderPanel();
        }
    }

    function clearCurrent() {
        lastResult = null;
        lastTiepNhanId = '';
        activeWinName = '';
        statusMsg = '';
        quietMsg = '';
        const inp = document.getElementById('hak-tnid');
        if (inp) inp.value = '';
        view = 'case';
        renderPanel();
    }

    // ---------- 6.0.7: 🧾 Dữ liệu thô – dò tên trường người thực hiện (chỉ đọc) ----------
    const RAW_KEEP_RE = /(NGUOI|BACSI|(^|_)BS|BS(_|$)|NHANVIEN|(^|_)NV|USER|SOPHIEU|MAPHIEU|^TEN|LOAIPHIEU|LOAIDICHVU|TRANGTHAI_PHIEU|^NGAY|THOIGIAN)/;
    const RAW_DROP_RE = /(TENBENHNHAN|HOTEN|HO_TEN|TEN_BN|TENBN|CMND|CCCD|SOCMT|DIACHI|SDT|DIENTHOAI|BHYT|NGAYSINH|NAMSINH|MABENHNHAN|NGHENGHIEP|DANTOC|QUOCTICH|NGUOINHA|NGUOI_NHA|NGUOILIENHE|GIAMHO|THANNHAN)/;
    function rawPick(obj) {
        if (!obj || typeof obj !== 'object') return '(không có dữ liệu)';
        const out = [];
        for (const [k, v] of Object.entries(obj)) {
            const K = k.toUpperCase();
            if (RAW_DROP_RE.test(K) || !RAW_KEEP_RE.test(K)) continue;
            if (v == null || String(v).trim() === '') continue;
            out.push(K + '=' + String(v).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60));
        }
        return out.length ? out.join(' | ') : '(không có trường người / phiếu)';
    }
    async function callSpO(name, param, uuid) {
        const res = await callRestJson({ func: 'ajaxCALL_SP_O', params: [name, param, 0], uuid }, name);
        if (res?.error_code && res.error_code !== 0 && res.error_code !== '0') throw new Error(res.error_msg || 'HIS báo lỗi');
        let v = res?.result;
        if (typeof v === 'string') v = v.trim() ? JSON.parse(v) : [];
        return Array.isArray(v) ? v : (v ? [v] : []);
    }
    async function dumpRaw() {
        if (rawBusy) return;
        const tnId = String(lastTiepNhanId || '').trim();
        if (!/^\d+$/.test(tnId)) { rawDump = 'Hãy bấm vào tên bệnh nhân trên danh sách HIS trước, rồi quay lại ⚙️ bấm 🧾.'; renderPanel(); return; }
        const uuid = findUuid();
        if (!uuid) { rawDump = 'Chưa có phiên làm việc – bấm 1 thao tác trên HIS rồi thử lại.'; renderPanel(); return; }
        rawBusy = true; rawDump = '⏳ Đang lấy dữ liệu thô…'; renderPanel();
        const L = ['Kiểm Tra Lỗi ' + SCRIPT_VERSION + ' – dữ liệu thô (đã bỏ thông tin cá nhân bệnh nhân) – ' + new Date().toLocaleString('vi-VN')];
        const g = gridMetaByTn.get(tnId) || {};
        const sec = (t) => L.push('', '### ' + t);
        try {
            sec('Dòng lưới bệnh nhân');
            L.push(rawPick(rowRawByTn.get(tnId)));
            L.push('(ID: khám bệnh ' + (g.khamBenhId ? 'có' : 'THIẾU') + ', bệnh nhân ' + (g.benhNhanId ? 'có' : 'THIẾU') + ', HSBA ' + (g.hoSoBenhAnId ? 'có' : 'THIẾU') + ', PHONGID ' + (g.phongId ? 'có' : 'THIẾU') + ', PHONGKHAMDANGKYID ' + (g.pkId ? 'có' : 'THIẾU') + ')');

            let c = cacheByTn.get(tnId);
            if (!isCacheReady(c)) { try { await fetchCaseData(tnId, uuid); } catch (e) { L.push('⚠ tải VPI01T001: ' + (e?.message || e)); } c = cacheByTn.get(tnId); }
            sec('VPI01T001.11 (thông tin ca)');
            L.push(rawPick(c && c.info));
            const items = (c && Array.isArray(c.items)) ? c.items : [];
            const kb = items.filter(isKbRow), th = items.filter(isThuocRow), cls = items.filter(x => !isKbRow(x) && !isThuocRow(x));
            sec('VPI01T001.21 – dòng Phiếu khám (' + kb.length + ')'); kb.slice(0, 2).forEach(x => L.push(rawPick(x)));
            sec('VPI01T001.21 – dòng Thuốc (' + th.length + ')'); th.slice(0, 2).forEach(x => L.push(rawPick(x)));
            sec('VPI01T001.21 – dòng CLS / DV (' + cls.length + ')'); cls.slice(0, 2).forEach(x => L.push(rawPick(x)));

            const kbId = g.khamBenhId || getCI(c && c.info, ['KHAMBENHID']);
            const bnId = g.benhNhanId || getCI(c && c.info, ['BENHNHANID']);
            const hsId = g.hoSoBenhAnId || getCI(c && c.info, ['HOSOBENHANID']);
            for (const loai of [1, 2, 3]) {
                sec('NT.024.DSPHIEUCLS loại ' + loai);
                if (!kbId || !bnId) { L.push('bỏ qua – thiếu KHAMBENHID / BENHNHANID'); continue; }
                try {
                    const rows = await callPagingQueryRaw('NT.024.DSPHIEUCLS', [{ name: '[0]', value: String(kbId) }, { name: '[1]', value: String(bnId) }, { name: '[2]', value: loai }, { name: '[3]', value: -1 }], uuid, 'KHOADIEUTRI asc, ', 500);
                    L.push(rows.length + ' phiếu'); rows.slice(0, 3).forEach(x => L.push(rawPick(x)));
                } catch (e) { L.push('lỗi: ' + (e?.message || e)); }
            }
            sec('NT.024.DSTHUOCVT');
            if (kbId && bnId && hsId) {
                try {
                    const rows = await callPagingQueryRaw('NT.024.DSTHUOCVT', [{ name: '[0]', value: String(kbId) }, { name: '[1]', value: String(bnId) }, { name: '[2]', value: '7;' }, { name: '[3]', value: String(hsId) }], uuid, '', 200);
                    L.push(rows.length + ' phiếu'); rows.slice(0, 3).forEach(x => L.push(rawPick(x)));
                } catch (e) { L.push('lỗi: ' + (e?.message || e)); }
            } else L.push('bỏ qua – thiếu KHAMBENHID / BENHNHANID / HOSOBENHANID');

            const spList = [
                ['NGT02K001.EV002', kbId && g.phongId ? kbId + '$' + g.phongId : ''],
                ['NGT02K002.LAYDL1', kbId && g.phongId && g.pkId ? kbId + '$' + g.phongId + '$' + g.pkId : ''],
                ['NTU01H020.EV001', tnId]
            ];
            for (const [name, param] of spList) {
                sec(name);
                if (!param) { L.push('bỏ qua – thiếu PHONGID / PHONGKHAMDANGKYID trên lưới'); continue; }
                try { const rows = await callSpO(name, param, uuid); L.push(rows.length ? rawPick(rows[0]) : '(trống)'); }
                catch (e) { L.push('lỗi: ' + (e?.message || e)); }
            }
            extraActorsCache.delete(tnId);
            const cc = cacheByTn.get(tnId);
            if (cc && cc.info) {
                await fetchExtraActors(tnId, cc.info, uuid);
                const r = analyzeCase(tnId, cc.info, cc.items || [], '', !isCacheReady(cc));
                sec('Script ' + SCRIPT_VERSION + ' đang chọn');
                L.push('BS: ' + (r.doctor || 'Chưa rõ') + ' | ' + r.milestones.filter(m => m.actorLabel).map(m => m.label.replace(/^\d+\.\s*/, '') + ': ' + (m.actor || '—')).join(' | '));
                if (lastResult && String(lastResult.tnId) === tnId) lastResult = r;
            }
        } catch (e) {
            L.push('', '✖ ' + (e?.message || e));
        } finally {
            rawBusy = false;
            rawDump = L.join('\n');
            renderPanel();
        }
    }

    // ---------- Phân tích ----------
    function pickEarliest(arr) {
        const timeFields = fieldsOf('rowTimeFields');
        let skippedBad = 0;
        let skippedCancel = 0;
        const withTime = [];
        const dateOnly = [];
        for (const x of arr) {
            if (isCancelledRow(x)) { skippedCancel++; continue; }
            const raw = getCI(x, timeFields);
            const t = parseHisTime(raw);
            if (!t) { skippedBad++; continue; }
            (t.hasTime ? withTime : dateOnly).push({ x, raw, t });
        }
        let usedDateOnly = false;
        let pool = withTime;
        if (!pool.length && dateOnly.length) { pool = dateOnly; usedDateOnly = true; }
        else skippedBad += dateOnly.length;
        pool.sort((a, b) => a.t.ms - b.t.ms);
        return { first: pool[0] || null, skippedBad, skippedCancel, total: arr.length, usedDateOnly };
    }

    function pickNote(p) {
        const parts = [];
        if (p.skippedBad) parts.push(`bỏ ${p.skippedBad} dòng giờ không đọc được`);
        if (p.skippedCancel) parts.push(`bỏ ${p.skippedCancel} dòng đã huỷ`);
        if (p.usedDateOnly) parts.push('chỉ có ngày, không có giờ');
        return parts.join(', ');
    }

    const ORDER_PAIRS = [
        ['tiepnhan', 'kb', 'Tiếp nhận sau giờ khám'],
        ['kb', 'cls', 'Bắt đầu khám sau chỉ định CLS'],
        ['kb', 'thuoc', 'Bắt đầu khám sau giờ kê đơn thuốc'],
        ['cls', 'duyet_vp', 'Chỉ định CLS sau duyệt VP'],
        ['thuoc', 'duyet_vp', 'Kê đơn thuốc sau duyệt VP'],
        ['ravien', 'duyet_vp', 'Ra viện sau duyệt VP / KT']
    ];

    function validWindow(key, byKey, start) {
        let lower = null;
        let upper = null;
        for (const [a, b] of ORDER_PAIRS) {
            if (b === key && byKey[a]?.t) lower = lower == null ? byKey[a].t.ms : Math.max(lower, byKey[a].t.ms);
            if (a === key && byKey[b]?.t) upper = upper == null ? byKey[b].t.ms : Math.min(upper, byKey[b].t.ms);
        }
        if (start?.t) {
            if (key === 'cls' && settings.ruleCls) lower = Math.max(lower ?? -Infinity, start.t.ms + settings.thrCls * 1000);
            if (key === 'thuoc' && settings.ruleThuoc) lower = Math.max(lower ?? -Infinity, start.t.ms + settings.thrThuoc * 1000);
        }
        const m = byKey[key];
        const label = m ? m.label.replace(/^\d+\.\s*/, '') : key;
        if (lower != null && upper != null && lower > upper) {
            return `${label}: không có khoảng hợp lệ nếu giữ nguyên các mốc còn lại — cần xem lại cả mốc khác.`;
        }
        if (lower != null && upper != null) return `${label}: trong khoảng ${fmtTime(lower)} → ${fmtTime(upper)}`;
        if (lower != null) return `${label}: từ ${fmtTime(lower)} trở đi`;
        if (upper != null) return `${label}: không muộn hơn ${fmtTime(upper)}`;
        return '';
    }

    function analyzeCase(tnId, info, items, warning21, incomplete) {
        items = Array.isArray(items) ? items : [];
        const kbItems = items.filter(isKbRow);
        const thuocItems = items.filter(isThuocRow);
        const clsItems = items.filter(x => !isKbRow(x) && !isThuocRow(x));

        const kbP = pickEarliest(kbItems);
        const clsP = pickEarliest(clsItems);
        const thuocP = pickEarliest(thuocItems);

        const gMeta = gridMetaByTn.get(String(tnId)) || {};
        const extra = Object.assign({ doctor: '', bsXuTri: '', raVienActor: '', tiepNhanActor: '', ngayBd: '', thoiGianRaVien: '', bySoPhieu: {}, kbBySoPhieu: {}, kbAny: '' }, extraActorsCache.get(String(tnId)) || {});
        // 6.0.8: người tạo phiếu dịch vụ khám bệnh (DSPHIEUCLS loại 3) theo SOPHIEU phiếu khám
        const kbSp = kbP.first ? getCI(kbP.first.x, ['SOPHIEU']) : '';
        const nguoiTaoKB = (kbSp && extra.kbBySoPhieu[kbSp]) || extra.kbAny || '';

        const ROW_ACTOR_RE = /(NGUOITAO_CLS|NGUOITAO|NGUOICAPNHAT|CHIDINH|NGUOIKE|NGUOI_KE|NGUOITAO|NGUOI_TAO|NGUOITHUCHIEN|NGUOI_THUCHIEN|BACSI|BS_|^BS|NHANVIEN|TENNV|USER)/;
        const DOC_RE = /(BACSI|BS_|^BS|NGUOIKHAM|NGUOI_KHAM|DIEUTRI)/;
        const TN_ACTOR_RE = /(TIEPNHAN|TIEP_NHAN|NGUOITIEPNHAN|NHANVIEN)/;
        const DUYET_ACTOR_RE = /(DUYET|NGUOIDUYET|KETOAN)/;
        const RV_ACTOR_RE = /(KETTHUC|RAVIEN|RA_VIEN|BACSI)/;

        // Tìm bác sĩ: info -> dữ liệu bổ sung từ CLS/Thuốc -> dòng Phiếu khám / CLS / Thuốc
        let doctor = extra.bsXuTri || findPersonSmart(info, fieldsOf('doctorFields'), DOC_RE) || extra.doctor || '';
        if (!doctor && kbP.first) doctor = findPersonSmart(kbP.first.x, fieldsOf('rowActorFields'), ROW_ACTOR_RE);
        if (!doctor && clsP.first) doctor = findPersonSmart(clsP.first.x, fieldsOf('rowActorFields'), ROW_ACTOR_RE);
        if (!doctor && thuocP.first) doctor = findPersonSmart(thuocP.first.x, fieldsOf('rowActorFields'), ROW_ACTOR_RE);

        const rowActor = (p, fallback = '') => {
            if (!p.first) return '';
            const a = findPersonSmart(p.first.x, fieldsOf('rowActorFields'), ROW_ACTOR_RE);
            if (a) return a;
            const sp = getCI(p.first.x, ['SOPHIEU']);
            if (sp && extra.bySoPhieu[sp]) return extra.bySoPhieu[sp];
            return fallback || 'Chưa rõ';
        };

        const rawTiepNhan = getCI(info, ['NGAYTIEPNHAN', 'NGAYVAO']) || gMeta.ngayTiepNhan || '';
        const rawDuyetVP = getCI(info, ['NGAYDUYET_VP', 'NGAYDUYET']);
        const rawRaVien = getCI(info, ['NGAYRAVIEN', 'NGAY_RA_VIEN']);
        const rawQuyetToan = getCI(info, ['NGAY_QUYET_TOAN', 'NGAYQUYETTOAN']);
        const nguoiDuyet = findPersonSmart(info, fieldsOf('duyetActorFields'), DUYET_ACTOR_RE);
        const nguoiTiepNhan = findPersonSmart(info, fieldsOf('tiepnhanActorFields'), TN_ACTOR_RE) || extra.tiepNhanActor || nguoiTaoKB || '';
        const nguoiRaVien = extra.raVienActor || findPersonSmart(info, fieldsOf('raVienActorFields'), RV_ACTOR_RE) || doctor || '';

        const fromRow = (p, fallbackActor = '') => ({
            raw: p.first ? p.first.raw : '',
            t: p.first ? p.first.t : null,
            source: p.first ? rowLabel(p.first.x) : '',
            note: pickNote(p),
            actor: rowActor(p, fallbackActor)
        });
        // 6.0.9: giờ bắt đầu khám thật (không lấy giờ phiếu khám)
        let startReal = null;
        for (const f of fieldsOf('startFields')) {
            const raw = getCI(info, [f]);
            const t = parseHisTime(raw);
            if (t && t.hasTime) { startReal = { raw, t }; break; }
        }
        if (!startReal && gMeta.thoiGianBd) {
            const t = parseHisTime(gMeta.thoiGianBd);
            if (t) startReal = { raw: gMeta.thoiGianBd, t };
        }
        if (!startReal && extra.ngayBd) {
            const t = parseHisTime(extra.ngayBd);
            if (t) startReal = { raw: extra.ngayBd, t };
        }
        const kbRow = fromRow(kbP, nguoiTaoKB);
        const kbSoPhieu = kbP.first ? getCI(kbP.first.x, ['SOPHIEU']) : '';
        const kbDangKy = kbP.first ? `Phiếu khám${kbSoPhieu ? ' ' + kbSoPhieu : ''} đăng ký lúc ${kbRow.raw}${nguoiTaoKB ? ' (' + nguoiTaoKB + ')' : ''}` : 'Không có dòng phiếu khám trong chi tiết';
        const kbM = startReal
            ? { raw: startReal.raw, t: startReal.t, source: '', note: kbDangKy, actor: doctor || 'Chưa rõ' }
            : (kbP.first
                ? { raw: kbRow.raw, t: kbRow.t, source: kbRow.source, note: 'chưa có giờ bắt đầu khám – tạm dùng giờ đăng ký phiếu khám' + (kbRow.note ? ', ' + kbRow.note : ''), actor: doctor || 'Chưa rõ' }
                : { raw: '', t: null, source: '', note: '', actor: '' });
        const clsM = fromRow(clsP, doctor);
        const thuocM = fromRow(thuocP, extra.bsXuTri ? extra.bsXuTri + ' (BS xử trí)' : doctor);

        const milestones = [
            { key: 'tiepnhan', label: '1. Tiếp nhận', raw: rawTiepNhan, t: parseHisTime(rawTiepNhan), important: false, isRef: false, actor: rawTiepNhan ? (nguoiTiepNhan || 'Chưa rõ') : '', actorLabel: 'Người tiếp nhận' },
            { key: 'kb', label: '2. Bắt đầu khám', ...kbM, important: false, isRef: false, actorLabel: 'BS khám' },
            { key: 'cls', label: '3. Chỉ định CLS / DV', ...clsM, important: false, isRef: false, actorLabel: 'Người chỉ định' },
            { key: 'thuoc', label: '4. Kê đơn thuốc', ...thuocM, important: true, isRef: false, actorLabel: 'Người kê' },
            { key: 'duyet_vp', label: '5. Duyệt viện phí / KT', raw: rawDuyetVP, t: parseHisTime(rawDuyetVP), important: true, isRef: false, actor: rawDuyetVP ? (nguoiDuyet || 'Chưa rõ') : '', actorLabel: 'Người duyệt' },
            { key: 'ravien', label: '6. Ra viện / Kết thúc', raw: rawRaVien, t: parseHisTime(rawRaVien), important: true, isRef: false, actor: rawRaVien ? (nguoiRaVien || 'Chưa rõ') : '', actorLabel: 'Người kết thúc' },
            { key: 'quyettoan', label: 'Quyết toán (tham khảo)', raw: rawQuyetToan, t: parseHisTime(rawQuyetToan), important: false, isRef: true }
        ];

        let prev = null;
        milestones.forEach(m => {
            m.delta = '—';
            m.isErr = false;
            m.isMissingReq = false;
            m.isGapErr = false;
            m.gapNote = '';
            if (m.isRef) {
                m.delta = 'Tham khảo';
                return;
            }
            if (m.t && prev) {
                m.delta = fmtDelta(m.t.ms - prev.t.ms);
            }
            if (m.t) prev = m;
        });

        const byKey = Object.fromEntries(milestones.map(m => [m.key, m]));

        let start = startReal;
        if (!start && settings.startFallbackKb && kbRow.t) {
            start = { raw: kbRow.raw, t: kbRow.t };
        }
        let end = null;
        for (const f of fieldsOf('endFields')) {
            const raw = getCI(info, [f]);
            const t = parseHisTime(raw);
            if (t) { end = { raw, t }; break; }
        }
        if (!end && extra.thoiGianRaVien) {
            const t = parseHisTime(extra.thoiGianRaVien);
            if (t) end = { raw: extra.thoiGianRaVien, t };
        }

        const errors = [];
        const issues = [];
        const actorsOf = (...ms) => ms.map(m => m && m.actor).filter(a => a && a !== 'Chưa rõ');

        for (const [kA, kB, msg] of ORDER_PAIRS) {
            const a = byKey[kA], b = byKey[kB];
            if (a?.t && b?.t && a.t.ms > b.t.ms) {
                a.isErr = true;
                b.isErr = true;
                const text = `${msg}: ${a.raw} > ${b.raw}`;
                errors.push(text);
                const hints = [validWindow(kB, byKey, start), validWindow(kA, byKey, start)].filter(Boolean);
                issues.push({ type: 'order', typeLabel: 'Ngược thứ tự', text, hints, actors: actorsOf(a, b) });
            }
        }

        const missing = [];
        if (byKey.ravien.raw) {
            if (!kbP.first && !incomplete) {
                byKey.kb.isMissingReq = true;
                missing.push('Đã ra viện / kết thúc nhưng chưa có phiếu khám (KB).');
            }
            if (!byKey.duyet_vp.raw) {
                byKey.duyet_vp.isMissingReq = true;
                missing.push('Đã ra viện / kết thúc nhưng chưa duyệt viện phí / KT.');
            }
        }
        missing.forEach(t => issues.push({ type: 'missing', typeLabel: 'Thiếu mốc', text: t, hints: [], actors: [doctor, byKey.ravien.actor].filter(a => a && a !== 'Chưa rõ') }));

        const gaps = [];
        const gapRule = (on, label, target, thrSec, missingText, actorMs, hintKey) => {
            if (!on) return;
            const danhDau = (txt) => { const m = actorMs && actorMs[0]; if (m) { m.isGapErr = true; m.gapNote = txt; } };   // 6.0.10
            const row = { label, thr: `≥ ${fmtSec(thrSec)}`, actual: '—', ok: null, note: '' };
            if (!start) {
                row.note = 'Chưa xác định giờ bắt đầu';
            } else if (!target) {
                if (missingText) {
                    row.ok = false;
                    row.note = missingText;
                    danhDau(missingText);
                    issues.push({ type: 'gap', typeLabel: 'Khoảng cách', text: `${label}: ${missingText}`, hints: [], actors: [doctor, ...actorsOf(...actorMs)].filter(Boolean) });
                } else {
                    row.note = 'Không có mốc này';
                }
            } else {
                const diff = target.t.ms - start.t.ms;
                row.actual = fmtDelta(diff);
                if (diff < 0) {
                    row.ok = false;
                    row.note = 'Sớm hơn giờ bắt đầu';
                    danhDau(`sớm hơn giờ bắt đầu khám ${fmtSec(-diff / 1000)} (ngưỡng ${fmtSec(thrSec)} sau bắt đầu)`);
                } else if (diff < thrSec * 1000) {
                    row.ok = false;
                    row.note = `Chỉ cách ${fmtSec(diff / 1000)} (ngưỡng ${fmtSec(thrSec)})`;
                    danhDau(`chỉ cách ${fmtSec(diff / 1000)} sau bắt đầu khám (ngưỡng ${fmtSec(thrSec)})`);
                } else {
                    row.ok = true;
                }
                if (row.ok === false) {
                    const hint = hintKey
                        ? validWindow(hintKey, byKey, start)
                        : `Giờ kết thúc hợp lệ: từ ${fmtTime(start.t.ms + thrSec * 1000)} trở đi`;
                    issues.push({
                        type: 'gap', typeLabel: 'Khoảng cách',
                        text: `${label}: ${row.note} — bắt đầu ${start.raw}, mốc ${target.raw}`,
                        hints: hint ? [hint] : [], actors: [doctor, ...actorsOf(...actorMs)].filter(Boolean)
                    });
                }
            }
            gaps.push(row);
        };
        gapRule(settings.ruleCls, 'Khám → Chỉ định CLS', clsM.t ? clsM : null, settings.thrCls, '', [byKey.cls], 'cls');
        gapRule(settings.ruleThuoc, 'Khám → Kê đơn thuốc', thuocM.t ? thuocM : null, settings.thrThuoc, '', [byKey.thuoc], 'thuoc');
        gapRule(settings.ruleEnd, 'Khám → Giờ kết thúc', end, settings.thrEnd, 'Chưa ghi giờ kết thúc', [byKey.ravien], '');

        const result = {
            tnId, info, nguoiDuyet, doctor, milestones, errors, issues, missing, gaps, start, end,
            kbItems, thuocItems, clsItems, warning21, incomplete: !!incomplete,
            checkedAt: new Date().toLocaleTimeString('vi-VN')
        };

        if (start) {
            caseSummaries.set(String(tnId), {
                tnId: String(tnId),
                name: info?.TENBENHNHAN || '',
                startMs: start.t.ms,
                startRaw: start.raw,
                endMs: end ? end.t.ms : null,
                endRaw: end ? end.raw : '',
                doctor,
                room: getCI(info, ['ORG_NAME_P']),
                dayKey: dayKeyOf(start.t.ms)
            });
        } else {
            caseSummaries.delete(String(tnId));
        }
        return result;
    }

    // 6.0.14: nhóm so sánh (theo BS, dự phòng theo phòng) dùng chung cho BN liền nhau và chồng ca
    function nhomCua(me) {
        let groupBy = 'doctor';
        let key = me.doctor;
        if (!key && settings.roomFallback && me.room) { groupBy = 'room'; key = me.room; }
        return { groupBy, key };
    }
    function cungNhom(s, me, g) {
        if (s.tnId === me.tnId || s.dayKey !== me.dayKey) return false;
        const k = g.groupBy === 'doctor' ? s.doctor : (s.doctor || s.room);
        return k === g.key;
    }

    function neighborOf(tnKey) {
        const me = caseSummaries.get(String(tnKey));
        if (!me) return { status: 'nostart' };
        const g = nhomCua(me);
        if (!g.key) return { status: 'nodoctor' };
        let prev = null;
        for (const s of caseSummaries.values()) {
            if (!cungNhom(s, me, g)) continue;
            if (s.startMs > me.startMs) continue;
            if (!prev || s.startMs > prev.startMs || (s.startMs === prev.startMs && s.tnId > prev.tnId)) prev = s;
        }
        if (!prev) return { status: 'noprev', key: g.key, groupBy: g.groupBy };
        const gapMs = me.startMs - prev.startMs;
        return { status: gapMs < settings.thrBnGap * 1000 ? 'viol' : 'ok', prev, gapMs, key: g.key, groupBy: g.groupBy };
    }

    function neighborCheck(r) {
        if (!r || !settings.ruleBnGap) return { status: 'off' };
        if (!r.start) return { status: 'nostart' };
        return neighborOf(String(r.tnId));
    }

    // 6.0.14: chồng ca – BN trước cùng BS bắt đầu sớm hơn nhưng kết thúc muộn hơn giờ bắt đầu BN này
    function overlapOf(tnKey) {
        const me = caseSummaries.get(String(tnKey));
        if (!me) return { status: 'nostart' };
        const g = nhomCua(me);
        if (!g.key) return { status: 'nodoctor' };
        let hit = null;
        for (const s of caseSummaries.values()) {
            if (!cungNhom(s, me, g)) continue;
            if (!(s.startMs < me.startMs)) continue;
            if (s.endMs == null || s.endMs <= me.startMs) continue;
            if (!hit || s.startMs > hit.startMs) hit = s;
        }
        return hit ? { status: 'viol', prev: hit, me } : { status: 'ok', me };
    }

    function overlapCheck(r) {
        if (!r || !settings.ruleOverlap) return { status: 'off' };
        if (!r.start) return { status: 'nostart' };
        return overlapOf(String(r.tnId));
    }

    function getIssues(r) {
        if (!r) return [];
        const out = r.issues.slice();
        const nb = neighborCheck(r);
        if (nb.status === 'viol') {
            out.push({
                type: 'neighbor', typeLabel: 'BN liền nhau',
                text: `Giờ bắt đầu chỉ cách BN liền trước ${fmtSec(nb.gapMs / 1000)} (ngưỡng ${fmtSec(settings.thrBnGap)}) — BN trước: ${nb.prev.name || 'Chưa rõ tên'} bắt đầu ${nb.prev.startRaw}`,
                hints: [`Giờ bắt đầu hợp lệ: từ ${fmtTime(nb.prev.startMs + settings.thrBnGap * 1000)} trở đi`],
                actors: [r.doctor].filter(Boolean)
            });
        }
        const ov = overlapCheck(r);
        if (ov.status === 'viol') {
            out.push({
                type: 'overlap', typeLabel: 'Chồng ca',
                text: `Bắt đầu ${ov.me.startRaw} khi BN trước chưa kết thúc — BN trước: ${ov.prev.name || 'Chưa rõ tên'} bắt đầu ${ov.prev.startRaw}, kết thúc ${ov.prev.endRaw}`,
                hints: [`Giờ bắt đầu hợp lệ: từ ${fmtTime(ov.prev.endMs)} trở đi, hoặc giờ kết thúc BN trước không muộn hơn ${fmtTime(ov.me.startMs)}`],
                actors: [r.doctor].filter(Boolean)
            });
        }
        return out;
    }

    function overlapText(ov) {
        switch (ov.status) {
            case 'off': return 'Quy tắc đang tắt';
            case 'nostart': return 'Chưa xác định giờ bắt đầu';
            case 'nodoctor': return 'Chưa rõ bác sĩ';
            case 'ok': return 'Không chồng với BN nào đã kiểm tra — bấm Hàng loạt để so đủ';
            case 'viol': return `Chồng với ${ov.prev.name || 'BN trước'} (bắt đầu ${ov.prev.startRaw}, kết thúc ${ov.prev.endRaw})`;
            default: return '';
        }
    }

    function neighborText(nb) {
        switch (nb.status) {
            case 'off': return 'Quy tắc đang tắt';
            case 'nostart': return 'Chưa xác định giờ bắt đầu';
            case 'nodoctor': return 'Chưa rõ bác sĩ';
            case 'noprev': return `Chưa có BN nào trước đó của ${nb.groupBy === 'room' ? 'phòng' : 'BS'} "${nb.key}" trong các ca đã kiểm tra — bấm Hàng loạt để so đủ`;
            case 'ok':
            case 'viol': return `${fmtDelta(nb.gapMs)} so với ${nb.prev.name || 'BN trước'} (bắt đầu ${nb.prev.startRaw})`;
            default: return '';
        }
    }

    // ---------- Kiểm tra hàng loạt ----------
    function collectGridPatients() {
        // 6.0.14: tìm lưới trong mọi khung, kể cả popup lồng tới 6 tầng
        const docs = [];
        const gom = (doc, win, frame, depth) => {
            if (!doc || depth > 6) return;
            docs.push({ doc, win, frame });
            let ifs = [];
            try { ifs = doc.querySelectorAll('iframe'); } catch (e) { return; }
            ifs.forEach(fr => {
                try {
                    const w = fr.contentWindow;
                    const d = fr.contentDocument || (w && w.document);
                    if (d) gom(d, w, fr, depth + 1);
                } catch (e) {}
            });
        };
        gom(document, window, null, 0);
        let best = null;
        for (const { doc, win, frame } of docs) {
            if (frame && !bnLaHien(frame)) continue;
            let tables = [];
            try { tables = Array.from(doc.querySelectorAll('table.ui-jqgrid-btable')); } catch (e) {}
            for (const table of tables) {
                if (!isVisible(table)) continue;
                const list = [];
                const seen = new Set();
                table.querySelectorAll('tr.jqgrow').forEach(tr => {
                    const { tnId, name } = extractRowInfo(tr, win);
                    if (tnId && !seen.has(tnId)) {
                        seen.add(tnId);
                        list.push({ tnId, name });
                    }
                });
                let records = 0;
                let all = null;
                try {
                    const $ = win && (win.jQuery || win.$);
                    if ($ && $.fn && $.fn.jqGrid) {
                        records = Number($(table).jqGrid('getGridParam', 'records')) || 0;
                        const data = $(table).jqGrid('getGridParam', 'data');
                        if (Array.isArray(data) && data.length > list.length) {
                            const s2 = new Set();
                            all = [];
                            data.forEach(d => {
                                const v = getCI(d, ['TIEPNHANID']);
                                if (/^\d{4,}$/.test(v) && !s2.has(v)) {
                                    s2.add(v);
                                    const pName = getCI(d, ['TENBENHNHAN', 'TEN_BN', 'HOTEN']);
                                    saveGridMeta(v, {
                                        name: pName,
                                        khamBenhId: getCI(d, ['KHAMBENHID']),
                                        benhNhanId: getCI(d, ['BENHNHANID']),
                                        hoSoBenhAnId: getCI(d, ['HOSOBENHANID']),
                                        thoiGianBd: getCI(d, ['THOIGIANBD']),
                                        ngayTiepNhan: getCI(d, ['NGAYTIEPNHAN']),
                                        phongId: /^\d+$/.test(getCI(d, ['PHONGID'])) ? getCI(d, ['PHONGID']) : '',
                                        pkId: /^\d+$/.test(getCI(d, ['PHONGKHAMDANGKYID'])) ? getCI(d, ['PHONGKHAMDANGKYID']) : ''
                                    });
                                    all.push({ tnId: v, name: pName });
                                }
                            });
                            if (all.length <= list.length) all = null;
                        }
                    }
                } catch (e) {}
                const finalList = all || list;
                if (finalList.length && (!best || finalList.length > best.list.length)) {
                    best = { list: finalList, records, fromLocalData: !!all };
                }
            }
        }
        return best;
    }

    async function runBatch() {
        if (batch.running) return;
        const g = collectGridPatients();
        batch.msg = '';
        if (!g || !g.list.length) {
            batch.msg = 'Không tìm thấy danh sách bệnh nhân trên màn hình. Hãy mở danh sách bệnh nhân trên HIS rồi bấm lại.';
            renderPanel();
            return;
        }
        const uuid = findUuid();
        if (!uuid) {
            batch.msg = 'Chưa có phiên làm việc. Hãy bấm tải lại 1 thao tác trên HIS rồi kiểm tra hàng loạt lại.';
            renderPanel();
            return;
        }
        batch.gridWarn = (g.records && g.records > g.list.length)
            ? `Lưới có ${g.records} BN nhưng chỉ đọc được ${g.list.length} BN (đang phân trang). Hãy cho HIS hiển thị nhiều dòng hơn rồi kiểm tra lại để đủ.`
            : '';
        batch.running = true;
        batch.stop = false;
        batch.list = g.list;
        batch.done = 0;
        batch.results = [];
        batch.finishedAt = '';
        renderPanel();

        const delay = Math.max(0, Math.round(+settings.batchDelayMs || 0));
        for (const p of g.list) {
            if (batch.stop) break;
            batch.current = p.name || 'bệnh nhân';
            renderPanel();
            try {
                const c = cacheByTn.get(p.tnId);
                let r;
                if (batch.reuse && isCacheReady(c)) {
                    r = analyzeCase(p.tnId, c.info, c.items, '', false);
                } else {
                    inflight.add(p.tnId);
                    try {
                        const d = await fetchCaseData(p.tnId, uuid);
                        r = analyzeCase(p.tnId, d.info, d.items, d.warning21, d.incomplete);
                    } finally {
                        inflight.delete(p.tnId);
                    }
                    if (delay) await sleep(delay);
                }
                batch.results.push({ tnId: p.tnId, name: r.info?.TENBENHNHAN || p.name, r, err: '' });
            } catch (e) {
                batch.results.push({ tnId: p.tnId, name: p.name, r: null, err: e?.message || String(e) });
            }
            batch.done++;
        }
        batch.running = false;
        batch.current = '';
        batch.finishedAt = new Date().toLocaleTimeString('vi-VN');
        renderPanel();
    }

    function personsOfResult(r) {
        const set = new Set();
        if (!r) return set;
        if (r.doctor) set.add(r.doctor);
        r.milestones.forEach(m => { if (m.actor && m.actor !== 'Chưa rõ') set.add(m.actor); });
        return set;
    }

    function filteredBatchRows() {
        return batch.results.filter(row => {
            const issues = row.r ? getIssues(row.r) : [];
            const hasErr = !!row.err || issues.length > 0 || !!row.r?.incomplete;
            if (batch.onlyErr && !hasErr) return false;
            if (batch.filterType) {   // 6.0.14
                if (batch.filterType === 'data') { if (!(row.err || row.r?.incomplete)) return false; }
                else if (!issues.some(e => e.type === batch.filterType)) return false;
            }
            if (!batch.filterPerson) return true;
            const p = batch.filterPerson;
            if (issues.some(e => e.actors.includes(p))) return true;
            if (batch.onlyErr) return false;
            return personsOfResult(row.r).has(p);
        });
    }

    function updateIdInput(force = false) {
        const inp = document.getElementById('hak-tnid');
        if (!inp) return;
        const displayName = lastResult?.info?.TENBENHNHAN || activeWinName || '';
        if (force || (!inp.matches(':focus') && displayName)) {
            inp.value = displayName;
        }
    }

    // ---------- Giao diện ----------
    function buildUI() {
        if (document.getElementById('hak-root')) return;
        const style = document.createElement('style');
        style.textContent = `
            #hak-fab {
                position: fixed; right: 14px; bottom: 14px; z-index: 999999;
                background: #0f172a; color: #fff; border: 1px solid #334155;
                border-radius: 999px; padding: 9px 15px; font: 700 12px system-ui, sans-serif;
                cursor: pointer; box-shadow: 0 4px 14px rgba(0,0,0,.28);
            }
            #hak-fab.has-err { background: #b91c1c; border-color: #fca5a5; }
            #hak-fab.quiet { background: #92400e; border-color: #fcd34d; }
            #hak-panel {
                position: fixed; right: 14px; bottom: 56px; z-index: 999999;
                width: 540px; max-width: calc(100vw - 24px); max-height: 84vh;
                background: #fff; color: #0f172a; border: 1px solid #cbd5e1;
                border-radius: 10px; box-shadow: 0 12px 32px rgba(0,0,0,.25);
                font: 12px system-ui, sans-serif; display: none; flex-direction: column; overflow: hidden;
            }
            #hak-panel.open { display: flex; }
            .hak-hd {
                background: #0f172a; color: #fff; padding: 7px 11px;
                display: flex; justify-content: space-between; align-items: center; font-weight: 700; gap: 6px;
            }
            .hak-tabs { display: flex; gap: 4px; }
            .hak-tabs button {
                background: #1e293b; color: #cbd5e1; border: 1px solid #334155; border-radius: 5px;
                padding: 3px 7px; font: 600 11px system-ui, sans-serif; cursor: pointer;
            }
            .hak-tabs button.on { background: #0284c7; color: #fff; border-color: #0284c7; }
            .hak-search {
                display: flex; gap: 5px; padding: 7px 9px; background: #f8fafc; border-bottom: 1px solid #e2e8f0;
            }
            .hak-search input {
                flex: 1; border: 1px solid #cbd5e1; border-radius: 6px; padding: 5px 8px; font: 12px system-ui, sans-serif;
                background: #fff; color: #0f172a;
            }
            .hak-search button {
                border: none; border-radius: 6px; padding: 5px 9px; font: 700 11px system-ui, sans-serif;
                cursor: pointer; background: #0284c7; color: #fff; white-space: nowrap;
            }
            .hak-search button.clr { background: #fee2e2; color: #b91c1c; }
            #hak-content { display: flex; flex-direction: column; overflow: hidden; flex: 1; min-height: 0; }
            .hak-bn {
                background: #f0f9ff; border-bottom: 1px solid #bae6fd; padding: 7px 10px; font-size: 11px;
            }
            .hak-bn b { color: #0c4a6e; font-size: 12px; }
            .hak-status {
                background: #fef2f2; border-bottom: 1px solid #fecaca; color: #991b1b;
                padding: 6px 10px; font-size: 11px; word-break: break-word;
            }
            .hak-quiet {
                background: #f8fafc; border-bottom: 1px solid #e2e8f0; color: #64748b;
                padding: 4px 10px; font-size: 10px; word-break: break-word;
            }
            .hak-keygrid {
                display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px;
                padding: 7px 9px; background: #fff7ed; border-bottom: 1px solid #fed7aa;
            }
            .hak-keycard {
                background: #fff; border: 1px solid #fdba74; border-radius: 6px; padding: 5px 6px;
            }
            .hak-keycard.err { background: #fee2e2; border-color: #f87171; }
            .hak-keycard .k-lbl { font-size: 10px; font-weight: 700; color: #9a3412; }
            .hak-keycard.err .k-lbl { color: #991b1b; }
            .hak-keycard .k-val { font-size: 11px; font-weight: 700; color: #0f172a; margin-top: 2px; word-break: break-word; }
            .hak-warn {
                background: #fffbeb; border-bottom: 1px solid #fde68a; color: #92400e;
                padding: 5px 10px; font-size: 11px; word-break: break-word;
            }
            .hak-warn.red { background: #fee2e2; border-color: #fca5a5; color: #991b1b; font-weight: 700; }
            .hak-actions {
                display: flex; gap: 5px; padding: 6px 9px; border-bottom: 1px solid #e2e8f0; background: #fff; flex-wrap: wrap; align-items: center;
            }
            .hak-actions button, .hak-btn {
                border: 1px solid #cbd5e1; background: #fff; color: #0f172a; border-radius: 6px;
                padding: 4px 8px; font: 600 11px system-ui, sans-serif; cursor: pointer;
            }
            .hak-btn.pri { background: #0284c7; color: #fff; border-color: #0284c7; }
            .hak-btn.stop { background: #fee2e2; color: #b91c1c; border-color: #fca5a5; }
            .hak-actions select { font: 11px system-ui, sans-serif; max-width: 180px; }
            .hak-body { padding: 8px 10px; overflow-y: auto; flex: 1; }
            .hak-tbl { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 8px; }
            .hak-tbl th, .hak-tbl td { border: 1px solid #e2e8f0; padding: 5px; text-align: left; vertical-align: top; }
            .hak-tbl th { background: #f1f5f9; font-weight: 700; font-size: 10px; }
            .hak-tbl tr.imp td { background: #fffbeb; }
            .hak-tbl tr.ref td { background: #f8fafc; color: #64748b; }
            .hak-tbl tr.err td { background: #fee2e2; color: #991b1b; font-weight: 600; }
            .hak-tbl tr.click { cursor: pointer; }
            .hak-tbl tr.click:hover td { background: #e0f2fe; }
            .hak-src { font-size: 10px; color: #475569; font-weight: 400; margin-top: 2px; }
            .hak-act { font-size: 10px; color: #0f172a; margin-top: 2px; font-weight: 400; }
            .hak-badge { display: inline-block; padding: 1px 5px; border-radius: 4px; font-size: 10px; font-weight: 700; white-space: nowrap; }
            .hak-badge.ok { background: #dcfce7; color: #166534; }
            .hak-badge.miss { background: #f1f5f9; color: #64748b; }
            .hak-badge.ref { background: #e2e8f0; color: #475569; }
            .hak-badge.err { background: #dc2626; color: #fff; }
            .hak-badge.unk { background: #fef3c7; color: #92400e; }
            details.hak-det { border: 1px solid #e2e8f0; border-radius: 6px; margin-bottom: 6px; background: #f8fafc; }
            details.hak-det summary { padding: 6px 8px; font-weight: 700; font-size: 11px; cursor: pointer; }
            .hak-list { padding: 0 8px 6px; font-size: 11px; }
            .hak-item { border-top: 1px dashed #cbd5e1; padding: 4px 0; }
            .hak-hist-btn {
                display: flex; justify-content: space-between; width: 100%; text-align: left;
                background: #fff; border: 1px solid #e2e8f0; border-radius: 5px;
                padding: 4px 7px; margin-top: 4px; cursor: pointer; font: 11px system-ui, sans-serif;
            }
            .hak-hist-btn:hover { background: #e0f2fe; }
            .hak-err-box {
                background: #fef2f2; border: 1px solid #fca5a5; border-radius: 6px;
                padding: 6px 8px; color: #991b1b; font-size: 11px; margin-top: 6px;
            }
            .hak-err-box .hint { color: #1e3a8a; font-size: 10px; margin: 1px 0 3px 12px; }
            .hak-miss-box {
                background: #fee2e2; border: 2px solid #dc2626; border-radius: 6px;
                padding: 6px 8px; color: #7f1d1d; font-size: 11px; font-weight: 700; margin-bottom: 8px;
            }
            .hak-set label { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 3px 0; font-size: 11px; }
            .hak-set input[type=number] { width: 80px; }
            .hak-set h4 { margin: 10px 0 4px; font-size: 11px; color: #0c4a6e; }
            .hak-note { font-size: 10px; color: #64748b; margin: 2px 0 6px; }
            details.hak-tools { border: 1px dashed #cbd5e1; border-radius: 6px; margin-top: 10px; padding: 0 8px 6px; }
            details.hak-tools summary { padding: 6px 0; font-weight: 700; font-size: 11px; color: #0c4a6e; cursor: pointer; }
            .hak-tbl tr.bs-row { cursor: pointer; }
            .hak-tbl tr.bs-row:hover td { background: #e0f2fe; }
            .hak-tbl tr.bs-row.on td { background: #dbeafe; font-weight: 700; }
            .ktl-bn-toast .ktl-bn-body { cursor: pointer; }
        `;
        document.head.appendChild(style);

        const root = document.createElement('div');
        root.id = 'hak-root';
        root.innerHTML = `
            <div id="hak-panel">
                <div class="hak-hd">
                    <span id="hak-title">🕵️ Kiểm Tra Lỗi</span>
                    <span class="hak-tabs">
                        <button data-view="case">Ca</button>
                        <button data-view="batch">Hàng loạt</button>
                        <button data-view="settings">⚙️</button>
                        <button id="hak-close" style="display:none;">✕</button>
                    </span>
                </div>
                <div class="hak-search">
                    <input id="hak-tnid" type="text" readonly placeholder="Bấm vào tên bệnh nhân trên danh sách HIS..." value="${escHtml(lastResult?.info?.TENBENHNHAN || activeWinName)}">
                    <button id="hak-clr" class="clr" title="Xóa ca đang hiển thị">Xóa</button>
                    <button id="hak-go">🔍 Kiểm tra</button>
                </div>
                <div id="hak-content"></div>
            </div>
            <button id="hak-fab">🕵️ Kiểm Tra Lỗi</button>
        `;
        const blackHost = HAD.host('black');
        if (blackHost) {
            const fab0 = root.querySelector('#hak-fab'); if (fab0) fab0.remove();
            const st2 = document.createElement('style');
            st2.textContent = `#hak-root { display:flex; flex-direction:column; flex:1; min-height:0; }
                #hak-panel { position:static !important; width:auto !important; max-width:none !important; max-height:none !important; flex:1; min-height:0;
                  display:flex !important; border:none !important; border-radius:0 !important; box-shadow:none !important; z-index:auto !important; }
                #hak-title.has-err { color:#fca5a5; } #hak-title.quiet { color:#fcd34d; }
                #hak-root .hak-search input[readonly] { width:100% !important; height:auto !important; }`;
            document.head.appendChild(st2);
            blackHost.appendChild(root);
            panelOpen = true;
        } else document.body.appendChild(root);

        const toggle = () => {
            panelOpen = !panelOpen;
            document.getElementById('hak-panel').classList.toggle('open', panelOpen);
            if (panelOpen) {
                updateIdInput();
                renderPanel();
            }
        };
        const fabEl = document.getElementById('hak-fab'); if (fabEl) fabEl.onclick = toggle;
        document.getElementById('hak-close').onclick = toggle;
        document.getElementById('hak-clr').onclick = clearCurrent;
        document.getElementById('hak-go').onclick = () => {
            inspectCase(lastTiepNhanId, true, false);
        };
        root.querySelectorAll('.hak-tabs button[data-view]').forEach(btn => {
            btn.onclick = () => {
                view = btn.dataset.view;
                renderPanel();
            };
        });
    }

    function updateFab() {
        const fab = document.getElementById('hak-fab') || document.getElementById('hak-title');
        if (!fab) return;
        fab.classList.remove('has-err', 'quiet');
        fab.title = '';
        if (bn.coBao && !batch.running) {
            fab.classList.add('has-err');
            fab.textContent = `🔔 ${bn.coBao} cảnh báo mới khi lưu`;
            fab.title = 'Có phiếu vừa lưu quá sớm – xem thông báo đỏ phía trên';
            return;
        }
        if (batch.running) {
            fab.textContent = `⏳ Hàng loạt ${batch.done}/${batch.list.length}`;
        } else if (isLoading) {
            fab.textContent = `⏳ ${activeWinName || 'Đang tải...'}`;
        } else if (quietMsg && !lastResult) {
            fab.classList.add('quiet');
            fab.title = quietMsg;
            fab.textContent = `⚠️ ${activeWinName || 'Kiểm Tra Lỗi'} (chưa kiểm tra được)`;
        } else if (lastResult) {
            const ec = getIssues(lastResult).length;
            const bnName = lastResult.info?.TENBENHNHAN || activeWinName || 'Bệnh nhân';
            fab.classList.toggle('has-err', ec > 0);
            fab.textContent = ec > 0 ? `🚨 ${bnName} (${ec} lỗi)` : `✅ ${bnName}`;
            if (lastResult.incomplete) fab.textContent += ' ⚠️';
        } else {
            fab.textContent = `🕵️ Kiểm Tra Lỗi`;
        }
    }

    function renderPanel() {
        updateFab();
        document.querySelectorAll('#hak-root .hak-tabs button[data-view]').forEach(b => {
            b.classList.toggle('on', b.dataset.view === view);
        });
        const box = document.getElementById('hak-content');
        if (!box) return;
        if (view === 'settings') return renderSettings(box);
        if (view === 'batch') return renderBatch(box);
        return renderCase(box);
    }

    function historyHtml() {
        if (!historyList.length) return '<div style="color:#64748b;padding:4px 0;">Chưa có ca nào.</div>';
        return historyList.map(h =>
            `<button class="hak-hist-btn" data-tn="${escHtml(h.tnId)}"><span><b>${escHtml(h.name)}</b></span><span>${h.errCount ? `🚨 ${h.errCount} lỗi` : '✅ Đạt'} • ${escHtml(h.at)}</span></button>`
        ).join('') + `<button class="hak-btn stop hak-hist-clear" style="margin-top:6px;">🗑 Xoá lịch sử</button>`;
    }

    function bindHistory(box) {
        box.querySelectorAll('.hak-hist-btn').forEach(btn => {
            btn.onclick = () => inspectCase(btn.dataset.tn, false, false);
        });
        box.querySelectorAll('.hak-hist-clear').forEach(btn => { btn.onclick = clearHistory; });
    }

    function renderCase(box) {
        const statusHtml = (statusMsg ? `<div class="hak-status">⚠️ ${escHtml(statusMsg)}</div>` : '')
            + (quietMsg ? `<div class="hak-quiet">ℹ️ Lần tự kiểm tra gần nhất: ${escHtml(quietMsg)}</div>` : '');

        if (isLoading) {
            const label = activeWinName || 'bệnh nhân đang chọn';
            box.innerHTML = `${statusHtml}<div style="padding:18px;text-align:center;color:#0284c7;font-weight:600;">Đang tải dữ liệu:<br><b>${escHtml(label)}</b>...</div>`;
            return;
        }
        if (!lastResult) {
            box.innerHTML = `${statusHtml}<div class="hak-body"><div style="padding:10px;text-align:center;color:#64748b;font-size:11px;">Bấm trực tiếp vào <b>tên bệnh nhân</b> trên danh sách HIS — bảng sẽ tự động kiểm tra ngay.</div>
                <b style="font-size:11px;">Lịch sử kiểm tra gần đây (${historyList.length}):</b>${historyHtml()}</div>`;
            bindHistory(box);
            return;
        }

        const r = lastResult;
        const i = r.info;
        const byKey = Object.fromEntries(r.milestones.map(m => [m.key, m]));
        const actorHtml = m => m.actor ? `<div class="hak-act">${escHtml(m.actorLabel || 'Người thực hiện')}: <b>${escHtml(m.actor)}</b></div>` : '';
        const keyCards = [byKey.thuoc, byKey.duyet_vp, byKey.ravien].map(m => `
            <div class="hak-keycard ${m.isErr || m.isMissingReq || m.isGapErr ? 'err' : ''}">
                <div class="k-lbl">${escHtml(m.label)}</div>
                <div class="k-val">${escHtml(m.raw || (m.isMissingReq ? 'THIẾU (bắt buộc)' : '—'))}</div>
                ${actorHtml(m)}
            </div>
        `).join('');

        const rowsHtml = r.milestones.map(m => {
            const badge = m.isRef
                ? `<span class="hak-badge ref">TK</span>`
                : (m.isMissingReq
                    ? `<span class="hak-badge err">Thiếu BB</span>`
                    : (!m.raw
                        ? `<span class="hak-badge miss">Thiếu</span>`
                        : (m.isErr || m.isGapErr
                            ? (m.isErr ? `<span class="hak-badge err">Lỗi</span>` : '') + (m.isErr && m.isGapErr ? '<br>' : '') + (m.isGapErr ? `<span class="hak-badge err">Quá sớm</span>` : '')
                            : `<span class="hak-badge ok">Đạt</span>`)));
            const trCls = m.isRef ? 'ref' : (m.isErr || m.isMissingReq || m.isGapErr ? 'err' : (m.important ? 'imp' : ''));
            const src = m.source ? `<div class="hak-src">Từ dòng: ${escHtml(m.source)}${m.note ? ` <i>(${escHtml(m.note)})</i>` : ''}</div>` : (m.note ? `<div class="hak-src"><i>${escHtml(m.note)}</i></div>` : '');
            const gapHtml = m.isGapErr && m.gapNote ? `<div class="hak-src" style="color:#b91c1c;font-weight:700;">⏱ ${escHtml(m.gapNote)}</div>` : '';
            return `<tr class="${trCls}">
                <td>${m.important ? '<b>★ ' + escHtml(m.label) + '</b>' : escHtml(m.label)}${actorHtml(m)}</td>
                <td><b>${escHtml(m.raw || '—')}</b>${src}${gapHtml}</td>
                <td style="white-space:nowrap;">${escHtml(m.delta)}</td>
                <td style="text-align:center;">${badge}</td>
            </tr>`;
        }).join('');

        const nb = neighborCheck(r);
        const gapBadge = ok => ok === false ? '<span class="hak-badge err">Vi phạm</span>' : (ok ? '<span class="hak-badge ok">Đạt</span>' : '<span class="hak-badge unk">Chưa rõ</span>');
        const gapRows = r.gaps.map(g => `<tr class="${g.ok === false ? 'err' : ''}"><td>${escHtml(g.label)}</td><td style="white-space:nowrap;">${escHtml(g.actual)}</td><td style="white-space:nowrap;">${escHtml(g.thr)}</td><td>${gapBadge(g.ok)}${g.note ? `<div class="hak-src">${escHtml(g.note)}</div>` : ''}</td></tr>`).join('')
            + (settings.ruleBnGap ? `<tr class="${nb.status === 'viol' ? 'err' : ''}"><td>Giữa 2 BN liền nhau cùng BS</td><td style="white-space:nowrap;">${nb.gapMs != null ? escHtml(fmtDelta(nb.gapMs)) : '—'}</td><td style="white-space:nowrap;">≥ ${escHtml(fmtSec(settings.thrBnGap))}</td><td>${gapBadge(nb.status === 'viol' ? false : (nb.status === 'ok' ? true : null))}<div class="hak-src">${escHtml(neighborText(nb))}</div></td></tr>` : '')
            + (settings.ruleOverlap ? (() => {
                const ov = overlapCheck(r);
                return `<tr class="${ov.status === 'viol' ? 'err' : ''}"><td>Chồng ca với BN trước cùng BS</td><td style="white-space:nowrap;">${ov.status === 'viol' ? escHtml(fmtDelta(ov.me.startMs - ov.prev.endMs)) : '—'}</td><td style="white-space:nowrap;">BN trước kết thúc trước</td><td>${gapBadge(ov.status === 'viol' ? false : (ov.status === 'ok' ? true : null))}<div class="hak-src">${escHtml(overlapText(ov))}</div></td></tr>`;
            })() : '');

        const warnHtml = r.warning21
            ? `<div class="hak-warn ${r.incomplete ? 'red' : ''}">⚠️ Chi tiết thuốc/CLS: ${escHtml(r.warning21)}${r.incomplete ? ' — mốc sớm nhất có thể chưa đúng.' : ''}</div>`
            : (r.incomplete ? `<div class="hak-warn red">⚠️ Dữ liệu chưa đủ — mốc sớm nhất có thể chưa đúng.</div>` : '');

        const extra = extraActorsCache.get(String(r.tnId)) || { bySoPhieu: {} };
        const actorF = fieldsOf('rowActorFields');
        const timeF = fieldsOf('rowTimeFields');
        const ROW_ACTOR_RE = /(NGUOITAO_CLS|NGUOITAO|NGUOICAPNHAT|CHIDINH|NGUOIKE|NGUOI_KE|NGUOITAO|NGUOI_TAO|NGUOITHUCHIEN|NGUOI_THUCHIEN|BACSI|BS_|^BS|NHANVIEN|TENNV|USER)/;
        const itemHtml = (x, lbl, ext) => {
            const sp = getCI(x, ['SOPHIEU']);
            const who = findPersonSmart(x, actorF, ROW_ACTOR_RE) || (sp && extra.bySoPhieu[sp]) || r.doctor || '';
            const huy = isCancelledRow(x) ? ' • <b style="color:#b91c1c;">ĐÃ HUỶ</b>' : '';
            return `<div class="hak-item"><b>${escHtml(x.TENDICHVU)}</b> (${escHtml(x.SOLUONG)} ${escHtml(x.DVT)})<div style="font-size:10px;color:#475569;">${lbl}: <b>${escHtml(getCI(x, timeF) || '—')}</b> • ${ext}${who ? ' • ' + escHtml(who) : ''}${huy}</div></div>`;
        };
        const thuocHtml = r.thuocItems.length
            ? r.thuocItems.map(x => itemHtml(x, 'Kê', 'Phiếu: ' + escHtml(x.SOPHIEU || ''))).join('')
            : '<div style="color:#64748b;padding:4px 0;">Không có thuốc.</div>';
        const clsHtml = r.clsItems.length
            ? r.clsItems.map(x => itemHtml(x, 'Chỉ định', escHtml(x.TENKHOANMUC || ''))).join('')
            : '<div style="color:#64748b;padding:4px 0;">Không có CLS / dịch vụ khác.</div>';

        const issues = getIssues(r).filter(e => e.type !== 'missing');
        const missHtml = r.missing.length
            ? `<div class="hak-miss-box">⛔ THIẾU MỐC BẮT BUỘC:${r.missing.map(t => `<div>• ${escHtml(t)}</div>`).join('')}</div>`
            : '';
        const errHtml = issues.length
            ? `<div class="hak-err-box"><b>⚠️ Phát hiện ${issues.length} cảnh báo:</b>${issues.map((e, idx) => `<div>${idx + 1}. [${escHtml(e.typeLabel)}] ${escHtml(e.text)}${e.actors.length ? ` <i>(liên quan: ${escHtml([...new Set(e.actors)].join(', '))})</i>` : ''}</div>${e.hints.map(h => `<div class="hint">→ Khoảng hợp lệ để xem lại: ${escHtml(h)}</div>`).join('')}`).join('')}<div class="hak-src" style="margin-top:4px;">Gợi ý chỉ để tự xem lại trên HIS — script không sửa giờ nào.</div></div>`
            : `<div style="background:#dcfce7;border:1px solid #86efac;border-radius:6px;padding:6px 8px;color:#166534;font-size:11px;font-weight:600;margin-top:6px;">✅ Không phát hiện mốc nào ngược thứ tự hay vi phạm khoảng cách.</div>`;

        box.innerHTML = `
            ${statusHtml}
            <div class="hak-bn">
                <b>${escHtml(i.TENBENHNHAN || activeWinName || 'Chưa rõ tên')}</b>${i.MABENHNHAN ? ` (${escHtml(i.MABENHNHAN)})` : ''}
                <div style="margin-top:2px;color:#334155;">${escHtml(i.ORG_NAME_P || '')} • CĐ: ${escHtml(i.BENHCHINH || '')}${i.BENHPHU ? '; ' + escHtml(i.BENHPHU) : ''}</div>
                <div style="margin-top:2px;color:#334155;">BS: <b>${escHtml(r.doctor || 'Chưa rõ')}</b> • Bắt đầu: <b>${escHtml(r.start ? r.start.raw : 'Chưa rõ')}</b> • Kết thúc: <b>${escHtml(r.end ? r.end.raw : 'Chưa ghi')}</b></div>
            </div>
            <div class="hak-keygrid">${keyCards}</div>
            ${warnHtml}
            <div class="hak-actions">
                <button id="hak-reload">↻ Tải lại ca này</button>
            </div>
            <div class="hak-body">
                ${missHtml}
                <table class="hak-tbl">
                    <thead><tr><th>Mốc / Người làm</th><th>Thời gian</th><th>Lệch</th><th style="text-align:center;">TT</th></tr></thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
                <table class="hak-tbl">
                    <thead><tr><th>⏱ Khoảng cách thời gian</th><th>Thực tế</th><th>Ngưỡng</th><th>TT</th></tr></thead>
                    <tbody>${gapRows || '<tr><td colspan="4">Đã tắt mọi quy tắc trong ⚙️.</td></tr>'}</tbody>
                </table>
                ${errHtml}
                <details class="hak-det" open style="margin-top:8px;">
                    <summary>💊 Thuốc đã kê (${r.thuocItems.length})</summary>
                    <div class="hak-list">${thuocHtml}</div>
                </details>
                <details class="hak-det">
                    <summary>🧪 CLS / Dịch vụ khác (${r.clsItems.length})</summary>
                    <div class="hak-list">${clsHtml}</div>
                </details>
                <details class="hak-det">
                    <summary>🕘 Lịch sử đã kiểm tra (${historyList.length})</summary>
                    <div class="hak-list">${historyHtml()}</div>
                </details>
            </div>
        `;

        document.getElementById('hak-reload').onclick = () => {
            extraActorsCache.delete(String(r.tnId));
            inspectCase(r.tnId, true, false);
        };
        bindHistory(box);
    }

    function renderBatch(box) {
        const persons = new Set();
        batch.results.forEach(row => {
            personsOfResult(row.r).forEach(p => persons.add(p));
            if (row.r) getIssues(row.r).forEach(e => e.actors.forEach(a => persons.add(a)));
        });
        const personOpts = ['<option value="">— Tất cả người thực hiện —</option>']
            .concat(Array.from(persons).sort((a, b) => a.localeCompare(b, 'vi')).map(p => `<option value="${escHtml(p)}" ${p === batch.filterPerson ? 'selected' : ''}>${escHtml(p)}</option>`))
            .join('');

        const rows = filteredBatchRows();
        const errCases = batch.results.filter(x => x.err || (x.r && (getIssues(x.r).length || x.r.incomplete))).length;
        const noDoctor = settings.ruleBnGap && batch.results.length && batch.results.every(x => !x.r || !x.r.doctor);

        const tbl = rows.map((row, idx) => {
            if (!row.r) {
                return `<tr class="err"><td>${idx + 1}</td><td><b>${escHtml(row.name || 'Chưa rõ tên')}</b></td><td>—</td><td>—</td><td>Lỗi tải: ${escHtml(row.err)}</td></tr>`;
            }
            const r = row.r;
            const iss = getIssues(r);
            const list = iss.map(e => `<div>• [${escHtml(e.typeLabel)}] ${escHtml(e.text)}</div>`).join('')
                + (r.incomplete ? `<div style="color:#92400e;">• Dữ liệu chưa đủ</div>` : '');
            return `<tr class="click ${iss.length ? 'err' : ''}" data-tn="${escHtml(r.tnId)}">
                <td>${idx + 1}</td>
                <td><b>${escHtml(r.info?.TENBENHNHAN || row.name || 'Chưa rõ tên')}</b></td>
                <td>${escHtml(r.doctor || 'Chưa rõ')}</td>
                <td style="white-space:nowrap;">${escHtml(r.start ? r.start.raw : '—')}</td>
                <td>${list || '<span class="hak-badge ok">Đạt</span>'}</td>
            </tr>`;
        }).join('');

        // 6.0.14: thống kê theo BS + lọc theo loại cảnh báo
        const LOAI = [['order', 'Ngược thứ tự'], ['gap', 'Khoảng cách'], ['missing', 'Thiếu mốc'], ['neighbor', 'BN liền nhau'], ['overlap', 'Chồng ca']];
        const typeOpts = [['', '— Tất cả loại cảnh báo —'], ...LOAI, ['data', 'Lỗi tải / dữ liệu chưa đủ']]
            .map(([v, t]) => `<option value="${v}" ${v === batch.filterType ? 'selected' : ''}>${escHtml(t)}</option>`).join('');
        const thongKe = new Map();
        batch.results.forEach(row => {
            if (!row.r) return;
            const bs = row.r.doctor || '';
            const t = thongKe.get(bs) || { ca: 0, coLoi: 0, dem: {} };
            const iss = getIssues(row.r);
            t.ca++;
            if (iss.length || row.r.incomplete) t.coLoi++;
            iss.forEach(e => { t.dem[e.type] = (t.dem[e.type] || 0) + 1; });
            thongKe.set(bs, t);
        });
        const tkRows = [...thongKe.entries()]
            .sort((a, b) => b[1].coLoi - a[1].coLoi || b[1].ca - a[1].ca || a[0].localeCompare(b[0], 'vi'))
            .map(([bs, t]) => `<tr class="${bs ? 'bs-row' : ''} ${bs && bs === batch.filterPerson ? 'on' : ''}" data-bs="${escHtml(bs)}">
                <td>${escHtml(bs || 'Chưa rõ BS')}</td><td style="text-align:center;">${t.ca}</td>
                <td style="text-align:center;${t.coLoi ? 'color:#b91c1c;font-weight:700;' : ''}">${t.coLoi}</td>
                ${LOAI.map(([k]) => `<td style="text-align:center;">${t.dem[k] ? `<b style="color:#b91c1c;">${t.dem[k]}</b>` : '·'}</td>`).join('')}
            </tr>`).join('');
        const tkHtml = thongKe.size ? `<details class="hak-det" open>
                <summary>📊 Thống kê theo BS (${thongKe.size})</summary>
                <div class="hak-list"><table class="hak-tbl" style="margin:0;">
                    <thead><tr><th>BS</th><th>Số ca</th><th>Có CB</th>${LOAI.map(([, t]) => `<th>${escHtml(t)}</th>`).join('')}</tr></thead>
                    <tbody>${tkRows}</tbody>
                </table><div class="hak-note">Bấm vào 1 BS để lọc danh sách theo BS đó, bấm lại để bỏ lọc.</div></div>
            </details>` : '';

        const progress = batch.running
            ? `<div class="hak-warn">⏳ Đang kiểm tra ${batch.done}/${batch.list.length}: ${escHtml(batch.current)}</div>`
            : (batch.finishedAt ? `<div class="hak-quiet">Xong lúc ${escHtml(batch.finishedAt)}: ${batch.results.length}/${batch.list.length} BN, ${errCases} ca có cảnh báo.</div>` : '');

        box.innerHTML = `
            ${batch.msg ? `<div class="hak-status">⚠️ ${escHtml(batch.msg)}</div>` : ''}
            ${batch.gridWarn ? `<div class="hak-warn red">⚠️ ${escHtml(batch.gridWarn)}</div>` : ''}
            ${noDoctor ? `<div class="hak-warn">Chưa xác định được bác sĩ của các ca nên quy tắc "giữa 2 BN liền nhau" chưa chạy.</div>` : ''}
            ${progress}
            <div class="hak-actions">
                ${batch.running
                    ? `<button class="hak-btn stop" id="hak-bstop">⏹ Dừng</button>`
                    : `<button class="hak-btn pri" id="hak-brun">▶ Kiểm tra hàng loạt BN đang hiện trên lưới</button>`}
                <label style="font-size:11px;"><input type="checkbox" id="hak-breuse" ${batch.reuse ? 'checked' : ''}> Dùng lại ca đã kiểm tra</label>
            </div>
            <div class="hak-actions">
                <select id="hak-bperson">${personOpts}</select>
                <select id="hak-btype">${typeOpts}</select>
                <label style="font-size:11px;"><input type="checkbox" id="hak-bonly" ${batch.onlyErr ? 'checked' : ''}> Chỉ ca có cảnh báo</label>
                <span class="hak-note">Hiện ${rows.length}/${batch.results.length}</span>
            </div>
            <div class="hak-body">
                ${tkHtml}
                ${batch.results.length
                    ? `<table class="hak-tbl"><thead><tr><th>#</th><th>Bệnh nhân</th><th>BS</th><th>Bắt đầu</th><th>Cảnh báo</th></tr></thead><tbody>${tbl || '<tr><td colspan="5">Không có ca nào khớp bộ lọc.</td></tr>'}</tbody></table>
                       <div class="hak-note">Bấm vào 1 dòng để xem chi tiết ca.</div>`
                    : `<div style="padding:10px;color:#64748b;font-size:11px;">Mở danh sách bệnh nhân trên HIS (lọc đúng ngày / bác sĩ / phòng cần kiểm tra), rồi bấm ▶. Script kiểm tra lần lượt từng BN, chỉ đọc dữ liệu, không sửa gì trên HIS.</div>`}
            </div>`;

        const run = document.getElementById('hak-brun');
        if (run) run.onclick = runBatch;
        const stop = document.getElementById('hak-bstop');
        if (stop) stop.onclick = () => { batch.stop = true; };
        document.getElementById('hak-breuse').onchange = e => { batch.reuse = e.target.checked; };
        document.getElementById('hak-bperson').onchange = e => { batch.filterPerson = e.target.value; renderPanel(); };
        document.getElementById('hak-bonly').onchange = e => { batch.onlyErr = e.target.checked; renderPanel(); };
        document.getElementById('hak-btype').onchange = e => { batch.filterType = e.target.value; renderPanel(); };
        box.querySelectorAll('tr.bs-row[data-bs]').forEach(tr => {
            tr.onclick = () => {
                const bs = tr.dataset.bs;
                batch.filterPerson = batch.filterPerson === bs ? '' : bs;
                renderPanel();
            };
        });
        box.querySelectorAll('tr.click[data-tn]').forEach(tr => {
            tr.onclick = () => {
                const tn = tr.dataset.tn;
                const row = batch.results.find(x => x.tnId === tn);
                if (!row || !row.r) return;
                lastTiepNhanId = tn;
                lastResult = row.r;
                activeWinName = row.r.info?.TENBENHNHAN || row.name || '';
                statusMsg = '';
                view = 'case';
                updateIdInput(true);
                renderPanel();
            };
        });
    }

    function renderSettings(box) {
        const num = (key, label) => `<label>${label}<input type="number" min="0" data-key="${key}" value="${escHtml(settings[key])}"></label>`;
        // 0.1.1: ngưỡng thời gian nhập bằng 2 ô Phút + Giây (lưu bằng giây)
        const dur = (key, label) => {
            const t = Math.max(0, Math.round(+settings[key] || 0));
            return `<label>${label}<span style="display:flex;gap:3px;align-items:center;white-space:nowrap;">`
                + `<input type="number" min="0" data-dur="${key}" data-part="m" value="${Math.floor(t / 60)}" style="width:52px;"> phút `
                + `<input type="number" min="0" max="59" data-dur="${key}" data-part="s" value="${t % 60}" style="width:52px;"> giây</span></label>`;
        };
        const chk = (key, label) => `<label>${label}<input type="checkbox" data-key="${key}" ${settings[key] ? 'checked' : ''}></label>`;
        const txt = (key, label) => `<label>${label}<input type="text" data-key="${key}" value="${escHtml(settings[key] || '')}" style="width:150px;"></label>`;
        box.innerHTML = `
            <div class="hak-actions">
                <button class="hak-btn pri" id="hak-ssave">💾 Lưu cài đặt</button>
                <button class="hak-btn" id="hak-sreset">↺ Mặc định</button>
                <span class="hak-note">Lưu trên máy này (localStorage).</span>
            </div>
            <div class="hak-body hak-set">
                <h4>⏱ Ngưỡng khoảng cách (tính từ giờ bắt đầu khám)</h4>
                ${chk('ruleBnGap', 'Bật: giữa 2 BN liền nhau của cùng bác sĩ')}
                ${dur('thrBnGap', 'Giờ bắt đầu BN sau − BN trước tối thiểu')}
                ${chk('ruleCls', 'Bật: Khám → Chỉ định CLS')}
                ${dur('thrCls', 'Chỉ định CLS / DV sau giờ bắt đầu tối thiểu')}
                ${chk('ruleThuoc', 'Bật: Khám → Kê đơn thuốc')}
                ${dur('thrThuoc', 'Kê đơn sau giờ bắt đầu tối thiểu')}
                ${chk('ruleEnd', 'Bật: Giờ kết thúc')}
                ${dur('thrEnd', 'Kết thúc sau giờ bắt đầu tối thiểu')}
                ${chk('ruleOverlap', 'Bật: chồng ca (bắt đầu BN sau khi BN trước cùng BS chưa kết thúc)')}
                <h4>🕘 Tuỳ chọn thời gian</h4>
                ${chk('startFallbackKb', 'Không thấy giờ bắt đầu khám thì dùng giờ phiếu khám (KB) sớm nhất')}
                <h4>👤 Tuỳ chọn người thực hiện</h4>
                ${chk('roomFallback', 'Chưa rõ BS thì so BN liền nhau / chồng ca theo phòng')}
                <h4>⚙️ Khác</h4>
                ${num('pageSize', 'Số dòng mỗi trang khi tải chi tiết')}
                ${num('batchDelayMs', 'Nghỉ giữa 2 BN khi kiểm tra hàng loạt (ms)')}
                <h4>🔔 Báo ngay khi lưu (CLS, đơn thuốc, giờ kết thúc, BN liền nhau, chồng ca)</h4>
                ${chk('bnOn', 'Bật báo ngay')}
                ${chk('bnLenh', 'Cách 1 – theo lệnh HIS')}
                ${chk('bnNut', 'Cách 2 – theo nút bấm')}
                ${chk('bnPopup', 'Cách 3 – khi popup HIS đóng (mở lâu: 30 giây / lần)')}
                <div class="hak-note">Dùng các ngưỡng ở trên và quy tắc nào đang bật. Mỗi số phiếu / mỗi giờ chỉ báo 1 lần. Bấm vào thông báo đỏ để mở ca.</div>
                <div style="display:flex;gap:5px;margin-bottom:4px;align-items:center;"><button class="hak-btn" id="hak-bntest">🔎 Kiểm tra ngay ca đang chọn</button><span class="hak-note" id="hak-bnst" style="margin:0;">${escHtml(bn.trangThai || '')}</span></div>
                <details class="hak-tools" id="hak-tools" ${moCongCu || rec.on || rawBusy ? 'open' : ''}>
                    <summary>🛠 Công cụ dò (tên lệnh, ID nút, ghi lệnh HIS, dữ liệu thô)</summary>
                    <h4>🔔 Tên lệnh / ID nút dùng để báo ngay</h4>
                    ${txt('bnLenhThuoc', 'Tên lệnh lưu đơn thuốc (cách nhau dấu phẩy)')}
                    ${txt('bnLenhCls', 'Tên lệnh lưu CLS (để trống nếu chưa biết)')}
                    ${txt('bnNutThuoc', 'ID nút Lưu đơn thuốc')}
                    ${txt('bnNutCls', 'ID nút Lưu CLS')}
                    ${txt('bnNutKetThuc', 'ID nút Kết thúc khám')}
                    <h4>⏺ Ghi lệnh HIS – tìm lệnh Lưu chỉ định CLS / Lưu đơn thuốc</h4>
                    <div class="hak-note">Bấm ghi → trên HIS lưu thử 1 chỉ định CLS và 1 đơn thuốc → bấm Dừng (hoặc chờ hết ${REC_GIAY} giây) → Copy gửi lại. Chỉ ghi giờ, khung, tên lệnh, thành công / lỗi – không ghi dữ liệu bệnh nhân.</div>
                    <div style="display:flex;gap:5px;align-items:center;margin-bottom:4px;flex-wrap:wrap;">
                        ${rec.on ? '<button class="hak-btn stop" id="hak-recstop">⏹ Dừng ghi</button>' : '<button class="hak-btn pri" id="hak-recgo">⏺ Ghi lệnh HIS (' + REC_GIAY + ' giây)</button>'}
                        ${!rec.on && rec.list.length ? '<button class="hak-btn" id="hak-reccopy">📋 Copy</button>' : ''}
                        <span id="hak-recst" class="hak-note" style="margin:0;"></span>
                    </div>
                    ${rec.list.length || rec.on ? '<textarea id="hak-rectxt" readonly style="width:100%;box-sizing:border-box;height:160px;font:10px monospace;"></textarea>' : ''}
                    <h4>🧾 Dữ liệu thô – dò tên trường người thực hiện</h4>
                    <div class="hak-note">Bấm tên bệnh nhân trên HIS trước, rồi bấm nút. Chỉ đọc, đã bỏ tên / mã / CCCD / địa chỉ bệnh nhân. Copy gửi lại để chốt trường BS khám, người tiếp nhận, người kê, người kết thúc.</div>
                    <div style="display:flex;gap:5px;margin-bottom:4px;">
                        <button class="hak-btn pri" id="hak-raw" ${rawBusy ? 'disabled' : ''}>🧾 Lấy dữ liệu thô ca đang chọn</button>
                        ${rawDump ? '<button class="hak-btn" id="hak-rawcopy">📋 Copy</button>' : ''}
                    </div>
                    ${rawDump ? `<textarea id="hak-rawtxt" readonly style="width:100%;box-sizing:border-box;height:220px;font:10px monospace;">${escHtml(rawDump)}</textarea>` : ''}
                </details>
            </div>`;
        document.getElementById('hak-ssave').onclick = () => {
            box.querySelectorAll('[data-key]').forEach(el => {
                const k = el.dataset.key;
                if (el.type === 'checkbox') settings[k] = el.checked;
                else if (el.type === 'number') settings[k] = Math.max(0, Number(el.value) || 0);
                else settings[k] = el.value.trim();
            });
            const durs = {};
            box.querySelectorAll('[data-dur]').forEach(el => {
                const k = el.dataset.dur, v = Math.max(0, Math.round(Number(el.value) || 0));
                durs[k] = (durs[k] || 0) + (el.dataset.part === 'm' ? v * 60 : v);
            });
            Object.assign(settings, durs);
            saveSettings();
            reanalyzeAll();
            alert('Đã lưu cài đặt.');
            renderPanel();
        };
        document.getElementById('hak-raw').onclick = dumpRaw;
        const tools = document.getElementById('hak-tools');
        if (tools) tools.addEventListener('toggle', () => { moCongCu = tools.open; });
        const bt = document.getElementById('hak-bntest'); if (bt) bt.onclick = () => bnKiemTra('bấm thử', true);
        const rg = document.getElementById('hak-recgo'); if (rg) rg.onclick = batDauGhi;
        const rs = document.getElementById('hak-recstop'); if (rs) rs.onclick = dungGhi;
        const rcp = document.getElementById('hak-reccopy');
        if (rcp) rcp.onclick = async () => {
            const t = chuGhi();
            try { await navigator.clipboard.writeText(t); rcp.textContent = '✔ Đã copy'; }
            catch (e) { const ta = document.getElementById('hak-rectxt'); if (ta) { ta.select(); try { document.execCommand('copy'); rcp.textContent = '✔ Đã copy'; } catch (_) {} } }
        };
        capNhatGhi();
        const rc = document.getElementById('hak-rawcopy');
        if (rc) rc.onclick = async () => {
            try { await navigator.clipboard.writeText(rawDump); rc.textContent = '✔ Đã copy'; }
            catch (e) { const ta = document.getElementById('hak-rawtxt'); if (ta) { ta.select(); try { document.execCommand('copy'); rc.textContent = '✔ Đã copy'; } catch (_) {} } }
        };
        document.getElementById('hak-sreset').onclick = () => {
            if (!confirm('Đưa mọi cài đặt về mặc định?')) return;
            settings = Object.assign({}, DEFAULT_SETTINGS);
            saveSettings();
            reanalyzeAll();
            renderPanel();
        };
    }

    function reanalyzeAll() {
        caseSummaries.clear();
        for (const c of cacheByTn.values()) {
            if (isCacheReady(c)) analyzeCase(c.tnId, c.info, c.items, '', false);
        }
        batch.results.forEach(row => {
            if (!row.r) return;
            const c = cacheByTn.get(row.tnId);
            if (isCacheReady(c)) row.r = analyzeCase(row.tnId, c.info, c.items, '', false);
            else row.r = analyzeCase(row.tnId, row.r.info, [...row.r.kbItems, ...row.r.clsItems, ...row.r.thuocItems], row.r.warning21, row.r.incomplete);
        });
        if (lastResult) {
            const c = cacheByTn.get(lastResult.tnId);
            lastResult = isCacheReady(c)
                ? analyzeCase(lastResult.tnId, c.info, c.items, '', false)
                : analyzeCase(lastResult.tnId, lastResult.info, [...lastResult.kbItems, ...lastResult.clsItems, ...lastResult.thuocItems], lastResult.warning21, lastResult.incomplete);
        }
    }

    // ---------- 6.0.13: 🔔 Báo ngay sau khi lưu (chỉ đọc) – 6.0.14: thêm giờ kết thúc, BN liền nhau, chồng ca ----------
    const BN_DABAO_KEY = 'hisad.kt.dabao.v6';
    const BN_MOI_MS = 10 * 60 * 1000;   // chưa ghi nhớ được trạng thái lúc chọn BN thì coi ≤10 phút là mới
    function bnLoadDaBao() {
        try { const a = JSON.parse(localStorage.getItem(BN_DABAO_KEY) || '[]'); return new Set(Array.isArray(a) ? a : []); }
        catch (e) { return new Set(); }
    }
    const bn = {
        tn: '', ten: '', base: null, baseMoc: null,
        chay: false, lai: false, hen: null, nguon: new Set(),
        daBao: bnLoadDaBao(), coBao: 0, trangThai: '',
        popups: new Set(), lanDinhKy: 0
    };
    function bnLuuDaBao() {
        try { localStorage.setItem(BN_DABAO_KEY, JSON.stringify([...bn.daBao].slice(-500))); } catch (e) {}
    }
    function bnCsv(v) { return String(v || '').split(',').map(x => x.trim()).filter(Boolean); }
    function bnGio(ms) { const d = new Date(ms); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`; }
    function bnDatTrangThai(t) {
        bn.trangThai = bnGio(Date.now()) + ' – ' + t;
        const el = document.getElementById('hak-bnst');
        if (el) el.textContent = bn.trangThai;
    }

    // Đọc danh sách phiếu CLS (loại 1, 2) + đơn thuốc của lượt khám – trả null nếu thiếu ID / phiên
    async function bnDocPhieu(tn) {
        const key = String(tn);
        const g = gridMetaByTn.get(key) || {};
        const c = cacheByTn.get(key);
        const info = (c && c.info) || {};
        const kb = g.khamBenhId || getCI(info, ['KHAMBENHID', 'KHAMBENH_ID']);
        const bnId = g.benhNhanId || getCI(info, ['BENHNHANID', 'BENHNHAN_ID']);
        const hs = g.hoSoBenhAnId || getCI(info, ['HOSOBENHANID', 'HOSOBENHAN_ID']);
        const uuid = findUuid();
        if (!kb || !bnId || !uuid) return null;
        const opt = (l) => [
            { name: '[0]', value: String(kb) }, { name: '[1]', value: String(bnId) },
            { name: '[2]', value: l }, { name: '[3]', value: -1 }
        ];
        const [c1, c2, th] = await Promise.all([
            callPagingQueryRaw('NT.024.DSPHIEUCLS', opt(1), uuid, 'KHOADIEUTRI asc, ', 500),
            callPagingQueryRaw('NT.024.DSPHIEUCLS', opt(2), uuid, 'KHOADIEUTRI asc, ', 500),
            hs ? callPagingQueryRaw('NT.024.DSTHUOCVT', [
                { name: '[0]', value: String(kb) }, { name: '[1]', value: String(bnId) },
                { name: '[2]', value: '7;' }, { name: '[3]', value: String(hs) }
            ], uuid, '', 200) : Promise.resolve([])
        ]);
        const theoSp = new Map();
        const them = (rows, loai) => {
            for (const r of rows || []) {
                if (!r || typeof r !== 'object') continue;
                if (isCancelledRow(r)) continue;   // 6.0.14: bỏ phiếu đã huỷ
                const sp = String(getCI(r, ['SOPHIEU', 'SO_PHIEU', 'MAPHIEU']) || '').trim();
                if (!sp) continue;
                let gio = null;
                for (const f of fieldsOf('rowTimeFields')) {
                    const t = parseHisTime(getCI(r, [f]));
                    if (t && t.hasTime) { gio = t; break; }
                }
                const k = loai + '|' + sp, cu = theoSp.get(k);
                if (!cu) theoSp.set(k, { sp, loai, gio });
                else if (gio && (!cu.gio || gio.ms < cu.gio.ms)) cu.gio = gio;
            }
        };
        them(c1, 'cls'); them(c2, 'cls'); them(th, 'thuoc');
        return [...theoSp.values()];
    }

    // 6.0.14: đọc mới EV002 + VPI01T001.11 (giờ bắt đầu, giờ kết thúc, BS xử trí)
    async function bnDocMoc(tn) {
        const key = String(tn);
        const g = gridMetaByTn.get(key) || {};
        const c = cacheByTn.get(key);
        const info = (c && c.info) || {};
        const out = { ev2: null, info: null };
        const uuid = findUuid();
        if (!uuid) return out;
        const kb = g.khamBenhId || getCI(info, ['KHAMBENHID', 'KHAMBENH_ID']);
        const ph = g.phongId || getCI(info, ['PHONGID']);
        [out.ev2, out.info] = await Promise.all([
            kb && ph ? callSpO('NGT02K001.EV002', kb + '$' + ph, uuid).then(a => a[0] || null).catch(() => null) : Promise.resolve(null),
            callSpO('VPI01T001.11', key, uuid).then(a => a[0] || null).catch(() => null)
        ]);
        if (out.info) getCache(key).info = out.info;
        return out;
    }

    // Cùng thứ tự ưu tiên với bảng mốc: giờ bắt đầu = trường info → lưới THOIGIANBD → EV002 NGAY_BD
    function bnTinhMoc(tn, moc) {
        const key = String(tn);
        const g = gridMetaByTn.get(key) || {};
        const info = moc.info || (cacheByTn.get(key) || {}).info || {};
        const ev = moc.ev2 || {};
        let start = null;
        for (const f of fieldsOf('startFields')) {
            const t = parseHisTime(getCI(info, [f]));
            if (t && t.hasTime) { start = t; break; }
        }
        if (!start && g.thoiGianBd) { const t = parseHisTime(g.thoiGianBd); if (t && t.hasTime) start = t; }
        if (!start) { const t = parseHisTime(getCI(ev, ['NGAY_BD'])); if (t && t.hasTime) start = t; }
        let end = null;
        for (const f of fieldsOf('endFields')) {
            const t = parseHisTime(getCI(info, [f]));
            if (t) { end = t; break; }
        }
        if (!end) { const t = parseHisTime(getCI(ev, ['THOIGIANRAVIEN'])); if (t) end = t; }
        const doctor = [getCI(ev, ['BSXUTRI']), getCI(ev, ['BSXUTRI2'])].find(isLikelyPersonName)
            || (lastResult && String(lastResult.tnId) === key ? lastResult.doctor : '')
            || (caseSummaries.get(key) || {}).doctor || '';
        return { start, end, doctor, room: getCI(info, ['ORG_NAME_P']) };
    }

    // Chọn BN → ghi nhớ số phiếu và giờ bắt đầu / kết thúc đang có
    function bnChonBN(tn, ten) {
        tn = String(tn || '');
        if (!tn) return;
        if (ten) bn.ten = ten;
        if (tn === bn.tn) return;
        bn.tn = tn; bn.base = null; bn.baseMoc = null;
        if (!settings.bnOn) return;
        setTimeout(async () => {
            if (bn.tn !== tn) return;
            const phan = [];
            const chuaNho = ' – khi lưu sẽ đọc lại, phiếu tạo trong 10 phút gần nhất được coi là mới';
            try {
                const ds = await bnDocPhieu(tn);
                if (bn.tn !== tn) return;
                if (ds) { bn.base = new Set(ds.map(x => x.loai + '|' + x.sp)); phan.push(`đã ghi nhớ ${ds.length} phiếu`); }
                else phan.push('chưa ghi nhớ được phiếu (thiếu ID / phiên)' + chuaNho);
            } catch (e) {
                phan.push('chưa ghi nhớ được phiếu (' + (e.message || e) + ')' + chuaNho);
            }
            try {
                const moc = await bnDocMoc(tn);
                if (bn.tn !== tn) return;
                if (moc.ev2 || moc.info) {
                    const m = bnTinhMoc(tn, moc);
                    bn.baseMoc = { startRaw: m.start ? m.start.raw : '', endRaw: m.end ? m.end.raw : '' };
                }
            } catch (e) {}
            bnDatTrangThai(`${bn.ten || 'BN'}: ${phan.join('; ')}`);
        }, 700);
    }

    function bnHen(nguon, ms) {
        if (!settings.bnOn || !bn.tn) return;
        bn.nguon.add(nguon);
        if (bn.hen) clearTimeout(bn.hen);
        bn.hen = setTimeout(() => { bn.hen = null; bnKiemTra(); }, ms || 0);
    }

    async function bnKiemTra(nguon, epBuoc) {
        if (nguon) bn.nguon.add(nguon);
        if (!settings.bnOn && !epBuoc) return;
        if (bn.chay) { bn.lai = true; return; }
        bn.chay = true;
        try {
            do { bn.lai = false; await bnKiemTra1(!!epBuoc); epBuoc = false; } while (bn.lai);
        } catch (e) {
            bnDatTrangThai('lỗi kiểm tra: ' + (e.message || e));
        } finally { bn.chay = false; }
    }

    // Giờ t có phải mới so với lúc chọn BN không
    function bnLaMoi(t, baseRaw, epBuoc) {
        if (!t) return false;
        if (epBuoc) return true;
        if (bn.baseMoc) return t.raw !== baseRaw;
        return Math.abs(Date.now() - t.ms) < BN_MOI_MS;
    }

    async function bnKiemTra1(epBuoc) {
        const tn = bn.tn;
        const nguon = [...bn.nguon].join(', ') || 'không rõ';
        bn.nguon.clear();
        if (!tn) { bnDatTrangThai('chưa chọn bệnh nhân'); return; }
        const kq = [];
        let soBao = 0, coDoi = false;
        const ten = bn.ten || activeWinName || 'Bệnh nhân';

        // 1) Phiếu CLS / đơn thuốc mới
        let ds = null, loiDs = '';
        try { ds = await bnDocPhieu(tn); } catch (e) { loiDs = e.message || String(e); }
        if (tn !== bn.tn) return;
        let moi = [];
        if (ds) {
            const now = Date.now();
            moi = epBuoc ? ds : ds.filter(x => bn.base
                ? !bn.base.has(x.loai + '|' + x.sp)
                : (x.gio && Math.abs(now - x.gio.ms) < BN_MOI_MS));
            if (!bn.base) bn.base = new Set();
            ds.forEach(x => bn.base.add(x.loai + '|' + x.sp));
            if (moi.length) { extraActorsCache.delete(String(tn)); coDoi = true; }
        }

        // 2) Giờ bắt đầu / kết thúc đọc mới
        const moc = await bnDocMoc(tn);
        if (tn !== bn.tn) return;
        const m = bnTinhMoc(tn, moc);
        const bd = m.start;
        const base = bn.baseMoc || { startRaw: '', endRaw: '' };
        const moiBD = bnLaMoi(bd, base.startRaw, epBuoc);
        const moiKT = bnLaMoi(m.end, base.endRaw, epBuoc);
        if (moiBD || moiKT) coDoi = true;

        // 3) Phiếu so với giờ bắt đầu
        if (moi.length) {
            if (!bd) kq.push(`${moi.length} phiếu mới nhưng chưa có giờ bắt đầu khám`);
            else {
                kq.push(`${moi.length} phiếu mới`);
                for (const x of moi) {
                    const k = tn + '|' + x.loai + '|' + x.sp;
                    if (!epBuoc && bn.daBao.has(k)) continue;
                    if (!x.gio) continue;
                    const laCls = x.loai === 'cls';
                    if (laCls ? !settings.ruleCls : !settings.ruleThuoc) continue;
                    const thr = Number(laCls ? settings.thrCls : settings.thrThuoc) || 0;
                    const diff = (x.gio.ms - bd.ms) / 1000;
                    bn.daBao.add(k);
                    if (diff >= thr) continue;
                    const viec = laCls ? 'Chỉ định CLS' : 'Kê đơn';
                    const mota = diff < 0
                        ? `${viec} lúc ${bnGio(x.gio.ms)} – sớm hơn giờ bắt đầu khám (${bnGio(bd.ms)})`
                        : `${viec} chỉ cách ${fmtSec(diff)} sau bắt đầu khám (ngưỡng ${fmtSec(thr)})`;
                    bnToast(`⚠ ${ten} – ${mota}. Giờ hợp lệ: từ ${bnGio(bd.ms + thr * 1000)}.`,
                        `Phiếu ${x.sp} · phát hiện qua: ${nguon}`, tn);
                    soBao++;
                }
            }
        } else if (ds) kq.push('không có phiếu mới');
        else kq.push(loiDs ? 'không đọc được danh sách phiếu: ' + loiDs : 'chưa đủ ID / phiên để đọc phiếu');

        // 4) Giờ kết thúc
        if (settings.ruleEnd && moiKT) {
            const k = tn + '|kt|' + m.end.raw;
            if (!bd) kq.push('có giờ kết thúc nhưng chưa có giờ bắt đầu khám');
            else if (epBuoc || !bn.daBao.has(k)) {
                bn.daBao.add(k);
                const thr = Number(settings.thrEnd) || 0;
                const diff = (m.end.ms - bd.ms) / 1000;
                kq.push('đã xét giờ kết thúc');
                if (diff < thr) {
                    const mota = diff < 0
                        ? `Giờ kết thúc ${bnGio(m.end.ms)} sớm hơn giờ bắt đầu khám (${bnGio(bd.ms)})`
                        : `Kết thúc chỉ cách ${fmtSec(diff)} sau bắt đầu khám (ngưỡng ${fmtSec(thr)})`;
                    bnToast(`⚠ ${ten} – ${mota}. Giờ hợp lệ: từ ${bnGio(bd.ms + thr * 1000)}.`,
                        `Giờ kết thúc ${m.end.raw} · phát hiện qua: ${nguon}`, tn);
                    soBao++;
                }
            }
        }

        // 5) BN liền nhau / chồng ca – so với các ca đã kiểm tra trong phiên
        if (bd) {
            const key = String(tn);
            const cur = caseSummaries.get(key) || { tnId: key, name: ten, room: m.room };
            cur.startMs = bd.ms; cur.startRaw = bd.raw; cur.dayKey = dayKeyOf(bd.ms);
            if (m.doctor) cur.doctor = m.doctor;
            if (m.end) { cur.endMs = m.end.ms; cur.endRaw = m.end.raw; }
            else if (cur.endMs == null) { cur.endMs = null; cur.endRaw = ''; }
            if (!cur.name) cur.name = ten;
            caseSummaries.set(key, cur);
            if (moiBD) {
                const n = bnBaoLienNhau(key, epBuoc, nguon);
                soBao += n;
                kq.push('đã so BN liền nhau / chồng ca');
            }
        }

        bn.baseMoc = { startRaw: bd ? bd.raw : '', endRaw: m.end ? m.end.raw : '' };
        bnLuuDaBao();

        // Panel đang xem đúng ca này → tải lại cho khớp
        if (coDoi && lastResult && String(lastResult.tnId) === String(tn) && !isLoading && !inflight.has(String(tn))) {
            extraActorsCache.delete(String(tn));
            inspectCase(String(tn), true, true);
        }
        bnDatTrangThai(`${nguon}: ${kq.join(', ')} – ${soBao ? soBao + ' cảnh báo' : 'không có cảnh báo'}`);
    }

    function bnBaoLienNhau(key, epBuoc, nguon) {
        const me = caseSummaries.get(key);
        if (!me) return 0;
        const ten = bn.ten || me.name || activeWinName || 'Bệnh nhân';
        let so = 0;
        if (settings.ruleBnGap) {
            const nb = neighborOf(key);
            if (nb.status === 'viol') {
                const k = key + '|ln|' + me.startMs + '|' + nb.prev.tnId;
                if (epBuoc || !bn.daBao.has(k)) {
                    bn.daBao.add(k);
                    bnToast(`⚠ ${ten} – bắt đầu khám chỉ cách BN liền trước ${fmtSec(nb.gapMs / 1000)} (ngưỡng ${fmtSec(settings.thrBnGap)}). Giờ hợp lệ: từ ${bnGio(nb.prev.startMs + settings.thrBnGap * 1000)}.`,
                        `BN trước: ${nb.prev.name || 'Chưa rõ tên'} bắt đầu ${nb.prev.startRaw} · so với các ca đã kiểm tra · qua: ${nguon}`, key);
                    so++;
                }
            }
        }
        if (settings.ruleOverlap) {
            const ov = overlapOf(key);
            if (ov.status === 'viol') {
                const k = key + '|cc|' + me.startMs + '|' + ov.prev.tnId;
                if (epBuoc || !bn.daBao.has(k)) {
                    bn.daBao.add(k);
                    bnToast(`⚠ ${ten} – bắt đầu khám lúc ${bnGio(me.startMs)} khi BN trước chưa kết thúc (kết thúc ${bnGio(ov.prev.endMs)}).`,
                        `BN trước: ${ov.prev.name || 'Chưa rõ tên'} bắt đầu ${ov.prev.startRaw} · so với các ca đã kiểm tra · qua: ${nguon}`, key);
                    so++;
                }
            }
        }
        return so;
    }

    // 6.0.14: bấm vào thông báo → mở panel đúng ca
    function bnMoCa(tn) {
        if (!tn) return;
        // bảng chung đang đóng → mở bảng (như bấm nút mở bảng trên thanh nổi)
        try {
            const ov = HAD.ui && HAD.ui.overlay;
            if (!ov || ov.style.display !== 'flex') { const b = document.getElementById('hisad-open-ws'); if (b) b.click(); }
        } catch (e) {}
        panelOpen = true;
        const p = document.getElementById('hak-panel');
        if (p) p.classList.add('open');
        lastTiepNhanId = String(tn);
        view = 'case';
        extraActorsCache.delete(String(tn));
        renderPanel();
        inspectCase(String(tn), true, false);
    }

    function bnToast(chinh, phu, tn) {
        let box = document.getElementById('ktl-bn-box');
        if (!box) {
            box = document.createElement('div');
            box.id = 'ktl-bn-box';
            box.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:2147483647;display:flex;flex-direction:column;gap:6px;width:max-content;max-width:min(720px,92vw);pointer-events:none;';
            (document.body || document.documentElement).appendChild(box);
        }
        while (box.children.length >= 5) { box.firstChild.remove(); bn.coBao = Math.max(0, bn.coBao - 1); }
        const el = document.createElement('div');
        el.className = 'ktl-bn-toast';
        el.style.cssText = 'pointer-events:auto;background:#b91c1c;color:#fff;border:2px solid #fca5a5;border-radius:8px;padding:8px 36px 8px 12px;box-shadow:0 6px 20px rgba(0,0,0,.35);font:600 14px/1.35 system-ui,sans-serif;position:relative;';
        el.innerHTML = `<div class="ktl-bn-body" title="${tn ? 'Bấm để mở ca này trong Kiểm Tra Lỗi' : ''}"><div>${escHtml(chinh)}</div><div style="font:400 11px system-ui,sans-serif;opacity:.9;margin-top:3px;">${escHtml(phu)}${tn ? ' · bấm để mở ca' : ''}</div></div>`
            + '<button type="button" title="Đóng" style="position:absolute;top:4px;right:6px;background:transparent;border:0;color:#fff;font:700 17px system-ui,sans-serif;cursor:pointer;">✕</button>';
        const dong = () => { if (!el.isConnected) return; el.remove(); bn.coBao = Math.max(0, bn.coBao - 1); updateFab(); };
        el.querySelector('button').onclick = dong;
        if (tn) el.querySelector('.ktl-bn-body').onclick = () => { dong(); bnMoCa(tn); };
        box.appendChild(el);
        bn.coBao++;
        updateFab();
    }

    // Cách 1 – theo lệnh HIS
    function bnXhr(url, body, xhr) {
        if (!settings.bnOn || !settings.bnLenh || !xhr) return;
        const ten = [...bnCsv(settings.bnLenhThuoc), ...bnCsv(settings.bnLenhCls)].map(t => t.toLowerCase());
        if (!ten.length) return;
        const mt = moTaLenh(url, body);
        let chuoi = (String(url || '') + ' ' + mt.func + ' ' + mt.sp).toLowerCase();
        if (!ten.some(t => chuoi.includes(t)) && typeof body === 'string') chuoi += ' ' + body.slice(0, 3000).toLowerCase();
        if (!ten.some(t => chuoi.includes(t))) return;
        xhr.addEventListener('loadend', function () {
            if (!this.status || this.status >= 400) return;
            try {
                const t = String(this.responseText || '').trim();
                if (t.startsWith('{')) { const j = JSON.parse(t); if (j.error_code && j.error_code !== 0 && j.error_code !== '0') return; }
            } catch (e) {}
            bnHen('lệnh', 1500);
        });
    }

    function bnLaHien(el) {
        try {
            let e = el;
            for (let i = 0; e && i < 8; i++) {
                if (!e.isConnected) return false;
                const r = e.getBoundingClientRect();
                if (r.width < 2 || r.height < 2) return false;
                const w = e.ownerDocument && e.ownerDocument.defaultView;
                const cs = w && w.getComputedStyle ? w.getComputedStyle(e) : null;
                if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
                e = w && w.frameElement;
            }
            return true;
        } catch (er) { return false; }
    }

    // Cách 2 – theo nút bấm (chờ popup đóng tối đa 10 giây)
    function bnClickNut(e, win) {
        if (!settings.bnOn || !settings.bnNut) return;
        const sel = [...bnCsv(settings.bnNutThuoc), ...bnCsv(settings.bnNutCls), ...bnCsv(settings.bnNutKetThuc)].join(',');
        if (!sel || !e.target || !e.target.closest) return;
        let nut = null;
        try { nut = e.target.closest(sel); } catch (er) { return; }
        if (!nut) return;
        let fe = null;
        try { fe = win && win.frameElement; } catch (er) {}
        const t0 = Date.now();
        const iv = setInterval(() => {
            const dong = !fe || !bnLaHien(fe);
            if (dong || Date.now() - t0 > 10000) { clearInterval(iv); bnHen('nút', dong ? 1000 : 0); }
        }, 500);
    }

    // Cách 3 – khi popup HIS đóng; popup mở lâu thì 30 giây / lần
    function bnTimPopup(doc, depth, out) {
        if (!doc || depth > 6) return;
        let ifs = [];
        try { ifs = doc.querySelectorAll('iframe'); } catch (e) { return; }
        ifs.forEach(fr => {
            let laPopup = /ifmView$/i.test(fr.id || '');
            try { if (!laPopup && fr.closest('.ui-dialog, .modal, .jBox-container')) laPopup = true; } catch (e) {}
            if (laPopup && bnLaHien(fr)) out.add(fr);
            try { bnTimPopup(fr.contentDocument, depth + 1, out); } catch (e) {}
        });
    }
    function bnTheoDoiPopup() {
        if (!settings.bnOn || !settings.bnPopup || !bn.tn) { bn.popups = new Set(); return; }
        const hien = new Set();
        bnTimPopup(document, 0, hien);
        let coDong = false, coMoi = false;
        for (const fr of bn.popups) if (!hien.has(fr)) coDong = true;
        for (const fr of hien) if (!bn.popups.has(fr)) coMoi = true;
        bn.popups = hien;
        const now = Date.now();
        if (coMoi) bn.lanDinhKy = now;
        if (coDong) { bn.lanDinhKy = now; bnHen('popup', 1200); return; }
        if (hien.size && now - bn.lanDinhKy >= 30000) { bn.lanDinhKy = now; bnHen('popup (30 giây)', 0); }
    }

    // ---------- 6.0.14: sang ngày mới dọn bộ nhớ tạm (giữ ca đang xem) ----------
    let ngayHienTai = dayKeyOf(Date.now());
    function donBoNhoNgayMoi() {
        const d = dayKeyOf(Date.now());
        if (d === ngayHienTai) return;
        if (batch.running || isLoading || inflight.size || rawBusy) return;   // đang bận thì để lần sau
        ngayHienTai = d;
        const giu = new Set([lastResult ? String(lastResult.tnId) : '', String(bn.tn || '')].filter(Boolean));
        const loc = (map) => { for (const k of [...map.keys()]) if (!giu.has(String(k))) map.delete(k); };
        [cacheByTn, extraActorsCache, rowRawByTn, gridMetaByTn].forEach(loc);
        caseSummaries.clear();
        batch.results = []; batch.list = []; batch.done = 0; batch.finishedAt = ''; batch.gridWarn = ''; batch.filterPerson = '';
        if (lastResult) {
            const c = cacheByTn.get(String(lastResult.tnId));
            lastResult = isCacheReady(c)
                ? analyzeCase(lastResult.tnId, c.info, c.items, '', false)
                : analyzeCase(lastResult.tnId, lastResult.info, [...lastResult.kbItems, ...lastResult.clsItems, ...lastResult.thuocItems], lastResult.warning21, lastResult.incomplete);
        }
        renderPanel();
    }

    hookXhr(window);
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            buildUI();
            hookAllWindows();
            renderPanel();
        });
    } else {
        buildUI();
        hookAllWindows();
        renderPanel();
    }
    // 6.0.14: quét định kỳ thưa hơn (có iframe thêm / bớt thì đã quét ngay), tạm dừng khi tab bị ẩn
    setInterval(() => { if (!document.hidden) { try { hookAllWindows(); } catch (e) {} } }, 5000);
    setInterval(() => { if (!document.hidden) { try { bnTheoDoiPopup(); } catch (e) {} } }, 1500);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) henQuetKhung(); });
    HAD.on('bn', (x) => {
        try {
            const tn = x && x.tiepNhanId ? String(x.tiepNhanId) : '';
            if (!tn) return;
            try { bnChonBN(tn, x.hoTen || ''); } catch (er) {}
            if (tn === lastTiepNhanId) return;   // đã nhận qua cú bấm trên lưới
            lastTiepNhanId = tn; activeWinName = x.hoTen || ''; statusMsg = ''; quietMsg = '';
            updateIdInput(true);
            if (showCached(tn)) return;
            isLoading = true; view = 'case'; renderPanel();
            if (!inflight.has(tn)) inspectCase(tn, true, true);
        } catch (e) {}
    });
    setInterval(() => { try { donBoNhoNgayMoi(); } catch (e) {} }, 60000);
})(typeof unsafeWindow !== 'undefined' ? unsafeWindow : window);
  } catch (e) { console.error('[KHOA KHÁM BỆNH LẠNG GIANG] MODULE C – KIỂM TRA LỖI lỗi:', e); }

  // ######################################################################
  // ##  MODULE D – QUẢN LÝ BỆNH ÁN
  // ######################################################################
  try {
// ===== MODULE D – QUẢN LÝ BỆNH ÁN 2.9.1 (Tóm tắt hiện ở khung vàng; bảng đầy đủ bấm ▦ Đầy đủ) =====
(function () {
  'use strict';
  if (window.top !== window.self) return;
  const IS_KB = /func=\.\.\/ngoaitru\/NGT02K001_KB_MHC_vs2/.test(location.search);
  if (!IS_KB) return;

  /* =====================================================================
   * CÀI ĐẶT – SỬA Ở ĐÂY
   * ===================================================================== */
  const PANEL_NAME = 'Quản Lý Bệnh Án';
  const KHOA_MAY_XEM = ['COPD', 'HPQ', 'TG'];   // 2.8.13: + Hen Phế Quản (phòng P105)
  const NHOM = [
    { id: 'COPD', label: 'COPD', maRe: /^J44(\.\d)?$/i, canThuoc: true },
    { id: 'HPQ', label: 'Hen Phế Quản', maRe: /^J45(\.\d+)?$/i, canThuoc: true },   // 2.8.13: ICD J45.x, quy tắc như COPD (bắt buộc có thuốc)
    { id: 'TG', label: 'Tuyến Giáp', maRe: /^E0[35](\.\d)?$/i, canThuoc: false },
    { id: 'THA', label: 'Tăng Huyết Áp', maRe: /^I10$/i, canThuoc: true },
    { id: 'DTD', label: 'Đái Tháo Đường', maRe: /^E11(\.\d)?$/i, canThuoc: true },
    { id: 'TM', label: 'Tim Mạch', maRe: /^I(25|50)(\.\d)?$/i, canThuoc: true },
  ];
  const NHOM_TAT = NHOM.slice();
  const NHAC_SAO_LUU_NGAY = 7;
  const QUA_THANG = 3;
  const NGUONG_XN = 25;
  const GIU_CHI_TIET = 4;
  const BN_MOI_LAN_GUI = 150;
  const GIU_TOI_DA = 24;
  const HIEN_THANG = 6;
  const XOA_THANG = 12;
  const TRANG_DOC = 4000;
  const CANH_BAO_PT = 90;

  const XN_CHUNG = [
    { id: 'ALT', co: (t) => /\bALT\b|\bGPT\b/.test(t) },
    { id: 'AST', co: (t) => /\bAST\b|\bGOT\b/.test(t) },
    { id: 'CHOL', co: (t) => /CHOLESTEROL/.test(t) && !/HDL|LDL/.test(t) },
    { id: 'CREA', co: (t) => /CREATININ/.test(t) && !/NIEU/.test(t) },
    { id: 'GLU', co: (t) => /GLUCOSE/.test(t) && !/HBA1C|NIEU/.test(t) && /DINH LUONG|\bMAU\b/.test(t) },
    { id: 'HBA1C', co: (t) => /HBA1C/.test(t) },
    { id: 'HDL', co: (t) => /\bHDL/.test(t) },
    { id: 'LDL', co: (t) => /\bLDL/.test(t) },
    { id: 'TRIG', co: (t) => /TRIGLYCERID/.test(t) },
    { id: 'URE', co: (t) => /\bURE\b/.test(t) && !/NIEU/.test(t) },
    { id: 'DGD', co: (t) => !/NIEU/.test(t) && (/DIEN GIAI/.test(t) || /^(DINH LUONG\s+)?(NA|NATRI|K|KALI|CL|CLO|CLORUA)\b/.test(t)) },
  ];
  const XN_TG = [
    { id: 'FT3', co: (t) => /\bFT3\b|FREE T3/.test(t) },
    { id: 'FT4', co: (t) => /\bFT4\b|FREE T4/.test(t) },
    { id: 'TSH', co: (t) => /\bTSH\b/.test(t) },
  ];
  // 2.8.14: PTTT1428 Test giãn phế quản (broncho modilator test) – lưu & đánh dấu CNHH ở nhóm COPD, Hen Phế Quản
  const XN_HH = [
    { id: 'CNHH', co: (t) => /PTTT1428|GIAN PHE QUAN|BRONCHO\s*-?\s*(MODILATOR|DILATOR)/.test(t) },
  ];
  const NHOM_HH = ['COPD', 'HPQ'];
  const XN_RUT_GON = { TG: ['FT3', 'FT4', 'TSH'], DTD: ['GLU', 'HBA1C'], COPD: ['CNHH'], HPQ: ['CNHH'] };

  const HIS = {
    luoiBN: 'grdDSBenhNhan',
    maBN: '#lblMSG_MABENHAN',
    tenBN: '#lblMSG_TENBENHNHAN',
    nsBN: '#lblMSG_NGAYSINH',
    gioiTinh: '#lblMSG_GIOITINH',
    bhyt: '#txtSOTHEBHYT',
    diaChi: '#txtDIACHI',
    icd: '#txtMACHANDOANRAVIEN',
    icdTen: '#txtCHANDOANRAVIEN',
    xuTri: '#cboXUTRIID',
    xuTriChon: 'Cấp toa cho về',
    xuTriGiaTri: '1',
    trangThai: '#cboTRANGTHAI',
    trangThaiChon: 'Tất cả',
    trangThaiGiaTri: '0',
    tuNgay: '#toolbarIdtxtFromDate',
    denNgay: '#toolbarIdtxtToDate',
    thuoc: {
      tab: ['#tabThuocTab', '#tabThuoc'],
      tabText: ['thuốc'],
      pre: 'tabThuoc',
      list: 'tabThuocgrdThuoc',
      listTab: '#tabThuoctab0',
      ngayCol: 'NGAYMAUBENHPHAM',
      detailTab: '#tabThuoctab1',
      detail: 'tabThuocgrdChiTietThuoc',
      cols: { ten: 'TENDICHVU', ndhl: 'NDHL', sl: 'SOLUONG', songay: 'NGAYDUNG', dd: 'DUONGDUNG', hdsd: 'HUONGDANSUDUNG' },
    },
    xn: {
      tab: ['#tabXetNghiemTab'],
      tabText: ['xét nghiệm'],
      pre: 'tabXetNghiem',
      list: 'tabXetNghiemgrdXetNghiem',
      listTab: '#tabXetNghiemtab1',
      ngayCol: 'NGAYMAUBENHPHAM',
      detailTab: '#tabXetNghiemtab2',
      detail: 'tabXetNghiemgrdXetNghiemChiTiet',
      cols: { ten: 'TENDICHVU', kq: 'GIATRI_KETQUA', cd: 'TENCHIDINH' },
    },
  };

  /* =====================================================================
   * TIỆN ÍCH
   * ===================================================================== */
  const readJSON = (k, def) => { try { const v = GM_getValue(k, ''); return v ? JSON.parse(v) : def; } catch (e) { return def; } };
  const writeJSON = (k, v) => GM_setValue(k, JSON.stringify(v));
  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'style') e.style.cssText = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    kids.flat().forEach((c) => e.append(c && c.nodeType ? c : document.createTextNode(String(c))));
    return e;
  };
  const btn = (txt, fn, title, cls = 'btn-warning') => h('button', { type: 'button', class: 'btn btn-sm ' + cls, style: 'margin:2px;cursor:pointer', title: title || '', onclick: fn }, txt);
  const log = (...a) => console.log('[' + PANEL_NAME + ']', ...a);
  const pad = (n) => String(n).padStart(2, '0');
  const isoCua = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const homNay = () => isoCua(new Date());
  const hienNgay = (iso) => { const [y, m, d] = String(iso).split('-'); return d + '/' + m + '/' + y; };
  const boDau = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/\s+/g, ' ').trim().toUpperCase();
  const chuanNS = (s) => {
    s = String(s || '').trim();
    let m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
    if (m) return pad(m[1]) + '/' + pad(m[2]) + '/' + m[3];
    m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return pad(m[3]) + '/' + pad(m[2]) + '/' + m[1];
    return s;
  };
  const isoTuChu = (t) => { const m = String(t || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? m[3] + '-' + pad(m[2]) + '-' + pad(m[1]) : ''; };
  const maBHXH = (s) => {
    s = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    let m = s.match(/^[A-Z]{2}\d{3}(\d{10})$/);
    if (m) return m[1];
    m = s.match(/^\d{10}$/);
    return m ? s : '';
  };
  const chuanCCCD = (s) => {
    s = String(s || '').replace(/\D/g, '');
    if (s.length === 11) s = '0' + s;
    return /^(\d{12}|\d{9})$/.test(s) ? s : '';
  };
  const duoiCC = (s) => (s ? 'CCCD …' + String(s).slice(-4) : '');
  const chuanDC = (s) => boDau(s).replace(/[.,;:\-\/]+/g, ' ').replace(/\s+/g, ' ').trim();
  const rutDC = (s) => { s = String(s || '').trim(); return s.length > 28 ? s.slice(0, 27) + '…' : s; };
  const khoaBN = (ma, ten, ns, bhyt, dc) => {
    ma = String(ma || '').trim();
    if (ma) return 'MA:' + ma.toUpperCase();
    const goc = boDau(ten) + '|' + chuanNS(ns), bh = maBHXH(bhyt);
    if (bh) return 'BH:' + goc + '|' + bh;
    const d = chuanDC(dc);
    if (d) return 'DC:' + goc + '|' + d;
    return 'TN:' + goc;
  };
  const chuanGT = (s) => { const t = boDau(s); return /^NU\b/.test(t) ? 'Nữ' : /^NAM\b/.test(t) ? 'Nam' : String(s || '').trim(); };
  const coDinhDanh = (r) => !!(String(r.ma || '').trim() || maBHXH(r.bhyt) || chuanDC(r.dc));
  const maICD = (cd) => { const m = String(cd || '').toUpperCase().match(/[A-Z]\d{2}(\.\d+)?/); return m ? m[0] : ''; };
  const nhomTuChanDoan = (cd) => { const c = maICD(cd); return c ? (NHOM.find((g) => g.maRe.test(c)) || {}).id || null : null; };

  /* =====================================================================
   * LƯU TRỮ (Tampermonkey)
   * ===================================================================== */
  const IDX_KEY = 'qlba.idx.v1', BN_PRE = 'qlba.bn.', UI_KEY = 'qlba.ui.v1', BK_KEY = 'qlba.backup.v1';
  const docIdx = () => { const x = readJSON(IDX_KEY, {}) || {}; NHOM.forEach((g) => { if (!Array.isArray(x[g.id])) x[g.id] = []; }); return x; };
  const ghiIdx = (x) => writeJSON(IDX_KEY, x);
  const docBN = (k) => readJSON(BN_PRE + k, null);
  const ghiBN = (k, bn) => writeJSON(BN_PRE + k, bn);
  const xoaKhoa = (k) => { try { GM_deleteValue(BN_PRE + k); } catch (_) { GM_setValue(BN_PRE + k, ''); } };
  const DX_KEY = 'qlba.dx.v1', CHO_KEY = 'qlba.cho.v1', DB_KEY = 'qlba.db.v1', DUNG_KEY = 'qlba.dung.v1';
  const docDX = () => readJSON(DX_KEY, {}) || {};
  const docCho = () => readJSON(CHO_KEY, {}) || {};
  const choNhom = (cho, gid) => cho[gid] || (cho[gid] = { xoaBN: [], daXoa: [], boDaXoa: [] });
  const GOP_KEY = 'qlba.gop.v1';
  const MOC_MA_MOI = '2026-11-01';
  const docGop = () => readJSON(GOP_KEY, {}) || {};
  const theoGop = (k) => { const g = docGop(); let n = 0; while (k && g[k] && n++ < 10) k = g[k]; return k; };
  const nhomNgay = (bn, d) => (d && d.nhom) || bn.nhom;
  const ngayCuaNhom = (bn, nhom) => Object.keys(bn.ngay || {}).filter((iso) => nhomNgay(bn, bn.ngay[iso]) === nhom);

  function ganIdx(idx, nhom, k, bn) {
    let doi = false;
    const moi = { k, ma: bn.ma || '', ten: bn.ten, ns: bn.ns, bhyt: bn.bhyt || '', dc: bn.dc || '', cccd: bn.cccd || '' };
    if (nhom && !idx[nhom].some((p) => p.k === k)) { idx[nhom].push(moi); doi = true; }
    NHOM.forEach((g) => idx[g.id].forEach((p, i) => {
      if (p.k === k && (p.ma !== moi.ma || p.ten !== moi.ten || p.ns !== moi.ns || (p.bhyt || '') !== moi.bhyt || (p.dc || '') !== moi.dc || (p.cccd || '') !== moi.cccd)) {
        idx[g.id][i] = moi; doi = true;
      }
    }));
    return doi;
  }

  const coKQ = (x) => String(x.kq == null ? '' : x.kq).trim() !== '';
  const soKQ = (d) => (d.xn || []).filter(coKQ).length;
  const dsXN = (nhom) => (nhom === 'TG' ? XN_TG.concat(XN_CHUNG) : NHOM_HH.includes(nhom) ? XN_CHUNG.concat(XN_HH) : XN_CHUNG);
  const idXN = (ten, nhom) => { const t = boDau(ten), g = dsXN(nhom).find((x) => x.co(t)); return g ? g.id : ''; };
  function locXN(xn, nhom) {
    const ds = dsXN(nhom), gom = ds.map(() => []);
    (xn || []).forEach((x) => {
      const id = idXN(x.ten, nhom);
      const i = ds.findIndex((g) => g.id === id);
      if (i >= 0) gom[i].push(x);
    });
    return [].concat(...gom);
  }
  const coXN = (d, nhom, ids) => (d.xn || []).some((x) => coKQ(x) && ids.includes(idXN(x.ten, nhom)));
  const soXNTong = (d) => (typeof d.soXN === 'number' ? d.soXN : soKQ(d));

  function dauXN(d, nhom) {
    const tong = soXNTong(d), nhieu = tong > NGUONG_XN, out = [];
    // 2.8.14: Tuyến Giáp ✔ → TSH chữ đỏ; COPD / Hen Phế Quản có Test giãn phế quản → CNHH chữ đỏ (có phiếu là đánh dấu, không cần kết quả)
    if (nhom === 'TG' && coXN(d, nhom, ['FT3', 'FT4', 'TSH'])) out.push({ t: 'TSH', mau: '#c62828', chu: 'TSH', tip: 'có FT3 / FT4 / TSH' });
    if (NHOM_HH.includes(nhom) && (d.xn || []).some((x) => idXN(x.ten, nhom) === 'CNHH')) out.push({ t: 'CNHH', mau: '#c62828', chu: 'CNHH', tip: 'có PTTT1428 Test giãn phế quản (broncho modilator test)' });
    if (nhom === 'DTD' && coXN(d, nhom, ['HBA1C'])) out.push({ t: 'HbA1c', mau: '#1565c0', chu: 'HbA1c', tip: 'có kết quả HbA1c' });
    if (nhieu) out.push(   // 2.8.14: XN Tổng thể cho MỌI nhóm (thay ✔ đỏ của COPD)
      { t: 'XN Tổng thể', mau: '#6a1b9a', chu: 'XN Tổng thể', tip: tong + ' xét nghiệm (trên ' + NGUONG_XN + ')' });
    return out;
  }

  function rutGonBN(bn) {
    let doi = false;
    const nhoms = new Set(Object.values(bn.ngay || {}).map((d) => nhomNgay(bn, d)));
    nhoms.forEach((n) => {
      ngayCuaNhom(bn, n).sort().reverse().slice(GIU_CHI_TIET).forEach((iso) => {
        const d = bn.ngay[iso];
        if (d.rutGon) return;
        if (typeof d.soXN !== 'number') d.soXN = soKQ(d);
        const giu = XN_RUT_GON[n] || [];
        d.thuoc = (d.thuoc || []).map((t) => ({ ten: t.ten }));
        d.xn = locXN(d.xn, n).filter((x) => giu.includes(idXN(x.ten, n))).map((x) => ({ ten: x.ten, kq: x.kq }));
        d.rutGon = true;
        doi = true;
      });
    });
    return doi;
  }

  function chuanHoaBN(bn) {
    let doi = false;
    const nhoms = new Set(Object.values(bn.ngay || {}).map((d) => nhomNgay(bn, d)));
    nhoms.forEach((n) => ngayCuaNhom(bn, n).sort().reverse().slice(GIU_TOI_DA).forEach((iso) => { delete bn.ngay[iso]; doi = true; }));
    return rutGonBN(bn) || doi;
  }

  const bamNhanh = (s) => { let x = 5381; for (let i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0; return (x >>> 0).toString(36) + '.' + s.length.toString(36); };
  const chu = (v) => (v == null ? '' : String(v));
  const chuKy = (bn, d, nhom) => bamNhanh(JSON.stringify([chu(bn.ma), chu(bn.ten), chu(bn.ns), chu(d.icd), (d.thuoc || []).map((t) => [t.ten, t.ndhl, t.sl, t.songay, t.hdsd, t.dd].map(chu)), locXN(d.xn, nhom).map((x) => [chu(x.ten), chu(x.kq)]), soXNTong(d), !!d.rutGon]));

  /* =====================================================================
   * TÀI KHOẢN
   * ===================================================================== */
  const TK_KEY = 'qlba.tk.v1', SS_KEY = 'qlba.ss.v1', GS_KEY = 'qlba.gs.v1';
  const TAI_NGAY_KEY = 'qlba.taiNgay.v1';
  const CHO_SHEET_MOI_KEY = 'qlba.choSheetMoi.v1';
  const hex = (buf) => Array.from(new Uint8Array(buf)).map((x) => x.toString(16).padStart(2, '0')).join('');
  const bam = async (str) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)));
  const dsTK = () => { const x = readJSON(TK_KEY, null); return x && Array.isArray(x.users) ? x : { users: [] }; };
  const ghiTK = (x) => writeJSON(TK_KEY, x);
  const timTK = (u) => dsTK().users.find((x) => x.u.toLowerCase() === String(u || '').trim().toLowerCase()) || null;
  function phien() { const s = readJSON(SS_KEY, null); if (!s || !s.u || !timTK(s.u)) return null; return s; }
  const nguoi = () => { const s = phien(); return s ? s.u : ''; };
  const laQT = () => { const s = phien(); return !!(s && (timTK(s.u) || {}).admin); };
  function hetPhien() { const d = new Date(); d.setHours(23, 59, 59, 0); return d.getTime(); }
  async function themTK(u, p, admin) {
    const tk = dsTK(), salt = hex(crypto.getRandomValues(new Uint8Array(12)));
    tk.users = tk.users.filter((x) => x.u.toLowerCase() !== u.toLowerCase());
    tk.users.push({ u, salt, hash: await bam(salt + '|' + u + '|' + p), admin: !!admin });
    ghiTK(tk);
  }
  const kiemMK = async (r, p) => !!r && (await bam(r.salt + '|' + r.u + '|' + p)) === r.hash;
  const docGS = () => Object.assign({ url: '', secret: '', tenNS: true, tuGui: true, quyen: '' }, readJSON(GS_KEY, {}) || {});
  const laMayXem = () => { const c = docGS(); return !!c.url && c.quyen === 'doc'; };
  const laGhi = () => { const c = docGS(); return !!c.url && c.quyen !== 'doc'; };

  function apQuyenNhom() {
    const khoa = laMayXem() ? KHOA_MAY_XEM : [];
    NHOM.length = 0;
    NHOM.push(...NHOM_TAT.filter((g) => !khoa.includes(g.id)));
    if (!khoa.length) return;
    const idx = readJSON(IDX_KEY, {}) || {}, ks = new Set();
    let doi = false;
    khoa.forEach((id) => { (idx[id] || []).forEach((p) => ks.add(p.k)); if (id in idx) { delete idx[id]; doi = true; } });
    ks.forEach((k) => {
      const bn = docBN(k); if (!bn) return;
      let bo = false;
      Object.keys(bn.ngay || {}).forEach((iso) => { if (khoa.includes(nhomNgay(bn, bn.ngay[iso]))) { delete bn.ngay[iso]; bo = true; } });
      const conNhom = NHOM.some((g) => (idx[g.id] || []).some((p) => p.k === k));
      if (!Object.keys(bn.ngay || {}).length && !conNhom) xoaKhoa(k);
      else if (bo) { if (khoa.includes(bn.nhom)) bn.nhom = nhomNgay(bn, Object.values(bn.ngay)[0] || {}) || (NHOM[0] || {}).id; ghiBN(k, bn); }
    });
    if (doi) writeJSON(IDX_KEY, idx);
    const dx = docDX(), cho = docCho(), st = readJSON(DB_KEY, null);
    let dDX = false, dCho = false, dSt = false;
    khoa.forEach((id) => {
      if (id in dx) { delete dx[id]; dDX = true; }
      if (id in cho) { delete cho[id]; dCho = true; }
      if (st) ['seq', 'tep'].forEach((t) => { if (st[t] && id in st[t]) { delete st[t][id]; dSt = true; } });
    });
    if (dDX) writeJSON(DX_KEY, dx);
    if (dCho) writeJSON(CHO_KEY, cho);
    if (dSt) writeJSON(DB_KEY, st);
    if (ks.size || doi) log('🔒 máy xem: đã xoá dữ liệu nhóm khoá ' + khoa.join(', ') + ' (' + ks.size + ' bệnh nhân)');
  }
  const khoaSheet = async (k, bn) => (bn && bn.ma ? bn.ma : k.startsWith('H:') ? k.slice(2) : '#' + (await bam(k)).slice(0, 12));

  function ghiLuotQuet(r, ngay) {
    const nhom = r.nhom || nhomTuChanDoan(r.chanDoan);
    if (!nhom || !coDinhDanh(r)) return 'boQua';
    const kGoc = khoaBN(r.ma, r.ten, r.ns, r.bhyt, r.dc), k = theoGop(kGoc);
    const idx = docIdx(); let bn = docBN(k), kq;
    if (!bn && r.hk && r.hk !== k) {
      const cu = docBN(r.hk);
      if (cu) { bn = cu; xoaKhoa(r.hk); NHOM.forEach((g) => idx[g.id].forEach((p) => { if (p.k === r.hk) p.k = k; })); ghiIdx(idx); }
    }
    if (!bn) {
      bn = { ma: String(r.ma || '').trim(), ten: String(r.ten).trim(), ns: chuanNS(r.ns), gt: r.gt || '', bhyt: maBHXH(r.bhyt) ? r.bhyt : '', dc: String(r.dc || '').trim(), cccd: chuanCCCD(r.cccd), nhom, ngay: {} };
      kq = 'moi';
    } else {
      bn.ten = String(r.ten || bn.ten).trim();
      if (chuanCCCD(r.cccd)) bn.cccd = chuanCCCD(r.cccd);
      if (r.ma && k === kGoc) bn.ma = String(r.ma).trim();
      if (maBHXH(r.bhyt)) bn.bhyt = r.bhyt;
      if (String(r.dc || '').trim()) bn.dc = String(r.dc).trim();
      if (r.gt) bn.gt = r.gt;
    }
    if (ganIdx(idx, nhom, k, bn)) ghiIdx(idx);
    const cu = bn.ngay[ngay];
    if (!kq) kq = cu ? 'capNhat' : 'ngayMoi';
    let thuoc = r.thuoc || [], xn = r.xn || [];
    r.giuCu = [];
    if (cu && !thuoc.length && (cu.thuoc || []).length) { thuoc = cu.thuoc; r.giuCu.push('thuốc'); }
    if (cu && !xn.length && (cu.xn || []).length) { xn = cu.xn; r.giuCu.push('xét nghiệm'); }
    if (r.giuCu.length) log('⚠ ' + r.ten + ' ' + hienNgay(ngay) + ': lần quét lại không đọc được ' + r.giuCu.join(', ') + ' → giữ dữ liệu cũ');
    const soXN = r.giuCu.includes('xét nghiệm') ? soXNTong(cu) : (typeof r.soXN === 'number' ? r.soXN : soKQ({ xn }));
    xn = locXN(xn, nhom);
    const luc = new Date().toLocaleString('vi-VN');
    bn.ngay[ngay] = { nhom, icd: r.chanDoan || (cu && cu.icd) || '', cdTen: r.cdTen || (cu && cu.cdTen) || '', thuoc, xn, soXN, quetLuc: luc, quetBoi: nguoi(), lanQuet: ((cu && cu.lanQuet) || 0) + 1 };
    chuanHoaBN(bn);
    ghiBN(k, bn);
    return kq;
  }

  /* =====================================================================
   * KHUNG PANEL – 2.8.10: 2 ô (▁ Thu gọn | gộp ≡ Tóm tắt / ▦ Đầy đủ)
   * ===================================================================== */
  const ui = Object.assign({ x: null, y: null, c: false }, readJSON(UI_KEY, {}) || {});
  const saveUI = () => writeJSON(UI_KEY, ui);
  let sel = { nhom: null, bn: null, ngay: null, loai: null };
  let tim = '';
  const GHICHU_KEY = 'qlba.ghiChu.v1';
  let gcSua = false, gcTA = null, gcFocus = null, gcCo = false;
  let xemKhac = null;
  let running = false, dungQuet = false;
  let dangTai = false;
  let moRong = false;
  let hetCap2 = false;
  let boChon12 = new Set();

  const toolbar = h('div', { style: 'display:flex;flex-wrap:wrap;align-items:center;max-width:min(1000px,94vw)' });
  const colsBox = h('div', { style: 'display:flex;gap:6px;overflow-x:auto;padding-bottom:4px' });
  const detail = h('div', { style: 'margin-top:6px;max-height:260px;overflow:auto' });
  const status = h('div', { style: 'font-size:12px;color:#555;margin-top:4px;white-space:pre-wrap' });
  const body = h('div', { style: 'max-width:min(1000px,94vw);padding-top:6px' }, colsBox, detail, status);

  // 2.8.10: gộp Tóm tắt và Đầy đủ vào 1 ô (nhớ chế độ mở gần nhất khi Thu gọn)
  const nutGon = h('span', { 'data-cd': 'gon', title: 'Chỉ thanh tiêu đề', style: 'padding:1px 7px;cursor:pointer;border-left:0' }, '▁ Thu gọn');
  const nutMo = h('span', { 'data-cd': 'mo', title: 'Chuyển đổi Tóm tắt / Đầy đủ', style: 'padding:1px 7px;cursor:pointer;border-left:1px solid #90caf9' }, '≡ Tóm tắt');
  const tgl = h('span', { style: 'display:inline-flex;border:1px solid #90caf9;border-radius:4px;overflow:hidden;font-weight:400;font-size:11px;white-space:nowrap' }, nutGon, nutMo);
  const tieuDe = h('span', {}, '⠿ ' + PANEL_NAME);
  const head = h('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:move;user-select:none;font-weight:700;font-size:12px;color:#0d47a1;margin-bottom:4px', title: 'Kéo để di chuyển' }, tieuDe, tgl);
  const top = h('div', { style: 'background:#e3f2fd;border-bottom:1px solid #90caf9;margin:-6px -8px 0;padding:6px 8px 4px;border-radius:6px 6px 0 0' }, head, toolbar);
  const tomTat = h('div', { style: 'font-size:12px;line-height:1.45' });
  const ttHen = h('span', { style: 'font-weight:700' });   // KHOA KHÁM BỆNH LẠNG GIANG: ngày hẹn cạnh tiêu đề khung vàng
  // 2.8.10: lớp phủ toàn panel cho 📊 Lịch hẹn (che kín tiêu đề, nút, các cột, bảng chi tiết)
  const lhOverlay = h('div', { style: 'display:none;position:absolute;inset:0;z-index:20;background:#fff;border-radius:6px;padding:8px 10px;overflow:auto;box-sizing:border-box;font-size:13px;color:#222' });
  const bar = h('div', { id: 'hisadQlbaBar', style: 'position:fixed;z-index:2147481000;background:rgba(255,255,255,.98);border:1px solid #888;border-radius:6px;padding:6px 8px;font-size:13px;box-shadow:0 2px 8px rgba(0,0,0,.3);color:#222' }, top, tomTat, body, lhOverlay);

  const place = (x, y) => {
    bar.style.left = Math.min(Math.max(0, x), Math.max(0, window.innerWidth - 60)) + 'px';
    bar.style.top = Math.min(Math.max(0, y), Math.max(0, window.innerHeight - 30)) + 'px';
    bar.style.right = 'auto';
  };
  if (typeof ui.x === 'number') place(ui.x, ui.y); else { bar.style.right = '12px'; bar.style.top = '70px'; }
  if (!['gon', 'tt', 'du'].includes(ui.m)) ui.m = ui.c ? 'gon' : 'du';
  if (!['tt', 'du'].includes(ui.mMo)) ui.mMo = ui.m === 'du' ? 'du' : 'tt';

  const apCheDo = () => {
    const m = ui.m;
    toolbar.style.display = m === 'du' ? 'flex' : 'none';
    body.style.display = m === 'du' ? '' : 'none';
    tomTat.style.display = '';   // KHOA KHÁM BỆNH LẠNG GIANG: tóm tắt nằm ở khung vàng, luôn hiện
    top.style.borderBottom = m === 'gon' ? '0' : '1px solid #90caf9';
    top.style.margin = m === 'gon' ? '-6px -8px -6px' : '-6px -8px 0';
    top.style.borderRadius = m === 'gon' ? '6px' : '6px 6px 0 0';

    const gonKhoa = running && m !== 'gon';
    nutGon.style.background = m === 'gon' ? '#1976d2' : '#fff';
    nutGon.style.color = m === 'gon' ? '#fff' : gonKhoa ? '#aaa' : '#0d47a1';
    nutGon.style.fontWeight = m === 'gon' ? '700' : '400';
    nutGon.style.cursor = gonKhoa ? 'not-allowed' : 'pointer';

    // Ô gộp:
    // - đang Thu gọn -> hiện đúng chế độ mở gần nhất (ui.mMo)
    // - đang Tóm tắt -> hiện "▦ Đầy đủ" (bấm để sang Đầy đủ)
    // - đang Đầy đủ -> hiện "≡ Tóm tắt" (bấm để về Tóm tắt)
    const dich = m === 'gon' ? ui.mMo : m === 'tt' ? 'du' : 'tt';
    const moKhoa = running && dich !== 'du';
    nutMo.textContent = dich === 'du' ? '▦ Đầy đủ' : '≡ Tóm tắt';
    nutMo.title = m === 'gon' ? 'Mở lại ' + (dich === 'du' ? 'Đầy đủ' : 'Tóm tắt') : 'Chuyển sang ' + (dich === 'du' ? 'Đầy đủ' : 'Tóm tắt');
    nutMo.style.background = m !== 'gon' ? '#1976d2' : '#fff';
    nutMo.style.color = m !== 'gon' ? '#fff' : moKhoa ? '#aaa' : '#0d47a1';
    nutMo.style.fontWeight = m !== 'gon' ? '700' : '400';
    nutMo.style.cursor = moKhoa ? 'not-allowed' : 'pointer';
  };

  const datCheDo = (m) => {
    if (m === ui.m) return;
    if (running && m !== 'du') { say('⏹ Đang xuất dữ liệu – chờ xong hoặc bấm ⏹ Dừng rồi mới đổi chế độ.', '#e65100'); return; }
    ui.m = m;
    if (m === 'tt' || m === 'du') ui.mMo = m;
    ui.c = m === 'gon';
    saveUI();
    apCheDo();
    if (typeof render === 'function') render();
  };
  apCheDo();

  tgl.addEventListener('mousedown', (e) => e.stopPropagation());
  tgl.addEventListener('click', (e) => {
    e.stopPropagation();
    const t = e.target && e.target.getAttribute && e.target.getAttribute('data-cd');
    if (t === 'gon') datCheDo('gon');
    else if (t === 'mo') {
      const dich = ui.m === 'gon' ? (ui.mMo === 'du' ? 'du' : 'tt') : (ui.m === 'tt' ? 'du' : 'tt');
      datCheDo(dich);
    }
  });
  head.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const r = bar.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const move = (ev) => place(ev.clientX - dx, ev.clientY - dy);
    const up = () => {
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mouseup', up);
      const r2 = bar.getBoundingClientRect();
      ui.x = Math.round(r2.left);
      ui.y = Math.round(r2.top);
      saveUI();
    };
    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
    e.preventDefault();
  });

  const say = (t, color) => { status.textContent = t; status.style.color = color || '#555'; };

  // ---- thanh nút ----
  const bQuet = btn('🩺 Xuất Dữ Liệu Bệnh Nhân', () => chayQuet(), 'Đọc lần lượt bệnh nhân trong danh sách đang mở trên HIS, lưu bệnh nhân, ngày lấy thuốc, thuốc, xét nghiệm (danh sách trái ngày: tự lọc Xử trí + Trạng thái)', 'btn-primary');
  const bThem = btn('➕ Lưu BN đang chọn', () => luuBNDangChon(), 'Đọc và lưu riêng bệnh nhân đang chọn trên HIS', 'btn-success');
  const bXuat = btn('📤 Xuất Excel', () => xuatExcel(), 'Tải file .xlsx sao lưu toàn bộ dữ liệu', 'btn-info');
  const fileIn = h('input', { type: 'file', accept: '.xlsx,.xls', style: 'display:none' });
  fileIn.addEventListener('change', () => { if (fileIn.files[0]) nhapExcel(fileIn.files[0]); fileIn.value = ''; });
  const bNhap = btn('📥 Nhập Excel', () => { if (laMayXem() || canDN()) fileIn.click(); }, 'Nạp lại dữ liệu từ file đã xuất', 'btn-info');
  const bTK = btn('🔑 Đăng nhập', () => (phien() ? dangXuat() : dangNhap()), 'Đăng nhập để xuất dữ liệu / lưu; chưa đăng nhập = chỉ xem', 'btn-default');
  const bGS = btn('☁ Gửi Sheet', () => guiSheet({}), 'Gửi lên các file Google Sheet (mỗi nhóm 1 file) các lần khám mới / đã thay đổi và việc xoá đang chờ (dòng cũ cùng Khoá + Ngày được thay, không nhân đôi)', 'btn-info');
  const bGSCfg = btn('⚙ Google', () => cauHinhSheet(), '', 'btn-default');
  const bTai = btn('⟳', (e) => (e && e.shiftKey ? cauHinhSheet() : dongBo(true)), 'Tải thay đổi từ Google Sheet (tự chạy ở lần mở HIS đầu tiên trong ngày) · giữ Shift + bấm: đổi kết nối', 'btn-default');
  const bKhac = btn('☰ Khác', () => moKhac(), 'Tuỳ chọn khác', 'btn-default');
  const bDung = btn('⏹ Dừng', () => { dungQuet = true; say('⏹ Đang dừng sau bệnh nhân hiện tại…'); }, 'Dừng xuất dữ liệu (những người đã xong vẫn được lưu)', 'btn-danger');
  bDung.style.display = 'none';
  const info = h('span', { style: 'font-size:12px;color:#666;margin-left:6px' });
  toolbar.append(bTK, bQuet, bDung, bThem, bXuat, bNhap, fileIn, bGS, bTai, bGSCfg, bKhac, info);

  /* =====================================================================
   * VẼ CÁC CỘT
   * ===================================================================== */
  function col(title, extra) {
    const c = h('div', { style: 'min-width:150px;max-width:280px;flex:none;border:1px solid #ccc;border-radius:4px;background:#fafafa;max-height:300px;overflow-y:auto' }, h('div', { style: 'font-size:11px;font-weight:700;color:#666;padding:3px 6px;border-bottom:1px solid #ddd;background:#eee;position:sticky;top:0;z-index:1' }, title, extra || ''));
    colsBox.append(c);
    return c;
  }
  function item(c, text, on, fn, right, tip, onCtx) {
    const it = h('div', { title: tip || '', 'data-on': on ? '1' : '', style: 'padding:4px 6px;cursor:pointer;border-bottom:1px solid #eee;display:flex;justify-content:space-between;gap:6px;' + (on ? 'background:#1976d2;color:#fff;font-weight:700' : '') }, h('span', {}, text), h('span', { style: 'opacity:.85;white-space:nowrap' }, right || ''));
    it.addEventListener('click', () => { if (!running) fn(); });
    if (onCtx) it.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!running) onCtx(e); });
    if (!on) {
      it.addEventListener('mouseenter', () => { it.style.background = '#e3f2fd'; });
      it.addEventListener('mouseleave', () => { it.style.background = ''; });
    }
    c.append(it);
  }
  const huy = (t, mau, tip) => h('span', { title: tip || '', style: 'background:#fff;color:' + mau + ';border:1px solid ' + mau + ';border-radius:3px;padding:0 3px;margin-left:3px;font-weight:700;font-size:11px' }, t);
  const nhan = (n, nhom) => { const ng = ngoaiNguongNgay(n.d); return [n.d.rutGon ? '🗄 ' : '', (n.d.lanQuet || 1) > 1 ? '↻' + n.d.lanQuet : ''].concat(dauXN(n.d, nhom).map((x) => huy(x.t, x.mau, x.tip)), ng.length ? [huy('⚠', '#c62828', 'Ngoài ngưỡng: ' + chuNgoaiNguong(ng))] : []); };   // 2.9.0: ⚠ kết quả ngoài ngưỡng
  const THU = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  function ngayHen(iso, d) {
    const cac = [...new Set((d.thuoc || []).map((t) => parseInt(String(t.songay || '').replace(/[^\d]/g, ''), 10)).filter((n) => n > 0))].sort((a, b) => a - b);
    if (!cac.length) return null;
    const so = cac[cac.length - 1], [y, m, dd] = iso.split('-').map(Number);
    const hen = new Date(y, m - 1, dd + so), [y2, m2, d2] = homNay().split('-').map(Number);
    const con = Math.round((hen - new Date(y2, m2 - 1, d2)) / 86400000);
    return { iso: isoCua(hen), thu: THU[hen.getDay()], so, cac, con };
  }
  function thangLich(a, b) {
    const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number);
    let m = (y2 - y1) * 12 + (m2 - m1);
    if (d2 < d1) m--;
    if (m < 0) return { thang: 0, ngay: 0 };
    const moc = new Date(y1, m1 - 1 + m, Math.min(d1, new Date(y1, m1 + m, 0).getDate()));
    let ngay = Math.round((new Date(y2, m2 - 1, d2) - moc) / 86400000);
    if (ngay > 30) { m++; ngay -= 30; }
    return { thang: m, ngay };
  }
  const NHOM_XNTT = ['THA', 'DTD'];
  const THANG_XNTT = 6;
  const xnTTGanNhat = (bn) => Object.keys(bn.ngay || {}).filter((iso) => soXNTong(bn.ngay[iso]) > NGUONG_XN).sort().slice(-1)[0] || '';

  function render() {
    const idx = docIdx(), xem = laMayXem(), cgs = docGS();
    gcCo = !!(gcFocus && gcFocus.moi) || (!!gcTA && document.activeElement === gcTA);
    if (gcFocus) gcFocus.moi = false;
    colsBox.innerHTML = '';
    detail.innerHTML = '';
    lhOverlay.innerHTML = '';
    lhOverlay.style.display = 'none';

    const c1 = col('Nhóm');
    NHOM.forEach((g) => item(c1, g.label, sel.nhom === g.id, () => { sel = { nhom: g.id, bn: null, ngay: null, loai: null }; render(); }, '(' + idx[g.id].length + ')'));

    if (sel.nhom) {
      const inp = h('input', { type: 'search', placeholder: 'tìm tên bệnh nhân', value: tim, style: 'width:100%;margin-top:3px;font-size:12px;padding:2px 4px;font-weight:400' });
      inp.addEventListener('input', () => { tim = inp.value; veCap2(); });
      const c2 = col('Bệnh nhân', inp);
      const list = h('div', {});
      c2.append(list);
      const dem = {};
      idx[sel.nhom].forEach((p) => { const t = boDau(p.ten) + '|' + p.ns; dem[t] = (dem[t] || 0) + 1; });
      const trungTen = (p) => dem[boDau(p.ten) + '|' + p.ns] > 1;
      const cungTen = (p) => idx[sel.nhom].filter((x) => boDau(x.ten) + '|' + x.ns === boDau(p.ten) + '|' + p.ns);
      const phanBietCC = (p) => { const cc = cungTen(p).map((x) => chuanCCCD(x.cccd)); return cc.every(Boolean) && new Set(cc).size === cc.length; };
      const trung = (p) => trungTen(p) && !phanBietCC(p);

      const veCap2 = () => {
        list.innerHTML = '';
        const q = boDau(tim);
        const chon = idx[sel.nhom].find((p) => p.k === sel.bn), gon = !q && chon && !hetCap2;
        const ds = idx[sel.nhom].filter((p) => (q ? boDau(p.ten).includes(q) : !gon || boDau(p.ten) === boDau(chon.ten))).sort((a, b) => boDau(a.ten).localeCompare(boDau(b.ten)) || String(a.ns).localeCompare(String(b.ns)));
        if (!ds.length) list.append(h('div', { style: 'padding:6px;color:#888;font-size:12px' }, idx[sel.nhom].length ? 'không tìm thấy' : 'chưa có bệnh nhân – bấm 🩺 Xuất Dữ Liệu Bệnh Nhân'));
        ds.forEach((p) => {
          const tr = trung(p), dang = sel.bn === p.k;
          const ten = tr ? h('span', { style: 'color:#c62828;font-weight:700;' + (dang ? 'background:#fff;border-radius:3px;padding:0 3px' : '') }, '⚠ ' + p.ten) : p.ten;
          const cc = trungTen(p) && p.cccd ? h('span', { style: 'color:' + (tr ? '#c62828' : '#e65100') + ';font-size:11px;' + (dang ? 'background:#fff;border-radius:3px;padding:0 3px;' : '') }, ' ' + duoiCC(p.cccd)) : '';
          const phai = tr ? [p.ns || '', ' ', h('span', { style: 'color:#c62828;font-weight:700;' + (dang ? 'background:#fff;border-radius:3px;padding:0 3px' : '') }, 'TRÙNG'), cc] : [p.ns || '', cc];
          const tip = tr ? '⚠ TRÙNG tên + ngày sinh với ' + (dem[boDau(p.ten) + '|' + p.ns] - 1) + ' người khác' + (p.cccd ? '' : ' (người này chưa có CCCD – bấm 🩺 / ➕ lưu lại để đọc CCCD)') + ' – đề nghị TRA THÔNG TIN TRỰC TIẾP trên HIS trước khi dùng dữ liệu' + (xem ? '' : ' · chuột phải: xoá') : (p.ns || '') + (trungTen(p) ? ' · cùng tên + ngày sinh với người khác nhưng KHÁC CCCD → đã phân biệt' : '') + (xem ? '' : ' · chuột phải: xoá');
          item(list, ten, dang, () => { sel = { nhom: sel.nhom, bn: p.k, ngay: null, loai: null }; moRong = false; hetCap2 = false; tim = ''; render(); }, phai, tip, xem ? null : (e) => moMenu(e.clientX, e.clientY, [[phien() ? '🗑 Xoá bệnh nhân này' : '🗑 Xoá bệnh nhân này (cần 🔑 đăng nhập)', () => xoaBN(p), !phien()]]));
        });
        if (chon && !q) {
          if (trung(chon)) list.append(h('div', { style: 'padding:4px 6px;color:#c62828;font-size:12px;font-weight:700;background:#ffebee;border-top:1px solid #ef9a9a' }, '⚠ Có ' + dem[boDau(chon.ten) + '|' + chon.ns] + ' người cùng tên + ngày sinh' + (cungTen(chon).some((x) => !x.cccd) ? ' (có người chưa có CCCD)' : '') + ' – đề nghị tra thông tin trực tiếp trên HIS', xem ? '' : h('div', { style: 'margin-top:3px' }, btn('🔗 Gộp thành 1 người…', () => gopBN(sel.nhom, chon), 'Đã tra trên HIS: đây là CÙNG 1 người (khác Mã BN / thẻ BHYT) → gộp các lần khám lại', 'btn-danger'))));
          const khac = ds.length - 1, t = h('div', { style: 'padding:4px 6px;cursor:pointer;color:#1565c0;font-size:12px;border-top:1px solid #eee' }, gon ? (khac > 0 ? '⚠ có ' + khac + ' người cùng tên · ' : '') + '▸ Hiện tất cả ' + idx[sel.nhom].length + ' bệnh nhân' : '▾ Chỉ hiện người đang chọn');
          t.addEventListener('click', () => { if (running) return; hetCap2 = !hetCap2; render(); });
          list.append(t);
        }
      };
      veCap2();
    }

    const bn = sel.bn ? docBN(sel.bn) : null;
    if (bn) {
      const c3 = col('Ngày lấy thuốc');
      item(c3, '📈 Xu hướng XN', xemKhac === 'xuhuong', () => moXem('xuhuong'), '', 'Bảng + biểu đồ nhỏ HbA1c, TSH, Glucose… qua các lần khám');   // 2.9.0
      const ngays = ngayCuaNhom(bn, sel.nhom).sort().reverse().map((iso) => ({ iso, d: bn.ngay[iso] }));
      if (!ngays.length) c3.append(h('div', { style: 'padding:6px;color:#888;font-size:12px' }, 'chưa có ngày nào'));
      const moc6 = mocTu(homNay(), HIEN_THANG);
      let tren = ngays.filter((n) => n.iso >= moc6);
      const duoi = ngays.filter((n) => n.iso < moc6);
      const cu = !tren.length && duoi.length > 0;
      if (cu) tren = [duoi.shift()];
      if (sel.ngay && duoi.some((n) => n.iso === sel.ngay)) moRong = true;
      const veNgay = (n, mo) => {
        const k = soXNTong(n.d);
        item(c3, mo ? h('span', { style: 'opacity:.6' }, hienNgay(n.iso)) : hienNgay(n.iso), sel.ngay === n.iso, () => { sel = Object.assign({}, sel, { ngay: n.iso, loai: null }); xemKhac = null; render(); }, nhan(n, sel.nhom), 'Lưu lúc ' + (n.d.quetLuc || '?') + (n.d.quetBoi ? ' bởi ' + n.d.quetBoi : '') + ((n.d.lanQuet || 1) > 1 ? ' · đã quét ' + n.d.lanQuet + ' lần' : '') + (k ? ' · tổng ' + k + ' xét nghiệm có kết quả' : ' · chưa có kết quả xét nghiệm') + (n.d.rutGon ? ' · 🗄 đã rút gọn' : ''));
      };
      tren.forEach((n) => veNgay(n, cu));
      if (cu) c3.append(h('div', { style: 'padding:3px 6px;color:#e65100;font-size:11px;border-bottom:1px solid #eee' }, '⚠ không có lần nào trong ' + HIEN_THANG + ' tháng gần đây'));
      if (duoi.length) {
        const thang = (iso) => iso.slice(5, 7) + '/' + iso.slice(0, 4);
        const t = h('div', { style: 'padding:4px 6px;cursor:pointer;color:#777;font-size:12px;border-bottom:1px solid #eee' }, moRong ? '▾ Thu gọn' : '▸ Xem thêm ' + duoi.length + ' lần trước ' + hienNgay(moc6) + ' (' + thang(duoi[duoi.length - 1].iso) + ' → ' + thang(duoi[0].iso) + ')');
        t.addEventListener('click', () => { if (running) return; moRong = !moRong; render(); });
        c3.append(t);
        if (moRong) duoi.forEach((n) => veNgay(n, true));
      }
    }

    const d = bn && sel.ngay && bn.ngay[sel.ngay] && nhomNgay(bn, bn.ngay[sel.ngay]) === sel.nhom ? bn.ngay[sel.ngay] : null;
    if (d) {
      const xnHien = locXN(d.xn, sel.nhom);
      const c4 = col('Dữ liệu');
      item(c4, '💊 Thuốc', sel.loai === 'thuoc', () => { sel.loai = 'thuoc'; xemKhac = null; render(); }, '(' + (d.thuoc || []).length + ')');
      item(c4, '🧪 Xét nghiệm', sel.loai === 'xn', () => { sel.loai = 'xn'; xemKhac = null; render(); }, '(' + xnHien.length + ')', 'Tổng ' + soXNTong(d) + ' xét nghiệm có kết quả; hiện ' + xnHien.length + ' xét nghiệm theo danh sách');
      const moiNhat = ngayCuaNhom(bn, sel.nhom).sort().slice(-1)[0];
      if (sel.ngay === moiNhat) {
        const c5 = col('Ngày Hẹn Tiếp Theo'), hn = ngayHen(sel.ngay, d), dong = (st, ...k) => c5.append(h('div', { style: 'padding:3px 6px;' + st }, ...k));
        if (!hn) dong('color:#888;font-size:12px', 'không có số ngày dùng thuốc trên đơn');
        else {
          const mau = hn.con > 0 ? '#c62828' : -hn.con <= 7 ? '#2e7d32' : '#e65100';
          dong('font-size:16px;font-weight:700;color:' + mau, hienNgay(hn.iso));
          dong('font-size:12px;color:' + mau, hn.thu + ' · ' + (hn.con > 0 ? 'còn ' + hn.con + ' ngày' : hn.con === 0 ? 'HÔM NAY' : 'đã quá ' + -hn.con + ' ngày'));
          dong('font-size:11px;color:#666;border-top:1px solid #eee', hienNgay(sel.ngay) + ' + ' + hn.so + ' ngày dùng thuốc');
          if (hn.cac.length > 1) dong('font-size:11px;color:#e65100', '⚠ đơn có số ngày khác nhau: ' + hn.cac.join(', ') + ' → lấy ' + hn.so);
        }
        if (NHOM_XNTT.includes(sel.nhom)) {
          const tt = xnTTGanNhat(bn), vien = 'margin-top:6px;border-top:1px solid #eee;';
          if (!tt) dong(vien + 'font-size:12px;font-weight:700;color:#c62828', '⚠ Chưa có lần XN Tổng thể nào trong dữ liệu');
          else {
            const st = thangLich(tt, homNay()), qua = st.thang >= THANG_XNTT, chu2 = st.thang + ' tháng' + (st.ngay ? ' ' + st.ngay + ' ngày' : '');
            if (qua) dong(vien + 'font-size:12px;font-weight:700;color:#c62828', '⚠ Đã quá ' + st.thang + ' tháng chưa làm XN Tổng thể');
            dong((qua ? '' : vien) + 'font-size:11px;color:' + (qua ? '#c62828' : '#6a1b9a'), 'XN Tổng thể gần nhất: ' + hienNgay(tt) + ' (' + (st.thang || st.ngay ? chu2 + ' trước' : 'hôm nay') + ')');
          }
        }
      }
      detail.append(h('div', { style: 'font-weight:700;margin-bottom:3px' }, bn.ten + (bn.ma ? ' · ' + bn.ma : '') + ' · ' + bn.ns + (bn.gt ? ' · ' + bn.gt : '') + (bn.cccd ? ' · ' + duoiCC(bn.cccd) : '') + ' · ngày ' + hienNgay(sel.ngay) + (d.icd ? ' · ICD ' + d.icd + (d.cdTen ? ' (' + d.cdTen + ')' : '') : '') + ' ', h('span', { style: 'font-weight:400;color:#2e7d32' }, 'lưu lúc ' + (d.quetLuc || '?') + (d.quetBoi ? ' bởi ' + d.quetBoi : '') + ((d.lanQuet || 1) > 1 ? ' · đã quét ' + d.lanQuet + ' lần' : ''))));
      if (d.rutGon) detail.append(h('div', { style: 'margin:2px 0 4px;color:#6d4c41;font-size:12px' }, '🗄 Đã rút gọn (cũ hơn ' + GIU_CHI_TIET + ' lần gần nhất) – chỉ còn tên thuốc' + (XN_RUT_GON[sel.nhom] ? ' và xét nghiệm chính kèm kết quả' : '') + '.'));
      const bang = (cols, rows, kieu) => h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, cols.map((c) => h('th', { style: 'border:1px solid #ccc;background:#eee;padding:2px 6px;text-align:left' }, c[0]))), rows.length ? rows.map((r) => h('tr', {}, cols.map((c) => h('td', { style: 'border:1px solid #ddd;padding:2px 6px;' + (kieu ? kieu(r) : '') }, r[c[1]] == null ? '' : r[c[1]])))) : h('tr', {}, h('td', { colspan: cols.length, style: 'padding:4px;color:#888' }, 'không có dữ liệu')));
      if (sel.loai !== 'xn') detail.append(h('div', { style: 'margin:4px 0 2px;font-weight:700' }, '💊 Thuốc'), bang([['Tên thuốc', 'ten'], ['Hàm lượng', 'ndhl'], ['Số lượng', 'sl'], ['Số ngày', 'songay'], ['Đường dùng', 'dd'], ['Hướng dẫn sử dụng', 'hdsd']], d.thuoc || []));
      if (sel.loai !== 'thuoc') detail.append(h('div', { style: 'margin:6px 0 2px;font-weight:700' }, '🧪 Xét nghiệm (tổng ' + soXNTong(d) + ' có kết quả)'), bang([['Tên xét nghiệm', 'ten'], ['Kết quả', 'kq']], xnHien.map((r) => { const id = khoaNguong(r.ten), c = id && coKQ(r) ? vuotNguong(id, r.kq) : ''; return c ? Object.assign({}, r, { kq: String(r.kq).trim() + ' ' + c, __ng: 1 }) : r; }), (r) => (r.__ng ? 'color:#c62828;font-weight:700;background:#ffebee' : idXN(r.ten, sel.nhom) === 'GLU' ? 'color:#c62828;font-weight:700' : '')));
    }

    if (xemKhac === 'qua3t') { detail.innerHTML = ''; detail.append(veQuaHan(idx)); }
    if (xemKhac === 'dsdd') { detail.innerHTML = ''; detail.append(veDSDayDu(idx)); }
    if (xemKhac === 'qua12') { detail.innerHTML = ''; detail.append(veQua12()); }
    if (xemKhac === 'daxoa') { detail.innerHTML = ''; detail.append(veDaXoa()); }
    if (xemKhac === 'ghichu') { detail.innerHTML = ''; detail.append(veGhiChu()); }
    // 2.9.0: nhắc XN, lỡ hẹn, xu hướng, thống kê, ký số – hiện ở bảng chi tiết (cao hơn)
    const XEM29 = { nhacxn: veNhacXN, lohen: veLoHen, xuhuong: veXuHuong, thongke: veThongKe, kyso: veKySo };
    detail.style.maxHeight = XEM29[xemKhac] ? '62vh' : '260px';
    if (XEM29[xemKhac]) { detail.innerHTML = ''; try { detail.append(XEM29[xemKhac]()); } catch (e) { detail.append(h('div', { style: 'color:#c62828' }, '✖ ' + (e && e.message || e))); log(e); } }
    // 2.8.10: 📊 Lịch hẹn phủ toàn bộ panel
    if (xemKhac === 'lichhen') {
      lhOverlay.innerHTML = '';
      lhOverlay.append(veLichHen());
      lhOverlay.style.display = 'block';
    }

    const dn = !!phien(), ban = running || dangTai;
    const tat = (b, v) => { b.disabled = v; b.style.opacity = v ? '.45' : '1'; };
    [bQuet, bThem, bGS].forEach((b) => tat(b, ban || !dn));
    tat(bXuat, running || !(dn || xem));
    tat(bNhap, ban || !(dn || xem));
    tat(bTai, ban);
    tat(bKhac, running);
    bTK.textContent = dn ? '👤 ' + nguoi() + ' · Đăng xuất' : (dsTK().users.length ? '🔑 Đăng nhập' : '🔑 Tạo tài khoản quản trị');
    bTK.disabled = running;
    const an = (b, v) => { b.style.display = v ? 'none' : ''; };
    an(bTK, xem); an(bQuet, xem); an(bThem, xem);
    if (!cgs.url) {
      bGSCfg.textContent = '⚙ Kết nối';
      bGSCfg.className = 'btn btn-sm btn-primary';
      bGSCfg.title = 'Kết nối Google Sheet: dán link Web App + mã ghi (máy quản trị) hoặc mã đọc (máy xem)';
    } else {
      bGSCfg.textContent = '⚙ Google';
      bGSCfg.className = 'btn btn-sm btn-default';
      bGSCfg.title = 'Quản trị: đổi link Google Sheet (Apps Script 3.3 Web App) / mã';
    }
    an(bGSCfg, cgs.url ? xem || !laQT() : false);
    an(bGS, xem || !dn || !cgs.url);
    an(bTai, !cgs.url);
    bDung.style.display = running && !xem ? '' : 'none';

    apCheDo();
    if (ui.m === 'tt') {
      // 2.8.10: ở chế độ Tóm tắt, tiêu đề chỉ còn QLBA + 📅 Ngày hẹn (bỏ Quản trị / Máy xem)
      tieuDe.textContent = '';
      tieuDe.append('⠿ QLBA');
      veTomTat();
      if (dangTai) tieuDe.append(' · ⟳');
    } else {
      tieuDe.textContent = '⠿ ' + PANEL_NAME + (xem ? ' · 👁 Máy xem' : cgs.url && cgs.quyen === 'ghi' ? ' · 🛡 Quản trị' : '') + (dangTai && ui.m !== 'du' ? ' · ⟳' : '');
    }
    if (ui.m !== 'tt') veTomTat();   // KHOA KHÁM BỆNH LẠNG GIANG: khung vàng luôn có tóm tắt

    const tong = NHOM.map((g) => g.label + ': ' + idx[g.id].length).join(' · ');
    const bk = readJSON(BK_KEY, null);
    const tre = bk ? Math.floor((Date.now() - bk) / 86400000) : null;
    const nhacBK = !xem && (tre == null || tre > NHAC_SAO_LUU_NGAY);
    const db = readJSON(DB_KEY, null), dung = readJSON(DUNG_KEY, {}) || {};
    const day = NHOM.filter((g) => dung[g.label] >= CANH_BAO_PT).map((g) => g.label + ' ' + dung[g.label] + '%');
    const luc = db && db.luc ? new Date(db.luc) : null;
    info.textContent = (xem ? '' : dn ? '' : '👁 CHỈ XEM · ') + (xem ? '' : (cachLay() === 'moi' ? '⚡ cách mới · ' : '')) + tong + (xem ? '' : ' · sao lưu: ' + (bk ? new Date(bk).toLocaleDateString('vi-VN') : 'chưa') + (nhacBK ? ' ⚠ nên 📤 Xuất Excel' : '')) + (cgs.url ? ' · ⟳ ' + (dangTai ? 'đang tải…' : luc ? 'cập nhật ' + luc.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + (isoCua(luc) !== homNay() ? ' ' + luc.toLocaleDateString('vi-VN') : '') : 'chưa tải') : '') + (day.length ? ' · ⚠ Google Sheet đã dùng ' + day.join(', ') + ' giới hạn' : '');
    info.style.color = day.length ? '#c62828' : nhacBK ? '#e65100' : '#455a64';
    info.style.fontWeight = day.length ? '700' : '400';
  }

  /* =====================================================================
   * 2.8.10: ≡ TÓM TẮT – tiêu đề QLBA · 📅 Ngày hẹn
   * ===================================================================== */
  let ttBN = null;
  const TT_THU_TU = ['DTD', 'TG', 'THA', 'TM', 'COPD', 'HPQ'];
  const TT_XN = { DTD: [['GLU', 'Glucose'], ['HBA1C', 'HbA1c']], TG: [['TSH', 'TSH'], ['FT3', 'FT3'], ['FT4', 'FT4']] };
  const TT_DO = ['GLU', 'TSH'];
  const conDG = (ten) => {
    const m = boDau(ten).match(/^(?:DINH LUONG\s+)?(NA|NATRI|K|KALI|CL|CLO|CLORUA)\b/);
    return !m ? null : /^NA/.test(m[1]) ? 'Na+' : /^K/.test(m[1]) ? 'K+' : 'Cl';
  };

  function veTomTat() {
    tomTat.innerHTML = '';
    ttHen.innerHTML = '';
    const dong = (st, ...k) => tomTat.append(h('div', { style: 'padding:1px 0;' + (st || '') }, ...k));
    const xam = 'color:#888';
    let t = ttBN;
    if (!t && sel.bn) t = { k: sel.bn };
    if (!t) { dong(xam, '🔎 Bấm chọn bệnh nhân trên HIS để xem tóm tắt.'); return; }
    if (t.canhBao) { dong('color:#c62828;font-weight:700', t.canhBao); return; }
    if (t.chuaCo) { dong(xam, t.chuaCo); return; }
    const bn = docBN(t.k);
    if (!bn) { dong(xam, '🔎 Bệnh nhân này không còn trong dữ liệu.'); return; }
    const idx = docIdx();
    const nhoms = TT_THU_TU.filter((n) => NHOM.some((g) => g.id === n) && (idx[n] || []).some((p) => p.k === t.k) && ngayCuaNhom(bn, n).length);
    const namSinh = (String(bn.ns || '').match(/(\d{4})/) || [])[1] || '';
    const dau = h('div', { style: 'padding:1px 0;font-weight:700;font-size:13px;color:#0d47a1' }, '👤 ' + bn.ten + (namSinh ? ' · ' + namSinh : ''));
    tomTat.append(dau);
    if (!nhoms.length) { dong(xam, 'chưa có lần lấy thuốc nào'); return; }

    // Ngày hẹn đưa lên thanh tiêu đề cạnh QLBA
    const hens = [];
    PHONG.forEach((ph) => {
      const ns2 = ph.nhom.filter((n) => nhoms.includes(n));
      if (!ns2.length) return;
      const lay = ns2.map((n) => ngayCuaNhom(bn, n).sort().slice(-1)[0] || '').sort().slice(-1)[0];
      if (lay) hens.push({ ph: ph.id, hn: ngayHen(lay, bn.ngay[lay]) });
    });
    const coHen = hens.filter((x) => x.hn), cungNgay = coHen.length > 1 && coHen.every((x) => x.hn.iso === coHen[0].hn.iso);
    const phongMay = laMayXem() ? 'P104' : 'P105';
    const hienHen = (x, ten) => {
      const hn = x.hn, dauChu = ten ? ten + ' ' : '';
      if (!hn) return h('span', { style: 'color:#888;font-weight:400' }, dauChu + 'chưa có ngày hẹn');
      const mau = hn.con > 0 ? '#c62828' : -hn.con <= 7 ? '#2e7d32' : '#e65100';
      return h('span', { style: 'color:' + mau }, dauChu + hienNgay(hn.iso) + ' (' + hn.thu + ')', h('span', { style: 'font-weight:400' }, ' · ' + (hn.con > 0 ? 'còn ' + hn.con + ' ngày' : hn.con === 0 ? 'HÔM NAY' : (-hn.con <= 7 ? 'đã qua ' : 'đã quá ') + -hn.con + ' ngày')));
    };
    if (hens.length) {
      ttHen.append(' · 📅 ');
      if (cungNgay) ttHen.append(hienHen(coHen[0], hens.map((x) => x.ph).join(' · ')));
      else if (hens.length === 1) ttHen.append(hienHen(hens[0], hens[0].ph !== phongMay ? hens[0].ph : ''));
      else hens.forEach((x, i) => { if (i) ttHen.append(h('span', { style: 'color:#888' }, ' · ')); ttHen.append(hienHen(x, x.ph)); });
    }

    const phMay = PHONG.find((p) => p.id === (laMayXem() ? 'P104' : 'P105'));
    const nhomsHien = nhoms.filter((n) => phMay.nhom.includes(n));
    if (!nhomsHien.length) { dong(xam, 'Không khám tại ' + phMay.id); return; }
    const tatNgay = Object.keys(bn.ngay || {}).filter((iso) => phMay.nhom.includes(nhomNgay(bn, bn.ngay[iso]))).sort().reverse();
    const ganNhat = (id) => {
      for (const iso of tatNgay) {
        const d = bn.ngay[iso], x = (d.xn || []).find((y) => coKQ(y) && idXN(y.ten, 'TG') === id);
        if (x) return { kq: String(x.kq).trim(), iso };
      }
      return null;
    };
    const nhanTT = (s) => h('span', { style: 'display:inline-block;min-width:118px;font-weight:700' }, s);
    const tenThuoc = (x) => {
      const t2 = String(x.ten || '').trim(), bt = boDau(t2).replace(/\s+/g, '');
      const phan = [...new Set(String(x.ndhl || '').split(/[\/;]/).map((s) => s.trim()).filter(Boolean))].filter((s) => !bt.includes(boDau(s).replace(/\s+/g, '')));
      return phan.length ? t2 + ' ' + phan.join('/') : t2;
    };
    // 2.8.13: mỗi thuốc 1 dòng – tên + hàm lượng · số ngày dùng · số viên (đường dùng khác "uống" → "SL n")
    const soTT = (v) => String(v == null ? '' : v).replace(/,/g, '.').trim();
    const dongThuoc = (x) => {
      const ten = tenThuoc(x); if (!ten) return null;
      const ngay = soTT(x.songay), sl = soTT(x.sl), dd = boDau(x.dd);
      const vien = !dd || /UONG|NGAM/.test(dd);
      const phu = [];
      if (ngay) phu.push(ngay + ' ngày');
      if (sl) phu.push(vien ? sl + ' viên' : 'SL ' + sl);
      return h('div', { style: 'padding:0 0 0 118px' }, '• ' + ten, phu.length ? h('span', { style: 'color:#1565c0;white-space:nowrap' }, ' — ', h('b', {}, phu.join(' · '))) : '');
    };

    nhomsHien.forEach((n) => {
      const lb = nhanNhom(n), moiNhat = ngayCuaNhom(bn, n).sort().slice(-1)[0];
      if (n === 'COPD' || n === 'HPQ') { dong('', nhanTT(lb), 'Ngày Lấy Thuốc Gần Nhất: ' + hienNgay(moiNhat)); return; }   // 2.8.14: 2 nhóm hô hấp giữ quy tắc cũ
      const cum = [], theoNgay = {};
      (TT_XN[n] || []).forEach(([id, ten]) => {
        const v = ganNhat(id), khoa = v ? v.iso : '';
        if (!(khoa in theoNgay)) { theoNgay[khoa] = { iso: khoa, ds: [] }; cum.push(theoNgay[khoa]); }
        theoNgay[khoa].ds.push({ id, ten, kq: v ? v.kq : '–' });
      });
      cum.sort((a, b) => (!a.iso) - (!b.iso));
      const xn = cum.map((c) => h('span', { style: 'margin-right:12px;white-space:nowrap' }, ...c.ds.map((x, i) => h('span', {}, (i ? ' · ' : '') + x.ten + ' ', h('b', { style: vuotNguong(x.id, x.kq) ? 'color:#c62828;background:#ffebee' : TT_DO.includes(x.id) ? 'color:#c62828' : '' }, x.kq + (vuotNguong(x.id, x.kq) ? ' ' + vuotNguong(x.id, x.kq) : '')))), c.iso ? h('span', { style: 'color:#888' }, ' (' + hienNgay(c.iso) + ')') : ''));
      if (xn.length) dong('', nhanTT(lb), ...xn);
      const d = bn.ngay[moiNhat], thuoc = (d.thuoc || []).map(dongThuoc).filter(Boolean);
      dong(xn.length ? 'padding-left:118px' : '', xn.length ? '' : nhanTT(lb), '💊 ' + hienNgay(moiNhat) + (thuoc.length ? ' (' + thuoc.length + ' thuốc):' : ': '), thuoc.length ? '' : h('span', { style: xam }, 'không có thuốc'));
      thuoc.forEach((e) => tomTat.append(e));
    });

    if (nhomsHien.some((n) => n !== 'COPD' && n !== 'HPQ')) {
      for (const iso of tatNgay) {
        const v = {};
        (bn.ngay[iso].xn || []).forEach((x) => { const c = conDG(x.ten); if (c && coKQ(x) && !v[c]) v[c] = String(x.kq).trim(); });
        if (!Object.keys(v).length) continue;
        dong('', nhanTT('⚡ Điện giải'), ['Na+', 'K+', 'Cl'].map((c) => h('span', { style: 'margin-right:10px;white-space:nowrap' }, c + ' ', h('b', { style: v[c] && vuotNguong({ 'Na+': 'NA', 'K+': 'K', Cl: 'CL' }[c], v[c]) ? 'color:#c62828;background:#ffebee' : '' }, (v[c] || '–') + (v[c] ? ' ' + vuotNguong({ 'Na+': 'NA', 'K+': 'K', Cl: 'CL' }[c], v[c]) : '').replace(/ $/, '')))), h('span', { style: 'color:#888' }, '(' + hienNgay(iso) + ')'));
        break;
      }
    }
  }

  function moKhac() {
    if (running) return;
    const r = bKhac.getBoundingClientRect();
    const n12 = dsQua12().tong, dx = docDX(), ndx = NHOM.reduce((s, g) => s + (dx[g.id] || []).length, 0);
    const coXoaHet = laMayXem() || laQT();
    moMenu(r.left, r.bottom + 2, [
      ['📋 Danh sách đầy đủ (' + demDSDayDu() + ' người)', () => { xemKhac = 'dsdd'; render(); }, false, '#1565c0'],
      ['📋 Bệnh nhân quá ' + QUA_THANG + ' tháng chưa có lần lấy thuốc', () => { xemKhac = 'qua3t'; render(); }, false, '#1565c0'],
      ['🗑 Bệnh nhân quá ' + XOA_THANG + ' tháng không khám (' + n12 + ')', () => { xemKhac = 'qua12'; boChon12 = new Set(); render(); }, false, '#1565c0'],
      ['🗂 Danh sách đã xoá (' + ndx + ')', () => { xemKhac = 'daxoa'; render(); }, false, '#1565c0'],
      ['📝 Ghi chú' + ((readJSON(GHICHU_KEY, {}) || {}).text ? ' ●' : ''), () => { xemKhac = 'ghichu'; gcSua = false; render(); }, false, '#6a1b9a'],
      ['📊 Lịch hẹn – số bệnh nhân dự kiến đến lấy thuốc', () => { xemKhac = 'lichhen'; render(); }, false, '#1565c0'],
      ['📄 Xuất danh sách bệnh nhân (Excel)', () => xuatDanhSach(), false, '#2e7d32'],
      ['⏰ Nhắc xét nghiệm đến hạn', () => moXem('nhacxn'), false, '#c62828'],
      ['📅 Lỡ hẹn tái khám (' + dsLoHen().length + ')', () => moXem('lohen'), false, '#c62828'],
      ['📈 Xu hướng xét nghiệm' + (sel.bn ? '' : ' (chọn bệnh nhân trước)'), () => moXem('xuhuong'), !sel.bn, '#1565c0'],
      ['📊 Thống kê theo tháng', () => moXem('thongke'), false, '#1565c0'],
      ['⚙ Cài đặt nhắc xét nghiệm, ngưỡng kết quả, ký số', () => caiDatXN(), false, '#455a64'],
      ['✍ Ký số hàng loạt tờ điều trị' + (laMayXem() ? ' (máy xem không dùng)' : ''), () => { datCheDo('du'); moKySo(); }, laMayXem(), '#6a1b9a'],
      ['☁ Gửi lại tệp đã ký chờ lên Google Drive (' + docHangDoi().length + ')', () => xuLyHangDoi(false), !docHangDoi().length, '#455a64'],
      [(cachLay() === 'cu' ? '◉' : '○') + ' Cách lấy dữ liệu: CŨ – bấm từng tab trên HIS', () => doiCach('cu'), laMayXem(), '#455a64'],
      [(cachLay() === 'moi' ? '◉' : '○') + ' Cách lấy dữ liệu: MỚI – API nội bộ HIS' + (API_SAN_SANG ? ' (nhanh hơn – thử nghiệm)' : ' (chưa sẵn sàng)'), () => doiCach('moi'), laMayXem(), '#455a64'],
    ].concat(!laMayXem() && phien() ? [['🔁 Đổi mật khẩu (' + nguoi() + ')', () => doiMatKhau(), false, '#455a64']] : [])
      .concat(coXoaHet ? [['🧹 Xoá toàn bộ dữ liệu trên máy này' + (dangTai || dangGui ? ' (đang tải / gửi Sheet…)' : ''), () => xoaToanBo(), dangTai || dangGui, '#c62828']] : []));
  }

  async function xoaToanBo() {
    if (running || dangTai || dangGui) { say('⏳ Đang xuất dữ liệu / tải / gửi Sheet – chờ xong rồi xoá.', '#e65100'); return; }
    const xem = laMayXem();
    if (!xem && !laQT()) { say('🔒 Chỉ tài khoản QUẢN TRỊ (🔑 đăng nhập) mới xoá toàn bộ dữ liệu.', '#c62828'); return; }
    const tatCa = GM_listValues(), bnKeys = tatCa.filter((k) => k.startsWith(BN_PRE));
    const demNhom = {}; let soBN = 0, soLuot = 0;
    bnKeys.forEach((k) => {
      const bn = readJSON(k, null); if (!bn) return;
      soBN++;
      Object.values(bn.ngay || {}).forEach((d) => { const n = nhomNgay(bn, d); demNhom[n] = (demNhom[n] || 0) + 1; soLuot++; });
    });
    const ok1 = await new Promise((res) => {
      const ov = h('div', { 'data-hisad-qlba-modal': '1', style: 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.45);z-index:2147483000;display:flex;align-items:center;justify-content:center' });
      const box = h('div', { style: 'background:#fff;border-radius:6px;padding:14px 16px;width:min(440px,92vw);font-size:13px;color:#222;max-height:90vh;overflow:auto' });
      const bkTxt = h('div', { style: 'margin:6px 0' });
      const nutTiep = btn('Tiếp tục', () => done(true), '', 'btn-danger');
      const kiemBK = () => {
        const bk = readJSON(BK_KEY, null), moi = !!bk && Date.now() - bk < 86400000, can = !xem && !moi;
        bkTxt.textContent = 'Sao lưu gần nhất: ' + (bk ? new Date(bk).toLocaleString('vi-VN') : 'chưa có') + (can ? ' – ⚠ cần 📤 Xuất Excel trước khi xoá' : moi ? ' ✔' : '');
        bkTxt.style.color = can ? '#c62828' : '#2e7d32';
        nutTiep.disabled = can;
        nutTiep.style.opacity = can ? '.45' : '1';
      };
      const done = (v) => { ov.remove(); res(v); };
      box.append(
        h('div', { style: 'font-weight:700;font-size:14px;margin-bottom:8px;color:#c62828' }, '🧹 Xoá toàn bộ dữ liệu trên máy này'),
        h('div', { style: 'white-space:pre-wrap' }, 'Sẽ xoá: ' + soBN + ' bệnh nhân · ' + soLuot + ' lượt khám\n  (' + NHOM_TAT.map((g) => g.label + ' ' + (demNhom[g.id] || 0)).join(' · ') + ')\n  + Danh sách đã xoá, bảng gộp, trạng thái tải / gửi Sheet\nGiữ lại: tài khoản, đăng nhập, kết nối Google Sheet, ghi chú, cài đặt panel\n\nKHÔNG xoá trên Google Sheet – Sheet phải làm mới riêng (5 file mới trong Apps Script).\nCần bấm nút này trên TỪNG máy (máy quản trị và các máy xem).'),
        bkTxt,
        h('div', { style: 'text-align:right;margin-top:10px' }, xem ? '' : btn('📤 Xuất Excel ngay', () => { xuatExcel(); kiemBK(); }, 'Sao lưu toàn bộ dữ liệu ra file .xlsx', 'btn-info'), btn('Huỷ', () => done(false), '', 'btn-default'), nutTiep));
      box.addEventListener('keydown', (e) => { if (e.key === 'Escape') done(false); });
      ov.append(box);
      document.body.append(ov);
      kiemBK();
    });
    if (!ok1) return;
    const v = await hopThoai('🧹 Xác nhận lần cuối', [
      { type: 'note', label: 'Xoá ' + soBN + ' bệnh nhân · ' + soLuot + ' lượt khám trên máy này. Không khôi phục được (trừ khi 📥 Nhập lại file Excel đã sao lưu).' },
      { name: 'xn', label: 'Gõ chữ XOA để xác nhận' }], 'Xoá');
    if (!v || boDau(v.xn) !== 'XOA') { if (v) say('🧹 Chưa xoá – phải gõ đúng chữ XOA.', '#e65100'); return; }
    if (running || dangTai || dangGui) { say('⏳ Đang xuất dữ liệu / tải / gửi Sheet – chưa xoá.', '#e65100'); return; }
    const del = (k) => { try { GM_deleteValue(k); } catch (_) { GM_setValue(k, ''); } };
    GM_listValues().filter((k) => k.startsWith(BN_PRE)).forEach(del);
    [IDX_KEY, DX_KEY, CHO_KEY, GOP_KEY, DB_KEY, DUNG_KEY, TAI_NGAY_KEY, BK_KEY].forEach(del);
    GM_setValue(CHO_SHEET_MOI_KEY, '1');
    sel = { nhom: null, bn: null, ngay: null, loai: null }; tim = ''; ttBN = null; xemKhac = null; moRong = false; hetCap2 = false; boChon12 = new Set();
    log('🧹 xoá toàn bộ dữ liệu: ' + soBN + ' bệnh nhân, ' + soLuot + ' lượt khám' + (xem ? ' (máy xem)' : ' bởi ' + nguoi()));
    render();
    say('🧹 Đã xoá ' + soBN + ' bệnh nhân · ' + soLuot + ' lượt khám trên máy này. Đã tắt tự tải từ Google Sheet – khi Sheet đã làm mới, bấm ⟳ (sẽ hỏi xác nhận 1 lần).', '#c62828');
  }

  function veGhiChu() {
    const gc = readJSON(GHICHU_KEY, {}) || {}, qt = laQT() && !laMayXem(), wrap = h('div', {});
    if (gcSua && !qt) gcSua = false;
    const dong = () => { xemKhac = null; gcSua = false; gcTA = null; render(); };
    const nut = [];
    if (gcSua) {
      nut.push(btn('💾 Lưu', () => {
        if (!laQT()) { say('🔒 Chỉ tài khoản quản trị được sửa ghi chú.', '#c62828'); return; }
        const t = gcTA ? gcTA.value.replace(/\s+$/, '') : '';
        writeJSON(GHICHU_KEY, { text: t, luc: Date.now(), boi: nguoi() });
        gcSua = false; gcTA = null;
        say('📝 Đã lưu ghi chú.', '#2e7d32');
        render();
      }, '', 'btn-success'));
      nut.push(btn('Huỷ', () => { gcSua = false; gcTA = null; render(); }, '', 'btn-default'));
    } else if (qt) nut.push(btn('✏ Sửa', () => { gcSua = true; gcTA = null; gcFocus = { a: (gc.text || '').length, b: (gc.text || '').length, moi: true }; render(); }, '', 'btn-info'));
    nut.push(btn('✖ Đóng', dong, '', 'btn-default'));
    wrap.append(h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:700;margin-bottom:3px' }, h('span', {}, '📝 Ghi chú'), h('span', { style: 'white-space:nowrap' }, ...nut)));
    if (gc.luc) wrap.append(h('div', { style: 'font-size:11px;color:#888;margin-bottom:3px' }, 'Sửa lần cuối: ' + new Date(gc.luc).toLocaleString('vi-VN') + (gc.boi ? ' · ' + gc.boi : '')));
    if (gcSua) {
      if (!gcTA) {
        gcTA = h('textarea', { rows: '10', style: 'width:100%;box-sizing:border-box;font-size:13px;padding:4px 6px;resize:vertical;font-weight:400' });
        gcTA.value = gc.text || '';
        const nho = () => { gcFocus = { a: gcTA.selectionStart, b: gcTA.selectionEnd }; };
        gcTA.addEventListener('input', nho); gcTA.addEventListener('keyup', nho); gcTA.addEventListener('click', nho);
      }
      wrap.append(gcTA);
      if (gcFocus && gcCo) setTimeout(() => { try { if (gcTA && gcTA.isConnected) { gcTA.focus(); gcTA.setSelectionRange(gcFocus.a, gcFocus.b); } } catch (e) {} }, 0);
    } else {
      wrap.append(h('div', { style: 'white-space:pre-wrap;font-size:13px;border:1px solid #ddd;border-radius:3px;padding:6px 8px;background:#fffde7;min-height:40px;font-weight:400' }, gc.text || 'Chưa có ghi chú.'));
      if (!qt) wrap.append(h('div', { style: 'font-size:11px;color:#888;margin-top:3px' }, laMayXem() ? '👁 Máy xem – chỉ xem ghi chú.' : '🔒 Chỉ tài khoản quản trị (🔑 đăng nhập) mới sửa được ghi chú.'));
    }
    return wrap;
  }

  function doiCach(c) {
    if (running) return;
    GM_setValue(CACH_KEY, c);
    if (c === 'moi') GM_setValue(MAAPI_KEY, '');
    say(c === 'moi' ? '⚙ Đã chọn CÁCH MỚI (API nội bộ HIS)' + (API_SAN_SANG ? ' – lỗi ở người nào thì tự chạy cách cũ cho người đó.' : ' – chưa sẵn sàng, tạm thời vẫn chạy cách cũ.') : '⚙ Đã chọn CÁCH CŨ (bấm từng tab trên HIS).', '#2e7d32');
    render();
  }
  function mocTu(iso, n) {
    const [y, m, d] = iso.split('-').map(Number), mm = m - 1 - n;
    const cuoiThang = new Date(y, mm + 1, 0).getDate();
    return isoCua(new Date(y, mm, Math.min(d, cuoiThang)));
  }
  const mocQuaThang = (n) => mocTu(homNay(), n);
  const soNgayTu = (iso) => { const [y, m, d] = iso.split('-').map(Number), t = new Date(); return Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - new Date(y, m - 1, d)) / 86400000); };

  function veQuaHan(idx) {
    const moc = mocQuaThang(QUA_THANG);
    const wrap = h('div', {});
    const tieuDeQ = h('span', {});
    wrap.append(h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:700;margin-bottom:3px' }, tieuDeQ, btn('✖ Đóng', () => { xemKhac = null; render(); }, '', 'btn-default')));
    let tong = 0;
    const th = (t) => h('th', { style: thStyle }, t), td = (t) => h('td', { style: tdStyle }, t);
    NHOM.forEach((g) => {
      const ds = [];
      idx[g.id].forEach((p) => {
        const bn = docBN(p.k); if (!bn) return;
        const cuoi = ngayCuaNhom(bn, g.id).sort().slice(-1)[0] || '';
        if (cuoi && cuoi >= moc) return;
        ds.push({ p, bn, cuoi });
      });
      ds.sort((a, b) => (a.cuoi !== b.cuoi ? (a.cuoi < b.cuoi ? -1 : 1) : boDau(a.bn.ten).localeCompare(boDau(b.bn.ten))));
      tong += ds.length;
      wrap.append(h('div', { style: 'margin:6px 0 2px;font-weight:700' }, g.label + ' (' + ds.length + ')'));
      if (!ds.length) { wrap.append(h('div', { style: 'color:#888;font-size:12px;padding:2px 6px' }, 'không có')); return; }
      const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, th('Họ tên'), th('Ngày sinh'), th('Mã BN'), th('Ngày Lấy Thuốc Gần Nhất'), th('Đã quá')));
      ds.forEach(({ p, bn, cuoi }) => {
        const tr = h('tr', { style: 'cursor:pointer', title: 'Bấm để mở bệnh nhân này trên cây' }, td(bn.ten), td(bn.ns || ''), td(bn.ma || ''), td(cuoi ? hienNgay(cuoi) : 'chưa có ngày nào'), td(cuoi ? soNgayTu(cuoi) + ' ngày' : ''));
        tr.addEventListener('mouseenter', () => { tr.style.background = '#e3f2fd'; });
        tr.addEventListener('mouseleave', () => { tr.style.background = ''; });
        tr.addEventListener('click', () => { if (running) return; sel = { nhom: g.id, bn: p.k, ngay: cuoi || null, loai: null }; tim = ''; moRong = false; xemKhac = null; render(); });
        tb.append(tr);
      });
      wrap.append(tb);
    });
    tieuDeQ.textContent = '📋 ' + tong + ' bệnh nhân quá ' + QUA_THANG + ' tháng chưa có lần lấy thuốc (Ngày Lấy Thuốc Gần Nhất trước ' + hienNgay(moc) + ')';
    return wrap;
  }

  /* =====================================================================
   * ☰ KHÁC → 📋 DANH SÁCH ĐẦY ĐỦ (2.8.11)
   * ===================================================================== */
  let dsddTim = '';
  function demDSDayDu() {
    const idx = docIdx(); let n = 0;
    NHOM.forEach((g) => idx[g.id].forEach((p) => { const bn = docBN(p.k); if (bn && ngayCuaNhom(bn, g.id).length) n++; }));
    return n;
  }
  function veDSDayDu(idx) {
    const wrap = h('div', {}), tieuDe = h('span', {});
    const o = h('input', { type: 'text', placeholder: '🔎 Lọc theo họ tên / mã BN / ngày sinh…', style: 'width:100%;box-sizing:border-box;margin:4px 0;padding:3px 6px;font-size:12px;border:1px solid #bbb;border-radius:3px' });
    o.value = dsddTim;
    wrap.append(h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:700;margin-bottom:3px' }, tieuDe,
      h('span', { style: 'white-space:nowrap' }, btn('📄 Xuất Excel', () => xuatDanhSach(), 'Xuất danh sách này ra file Excel', 'btn-success'), btn('✖ Đóng', () => { xemKhac = null; render(); }, '', 'btn-default'))), o);
    const th = (t) => h('th', { style: thStyle }, t), td = (t) => h('td', { style: tdStyle }, t);
    const nhoms = [];
    let tong = 0;
    NHOM.forEach((g) => {
      const ds = [];
      idx[g.id].forEach((p) => {
        const bn = docBN(p.k); if (!bn) return;
        const ngays = ngayCuaNhom(bn, g.id).sort(); if (!ngays.length) return;
        const cuoi = ngays[ngays.length - 1], d = bn.ngay[cuoi];
        ds.push({ p, bn, ngays, cuoi, d });
      });
      ds.sort((a, b) => boDau(a.bn.ten).localeCompare(boDau(b.bn.ten)) || String(a.bn.ns).localeCompare(String(b.bn.ns)));
      tong += ds.length;
      const nhan = h('div', { style: 'margin:6px 0 2px;font-weight:700' });
      wrap.append(nhan);
      if (!ds.length) { nhan.textContent = g.label + ' (0)'; wrap.append(h('div', { style: 'color:#888;font-size:12px;padding:2px 6px' }, 'không có')); return; }
      const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, ['STT', 'Họ tên', 'Ngày sinh', 'Mã BN', 'Giới tính', 'Số lần', 'Lần đầu', 'Lần gần nhất', 'ICD gần nhất', 'Đánh dấu', 'Ngoài ngưỡng'].map(th)));
      const dong = ds.map((x, i) => {
        const stt = td(String(i + 1));
        const tr = h('tr', { style: 'cursor:pointer', title: 'Bấm để mở bệnh nhân này trên cây' }, stt, td(x.bn.ten), td(x.bn.ns || ''), td(x.bn.ma || ''), td(x.bn.gt || ''), td(String(x.ngays.length)), td(hienNgay(x.ngays[0])), td(hienNgay(x.cuoi)), td(x.d.icd || ''), td(dauXN(x.d, g.id).map((m) => m.chu).join(', ')), h('td', { style: tdStyle + ';color:#c62828;font-weight:700' }, chuNgoaiNguong(ngoaiNguongNgay(x.d))));
        tr.addEventListener('mouseenter', () => { tr.style.background = '#e3f2fd'; });
        tr.addEventListener('mouseleave', () => { tr.style.background = ''; });
        tr.addEventListener('click', () => { if (running) return; sel = { nhom: g.id, bn: x.p.k, ngay: x.cuoi, loai: null }; tim = ''; moRong = false; xemKhac = null; render(); });
        tb.append(tr);
        return { tr, stt, khoa: boDau([x.bn.ten, x.bn.ns, x.bn.ma].join(' ')) };
      });
      wrap.append(tb);
      nhoms.push({ g, nhan, dong });
    });
    const loc = () => {
      dsddTim = o.value; const q = boDau(o.value); let hien = 0;
      nhoms.forEach(({ g, nhan, dong }) => {
        let n = 0;
        dong.forEach((r) => { const ok = !q || r.khoa.includes(q); r.tr.style.display = ok ? '' : 'none'; if (ok) r.stt.textContent = String(++n); });
        nhan.textContent = g.label + ' (' + (q ? n + '/' : '') + dong.length + ')'; hien += n;
      });
      tieuDe.textContent = '📋 Danh sách đầy đủ: ' + (q ? hien + '/' : '') + tong + ' bệnh nhân';
    };
    o.addEventListener('input', loc);
    loc();
    return wrap;
  }

  /* =====================================================================
   * ☰ KHÁC → 📊 LỊCH HẸN
   * ===================================================================== */
  const LICH_HEN_KEY = 'qlba.lichHen.v1';
  const PHONG = [
    { id: 'P105', label: 'P105 (COPD + Hen Phế Quản + Tuyến Giáp)', nhom: ['COPD', 'HPQ', 'TG'] },
    { id: 'P104', label: 'P104 (Đái Tháo Đường + Tăng Huyết Áp + Tim Mạch)', nhom: ['DTD', 'THA', 'TM'] },
  ];
  const LH_THU = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  const LH_THU_NGAN = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const isoDate = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  const congNgay = (iso, n) => { const d = isoDate(iso); d.setDate(d.getDate() + n); return isoCua(d); };
  const soNgayThuoc = (d) => Math.max(0, ...((d && d.thuoc) || []).map((t) => parseInt(String(t.songay || '').replace(/[^\d]/g, ''), 10)).filter((n) => n > 0 && n < 400));

  function dsLichHen() {
    const idx = docIdx(), cache = {}, ra = [], thieu = new Set();
    const xem = new Set(NHOM.map((g) => g.id));
    PHONG.forEach((ph) => {
      const nguoiSet = new Set();
      ph.nhom.filter((n) => xem.has(n)).forEach((n) => (idx[n] || []).forEach((p) => nguoiSet.add(p.k)));
      nguoiSet.forEach((k) => {
        const bn = k in cache ? cache[k] : (cache[k] = docBN(k));
        if (!bn) return;
        let lay = '', nhom = '';
        ph.nhom.filter((n) => xem.has(n)).forEach((n) => {
          const c = ngayCuaNhom(bn, n).sort().slice(-1)[0] || '';
          if (c > lay) { lay = c; nhom = n; }
        });
        if (!lay) return;
        const sn = soNgayThuoc(bn.ngay[lay]);
        if (!sn) { thieu.add(ph.id + '|' + k); return; }
        ra.push({ phong: ph.id, hen: congNgay(lay, sn), lay, sn, bn, k, nhom });
      });
    });
    return { ds: ra, thieu };
  }

  let lhChon = null;
  const daGanNgoai = new WeakSet();
  const dongLichNgoai = (e) => {
    if (xemKhac !== 'lichhen') return;
    if (e && e.target && e.target.nodeType && bar.contains(e.target)) return;
    xemKhac = null; lhChon = null; render();
  };
  const ganDongNgoai = () => allDocs().forEach((d) => {
    if (daGanNgoai.has(d)) return;
    daGanNgoai.add(d);
    try { d.addEventListener('mousedown', dongLichNgoai, true); } catch (_) {}
  });
  window.addEventListener('blur', () => setTimeout(() => { const a = document.activeElement; if (a && /^I?FRAME$/.test(a.tagName)) dongLichNgoai(null); }, 0));

  function veLichHen() {
    ganDongNgoai();
    const cfg = Object.assign({ n: 42, phong: 'all' }, readJSON(LICH_HEN_KEY, {}) || {});
    const wrap = h('div', { style: 'height:100%;display:flex;flex-direction:column' });
    const oSo = h('input', { type: 'number', min: '1', max: '180', value: String(cfg.n), style: 'width:60px;padding:1px 4px;font-weight:700;text-align:center' });
    const oPh = h('select', { style: 'padding:1px 4px' }, h('option', { value: 'all' }, 'Tất cả'), ...PHONG.map((p) => h('option', { value: p.id }, p.label)));
    oPh.value = cfg.phong;
    const chuHen = h('span', { style: 'font-weight:700' });
    const vung = h('div', { style: 'flex:1;overflow:auto' });
    wrap.append(h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-weight:700;margin-bottom:6px;padding-bottom:6px;border-bottom:1px solid #90caf9' }, h('span', {}, '📊 Hẹn ', oSo, ' ngày → ', chuHen), h('span', { style: 'white-space:nowrap' }, 'Nhóm: ', oPh, ' ', btn('✖ Đóng', () => { xemKhac = null; lhChon = null; render(); }, '', 'btn-default'))), vung);
    const ve = () => {
      let n = parseInt(oSo.value, 10);
      if (!(n >= 1 && n <= 180)) n = cfg.n;
      cfg.n = n; cfg.phong = oPh.value;
      GM_setValue(LICH_HEN_KEY, JSON.stringify(cfg));
      const hn = homNay(), hen = congNgay(hn, n);
      chuHen.textContent = hienNgay(hen) + ' (' + LH_THU[isoDate(hen).getDay()] + ')';
      const { ds, thieu } = dsLichHen();
      const loc = ds.filter((x) => cfg.phong === 'all' || x.phong === cfg.phong);
      const nThieu = [...thieu].filter((s) => cfg.phong === 'all' || s.startsWith(cfg.phong + '|')).length;
      const ngays = [];
      for (let i = -7; i <= 7; i++) ngays.push(congNgay(hen, i));
      const dem = {};
      ngays.forEach((d) => { dem[d] = []; });
      loc.forEach((x) => { if (dem[x.hen]) dem[x.hen].push(x); });
      const max = Math.max(1, ...ngays.map((d) => dem[d].length));
      if (lhChon && !dem[lhChon]) lhChon = null;
      vung.innerHTML = '';
      const COT_H = 140;
      const bd = h('div', { style: 'display:flex;align-items:flex-end;gap:3px;height:' + (COT_H + 22) + 'px;border-bottom:1px solid #999;padding:0 2px' });
      const nhanLH = h('div', { style: 'display:flex;gap:3px;padding:2px 2px 0;font-size:11px;text-align:center' });
      ngays.forEach((d) => {
        const sl = dem[d].length, laHen = d === hen, cn = isoDate(d).getDay() === 0;
        const mau = laHen ? '#c62828' : cn ? '#b0bec5' : '#42a5f5';
        const cot = h('div', { style: 'flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;cursor:pointer', title: hienNgay(d) + ' (' + LH_THU[isoDate(d).getDay()] + '): ' + sl + ' bệnh nhân – bấm để xem danh sách' }, h('div', { style: 'font-size:11px;font-weight:700;color:' + (laHen ? '#c62828' : '#333') }, String(sl)), h('div', { style: 'width:100%;border-radius:2px 2px 0 0;background:' + mau + ';height:' + (sl ? Math.max(3, Math.round((sl / max) * COT_H)) : 0) + 'px;' + (d === lhChon ? 'outline:2px solid #0d47a1;' : '') }));
        cot.addEventListener('click', () => { lhChon = lhChon === d ? null : d; ve(); });
        bd.append(cot);
        nhanLH.append(h('div', { style: 'flex:1;line-height:1.25;' + (laHen ? 'color:#c62828;font-weight:700' : cn ? 'color:#888' : '') }, d.slice(8, 10), h('br'), LH_THU_NGAN[isoDate(d).getDay()]));
      });
      vung.append(bd, nhanLH);
      vung.append(h('div', { style: 'margin-top:6px;font-weight:700;font-size:13px;color:#c62828' }, 'Ngày ' + hienNgay(hen) + ' (' + LH_THU[isoDate(hen).getDay()] + '): dự kiến ' + dem[hen].length + ' bệnh nhân đến lấy thuốc'));
      vung.append(h('div', { style: 'font-size:11px;color:#888;margin-top:2px' }, 'Tổng 15 ngày (' + hienNgay(ngays[0]) + ' → ' + hienNgay(ngays[14]) + '): ' + ngays.reduce((s, d) => s + dem[d].length, 0) + ' bệnh nhân · chỉ tính người đã có trong dữ liệu, theo Ngày Lấy Thuốc Gần Nhất + số ngày thuốc' + (nThieu ? ' · ' + nThieu + ' người thiếu số ngày thuốc – không tính' : '') + (laMayXem() && cfg.phong !== 'P104' ? ' · máy xem không có COPD, Tuyến Giáp' : '')));
      if (lhChon) {
        const th = (t) => h('th', { style: thStyle }, t), td = (t) => h('td', { style: tdStyle }, t);
        const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%;margin-top:4px' }, h('tr', {}, th('Họ tên'), th('Ngày sinh'), th('Mã BN'), th('Phòng'), th('Ngày Lấy Thuốc Gần Nhất'), th('Số ngày')));
        dem[lhChon].slice().sort((a, b) => boDau(a.bn.ten).localeCompare(boDau(b.bn.ten))).forEach((x) => {
          const ten = h('td', { style: tdStyle + ';cursor:pointer;color:#1565c0', title: 'Bấm để mở bệnh nhân này trên cây' }, x.bn.ten);
          ten.addEventListener('click', () => { if (running) return; sel = { nhom: x.nhom, bn: x.k, ngay: x.lay, loai: null }; tim = ''; moRong = false; xemKhac = null; lhChon = null; render(); });
          tb.append(h('tr', {}, ten, td(x.bn.ns || ''), td(x.bn.ma || ''), td(x.phong), td(hienNgay(x.lay)), td(x.sn + ' ngày')));
        });
        vung.append(h('div', { style: 'margin-top:8px;font-weight:700' }, '📅 ' + hienNgay(lhChon) + ' (' + LH_THU[isoDate(lhChon).getDay()] + '): ' + dem[lhChon].length + ' bệnh nhân'), dem[lhChon].length ? tb : h('div', { style: 'color:#888;font-size:12px' }, 'không có'));
      }
    };
    oSo.addEventListener('input', () => { if (parseInt(oSo.value, 10) >= 1) ve(); });
    oPh.addEventListener('change', ve);
    ve();
    return wrap;
  }

  /* =====================================================================
   * ☰ KHÁC → QUÁ 12 THÁNG / ĐÃ XOÁ
   * ===================================================================== */
  const thStyle = 'border:1px solid #ccc;background:#eee;padding:2px 6px;text-align:left';
  const tdStyle = 'border:1px solid #ddd;padding:2px 6px';
  function dsQua12() {
    const idx = docIdx(), cache = {}, tat = []; let moiNhat = '';
    NHOM.forEach((g) => idx[g.id].forEach((p) => {
      const bn = p.k in cache ? cache[p.k] : (cache[p.k] = docBN(p.k));
      if (!bn) return;
      const cuoi = ngayCuaNhom(bn, g.id).sort().slice(-1)[0] || '';
      if (cuoi > moiNhat) moiNhat = cuoi;
      tat.push({ g: g.id, p, bn, cuoi });
    }));
    if (!moiNhat) return { moc: '', moiNhat: '', ds: [], tong: 0 };
    const moc = mocTu(moiNhat, XOA_THANG);
    const ds = tat.filter((x) => x.cuoi < moc).sort((a, b) => (a.cuoi !== b.cuoi ? (a.cuoi < b.cuoi ? -1 : 1) : boDau(a.bn.ten).localeCompare(boDau(b.bn.ten))));
    return { moc, moiNhat, ds, tong: ds.length };
  }
  const soThang = (iso) => Math.floor(soNgayTu(iso) / 30.44);

  function veQua12() {
    const r = dsQua12(), wrap = h('div', {}), quanTri = !laMayXem() && !!phien();
    const khoa = (x) => x.g + '|' + x.p.k;
    const daChon = () => r.ds.filter((x) => !boChon12.has(khoa(x)));
    const nut = btn('🗑 Xoá', () => xoaQua12(daChon()), 'Xoá các ngày lấy thuốc + thuốc / xét nghiệm của những người đã tick – mỗi người còn 1 dòng trong 🗂 Danh sách đã xoá', 'btn-danger');
    const demNut = () => { const n = daChon().length; nut.textContent = '🗑 Xoá ' + n + ' người đã chọn'; nut.disabled = !n; nut.style.opacity = n ? '1' : '.45'; };
    wrap.append(h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:700;margin-bottom:3px' }, h('span', {}, '🗑 ' + r.tong + ' bệnh nhân quá ' + XOA_THANG + ' tháng không khám' + (r.moc ? ' (Ngày Lấy Thuốc Gần Nhất trước ' + hienNgay(r.moc) + ' · mốc tính từ ngày dữ liệu mới nhất ' + hienNgay(r.moiNhat) + ')' : '')), h('span', { style: 'white-space:nowrap' }, quanTri && r.tong ? nut : '', btn('✖ Đóng', () => { xemKhac = null; render(); }, '', 'btn-default'))));
    if (!quanTri && r.tong) wrap.append(h('div', { style: 'font-size:12px;color:#888;margin-bottom:3px' }, laMayXem() ? '👁 Máy xem – chỉ xem, không xoá được.' : '🔒 Cần 🔑 đăng nhập để xoá.'));
    NHOM.forEach((g) => {
      const ds = r.ds.filter((x) => x.g === g.id);
      const dau = h('div', { style: 'margin:6px 0 2px;font-weight:700' }, g.label + ' (' + ds.length + ')');
      if (quanTri && ds.length) {
        const lk = (t, fn) => h('a', { href: 'javascript:void(0)', style: 'font-weight:400;font-size:12px;margin-left:8px', onclick: fn }, t);
        dau.append(lk('chọn hết', () => { ds.forEach((x) => boChon12.delete(khoa(x))); render(); }), lk('bỏ hết', () => { ds.forEach((x) => boChon12.add(khoa(x))); render(); }));
      }
      wrap.append(dau);
      if (!ds.length) { wrap.append(h('div', { style: 'color:#888;font-size:12px;padding:2px 6px' }, 'không có')); return; }
      const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, quanTri ? h('th', { style: thStyle }, '') : '', ['Họ tên', 'Ngày sinh', 'Mã BN', 'Ngày Lấy Thuốc Gần Nhất', 'Đã quá'].map((t) => h('th', { style: thStyle }, t))));
      ds.forEach((x) => {
        const ten = h('td', { style: tdStyle + ';cursor:pointer;color:#1565c0', title: 'Bấm để mở bệnh nhân này trên cây' }, x.bn.ten);
        ten.addEventListener('click', () => { if (running) return; sel = { nhom: g.id, bn: x.p.k, ngay: x.cuoi || null, loai: null }; tim = ''; moRong = false; xemKhac = null; render(); });
        let o = '';
        if (quanTri) {
          const cb = h('input', { type: 'checkbox' });
          cb.checked = !boChon12.has(khoa(x));
          cb.addEventListener('change', () => { if (cb.checked) boChon12.delete(khoa(x)); else boChon12.add(khoa(x)); demNut(); });
          o = h('td', { style: tdStyle }, cb);
        }
        tb.append(h('tr', {}, o, ten, h('td', { style: tdStyle }, x.bn.ns || ''), h('td', { style: tdStyle }, x.bn.ma || ''), h('td', { style: tdStyle }, x.cuoi ? hienNgay(x.cuoi) : 'chưa có ngày nào'), h('td', { style: tdStyle }, x.cuoi ? soThang(x.cuoi) + ' tháng' : '')));
      });
      wrap.append(tb);
    });
    demNut();
    return wrap;
  }

  async function xoaQua12(ds) {
    if (laMayXem() || !canDN() || running || !ds.length) return;
    if (!confirm('XOÁ toàn bộ ngày lấy thuốc + thuốc / xét nghiệm của ' + ds.length + ' bệnh nhân quá ' + XOA_THANG + ' tháng không khám?\n\nMỗi người chỉ còn 1 dòng trong 🗂 Danh sách đã xoá (Họ tên, Ngày sinh, Mã BN, các ngày lấy thuốc ' + XOA_THANG + ' tháng cuối).\nDòng trên Google Sheet cũng bị xoá. Không khôi phục được.')) return;
    const idx = docIdx(), dx = docDX(), cho = docCho(), luc = hienNgay(homNay()), het = new Set(); let i = 0;
    for (const x of ds) {
      const bn = docBN(x.p.k);
      if (!bn) { idx[x.g] = idx[x.g].filter((p) => p.k !== x.p.k); continue; }
      const ks = await khoaSheet(x.p.k, bn);
      const ngays = ngayCuaNhom(bn, x.g).sort(), cuoi = ngays[ngays.length - 1] || '';
      const tu = cuoi ? mocTu(cuoi, XOA_THANG) : '';
      const row = { id: ks + '|' + x.g + '|' + Date.now().toString(36) + (i++), khoa: ks, ma: bn.ma || '', ten: bn.ten, ns: bn.ns || '', ngay: ngays.filter((d) => d >= tu).map(hienNgay).join(', '), luc };
      ngays.forEach((d) => { delete bn.ngay[d]; });
      if (Object.keys(bn.ngay).length) ghiBN(x.p.k, bn); else { xoaKhoa(x.p.k); het.add(x.p.k); }
      idx[x.g] = idx[x.g].filter((p) => p.k !== x.p.k);
      (dx[x.g] = dx[x.g] || []).unshift(row);
      const c = choNhom(cho, x.g); c.xoaBN.push(ks); c.daXoa.push(row);
    }
    if (het.size) NHOM.forEach((g) => { idx[g.id] = idx[g.id].filter((p) => !het.has(p.k)); });
    ghiIdx(idx); writeJSON(DX_KEY, dx); writeJSON(CHO_KEY, cho);
    if (sel.bn && !docBN(sel.bn)) sel = { nhom: sel.nhom, bn: null, ngay: null, loai: null };
    boChon12 = new Set();
    say('🗑 Đã xoá ' + ds.length + ' bệnh nhân quá ' + XOA_THANG + ' tháng không khám – đã ghi vào 🗂 Danh sách đã xoá.' + (laGhi() ? (docGS().tuGui ? '' : ' Bấm ☁ Gửi Sheet để xoá trên Google Sheet.') : ''), '#c62828');
    render();
    await guiChoNeuBat();
  }

  function veDaXoa() {
    const dx = docDX(), quanTri = !laMayXem() && !!phien(), wrap = h('div', {});
    const tong = NHOM.reduce((s, g) => s + (dx[g.id] || []).length, 0);
    const tatCa = []; NHOM.forEach((g) => (dx[g.id] || []).forEach((x) => tatCa.push({ g: g.id, id: x.id })));
    wrap.append(h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:700;margin-bottom:3px' }, h('span', {}, '🗂 Danh sách đã xoá (' + tong + ')'), h('span', { style: 'white-space:nowrap' }, quanTri && tong ? btn('🗑 Xoá hết danh sách', () => boDX(tatCa, true), '', 'btn-danger') : '', btn('✖ Đóng', () => { xemKhac = null; render(); }, '', 'btn-default'))));
    NHOM.forEach((g) => {
      const ds = (dx[g.id] || []).slice().sort((a, b) => (isoNhap(b.luc) || '').localeCompare(isoNhap(a.luc) || ''));
      wrap.append(h('div', { style: 'margin:6px 0 2px;font-weight:700' }, g.label + ' (' + ds.length + ')'));
      if (!ds.length) { wrap.append(h('div', { style: 'color:#888;font-size:12px;padding:2px 6px' }, 'không có')); return; }
      const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, ['Họ tên', 'Ngày sinh', 'Mã BN', 'Ngày lấy thuốc ' + XOA_THANG + ' tháng cuối', 'Ngày xoá'].map((t) => h('th', { style: thStyle }, t)), quanTri ? h('th', { style: thStyle }, '') : ''));
      ds.forEach((x) => tb.append(h('tr', {}, h('td', { style: tdStyle }, x.ten || x.khoa || ''), h('td', { style: tdStyle }, x.ns || ''), h('td', { style: tdStyle }, x.ma || ''), h('td', { style: tdStyle }, x.ngay || ''), h('td', { style: tdStyle + ';white-space:nowrap' }, x.luc || ''), quanTri ? h('td', { style: tdStyle }, h('span', { style: 'cursor:pointer;color:#c62828;font-weight:700', title: 'Xoá dòng này khỏi danh sách', onclick: () => boDX([{ g: g.id, id: x.id }], false) }, '✖')) : '')));
      wrap.append(tb);
    });
    return wrap;
  }

  async function boDX(list, hoi) {
    if (laMayXem() || !canDN() || running || !list.length) return;
    if (hoi && !confirm('Xoá HẾT ' + list.length + ' dòng trong 🗂 Danh sách đã xoá (trên máy này và trên Google Sheet)?')) return;
    const dx = docDX(), cho = docCho();
    list.forEach(({ g, id }) => {
      dx[g] = (dx[g] || []).filter((x) => x.id !== id);
      const c = choNhom(cho, g), i = c.daXoa.findIndex((x) => x.id === id);
      if (i >= 0) c.daXoa.splice(i, 1); else c.boDaXoa.push(id);
    });
    writeJSON(DX_KEY, dx); writeJSON(CHO_KEY, cho); render();
    await guiChoNeuBat();
  }

  /* =====================================================================
   * 🩺 XUẤT DỮ LIỆU BỆNH NHÂN
   * ===================================================================== */
  const traiNgay = () => vis(qs(HIS.xuTri));
  function docKhoang() {
    let tu = isoTuChu(txt(qs(HIS.tuNgay))), den = isoTuChu(txt(qs(HIS.denNgay)));
    if (!tu && !den) throw new Error('Không đọc được Từ ngày / Đến ngày trên HIS (' + HIS.tuNgay + ', ' + HIS.denNgay + ') – kiểm tra 2 ô ngày rồi bấm lại.');
    if (!tu) tu = den;
    if (!den) den = tu;
    if (tu > den) { const x = tu; tu = den; den = x; }
    return { tu, den };
  }
  const khoangTxt = (k) => (!k ? '' : k.tu === k.den ? hienNgay(k.tu) : hienNgay(k.tu) + ' → ' + hienNgay(k.den));

  async function chayQuet() {
    if (running || dangTai || laMayXem() || !canDN()) return;
    const tn = traiNgay(); let khoang = null;
    if (tn) { try { khoang = docKhoang(); } catch (e) { say('✖ ' + e.message, '#c62828'); return; } }
    running = true; render();
    say('🩺 Xuất dữ liệu bệnh nhân – ' + (tn ? 'TRÁI NGÀY ' + khoangTxt(khoang) + ' (Xử trí: ' + HIS.xuTriChon + ' · Trạng thái: ' + HIS.trangThaiChon + ')' : 'danh sách đang mở trên HIS') + ' – ngày lấy thuốc = ngày chỉ định phiếu thuốc…');
    dungQuet = false;
    try {
      const bq = { khongNhom: 0, khongThuoc: {}, loi: 0, giuCu: 0, thieuMa: [], thieuDD: [], khongNgay: 0, ngoaiKhoang: [], saiNguoi: [] };
      const ds = await quetHIS(bq, tn, khoang);
      const dem = { moi: 0, ngayMoi: 0, capNhat: 0, boQua: 0 };
      const theoNhom = {}, theoNgay = {}, cap = [];
      for (const r of ds) {
        const kq = r.daGhi ? (r.kqGhi || 'ngayMoi') : ghiLuotQuet(r, r.ngayISO);
        dem[kq]++;
        if (r.giuCu && r.giuCu.length) bq.giuCu++;
        const g = r.nhom || nhomTuChanDoan(r.chanDoan);
        if (g && kq !== 'boQua') {
          theoNhom[g] = (theoNhom[g] || 0) + 1;
          theoNgay[r.ngayISO] = (theoNgay[r.ngayISO] || 0) + 1;
          cap.push(theoGop(khoaBN(r.ma, r.ten, r.ns, r.bhyt, r.dc)) + '|' + r.ngayISO);
        }
      }
      const nhomTxt = NHOM.map((g) => g.label + ': ' + (theoNhom[g.id] || 0) + ' người').join(' · ');
      const ngayTxt = Object.keys(theoNgay).sort().map((d) => hienNgay(d) + ' (' + theoNgay[d] + ')').join(', ');
      say('✔ Xuất xong – ' + nhomTxt + '\n  ngày lấy thuốc đã ghi: ' + (ngayTxt || '–') + '\n  bệnh nhân mới: ' + dem.moi + ' · đã có, thêm ngày mới: ' + dem.ngayMoi + ' · quét lại, thay dữ liệu: ' + dem.capNhat + (bq.giuCu ? ' (⚠ ' + bq.giuCu + ' người đọc trống → giữ dữ liệu cũ)' : '') + '\n  bỏ qua: ' + (NHOM.filter((g) => bq.khongThuoc[g.id]).map((g) => bq.khongThuoc[g.id] + ' ' + g.label).join(', ') || '0') + ' không có thuốc · ' + bq.khongNhom + ' mã ICD khác' + (bq.loi ? ' · ⚠ ' + bq.loi + ' người không đọc được (xem Console F12)' : '') + (bq.saiNguoi && bq.saiNguoi.length ? '\n  ⚠ ' + bq.saiNguoi.length + ' người chưa đọc được (màn hình HIS không hiện đúng người – không ghi) – chạy lại: ' + bq.saiNguoi.join(', ') : '') + (bq.ngoaiKhoang.length ? '\n  ⚠ KHÔNG CÓ PHIẾU trong khoảng ' + khoangTxt(khoang) + ' (không ghi): ' + bq.ngoaiKhoang.join(', ') : '') + (bq.thieuMa.length ? '\n  ⚠ THIẾU MÃ ICD (không ghi nhận – kiểm tra trên HIS): ' + bq.thieuMa.join(', ') : '') + (bq.thieuDD.length ? '\n  ⚠ THIẾU MÃ BN / BHYT / ĐỊA CHỈ (không ghi nhận – kiểm tra trên HIS): ' + bq.thieuDD.join(', ') : '') + (bq.khongNgay ? '\n  ⚠ ' + bq.khongNgay + ' người không đọc được ngày chỉ định phiếu → ghi tạm ngày hôm nay' : '') + (bq.khongCC ? '\n  ℹ ' + bq.khongCC + ' người không có / không đọc được số CCCD trên HIS (vẫn ghi bình thường)' : '') + (typeof bq.api === 'number' ? '\n  ⚡ cách mới: ' + bq.api + ' người đọc qua API' : '') + (bq.apiLoi ? '\n  ⚠ cách mới không dùng được (' + bq.apiLoi + ') → cả lượt đã chạy cách cũ' : '') + (bq.duPhong ? '\n  ⚠ cách mới (API) không dùng được cho ' + bq.duPhong + ' người → đã chạy cách cũ' : '') + (dungQuet ? '\n  ⏹ đã dừng giữa chừng' : '') + '\n  ✔ đã tự lưu.', '#2e7d32');
      if (cap.length) await guiSheetNeuBat({ cap });
    } catch (e) {
      if (e && e.message === 'DUNG') say('⏹ Đã dừng xuất dữ liệu. Những người đã xong vẫn được lưu.', '#e65100');
      else { say('✖ ' + (e && e.message || e), '#c62828'); log(e); }
    } finally {
      running = false; dungQuet = false; render();
      setTimeout(() => tuGopTheoMoc().catch((e) => log('tự gộp lỗi: ' + (e && e.message || e))), 300);
    }
  }

  /* =====================================================================
   * QUÉT HIS
   * ===================================================================== */
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function allDocs(root = document, acc = []) {
    acc.push(root);
    root.querySelectorAll('iframe, frame').forEach((f) => { try { if (f.contentDocument) allDocs(f.contentDocument, acc); } catch (_) {} });
    return acc;
  }
  const qs = (s) => { for (const d of allDocs()) { const e = d.querySelector(s); if (e) return e; } return null; };
  const byId = (id) => qs('[id="' + id + '"]');
  const vis = (el) => {
    if (!el) return false;
    const s = el.ownerDocument.defaultView.getComputedStyle(el);
    return s.display !== 'none' && s.visibility !== 'hidden' && (el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0);
  };
  function clickEl(el) {
    try { el.scrollIntoView({ block: 'nearest' }); } catch (_) {}
    const w = el.ownerDocument.defaultView;
    ['mousedown', 'mouseup', 'click'].forEach((t) => el.dispatchEvent(new w.MouseEvent(t, { bubbles: true, cancelable: true, view: w })));
  }
  const txt = (el) => (el ? String(el.value != null && el.tagName !== 'LABEL' && el.tagName !== 'SPAN' && el.tagName !== 'DIV' ? el.value : el.textContent).replace(/\s+/g, ' ').trim() : '');
  async function cho(fn, ms, nhanC) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (dungQuet) throw new Error('DUNG'); const v = fn(); if (v) return v; await sleep(100); }
    if (nhanC) throw new Error('hết thời gian chờ ' + nhanC);
    return null;
  }
  async function choYen(snap, ms = 6000, yen = 700) {
    let cu = snap(), t = Date.now(), t0 = Date.now();
    while (Date.now() - t0 < ms) { if (dungQuet) throw new Error('DUNG'); await sleep(150); const m = snap(); if (m !== cu) { cu = m; t = Date.now(); } else if (Date.now() - t >= yen) return; }
  }
  const gridSnap = (id) => { const g = byId(id); return g ? g.querySelectorAll('tr.jqgrow').length + ':' + g.textContent.length + ':' + g.textContent.slice(0, 200) : '-'; };
  function cell(tr, grid, colName) {
    let td = tr.querySelector('td[aria-describedby="' + grid + '_' + colName + '"]');
    if (!td) { const th = tr.ownerDocument.getElementById(grid + '_' + colName); if (th) td = tr.children[Array.from(th.parentElement.children).indexOf(th)]; }
    return td ? String(td.textContent).replace(/\s+/g, ' ').trim() : '';
  }
  function bamTab(spec) {
    for (const s of spec.tab) { const e = qs(s); if (e) { clickEl(e); return true; } }
    for (const d of allDocs()) for (const a of d.querySelectorAll('ul.nav-tabs a, .nav-tabs li > a, a[data-toggle="tab"]')) {
      const t = boDau(a.textContent);
      if (spec.tabText.some((x) => t === boDau(x))) { clickEl(a); return true; }
    }
    return false;
  }
  function luoiPhieu(spec) {
    if (spec.list) { const g = byId(spec.list); if (g) return g; }
    for (const d of allDocs()) for (const t of d.querySelectorAll('table.ui-jqgrid-btable[id^="' + spec.pre + '"]')) if (t.id !== spec.detail) return t;
    return null;
  }
  async function docChiTiet(spec, chiNgay, khoang) {
    bamTab(spec); await sleep(400);
    if (spec.listTab) { const lt = qs(spec.listTab); if (lt && vis(lt)) { clickEl(lt); await sleep(300); } }
    const list = luoiPhieu(spec);
    if (list) await choYen(() => gridSnap(list.id), 6000);
    const docDong = () => {
      const g = byId(spec.detail); if (!g) return [];
      const rs = [];
      g.querySelectorAll('tr.jqgrow').forEach((tr) => {
        const o = {};
        for (const [k, c] of Object.entries(spec.cols)) o[k] = cell(tr, spec.detail, c);
        if (o.ten) rs.push(o);
      });
      return rs;
    };
    const tatCa = list ? Array.from(list.querySelectorAll('tr.jqgrow')) : [];
    let rows = tatCa;
    const ngayDong = (tr) => isoTuChu(cell(tr, list.id, spec.ngayCol));
    if (rows.length && spec.ngayCol) {
      let cacNgay = rows.map(ngayDong).filter(Boolean);
      const coNgay = cacNgay.length > 0;
      if (khoang) cacNgay = cacNgay.filter((d) => d >= khoang.tu && d <= khoang.den);
      const ngay = chiNgay || cacNgay.sort().slice(-1)[0] || '';
      if (ngay) {
        rows = rows.filter((tr) => ngayDong(tr) === ngay);
        if (tatCa.length > rows.length) log(spec.pre + ': ' + tatCa.length + ' phiếu, lấy ' + rows.length + ' phiếu ngày ' + hienNgay(ngay) + ', bỏ ' + (tatCa.length - rows.length) + ' phiếu ngày khác');
        if (!rows.length) return { ngay, rows: [] };
        let boTick = 0;
        tatCa.forEach((tr) => { if (rows.includes(tr)) return; const cb = tr.querySelector('input.cbox, input[type=checkbox]'); if (cb && cb.checked) { clickEl(cb); boTick++; } });
        if (boTick) { log(spec.pre + ': bỏ tick ' + boTick + ' phiếu khác ngày'); await sleep(300); }
        return { ngay, rows: await docPhieu(spec, rows, docDong) };
      }
      if (khoang && coNgay) return { ngay: '', rows: [], ngoaiKhoang: true };
    }
    if (!rows.length) {
      if (list) return { ngay: chiNgay || '', rows: [] };
      const dt = qs(spec.detailTab); if (dt) clickEl(dt);
      await choYen(() => gridSnap(spec.detail), 4000);
      return { ngay: '', rows: docDong() };
    }
    return { ngay: '', rows: await docPhieu(spec, rows, docDong) };
  }
  async function docPhieu(spec, rows, docDong) {
    const out = []; let truoc = null, dau = true;
    for (const tr of rows) {
      if (!dau && spec.listTab) { const lt = qs(spec.listTab); if (lt && vis(lt)) { clickEl(lt); await sleep(250); } }
      dau = false;
      const cb = tr.querySelector('input.cbox, input[type=checkbox]');
      if (cb) { if (!cb.checked) clickEl(cb); } else clickEl(tr.querySelector('td:nth-of-type(5)') || tr.querySelector('td') || tr);
      await sleep(300);
      const dt = qs(spec.detailTab); if (dt) clickEl(dt);
      await sleep(200);
      await choYen(() => gridSnap(spec.detail), 5000);
      const now = gridSnap(spec.detail);
      if (now === truoc) continue;
      truoc = now;
      docDong().forEach((o) => { if (!out.some((x) => JSON.stringify(x) === JSON.stringify(o))) out.push(o); });
    }
    return out;
  }

  const CACH_KEY = 'qlba.cach.v1';
  let apiTat = false;
  const cachLay = () => (GM_getValue(CACH_KEY, 'cu') === 'moi' ? 'moi' : 'cu');
  const API_SAN_SANG = true;
  const UW = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  const API_DOC = ['NGT02K001.EV002', 'NGT02K002.LAYDL1', 'NT.024.DSTHUOCVT', 'NT.034.1', 'NT.024.DSPHIEUCLS', 'NT.024.2', 'NTU01H020.EV001'];
  const maPhien = () => {
    for (const f of [() => UW.RestInfo && UW.RestInfo.uuid, () => UW.ajaxSvc && UW.ajaxSvc.uuid, () => UW.jsonrpc && UW.jsonrpc.AjaxJson && UW.jsonrpc.AjaxJson.uuid]) {
      try { const v = f(); if (v) return String(v); } catch (_) {}
    }
    throw new Error('không thấy mã phiên đăng nhập HIS (RestInfo.uuid)');
  };
  const diaChiAPI = () => {
    let u = '';
    try { u = UW.jsonrpc && UW.jsonrpc.AjaxJson && UW.jsonrpc.AjaxJson.serviceURL; } catch (_) {}
    try { return new URL(u || '/vnpthis/RestService', location.href).href.split('?')[0]; } catch (_) { return location.origin + '/vnpthis/RestService'; }
  };
  async function goiAPI(url, opt) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 20000);
    try {
      const r = await fetch(url, Object.assign({ credentials: 'same-origin', signal: ac.signal }, opt));
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return JSON.parse(await r.text());
    } catch (e) { throw new Error(e && e.name === 'AbortError' ? 'HIS không trả lời (20 giây)' : (e && e.message || String(e))); }
    finally { clearTimeout(t); }
  }
  async function goiSP(ten, thamSo) {
    if (!API_DOC.includes(ten)) throw new Error('lệnh ' + ten + ' không nằm trong danh sách được phép');
    const kq = await goiAPI(diaChiAPI(), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }, body: JSON.stringify({ func: 'ajaxCALL_SP_O', params: [ten, thamSo, 0], uuid: maPhien() }) });
    if (!kq || (kq.error_code && kq.error_code !== 0 && kq.error_code !== '0')) throw new Error(ten + ': ' + ((kq && kq.error_msg) || 'HIS báo lỗi'));
    let v = kq.result;
    if (typeof v === 'string') { try { v = v.trim() ? JSON.parse(v) : []; } catch (_) { throw new Error(ten + ': kết quả không đọc được'); } }
    return Array.isArray(v) ? v : v ? [v] : [];
  }
  async function goiDS(ten, opts, sidx) {
    if (!API_DOC.includes(ten)) throw new Error('lệnh ' + ten + ' không nằm trong danh sách được phép');
    const out = [];
    for (let trang = 1; trang <= 50; trang++) {
      const pd = JSON.stringify({ func: 'ajaxExecuteQueryPaging', uuid: maPhien(), params: [ten], options: opts.map((v, i) => ({ name: '[' + i + ']', value: v })) });
      const kq = await goiAPI(diaChiAPI() + '?postData=' + encodeURIComponent(pd) + '&_search=false&nd=' + Date.now() + '&rows=500&page=' + trang + '&sidx=' + encodeURIComponent(sidx || '') + '&sord=asc', { method: 'GET' });
      if (!kq || !Array.isArray(kq.rows)) throw new Error(ten + ': ' + ((kq && (kq.error_msg || kq.msg)) || 'kết quả không đúng dạng'));
      out.push(...kq.rows);
      if (!(Number(kq.total) > trang)) break;
    }
    return out;
  }
  const oAPI = (x, k) => (x && x[k] != null ? String(x[k]).replace(/\s+/g, ' ').trim() : '');
  const idsDong = (tr) => {
    const c = (k) => cell(tr, HIS.luoiBN, k);
    const ids = { kb: c('KHAMBENHID'), bn: c('BENHNHANID'), hsba: c('HOSOBENHANID'), phong: c('PHONGID'), pk: c('PHONGKHAMDANGKYID'), tn: c('TIEPNHANID') };
    if (!ids.kb || !ids.bn) throw new Error('lưới bệnh nhân không có cột ẩn KHAMBENHID / BENHNHANID');
    return ids;
  };
  const dongDangChon = () => { const g = byId(HIS.luoiBN); return g ? g.querySelector('tr.jqgrow[aria-selected="true"], tr.jqgrow.ui-state-highlight') : null; };
  async function docCCCD(tr, ten) {
    try {
      if (!tr) return '';
      const tn = cell(tr, HIS.luoiBN, 'TIEPNHANID');
      if (!tn) return '';
      const a = (await goiSP('NTU01H020.EV001', tn))[0];
      if (!a) return '';
      if (boDau(oAPI(a, 'TENBENHNHAN')) !== boDau(ten)) { log('⚠ CCCD: tên trên NTU01H020.EV001 khác "' + ten + '" → bỏ qua CCCD'); return ''; }
      return chuanCCCD(oAPI(a, 'SOCMTND'));
    } catch (e) { if (e && e.message === 'DUNG') throw e; log('⚠ không đọc được CCCD của ' + ten + ': ' + (e && e.message || e)); return ''; }
  }
  const API_PHIEU = {
    thuoc: { ds: 'NT.024.DSTHUOCVT', dsOpt: (i) => [i.kb, i.bn, '7;', i.hsba], dsSidx: '', ct: 'NT.034.1', ctSidx: '', map: (x) => ({ ten: oAPI(x, 'TENDICHVU'), ndhl: oAPI(x, 'NDHL'), sl: oAPI(x, 'SOLUONG'), songay: oAPI(x, 'NGAYDUNG'), dd: oAPI(x, 'DUONGDUNG'), hdsd: oAPI(x, 'HUONGDANSUDUNG') }) },
    xn: { ds: 'NT.024.DSPHIEUCLS', dsOpt: (i) => [i.kb, i.bn, 1, -1], dsSidx: 'KHOADIEUTRI asc, ', ct: 'NT.024.2', ctSidx: 'TENCHIDINH asc, ', map: (x) => ({ ten: oAPI(x, 'TENDICHVU'), kq: oAPI(x, 'GIATRI_KETQUA'), cd: oAPI(x, 'TENCHIDINH') }) },
  };
  async function docChiTietAPI(loai, ids, chiNgay, khoang) {
    const sp = API_PHIEU[loai], ds = await goiDS(sp.ds, sp.dsOpt(ids), sp.dsSidx);
    if (!ds.length) return { ngay: chiNgay || '', rows: [] };
    let cacNgay = ds.map((x) => isoTuChu(oAPI(x, 'NGAYMAUBENHPHAM'))).filter(Boolean);
    const coNgay = cacNgay.length > 0;
    if (khoang) cacNgay = cacNgay.filter((d) => d >= khoang.tu && d <= khoang.den);
    const ngay = chiNgay || cacNgay.sort().slice(-1)[0] || '';
    if (!ngay) return khoang && coNgay ? { ngay: '', rows: [], ngoaiKhoang: true } : { ngay: '', rows: [] };
    const phieu = ds.filter((x) => isoTuChu(oAPI(x, 'NGAYMAUBENHPHAM')) === ngay);
    const out = [];
    for (const p of phieu) {
      if (dungQuet) throw new Error('DUNG');
      const mbp = oAPI(p, 'MAUBENHPHAMID'); if (!mbp) continue;
      (await goiDS(sp.ct, [mbp], sp.ctSidx)).map(sp.map).forEach((x) => { if (x.ten && !out.some((y) => JSON.stringify(y) === JSON.stringify(x))) out.push(x); });
    }
    return { ngay, rows: out };
  }
  async function docThuocXNAPI(r, g1, bq, khoang) {
    let ids = r.__ids;
    if (!ids) {
      const tr = dongDangChon();
      if (!tr) throw new Error('không thấy dòng đang chọn trên lưới');
      if (boDau(cell(tr, HIS.luoiBN, 'TENBENHNHAN')) !== boDau(r.ten)) throw new Error('dòng đang chọn trên lưới không phải ' + r.ten);
      ids = idsDong(tr);
    }
    return docThuocXNCu(r, g1, bq, khoang, (spec, chiNgay, kh) => docChiTietAPI(spec === HIS.thuoc ? 'thuoc' : 'xn', ids, chiNgay, kh));
  }
  const MAAPI_KEY = 'qlba.apiMa.v1';
  async function docBNAPI(tr, cachMa) {
    const ids = idsDong(tr);
    const a = (await goiSP('NGT02K001.EV002', ids.kb + '$' + ids.phong))[0];
    if (!a) throw new Error('NGT02K001.EV002 không có dữ liệu');
    const b = ids.pk ? (await goiSP('NGT02K002.LAYDL1', ids.kb + '$' + ids.phong + '$' + ids.pk))[0] || {} : {};
    const nguon = cachMa && cachMa.nguon === 'LAYDL1' ? b : a;
    return {
      ma: oAPI(nguon, (cachMa && cachMa.truong) || 'MABENHNHAN'),
      ten: oAPI(a, 'TENBENHNHAN'),
      ns: chuanNS(oAPI(a, 'NGAYSINH')),
      bhyt: oAPI(a, 'SOTHEBHYT').toUpperCase().replace(/\s+/g, ''),
      dc: oAPI(a, 'DIACHI'),
      chanDoan: maICD(oAPI(b, 'MACHANDOANRAVIEN')) || maICD(oAPI(b, 'ICD_RAVIEN')) || maICD(oAPI(b, 'CHANDOANRAVIEN')) || maICD(oAPI(a, 'MACDC')),
      gt: chuanGT(oAPI(a, 'GIOITINH')),
      cdTen: oAPI(b, 'CHANDOANRAVIEN') || oAPI(a, 'CDC').replace(/^[A-Z]\d{2}(\.\d+)?\s*-\s*/i, ''),
      __ids: ids, __a: a, __b: b,
    };
  }
  async function chuanBiAPI() {
    maPhien();
    const daCo = readJSON(MAAPI_KEY, null);
    if (daCo && daCo.truong) return daCo;
    let tr = dongDangChon();
    if (!tr || !txt(qs(HIS.tenBN))) {
      const g = byId(HIS.luoiBN), dau = g && g.querySelector('tr.jqgrow');
      if (!dau) throw new Error('lưới bệnh nhân trống');
      const ten = cell(dau, HIS.luoiBN, 'TENBENHNHAN');
      clickEl(dau.querySelector('td[aria-describedby="' + HIS.luoiBN + '_TENBENHNHAN"]') || dau);
      await cho(() => boDau(txt(qs(HIS.tenBN))) === boDau(ten), 10000, 'nhãn tên ' + ten);
      await sleep(800); await choYen(anhNhanBN, 4000);
      tr = dau;
    }
    const nhanBN = docNhanBN(), r = await docBNAPI(tr, null);
    if (boDau(r.ten) !== boDau(nhanBN.ten)) throw new Error('đối chiếu thất bại: tên trên HIS khác tên API');
    const thu = [['EV002', 'MABENHNHAN', r.__a], ['EV002', 'MABENHAN', r.__a], ['LAYDL1', 'MABENHAN', r.__b], ['LAYDL1', 'MABENHNHAN', r.__b]];
    const hop = thu.find(([, k, x]) => oAPI(x, k) && oAPI(x, k) === String(nhanBN.ma || '').trim());
    if (!nhanBN.ma) throw new Error('đối chiếu thất bại: HIS không hiện Mã BN');
    if (!hop) throw new Error('đối chiếu thất bại: Mã BN trên HIS không khớp trường nào của API');
    const ch = { nguon: hop[0], truong: hop[1] };
    writeJSON(MAAPI_KEY, ch);
    log('cách mới: Mã BN = ' + ch.nguon + '.' + ch.truong);
    return ch;
  }
  async function docThuocXN(r, g1, bq, khoang) {
    if (cachLay() === 'moi' && !apiTat) {
      try { return await docThuocXNAPI(r, g1, bq, khoang); }
      catch (e) { if (e && e.message === 'DUNG') throw e; if (bq) bq.duPhong = (bq.duPhong || 0) + 1; log('⚠ ' + r.ten + ': cách mới lỗi (' + (e && e.message || e) + ') → chạy cách cũ'); }
    }
    if (r.__tr) await bamDongBN(r.__tr, r);
    return docThuocXNCu(r, g1, bq, khoang);
  }
  const dungNguoi = (r) => {
    const t = txt(qs(HIS.tenBN)), m = String(txt(qs(HIS.maBN)) || '').trim(), ma = String(r.ma || '').trim();
    return !!t && boDau(t) === boDau(r.ten) && (!ma || !m || m === ma);
  };
  const canDungNguoi = (r) => { if (!dungNguoi(r)) throw new Error('SAI_NGUOI: màn hình HIS đang hiện ' + (txt(qs(HIS.tenBN)) || '(trống)') + ' – không phải ' + r.ten + ' → không ghi'); };
  async function bamDongBN(tr, r) {
    if (dungNguoi(r)) return;
    if (!tr || !tr.isConnected) throw new Error('SAI_NGUOI: lưới HIS đã tải lại – không bấm lại được dòng ' + r.ten);
    clickEl(tr.querySelector('td[aria-describedby="' + HIS.luoiBN + '_TENBENHNHAN"]') || tr);
    try { await cho(() => dungNguoi(r), 10000, 'nhãn tên ' + r.ten); } catch (e) { if (e && e.message === 'DUNG') throw e; throw new Error('SAI_NGUOI: bấm dòng xong HIS không hiện ' + r.ten); }
    await sleep(800); await choYen(anhNhanBN, 4000);
    canDungNguoi(r);
  }
  function boDGNieu(rows) {
    const nieu = (s) => /NIEU|NUOC TIEU/.test(boDau(s));
    const con = (t) => /^(DINH LUONG\s+)?(NA|NATRI|K|KALI|CL|CLO|CLORUA)\b/.test(boDau(t));
    let chaNieu = false, bo = 0;
    const out = (rows || []).filter((x) => {
      const t = String(x.ten || ''), cd = String(x.cd || '').trim();
      if (con(t)) { const b = cd ? nieu(cd) : chaNieu; if (b) bo++; return !b; }
      chaNieu = /DIEN GIAI/.test(boDau(t)) && nieu(t);
      return true;
    });
    if (bo) log('bỏ ' + bo + ' dòng điện giải niệu (Na+ / K+ / Cl)');
    return out;
  }
  async function docThuocXNCu(r, g1, bq, khoang, doc = docChiTiet) {
    const manHinh = doc === docChiTiet;
    if (manHinh) canDungNguoi(r);
    const t = await doc(HIS.thuoc, undefined, khoang);
    if (manHinh) canDungNguoi(r);
    r.thuoc = t.rows;
    if (g1.canThuoc && !r.thuoc.length) { if (t.ngoaiKhoang) r.ngoaiKhoang = true; return false; }
    const x = await doc(HIS.xn, t.ngay || undefined, khoang);
    if (manHinh) canDungNguoi(r);
    r.soXN = soKQ({ xn: x.rows });
    r.xn = locXN(boDGNieu(x.rows), g1.id).map((y) => ({ ten: y.ten, kq: y.kq }));
    if (x.rows.length !== r.xn.length) log(r.ten + ': ' + x.rows.length + ' xét nghiệm (' + r.soXN + ' có kết quả), giữ ' + r.xn.length + ' theo danh sách');
    r.ngayISO = t.ngay || x.ngay || '';
    if (!r.ngayISO) {
      if (khoang) { r.ngoaiKhoang = true; log('⚠ ' + r.ten + ': không có phiếu trong khoảng ' + khoangTxt(khoang) + ' → không ghi'); return false; }
      r.ngayISO = homNay(); r.khongNgay = true; if (bq) bq.khongNgay++;
      log('⚠ ' + r.ten + ': không đọc được ngày chỉ định phiếu → ghi ngày hôm nay');
    }
    return true;
  }
  async function chonNhieuDong(gid) {
    const gbox = byId('gbox_' + gid); if (!gbox) return;
    const sb = gbox.querySelector('select.ui-pg-selbox'); if (!sb) return;
    const best = Array.from(sb.options).map((o) => o.value).filter((v) => /^\d+$/.test(v)).sort((a, b) => b - a)[0];
    if (best && sb.value !== best) {
      const w = sb.ownerDocument.defaultView;
      sb.value = best; sb.dispatchEvent(new w.Event('change', { bubbles: true }));
      log('chọn ' + best + ' dòng/trang');
      await sleep(500); await choYen(() => gridSnap(gid), 10000, 1000);
    }
  }
  function nutTrangSau(gid) {
    const gbox = byId('gbox_' + gid); if (!gbox) return null;
    const n = gbox.querySelector('td[id^="next_"]');
    return n && !n.classList.contains('ui-state-disabled') ? n : null;
  }
  const docNhanBN = () => ({ ma: txt(qs(HIS.maBN)), ten: txt(qs(HIS.tenBN)), ns: chuanNS(txt(qs(HIS.nsBN)).replace(/\(.*?\)/g, '').trim()), bhyt: txt(qs(HIS.bhyt)).toUpperCase().replace(/\s+/g, ''), dc: txt(qs(HIS.diaChi)), chanDoan: maICD(txt(qs(HIS.icd))) || maICD(txt(qs(HIS.icdTen))), gt: chuanGT(txt(qs(HIS.gioiTinh))), cdTen: txt(qs(HIS.icdTen)) });
  const anhNhanBN = () => [HIS.icd, HIS.maBN, HIS.bhyt, HIS.diaChi].map((s) => txt(qs(s))).join('|');

  async function luuBNDangChon() {
    if (running || dangTai || laMayXem() || !canDN()) return;
    const r = docNhanBN();
    if (!r.ten) { say('✖ Chưa chọn bệnh nhân trên lưới HIS (không thấy tên ở #lblMSG_TENBENHNHAN).', '#c62828'); return; }
    const nhom = nhomTuChanDoan(r.chanDoan), g1 = NHOM.find((x) => x.id === nhom);
    if (!r.chanDoan) { say('⚠ ' + r.ten + ': THIẾU MÃ ICD chính (ô #txtMACHANDOANRAVIEN trống) → không ghi nhận. Nhập mã ICD trên HIS rồi bấm lại.', '#c62828'); return; }
    if (!g1) { say('✖ ' + r.ten + ': ICD chính ' + r.chanDoan + ' không thuộc nhóm nào → không ghi nhận.', '#c62828'); return; }
    if (!coDinhDanh(r)) { say('⚠ ' + r.ten + ': THIẾU MÃ BN / BHYT / ĐỊA CHỈ → không ghi nhận (không phân biệt được với người trùng tên + ngày sinh).', '#c62828'); return; }
    let khoang = null;
    if (traiNgay()) { try { khoang = docKhoang(); } catch (e) { say('✖ ' + e.message, '#c62828'); return; } }
    running = true; dungQuet = false; apiTat = false; render();
    say('➕ Đang đọc ' + r.ten + ' (' + (r.ma || 'không có mã') + ', ' + r.chanDoan + ')' + (khoang ? ' – khoảng ' + khoangTxt(khoang) : '') + '…');
    try {
      if (!(await docThuocXN(r, g1, null, khoang))) {
        say('✖ ' + r.ten + ': ' + (r.ngoaiKhoang ? 'không có phiếu trong khoảng ' + khoangTxt(khoang) : g1.label + ' không có thuốc') + ' → không ghi nhận.', '#c62828');
        return;
      }
      if (!r.ma) r.hk = 'H:#' + (await bam(khoaBN(r.ma, r.ten, r.ns, r.bhyt, r.dc))).slice(0, 12);
      r.cccd = await docCCCD(dongDangChon(), r.ten);
      const kq = ghiLuotQuet(r, r.ngayISO);
      say('✔ Đã lưu ' + r.ten + ' · ' + g1.label + ' · ngày ' + hienNgay(r.ngayISO) + (r.khongNgay ? ' (⚠ không đọc được ngày phiếu → ghi hôm nay)' : '') + ' · ' + r.thuoc.length + ' thuốc · ' + r.xn.length + ' XN' + (r.cccd ? ' · có CCCD' : ' · không đọc được CCCD') + (kq === 'moi' ? ' (bệnh nhân mới)' : kq === 'capNhat' ? ' (thay dữ liệu cũ của ngày này)' : '') + (r.giuCu && r.giuCu.length ? ' ⚠ đọc trống ' + r.giuCu.join(', ') + ' → giữ dữ liệu cũ' : ''), '#2e7d32');
      sel = { nhom, bn: theoGop(khoaBN(r.ma, r.ten, r.ns, r.bhyt, r.dc)), ngay: r.ngayISO, loai: null };
      xemKhac = null;
      await guiSheetNeuBat({ cap: [sel.bn + '|' + r.ngayISO] });
    } catch (e) {
      if (e && e.message === 'DUNG') say('⏹ Đã dừng.', '#e65100');
      else say('✖ ' + String((e && e.message) || e).replace(/^SAI_NGUOI:\s*/, ''), '#c62828');
    } finally {
      running = false; dungQuet = false; render();
      setTimeout(() => tuGopTheoMoc().catch((e) => log('tự gộp lỗi: ' + (e && e.message || e))), 300);
    }
  }

  async function chonO(selector, chuC, giaTri, ten, batBuoc) {
    const o = qs(selector);
    if (!o) { if (batBuoc) throw new Error('Không thấy ô ' + ten + ' (' + selector + ') trên HIS.'); log('không thấy ô ' + ten + ' (' + selector + ') – bỏ qua'); return; }
    const ops = Array.from(o.options || []), muc = boDau(chuC);
    const op = ops.find((x) => boDau(x.textContent) === muc) || ops.find((x) => x.value === giaTri) || ops.find((x) => boDau(x.textContent).includes(muc));
    if (!op) throw new Error('Ô ' + ten + ' không có lựa chọn "' + chuC + '" – chọn tay trên HIS rồi bấm lại.');
    if (o.value === op.value) { log(ten + ' đã là ' + op.textContent.trim()); return; }
    const snap = gridSnap(HIS.luoiBN);
    const w = o.ownerDocument.defaultView;
    o.value = op.value; o.dispatchEvent(new w.Event('change', { bubbles: true }));
    say('🩺 Đã chọn ' + ten + ' "' + op.textContent.trim() + '" – chờ lưới bệnh nhân tải lại…');
    log('chọn ' + ten + ' ' + op.value + ' = ' + op.textContent.trim());
    try { await cho(() => gridSnap(HIS.luoiBN) !== snap, 10000, 'lưới tải lại sau khi chọn ' + ten); }
    catch (e) { if (e && e.message === 'DUNG') throw e; log('lưới không đổi sau khi chọn ' + ten + ' – quét lưới hiện có'); }
    await choYen(() => gridSnap(HIS.luoiBN), 10000, 1000);
  }

  async function quetHIS(bq, tn, khoang) {
    if (tn) {
      await chonO(HIS.xuTri, HIS.xuTriChon, HIS.xuTriGiaTri, 'Xử trí', true);
      await chonO(HIS.trangThai, HIS.trangThaiChon, HIS.trangThaiGiaTri, 'Trạng thái', false);
    }
    await cho(() => byId(HIS.luoiBN), 10000, 'lưới #' + HIS.luoiBN);
    await choYen(() => gridSnap(HIS.luoiBN), 10000, 1000);
    await chonNhieuDong(HIS.luoiBN);
    let cachMa = null; apiTat = false;
    if (cachLay() === 'moi') {
      try { cachMa = await chuanBiAPI(); bq.api = 0; }
      catch (e) { if (e && e.message === 'DUNG') throw e; apiTat = true; bq.apiLoi = (e && e.message) || String(e); log('⚠ cách mới không dùng được: ' + bq.apiLoi); }
    }
    const out = [], daQua = new Set(); let trang = 1;
    for (;;) {
      log('trang ' + trang + ': ' + byId(HIS.luoiBN).querySelectorAll('tr.jqgrow').length + ' bệnh nhân');
      for (let i = 0; ; i++) {
        if (dungQuet) return out;
        const luoi = byId(HIS.luoiBN);
        const dsDong = luoi ? Array.from(luoi.querySelectorAll('tr.jqgrow')) : [];
        const tr = dsDong[i];
        if (!tr) break;
        const tenLuoi = cell(tr, HIS.luoiBN, 'TENBENHNHAN');
        say('🩺 Đang xuất dữ liệu ' + (khoang ? khoangTxt(khoang) + ' · ' : '') + 'trang ' + trang + ' – ' + (i + 1) + '/' + dsDong.length + ': ' + tenLuoi + '\n  (đã lấy ' + out.length + ' người)');
        try {
          let r = null;
          if (cachMa && !apiTat) {
            try { r = await docBNAPI(tr, cachMa); r.__tr = tr; bq.api++; await sleep(80); }
            catch (e) { if (e && e.message === 'DUNG') throw e; bq.duPhong = (bq.duPhong || 0) + 1; log('⚠ ' + tenLuoi + ': cách mới lỗi (' + (e && e.message || e) + ') → chạy cách cũ'); r = null; }
          }
          if (!r) {
            const tenCu = txt(qs(HIS.tenBN));
            clickEl(tr.querySelector('td[aria-describedby="' + HIS.luoiBN + '_TENBENHNHAN"]') || tr.querySelector('td:nth-of-type(3)') || tr);
            await cho(() => { const t = txt(qs(HIS.tenBN)); return t && (boDau(t) === boDau(tenLuoi) || (!tenLuoi && t !== tenCu)); }, 10000, 'nhãn tên ' + tenLuoi);
            await sleep(800); await choYen(anhNhanBN, 4000);
            r = docNhanBN();
          }
          const kq = khoaBN(r.ma, r.ten, r.ns, r.bhyt, r.dc);
          if (daQua.has(kq)) continue;
          daQua.add(kq);
          const nhom = nhomTuChanDoan(r.chanDoan);
          if (!r.chanDoan) { bq.thieuMa.push(r.ten + (r.ma ? ' (' + r.ma + ')' : '')); log('⚠ ' + r.ten + ' – THIẾU MÃ ICD chính'); continue; }
          if (!nhom) { bq.khongNhom++; log('bỏ qua ' + r.ten + ' – ICD ' + r.chanDoan); continue; }
          if (!coDinhDanh(r)) { bq.thieuDD.push(r.ten + (r.ns ? ' (' + r.ns + ')' : '')); log('⚠ ' + r.ten + ' – THIẾU MÃ BN / BHYT / ĐỊA CHỈ'); continue; }
          const g1 = NHOM.find((x) => x.id === nhom);
          if (!(await docThuocXN(r, g1, bq, khoang))) {
            if (r.ngoaiKhoang) bq.ngoaiKhoang.push(r.ten + (r.ma ? ' (' + r.ma + ')' : ''));
            else { bq.khongThuoc[nhom] = (bq.khongThuoc[nhom] || 0) + 1; log('bỏ qua ' + r.ten + ' – ' + g1.label + ' không có thuốc'); }
            continue;
          }
          r.cccd = await docCCCD(tr, r.ten);
          if (!r.cccd) bq.khongCC = (bq.khongCC || 0) + 1;
          log('✔ ' + r.ten + ' · ' + (r.ma || (maBHXH(r.bhyt) ? 'BHXH ' + maBHXH(r.bhyt) : 'địa chỉ')) + ' · ' + r.chanDoan + ' · ngày ' + hienNgay(r.ngayISO) + ' · ' + r.thuoc.length + ' thuốc · ' + r.xn.length + ' XN' + (r.cccd ? ' · có CCCD' : ' · không có CCCD'));
          out.push(r);
          if (!r.ma) r.hk = 'H:#' + (await bam(kq)).slice(0, 12);
          r.kqGhi = ghiLuotQuet(r, r.ngayISO);
          r.daGhi = true;
        } catch (e) {
          if (e && e.message === 'DUNG') return out;
          if (e && /^SAI_NGUOI/.test(e.message)) bq.saiNguoi.push(tenLuoi);
          else bq.loi++;
          log('⚠ không đọc được ' + tenLuoi + ': ' + (e && e.message || e));
        }
      }
      const next = nutTrangSau(HIS.luoiBN);
      if (!next || dungQuet) break;
      const snap = gridSnap(HIS.luoiBN);
      clickEl(next); trang++;
      await cho(() => gridSnap(HIS.luoiBN) !== snap, 10000, 'trang ' + trang);
      await choYen(() => gridSnap(HIS.luoiBN), 8000, 1000);
    }
    return out;
  }

  /* =====================================================================
   * 📤 XUẤT / 📥 NHẬP EXCEL
   * ===================================================================== */
  const COT = ['Mã BN', 'Họ tên', 'Ngày sinh', 'Ngày', 'ICD', 'Loại', 'Tên', 'Hàm lượng / Kết quả', 'Số lượng', 'Số ngày', 'Hướng dẫn sử dụng', 'Đường dùng', 'Tổng số XN', 'Số thẻ BHYT', 'Địa chỉ', 'Đánh dấu', 'Rút gọn', 'Lưu lúc', 'Lưu bởi', 'Số lần quét', 'Giới tính', 'Tên chẩn đoán', 'Số CCCD'];
  function xuatExcel() {
    if (!laMayXem() && !canDN()) return;
    if (typeof XLSX === 'undefined') { say('✖ Chưa tải được thư viện Excel (SheetJS) – kiểm tra mạng rồi tải lại trang.', '#c62828'); return; }
    const idx = docIdx(), wb = XLSX.utils.book_new(); let dong = 0;
    const v = (x) => (x == null ? '' : x);
    NHOM.forEach((g) => {
      const rows = [COT];
      idx[g.id].forEach((p) => {
        const bn = docBN(p.k); if (!bn) return;
        ngayCuaNhom(bn, g.id).sort().forEach((iso) => {
          const d = bn.ngay[iso], base = [bn.ma || '', bn.ten, bn.ns, hienNgay(iso), d.icd || ''];
          const thuoc = d.thuoc || [], xn = locXN(d.xn, g.id);
          const tail = [soXNTong(d), bn.bhyt || '', bn.dc || '', dauXN(d, g.id).map((x) => x.chu).join(', '), d.rutGon ? 'x' : '', d.quetLuc || '', d.quetBoi || '', d.lanQuet || 1, bn.gt || '', d.cdTen || '', bn.cccd || ''];
          if (!thuoc.length && !xn.length) rows.push(base.concat(['', '', '', '', '', '', ''], tail));
          thuoc.forEach((t) => rows.push(base.concat(['Thuốc', v(t.ten), v(t.ndhl), v(t.sl), v(t.songay), v(t.hdsd), v(t.dd)], tail)));
          xn.forEach((x) => rows.push(base.concat(['Xét nghiệm', v(x.ten), v(x.kq), '', '', '', ''], tail)));
        });
      });
      dong += rows.length - 1;
      const ws = XLSX.utils.aoa_to_sheet(rows);
      ws['!cols'] = [13, 24, 12, 12, 8, 11, 28, 16, 9, 8, 36, 10, 9, 17, 36, 18, 8, 20, 12, 8, 8, 36, 14].map((w) => ({ wch: w }));
      XLSX.utils.book_append_sheet(wb, ws, g.label);
    });
    const fn = 'QuanLyBenhAn_' + homNay() + '.xlsx';
    XLSX.writeFile(wb, fn);
    writeJSON(BK_KEY, Date.now());
    say('📤 Đã xuất ' + fn + ' (' + dong + ' dòng) – xem trong thư mục Downloads. Cất file ở nơi được phép lưu dữ liệu bệnh nhân.', '#2e7d32');
    render();
  }

  const COT_DS = ['STT', 'Mã BN', 'Họ tên', 'Ngày sinh', 'Giới tính', 'Số thẻ BHYT', 'Số CCCD', 'Địa chỉ', 'Số lần lấy thuốc', 'Lần đầu', 'Lần gần nhất', 'ICD gần nhất', 'Tên chẩn đoán gần nhất', 'Đánh dấu lần gần nhất', 'Ngoài ngưỡng lần gần nhất'];
  function xuatDanhSach() {
    if (!laMayXem() && !canDN()) return;
    if (typeof XLSX === 'undefined') { say('✖ Chưa tải được thư viện Excel (SheetJS) – kiểm tra mạng rồi tải lại trang.', '#c62828'); return; }
    const idx = docIdx(), wb = XLSX.utils.book_new(), dem = [];
    NHOM.forEach((g) => {
      const ds = [];
      idx[g.id].forEach((p) => {
        const bn = docBN(p.k); if (!bn) return;
        const ngays = ngayCuaNhom(bn, g.id).sort(); if (!ngays.length) return;
        const cuoi = ngays[ngays.length - 1], d = bn.ngay[cuoi];
        ds.push([bn.ma || '', bn.ten, bn.ns, bn.gt || '', bn.bhyt || '', bn.cccd || '', bn.dc || '', ngays.length, hienNgay(ngays[0]), hienNgay(cuoi), d.icd || '', d.cdTen || '', dauXN(d, g.id).map((x) => x.chu).join(', '), chuNgoaiNguong(ngoaiNguongNgay(d))]);
      });
      ds.sort((a, b) => boDau(a[1]).localeCompare(boDau(b[1])) || String(a[2]).localeCompare(String(b[2])));
      const ws = XLSX.utils.aoa_to_sheet([COT_DS].concat(ds.map((r, i) => [i + 1].concat(r))));
      ws['!cols'] = [5, 13, 24, 12, 8, 17, 14, 36, 9, 12, 12, 9, 36, 20, 28].map((w) => ({ wch: w }));
      XLSX.utils.book_append_sheet(wb, ws, g.label);
      dem.push(g.label + ' ' + ds.length);
    });
    const fn = 'DanhSachBenhNhan_' + homNay() + '.xlsx';
    XLSX.writeFile(wb, fn);
    say('📄 Đã xuất ' + fn + ' (' + dem.join(' · ') + ' người) – xem trong thư mục Downloads. Cất file ở nơi được phép lưu dữ liệu bệnh nhân.', '#2e7d32');
  }

  const isoNhap = (s) => {
    s = String(s || '').trim();
    let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3] + '-' + pad(m[2]) + '-' + pad(m[1]);
    m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return m[1] + '-' + pad(m[2]) + '-' + pad(m[3]);
    return '';
  };

  async function nhapExcel(file) {
    if (!laMayXem() && !canDN()) return;
    if (typeof XLSX === 'undefined') { say('✖ Chưa tải được thư viện Excel (SheetJS).', '#c62828'); return; }
    try {
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
      const gom = {}; let boDong = 0;
      wb.SheetNames.forEach((sn) => {
        const g = NHOM.find((x) => boDau(x.label) === boDau(sn) || boDau(x.id) === boDau(sn)); if (!g) return;
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: false, defval: '', dateNF: 'dd/mm/yyyy' });
        if (!rows.length) return;
        const hdr = rows[0].map((x) => boDau(x)), ci = (ten) => hdr.indexOf(boDau(ten));
        const c = { ma: ci('Mã BN'), ten: ci('Họ tên'), ns: ci('Ngày sinh'), ngay: ci('Ngày'), icd: ci('ICD'), loai: ci('Loại'), dv: ci('Tên'), hl: ci('Hàm lượng / Kết quả'), sl: ci('Số lượng'), sn: ci('Số ngày'), hd: ci('Hướng dẫn sử dụng'), dd: ci('Đường dùng'), tong: ci('Tổng số XN'), bh: ci('Số thẻ BHYT'), dc: ci('Địa chỉ'), rg: ci('Rút gọn'), luc: ci('Lưu lúc'), boi: ci('Lưu bởi'), lan: ci('Số lần quét'), gt: ci('Giới tính'), cdt: ci('Tên chẩn đoán'), cc: ci('Số CCCD') };
        if (c.ten < 0 || c.ngay < 0) { log('sheet ' + sn + ': không thấy cột Họ tên / Ngày – bỏ qua'); return; }
        const o = (r, i) => (i >= 0 && r[i] != null ? String(r[i]).trim() : '');
        rows.slice(1).forEach((r) => {
          if (!o(r, c.ten) || !o(r, c.ngay)) return;
          const iso = isoNhap(o(r, c.ngay)); if (!iso) { boDong++; return; }
          const bh = o(r, c.bh).toUpperCase().replace(/\s+/g, ''), dc = o(r, c.dc);
          const k = theoGop(khoaBN(o(r, c.ma), o(r, c.ten), o(r, c.ns), bh, dc));
          const bn = gom[k] || (gom[k] = { ma: o(r, c.ma), ten: o(r, c.ten), ns: chuanNS(o(r, c.ns)), bhyt: maBHXH(bh) ? bh : '', dc, nhom: g.id, ngay: {} });
          const d = bn.ngay[iso] || (bn.ngay[iso] = { nhom: g.id, icd: o(r, c.icd), thuoc: [], xn: [] });
          if (/x/i.test(o(r, c.rg))) d.rutGon = true;
          if (o(r, c.gt)) bn.gt = chuanGT(o(r, c.gt));
          if (chuanCCCD(o(r, c.cc))) bn.cccd = chuanCCCD(o(r, c.cc));
          if (o(r, c.cdt)) d.cdTen = o(r, c.cdt);
          if (o(r, c.luc)) d.quetLuc = o(r, c.luc);
          if (o(r, c.boi)) d.quetBoi = o(r, c.boi);
          const lan = o(r, c.lan); if (lan !== '' && !isNaN(+lan) && +lan > 0) d.lanQuet = +lan;
          const tong = o(r, c.tong); if (tong !== '' && !isNaN(+tong)) d.soXN = +tong;
          const loai = boDau(o(r, c.loai));
          if (loai === 'THUOC') d.thuoc.push({ ten: o(r, c.dv), ndhl: o(r, c.hl), sl: o(r, c.sl), songay: o(r, c.sn), dd: o(r, c.dd), hdsd: o(r, c.hd) });
          else if (loai === 'XET NGHIEM') d.xn.push({ ten: o(r, c.dv), kq: o(r, c.hl) });
        });
      });
      const ks = Object.keys(gom);
      if (!ks.length) { say('✖ File không có sheet ' + NHOM.map((g) => g.label).join(' / ') + ' đúng mẫu xuất.', '#c62828'); return; }
      if (!confirm('Nạp ' + ks.length + ' bệnh nhân từ ' + file.name + '?\nNgày trùng sẽ được thay bằng dữ liệu trong file; ngày khác giữ nguyên.')) return;
      const idx = docIdx(); let moi = 0;
      ks.forEach((k) => {
        const src = gom[k], cu = docBN(k); let bn;
        if (!cu) { moi++; bn = src; } else {
          bn = cu; Object.assign(bn.ngay, src.ngay);
          if (!bn.bhyt && src.bhyt) bn.bhyt = src.bhyt;
          if (!bn.dc && src.dc) bn.dc = src.dc;
          if (!bn.gt && src.gt) bn.gt = src.gt;
          if (!bn.cccd && src.cccd) bn.cccd = src.cccd;
        }
        chuanHoaBN(bn); ghiBN(k, bn);
        new Set(Object.values(src.ngay).map((d) => d.nhom)).forEach((n) => ganIdx(idx, n, k, bn));
      });
      ghiIdx(idx);
      say('📥 Đã nạp ' + ks.length + ' bệnh nhân (' + moi + ' người mới) từ ' + file.name + (boDong ? ' · ⚠ bỏ ' + boDong + ' dòng không đọc được ngày' : ''), boDong ? '#e65100' : '#2e7d32');
    } catch (e) { say('✖ Không đọc được file: ' + (e && e.message || e), '#c62828'); }
    render();
  }

  const moXem = (v) => { if (running) return; datCheDo('du'); xemKhac = v; render(); };
  /* =====================================================================
   * 2.9.0: ⚙ CÀI ĐẶT NHẮC XÉT NGHIỆM + NGƯỠNG KẾT QUẢ (lưu trên máy này)
   * ===================================================================== */
  const CD29_KEY = 'qlba.cd29.v1';
  const XN_TEN = { ALT: 'ALT (GPT)', AST: 'AST (GOT)', CHOL: 'Cholesterol', CREA: 'Creatinin', GLU: 'Glucose', HBA1C: 'HbA1c', HDL: 'HDL-C', LDL: 'LDL-C', TRIG: 'Triglycerid', URE: 'Ure', DGD: 'Điện giải', FT3: 'FT3', FT4: 'FT4', TSH: 'TSH', CNHH: 'Test giãn phế quản', TT: 'XN Tổng thể (trên ' + NGUONG_XN + ' XN)', NA: 'Na+', K: 'K+', CL: 'Cl' };
  const XN_NGUONG_DS = ['GLU', 'HBA1C', 'TSH', 'FT3', 'FT4', 'CHOL', 'TRIG', 'HDL', 'LDL', 'CREA', 'URE', 'ALT', 'AST', 'NA', 'K', 'CL'];
  const XN_XU_HUONG = ['HBA1C', 'GLU', 'TSH', 'FT3', 'FT4', 'LDL', 'HDL', 'CHOL', 'TRIG', 'CREA', 'URE', 'ALT', 'AST', 'NA', 'K', 'CL'];
  const CHU_KY_MAC_DINH = [{ nhom: 'DTD', xn: 'HBA1C', thang: 3 }, { nhom: 'TG', xn: 'TSH', thang: 6 }];
  let cd29Nho = null;
  const docCD29 = () => {
    if (cd29Nho) return cd29Nho;
    const c = readJSON(CD29_KEY, null) || {};
    cd29Nho = {
      chuKy: Array.isArray(c.chuKy) ? c.chuKy : CHU_KY_MAC_DINH.slice(),
      nguong: c.nguong && typeof c.nguong === 'object' ? c.nguong : {},
      loHenToiDa: typeof c.loHenToiDa === 'number' ? c.loHenToiDa : 90,
      taiDrive: c.taiDrive !== false,
    };
    return cd29Nho;
  };
  const ghiCD29 = (c) => { cd29Nho = null; writeJSON(CD29_KEY, c); };
  const XN_TAT_DS = XN_TG.concat(XN_CHUNG, XN_HH);
  const idXNTat = (ten) => { const t = boDau(ten), g = XN_TAT_DS.find((x) => x.co(t)); return g ? g.id : ''; };
  const khoaNguong = (ten) => {
    const id = idXNTat(ten);
    if (id !== 'DGD') return id;
    const c = conDG(ten);
    return c === 'Na+' ? 'NA' : c === 'K+' ? 'K' : c === 'Cl' ? 'CL' : '';
  };
  const docSoKQ = (kq) => { const m = String(kq == null ? '' : kq).replace(/,/g, '.').match(/-?\d+(?:\.\d+)?/); return m ? parseFloat(m[0]) : null; };
  const soNguong = (v) => (v === '' || v == null || isNaN(+v) ? null : +v);
  function vuotNguong(id, kq) {
    const ng = docCD29().nguong[id];
    if (!ng) return '';
    const v = docSoKQ(kq);
    if (v == null) return '';
    const thap = soNguong(ng.thap), cao = soNguong(ng.cao);
    if (cao != null && v > cao) return '↑';
    if (thap != null && v < thap) return '↓';
    return '';
  }
  const ngoaiNguongNgay = (d) => (d.xn || []).filter(coKQ).map((x) => {
    const id = khoaNguong(x.ten), c = id ? vuotNguong(id, x.kq) : '';
    return c ? { id, ten: XN_TEN[id] || x.ten, kq: String(x.kq).trim(), chieu: c } : null;
  }).filter(Boolean);
  const chuNgoaiNguong = (ds) => ds.map((x) => x.ten + ' ' + x.kq + ' ' + x.chieu).join(', ');
  const tdN = (...k) => h('td', { style: tdStyle }, ...k);
  const thN = (t) => h('th', { style: thStyle }, t);

  function moModal(title, rong) {
    const ov = h('div', { 'data-hisad-qlba-modal': '1', style: 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.45);z-index:2147483000;display:flex;align-items:center;justify-content:center' });
    const box = h('div', { style: 'background:#fff;border-radius:6px;padding:14px 16px;width:min(' + (rong || 520) + 'px,94vw);font-size:13px;color:#222;max-height:90vh;overflow:auto' }, h('div', { style: 'font-weight:700;font-size:14px;margin-bottom:8px' }, title));
    ov.append(box);
    document.body.append(ov);
    const dong = () => ov.remove();
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape') dong(); });
    return { box, dong };
  }

  function caiDatXN() {
    if (running) return;
    const c = docCD29();
    const { box, dong } = moModal('⚙ Cài đặt nhắc xét nghiệm & ngưỡng kết quả', 620);
    const nho = 'font-size:11px;color:#666;margin:2px 0 6px';
    box.append(h('div', { style: 'font-weight:700;margin:4px 0' }, '⏰ Chu kỳ xét nghiệm theo nhóm bệnh'),
      h('div', { style: nho }, 'Mỗi dòng: nhóm bệnh · xét nghiệm · quá bao nhiêu tháng chưa có kết quả thì nhắc. Chỉ tính bệnh nhân có lần lấy thuốc trong ' + HIEN_THANG + ' tháng gần đây. Lần khám cũ đã 🗄 rút gọn chỉ còn xét nghiệm chính (HbA1c, Glucose, TSH, FT3, FT4, test giãn phế quản) và số XN tổng thể.'));
    const bangCK = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, thN('Nhóm'), thN('Xét nghiệm'), thN('Nhắc sau'), thN('')));
    const dongCK = [];
    const themDong = (r) => {
      const sNhom = h('select', { style: 'padding:1px 3px' }, ...NHOM_TAT.map((g) => h('option', { value: g.id }, g.label)));
      sNhom.value = NHOM_TAT.some((g) => g.id === r.nhom) ? r.nhom : NHOM_TAT[0].id;
      const sXN = h('select', { style: 'padding:1px 3px' });
      const napXN = (muon) => {
        const ids = dsXN(sNhom.value).map((x) => x.id).concat(['TT']);
        sXN.innerHTML = '';
        ids.forEach((id) => sXN.append(h('option', { value: id }, XN_TEN[id] || id)));
        sXN.value = ids.includes(muon) ? muon : ids[0];
      };
      napXN(r.xn);
      sNhom.addEventListener('change', () => napXN(sXN.value));
      const oT = h('input', { type: 'number', min: '1', max: '60', value: String(r.thang || 3), style: 'width:56px;padding:1px 3px' });
      const o = { sNhom, sXN, oT };
      const tr = h('tr', {}, tdN(sNhom), tdN(sXN), tdN(oT, ' tháng'), tdN(btn('✖', () => { tr.remove(); dongCK.splice(dongCK.indexOf(o), 1); }, 'Bỏ dòng này', 'btn-default')));
      dongCK.push(o);
      bangCK.append(tr);
    };
    c.chuKy.forEach(themDong);
    box.append(bangCK, btn('➕ Thêm dòng', () => themDong({ nhom: NHOM_TAT[0].id, xn: '', thang: 6 }), '', 'btn-default'));

    box.append(h('div', { style: 'font-weight:700;margin:10px 0 2px' }, '🚩 Ngưỡng kết quả (đánh dấu chữ đỏ khi vượt)'),
      h('div', { style: nho }, 'Để trống = không đặt. Nhập theo đơn vị và khoảng tham chiếu của phòng xét nghiệm bệnh viện. Kết quả thấp hơn "Thấp" hiện ↓, cao hơn "Cao" hiện ↑ – trên cây, bảng xét nghiệm, Tóm tắt, Xu hướng và Danh sách đầy đủ.'));
    const bangNg = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, thN('Xét nghiệm'), thN('Thấp hơn'), thN('Cao hơn')));
    const oNg = {};
    XN_NGUONG_DS.forEach((id) => {
      const ng = c.nguong[id] || {};
      const a = h('input', { type: 'text', inputmode: 'decimal', value: ng.thap == null ? '' : String(ng.thap), style: 'width:80px;padding:1px 3px' });
      const b = h('input', { type: 'text', inputmode: 'decimal', value: ng.cao == null ? '' : String(ng.cao), style: 'width:80px;padding:1px 3px' });
      oNg[id] = { a, b };
      bangNg.append(h('tr', {}, tdN(XN_TEN[id] || id), tdN(a), tdN(b)));
    });
    box.append(bangNg);

    box.append(h('div', { style: 'font-weight:700;margin:10px 0 2px' }, '📅 Danh sách lỡ hẹn'));
    const oLH = h('input', { type: 'number', min: '0', max: '3650', value: String(c.loHenToiDa), style: 'width:70px;padding:1px 3px' });
    box.append(h('div', {}, 'Chỉ hiện người trễ hẹn tối đa ', oLH, ' ngày (0 = không giới hạn)'));

    box.append(h('div', { style: 'font-weight:700;margin:10px 0 2px' }, '✍ Ký số hàng loạt tờ điều trị'));
    const oDrive = h('input', { type: 'checkbox' }); oDrive.checked = c.taiDrive;
    box.append(h('label', { style: 'display:flex;gap:6px;margin:3px 0' }, oDrive, 'Tải file PDF đã ký lên Google Drive (chỉ máy quản trị có mã ghi + 🔑 đăng nhập quản trị)'));

    const luu = () => {
      const chuKy = [];
      for (const o of dongCK) {
        const n = parseInt(o.oT.value, 10);
        if (!(n >= 1 && n <= 60)) { say('✖ Chu kỳ phải từ 1 đến 60 tháng.', '#c62828'); return; }
        chuKy.push({ nhom: o.sNhom.value, xn: o.sXN.value, thang: n });
      }
      const nguong = {};
      for (const id of XN_NGUONG_DS) {
        const a = String(oNg[id].a.value).trim().replace(',', '.'), b = String(oNg[id].b.value).trim().replace(',', '.');
        if ((a && isNaN(+a)) || (b && isNaN(+b))) { say('✖ Ngưỡng ' + (XN_TEN[id] || id) + ' phải là số.', '#c62828'); return; }
        if (a || b) nguong[id] = { thap: a === '' ? '' : +a, cao: b === '' ? '' : +b };
      }
      const lh = parseInt(oLH.value, 10);
      ghiCD29({ chuKy, nguong, loHenToiDa: lh >= 0 ? lh : 90, taiDrive: oDrive.checked });
      dong();
      say('⚙ Đã lưu cài đặt nhắc xét nghiệm, ngưỡng kết quả, lỡ hẹn, ký số.', '#2e7d32');
      render();
    };
    box.append(h('div', { style: 'text-align:right;margin-top:10px' }, btn('Huỷ', dong, '', 'btn-default'), btn('💾 Lưu', luu, '', 'btn-primary')));
  }

  const tenSheet = (s) => String(s).replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31);
  const moBNTuBang = (nhom, k, ngay) => { if (running) return; sel = { nhom, bn: k, ngay: ngay || null, loai: null }; tim = ''; moRong = false; xemKhac = null; render(); };
  const dongBang = (tr) => {
    tr.style.cursor = 'pointer';
    tr.title = 'Bấm để mở bệnh nhân này trên cây';
    tr.addEventListener('mouseenter', () => { tr.style.background = '#e3f2fd'; });
    tr.addEventListener('mouseleave', () => { tr.style.background = ''; });
    return tr;
  };
  const dauBang = (tieuDe, ...nut) => h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:700;margin-bottom:3px;flex-wrap:wrap' }, tieuDe, h('span', { style: 'white-space:nowrap' }, ...nut, btn('✖ Đóng', () => { xemKhac = null; render(); }, '', 'btn-default')));
  const canXLSX = () => { if (typeof XLSX !== 'undefined') return true; say('✖ Chưa tải được thư viện Excel (SheetJS) – kiểm tra mạng rồi tải lại trang.', '#c62828'); return false; };

  /* =====================================================================
   * 2.9.0 – MỤC 1: ⏰ NHẮC XÉT NGHIỆM ĐẾN HẠN
   * ===================================================================== */
  const congThang = (iso, n) => {
    const [y, m, d] = iso.split('-').map(Number), mm = m - 1 + n, cuoi = new Date(y, mm + 1, 0).getDate();
    return isoCua(new Date(y, mm, Math.min(d, cuoi)));
  };
  function xnGanNhat(bn, xn) {
    for (const iso of Object.keys(bn.ngay || {}).sort().reverse()) {
      const d = bn.ngay[iso];
      if (xn === 'TT') { if (soXNTong(d) > NGUONG_XN) return { iso, kq: soXNTong(d) + ' XN' }; continue; }
      const x = (d.xn || []).find((y) => idXNTat(y.ten) === xn && (xn === 'CNHH' || coKQ(y)));
      if (x) return { iso, kq: xn === 'CNHH' ? 'có phiếu' : String(x.kq).trim() };
    }
    return null;
  }
  function dsNhacXN() {
    const c = docCD29(), idx = docIdx(), moc = mocTu(homNay(), HIEN_THANG), hn = homNay(), out = [];
    c.chuKy.forEach((rule) => {
      if (!NHOM.some((g) => g.id === rule.nhom)) return;
      const ds = [];
      (idx[rule.nhom] || []).forEach((p) => {
        const bn = docBN(p.k); if (!bn) return;
        const cuoi = ngayCuaNhom(bn, rule.nhom).sort().slice(-1)[0];
        if (!cuoi || cuoi < moc) return;
        const xn = xnGanNhat(bn, rule.xn), han = xn ? congThang(xn.iso, rule.thang) : '';
        if (xn && han > hn) return;
        ds.push({ p, bn, cuoi, xn, han, tre: han ? soNgayTu(han) : null });
      });
      const dt = (x) => (x.tre == null ? 1e9 : x.tre);
      ds.sort((a, b) => dt(b) - dt(a) || boDau(a.bn.ten).localeCompare(boDau(b.bn.ten)));
      out.push({ rule, ds });
    });
    return out;
  }
  const tenQuyTac = (r) => (nhanNhom(r.nhom) || r.nhom) + ' · ' + (XN_TEN[r.xn] || r.xn) + ' mỗi ' + r.thang + ' tháng';
  function veNhacXN() {
    const wrap = h('div', {}), ds = dsNhacXN(), tong = ds.reduce((s, x) => s + x.ds.length, 0);
    wrap.append(dauBang(h('span', {}, '⏰ ' + tong + ' lượt nhắc xét nghiệm đến hạn (bệnh nhân có lấy thuốc trong ' + HIEN_THANG + ' tháng gần đây)'),
      btn('⚙ Cài đặt', () => caiDatXN(), 'Đặt chu kỳ xét nghiệm từng nhóm', 'btn-default'), btn('📄 Xuất Excel', () => xuatNhacXN(), '', 'btn-success')));
    if (!ds.length) wrap.append(h('div', { style: 'color:#888;font-size:12px;padding:4px 6px' }, 'Chưa đặt chu kỳ nào cho các nhóm đang xem – bấm ⚙ Cài đặt.'));
    ds.forEach(({ rule, ds: dsr }) => {
      wrap.append(h('div', { style: 'margin:6px 0 2px;font-weight:700' }, tenQuyTac(rule) + ' (' + dsr.length + ')'));
      if (!dsr.length) { wrap.append(h('div', { style: 'color:#888;font-size:12px;padding:2px 6px' }, 'không có ai đến hạn')); return; }
      const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, ['Họ tên', 'Ngày sinh', 'Mã BN', 'Lần lấy thuốc gần nhất', 'Lần XN gần nhất', 'Kết quả', 'Đến hạn từ', 'Trễ'].map(thN)));
      dsr.forEach((x) => {
        const tr = dongBang(h('tr', {}, tdN(x.bn.ten), tdN(x.bn.ns || ''), tdN(x.bn.ma || ''), tdN(hienNgay(x.cuoi)), tdN(x.xn ? hienNgay(x.xn.iso) : h('b', { style: 'color:#c62828' }, 'chưa có')), tdN(x.xn ? x.xn.kq : ''), tdN(x.han ? hienNgay(x.han) : ''), tdN(x.tre == null ? '' : x.tre === 0 ? 'hôm nay' : x.tre + ' ngày')));
        tr.addEventListener('click', () => moBNTuBang(rule.nhom, x.p.k, x.cuoi));
        tb.append(tr);
      });
      wrap.append(tb);
    });
    return wrap;
  }
  function xuatNhacXN() {
    if (!canXLSX()) return;
    const wb = XLSX.utils.book_new(), ds = dsNhacXN(), ten = new Set();
    ds.forEach(({ rule, ds: dsr }) => {
      const rows = [['STT', 'Họ tên', 'Ngày sinh', 'Mã BN', 'Lần lấy thuốc gần nhất', 'Lần XN gần nhất', 'Kết quả', 'Đến hạn từ', 'Số ngày trễ']].concat(dsr.map((x, i) => [i + 1, x.bn.ten, x.bn.ns || '', x.bn.ma || '', hienNgay(x.cuoi), x.xn ? hienNgay(x.xn.iso) : 'chưa có', x.xn ? x.xn.kq : '', x.han ? hienNgay(x.han) : '', x.tre == null ? '' : x.tre]));
      const ws = XLSX.utils.aoa_to_sheet(rows);
      ws['!cols'] = [5, 24, 12, 13, 14, 14, 12, 12, 10].map((w) => ({ wch: w }));
      let tn = tenSheet(rule.nhom + ' ' + rule.xn + ' ' + rule.thang + 'th'), i = 2;
      while (ten.has(tn)) tn = tenSheet(rule.nhom + ' ' + rule.xn + ' ' + rule.thang + 'th ' + i++);
      ten.add(tn);
      XLSX.utils.book_append_sheet(wb, ws, tn);
    });
    if (!ds.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Chưa đặt chu kỳ xét nghiệm']]), 'Nhac XN');
    const fn = 'NhacXetNghiem_' + homNay() + '.xlsx';
    XLSX.writeFile(wb, fn);
    say('📄 Đã xuất ' + fn + ' – xem trong thư mục Downloads. Cất file ở nơi được phép lưu dữ liệu bệnh nhân.', '#2e7d32');
  }

  /* =====================================================================
   * 2.9.0 – MỤC 2: 📅 DANH SÁCH LỠ HẸN TÁI KHÁM
   * (ngày hẹn = Ngày Lấy Thuốc Gần Nhất + số ngày thuốc, đã qua mà chưa có lượt khám mới trong dữ liệu)
   * ===================================================================== */
  let lhPhong = 'all';
  function dsLoHen() {
    const c = docCD29(), hn = homNay();
    return dsLichHen().ds.filter((x) => x.hen < hn).map((x) => Object.assign({ tre: soNgayTu(x.hen) }, x))
      .filter((x) => !c.loHenToiDa || x.tre <= c.loHenToiDa)
      .sort((a, b) => b.tre - a.tre || boDau(a.bn.ten).localeCompare(boDau(b.bn.ten)));
  }
  function veLoHen() {
    const c = docCD29(), wrap = h('div', {});
    const oPh = h('select', { style: 'padding:1px 4px;font-weight:400' }, h('option', { value: 'all' }, 'Tất cả phòng'), ...PHONG.map((p) => h('option', { value: p.id }, p.label)));
    oPh.value = lhPhong;
    oPh.addEventListener('change', () => { lhPhong = oPh.value; render(); });
    const ds = dsLoHen().filter((x) => lhPhong === 'all' || x.phong === lhPhong);
    wrap.append(dauBang(h('span', {}, '📅 ' + ds.length + ' bệnh nhân lỡ hẹn tái khám' + (c.loHenToiDa ? ' (trễ tối đa ' + c.loHenToiDa + ' ngày)' : ''), ' ', oPh),
      btn('⚙', () => caiDatXN(), 'Đổi số ngày trễ tối đa', 'btn-default'), btn('📄 Xuất Excel', () => xuatLoHen(ds), '', 'btn-success')));
    wrap.append(h('div', { style: 'font-size:11px;color:#888;margin-bottom:3px' }, 'Ngày hẹn = Ngày Lấy Thuốc Gần Nhất + số ngày thuốc. Người đã đến khám nhưng chưa 🩺 xuất dữ liệu lượt mới cũng hiện ở đây – bấm 🩺 trước khi gọi điện nhắc.'));
    if (!ds.length) { wrap.append(h('div', { style: 'color:#888;font-size:12px;padding:2px 6px' }, 'không có')); return wrap; }
    const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, ['Họ tên', 'Ngày sinh', 'Mã BN', 'Phòng', 'Nhóm', 'Ngày Lấy Thuốc Gần Nhất', 'Số ngày thuốc', 'Ngày hẹn', 'Trễ'].map(thN)));
    ds.forEach((x) => {
      const tr = dongBang(h('tr', {}, tdN(x.bn.ten), tdN(x.bn.ns || ''), tdN(x.bn.ma || ''), tdN(x.phong), tdN(nhanNhom(x.nhom) || ''), tdN(hienNgay(x.lay)), tdN(String(x.sn)), tdN(hienNgay(x.hen) + ' (' + LH_THU_NGAN[isoDate(x.hen).getDay()] + ')'), tdN(h('b', { style: 'color:' + (x.tre > 30 ? '#c62828' : '#e65100') }, x.tre + ' ngày'))));
      tr.addEventListener('click', () => moBNTuBang(x.nhom, x.k, x.lay));
      tb.append(tr);
    });
    wrap.append(tb);
    return wrap;
  }
  function xuatLoHen(ds) {
    if (!canXLSX()) return;
    const rows = [['STT', 'Họ tên', 'Ngày sinh', 'Mã BN', 'Phòng', 'Nhóm', 'Ngày Lấy Thuốc Gần Nhất', 'Số ngày thuốc', 'Ngày hẹn', 'Số ngày trễ']].concat(ds.map((x, i) => [i + 1, x.bn.ten, x.bn.ns || '', x.bn.ma || '', x.phong, nhanNhom(x.nhom) || '', hienNgay(x.lay), x.sn, hienNgay(x.hen), x.tre]));
    const wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [5, 24, 12, 13, 7, 16, 14, 8, 12, 10].map((w) => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws, 'Lo hen');
    const fn = 'LoHenTaiKham_' + homNay() + '.xlsx';
    XLSX.writeFile(wb, fn);
    say('📄 Đã xuất ' + fn + ' (' + ds.length + ' người) – xem trong thư mục Downloads. Cất file ở nơi được phép lưu dữ liệu bệnh nhân.', '#2e7d32');
  }

  /* =====================================================================
   * 2.9.0 – MỤC 3: 📈 XU HƯỚNG XÉT NGHIỆM TỪNG BỆNH NHÂN
   * ===================================================================== */
  function duongNho(diem) {
    const NS = 'http://www.w3.org/2000/svg', W = 130, H = 30, so = diem.map((x, i) => ({ i, v: x ? docSoKQ(x.kq) : null, ng: x && x.ng })).filter((x) => x.v != null);
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    if (so.length < 2) return svg;
    const mn = Math.min(...so.map((x) => x.v)), mx = Math.max(...so.map((x) => x.v)), n = Math.max(1, diem.length - 1);
    const X = (i) => 4 + (i / n) * (W - 8), Y = (v) => (mx === mn ? H / 2 : H - 4 - ((v - mn) / (mx - mn)) * (H - 8));
    const pl = document.createElementNS(NS, 'polyline');
    pl.setAttribute('points', so.map((x) => X(x.i).toFixed(1) + ',' + Y(x.v).toFixed(1)).join(' '));
    pl.setAttribute('fill', 'none'); pl.setAttribute('stroke', '#1565c0'); pl.setAttribute('stroke-width', '1.5');
    svg.append(pl);
    so.forEach((x) => {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', X(x.i).toFixed(1)); c.setAttribute('cy', Y(x.v).toFixed(1)); c.setAttribute('r', x.ng ? '3' : '2');
      c.setAttribute('fill', x.ng ? '#c62828' : '#1565c0');
      svg.append(c);
    });
    return svg;
  }
  function veXuHuong() {
    const wrap = h('div', {}), bn = sel.bn ? docBN(sel.bn) : null;
    wrap.append(dauBang(h('span', {}, '📈 Xu hướng xét nghiệm' + (bn ? ': ' + bn.ten + (bn.ns ? ' · ' + bn.ns : '') : '')), btn('⚙ Ngưỡng', () => caiDatXN(), 'Đặt ngưỡng kết quả', 'btn-default')));
    if (!bn) { wrap.append(h('div', { style: 'color:#888;font-size:12px;padding:4px 6px' }, 'Chọn bệnh nhân trên cây trước.')); return wrap; }
    const bang = {};
    Object.keys(bn.ngay || {}).sort().forEach((iso) => (bn.ngay[iso].xn || []).filter(coKQ).forEach((x) => {
      const id = khoaNguong(x.ten);
      if (!id || !XN_XU_HUONG.includes(id)) return;
      (bang[id] = bang[id] || {})[iso] = String(x.kq).trim();
    }));
    const ids = XN_XU_HUONG.filter((id) => bang[id]);
    if (!ids.length) { wrap.append(h('div', { style: 'color:#888;font-size:12px;padding:4px 6px' }, 'Chưa có kết quả xét nghiệm nào trong dữ liệu của bệnh nhân này.')); return wrap; }
    const cot = Object.keys(bn.ngay).sort().filter((iso) => ids.some((id) => bang[id][iso])).slice(-12);
    const tb = h('table', { style: 'border-collapse:collapse;font-size:12px' }, h('tr', {}, thN('Xét nghiệm'), thN('Biểu đồ'), ...cot.map((iso) => thN(hienNgay(iso)))));
    ids.forEach((id) => {
      const diem = cot.map((iso) => { const kq = bang[id][iso]; return kq == null ? null : { kq, ng: vuotNguong(id, kq) }; });
      if (!diem.some(Boolean)) return;
      tb.append(h('tr', {}, tdN(h('b', {}, XN_TEN[id] || id)), tdN(duongNho(diem)), ...diem.map((x) => h('td', { style: tdStyle + ';text-align:center;white-space:nowrap;' + (x && x.ng ? 'color:#c62828;font-weight:700;background:#ffebee' : '') }, x ? x.kq + (x.ng ? ' ' + x.ng : '') : ''))));
    });
    wrap.append(h('div', { style: 'overflow-x:auto' }, tb),
      h('div', { style: 'font-size:11px;color:#888;margin-top:3px' }, 'Tối đa 12 lần gần nhất có kết quả. Lần khám cũ đã 🗄 rút gọn chỉ còn xét nghiệm chính của nhóm. Chấm đỏ = ngoài ngưỡng đã đặt trong ⚙.'));
    return wrap;
  }

  /* =====================================================================
   * 2.9.0 – MỤC 5: 📊 THỐNG KÊ THEO THÁNG (theo nhóm và phòng P104 / P105)
   * ===================================================================== */
  let tkThang = homNay().slice(0, 7);
  function tinhThongKe() {
    const idx = docIdx(), T = {}, trong = {}, ks = new Set();
    const o = (m, key) => { const a = T[m] || (T[m] = {}); return a[key] || (a[key] = { luot: 0, bn: new Set(), moi: new Set(), coXN: 0, xnTT: 0 }); };
    const phongCua = (gid) => (PHONG.find((p) => p.nhom.includes(gid)) || {}).id || '';
    NHOM.forEach((g) => { trong[g.id] = new Set(idx[g.id].map((p) => p.k)); idx[g.id].forEach((p) => ks.add(p.k)); });
    ks.forEach((k) => {
      const bn = docBN(k); if (!bn) return;
      const dauPh = {};
      NHOM.forEach((g) => {
        if (!trong[g.id].has(k)) return;
        const ngays = ngayCuaNhom(bn, g.id).sort();
        if (!ngays.length) return;
        o(ngays[0].slice(0, 7), g.id).moi.add(k);
        const ph = phongCua(g.id);
        if (ph && (!dauPh[ph] || ngays[0] < dauPh[ph])) dauPh[ph] = ngays[0];
        ngays.forEach((iso) => {
          const d = bn.ngay[iso], m = iso.slice(0, 7), coXN = soXNTong(d) > 0 || (d.xn || []).some((x) => idXNTat(x.ten) === 'CNHH');
          [g.id].concat(ph ? ['P:' + ph] : []).forEach((key) => {
            const x = o(m, key);
            x.luot++; x.bn.add(k);
            if (coXN) x.coXN++;
            if (soXNTong(d) > NGUONG_XN) x.xnTT++;
          });
        });
      });
      Object.keys(dauPh).forEach((ph) => o(dauPh[ph].slice(0, 7), 'P:' + ph).moi.add(k));
    });
    return T;
  }
  const thangLui = (ym, n) => { const [y, m] = ym.split('-').map(Number), d = new Date(y, m - 1 - n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
  const hienThang = (ym) => ym.slice(5, 7) + '/' + ym.slice(0, 4);
  function dongThongKe(T, thang) {
    const a = T[thang] || {}, ra = [];
    const mot = (key, ten) => { const x = a[key] || { luot: 0, bn: new Set(), moi: new Set(), coXN: 0, xnTT: 0 }; return [ten, x.luot, x.bn.size, x.moi.size, x.coXN, x.xnTT]; };
    NHOM.forEach((g) => ra.push(mot(g.id, g.label)));
    PHONG.forEach((p) => { if (p.nhom.some((n) => NHOM.some((g) => g.id === n))) ra.push(mot('P:' + p.id, 'Phòng ' + p.label)); });
    return ra;
  }
  const COT_TK = ['Nhóm / phòng', 'Lượt khám', 'Số bệnh nhân khám', 'Bệnh nhân mới', 'Lượt có xét nghiệm', 'Lượt XN Tổng thể'];
  function veThongKe() {
    const wrap = h('div', {}), T = tinhThongKe();
    const oT = h('input', { type: 'month', value: tkThang, style: 'padding:1px 4px;font-weight:400' });
    oT.addEventListener('change', () => { if (/^\d{4}-\d{2}$/.test(oT.value)) { tkThang = oT.value; render(); } });
    wrap.append(dauBang(h('span', {}, '📊 Thống kê tháng ', oT), btn('📄 Xuất Excel', () => xuatThongKe(T), '', 'btn-success')));
    const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, COT_TK.map(thN)));
    dongThongKe(T, tkThang).forEach((r) => tb.append(h('tr', { style: /^Phòng/.test(r[0]) ? 'font-weight:700;background:#f1f8e9' : '' }, r.map((v) => tdN(String(v))))));
    wrap.append(tb);
    const thang12 = []; for (let i = 11; i >= 0; i--) thang12.push(thangLui(tkThang, i));
    const tb2 = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%;margin-top:6px' }, h('tr', {}, thN('Lượt khám theo tháng'), ...NHOM.map((g) => thN(g.label)), thN('Tổng')));
    thang12.forEach((m) => {
      const a = T[m] || {}, so = NHOM.map((g) => (a[g.id] ? a[g.id].luot : 0));
      tb2.append(h('tr', { style: m === tkThang ? 'background:#e3f2fd;font-weight:700' : '' }, tdN(hienThang(m)), ...so.map((v) => tdN(String(v))), tdN(String(so.reduce((s, v) => s + v, 0)))));
    });
    wrap.append(tb2, h('div', { style: 'font-size:11px;color:#888;margin-top:3px' }, 'Theo dữ liệu đã lưu trên máy (mỗi ngày lấy thuốc = 1 lượt). Bệnh nhân mới = lần đầu có trong dữ liệu của nhóm / phòng. Phòng đếm mỗi người 1 lần dù khám nhiều nhóm.'));
    return wrap;
  }
  function xuatThongKe(T) {
    if (!canXLSX()) return;
    const wb = XLSX.utils.book_new();
    const ws1 = XLSX.utils.aoa_to_sheet([COT_TK].concat(dongThongKe(T, tkThang)));
    ws1['!cols'] = [44, 10, 12, 12, 12, 12].map((w) => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws1, tenSheet('Thang ' + hienThang(tkThang).replace('/', '-')));
    const rows = [['Tháng'].concat(NHOM.map((g) => g.label), ['Tổng'])];
    for (let i = 11; i >= 0; i--) {
      const m = thangLui(tkThang, i), a = T[m] || {}, so = NHOM.map((g) => (a[g.id] ? a[g.id].luot : 0));
      rows.push([hienThang(m)].concat(so, [so.reduce((s, v) => s + v, 0)]));
    }
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), '12 thang');
    const fn = 'ThongKe_' + tkThang + '.xlsx';
    XLSX.writeFile(wb, fn);
    say('📄 Đã xuất ' + fn + ' – xem trong thư mục Downloads.', '#2e7d32');
  }

  /* =====================================================================
   * 2.9.0 – MỤC 6–12: ✍ KÝ SỐ HÀNG LOẠT TỜ ĐIỀU TRỊ
   * - Chỉ ký bằng chứng thư của CHÍNH người đang đăng nhập HIS / CA trên máy này.
   * - Người dùng phải có mặt, tick danh sách và bấm "Ký N tờ". Script KHÔNG lưu, KHÔNG gõ mật khẩu / mã PIN CA:
   *   ô mật khẩu trên popup CA còn trống thì chờ người dùng tự nhập, có nội dung rồi mới bấm nút Ký.
   * - ⚠ ID các nút bên dưới lấy theo P104 (hồ sơ "Ký tờ điều trị"); ô nào ghi "chưa có" thì người dùng gửi ID để điền.
   * ===================================================================== */
  const KY = {
    nutMoTo: '',                                   // ⚠ chưa có: nút mở tờ điều trị (để trống = bấm Ký số ngay trên trang Khám bệnh như P104)
    nutKySo: '#toolbarIdbtnKySO',                  // nút "Ký số" trên thanh công cụ (P104 B1)
    mucKyTo: '#toolbarIdgroup_2_6_CA > a',         // mục "Ký tờ điều trị" trong menu Ký số (P104 B2)
    nutKyCA: '#btnKyCa',                           // nút Ký trên popup CA (P104 B3)
    khungCA: { id: 'divCALOGINifmView', src: 'CA_LOGIN_FORM' },
    nutOK: '#alertify-ok',                         // nút OK hộp thoại HIS
    chuThanhCong: ['thanh cong', 'da ky'],
    chuXacNhan: ['ban co muon ky', 'ban co chac', 'xac nhan ky'],
    chuLoi: ['loi', 'that bai', 'khong thanh cong', 'het han', 'het phien', 'chua dang nhap', 'sai ma pin', 'sai mat khau', 'khong tim thay chung thu', 'khong ket noi'],
    hostTep: ['onehealth2.vncare.vn'],
    choCA: 180000,        // chờ popup CA + người dùng nhập PIN (ms)
    choKetQua: 90000,     // chờ HIS báo kết quả sau khi bấm Ký (ms)
    choTep: 12000,        // chờ file PDF sau khi ký (ms) – 2.9.1: CA tự mở link onehealth2 …/jasper/….pdf
    nghi: 1500,           // nghỉ giữa 2 tờ (ms)
  };
  const KYLS_KEY = 'qlba.kyLS.v1', HDT_KEY = 'qlba.hangDoiTep.v1', HDT_TOI_DA = 30, HDT_MB = 20;
  const ky = { ds: [], loc: { tu: '', den: '', nhom: null }, kq: [], dangChay: false, log: [], canhBao: '' };
  const kyLog = (s) => { const d = new Date(); ky.log.push(pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) + ' ' + s); if (ky.log.length > 800) ky.log.splice(0, 200); log('[ký] ' + s); };
  const coChu = (t, ds) => { const s = ' ' + boDau(t).replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ') + ' '; return ds.some((x) => s.includes(' ' + boDau(x) + ' ')); };
  const docKyLS = () => { const x = readJSON(KYLS_KEY, {}) || {}, moc = Date.now() - 60 * 86400000; let doi = false; Object.keys(x).forEach((k) => { if (!(x[k] && x[k].luc > moc)) { delete x[k]; doi = true; } }); if (doi) writeJSON(KYLS_KEY, x); return x; };
  const ghiKyLS = (id, o) => { const x = docKyLS(); x[id] = Object.assign({ luc: Date.now() }, o); writeJSON(KYLS_KEY, x); };
  const qsHien = (s) => { if (!s) return null; for (const d of allDocs()) for (const n of d.querySelectorAll(s)) if (vis(n)) return n; return null; };

  // ---- Hộp thoại HIS (alertify) đang hiện ----
  function alertHien() {
    for (const d of allDocs()) for (const b of d.querySelectorAll(KY.nutOK)) {
      if (!vis(b) || b.closest('.alertify-hidden')) continue;
      const m = d.querySelector('.alertify-message');
      return { nut: b, chu: m ? String(m.textContent).replace(/\s+/g, ' ').trim() : '' };
    }
    return null;
  }

  // ---- Đọc lưới bệnh nhân trang Khám bệnh ----
  const COT_NGAY = ['NGAYTIEPNHAN', 'NGAYKHAM', 'NGAY_TIEPNHAN', 'THOIGIANVAOVIEN', 'NGAYVAOVIEN', 'NGAYDANGKY', 'NGAYTAO'];
  const COT_MA = ['MABENHNHAN', 'MABENHAN', 'MA_BENHNHAN'];
  const COT_NS = ['NGAYSINH', 'NAMSINH'];
  const COT_ICD = ['MACHANDOANRAVIEN', 'MACHANDOAN', 'MAICD', 'CHANDOAN'];
  const motCot = (tr, ds) => { for (const c of ds) { const v = cell(tr, HIS.luoiBN, c); if (v) return v; } return ''; };
  function timBNDuLieu(ma, ten, ns) {
    const idx = docIdx(), ds = [].concat(...NHOM.map((g) => idx[g.id].map((p) => Object.assign({ g: g.id }, p))));
    if (ma) { const k = theoGop('MA:' + String(ma).trim().toUpperCase()), x = ds.filter((p) => p.k === k); if (x.length) return x; }
    const goc = boDau(ten) + '|' + chuanNS(ns), x = ds.filter((p) => boDau(p.ten) + '|' + chuanNS(p.ns) === goc);
    if (x.length || ns) return x;
    const cungTen = ds.filter((p) => boDau(p.ten) === boDau(ten));
    return new Set(cungTen.map((p) => p.k)).size === 1 ? cungTen : [];   // lưới không có ngày sinh: chỉ nhận khi tên là duy nhất
  }
  async function docLuoiKy() {
    const luoi = await cho(() => byId(HIS.luoiBN), 5000, 'lưới bệnh nhân #' + HIS.luoiBN + ' (mở trang Khám bệnh trước)');
    await chonNhieuDong(HIS.luoiBN);
    const ls = docKyLS(), ra = [];
    let mot = '';
    try { const k = docKhoang(); if (k.tu === k.den) mot = k.tu; } catch (_) {}
    Array.from(byId(HIS.luoiBN).querySelectorAll('tr.jqgrow')).forEach((tr) => {
      const id = cell(tr, HIS.luoiBN, 'KHAMBENHID'), ten = cell(tr, HIS.luoiBN, 'TENBENHNHAN');
      if (!id || !ten) return;
      const ma = motCot(tr, COT_MA), nsL = chuanNS(motCot(tr, COT_NS));
      const ngay = isoTuChu(motCot(tr, COT_NGAY)) || mot;   // không có cột ngày: dùng ngày HIS đang lọc (nếu Từ = Đến)
      const dl = timBNDuLieu(ma, ten, nsL);
      const k = dl.length ? dl[0].k : '', bn = k ? docBN(k) : null;
      const icdNhom = nhomTuChanDoan(motCot(tr, COT_ICD));
      const nhoms = [...new Set(dl.map((p) => p.g))];
      const nhom = icdNhom && (!nhoms.length || nhoms.includes(icdNhom)) ? icdNhom : nhoms.length === 1 ? nhoms[0] : nhoms.length ? (bn && bn.ngay && bn.ngay[ngay] ? nhomNgay(bn, bn.ngay[ngay]) : '') || nhoms[0] : icdNhom || '';
      const ns = nsL || (bn ? bn.ns : '') || (dl[0] && dl[0].ns) || '';
      ra.push({ id, ten, ma, ns, ngay, nhom: nhom || '?', k, cccd: chuanCCCD((dl[0] && dl[0].cccd) || ''), daKy: !!(ls[id] && ls[id].ok), chon: !(ls[id] && ls[id].ok) });
    });
    ky.canhBao = (nutTrangSau(HIS.luoiBN) ? '⚠ Lưới HIS còn trang sau – chỉ đọc được trang đang mở (' + ra.length + ' dòng). Ký xong trang này rồi chuyển trang và bấm ⟳ Đọc lại lưới. ' : '') + (luoi && !ra.length ? '⚠ Lưới không có dòng nào có KHAMBENHID.' : '');
    return ra;
  }
  const locKy = () => ky.ds.filter((x) => (!ky.loc.tu || !x.ngay || x.ngay >= ky.loc.tu) && (!ky.loc.den || !x.ngay || x.ngay <= ky.loc.den) && (!ky.loc.nhom || ky.loc.nhom.has(x.nhom)));
  async function moKySo() {
    if (running) return;
    if (laMayXem()) { say('✖ Máy xem không dùng ký số hàng loạt.', '#c62828'); return; }
    if (!canDN()) return;
    xemKhac = 'kyso'; ky.kq = []; render();
    await napLuoiKy();
  }
  async function napLuoiKy() {
    say('✍ Đang đọc lưới bệnh nhân trên HIS…');
    try {
      ky.ds = await docLuoiKy();
      try { const k = docKhoang(); if (!ky.loc.tu) { ky.loc.tu = k.tu; ky.loc.den = k.den; } } catch (_) {}
      if (!ky.loc.nhom) ky.loc.nhom = new Set(NHOM.map((g) => g.id).concat(['?']));
      say('✍ Đã đọc ' + ky.ds.length + ' dòng trên lưới HIS. Lọc theo ngày / nhóm, tick tờ cần ký rồi bấm "Ký … tờ".', '#1565c0');
    } catch (e) { ky.ds = []; say('✖ ' + (e && e.message || e), '#c62828'); }
    render();
  }

  function veKySo() {
    const wrap = h('div', {});
    if (ky.dangChay || ky.kq.length) return veBaoCaoKy(wrap);
    wrap.append(dauBang(h('span', {}, '✍ Ký số hàng loạt tờ điều trị'), btn('⟳ Đọc lại lưới', () => napLuoiKy(), 'Đọc lại danh sách bệnh nhân đang hiện trên lưới HIS', 'btn-default'), btn('⚙ ID nút', () => xemIDKy(), 'Xem ID các nút ký đang dùng', 'btn-default')));
    wrap.append(h('div', { style: 'font-size:11px;color:#1b5e20;background:#e8f5e9;border-radius:4px;padding:3px 6px;margin-bottom:4px' }, '🔐 Ký bằng chứng thư của chính anh/chị đang đăng nhập HIS trên máy này. Script không lưu và không gõ mật khẩu / mã PIN CA: ô PIN còn trống thì chờ anh/chị tự nhập.'));
    const oTu = h('input', { type: 'date', value: ky.loc.tu || '', style: 'padding:1px 3px' }), oDen = h('input', { type: 'date', value: ky.loc.den || '', style: 'padding:1px 3px' });
    oTu.addEventListener('change', () => { ky.loc.tu = oTu.value; render(); });
    oDen.addEventListener('change', () => { ky.loc.den = oDen.value; render(); });
    const nhomO = NHOM.map((g) => ({ id: g.id, ten: g.label })).concat([{ id: '?', ten: 'Chưa rõ nhóm' }]).map((g) => {
      const c = h('input', { type: 'checkbox' }); c.checked = !ky.loc.nhom || ky.loc.nhom.has(g.id);
      c.addEventListener('change', () => { if (!ky.loc.nhom) ky.loc.nhom = new Set(); if (c.checked) ky.loc.nhom.add(g.id); else ky.loc.nhom.delete(g.id); render(); });
      return h('label', { style: 'margin-right:8px;white-space:nowrap' }, c, ' ' + g.ten);
    });
    wrap.append(h('div', { style: 'margin:2px 0' }, 'Ngày khám từ ', oTu, ' đến ', oDen), h('div', { style: 'margin:2px 0;font-size:12px' }, ...nhomO));
    if (ky.canhBao) wrap.append(h('div', { style: 'color:#e65100;font-size:12px;margin:2px 0' }, ky.canhBao));
    const ds = locKy(), soChon = ds.filter((x) => x.chon).length;
    const cTat = h('input', { type: 'checkbox' }); cTat.checked = ds.length > 0 && soChon === ds.length;
    cTat.addEventListener('change', () => { ds.forEach((x) => { x.chon = cTat.checked; }); render(); });
    const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, h('th', { style: thStyle }, cTat), ...['Họ tên', 'Ngày sinh', 'Mã BN', 'Ngày khám', 'Nhóm', 'CCCD', 'Ghi chú'].map(thN)));
    ds.forEach((x) => {
      const c = h('input', { type: 'checkbox' }); c.checked = x.chon;
      c.addEventListener('change', () => { x.chon = c.checked; render(); });
      tb.append(h('tr', { style: x.daKy ? 'color:#888' : '' }, tdN(c), tdN(x.ten), tdN(x.ns || ''), tdN(x.ma || ''), tdN(x.ngay ? hienNgay(x.ngay) : '?'), tdN(x.nhom === '?' ? 'chưa rõ' : nhanNhom(x.nhom) || x.nhom), tdN(x.cccd ? duoiCC(x.cccd) : x.ns ? 'dùng ngày sinh' : h('b', { style: 'color:#e65100' }, 'thiếu')), tdN(x.daKy ? '✔ đã ký trong 60 ngày qua' : '')));
    });
    wrap.append(h('div', { style: 'max-height:320px;overflow:auto;margin:4px 0' }, tb));
    const hd = docHangDoi();
    wrap.append(h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap' },
      h('b', {}, 'Đã chọn ' + soChon + ' / ' + ds.length + ' tờ' + (ky.ds.length !== ds.length ? ' (lưới có ' + ky.ds.length + ' dòng)' : '')),
      h('span', {}, hd.length ? btn('☁ Gửi lại ' + hd.length + ' tệp chờ', () => xuLyHangDoi(false), 'Gửi các file PDF đang chờ lên Google Drive', 'btn-default') : '',
        btn('✍ Ký ' + soChon + ' tờ', () => xacNhanKy(), 'Xem danh sách rồi xác nhận trước khi ký', soChon ? 'btn-primary' : 'btn-default'))));
    return wrap;
  }
  function xemIDKy() {
    const { box, dong } = moModal('⚙ ID nút dùng khi ký số hàng loạt', 560);
    const ds = [['Nút mở tờ điều trị', KY.nutMoTo], ['Nút Ký số', KY.nutKySo], ['Mục Ký tờ điều trị', KY.mucKyTo], ['Nút Ký trên popup CA', KY.nutKyCA], ['Nút OK hộp thoại', KY.nutOK]];
    box.append(h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, ...ds.map(([a, b]) => h('tr', {}, tdN(a), tdN(b ? h('code', {}, b) : h('b', { style: 'color:#e65100' }, 'chưa có'), b ? (qs(b) ? ' ✔ thấy trên trang' : ' (chưa thấy trên trang đang mở)') : '')))),
      h('div', { style: 'font-size:11px;color:#666;margin-top:6px' }, 'Sửa trong khối "const KY = {…}" ở đầu phần ✍ KÝ SỐ HÀNG LOẠT của script. Gửi ID thật (chuột phải nút trên HIS → Kiểm tra) để điền ô "chưa có".'),
      h('div', { style: 'text-align:right;margin-top:8px' }, btn('Đóng', dong, '', 'btn-default')));
  }
  function xacNhanKy() {
    if (running) return;
    const ds = locKy().filter((x) => x.chon);
    if (!ds.length) { say('Chưa tick tờ nào.', '#e65100'); return; }
    const { box, dong } = moModal('Xác nhận ký ' + ds.length + ' tờ điều trị', 560);
    box.append(h('div', { style: 'font-size:12px;margin-bottom:4px' }, 'Script sẽ lần lượt chọn từng bệnh nhân, bấm Ký số → Ký tờ điều trị, bấm Ký trên popup CA khi ô PIN đã có nội dung, chờ HIS báo thành công rồi sang tờ tiếp. Dừng bất cứ lúc nào bằng ⏹ Dừng.'),
      h('ol', { style: 'max-height:300px;overflow:auto;margin:4px 0;padding-left:22px;font-size:12px' }, ...ds.map((x) => h('li', {}, x.ten + (x.ns ? ' · ' + x.ns : '') + ' – ngày ' + (x.ngay ? hienNgay(x.ngay) : '?') + (x.nhom !== '?' ? ' · ' + (nhanNhom(x.nhom) || x.nhom) : '')))),
      h('div', { style: 'font-size:11px;color:#666' }, 'Sau mỗi tờ: lưu file PDF đã ký (bản chính có chữ ký số) vào thư mục Tải xuống' + (docCD29().taiDrive && laGhi() && laQT() ? ', và đưa file PDF lên Google Drive' : '') + '. Tab PDF của CA không mở ra trong lúc ký hàng loạt' + '. Trình duyệt có thể hỏi "Cho phép tải nhiều tệp" – chọn Cho phép.'),
      h('div', { style: 'text-align:right;margin-top:8px' }, btn('Huỷ', dong, '', 'btn-default'), btn('✍ Ký ' + ds.length + ' tờ', () => { dong(); chayKy(ds); }, '', 'btn-primary')));
  }

  // ---- Móc vào trang HIS để bắt file PDF sinh ra sau khi ký (chạy trong ngữ cảnh trang) ----
  function hookTepKy(NS) {
    var FLAG = '__' + NS + 'Hooked';
    if (window[FLAG]) return;
    window[FLAG] = true;
    var topDoc; try { topDoc = window.top.document; } catch (e) { return; }
    var at = function (k) { return topDoc.documentElement.getAttribute('data-' + NS + '-' + k) || ''; };
    var bat = function () { return at('bat') === '1'; };
    var hosts = function () { return at('hosts').split(',').filter(Boolean); };
    var abs = function (u) { try { return new URL(String(u), location.href).href; } catch (e) { return ''; } };
    var host = function (u) { try { return new URL(u).hostname; } catch (e) { return ''; } };
    var send = function (o) { try { topDoc.dispatchEvent(new CustomEvent(NS + '-tep', { detail: JSON.stringify(o) })); } catch (e) {} };
    var laTep = function (u) { return /^(blob|data):/i.test(u) || hosts().indexOf(host(u)) >= 0; };
    if (/(^|\.)ausca\.vnpt\.vn$/i.test(location.hostname)) send({ kieu: 'ausca' });
    var docBlob = function (u, ten, cach, khiLoi) {
      fetch(u).then(function (r) { return r.blob(); }).then(function (b) {
        var fr = new FileReader();
        fr.onload = function () { send({ kieu: 'tep', dataUrl: fr.result, ten: ten || '', mime: b.type || '', cach: cach }); };
        fr.onerror = function () { send({ kieu: 'log', chu: 'không đọc được blob (' + cach + ')' }); if (khiLoi) khiLoi(); };
        fr.readAsDataURL(b);
      }).catch(function () { send({ kieu: 'log', chu: 'không đọc được blob (' + cach + ')' }); if (khiLoi) khiLoi(); });
    };
    var bao = function (u, ten, cach, khiLoi) {
      if (/^blob:/i.test(u)) return docBlob(u, ten, cach, khiLoi);
      if (/^data:/i.test(u)) return send({ kieu: 'tep', dataUrl: u, ten: ten || '', cach: cach });
      send({ kieu: 'tep', url: u, ten: ten || '', cach: cach });
    };
    // giữ blob lâu hơn trong lúc đang bắt (HIS hay huỷ ngay sau khi bấm tải)
    var origRevoke = URL.revokeObjectURL;
    URL.revokeObjectURL = function (u) { var self = this, a = arguments; if (bat()) { setTimeout(function () { origRevoke.apply(self, a); }, 60000); return; } return origRevoke.apply(this, arguments); };
    function deadWin() {
      var noop = function () {}, buf = [], daGui = false;
      var gui = function () { if (!daGui && buf.length) { daGui = true; send({ kieu: 'tep', html: buf.join(''), cach: 'cửa sổ mới (document.write)' }); } };
      var loc = { assign: noop, replace: noop, reload: noop, toString: function () { return ''; } };
      var w = { closed: false, opener: window, focus: noop, blur: noop, close: function () { gui(); w.closed = true; }, postMessage: noop, print: noop, addEventListener: noop, removeEventListener: noop,
        document: { open: noop, write: function (s) { buf.push(String(s)); }, writeln: function (s) { buf.push(String(s) + '\n'); }, close: gui, body: null } };
      var go = function (u) { var a = abs(u); if (a && laTep(a)) bao(a, '', 'cửa sổ mới (gán địa chỉ)'); };
      Object.defineProperty(loc, 'href', { get: function () { return ''; }, set: go });
      loc.assign = go; loc.replace = go;
      Object.defineProperty(w, 'location', { get: function () { return loc; }, set: go });
      setTimeout(gui, 4000);
      return w;
    }
    var origOpen = window.open;
    window.open = function (url) {
      if (!bat()) return origOpen.apply(window, arguments);
      var a = url ? abs(url) : '';
      if (!a) { send({ kieu: 'log', chu: 'window.open trống → chờ nội dung' }); return deadWin(); }
      if (laTep(a)) { send({ kieu: 'log', chu: 'window.open → ' + (/^blob:/i.test(a) ? 'blob' : host(a)) }); bao(a, '', 'window.open'); return deadWin(); }
      send({ kieu: 'log', chu: 'window.open khác → ' + host(a) + ' (để mở bình thường)' });
      return origOpen.apply(window, arguments);
    };
    var origAClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (bat() && !this.hasAttribute('data-qlba-luu')) {
        var a = abs(this.getAttribute('href')), self = this;
        if (a && laTep(a)) { bao(a, this.getAttribute('download') || '', 'liên kết tải', function () { origAClick.call(self); }); return; }
      }
      return origAClick.apply(this, arguments);
    };
    // liên kết tải tạo bằng mã (không gắn vào trang) rồi phát sự kiện click (kiểu FileSaver)
    var origDispatch = EventTarget.prototype.dispatchEvent;
    EventTarget.prototype.dispatchEvent = function (ev) {
      if (bat() && ev && ev.type === 'click' && this instanceof HTMLAnchorElement && !this.isConnected && !this.hasAttribute('data-qlba-luu')) {
        var a = abs(this.getAttribute('href')), self = this, args = arguments;
        if (a && laTep(a)) { bao(a, this.getAttribute('download') || '', 'liên kết tải (sự kiện)', function () { origDispatch.apply(self, args); }); return true; }
      }
      return origDispatch.apply(this, arguments);
    };
    document.addEventListener('click', function (e) {
      if (!bat()) return;
      var el = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!el || el.hasAttribute('data-qlba-luu')) return;
      var a = abs(el.getAttribute('href'));
      if (a && laTep(a) && (el.hasAttribute('download') || el.target === '_blank' || /^(blob|data):/i.test(a))) { e.preventDefault(); e.stopPropagation(); bao(a, el.getAttribute('download') || '', 'bấm liên kết'); }
    }, true);
    document.documentElement.setAttribute('data-' + NS + '-ok', '1');
  }
  const KY_NS = 'qlbaky';
  const HOOK_KY = '(' + hookTepKy.toString() + ')(' + JSON.stringify(KY_NS) + ');';
  function chenHookKy() {
    allDocs().forEach((d) => {
      try {
        const r = d.documentElement;
        if (!r || r.hasAttribute('data-' + KY_NS + '-chen')) return;
        r.setAttribute('data-' + KY_NS + '-chen', '1');
        const s = d.createElement('script'); s.textContent = HOOK_KY; (d.head || r).appendChild(s); s.remove();
      } catch (_) {}
    });
  }
  const tepBat = [];
  let auscaLuc = 0;
  document.addEventListener(KY_NS + '-tep', (e) => {
    let o; try { o = JSON.parse(e.detail); } catch (_) { return; }
    if (o.kieu === 'ausca') { auscaLuc = Date.now(); kyLog('⚠ thấy trang đăng nhập ausca.vnpt.vn'); return; }
    if (o.kieu === 'log') { kyLog('  ' + o.chu); return; }
    if (o.kieu === 'tep') { o.luc = Date.now(); tepBat.push(o); kyLog('  📄 bắt được tệp (' + o.cach + (o.url ? ' · ' + (new URL(o.url).hostname) : '') + (o.ten ? ' · ' + o.ten : '') + ')'); }
  });
  const batTep = (on) => {
    const r = document.documentElement;
    r.setAttribute('data-' + KY_NS + '-bat', on ? '1' : '0');
    r.setAttribute('data-' + KY_NS + '-hosts', KY.hostTep.join(','));
  };

  // ---- Lấy nội dung tệp đã bắt ----
  const tuDataUrl = (u) => {
    const i = u.indexOf(','), dau = u.slice(5, i), b64 = /;base64/i.test(dau), mime = dau.split(';')[0] || '';
    const s = b64 ? atob(u.slice(i + 1)) : decodeURIComponent(u.slice(i + 1));
    const a = new Uint8Array(s.length); for (let j = 0; j < s.length; j++) a[j] = s.charCodeAt(j) & 255;
    return { bytes: a, mime };
  };
  function taiURL(u) {
    const ho = (() => { try { return new URL(u).hostname; } catch (_) { return ''; } })();
    if (!KY.hostTep.concat([location.hostname]).includes(ho)) return Promise.reject(new Error('địa chỉ ngoài danh sách cho phép: ' + ho));
    return new Promise((res, rej) => GM_xmlhttpRequest({
      method: 'GET', url: u, responseType: 'arraybuffer', timeout: 60000,
      onload: (r) => (r.status >= 200 && r.status < 300 ? res({ bytes: new Uint8Array(r.response), mime: (String(r.responseHeaders || '').match(/content-type:\s*([^;\r\n]+)/i) || [])[1] || '' }) : rej(new Error('HTTP ' + r.status))),
      onerror: () => rej(new Error('không tải được ' + ho)), ontimeout: () => rej(new Error(ho + ' không trả lời')),
    }));
  }
  const loaiTep = (bytes, mime, ten) => {
    const dau = new TextDecoder('latin1').decode(bytes.slice(0, 512)).toLowerCase();
    if (dau.startsWith('%pdf') || /pdf/i.test(mime) || /\.pdf$/i.test(ten || '')) return 'pdf';
    if (/<html|<!doctype html|<body|<table|<div/.test(dau) || /html/i.test(mime) || /\.html?$/i.test(ten || '')) return 'html';
    return '';
  };
  async function docTep(o) {
    if (o.html != null) { const b = new TextEncoder().encode(o.html); return { bytes: b, mime: 'text/html', loai: 'html', url: '' }; }
    const t = o.dataUrl ? tuDataUrl(o.dataUrl) : await taiURL(o.url);
    return { bytes: t.bytes, mime: o.mime || t.mime, loai: loaiTep(t.bytes, o.mime || t.mime, o.ten), url: o.url || '' };
  }
  function luuXuong(bytes, mime, ten) {
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const a = document.createElement('a');
    a.href = url; a.download = ten; a.setAttribute('data-qlba-luu', '1'); a.style.display = 'none';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  const boDauTep = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'BenhNhan';
  const ngayTep = (iso) => { const [y, m, d] = String(iso).split('-'); return d + '-' + m + '-' + y; };
  const tenTepKy = (x, iso) => boDauTep(x.ten) + '_' + (x.cccd || (x.ns ? boDauTep(String(x.ns).replace(/\//g, '-')) : 'khong_ro_ngay_sinh')) + '_' + ngayTep(iso);
  const b64Cua = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };

  // ---- Hàng đợi tải lên Google Drive ----
  const docHangDoi = () => { const x = readJSON(HDT_KEY, []); return Array.isArray(x) ? x : []; };
  function themHangDoi(o) {
    const hd = docHangDoi().filter((x) => x.ten !== o.ten || x.thang !== o.thang || x.nhom !== o.nhom);
    const mb = (hd.reduce((s, x) => s + x.b64.length, 0) + o.b64.length) / 1048576;
    if (hd.length >= HDT_TOI_DA || mb > HDT_MB) return false;
    hd.push(o); writeJSON(HDT_KEY, hd); return true;
  }
  let dangGuiTep = false;
  async function xuLyHangDoi(im) {
    if (dangGuiTep) return;
    const c = docGS(), hd = docHangDoi();
    if (!hd.length) { if (!im) say('☁ Không có tệp nào đang chờ gửi.'); return; }
    if (!c.url || !laGhi() || !laQT()) { if (!im) say('☁ ' + hd.length + ' tệp đang chờ – cần máy quản trị có mã ghi và 🔑 đăng nhập quản trị để gửi lên Google Drive.', '#e65100'); return; }
    dangGuiTep = true;
    let ok = 0, trung = 0, loi = '';
    try {
      for (const x of hd.slice()) {
        let r;
        try { r = await guiHTTP(c.url, JSON.stringify({ v: 31, act: 'luuTep', ma: c.secret, nguoi: nguoi(), ten: x.ten, thang: x.thang, nhom: x.nhom, mime: x.mime || (/\.html?$/i.test(x.ten) ? 'text/html' : 'application/pdf'), b64: x.b64 })); }
        catch (e) { loi = (e && e.message) || String(e); break; }
        if (!r || !r.ok) { loi = (r && r.err) || 'Apps Script báo lỗi (đã dán phần luuTep và triển khai Phiên bản mới chưa?)'; break; }
        if (r.trung) trung++; else ok++;
        writeJSON(HDT_KEY, docHangDoi().filter((y) => !(y.ten === x.ten && y.thang === x.thang && y.nhom === x.nhom)));
        ky.kq.forEach((k) => { if (k.tenPDF === x.ten) k.drive = r.trung ? 'đã có sẵn' : 'đã tải lên'; });
      }
    } finally { dangGuiTep = false; }
    const con = docHangDoi().length;
    const t = '☁ Google Drive: ' + ok + ' tệp đã tải lên' + (trung ? ', ' + trung + ' tệp đã có sẵn (bỏ qua)' : '') + (con ? ' · còn ' + con + ' tệp chờ gửi lại' + (loi ? ' (' + loi + ')' : '') : '');
    kyLog(t);
    if (!im || ok || trung) say(t, con ? '#e65100' : '#2e7d32');
    if (xemKhac === 'kyso' && !running) render();
  }

  // ---- Bấm mục menu con (theo cách P104) ----
  async function bamMenu(sel) {
    const el = await cho(() => qsHien(sel) || qs(sel), 8000, 'mục ' + sel);
    const w = el.ownerDocument.defaultView;
    const hover = (x) => ['pointerover', 'mouseover', 'mouseenter', 'pointermove', 'mousemove'].forEach((ty) => x.dispatchEvent(new w.MouseEvent(ty, { bubbles: ty !== 'mouseenter', cancelable: true, view: w })));
    if (!qsHien(sel)) {
      const chain = [];
      for (let p = el.parentElement; p && p !== el.ownerDocument.body; p = p.parentElement) if (p.matches('li, .dropdown, .dropdown-submenu, .btn-group')) chain.unshift(p);
      for (const p of chain) {
        hover(p);
        const a = p.querySelector(':scope > a, :scope > button'); if (a) hover(a);
        if (p.classList.contains('dropdown-submenu') || p.classList.contains('dropdown')) p.classList.add('open');
        await sleep(150);
      }
      hover(el);
      await cho(() => qsHien(sel), 2000);
    }
    const tgt = qsHien(sel) || el, hien = !!qsHien(sel);
    hover(tgt); clickEl(tgt);
    if (!hien) { try { const $ = w.jQuery; if ($) $(tgt).trigger('click'); else tgt.click(); } catch (_) {} }
    kyLog('  bấm ' + sel + (hien ? '' : ' (mục ẩn – bấm thẳng)'));
  }
  const timKhungCA = () => {
    const k = qsHien(KY.nutKyCA); if (k) return k;
    for (const d of allDocs()) for (const f of d.querySelectorAll('iframe')) if (vis(f) && (f.id === KY.khungCA.id || String(f.src || '').includes(KY.khungCA.src))) return f;
    return null;
  };
  function nutDongCA() {
    const closeOf = (n) => {
      for (let el = n; el;) {
        const box = el.closest && el.closest('.jBox-wrapper, [id^="jBoxID"], .ui-dialog, .modal');
        if (box) { const b = [...box.querySelectorAll('.jBox-closeButton, .ui-dialog-titlebar-close, [data-dismiss="modal"], .modal-header .close')].find(vis); if (b) return b; }
        let fe = null; try { fe = el.ownerDocument.defaultView.frameElement; } catch (_) {}
        el = fe;
      }
      return null;
    };
    for (const d of allDocs()) { const k = d.querySelector(KY.nutKyCA); if (k) { const b = closeOf(k); if (b) return b; } }
    const f = timKhungCA(); return f ? closeOf(f) : null;
  }
  async function dongKhungCA() { const b = nutDongCA(); if (b && vis(b)) { clickEl(b); await sleep(700); kyLog('  đóng khung CA'); } }

  // Chờ popup CA → bấm Ký (chỉ khi ô PIN không trống) → chờ HIS báo kết quả / có tệp
  async function choKyCA(x, soTep0) {
    const t0 = Date.now();
    let daBam = 0, baoPIN = false, matLuc = 0;
    for (;;) {
      if (dungQuet) throw new Error('DUNG');
      if (auscaLuc > t0) throw new Error('CA_PHIEN: hiện trang đăng nhập ausca.vnpt.vn – phiên CA đã hết, đăng nhập lại rồi chạy tiếp');
      const al = alertHien();
      if (al) {
        const t = al.chu;
        if (coChu(t, KY.chuXacNhan) && !coChu(t, KY.chuLoi)) { kyLog('  HIS hỏi: "' + t.slice(0, 80) + '" → OK'); clickEl(al.nut); await sleep(600); continue; }
        if (coChu(t, KY.chuLoi)) { kyLog('  ✖ HIS báo: ' + t); clickEl(al.nut); throw new Error('CA_LOI: ' + t); }
        if (coChu(t, KY.chuThanhCong)) { kyLog('  ✔ HIS báo: ' + t); clickEl(al.nut); await sleep(500); return { kq: 'ok', chu: t }; }
        throw new Error('CA_LA: HIS hiện thông báo chưa biết "' + t.slice(0, 120) + '" – để nguyên cho anh/chị xem');
      }
      if (daBam && tepBat.length > soTep0) { await sleep(800); const a2 = alertHien(); if (a2 && coChu(a2.chu, KY.chuLoi)) continue; return { kq: 'ok', chu: 'có tệp sau khi ký' }; }
      const nut = qsHien(KY.nutKyCA);
      if (nut && !daBam) {
        const pinTrong = [...nut.ownerDocument.querySelectorAll('input[type=password]')].some((p) => vis(p) && !String(p.value || '').trim());
        if (!pinTrong) { kyLog('  bấm ' + KY.nutKyCA + ' (xác nhận ký CA)'); clickEl(nut); daBam = Date.now(); }
        else if (!baoPIN) { baoPIN = true; say('✍ ' + x.ten + ': popup CA đang chờ mật khẩu / PIN – anh/chị tự nhập, script sẽ bấm Ký khi ô đã có nội dung.', '#e65100'); kyLog('  ⏳ chờ người dùng nhập PIN'); }
      }
      if (!daBam && Date.now() - t0 > KY.choCA) throw new Error('quá ' + Math.round(KY.choCA / 1000) + ' giây không thấy / chưa bấm được nút Ký trên popup CA');
      if (daBam) {
        if (!timKhungCA()) { matLuc = matLuc || Date.now(); if (Date.now() - matLuc > KY.choTep) return { kq: tepBat.length > soTep0 ? 'ok' : 'chuaRo', chu: 'popup CA đã đóng, HIS không báo' }; }
        else matLuc = 0;
        if (Date.now() - daBam > KY.choKetQua) throw new Error('quá ' + Math.round(KY.choKetQua / 1000) + ' giây sau khi bấm Ký chưa thấy kết quả');
      }
      await sleep(250);
    }
  }

  // 2.9.1: chỉ lấy file PDF (bản chính có chữ ký số), lưu nguyên bản; không lưu .html, không tự dựng PDF
  async function xuLyTepKy(x, soTep0, r) {
    const iso = homNay(), goc = tenTepKy(x, iso), cd = docCD29();
    const coPDF = () => tepBat.length > soTep0;
    if (!coPDF()) await cho(coPDF, KY.choTep);
    let pdf = null;
    for (const o of tepBat.slice(soTep0)) {
      try {
        const t = await docTep(o);
        if (t.loai === 'pdf') { pdf = t; break; }
        kyLog('  bỏ tệp không phải PDF (' + (t.loai || t.mime || '?') + ')');
      } catch (e) { kyLog('  ✖ đọc tệp: ' + (e && e.message || e)); }
    }
    if (!pdf) { r.lyDoTep = 'không bắt được file PDF sau khi ký – bấm 📋 Copy log gửi lại'; return; }
    r.tenPDF = goc + '.pdf';
    luuXuong(pdf.bytes, 'application/pdf', r.tenPDF);
    kyLog('  💾 lưu ' + r.tenPDF + ' (' + Math.round(pdf.bytes.length / 1024) + ' KB)');
    if (cd.taiDrive) {
      if (!laGhi() || !laQT()) r.drive = 'không tải (cần máy quản trị có mã ghi + đăng nhập quản trị)';
      else {
        const nhom = x.nhom && x.nhom !== '?' ? boDauTep(nhanNhom(x.nhom) || x.nhom) : 'Khac';
        const thang = (x.ngay || iso).slice(0, 7);
        r.drive = themHangDoi({ ten: r.tenPDF, thang, nhom, mime: 'application/pdf', b64: b64Cua(pdf.bytes), them: Date.now() }) ? 'chờ gửi' : 'hàng đợi đầy – tải tay file PDF';
      }
    }
  }

  async function kyMotTo(x) {
    const r = { x, kq: '', lyDo: '', gio: '' };
    ky.kq.push(r);
    const luoi = byId(HIS.luoiBN);
    const tr = luoi ? Array.from(luoi.querySelectorAll('tr.jqgrow')).find((t) => cell(t, HIS.luoiBN, 'KHAMBENHID') === x.id) : null;
    if (!tr) { r.kq = 'loi'; r.lyDo = 'không thấy dòng trên lưới HIS (lưới đã đổi trang / tải lại)'; return r; }
    const al0 = alertHien();
    if (al0) throw new Error('CA_LA: đang có thông báo HIS chưa đóng "' + al0.chu.slice(0, 100) + '"');
    if (timKhungCA()) { await dongKhungCA(); if (timKhungCA()) throw new Error('CA_LA: khung CA của tờ trước vẫn còn mở – đóng tay rồi chạy tiếp'); }
    await bamDongBN(tr, { ten: x.ten, ma: '' });   // đối chiếu theo tên (cột mã trên lưới có thể khác nhãn Mã BN)
    x.ma = docNhanBN().ma || x.ma;
    if (!x.cccd) { const cc = await docCCCD(tr, x.ten); if (cc) x.cccd = cc; }
    if (!x.ns) x.ns = docNhanBN().ns || '';
    if (KY.nutMoTo) { const n = await cho(() => qsHien(KY.nutMoTo), 8000, 'nút mở tờ điều trị ' + KY.nutMoTo); clickEl(n); kyLog('  bấm ' + KY.nutMoTo); await sleep(1200); }
    const soTep0 = tepBat.length;
    const nKy = await cho(() => qsHien(KY.nutKySo) || qs(KY.nutKySo), 8000, 'nút Ký số ' + KY.nutKySo);
    clickEl(nKy); kyLog('  bấm ' + KY.nutKySo);
    await sleep(500);
    await bamMenu(KY.mucKyTo);
    const kq = await choKyCA(x, soTep0);
    await dongKhungCA();
    r.kq = kq.kq; r.lyDo = kq.kq === 'ok' ? '' : 'HIS không báo thành công – kiểm tra tờ này trên HIS';
    r.gio = new Date().toLocaleTimeString('vi-VN');
    await xuLyTepKy(x, soTep0, r);
    if (kq.kq === 'ok') { ghiKyLS(x.id, { ok: true, ten: x.ten }); x.daKy = true; x.chon = false; }
    return r;
  }

  async function chayKy(ds) {
    if (running) return;
    running = true; dungQuet = false; ky.dangChay = true; ky.kq = []; ky.log = []; tepBat.length = 0; auscaLuc = 0;
    chenHookKy(); batTep(true);
    const tg = setInterval(chenHookKy, 1500);
    kyLog('Bắt đầu ký ' + ds.length + ' tờ – người dùng HIS: ' + (txt(qs('#lblUserName, #lblTenNguoiDung, .user-name')) || '(không đọc được tên)'));
    render();
    let dungVi = '';
    try {
      for (let i = 0; i < ds.length; i++) {
        if (dungQuet) { dungVi = 'anh/chị bấm Dừng'; break; }
        const x = ds[i];
        say('✍ Đang ký ' + (i + 1) + '/' + ds.length + ': ' + x.ten + (x.ngay ? ' – ' + hienNgay(x.ngay) : '') + '\n  ⏹ Dừng: dừng ngay (tờ đang ký dở cần kiểm tra lại trên HIS)', '#1565c0');
        kyLog('[' + (i + 1) + '/' + ds.length + '] ' + x.ten + ' · KB ' + x.id);
        render();
        try { await kyMotTo(x); }
        catch (e) {
          const m = (e && e.message) || String(e), r = ky.kq[ky.kq.length - 1] && ky.kq[ky.kq.length - 1].x === x ? ky.kq[ky.kq.length - 1] : (ky.kq.push({ x, kq: '', lyDo: '', gio: '' }), ky.kq[ky.kq.length - 1]);
          r.kq = 'loi'; r.gio = new Date().toLocaleTimeString('vi-VN');
          if (m === 'DUNG') { r.lyDo = 'đã dừng giữa chừng – kiểm tra tờ này trên HIS'; dungVi = 'anh/chị bấm Dừng'; break; }
          r.lyDo = m.replace(/^(CA_LOI|CA_PHIEN|CA_LA|SAI_NGUOI): /, '');
          kyLog('  ✖ ' + m);
          if (/^(CA_LOI|CA_PHIEN|CA_LA)/.test(m)) { dungVi = r.lyDo; break; }
          try { await dongKhungCA(); } catch (_) {}
        }
        await sleep(KY.nghi);
      }
    } finally {
      clearInterval(tg); batTep(false);
      running = false; dungQuet = false; ky.dangChay = false;
      const ok = ky.kq.filter((r) => r.kq === 'ok').length, loi = ky.kq.length - ok;
      kyLog('Xong: ' + ok + ' tờ đã ký, ' + loi + ' tờ lỗi / chưa rõ' + (dungVi ? ' · dừng vì: ' + dungVi : ''));
      say('✍ Ký xong ' + ok + '/' + ds.length + ' tờ' + (loi ? ' · ' + loi + ' tờ lỗi / chưa rõ' : '') + (ds.length > ky.kq.length ? ' · ' + (ds.length - ky.kq.length) + ' tờ chưa chạy' : '') + (dungVi ? '\n  ⏹ Dừng vì: ' + dungVi : '') + '\n  File đã lưu vào thư mục Tải xuống. Xem báo cáo trên bảng.', loi || dungVi ? '#e65100' : '#2e7d32');
      ky.conLai = ds.slice(ky.kq.length);
      render();
      if (docHangDoi().length) setTimeout(() => xuLyHangDoi(true), 500);
    }
  }

  const KQ_CHU = { ok: '✔ Đã ký', chuaRo: '? Chưa rõ', loi: '✖ Lỗi' };
  function veBaoCaoKy(wrap) {
    const ok = ky.kq.filter((r) => r.kq === 'ok').length;
    wrap.append(dauBang(h('span', {}, ky.dangChay ? '✍ Đang ký… ' + ky.kq.length + ' tờ' : '✍ Báo cáo ký: ' + ok + ' đã ký / ' + ky.kq.length + ' đã chạy'),
      ky.dangChay ? '' : btn('📄 Xuất Excel', () => xuatBaoCaoKy(), '', 'btn-success'), btn('📋 Copy log', () => copyLogKy(), 'Chép nhật ký ký số để gửi khi cần sửa', 'btn-default'),
      ky.dangChay ? '' : btn('↩ Danh sách', () => { ky.kq = []; napLuoiKy(); }, 'Về danh sách chọn tờ', 'btn-default')));
    const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, ['#', 'Họ tên', 'Ngày khám', 'Kết quả', 'Lý do', 'Tệp', 'Drive'].map(thN)));
    ky.kq.forEach((r, i) => tb.append(h('tr', { style: r.kq === 'ok' ? '' : 'background:#fff3e0' }, tdN(String(i + 1)), tdN(r.x.ten), tdN(r.x.ngay ? hienNgay(r.x.ngay) : ''), tdN(h('b', { style: 'color:' + (r.kq === 'ok' ? '#2e7d32' : '#c62828') }, KQ_CHU[r.kq] || '…')), tdN(r.lyDo || ''), tdN(r.tenPDF || r.lyDoTep || ''), tdN(r.drive || ''))));
    wrap.append(h('div', { style: 'max-height:340px;overflow:auto' }, tb));
    if (!ky.dangChay && ky.conLai && ky.conLai.length) wrap.append(h('div', { style: 'color:#e65100;font-size:12px;margin-top:3px' }, ky.conLai.length + ' tờ chưa chạy: ' + ky.conLai.map((x) => x.ten).join(', ')));
    return wrap;
  }
  function copyLogKy() {
    const s = ky.log.join('\n');
    try { navigator.clipboard.writeText(s).then(() => say('📋 Đã chép ' + ky.log.length + ' dòng nhật ký ký số.', '#2e7d32'), () => prompt('Chép nhật ký:', s)); } catch (_) { prompt('Chép nhật ký:', s); }
  }
  function xuatBaoCaoKy() {
    if (!canXLSX()) return;
    const rows = [['STT', 'Họ tên', 'Ngày sinh', 'Mã BN', 'Ngày khám', 'Nhóm', 'Kết quả', 'Lý do', 'Tệp PDF', 'Google Drive', 'Giờ']]
      .concat(ky.kq.map((r, i) => [i + 1, r.x.ten, r.x.ns || '', r.x.ma || '', r.x.ngay ? hienNgay(r.x.ngay) : '', r.x.nhom === '?' ? '' : nhanNhom(r.x.nhom) || r.x.nhom, (KQ_CHU[r.kq] || '').replace(/^\S+ /, ''), r.lyDo || '', r.tenPDF || r.lyDoTep || '', r.drive || '', r.gio || '']))
      .concat((ky.conLai || []).map((x, i) => [ky.kq.length + i + 1, x.ten, x.ns || '', x.ma || '', x.ngay ? hienNgay(x.ngay) : '', x.nhom === '?' ? '' : nhanNhom(x.nhom) || x.nhom, 'Chưa chạy', '', '', '', '']));
    const wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [5, 24, 12, 13, 12, 14, 10, 40, 44, 16, 10].map((w) => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws, 'Bao cao ky');
    const fn = 'BaoCaoKySo_' + homNay() + '.xlsx';
    XLSX.writeFile(wb, fn);
    say('📄 Đã xuất ' + fn + ' – xem trong thư mục Downloads.', '#2e7d32');
  }

  /* =====================================================================
   * MENU / GỘP / XOÁ / HỘP THOẠI
   * ===================================================================== */
  let ctxMenu = null;
  function dongNgoai(e) { if (ctxMenu && !ctxMenu.contains(e.target)) dongMenu(); }
  function dongMenu() { if (ctxMenu) { ctxMenu.remove(); ctxMenu = null; } document.removeEventListener('mousedown', dongNgoai, true); }
  function moMenu(x, y, items) {
    dongMenu();
    ctxMenu = h('div', { 'data-hisad-qlba-modal': '1', style: 'position:fixed;left:' + x + 'px;top:' + y + 'px;z-index:2147483001;background:#fff;border:1px solid #888;border-radius:4px;box-shadow:0 2px 8px rgba(0,0,0,.3);font-size:13px;min-width:200px;color:#222' },
      items.map(([t, fn, tat, mau]) => {
        const d = h('div', { style: 'padding:7px 10px;cursor:' + (tat ? 'not-allowed' : 'pointer') + ';color:' + (tat ? '#999' : (mau || '#c62828')) }, t);
        if (!tat) {
          d.addEventListener('click', () => { dongMenu(); fn(); });
          d.addEventListener('mouseenter', () => { d.style.background = mau ? '#e3f2fd' : '#ffebee'; });
          d.addEventListener('mouseleave', () => { d.style.background = ''; });
        }
        return d;
      }));
    document.body.append(ctxMenu);
    setTimeout(() => document.addEventListener('mousedown', dongNgoai, true), 0);
  }

  async function gopVao(kA, ksB) {
    const idx = docIdx(), cho = docCho(), gop = docGop(), A = docBN(kA); let soNgay = 0;
    for (const kB of ksB) {
      const B = docBN(kB); if (!B || kB === kA) continue;
      Object.keys(B.ngay || {}).forEach((iso) => {
        const dB = B.ngay[iso], dA = A.ngay[iso];
        if (!dA || (soKQ(dB) + (dB.thuoc || []).length) > (soKQ(dA) + (dA.thuoc || []).length)) {
          const d = Object.assign({}, dB); delete d.gs; if (!d.nhom) d.nhom = nhomNgay(B, dB);
          A.ngay[iso] = d; soNgay++;
        }
      });
      if (!maBHXH(A.bhyt) && maBHXH(B.bhyt)) A.bhyt = B.bhyt;
      if (!A.dc && B.dc) A.dc = B.dc;
      if (!A.gt && B.gt) A.gt = B.gt;
      if (!A.cccd && B.cccd) A.cccd = B.cccd;
      const ks = await khoaSheet(kB, B);
      NHOM.forEach((g) => { if (idx[g.id].some((p) => p.k === kB) || ngayCuaNhom(B, g.id).length) choNhom(cho, g.id).xoaBN.push(ks); });
      NHOM.forEach((g) => { idx[g.id] = idx[g.id].filter((p) => p.k !== kB); });
      xoaKhoa(kB); gop[kB] = kA;
      Object.keys(gop).forEach((k) => { if (gop[k] === kB) gop[k] = kA; });
    }
    chuanHoaBN(A); ghiBN(kA, A);
    new Set(Object.values(A.ngay).map((d) => nhomNgay(A, d))).forEach((n) => { if (idx[n]) ganIdx(idx, n, kA, A); });
    ghiIdx(idx); writeJSON(CHO_KEY, cho); writeJSON(GOP_KEY, gop);
    return { A, soNgay, cap: Object.keys(A.ngay).map((iso) => kA + '|' + iso) };
  }

  async function tuGopTheoMoc() {
    if (running || dangTai || laMayXem()) return;
    const idx = docIdx(), nhomTen = {};
    NHOM.forEach((g) => idx[g.id].forEach((p) => { const t = boDau(p.ten) + '|' + chuanNS(p.ns); (nhomTen[t] = nhomTen[t] || new Set()).add(p.k); }));
    let soNguoi = 0, soHoSo = 0; const cap = [];
    for (const ks of Object.values(nhomTen)) {
      if (ks.size < 2) continue;
      let ds = [...ks].map((k) => { const bn = docBN(k); return bn ? { k, bn, cuoi: Object.keys(bn.ngay || {}).sort().slice(-1)[0] || '' } : null; }).filter(Boolean);
      const theoCC = {};
      ds.forEach((x) => { const c = chuanCCCD(x.bn.cccd); if (c) (theoCC[c] = theoCC[c] || []).push(x); });
      const daGop = new Set();
      for (const [c, nh] of Object.entries(theoCC)) {
        if (nh.length < 2) continue;
        nh.sort((a, b) => b.cuoi.localeCompare(a.cuoi));
        const kq = await gopVao(nh[0].k, nh.slice(1).map((x) => x.k));
        cap.push(...kq.cap); soNguoi++; soHoSo += nh.length - 1;
        nh.slice(1).forEach((x) => daGop.add(x.k)); nh[0].bn = kq.A;
        log('tự gộp cùng CCCD …' + c.slice(-4) + ':', nh.slice(1).map((x) => x.k).join(' + '), '→', nh[0].k);
      }
      ds = ds.filter((x) => !daGop.has(x.k));
      const moi = ds.filter((x) => x.cuoi >= MOC_MA_MOI), cu = ds.filter((x) => x.cuoi && x.cuoi < MOC_MA_MOI);
      if (moi.length !== 1 || !cu.length) continue;
      const A = moi[0], gtA = A.bn.gt || '', ccA = chuanCCCD(A.bn.cccd);
      const gop = cu.filter((x) => (!gtA || !x.bn.gt || x.bn.gt === gtA) && !(ccA && chuanCCCD(x.bn.cccd) && chuanCCCD(x.bn.cccd) !== ccA));
      if (!gop.length) continue;
      const kq = await gopVao(A.k, gop.map((x) => x.k));
      cap.push(...kq.cap); soNguoi++; soHoSo += gop.length;
      log('tự gộp theo mốc ' + MOC_MA_MOI + ':', gop.map((x) => x.k).join(' + '), '→', A.k);
    }
    if (!soNguoi) return;
    if (sel.bn && !docBN(sel.bn)) sel = { nhom: sel.nhom, bn: theoGop(sel.bn), ngay: null, loai: null };
    const goc = status.textContent;
    say((goc ? goc + '\n  ' : '') + '🔗 Tự gộp ' + soHoSo + ' hồ sơ vào ' + soNguoi + ' người (cùng tên + ngày sinh, và cùng CCCD hoặc hồ sơ cũ trước ' + hienNgay(MOC_MA_MOI) + ' vào hồ sơ Mã BN mới; khác CCCD thì không gộp).', '#2e7d32');
    render(); await guiSheetNeuBat({ cap });
  }

  async function gopBN(nhom, chon) {
    if (running || dangTai || laMayXem() || !canDN()) return;
    const idx = docIdx(), goc = boDau(chon.ten) + '|' + chon.ns;
    const ds = idx[nhom].filter((p) => boDau(p.ten) + '|' + p.ns === goc).map((p) => {
      const bn = docBN(p.k), ngays = bn ? Object.keys(bn.ngay || {}).sort() : [];
      return { p, bn, ngays, cuoi: ngays.slice(-1)[0] || '' };
    }).filter((x) => x.bn);
    if (ds.length < 2) return;
    ds.sort((a, b) => b.cuoi.localeCompare(a.cuoi));
    const mo = (x) => (x.p.ma ? 'Mã BN ' + x.p.ma : 'không có Mã BN') + (x.bn.cccd ? ' · ' + duoiCC(x.bn.cccd) : ' · chưa có CCCD') + (maBHXH(x.bn.bhyt) ? ' · BHYT …' + String(x.bn.bhyt).slice(-6) : '') + (x.bn.dc ? ' · ' + rutDC(x.bn.dc) : '') + ' · ' + x.ngays.length + ' lần' + (x.cuoi ? ', gần nhất ' + hienNgay(x.cuoi) : '');
    const v = await hopThoai('🔗 Gộp thành 1 người – ' + chon.ten + ' · ' + chon.ns, [
      { type: 'note', label: 'Chỉ gộp khi đã TRA TRÊN HIS và chắc chắn là CÙNG MỘT NGƯỜI.\nBỏ dấu ở người KHÁC. Người có lần khám mới nhất được giữ lại; các lần khám của người kia chuyển sang.\nGộp rồi không tách lại được.' },
      ...ds.map((x, i) => ({ name: 'c' + i, type: 'checkbox', value: true, label: (i === 0 ? '★ giữ lại – ' : '') + mo(x) })),
    ], 'Gộp');
    if (!v) return;
    const chonDS = ds.filter((x, i) => v['c' + i]);
    if (chonDS.length < 2) { say('🔗 Cần chọn ít nhất 2 người để gộp.', '#e65100'); return; }
    const ccKhac = new Set(chonDS.map((x) => chuanCCCD(x.bn.cccd)).filter(Boolean));
    if (ccKhac.size > 1 && !confirm('⚠ Các hồ sơ đã chọn có ' + ccKhac.size + ' số CCCD KHÁC NHAU (' + [...ccKhac].map(duoiCC).join(', ') + ') – nhiều khả năng là NGƯỜI KHÁC NHAU.\n\nVẫn gộp?')) return;
    const kA = chonDS[0].p.k, kq = await gopVao(kA, chonDS.slice(1).map((x) => x.p.k)), A = kq.A, soNgay = kq.soNgay, cap = kq.cap;
    sel = { nhom, bn: kA, ngay: null, loai: null }; hetCap2 = false; tim = '';
    log('gộp bệnh nhân', chonDS.map((x) => x.p.k).join(' + '), '→', kA, 'bởi', nguoi());
    say('🔗 Đã gộp ' + chonDS.length + ' hồ sơ của ' + A.ten + ' thành 1 người (' + Object.keys(A.ngay).length + ' lần khám' + (soNgay ? ', chuyển sang ' + soNgay + ' ngày' : '') + ').' + (laGhi() ? (docGS().tuGui ? '' : ' Bấm ☁ Gửi Sheet để cập nhật Google Sheet.') : ''), '#2e7d32');
    render(); await guiSheetNeuBat({ cap });
  }

  async function xoaBN(p) {
    if (laMayXem() || !canDN()) return;
    const bn = docBN(p.k), soNgay = bn ? Object.keys(bn.ngay).length : 0;
    if (!confirm('XOÁ bệnh nhân này khỏi Quản Lý Bệnh Án (ở TẤT CẢ các nhóm)?\n\n' + p.ten + (p.ma ? ' · ' + p.ma : '') + ' · ' + p.ns + '\n' + soNgay + ' ngày dữ liệu (thuốc, xét nghiệm) sẽ mất – cả trên Google Sheet và các máy khác.\n\nNên 📤 Xuất Excel trước để sao lưu.')) return;
    const idx = docIdx(), cho = docCho(), ks = await khoaSheet(p.k, bn);
    NHOM.forEach((g) => { if (idx[g.id].some((x) => x.k === p.k) || (bn && ngayCuaNhom(bn, g.id).length)) choNhom(cho, g.id).xoaBN.push(ks); });
    writeJSON(CHO_KEY, cho); xoaKhoa(p.k);
    NHOM.forEach((g) => { idx[g.id] = idx[g.id].filter((x) => x.k !== p.k); });
    ghiIdx(idx);
    if (sel.bn === p.k) sel = { nhom: sel.nhom, bn: null, ngay: null, loai: null };
    say('🗑 Đã xoá ' + p.ten + (p.ma ? ' (' + p.ma + ')' : '') + ' – ' + soNgay + ' ngày dữ liệu' + (laGhi() ? (docGS().tuGui ? '' : ' (bấm ☁ Gửi Sheet để xoá trên Google Sheet)') : '') + '. Người xoá: ' + nguoi(), '#c62828');
    log('xoá bệnh nhân', p.k, 'bởi', nguoi()); render(); await guiChoNeuBat();
  }

  function hopThoai(title, fields, okText) {
    return new Promise((res) => {
      const ov = h('div', { 'data-hisad-qlba-modal': '1', style: 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.45);z-index:2147483000;display:flex;align-items:center;justify-content:center' });
      const box = h('div', { style: 'background:#fff;border-radius:6px;padding:14px 16px;width:min(380px,92vw);font-size:13px;color:#222;max-height:90vh;overflow:auto' }, h('div', { style: 'font-weight:700;font-size:14px;margin-bottom:8px' }, title));
      const inputs = {};
      for (const f of fields) {
        if (f.type === 'note') { box.append(h('div', { style: 'font-size:12px;color:#555;margin:4px 0 8px;white-space:pre-wrap' }, f.label)); continue; }
        let inp;
        if (f.type === 'checkbox') {
          inp = h('input', { type: 'checkbox' }); inp.checked = !!f.value;
          box.append(h('label', { style: 'display:flex;gap:6px;align-items:flex-start;margin:6px 0;font-weight:400' }, inp, f.label));
        } else {
          inp = h('input', { type: f.type || 'text', autocomplete: f.type === 'password' ? 'new-password' : 'off', style: 'width:100%;box-sizing:border-box;padding:5px 6px;margin:2px 0 8px;font-size:14px' });
          inp.value = f.value || ''; box.append(h('div', {}, f.label), inp);
        }
        inputs[f.name] = inp;
      }
      const done = (v) => { ov.remove(); res(v); };
      const ok = () => { const v = {}; for (const [k, i] of Object.entries(inputs)) v[k] = i.type === 'checkbox' ? i.checked : i.value; done(v); };
      box.append(h('div', { style: 'text-align:right;margin-top:6px' }, btn('Huỷ', () => done(null), '', 'btn-default'), btn(okText || 'OK', ok, '', 'btn-primary')));
      box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.type !== 'checkbox') ok(); if (e.key === 'Escape') done(null); });
      ov.append(box); document.body.append(ov);
      const first = Object.values(inputs).find((i) => i.type !== 'checkbox');
      if (first) setTimeout(() => first.focus(), 50);
    });
  }

  function canDN() { if (phien()) return true; say('🔒 Cần 🔑 đăng nhập để làm việc này (đang ở chế độ chỉ xem).', '#c62828'); render(); return false; }
  async function dangNhap() {
    if (!dsTK().users.length) {
      const v = await hopThoai('🔑 Tạo tài khoản quản trị (lần đầu)', [
        { type: 'note', label: 'Máy này chưa có tài khoản nào. Tài khoản đầu tiên là QUẢN TRỊ: thêm / xoá người dùng khác, cài Google Sheet.\nMật khẩu chỉ lưu dạng mã hoá trên máy này – quên thì không khôi phục được.' },
        { name: 'u', label: 'Tên đăng nhập' }, { name: 'p', label: 'Mật khẩu (ít nhất 6 ký tự)', type: 'password' }, { name: 'p2', label: 'Nhập lại mật khẩu', type: 'password' }], 'Tạo');
      if (!v) return;
      const u = v.u.trim();
      if (!u || v.p.length < 6 || v.p !== v.p2) { say('✖ Tên trống, mật khẩu dưới 6 ký tự, hoặc 2 lần nhập không khớp.', '#c62828'); return; }
      await themTK(u, v.p, true); writeJSON(SS_KEY, { u, exp: hetPhien() });
      say('✔ Đã tạo tài khoản quản trị "' + u + '" và đăng nhập.', '#2e7d32'); render(); return;
    }
    const v = await hopThoai('🔑 Đăng nhập', [{ name: 'u', label: 'Tên đăng nhập' }, { name: 'p', label: 'Mật khẩu', type: 'password' }], 'Đăng nhập');
    if (!v) return;
    const r = timTK(v.u);
    if (await kiemMK(r, v.p)) {
      writeJSON(SS_KEY, { u: r.u, exp: hetPhien() });
      say('✔ Đã đăng nhập: ' + r.u + (r.admin ? ' (quản trị)' : '') + ' – giữ đăng nhập đến khi bấm Đăng xuất', '#2e7d32');
    } else { await sleep(800); say('✖ Sai tên đăng nhập hoặc mật khẩu.', '#c62828'); }
    render();
  }
  function dangXuat() { GM_setValue(SS_KEY, ''); say('Đã đăng xuất – chế độ chỉ xem.'); render(); }
  async function doiMatKhau() {
    if (laMayXem()) return;
    const s = phien(), r = s ? timTK(s.u) : null;
    if (!r) { canDN(); return; }
    const v = await hopThoai('🔁 Đổi mật khẩu – ' + r.u, [
      { name: 'cu', label: 'Mật khẩu hiện tại', type: 'password' },
      { name: 'p', label: 'Mật khẩu mới (ít nhất 6 ký tự)', type: 'password' },
      { name: 'p2', label: 'Nhập lại mật khẩu mới', type: 'password' }], 'Đổi');
    if (!v) return;
    if (!(await kiemMK(r, v.cu))) { await sleep(800); say('✖ Mật khẩu hiện tại không đúng – chưa đổi.', '#c62828'); return; }
    if (v.p.length < 6) { say('✖ Mật khẩu mới dưới 6 ký tự – chưa đổi.', '#c62828'); return; }
    if (v.p !== v.p2) { say('✖ Hai lần nhập mật khẩu mới không khớp – chưa đổi.', '#c62828'); return; }
    await themTK(r.u, v.p, !!r.admin);
    say('✔ Đã đổi mật khẩu của ' + r.u + '.', '#2e7d32'); render();
  }

  /* =====================================================================
   * ☁ GOOGLE SHEET
   * ===================================================================== */
  const COT_LUOT = ['Khoá', 'Mã BN', 'Họ tên', 'Ngày sinh', 'Ngày', 'ICD', 'Số thuốc', 'Số XN lưu', 'Tổng số XN', 'Đánh dấu', 'Rút gọn'];
  const COT_CT = ['Khoá', 'Mã BN', 'Họ tên', 'Ngày sinh', 'Ngày', 'ICD', 'Loại', 'Tên', 'Hàm lượng / Kết quả', 'Số lượng', 'Số ngày', 'Hướng dẫn sử dụng', 'Đường dùng'];
  const COT_DX = ['Mã dòng', 'Khoá', 'Mã BN', 'Họ tên', 'Ngày sinh', 'Ngày lấy thuốc 12 tháng cuối', 'Ngày xoá'];
  const TEN_TRANG = { luot: 'Lượt khám', ct: 'Chi tiết', dx: 'Đã xoá', xoa: 'mục xoá' };
  const nhanNhom = (gid) => (NHOM.find((x) => x.id === gid) || {}).label;

  async function cauHinhSheet() {
    const c = docGS();
    if (c.url && c.quyen !== 'doc' && !laQT()) { say('🔒 Máy quản trị: cần 🔑 đăng nhập tài khoản quản trị để đổi kết nối Google Sheet.', '#c62828'); return; }
    if (running || dangTai) return;
    const v = await hopThoai('⚙ Kết nối Google Sheet', [
      { type: 'note', label: 'Dán link Web App của Apps Script 3.3 và MỘT trong hai mã:\n • MÃ GHI → máy quản trị (xuất, gửi, xoá dữ liệu)\n • MÃ ĐỌC → máy xem (chỉ xem; 📤 Xuất / 📥 Nhập Excel; ☰ Khác)\n⚠ Dữ liệu bệnh nhân – chỉ dùng khi bệnh viện cho phép; giữ kín cả hai mã.\nĐể trống link = ngắt kết nối.' },
      { name: 'url', label: 'Link Web App (https://script.google.com/macros/s/…/exec)', value: c.url },
      { name: 'secret', label: 'Mã ghi hoặc mã đọc', type: 'password', value: c.secret },
      { name: 'tenNS', label: 'Máy quản trị: gửi cả HỌ TÊN và NGÀY SINH (bỏ tick = chỉ gửi Mã BN – máy xem sẽ không thấy tên)', type: 'checkbox', value: c.tenNS },
      { name: 'tuGui', label: 'Máy quản trị: tự gửi sau mỗi lần xuất dữ liệu / ➕ lưu / 🗑 xoá', type: 'checkbox', value: c.tuGui },
      { name: 'het', label: 'Máy quản trị: gửi TOÀN BỘ dữ liệu trên máy sau khi kết nối (chỉ khi đổi sang file mới)', type: 'checkbox', value: false }], 'Kết nối');
    if (!v) return;
    const url = v.url.trim();
    if (!url) { writeJSON(GS_KEY, Object.assign({}, c, { url: '', quyen: '' })); GM_setValue(DB_KEY, ''); apQuyenNhom(); say('Đã ngắt kết nối Google Sheet.'); render(); return; }
    if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) { say('✖ Link phải bắt đầu bằng https://script.google.com/', '#c62828'); return; }
    say('⚙ Đang kiểm tra mã với Google…');
    let r;
    try { r = await guiHTTP(url, JSON.stringify({ v: 31, act: 'quyen', ma: v.secret })); } catch (e) { say('✖ ' + (e && e.message || e), '#c62828'); return; }
    if (!r || !r.ok) { say('✖ ' + ((r && r.err) || 'Apps Script báo lỗi') + ' – chưa lưu kết nối.', '#c62828'); return; }
    if (r.quyen === 'doc' && c.quyen !== 'doc' && dsTK().users.length && !confirm('Mã này là MÃ ĐỌC → máy này sẽ thành MÁY XEM (không xuất / gửi / xoá được nữa). Tiếp tục?')) return;
    if (url !== c.url) GM_setValue(DB_KEY, '');
    writeJSON(GS_KEY, { url, secret: v.secret, tenNS: v.tenNS, tuGui: v.tuGui, quyen: r.quyen });
    apQuyenNhom();
    if (sel.nhom && !NHOM.some((g) => g.id === sel.nhom)) sel = { nhom: null, bn: null, ngay: null, loai: null };
    say(r.quyen === 'doc' ? '✔ Đã kết nối – 👁 MÁY XEM (chỉ xem; 📤 Xuất / 📥 Nhập Excel; ☰ Khác).' : '✔ Đã kết nối – 🛡 MÁY QUẢN TRỊ' + (dsTK().users.length ? '' : ' – bấm 🔑 Tạo tài khoản quản trị') + '.', '#2e7d32');
    render(); await dongBo(true);
    if (r.quyen === 'ghi' && v.het && phien()) await guiSheet({ het: true });
  }

  function guiHTTP(url, body) {
    return new Promise((res, rej) => GM_xmlhttpRequest({
      method: 'POST', url, data: body, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, timeout: 330000,
      onload: (r) => { try { res(JSON.parse(r.responseText)); } catch (_) { rej(new Error('Apps Script trả về không đúng (HTTP ' + r.status + ') – kiểm tra link / quyền "Bất kỳ ai" / đã triển khai Phiên bản mới')); } },
      onerror: () => rej(new Error('không kết nối được Google')),
      ontimeout: () => rej(new Error('Google không trả lời (5 phút)')),
    }));
  }

  let dangGui = false;
  async function guiSheet(opt, im) {
    while (dangGui) await sleep(300);
    dangGui = true;
    try { return await guiSheet1(opt, im); } finally { dangGui = false; }
  }
  async function guiSheet1(opt, im) {
    if (laMayXem()) return;
    if (!phien()) { if (!im) canDN(); return; }
    const c = docGS();
    if (!c.url) { if (!im) say('✖ Chưa kết nối Google Sheet – quản trị bấm ⚙ Google.', '#c62828'); return; }
    if (dangTai) { if (!im) say('⟳ Đang tải từ Google Sheet – đợi xong rồi bấm ☁ Gửi Sheet.', '#e65100'); return; }
    const goc = im ? status.textContent : '', mau = im ? status.style.color : '';
    const bao = (t, color) => { if (!im) return say(t, color); say(goc + '\n  ' + t, color === '#c62828' ? color : mau); };
    const chon = opt.cap ? new Set(opt.cap.map((x) => x.slice(0, x.lastIndexOf('|')))) : null;
    const v = (x) => (x == null ? '' : String(x));
    const idx = docIdx(), goi = [];
    if (!im) say('☁ Đang chuẩn bị dữ liệu…');
    if (!opt.chiCho) for (const g of NHOM) {
      for (const p of idx[g.id]) {
        if (chon && !chon.has(p.k)) continue;
        const bn = docBN(p.k); if (!bn) continue;
        if (chuanHoaBN(bn)) ghiBN(p.k, bn);
        const isos = ngayCuaNhom(bn, g.id).sort().filter((iso) => opt.het || bn.ngay[iso].gs !== chuKy(bn, bn.ngay[iso], g.id));
        if (!isos.length) continue;
        const khoa = await khoaSheet(p.k, bn);
        const pk = { g: g.id, k: p.k, isos, keys: [], luot: [], ct: [] };
        for (const iso of isos) {
          const d = bn.ngay[iso], ng = hienNgay(iso);
          const base = [khoa, bn.ma || '', c.tenNS ? bn.ten : '', c.tenNS ? bn.ns : '', ng, d.icd || ''];
          const thuoc = d.thuoc || [], xn = locXN(d.xn, g.id);
          pk.keys.push(khoa + '|' + ng);
          pk.luot.push(base.concat([String(thuoc.length), String(xn.length), String(soXNTong(d)), dauXN(d, g.id).map((x) => x.chu).join(', '), d.rutGon ? 'x' : '']));
          thuoc.forEach((t) => pk.ct.push(base.concat(['Thuốc', v(t.ten), v(t.ndhl), v(t.sl), v(t.songay), v(t.hdsd), v(t.dd)])));
          xn.forEach((x) => pk.ct.push(base.concat(['Xét nghiệm', v(x.ten), v(x.kq), '', '', '', ''])));
        }
        goi.push(pk);
      }
    }
    const cho = docCho();
    const coCho = NHOM.filter((g) => { const x = cho[g.id]; return x && (x.xoaBN.length || x.daXoa.length || x.boDaXoa.length); });
    if (!goi.length && !coCho.length) { if (!im) say('☁ Không có thay đổi nào cần gửi – Google Sheet đã khớp với máy này.', '#2e7d32'); return; }
    const phan = [];
    for (let i = 0; i < goi.length; i += BN_MOI_LAN_GUI) phan.push(goi.slice(i, i + BN_MOI_LAN_GUI));
    if (!phan.length) phan.push([]);
    const dung = readJSON(DUNG_KEY, {}) || {}, loi = {}; let luot = 0, dong = 0, xong = 0;
    try {
      for (let pi = 0; pi < phan.length; pi++) {
        const nhom = {}, kem = pi === 0 ? coCho : [];
        const lay = (gid) => { const lb = nhanNhom(gid); return nhom[lb] || (nhom[lb] = { keys: [], luot: [], ct: [], xoaBN: [], daXoa: [], boDaXoa: [] }); };
        phan[pi].forEach((pk) => { const n = lay(pk.g); n.keys.push(...pk.keys); n.luot.push(...pk.luot); n.ct.push(...pk.ct); });
        kem.forEach((g) => {
          const n = lay(g.id), x = cho[g.id];
          n.xoaBN = x.xoaBN.slice(); n.boDaXoa = x.boDaXoa.slice();
          n.daXoa = x.daXoa.map((r) => [r.id, r.khoa, r.ma, c.tenNS ? r.ten : '', c.tenNS ? r.ns : '', r.ngay, r.luc]);
        });
        bao('☁ Đang gửi lên Google Sheet' + (phan.length > 1 ? ' – phần ' + (pi + 1) + '/' + phan.length : '') + ' (' + phan[pi].length + ' bệnh nhân' + (kem.length ? ' + việc xoá đang chờ' : '') + ')…');
        const r = await guiHTTP(c.url, JSON.stringify({ v: 31, act: 'ghi', ma: c.secret, nguoi: nguoi(), cotLuot: COT_LUOT, cotCT: COT_CT, cotDX: COT_DX, nhom }));
        if (!r || !r.ok) throw new Error((r && r.err) || 'Apps Script báo lỗi');
        const ket = r.ket || {};
        phan[pi].forEach((pk) => {
          const kq = ket[nhanNhom(pk.g)]; if (!kq || !kq.ok) return;
          const bn = docBN(pk.k); if (!bn) return;
          pk.isos.forEach((iso) => { const d = bn.ngay[iso]; if (d) d.gs = chuKy(bn, d, pk.g); });
          ghiBN(pk.k, bn);
        });
        kem.forEach((g) => { const kq = ket[g.label]; if (kq && kq.ok) { const cc = docCho(); delete cc[g.id]; writeJSON(CHO_KEY, cc); } });
        Object.keys(ket).forEach((lb) => { const kq = ket[lb]; if (kq.ok) { luot += kq.luot || 0; dong += kq.n || 0; } else loi[lb] = kq.err; if (typeof kq.dung === 'number') dung[lb] = kq.dung; });
        writeJSON(DUNG_KEY, dung); xong++;
      }
      const ds = Object.keys(loi);
      const day = NHOM.filter((g) => dung[g.label] >= CANH_BAO_PT).map((g) => g.label + ' ' + dung[g.label] + '%');
      bao((ds.length ? '⚠ ' : '☁ ') + (goi.length || !coCho.length ? 'Đã gửi ' + luot + ' lượt khám · ' + dong + ' dòng chi tiết' + (coCho.length ? ' + việc xoá' : '') : 'Đã gửi việc xoá') + ' lên Google Sheet' + (opt.het ? ' (toàn bộ)' : '') + (ds.length ? '\n  ✖ KHÔNG GHI ĐƯỢC: ' + ds.map((lb) => lb + ' – ' + loi[lb]).join(' · ') : '') + (day.length ? '\n  ⚠ Google Sheet đã dùng ' + day.join(', ') + ' giới hạn – nên chuyển nhóm đó sang file mới (xem hướng dẫn).' : ''), ds.length || day.length ? '#c62828' : '#2e7d32');
    } catch (e) {
      bao('✖ Gửi Google Sheet lỗi' + (phan.length > 1 ? ' ở phần ' + (xong + 1) + '/' + phan.length + ' (đã gửi xong ' + xong + ' phần)' : '') + ': ' + (e && e.message || e) + '. Dữ liệu trên máy vẫn còn – bấm ☁ Gửi Sheet để gửi lại.', '#c62828');
    }
    render();
  }
  const guiSheetNeuBat = async (opt) => { const c = docGS(); if (laGhi() && c.tuGui) await guiSheet(opt, true); };
  const guiChoNeuBat = async () => { const c = docGS(); if (laGhi() && c.tuGui && phien()) await guiSheet({ chiCho: true }, true); };

  const cotIdx = (hdr) => { const o = {}; (hdr || []).forEach((t, i) => { t = String(t).trim(); if (t && !(t in o)) o[t] = i; }); return o; };
  async function bangBam() {
    const idx = docIdx(), ks = new Set(), map = {};
    NHOM.forEach((g) => idx[g.id].forEach((p) => ks.add(p.k)));
    for (const k of ks) if (!k.startsWith('MA:') && !k.startsWith('H:')) map['#' + (await bam(k)).slice(0, 12)] = k;
    return map;
  }

  async function dongBo(tay) {
    const c = docGS();
    if (!c.url || !c.secret || dangTai || running) return;
    if (GM_getValue(CHO_SHEET_MOI_KEY, '')) {
      if (!tay) return;
      if (!confirm('Máy này vừa 🧹 xoá toàn bộ dữ liệu.\n\nGoogle Sheet đã được LÀM MỚI chưa (5 file mới, Apps Script đã triển khai Phiên bản mới)?\n\nNếu CHƯA, ⟳ sẽ tải lại toàn bộ dữ liệu CŨ về máy.\n\nOK = Sheet đã làm mới, tải bình thường · Huỷ = chưa tải')) { say('⟳ Chưa tải – chờ Google Sheet được làm mới.', '#e65100'); return; }
      GM_setValue(CHO_SHEET_MOI_KEY, '');
    }
    dangTai = true; render();
    try {
      if (!c.quyen) {
        const q = await guiHTTP(c.url, JSON.stringify({ v: 31, act: 'quyen', ma: c.secret }));
        if (!q || !q.ok) throw new Error((q && q.err) || 'Apps Script báo lỗi');
        c.quyen = q.quyen; writeJSON(GS_KEY, c); apQuyenNhom();
        if (sel.nhom && !NHOM.some((g) => g.id === sel.nhom)) sel = { nhom: null, bn: null, ngay: null, loai: null };
      }
      const st = readJSON(DB_KEY, null) || {};
      st.seq = st.seq || {}; st.tep = st.tep || {};
      const map = await bangBam(), tong = { luot: 0, xoa: 0, dx: 0 }, loiNhom = [];
      for (const g of NHOM) {
        try {
          let truoc = typeof st.seq[g.id] === 'number' ? st.seq[g.id] : -1, data = {}, den = null;
          for (let lanTai = 0; lanTai < 2; lanTai++) {
            data = {}; den = null;
            for (const trang of ['luot', 'ct', 'dx', 'xoa']) {
              const rows = []; let sau = truoc, hdr = [], lan = 0;
              for (;;) {
                lan++;
                say('⟳ Đang tải từ Google Sheet – ' + g.label + ' · ' + TEN_TRANG[trang] + (lan > 1 ? ' (' + rows.length + ' dòng…)' : '') + (truoc < 0 ? ' · lần đầu tải toàn bộ, có thể mất vài phút' : ''));
                const r = await guiHTTP(c.url, JSON.stringify({ v: 31, act: 'doc', ma: c.secret, nhom: g.label, trang, sau, den, max: TRANG_DOC }));
                if (!r || !r.ok) throw new Error(g.label + ': ' + ((r && r.err) || 'Apps Script báo lỗi'));
                if (den == null) den = r.den;
                if (truoc >= 0 && r.tep && st.tep[g.id] && st.tep[g.id] !== r.tep) den = -2;
                if (r.tep) st.tep[g.id] = r.tep;
                if (truoc > den) break;
                if (r.hdr && r.hdr.length) hdr = r.hdr;
                rows.push(...(r.rows || []));
                if (!r.con || r.cuoi <= sau) break;
                sau = r.cuoi;
              }
              if (truoc > den) break;
              data[trang] = { hdr, rows };
            }
            if (truoc > den) { log(g.label + ': file Sheet mới → tải lại từ đầu'); truoc = -1; continue; }
            break;
          }
          const kq = apDung(g, data, map);
          tong.luot += kq.luot; tong.xoa += kq.xoa; tong.dx += kq.dx;
          st.seq[g.id] = den; writeJSON(DB_KEY, st);
        } catch (e) {
          const m = String(e && e.message || e);
          if (/kết nối|trả lời|không đúng/.test(m)) throw e;
          loiNhom.push(m); log('⚠ ' + m);
        }
      }
      st.luc = Date.now(); writeJSON(DB_KEY, st);
      if (!loiNhom.length) GM_setValue(TAI_NGAY_KEY, homNay());
      const doi = tong.luot || tong.xoa || tong.dx;
      say('⟳ Đã cập nhật từ Google Sheet lúc ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + (doi ? ' – ' + tong.luot + ' lượt khám mới / thay đổi' + (tong.xoa ? ' · ' + tong.xoa + ' mục bị xoá' : '') + (tong.dx ? ' · ' + tong.dx + ' thay đổi ở Danh sách đã xoá' : '') : ' – không có thay đổi') + '.' + (loiNhom.length ? '\n  ⚠ Không tải được: ' + loiNhom.join(' · ') + ' (kiểm tra Apps Script đã có file cho nhóm này chưa)' : ''), loiNhom.length ? '#e65100' : '#2e7d32');
    } catch (e) { say('✖ Không tải được từ Google Sheet: ' + (e && e.message || e) + '. Panel vẫn dùng dữ liệu đang có trên máy – bấm ⟳ để thử lại.', '#c62828'); }
    finally { dangTai = false; render(); setTimeout(() => tuGopTheoMoc().catch((e) => log('tự gộp lỗi: ' + (e && e.message || e))), 300); }
  }

  function apDung(g, data, map) {
    const quanTri = !laMayXem();
    const cho = docCho()[g.id] || { xoaBN: [], daXoa: [], boDaXoa: [] };
    const choXoa = new Set(cho.xoaBN), choBo = new Set(cho.boDaXoa);
    const idx = docIdx(), cache = {}, dx = docDX();
    let doiIdx = false, doiDX = false, soLuot = 0, soXoa = 0, soDX = 0;
    const lay = (k) => (k in cache ? cache[k] : (cache[k] = docBN(k)));
    const lk = (ks) => (ks.startsWith('#') ? map[ks] || 'H:' + ks : 'MA:' + ks.toUpperCase());
    const o = (r, c, ten) => (c[ten] != null && r[c[ten]] != null ? String(r[c[ten]]).trim() : '');
    const cX = cotIdx(data.xoa.hdr);
    data.xoa.rows.forEach((r) => {
      const loai = o(r, cX, 'Loại'), gt = o(r, cX, 'Giá trị'); if (!gt) return;
      if (loai === 'bn') {
        const k = lk(gt), bn = lay(k);
        if (bn) ngayCuaNhom(bn, g.id).forEach((iso) => { delete bn.ngay[iso]; soXoa++; });
        if (idx[g.id].some((p) => p.k === k)) { idx[g.id] = idx[g.id].filter((p) => p.k !== k); doiIdx = true; }
      } else if (loai === 'ngay') {
        const i = gt.lastIndexOf('|'), k = lk(gt.slice(0, i)), iso = isoNhap(gt.slice(i + 1)), bn = lay(k);
        if (bn && bn.ngay[iso] && nhomNgay(bn, bn.ngay[iso]) === g.id) { delete bn.ngay[iso]; soXoa++; }
      } else if (loai === 'dx') {
        const n0 = (dx[g.id] || []).length;
        dx[g.id] = (dx[g.id] || []).filter((x) => x.id !== gt);
        if (dx[g.id].length !== n0) { doiDX = true; soDX++; }
      }
    });
    const cL = cotIdx(data.luot.hdr), cC = cotIdx(data.ct.hdr), ctTheo = {};
    data.ct.rows.forEach((r) => { const key = o(r, cC, 'Khoá') + '|' + o(r, cC, 'Ngày'); (ctTheo[key] = ctTheo[key] || []).push(r); });
    data.luot.rows.forEach((r) => {
      const ks = o(r, cL, 'Khoá'), ng = o(r, cL, 'Ngày'), iso = isoNhap(ng);
      if (!ks || !iso || choXoa.has(ks)) return;
      const k0 = lk(ks), k = theoGop(k0), ten = o(r, cL, 'Họ tên'), ns = o(r, cL, 'Ngày sinh'), ma = k === k0 ? o(r, cL, 'Mã BN') : '';
      let bn = lay(k);
      if (!bn) bn = cache[k] = { ma: ma || (k !== k0 ? (k.startsWith('MA:') ? k.slice(3) : '') : ks.startsWith('#') ? '' : ks), ten: ten || ks, ns: chuanNS(ns), bhyt: '', dc: '', nhom: g.id, ngay: {} };
      else { if (ten) bn.ten = ten; if (ns) bn.ns = chuanNS(ns); if (ma) bn.ma = ma; }
      const rg = /x/i.test(o(r, cL, 'Rút gọn')), thuoc = [], xn = [];
      (ctTheo[ks + '|' + ng] || []).forEach((x) => {
        const loai = boDau(o(x, cC, 'Loại')), tn = o(x, cC, 'Tên');
        if (loai === 'THUOC') thuoc.push(rg ? { ten: tn } : { ten: tn, ndhl: o(x, cC, 'Hàm lượng / Kết quả'), sl: o(x, cC, 'Số lượng'), songay: o(x, cC, 'Số ngày'), dd: o(x, cC, 'Đường dùng'), hdsd: o(x, cC, 'Hướng dẫn sử dụng') });
        else if (loai === 'XET NGHIEM') xn.push({ ten: tn, kq: o(x, cC, 'Hàm lượng / Kết quả') });
      });
      const cu = bn.ngay[iso], tongXN = o(r, cL, 'Tổng số XN');
      const d = { nhom: g.id, icd: o(r, cL, 'ICD'), thuoc, xn, soXN: tongXN !== '' && !isNaN(+tongXN) ? +tongXN : xn.filter(coKQ).length, quetLuc: (cu && cu.quetLuc) || 'tải từ Google Sheet', quetBoi: (cu && cu.quetBoi) || '', lanQuet: (cu && cu.lanQuet) || 1 };
      if (rg) d.rutGon = true;
      if (cu && cu.cdTen && cu.icd === d.icd) d.cdTen = cu.cdTen;
      const s = chuKy(bn, d, g.id);
      if (cu && nhomNgay(bn, cu) === g.id && chuKy(bn, cu, g.id) === s) { if (cu.gs !== s) cu.gs = s; }
      else if (quanTri && cu && cu.gs !== chuKy(bn, cu, g.id)) { /* giữ dữ liệu chưa gửi */ }
      else { d.gs = s; bn.ngay[iso] = d; soLuot++; }
      if (ganIdx(idx, g.id, k, bn)) doiIdx = true;
    });
    const cD = cotIdx(data.dx.hdr);
    data.dx.rows.forEach((r) => {
      const id = o(r, cD, 'Mã dòng'); if (!id || choBo.has(id)) return;
      const ds = dx[g.id] = dx[g.id] || [];
      const row = { id, khoa: o(r, cD, 'Khoá'), ma: o(r, cD, 'Mã BN'), ten: o(r, cD, 'Họ tên'), ns: o(r, cD, 'Ngày sinh'), ngay: o(r, cD, 'Ngày lấy thuốc 12 tháng cuối'), luc: o(r, cD, 'Ngày xoá') };
      const i = ds.findIndex((x) => x.id === id);
      if (i >= 0) ds[i] = row; else ds.unshift(row);
      doiDX = true; soDX++;
    });
    Object.keys(cache).forEach((k) => {
      const bn = cache[k]; if (!bn) return;
      chuanHoaBN(bn);
      if (Object.keys(bn.ngay).length) ghiBN(k, bn);
      else { xoaKhoa(k); NHOM.forEach((n) => { if (idx[n.id].some((p) => p.k === k)) { idx[n.id] = idx[n.id].filter((p) => p.k !== k); doiIdx = true; } }); }
    });
    if (doiIdx) ghiIdx(idx);
    if (doiDX) writeJSON(DX_KEY, dx);
    if (sel.bn && !docBN(sel.bn)) sel = { nhom: sel.nhom, bn: null, ngay: null, loai: null };
    return { luot: soLuot, xoa: soXoa, dx: soDX };
  }

  /* =====================================================================
   * 🔎 TỰ TÌM BỆNH NHÂN + 2.8.10: TỰ THU VỀ TÓM TẮT KHI MỞ POPUP HIS
   * ===================================================================== */
  const anhChon = () => { const r = docNhanBN(); return r.ten ? [r.ma, r.ten, r.ns, r.bhyt, r.dc].join('|') : ''; };
  let anhCu = '', anhCho = '', dangTim = false, truocPopup = false;

  const coPopupHIS = () => {
    for (const d of allDocs()) {
      for (const el of d.querySelectorAll('.modal.in, .modal.show, .ui-dialog')) {
        if (el.closest && (el.closest('#hisadQlbaBar') || el.closest('[data-hisad-qlba-modal="1"]'))) continue;
        if (vis(el)) return true;
      }
    }
    return false;
  };

  const moTomTat = () => {
    if (ui.m === 'gon' && !running) { ui.m = 'tt'; ui.mMo = 'tt'; ui.c = false; saveUI(); apCheDo(); }
  };

  // 0.1.2: vẽ lại khung vàng chắc chắn (render lỗi giữa chừng vẫn vẽ tóm tắt)
  function capNhatVang() {
    try { render(); } catch (e) { log('vẽ bảng QLBA lỗi: ' + (e && e.message || e)); }
    try { veTomTat(); } catch (e) { log('vẽ tóm tắt lỗi: ' + (e && e.message || e)); }
  }
  async function timBNHIS() {
    const r = docNhanBN(), idx = docIdx();
    const coKhoa = (k) => NHOM.filter((g) => idx[g.id].some((p) => p.k === k)).map((g) => g.id);
    const goc = boDau(r.ten) + '|' + chuanNS(r.ns);
    const ds = [].concat(...NHOM.map((g) => idx[g.id]));
    const kMa = r.ma ? theoGop('MA:' + String(r.ma).trim().toUpperCase()) : '';
    let cung = kMa && coKhoa(kMa).length ? [kMa] : [...new Set(ds.filter((p) => boDau(p.ten) + '|' + chuanNS(p.ns) === goc).map((p) => p.k))];
    if (cung.length > 1) {
      const cc = await docCCCD(dongDangChon(), r.ten);
      if (cc) { const dung = cung.filter((k) => ds.some((p) => p.k === k && chuanCCCD(p.cccd) === cc)); if (dung.length === 1) cung = dung; }
    }
    if (cung.length > 1) {
      const nIcd = nhomTuChanDoan(r.chanDoan);
      const nhomCo = NHOM.filter((g) => idx[g.id].some((p) => cung.includes(p.k))).map((g) => g.id);
      const nhom = nhomCo.includes(nIcd) ? nIcd : nhomCo.includes(sel.nhom) ? sel.nhom : nhomCo[0];
      sel = { nhom, bn: null, ngay: null, loai: null }; tim = r.ten; xemKhac = null; moRong = false; hetCap2 = false;
      ttBN = { canhBao: '⚠ ' + r.ten + (r.ns ? ' · ' + r.ns : '') + ': có ' + cung.length + ' người cùng tên + ngày sinh – chưa phân biệt được (thiếu CCCD). Đề nghị TRA TRỰC TIẾP trên HIS.' };
      moTomTat(); capNhatVang();
      say('⚠ ' + r.ten + (r.ns ? ' (' + r.ns + ')' : '') + ': có ' + cung.length + ' người cùng tên + ngày sinh trong dữ liệu – không tự chọn. Đề nghị TRA THÔNG TIN TRỰC TIẾP trên HIS rồi bấm chọn đúng người.', '#c62828');
      return;
    }
    const k = cung[0] || null, bn = k ? docBN(k) : null;
    if (!bn) {
      ttBN = { chuaCo: '🔎 ' + r.ten + (r.ns ? ' · ' + r.ns : '') + ' – chưa có trong dữ liệu QLBA (nhóm COPD / Hen PQ / Tuyến giáp / THA / ĐTĐ / Tim mạch). Lấy dữ liệu: ▦ Đầy đủ → 🩺 Xuất Dữ Liệu Bệnh Nhân.' };
      moTomTat(); capNhatVang();
      say('🔎 ' + r.ten + (r.ns ? ' (' + r.ns + ')' : '') + ' – chưa có trong dữ liệu.', '#e65100');
      return;
    }
    const nhoms = coKhoa(k).filter((n) => ngayCuaNhom(bn, n).length);
    if (!nhoms.length) {
      ttBN = { chuaCo: '🔎 ' + r.ten + ' – chưa có lần lấy thuốc nào.' };
      moTomTat(); capNhatVang();
      say('🔎 ' + r.ten + ' – chưa có lần lấy thuốc nào.', '#e65100');
      return;
    }
    const moiNhat = (n) => ngayCuaNhom(bn, n).sort().slice(-1)[0];
    const nIcd = nhomTuChanDoan(r.chanDoan);
    const nhom = nhoms.includes(nIcd) ? nIcd : nhoms.includes(sel.nhom) ? sel.nhom : nhoms.sort((a, b) => moiNhat(b).localeCompare(moiNhat(a)))[0];
    sel = { nhom, bn: k, ngay: moiNhat(nhom), loai: null }; tim = ''; xemKhac = null; moRong = false; hetCap2 = false; ttBN = { k };
    moTomTat(); capNhatVang();
    colsBox.querySelectorAll('[data-on="1"]').forEach((e) => { try { e.scrollIntoView({ block: 'nearest' }); } catch (_) {} });
    const khac = nhoms.filter((n) => n !== nhom).map(nhanNhom);
    say('🔎 Đã tìm thấy ' + bn.ten + ' · ' + nhanNhom(nhom) + ' · lần gần nhất ' + hienNgay(sel.ngay) + (khac.length ? ' · còn có ở: ' + khac.join(', ') : ''), '#2e7d32');
  }

  setInterval(async () => {
    // 2.8.10: khi vừa mở popup khác trên HIS -> tự thu về Tóm tắt (không ép nếu người dùng tự bấm Đầy đủ sau đó)
    const coPopup = coPopupHIS();
    if (coPopup && !truocPopup && !running && ui.m === 'du') {
      datCheDo('tt');
    }
    truocPopup = coPopup;

    const a = anhChon();
    if (running || dangTai) { anhCu = anhCho = a; return; }
    if (!a || a === anhCu || dangTim) return;
    if (a !== anhCho) { anhCho = a; return; }
    anhCu = a; dangTim = true;
    try { await timBNHIS(); } catch (e) { log('tự tìm bệnh nhân lỗi: ' + (e && e.message || e)); }
    finally { dangTim = false; }
  }, 700);

  // 0.1.2: bấm tên BN (cột đỏ hoặc lưới HIS) → tìm ngay cho khung vàng, không chờ vòng 0,7 giây
  //        (chờ tới khi HIS hiện đúng tên BN vừa chọn, tối đa 8 giây)
  let bnHen = 0;
  HAD.on('bnClear', () => { bnHen++; ttBN = null; sel = { nhom: sel.nhom, bn: null, ngay: null, loai: null }; try { veTomTat(); } catch (_) {} });   // 0.1.8
  HAD.on('bn', (x) => {
    const lan = ++bnHen, t0 = Date.now();
    ttBN = { chuaCo: '⏳ Đang tìm ' + ((x && (x.hoTen || x.maBN)) || 'bệnh nhân') + '…' };
    try { veTomTat(); } catch (_) {}
    const thu = async () => {
      if (lan !== bnHen) return;   // đã chọn BN khác
      const r = docNhanBN();
      const khop = r.ten && (!x || !x.hoTen || boDau(r.ten) === boDau(x.hoTen));
      if ((!khop || dangTim || running || dangTai) && Date.now() - t0 < 8000) { setTimeout(thu, 300); return; }
      if (running || dangTai || dangTim) { ttBN = null; try { veTomTat(); } catch (_) {} return; }   // đang quét / tải – vòng 0,7 giây sẽ tìm sau
      if (!r.ten) { ttBN = { chuaCo: '🔎 Chưa đọc được tên BN trên HIS (#lblMSG_TENBENHNHAN) – bấm lại tên BN.' }; try { veTomTat(); } catch (_) {} return; }
      anhCu = anhCho = anhChon(); dangTim = true;
      try { await timBNHIS(); } catch (e) { log('tự tìm bệnh nhân lỗi: ' + (e && e.message || e)); capNhatVang(); }
      finally { dangTim = false; }
    };
    setTimeout(thu, 250);
  });

  document.body.appendChild(bar);
  {
    const yHost = HAD.host('yellow');
    if (yHost) {
      const SHOW_KEY = 'hisad.qlba.show.v1';
      const nutDu = h('button', { type: 'button', class: 'hisad-btn hisad-btn-sm hisad-btn-light', title: 'Hiện / ẩn bảng Quản Lý Bệnh Án đầy đủ (quét, Excel, Google Sheet, ký số…)' }, '▦ Đầy đủ');
      const apHien = (v) => {
        bar.style.display = v ? '' : 'none';
        bar.style.zIndex = '2147482650';   // trên bảng KHOA KHÁM BỆNH LẠNG GIANG
        nutDu.textContent = v ? '▣ Ẩn bảng đầy đủ' : '▦ Đầy đủ';
        if (v && ui.m === 'gon') datCheDo('du');
      };
      nutDu.addEventListener('click', () => { const v = bar.style.display === 'none'; GM_setValue(SHOW_KEY, v); apHien(v); });
      HAD.on('thuGon', () => { if (bar.style.display !== 'none') { GM_setValue(SHOW_KEY, false); apHien(false); } });   // 0.1.5: Esc thu gọn cả bảng đầy đủ
      yHost.append(
        h('div', { class: 'hisad-box-h' }, h('span', {}, '📋 Quản Lý Bệnh Án – tóm tắt ', ttHen), nutDu),
        h('div', { class: 'hisad-box-b' }, tomTat));
      apHien(!!GM_getValue(SHOW_KEY, false));
    }
  }
  apQuyenNhom();
  // 2.9.0: gửi lại tệp đã ký đang chờ lên Google Drive (lúc mở trang và mỗi 5 phút)
  setTimeout(() => xuLyHangDoi(true), 8000);
  setInterval(() => { if (!running) xuLyHangDoi(true); }, 300000);
  if (sel.nhom && !NHOM.some((g) => g.id === sel.nhom)) sel = { nhom: null, bn: null, ngay: null, loai: null };
  render();

  if (!docGS().url) setTimeout(() => tuGopTheoMoc().catch((e) => log('tự gộp lỗi: ' + (e && e.message || e))), 1500);
  if (docGS().url && GM_getValue(CHO_SHEET_MOI_KEY, '')) {
    say('🧹 Máy này vừa xoá toàn bộ dữ liệu – không tự tải từ Google Sheet. Khi Sheet đã làm mới, bấm ⟳ (sẽ hỏi xác nhận 1 lần).', '#e65100');
  } else if (docGS().url) {
    if (GM_getValue(TAI_NGAY_KEY, '') !== homNay()) setTimeout(() => dongBo(), 1500);
    else {
      setTimeout(() => tuGopTheoMoc().catch((e) => log('tự gộp lỗi: ' + (e && e.message || e))), 1500);
      const luc = (readJSON(DB_KEY, null) || {}).luc;
      say('✔ Hôm nay đã tải từ Google Sheet' + (luc ? ' lúc ' + new Date(luc).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '') + ' – không tự tải lại. Cần dữ liệu mới nhất → bấm ⟳.', '#2e7d32');
    }
  }
})();
  } catch (e) { console.error('[KHOA KHÁM BỆNH LẠNG GIANG] MODULE D – QUẢN LÝ BỆNH ÁN lỗi:', e); }

  // ######################################################################
  // ##  MODULE E – CLS HÔM NAY
  // ######################################################################
  try {
// ===== MODULE E – CLS HÔM NAY (hàm API chỉ đọc lấy từ HIS - Tra cứu CLS 0.1.4) – khung nâu =====
(function () {
  'use strict';
  const HDR = HAD.host('brown');
  if (!HDR) return;
  /* =====================================================================
   * CÀI ĐẶT
   * ===================================================================== */
  const PANEL_NAME = 'KHOA KHÁM BỆNH LẠNG GIANG · CLS hôm nay';
  const SCRIPT_VERSION = '0.1.4';
  const LOAI_MAC_DINH = '1,2,3';                    // 0.1.1: 1 = Phiếu XN, 2 = Phiếu CDHA (gồm TDCN), 3 = Phiếu PTTT; 4–7 thêm trong ⚙
  const LOAI_TEN = { 1: 'Xét nghiệm', 2: 'CĐHA - TDCN', 3: 'PTTT' };
  const LOAI_MBP = { 'PHIEU XN': 'Xét nghiệm', 'PHIEU CDHA': 'CĐHA - TDCN', 'PHIEU PTTT': 'PTTT' };   // theo trường LOAIPHIEUMBP
  const HIS = {
    luoiBN: 'grdDSBenhNhan',
    maBN: '#lblMSG_MABENHAN',
    tenBN: '#lblMSG_TENBENHNHAN',
    nsBN: '#lblMSG_NGAYSINH',
    xn: {
      tab: ['#tabXetNghiemTab'],
      tabText: ['xét nghiệm'],
      list: 'tabXetNghiemgrdXetNghiem',
      listTab: '#tabXetNghiemtab1',
      detailTab: '#tabXetNghiemtab2',
      detail: 'tabXetNghiemgrdXetNghiemChiTiet',
    },
  };
  const API_DOC = ['NT.024.DSPHIEUCLS', 'NT.024.2'];   // chỉ đọc – không lệnh nào khác được gọi
  const F = {
    ten: ['TENDICHVU', 'TENXETNGHIEM'],
    kq: ['GIATRI_KETQUA', 'KETQUA', 'KETLUAN', 'KET_LUAN'],
    dv: ['DONVI', 'DONVITINH', 'DVT'],
    csbt: ['TRISOBINHTHUONG', 'CHISOBINHTHUONG'],
    cd: ['TENCHIDINH'],
    soPhieu: ['SOPHIEU', 'MAPHIEU'],
    nguoi: ['NGUOITRAKETQUA', 'BACSITHUCHIEN'],
    traLuc: ['THOIGIANTRAKETQUA', 'THOIGIANTRAKETQUA1'],
  };
  /* =====================================================================
   * TIỆN ÍCH
   * ===================================================================== */
  const readJSON = (k, def) => { try { const v = GM_getValue(k, ''); return v ? JSON.parse(v) : def; } catch (e) { return def; } };
  const writeJSON = (k, v) => GM_setValue(k, JSON.stringify(v));
  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'style') e.style.cssText = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    kids.flat().forEach((c) => { if (c == null || c === false) return; e.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return e;
  };
  const btn = (txt, fn, title, cls = 'btn-default') => h('button', { type: 'button', class: 'btn btn-sm ' + cls, style: 'margin:2px;cursor:pointer', title: title || '', onclick: fn }, txt);
  const log = (...a) => console.log('[' + PANEL_NAME + ']', ...a);
  const pad = (n) => String(n).padStart(2, '0');
  const homNay = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const boDau = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/\s+/g, ' ').trim().toUpperCase();
  const sapNgay = (t) => { const m = String(t || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/); return m ? m[3] + pad(m[2]) + pad(m[1]) + pad(m[4] || 0) + (m[5] || '00') : ''; };
  const boHTML = (s) => String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/t[dh]>/gi, ' | ').replace(/<\/(tr|p|div|li|h\d)>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[ \t]+/g, ' ').replace(/\n\s+/g, '\n').trim();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function allDocs(root = document, acc = []) {
    acc.push(root);
    root.querySelectorAll('iframe, frame').forEach((f) => { try { if (f.contentDocument) allDocs(f.contentDocument, acc); } catch (_) {} });
    return acc;
  }
  const qs = (s) => { for (const d of allDocs()) { const e = d.querySelector(s); if (e) return e; } return null; };
  const byId = (id) => qs('[id="' + id + '"]');
  const vis = (el) => {
    if (!el) return false;
    const s = el.ownerDocument.defaultView.getComputedStyle(el);
    return s.display !== 'none' && s.visibility !== 'hidden' && (el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0);
  };
  function clickEl(el) {
    try { el.scrollIntoView({ block: 'nearest' }); } catch (_) {}
    const w = el.ownerDocument.defaultView;
    ['mousedown', 'mouseup', 'click'].forEach((t) => el.dispatchEvent(new w.MouseEvent(t, { bubbles: true, cancelable: true, view: w })));
  }
  const txt = (el) => (el ? String(el.value != null && !['LABEL', 'SPAN', 'DIV'].includes(el.tagName) ? el.value : el.textContent).replace(/\s+/g, ' ').trim() : '');
  function cell(tr, grid, colName) {
    let td = tr.querySelector('td[aria-describedby="' + grid + '_' + colName + '"]');
    if (!td) { const th = tr.ownerDocument.getElementById(grid + '_' + colName); if (th) td = tr.children[Array.from(th.parentElement.children).indexOf(th)]; }
    return td ? String(td.textContent).replace(/\s+/g, ' ').trim() : '';
  }
  const gridSnap = (id) => { const g = byId(id); return g ? g.querySelectorAll('tr.jqgrow').length + ':' + g.textContent.length + ':' + g.textContent.slice(0, 200) : '-'; };
  async function choYen(snap, ms = 6000, yen = 700) {
    let cu = snap(), t = Date.now(); const t0 = Date.now();
    while (Date.now() - t0 < ms) { await sleep(150); const m = snap(); if (m !== cu) { cu = m; t = Date.now(); } else if (Date.now() - t >= yen) return; }
  }
  const dongDangChon = () => { const g = byId(HIS.luoiBN); return g ? g.querySelector('tr.jqgrow[aria-selected="true"], tr.jqgrow.ui-state-highlight') : null; };
  const docDong = (tr) => {
    const c = (k) => cell(tr, HIS.luoiBN, k);
    return { kb: c('KHAMBENHID'), bn: c('BENHNHANID'), ten: c('TENBENHNHAN'), ma: c('MABENHNHAN') };
  };

  /* =====================================================================
   * CÀI ĐẶT LƯU TRÊN MÁY (không lưu dữ liệu bệnh nhân)
   * ===================================================================== */
  const UI_KEY = 'hisad.cls.ui.v1', CFG_KEY = 'hisad.cls.cfg.v1';
  const ui = Object.assign({ x: null, y: null, m: 'du' }, readJSON(UI_KEY, {}) || {});
  const saveUI = () => writeJSON(UI_KEY, ui);
  const docCfg = () => Object.assign({ loai: LOAI_MAC_DINH, tuTra: true }, readJSON(CFG_KEY, {}) || {});
  const dsLoai = () => [...new Set(String(docCfg().loai).split(/[,;\s]+/).map((s) => s.trim()).filter((s) => /^-?\d+$/.test(s)))];
  // 0.1.1: nhóm luôn hiện trên đầu – Sinh hóa máu rồi FT3, FT4, TSH (theo thứ tự). Mỗi mục: "Tên = từ khoá / từ khoá"
  //   từ khoá so với tên chỉ số đã bỏ dấu, bỏ chữ "Định lượng / Đo hoạt độ" ở đầu; chỉ tính trong máu (bỏ niệu / nước tiểu)
  const UU_TIEN_MD = 'Glucose = GLUCOSE; Ure = URE; Creatinin = CREATININ; Acid uric = ACID URIC / AXIT URIC; Cholesterol = CHOLESTEROL; ' +
    'Triglycerid = TRIGLYCERID / TRIGLYCERIDE; HDL-C = HDL; LDL-C = LDL; AST (GOT) = AST / GOT / SGOT; ALT (GPT) = ALT / GPT / SGPT; ' +
    'GGT = GGT / GAMA GT / GAMMA GT; Bilirubin = BILIRUBIN; Protein = PROTEIN TOAN PHAN / PROTEIN; Albumin = ALBUMIN; ' +
    'Na+ = NA / NATRI; K+ = K / KALI; Cl- = CL / CLO / CLORUA; Calci = CALCI / CANXI / CALCIUM / CA TOAN PHAN / CA++ / CA ION; ' +
    'FT3 = FT3 / FREE T3 / T3 TU DO; FT4 = FT4 / FREE T4 / T4 TU DO; TSH = TSH';
  const uuTienDs = () => String(docCfg().uuTien || UU_TIEN_MD).split(';').map((x) => {
    const [ten, ks] = x.split('=');
    return { ten: String(ten || '').trim(), ks: String(ks == null ? ten : ks).split('/').map((k) => boDau(k)).filter(Boolean) };
  }).filter((x) => x.ten && x.ks.length);
  const tenSach = (t) => boDau(t).replace(/^(DINH LUONG|DO HOAT DO|DO|XET NGHIEM)\s+/, '').trim();
  function viTriUuTien(d, ds) {   // -1 = không thuộc nhóm đầu
    const all = boDau((d.ten || '') + ' ' + (d.cd || '') + ' ' + ((d.p && d.p.tenLoai) || ''));
    if (/NIEU|NUOC TIEU/.test(all)) return -1;
    const n = tenSach(d.ten);
    // khớp từ khoá dài trước (HDL / LDL trước Cholesterol…)
    let best = -1, bestLen = 0;
    ds.forEach((o, i) => o.ks.forEach((k) => {
      if (k.length > bestLen && n.startsWith(k) && !/[A-Z0-9]/.test(n.charAt(k.length))) { best = i; bestLen = k.length; }
    }));
    return best;
  }

  /* =====================================================================
   * API NỘI BỘ HIS (chỉ đọc)
   * ===================================================================== */
  const UW = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  const maPhien = () => {
    for (const f of [() => UW.RestInfo && UW.RestInfo.uuid, () => UW.ajaxSvc && UW.ajaxSvc.uuid, () => UW.jsonrpc && UW.jsonrpc.AjaxJson && UW.jsonrpc.AjaxJson.uuid]) {
      try { const v = f(); if (v) return String(v); } catch (_) {}
    }
    throw new Error('không thấy mã phiên đăng nhập HIS (RestInfo.uuid)');
  };
  const diaChiAPI = () => {
    let u = '';
    try { u = UW.jsonrpc && UW.jsonrpc.AjaxJson && UW.jsonrpc.AjaxJson.serviceURL; } catch (_) {}
    try { return new URL(u || '/vnpthis/RestService', location.href).href.split('?')[0]; } catch (_) { return location.origin + '/vnpthis/RestService'; }
  };
  async function goiAPI(url) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 20000);
    try {
      const r = await fetch(url, { method: 'GET', credentials: 'same-origin', signal: ac.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return JSON.parse(await r.text());
    } catch (e) { throw new Error(e && e.name === 'AbortError' ? 'HIS không trả lời (20 giây)' : (e && e.message || String(e))); }
    finally { clearTimeout(t); }
  }
  async function goiDS(ten, opts, sidx) {
    if (!API_DOC.includes(ten)) throw new Error('lệnh ' + ten + ' không nằm trong danh sách được phép');
    const out = [];
    for (let trang = 1; trang <= 50; trang++) {
      const pd = JSON.stringify({ func: 'ajaxExecuteQueryPaging', uuid: maPhien(), params: [ten], options: opts.map((v, i) => ({ name: '[' + i + ']', value: v })) });
      const kq = await goiAPI(diaChiAPI() + '?postData=' + encodeURIComponent(pd) + '&_search=false&nd=' + Date.now() + '&rows=500&page=' + trang + '&sidx=' + encodeURIComponent(sidx || '') + '&sord=asc');
      if (!kq || !Array.isArray(kq.rows)) throw new Error(ten + ': ' + ((kq && (kq.error_msg || kq.msg)) || 'kết quả không đúng dạng'));
      out.push(...kq.rows);
      if (!(Number(kq.total) > trang)) break;
    }
    return out;
  }
  const oAPI = (x, k) => (x && x[k] != null ? String(x[k]).replace(/\s+/g, ' ').trim() : '');
  const lay = (x, ks) => { for (const k of ks) { const v = oAPI(x, k); if (v) return v; } return ''; };
  const layKQ = (x) => { for (const k of F.kq) { if (x && x[k] != null && String(x[k]).trim()) return boHTML(x[k]); } return ''; };
  const tenLoaiCua = (x, l) => (LOAI_MBP[boDau(oAPI(x, 'LOAIPHIEUMBP'))] || oAPI(x, 'LOAIPHIEUMBP') || LOAI_TEN[l] || 'CLS loại ' + l);
  const so = (v) => { const m = String(v == null ? '' : v).replace(',', '.').match(/^\s*[<>≤≥]?\s*(-?\d+(?:\.\d+)?)\s*$/); return m ? parseFloat(m[1]) : NaN; };
  // 0.1.1: CSBT "0.0 - 0.0" hoặc chỉ có đơn vị → bỏ
  const sachCSBT = (s, dv) => { s = String(s || '').trim(); return !s || /^0(\.0+)?\s*-\s*0(\.0+)?/.test(s) || boDau(s) === boDau(dv) ? '' : s; };
  function dongCT(x) {
    const kq = layKQ(x), dv = lay(x, F.dv);
    const tv = x && x.KETQUACLS ? boHTML(x.KETQUACLS) : '';
    const lo = parseFloat(oAPI(x, 'GIATRINHONHAT')), hi = parseFloat(oAPI(x, 'GIATRILONNHAT')), v = so(kq);
    let co = '';
    if (isFinite(lo) && isFinite(hi) && hi > lo && isFinite(v)) co = v < lo ? '▼' : v > hi ? '▲' : '';
    const dicom = oAPI(x, 'LINK_DICOM');
    return {
      ten: lay(x, F.ten), kq, dv, csbt: sachCSBT(lay(x, F.csbt), dv), cd: lay(x, F.cd), co,
      ttkq: oAPI(x, 'TRANGTHAIKETQUA'), traLuc: lay(x, F.traLuc), nguoi: lay(x, F.nguoi),
      toanVan: tv && boDau(tv) !== boDau(kq) ? tv : '',
      kl: lay(x, ['KETLUAN', 'KET_LUAN']),   // 0.1.17: kết luận CĐHA cho Báo Cáo Trực
      dicom: /^https?:\/\//i.test(dicom) ? dicom : '',
    };
  }
  // 0.1.19 (41): "chưa / đang / chờ / huỷ" = chưa có kết quả; ô kết quả phải có giá trị thật (bỏ chữ giữ chỗ)
  const CHUA_TT = /(^|[^A-Z])(CHUA|DANG|CHO|HUY)([^A-Z]|$)/;
  const coGiaTri = (v) => {
    const t = boDau(String(v == null ? '' : v).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ')).trim();
    if (!t || /^[-–_.…\s\/]*$/.test(t)) return false;
    return !/^(CHUA CO( KET QUA)?|CHUA TRA( KET QUA)?|CHO( KET QUA)?|DANG (THUC HIEN|XU LY|CHO)|N\/?A)$/.test(t);
  };
  const ttXong = (s) => { const t = boDau(s); return !!t && !CHUA_TT.test(t) && /DA TRA|CO KET QUA|HOAN THANH/.test(t); };
  const daTraKQ = (d) => { const tt = boDau(d.ttkq); if (tt && CHUA_TT.test(tt)) return false; return coGiaTri(d.kq) || ttXong(d.ttkq); };

  async function traAPI(ids, laMoi) {
    const loais = dsLoai(), phieu = new Map(), loi = [];
    for (const l of loais) {
      try {
        const rows = await goiDS('NT.024.DSPHIEUCLS', [ids.kb, ids.bn, l, -1], 'KHOADIEUTRI asc, ');
        rows.forEach((x) => { const id = oAPI(x, 'MAUBENHPHAMID'); if (id && !phieu.has(id)) phieu.set(id, { x, loai: l }); });
      } catch (e) { loi.push('loại ' + l + ': ' + (e && e.message || e)); }
      if (!laMoi()) return null;
    }
    if (!phieu.size && loi.length === loais.length) throw new Error(loi.join(' · '));
    const out = [];
    for (const [id, p] of phieu) {
      if (!laMoi()) return null;
      const ct = await goiDS('NT.024.2', [id], 'TENCHIDINH asc, ');
      const ngay = oAPI(p.x, 'NGAYMAUBENHPHAM');
      out.push({
        id, loai: p.loai,
        tenLoai: tenLoaiCua(p.x, p.loai),
        ngay, sap: sapNgay(ngay),
        soPhieu: lay(p.x, F.soPhieu),
        phong: oAPI(p.x, 'PHONGCHIDINH'),
        trangThai: oAPI(p.x, 'TRANGTHAI_PHIEU'),
        dong: ct.map(dongCT).filter((d) => d.ten),
      });
    }
    return { phieu: out, loi };
  }

  /* Bỏ điện giải niệu (Na+ / K+ / Cl dưới phiếu điện giải niệu) */
  function boDGNieu(dong) {
    const nieu = (s) => /NIEU|NUOC TIEU/.test(boDau(s));
    const con = (t) => /^(DINH LUONG\s+)?(NA|NATRI|K|KALI|CL|CLO|CLORUA)\b/.test(boDau(t));
    let chaNieu = false;
    return dong.filter((x) => {
      const cd = String(x.cd || '').trim();
      if (con(x.ten)) return !(cd ? nieu(cd) : chaNieu);
      chaNieu = /DIEN GIAI/.test(boDau(x.ten)) && nieu(x.ten);
      return true;
    });
  }

  // 0.1.1: dòng tổng (Tên DV = Tên chỉ định, có chỉ số con) thành tiêu đề nhóm, chỉ số con thụt vào
  function xepCha(dong) {
    const bc = (x) => boDau(x.cd), bt = (x) => boDau(x.ten);
    const coCon = new Set(dong.filter((x) => x.cd && bt(x) !== bc(x)).map(bc));
    const coCha = new Set(dong.filter((x) => x.cd && bt(x) === bc(x)).map(bc));
    const thuTu = [], nhom = {};
    dong.forEach((x) => { const k = x.cd ? bc(x) : '§' + thuTu.length; if (!nhom[k]) { nhom[k] = []; thuTu.push(k); } nhom[k].push(x); });
    const out = [];
    thuTu.forEach((k) => {
      const ds = nhom[k];
      const cha = ds.filter((x) => x.cd && bt(x) === bc(x) && coCon.has(bc(x)));
      const con = ds.filter((x) => !cha.includes(x));
      cha.forEach((x) => out.push(Object.assign({}, x, { laCha: true })));
      con.forEach((x) => out.push(Object.assign({}, x, { laCon: !!x.cd && coCha.has(bc(x)) && bt(x) !== bc(x) })));
    });
    return out;
  }
  const rutTen = (t) => { const r = String(t || '').replace(/^\s*định\s+lượng\s+/i, '').replace(/\[[^\]]*\]/g, '').replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim(); return r || String(t || ''); };
  /* =====================================================================
   * KHOA KHÁM BỆNH LẠNG GIANG – KHUNG NÂU: CLS HÔM NAY của BN đang chọn
   * Chỉ phiếu có ngày chỉ định = hôm nay; 0.1.1: ⭐ Sinh hóa máu + FT3/FT4/TSH luôn trên đầu, sau đó bất thường (▲▼) của XN khác; chưa có KQ hiện ⏳.
   * ===================================================================== */
  const ymd = () => { const d = new Date(); return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); };
  let kq = null, dangTra = false, luot = 0, daTra = '', choKey = '';
  const nTra = h('button', { type: 'button', class: 'hisad-btn hisad-btn-sm hisad-btn-light', title: 'Tra lại CLS của BN đang chọn' }, '⟳');
  const nCfg = h('button', { type: 'button', class: 'hisad-btn hisad-btn-sm hisad-btn-light', title: 'Loại phiếu CLS cần tra (1 = XN, 2 = CĐHA, 3 = PTTT) và danh sách ⭐ nhóm luôn hiện trên đầu' }, '⚙');
  const tieuDe = h('span', {}, '🧪 CLS hôm nay');
  const than = h('div', { class: 'hisad-box-b' });
  // 0.1.17: 🖨 XN / 🖨 CĐHA – chỉ mở thẻ trên HIS để in (kiểm tra BN ở bảng chính)
  const nutIn = (kind, chu, tieu) => h('button', { type: 'button', class: 'hisad-btn hisad-btn-sm', title: tieu,
    style: 'background:#fce4ec;border:1px solid #f48fb1;color:#880e4f;font-weight:bold', onclick: () => { if (HAD.inCLS) HAD.inCLS(kind); } }, chu);
  const nInXN = nutIn('xn', '🖨 XN', 'Mở thẻ Xét nghiệm trên HIS để in kết quả (bảng thu thành ô nổi)');
  const nInCD = nutIn('cdha', '🖨 CĐHA', 'Mở thẻ CĐHA trên HIS để in kết quả (bảng thu thành ô nổi)');
  HDR.append(h('div', { class: 'hisad-box-h' }, tieuDe, h('span', { style: 'display:flex;gap:3px' }, nInXN, nInCD, nTra, nCfg)), than);

  async function tra(ids, ep) {
    if (!ids || !ids.kb || !ids.bn) { kq = { loiChon: '✖ Lưới bệnh nhân không có cột ẩn KHAMBENHID / BENHNHANID.' }; ve(); return; }
    if (!ep && ids.kb === daTra) return;
    daTra = ids.kb;
    const my = ++luot, laMoi = () => my === luot;
    dangTra = true;
    kq = { ten: ids.ten || '', phieu: [], khac: 0, loi: [] };
    ve();
    try {
      const r = await traAPI(ids, laMoi);
      if (!laMoi() || !r) return;
      const hn = ymd();
      r.phieu.forEach((p) => { p.dong = boDGNieu(p.dong); });
      const homNayDs = r.phieu.filter((p) => String(p.sap || '').startsWith(hn));
      kq.khac = r.phieu.length - homNayDs.length;
      kq.phieu = homNayDs.filter((p) => !(p.tenLoai === 'PTTT' && !p.dong.length && /DANG XU LY/.test(boDau(p.trangThai))));
      kq.phieu.sort((a, b) => a.sap.localeCompare(b.sap));
      kq.loi = r.loi || [];
    } catch (e) {
      if (!laMoi()) return;
      kq.loi = [String(e && e.message || e)];
    } finally {
      if (laMoi()) { dangTra = false; ve(); }
    }
  }
  function ve() {
    than.innerHTML = '';
    tieuDe.textContent = '🧪 CLS hôm nay' + (kq && kq.ten ? ' · ' + kq.ten : '') + (dangTra ? ' · ⏳' : '');
    if (!kq) { than.append(h('div', { style: 'color:#888' }, '🔎 Chọn bệnh nhân ở cột đỏ để xem CLS trong ngày.')); return; }
    if (kq.loiChon) { than.append(h('div', { style: 'color:#c62828' }, kq.loiChon)); return; }
    if (dangTra) { than.append(h('div', { style: 'color:#888' }, '⏳ đang tra…')); return; }
    if (kq.loi.length) than.append(h('div', { style: 'color:#c62828;font-size:11px' }, '⚠ ' + kq.loi.join(' · ')));
    const muc = [];
    kq.phieu.forEach((p) => {
      if (!p.dong.length) { muc.push({ ten: p.tenLoai + (p.soPhieu ? ' · phiếu ' + p.soPhieu : ''), kq: '', co: '', ttkq: p.trangThai, p }); return; }
      xepCha(p.dong).forEach((d) => { if (!(d.laCha && !d.kq)) muc.push(Object.assign({}, d, { p })); });
    });
    if (!muc.length) {
      than.append(h('div', { style: 'color:#888' }, 'Hôm nay chưa có phiếu CLS nào' + (kq.khac ? ' (có ' + kq.khac + ' phiếu ngày khác, không hiện)' : '') + '.'));
      return;
    }
    const ds = uuTienDs();
    muc.forEach((d, i) => { d.uu = viTriUuTien(d, ds); d.stt = i; });
    const dau = muc.filter((d) => d.uu >= 0).sort((a, b) => a.uu - b.uu || a.stt - b.stt);   // 0.1.1: Sinh hóa máu + FT3/FT4/TSH luôn trên đầu
    const khac = muc.filter((d) => d.uu < 0);
    const btt = khac.filter((d) => d.co), cho = khac.filter((d) => !d.co && !daTraKQ(d)), con = khac.filter((d) => !d.co && daTraKQ(d));
    const bttAll = muc.filter((d) => d.co), choAll = muc.filter((d) => !d.co && !daTraKQ(d));
    const tom = h('div', { style: 'color:#555;font-size:11px;margin-bottom:3px' },
      kq.phieu.length + ' phiếu hôm nay · ' + muc.length + ' dịch vụ' + (bttAll.length ? ' · ' : ''), bttAll.length ? h('b', { style: 'color:#c62828' }, '⚠ ' + bttAll.length + ' bất thường') : '',
      choAll.length ? h('span', { style: 'color:#e65100' }, ' · ⏳ ' + choAll.length + ' chưa có KQ') : '', kq.khac ? ' · ẩn ' + kq.khac + ' phiếu ngày khác' : '');
    than.append(tom);
    const tb = h('table', { style: 'border-collapse:collapse;width:100%;font-size:12px' });
    const tdS = 'border-bottom:1px solid #eee;padding:2px 4px;vertical-align:top';
    const tieuDeNhom = (txt) => tb.append(h('tr', {}, h('td', { colspan: '3', style: 'padding:3px 4px;font-weight:bold;color:#4e342e;background:#efebe9;border-bottom:1px solid #d7ccc8;font-size:11px' }, txt)));
    const veDong = (d) => {
      const ngan = String(d.kq || '');
      const oKQ = d.kq
        ? h('b', { style: d.co ? 'color:#c62828' : '', title: ngan }, (ngan.length > 90 ? ngan.slice(0, 88) + '…' : ngan) + (d.co ? ' ' + d.co : ''))
        : daTraKQ(d) ? h('span', { style: 'color:#888' }, '—') : h('span', { style: 'color:#e65100' }, '⏳');
      tb.append(h('tr', { style: d.co ? 'background:#ffebee' : '' },
        h('td', { style: tdS, title: (d.ten || '') + (d.csbt ? ' · CSBT ' + d.csbt : '') + (d.p && d.p.ngay ? ' · ' + d.p.ngay : '') }, rutTen(d.ten)),
        h('td', { style: tdS }, oKQ, d.kq && d.dv ? h('span', { style: 'color:#666' }, ' ' + d.dv) : ''),
        h('td', { style: tdS + ';color:#888;white-space:nowrap' }, d.csbt || '')));
    };
    if (dau.length) { tieuDeNhom('⭐ Sinh hóa máu · FT3 · FT4 · TSH'); dau.forEach(veDong); }
    const sau = btt.concat(cho, con);
    if (sau.length) { if (dau.length) tieuDeNhom('Các xét nghiệm khác'); sau.forEach(veDong); }
    than.append(tb);
  }
  // 0.1.9: tóm tắt CLS HÔM NAY của 1 BN cho cột đỏ (✅ / ⏳ x/y) – cùng cách đếm như khung nâu, chỉ đọc
  HAD.clsTomTat = async (ids) => {
    if (!ids || !ids.kb || !ids.bn) return null;
    const r = await traAPI(ids, () => true);
    if (!r) return null;
    const hn = ymd(), ds = [];
    r.phieu.filter((p) => String(p.sap || '').startsWith(hn)).forEach((p) => {
      p.dong = boDGNieu(p.dong);
      if (p.tenLoai === 'PTTT' && !p.dong.length && /DANG XU LY/.test(boDau(p.trangThai))) return;
      if (!p.dong.length) { ds.push({ ten: p.tenLoai + (p.soPhieu ? ' · phiếu ' + p.soPhieu : ''), co: ttXong(p.trangThai) }); return; }   // 0.1.19 (41)
      xepCha(p.dong).forEach((d) => { if (!(d.laCha && !d.kq)) ds.push({ ten: rutTen(d.ten), co: daTraKQ(d) }); });
    });
    return { tong: ds.length, co: ds.filter((d) => d.co).length, ds };
  };
  // 0.1.17: CLS lượt vào viện cho Báo Cáo Trực (chỉ đọc): XN bất thường ▲▼, công thức máu chỉ RBC / HGB / WBC khi bất thường,
  //   CĐHA lấy kết luận; dịch vụ chưa có kết quả thì bỏ. Mỗi mục có khoá k để bỏ / đưa lại vào PowerPoint.
  HAD.clsBaoCao = async (ids) => {
    if (!ids || !ids.kb || !ids.bn) throw new Error('thiếu mã lượt khám / mã bệnh nhân');
    const phieu = new Map(), loi = [];
    for (const l of ['1', '2']) {
      try {
        const rows = await goiDS('NT.024.DSPHIEUCLS', [ids.kb, ids.bn, l, -1], 'KHOADIEUTRI asc, ');
        rows.forEach((x) => { const id = oAPI(x, 'MAUBENHPHAMID'); if (id && !phieu.has(id)) phieu.set(id, { x, loai: l }); });
      } catch (e) { loi.push(LOAI_TEN[l] + ': ' + ((e && e.message) || e)); }
    }
    if (!phieu.size && loi.length === 2) throw new Error(loi.join(' · '));
    const CTM = /TONG PHAN TICH TE BAO MAU|CONG THUC MAU|HUYET DO|TE BAO MAU NGOAI VI/;
    const CTM3 = [['RBC', /(^|[^A-Z])RBC([^A-Z]|$)|SO LUONG HONG CAU/], ['HGB', /(^|[^A-Z])(HGB|HB)([^A-Z0-9]|$)|HUYET SAC TO|LUONG HEMOGLOBIN/], ['WBC', /(^|[^A-Z])WBC([^A-Z]|$)|SO LUONG BACH CAU/]];
    const ra = new Map();
    for (const [id, p] of phieu) {
      let ct;
      try { ct = await goiDS('NT.024.2', [id], 'TENCHIDINH asc, '); } catch (e) { loi.push('phiếu ' + id + ': ' + ((e && e.message) || e)); continue; }
      const dong = ct.map(dongCT).filter((d) => d.ten);
      if (p.loai === '1') {
        xepCha(boDGNieu(dong)).forEach((d) => {
          if (d.laCha || !coGiaTri(d.kq) || !d.co) return;
          const ten = boDau(d.ten);
          if (CTM.test(boDau(d.cd)) || CTM.test(ten)) {
            const c = CTM3.find(([, re]) => re.test(ten));
            if (c) ra.set('1|' + c[0], { k: '1|' + c[0], loai: 'XN', ten: c[0], kq: d.kq, dv: d.dv, co: d.co, csbt: d.csbt });
            return;
          }
          ra.set('1|' + ten, { k: '1|' + ten, loai: 'XN', ten: rutTen(d.ten), kq: d.kq, dv: d.dv, co: d.co, csbt: d.csbt });
        });
      } else {
        dong.forEach((d) => {
          let kl = String((coGiaTri(d.kl) && d.kl) || (coGiaTri(d.kq) && d.kq) || '').replace(/\s+/g, ' ').trim();
          if (!kl) return;
          if (kl.length > 220) kl = kl.slice(0, 218) + '…';
          ra.set('2|' + boDau(d.ten), { k: '2|' + boDau(d.ten), loai: 'CĐHA', ten: rutTen(d.ten), kq: kl });
        });
      }
    }
    return { ds: [...ra.values()], soPhieu: phieu.size, loi };
  };
  const idsDangChon = () => { const tr = dongDangChon(); return tr ? docDong(tr) : null; };
  nTra.addEventListener('click', () => tra(idsDangChon(), true));
  nCfg.addEventListener('click', () => {
    const c = docCfg();
    const v = prompt('Loại phiếu CLS cần tra, cách nhau dấu phẩy (1 = XN, 2 = CĐHA, 3 = PTTT):', c.loai);
    if (v == null) return;
    writeJSON(CFG_KEY, Object.assign(c, { loai: v.trim() || LOAI_MAC_DINH }));
    // 0.1.1: danh sách nhóm luôn hiện trên đầu (để trống = mặc định)
    const u = prompt('⭐ Nhóm luôn hiện trên đầu, theo thứ tự – mỗi mục "Tên = từ khoá / từ khoá", cách nhau dấu ;\n(để trống = về mặc định):', String(c.uuTien || UU_TIEN_MD));
    if (u != null) writeJSON(CFG_KEY, Object.assign(docCfg(), { uuTien: u.trim() }));
    tra(idsDangChon(), true);
  });
  const moBang = () => { try { return HAD.ui && HAD.ui.overlay.style.display === 'flex'; } catch (_) { return false; } };
  // Tự tra khi bảng đang mở và BN đang chọn trên lưới HIS đổi (chọn ở cột đỏ hoặc bấm thẳng trên lưới)
  setInterval(() => {
    if (dangTra || !moBang()) return;
    const ids = idsDangChon(); if (!ids || !ids.kb || ids.kb === daTra) return;
    const ten = txt(qs(HIS.tenBN));
    if (ten && ids.ten && boDau(ten) !== boDau(ids.ten)) return;   // HIS chưa hiện xong người mới
    if (ids.kb !== choKey) { choKey = ids.kb; return; }             // chờ 1 nhịp cho ổn định
    tra(ids, false);
  }, 700);
  ve();
})();

  } catch (e) { console.error('[KHOA KHÁM BỆNH LẠNG GIANG] MODULE E – CLS HÔM NAY lỗi:', e); }
})();
