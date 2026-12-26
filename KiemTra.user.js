// ==UserScript==
// @name         Kiểm Tra Lỗi
// @namespace    https://github.com/anhdungbvlg-dot/ANHDUNG
// @version      6.0.16
// @description  Bấm vào tên bệnh nhân trên danh sách (jqGrid, kể cả iframe) để kiểm tra lỗi: thứ tự các mốc (Tiếp nhận, Phiếu khám, CLS, Kê đơn, Duyệt VP, Ra viện), tên người thực hiện từng mốc, thiếu mốc bắt buộc, bộ cảnh báo khoảng cách thời gian (BN liền nhau, chồng ca, Khám→CLS, Khám→Thuốc, Giờ kết thúc), báo ngay khi lưu và kiểm tra hàng loạt cả danh sách. Chỉ đọc dữ liệu, không ghi hay đổi giờ nào trên HIS.
// @author       Anh Dũng
// @match        *://bvbacgiang.vncare.vn/vnpthis/*
// @grant        none
// @run-at       document-start
// @updateURL    https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/KiemTra.user.js
// @downloadURL  https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/KiemTra.user.js

// ==/UserScript==

/*
 * LỊCH SỬ THAY ĐỔI
 * 6.0.16 (2026-12-26)
 *  - A. 🔔 báo cả khi SỬA giờ phiếu cũ (CLS, đơn thuốc) thành sai; sửa lại đúng thì tự tắt thông báo. Lưu phiếu mà thiếu giờ bắt đầu
 *    khám hoặc phiếu không có giờ thì báo vàng "chưa đối chiếu được".
 *  - B. So giờ TRƯỚC KHI LƯU, ngay trong popup: ô #txtTGCHIDINH (CLS), #txtTHOI_GIAN (đơn thuốc), #txtTHOIGIANRAVIEN (kết thúc khám) – ID như kbblg.
 *    Sai thì viền đỏ + ghi "Hợp lệ từ …"; bấm Lưu khi còn sai thì hiện thông báo đỏ. Không chặn lưu, không sửa giờ.
 *  - C. Ngưỡng mặc định: CLS 1 phút 15 giây, kê đơn 3 phút, kết thúc 5 phút. Ngưỡng đã lưu trên máy được đổi theo 1 lần, sau đó vẫn chỉnh được trong ⚙️.
 *  - D. Nháy đúp BN ở Chờ khám → đọc lại giờ bắt đầu khám từ HIS (tối đa 15 giây), hiện giờ HIS và lúc nháy đúp, báo ngay khi quá sát BN trước
 *    hoặc BN trước chưa kết thúc khám. HIS chưa ghi giờ thì báo vàng.
 *  - B và D chỉ chạy ở trang ngoại trú. Bật / tắt từng phần trong ⚙️.
 * 6.0.15 (2026-12-22)
 *  - Sửa: bấm nhanh BN A rồi B, dữ liệu của A về sau không còn đè lên bảng của B (biến viewTn).
 *  - Sửa: ca đã đọc quá 2 phút thì hiện ngay rồi tự đọc lại; panel ghi "Đọc từ HIS lúc…". Hàng loạt chỉ dùng lại ca đọc trong 2 phút.
 *  - Sửa: lỗi mạng khi lấy người thực hiện không bị nhớ thành "Chưa rõ" – ghi "chưa tải được", lần sau tự đọc lại.
 *  - Bớt báo thừa: chỉ báo thiếu giờ kết thúc khi đã khám xong; giờ tròn phút (giây = 00) lệch dưới 1 phút → "Cần xem" (vàng).
 *  - Nhẹ hơn: gộp lệnh trùng khi chọn BN (khoảng 12 → 7 lệnh).
 *  - Hàng loạt dừng sau 3 lỗi liên tiếp, có nút chạy tiếp từ chỗ dừng.
 *  - Mới: 🔄 Tự quét định kỳ (mặc định 15 phút, chỉ BN mới / chưa kết thúc / có thay đổi trên lưới) và 📋 Tổng kết cuối buổi.
 * 6.0.14 (2026-12-21)
 *  - Sửa: số phiên bản hiển thị khớp @version; bỏ nhãn cũ "Script 6.0.8" trong 🧾 Dữ liệu thô.
 *  - Sửa: Hàng loạt lưu thêm PHONGID / PHONGKHAMDANGKYID từ lưới → gọi được EV002 (BS xử trí, giờ bắt đầu dự phòng).
 *  - Sửa: Hàng loạt tìm lưới trong popup lồng tới 6 tầng (như phần bắt click).
 *  - Sửa: 🔔 bỏ qua phiếu đã huỷ; thông báo "phiếu ≤10 phút" chỉ hiện đúng trường hợp áp dụng.
 *  - 🔔 Thêm báo ngay Giờ kết thúc (nút #btnKetthuc + popup đóng), BN liền nhau và chồng ca khi bắt đầu khám.
 *    Chỉ báo khi giờ bắt đầu / kết thúc mới xuất hiện hoặc thay đổi sau khi chọn BN. Bấm vào thông báo đỏ để mở ca.
 *  - Quy tắc mới "Chồng ca": bắt đầu BN sau khi BN trước cùng BS chưa kết thúc.
 *  - Hàng loạt: bảng 📊 thống kê theo BS (bấm dòng để lọc) và lọc theo loại cảnh báo.
 *  - Nút nổi và panel kéo thả được, nhớ vị trí (⚙️ có nút đưa về mặc định). Chân panel "Design by BS Dũng".
 *  - ⚙️ gọn hơn: tên lệnh, ID nút, ⏺ Ghi lệnh HIS và 🧾 Dữ liệu thô gom vào mục "🛠 Công cụ dò" đóng sẵn.
 *  - Sang ngày mới tự dọn bộ nhớ tạm (giữ ca đang xem). Chỉ quét khung khi có iframe thêm / bớt, quét định kỳ thưa hơn,
 *    tạm dừng khi tab HIS bị ẩn.
 * 6.0.13 (2026-12-19)
 *  - 🔔 Báo ngay sau khi lưu CLS / đơn thuốc, phát hiện bằng 3 cách (bật/tắt riêng trong ⚙️):
 *    1) lệnh: notify_vncare (đơn thuốc) + tên lệnh lưu CLS điền trong ⚙️;
 *    2) nút: #btnSaveCA (Lưu & Ký CA đơn thuốc), #btnKyCa (Ký CA chỉ định CLS – theo P104) – chờ popup đóng ≤10 giây;
 *    3) popup: mỗi khi 1 popup HIS đóng, popup mở lâu thì 30 giây kiểm tra 1 lần.
 *  - Ghi nhớ số phiếu đang có khi chọn BN, chỉ xét phiếu mới; so giờ phiếu với giờ bắt đầu khám (CLS < ngưỡng CLS,
 *    thuốc < ngưỡng kê đơn, hoặc sớm hơn giờ bắt đầu) → thông báo đỏ giữa trên màn hình đến khi bấm ✕, nút nổi chuyển đỏ.
 *  - Mỗi số phiếu chỉ báo 1 lần. Gắn vào mọi khung kể cả popup lồng nhiều tầng, ngay khi khung tải xong. Chỉ đọc.
 * 6.0.11 (2026-12-19)
 *  - ⚙️ → ⏺ Ghi lệnh HIS (60 giây): ghi giờ, khung, loại lệnh, tên lệnh và thành công / lỗi của mọi lệnh HIS gửi đi
 *    (trang chính + popup), KHÔNG ghi giá trị dữ liệu – để tìm tên lệnh Lưu chỉ định CLS / Lưu đơn thuốc.
 * 6.0.10 (2026-12-19)
 *  - Bảng mốc: mốc vi phạm ngưỡng khoảng cách (Kê đơn, CLS, Ra viện / Kết thúc) hiện "Quá sớm" (đỏ) thay vì "Đạt",
 *    kèm ghi chú "chỉ cách … sau bắt đầu khám (ngưỡng …)"; ô tóm tắt phía trên cũng tô đỏ.
 * 6.0.9 (2026-12-19)
 *  - Mốc 2 đổi thành "Bắt đầu khám": giờ = THOIGIANBD (lưới) / EV002 NGAY_BD, người = BS khám (BSXUTRI).
 *    Giờ phiếu khám trong VPI01T001.21 là giờ đăng ký dịch vụ khám lúc tiếp nhận (luôn trùng giờ tiếp nhận) → chỉ ghi chú.
 *    Không có giờ bắt đầu khám mới dùng giờ phiếu khám (có ghi chú).
 *  - Thứ tự Tiếp nhận → Bắt đầu khám → CLS / Kê đơn dùng giờ bắt đầu khám thật. Báo thiếu phiếu khám vẫn theo dòng "Khám…" của VPI01T001.21.
 * 6.0.8 (2026-12-19)
 *  - Sửa: NT.024.DSPHIEUCLS / NT.024.DSTHUOCVT gọi bằng GET (như QLBA), lỗi mới thử POST – trước đây POST trả rỗng nên người kê luôn "Chưa rõ".
 *  - BS khám và Người kết thúc = NGT02K001.EV002 BSXUTRI (dự phòng BSXUTRI2), ưu tiên cao nhất.
 *  - Giờ bắt đầu dự phòng EV002 NGAY_BD, giờ kết thúc dự phòng EV002 THOIGIANRAVIEN.
 *  - Người kê = NGUOITAO của DSTHUOCVT theo SOPHIEU; chưa có thì tên BS xử trí kèm "(BS xử trí)".
 *  - Người tiếp nhận + người làm phiếu khám = NGUOITAO phiếu DSPHIEUCLS loại 3 (PhieuDichVuKhamBenh) theo SOPHIEU phiếu khám.
 *  - Gọi thêm DSPHIEUCLS loại 2 (CĐHA). Quyết toán ưu tiên NGAY_QUYET_TOAN.
 *  - Khi HIS tự tải ca (chặn XHR) cũng tự lấy thêm người thực hiện rồi cập nhật panel.
 * 6.0.7 (2026-12-19)
 *  - ⚙️ → 🧾 Dữ liệu thô: dò tên trường người thực hiện (BS khám, người tiếp nhận, người làm phiếu khám, người kê, người kết thúc)
 *    của ca đang chọn từ: dòng lưới, VPI01T001.11, VPI01T001.21 (dòng KB / thuốc / CLS), NT.024.DSPHIEUCLS loại 1-2-3,
 *    NT.024.DSTHUOCVT, NGT02K001.EV002, NGT02K002.LAYDL1, NTU01H020.EV001. Chỉ đọc, bỏ trường thông tin cá nhân bệnh nhân.
 * 6.0.6 (2026-12-18)
 *  - Lấy trực tiếp KHAMBENHID, BENHNHANID, HOSOBENHANID, THOIGIANBD, NGAYTIEPNHAN từ dòng lưới jqGrid (grdDSBenhNhan)
 *    để không phụ thuộc vào VPI01T001.11 khi gọi NT.024.DSPHIEUCLS và NT.024.DSTHUOCVT.
 *  - Dùng THOIGIANBD từ lưới làm giờ bắt đầu khám nếu VPI01T001.11 không có trường này.
 * 6.0.5 (2026-12-18)
 *  - Cập nhật đúng payload thật (ajaxExecuteQueryPaging) cho NT.024.DSPHIEUCLS ([KHAMBENHID, BENHNHANID, 1, -1])
 *    và NT.024.DSTHUOCVT ([KHAMBENHID, BENHNHANID, "7;", HOSOBENHANID]).
 *  - Khớp chính xác theo SOPHIEU để lấy NGUOITAO_CLS / NGUOITAO cho mục Chỉ định CLS và Kê đơn thuốc.
 * 6.0.4 (2026-12-18)
 *  - Chặn bắt nhầm mã dạng TN00208747 / mã số / mã phiếu vào ô tên người thực hiện (đặc biệt mục 1. Tiếp nhận).
 * 6.0.3 (2026-12-18)
 *  - Mở rộng danh sách trường người thực hiện/chỉ định/bác sĩ và quét thông minh (bỏ qua ID số).
 *  - Hỗ trợ lấy chéo tên bác sĩ giữa thông tin chung và dòng Phiếu khám (KB) / CLS / Thuốc.
 * 6.0.2 (2026-12-18)
 *  - Đổi tên script và panel thành "Kiểm Tra Lỗi", hiển thị họ tên bệnh nhân thay vì mã số.
 * 6.0.1 (2026-12-18)
 *  - Bỏ CSV, JSON, Copy, Trường dữ liệu và ẩn các tên trường kỹ thuật khỏi giao diện.
 */

(function () {
    'use strict';
    if (window.top !== window.self) return;

    const SCRIPT_VERSION = (typeof GM_info !== 'undefined' && GM_info && GM_info.script && GM_info.script.version) || '6.0.16';
    const SETTINGS_KEY = 'soica.v6.settings';
    const HISTORY_KEY = 'soica.v6.history';

    const DEFAULT_SETTINGS = {
        ruleBnGap: true, thrBnGap: 90,       // giây: giữa giờ bắt đầu 2 BN liền nhau của cùng bác sĩ
        ruleCls: true, thrCls: 75,           // giây: giờ bắt đầu → chỉ định CLS sớm nhất
        ruleThuoc: true, thrThuoc: 180,      // giây: giờ bắt đầu → kê đơn sớm nhất
        ruleEnd: true, thrEnd: 300,          // giây: giờ bắt đầu → giờ kết thúc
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
        bnNutKetThuc: '#btnKetthuc',         // 6.0.14
        tuQuet: false, tuQuetPhut: 15,       // 6.0.15: tự quét định kỳ
        soTruoc: true, bdOn: true, ruleChuaKT: true,   // 6.0.16: so giờ trước khi lưu, bắt nháy đúp, BN trước chưa kết thúc
        nguongBan: 1                         // 6.0.16: ngưỡng trên máy đã đổi theo bộ 75 / 180 / 300 giây
    };

    let settings = loadSettings();

    let lastUuid = '';
    let lastTiepNhanId = '';
    let viewTn = '';             // 6.0.15: BN đang được xem – chỉ dữ liệu của BN này được đưa lên bảng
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
        current: '', reuse: false, filterPerson: '', filterType: '', onlyErr: false, finishedAt: '', dungLoi: false, tongKet: false
    };
    const quet = { hang: null, chay: false, lanToi: 0, lanCuoi: 0, msg: '', sig: new Map(), daBiet: new Set(), coMoi: 0 };
    let moCongCu = false;   // 6.0.14: trạng thái mục "🛠 Công cụ dò" trong ⚙️

    // ---------- Cài đặt & lịch sử ----------
    function loadSettings() {
        try {
            const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
            if (s && typeof s === 'object' && Object.keys(s).length && !s.nguongBan) {   // 6.0.16: đổi ngưỡng cũ đã lưu trên máy, chỉ 1 lần
                Object.assign(s, { thrCls: 75, thrThuoc: 180, thrEnd: 300, nguongBan: 1 });
                localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
            }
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
            cacheByTn.set(tnId, { tnId, info: null, items: null, itemsComplete: false, infoAt: 0, itemsAt: 0 });
        }
        return cacheByTn.get(tnId);
    }

    function isCacheReady(c) {
        return !!(c && c.info && c.itemsComplete && Array.isArray(c.items));
    }

    // ---------- 6.0.15: tuổi dữ liệu, đọc chung, trạng thái khám ----------
    const CU_MS = 2 * 60 * 1000;       // quá 2 phút thì đọc lại
    const CHUA_TAI = 'chưa tải được';
    const coTen = (a) => !!a && a !== 'Chưa rõ' && a !== CHUA_TAI;
    const docLuc = (c) => (c ? Math.min(c.infoAt || 0, c.itemsAt || 0) : 0);
    const extraOk = (tn) => { const e = extraActorsCache.get(String(tn)); return !!e && !e.loi; };
    const extraLoi = (tn) => { const e = extraActorsCache.get(String(tn)); return !!e && !!e.loi; };
    const conMoi = (tn) => { const c = cacheByTn.get(String(tn)); return isCacheReady(c) && Date.now() - docLuc(c) < CU_MS && !extraLoi(tn); };

    // Cùng 1 lệnh HIS gọi trùng trong 10 giây thì dùng chung kết quả; lỗi thì không nhớ
    const dungChung = new Map();
    function docChung(tn, name, thamSo, goi, moi) {
        const k = String(tn) + '|' + name + '|' + thamSo, cu = dungChung.get(k), now = Date.now();
        if (!moi && cu && now - cu.at < 10000) return cu.p;
        if (dungChung.size > 200) for (const [kk, v] of dungChung) if (now - v.at > 10000) dungChung.delete(kk);
        const o = { at: now, p: null };
        o.p = goi();
        o.p.catch(() => { if (dungChung.get(k) === o) dungChung.delete(k); });
        dungChung.set(k, o);
        return o.p;
    }

    function xoaChung(tn) { for (const k of [...dungChung.keys()]) if (k.startsWith(String(tn) + '|')) dungChung.delete(k); }

    // Trạng thái khám trên lưới: 'cho' (chưa vào khám), 'dang', 'xong', '' (không rõ)
    function trangThaiKham(tn) {
        const t = normText((gridMetaByTn.get(String(tn)) || {}).trangThai || '').trim();
        if (!t || /^\d+$/.test(t)) return '';
        if (/^cho( kham)?$|cho kham|chua kham/.test(t)) return 'cho';
        if (/\b(dang|cho)\b/.test(t)) return 'dang';
        if (/ket thuc|da kham|hoan thanh|hoan tat|kham xong|da xong|ra vien|nhap vien|chuyen vien|chuyen tuyen/.test(t)) return 'xong';
        return '';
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
            return isNaN(dt.getTime()) ? null : { ms: dt.getTime(), raw: s, hasTime: s.includes(':'), hasSec: +se !== 0 };
        }
        m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
        if (m) {
            const [, y, mo, d, h = '0', mi = '0', se = '0'] = m;
            const dt = new Date(+y, +mo - 1, +d, +h, +mi, +se);
            return isNaN(dt.getTime()) ? null : { ms: dt.getTime(), raw: s, hasTime: s.includes(':'), hasSec: +se !== 0 };
        }
        return null;
    }

    // Mốc sau ghi tròn phút (giây = 00): giờ thật có thể muộn hơn tới 59 giây → chưa chắc là lỗi
    const coTheDat = (sau, thieuMs) => !!sau && !sau.hasSec && thieuMs > 0 && thieuMs <= 59000;
    const laDo = (e) => e.muc !== 'xem';
    const loaiCua = (e) => (e.hang === 2 ? 'missing' : e.type);   // thiếu giờ kết thúc tính vào "Thiếu mốc"

    function fmtDelta(ms) {
        const sign = ms < 0 ? '-' : '+';
        const absSec = Math.round(Math.abs(ms) / 1000);
        if (absSec < 60) return `${sign}${absSec}s`;
        const min = Math.floor(absSec / 60);
        const sec = absSec % 60;
        if (min < 60) return sec ? `${sign}${min}p ${sec}s` : `${sign}${min}p`;
        const h = Math.floor(min / 60);
        const m = min % 60;
        if (h < 24) return `${sign}${h}g ${m}p`;
        return `${sign}${Math.floor(h / 24)}ng ${h % 24}g`;
    }

    function fmtSec(sec) {
        sec = Math.round(+sec || 0);
        if (sec < 60) return `${sec}s`;
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return s ? `${m}p ${s}s` : `${m}p`;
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
            errCount: result.issues.filter(laDo).length,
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
        let trangThai = '';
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
            if (!trangThai && desc.endsWith('_TENTRANGTHAIKB')) trangThai = txt;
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
                        if (!trangThai) trangThai = getCI(obj, ['TENTRANGTHAIKB']);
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
            saveGridMeta(tnId, { name, khamBenhId, benhNhanId, hoSoBenhAnId, thoiGianBd, ngayTiepNhan, phongId, pkId, trangThai });
            if (Object.keys(rowRaw).length) rowRawByTn.set(String(tnId), rowRaw);
        }

        return { tnId, name, khamBenhId, benhNhanId, hoSoBenhAnId, thoiGianBd, ngayTiepNhan };
    }

    function hienTuCache(tnId) {
        const c = cacheByTn.get(tnId);
        isLoading = false;
        lastResult = analyzeCase(tnId, c.info, c.items, '', false);
        activeWinName = c.info?.TENBENHNHAN || activeWinName;
        pushHistory(lastResult);
        capNhatDong(tnId, lastResult);
        view = 'case';
        renderPanel();
    }
    // 6.0.15: hiện ngay dữ liệu đã đọc; cũ quá 2 phút (hoặc lần trước tải thiếu) thì đọc lại ngầm
    function showCached(tnId) {
        if (!isCacheReady(cacheByTn.get(tnId))) return false;
        hienTuCache(tnId);
        if (!conMoi(tnId)) inspectCase(tnId, true, true, { ngam: true });
        return true;
    }

    function onDocClick(e, doc, win) {
        if (e.target && e.target.closest && e.target.closest('#v5-root')) return;
        const tr = e.target && e.target.closest ? e.target.closest('tr.jqgrow, tr[role="row"]') : null;
        if (!tr) return;

        const { tnId, name } = extractRowInfo(tr, win);
        if (!tnId) return;

        lastTiepNhanId = tnId;
        viewTn = tnId;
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
            if (viewTn !== tnId) return;
            if (!showCached(tnId)) inspectCase(tnId, true, true);
        }, 450);
    }

    function attachListenersToDoc(doc, win) {
        if (!doc || attachedDocs.has(doc)) return;
        attachedDocs.add(doc);
        try {
            doc.addEventListener('click', (e) => onDocClick(e, doc, win), true);
            doc.addEventListener('click', (e) => { try { bnClickNut(e, win); } catch (er) {} }, true);
            doc.addEventListener('click', (e) => { try { soGioKhiLuu(e, doc); } catch (er) {} }, true);
            doc.addEventListener('dblclick', (e) => { try { onDocDbl(e, doc, win); } catch (er) {} }, true);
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
                if (!fr.__ktlLoad) {
                    fr.__ktlLoad = true;
                    fr.addEventListener('load', () => { try { hookAllWindows(); } catch (e) {} });
                }
                const win = fr.contentWindow;
                const d = fr.contentDocument || (win && win.document);
                if (win && !win.__hisXhrHooked && win.XMLHttpRequest) hookXhr(win);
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
                        viewTn = tn;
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
                            viewTn = xhr.__hisTn;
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
        const st = document.getElementById('v5-recst');
        if (st) st.textContent = rec.on ? `⏺ Đang ghi… còn ${Math.max(0, Math.ceil((rec.until - Date.now()) / 1000))}s · ${rec.list.length} lệnh` : (rec.list.length ? `Đã ghi ${rec.list.length} lệnh` : '');
        const ta = document.getElementById('v5-rectxt');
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
        if (!targetWin || targetWin.__hisXhrHooked || !targetWin.XMLHttpRequest) return;
        targetWin.__hisXhrHooked = true;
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
                                const c = getCache(this.__hisTn);
                                c.info = arr[0];
                                c.infoAt = Date.now();
                                if (viewTn !== this.__hisTn) return;   // 6.0.15: BN khác đang được xem → chỉ lưu
                                if (autoInspectTimer) clearTimeout(autoInspectTimer);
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
                            if (!partial) {
                                c.items = rows;
                                c.itemsComplete = true;
                                c.itemsAt = Date.now();
                                if (c.info && viewTn === tn) {
                                    isLoading = false;
                                    statusMsg = '';
                                    activeWinName = c.info.TENBENHNHAN || activeWinName;
                                    lastResult = analyzeCase(c.tnId, c.info, c.items, '', false);
                                    pushHistory(lastResult);
                                    updateIdInput(true);
                                    renderPanel();
                                    ensureExtra(c.tnId);
                                }
                            } else if (viewTn === tn && !isCacheReady(c) && !inflight.has(tn)) {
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

    // Gọi bổ sung người thực hiện từ NT.024.DSPHIEUCLS & NT.024.DSTHUOCVT (ưu tiên lấy ID từ lưới jqGrid)
    async function fetchExtraActors(tnId, info, uuid, moi = false) {
        const key = String(tnId);
        if (!moi && extraOk(key)) return extraActorsCache.get(key);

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
            // 6.0.15: lệnh nào lỗi thì ghi nhận, không coi là "không có dữ liệu"
            const an = (p) => p.catch(() => { extra.loi = true; return []; });
            const [cls1 = [], cls2 = [], cls3 = [], thuocRows = [], ev2 = []] = await Promise.all([
                an(docChung(key, 'CLS1', khamBenhId, () => callPagingQueryRaw('NT.024.DSPHIEUCLS', optCls(1), uuid, 'KHOADIEUTRI asc, ', 500))),
                an(docChung(key, 'CLS2', khamBenhId, () => callPagingQueryRaw('NT.024.DSPHIEUCLS', optCls(2), uuid, 'KHOADIEUTRI asc, ', 500))),
                an(docChung(key, 'CLS3', khamBenhId, () => callPagingQueryRaw('NT.024.DSPHIEUCLS', optCls(3), uuid, 'KHOADIEUTRI asc, ', 500))),
                hoSoBenhAnId ? an(docChung(key, 'THUOC', khamBenhId, () => callPagingQueryRaw('NT.024.DSTHUOCVT', [
                    { name: '[0]', value: String(khamBenhId) },
                    { name: '[1]', value: String(benhNhanId) },
                    { name: '[2]', value: '7;' },
                    { name: '[3]', value: String(hoSoBenhAnId) }
                ], uuid, '', 200))) : Promise.resolve([]),
                phongId ? an(docChung(key, 'EV002', khamBenhId, () => callSpO('NGT02K001.EV002', khamBenhId + '$' + phongId, uuid))) : Promise.resolve([])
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
        } catch (e) { extra.loi = true; }

        if (extra.loi && extraOk(key)) return extraActorsCache.get(key);   // giữ bản tốt đã có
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
        const infoList = await docChung(tnId, 'TT11', '', () => callSpO('VPI01T001.11', String(tnId), uuid));
        const info = infoList[0] || null;
        if (!info) throw new Error('Không tìm thấy dữ liệu bệnh nhân.');

        const c = getCache(tnId);
        c.info = info;
        c.infoAt = Date.now();

        let items = [];
        let warning21 = '';
        let incomplete = false;
        try {
            const [r21] = await Promise.all([
                fetch21All(tnId, uuid),
                fetchExtraActors(tnId, info, uuid, true)
            ]);
            items = r21.rows;
            if (r21.complete) {
                c.items = items;
                c.itemsComplete = true;
                c.itemsAt = Date.now();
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

    // 6.0.15: opt.ngam = đọc lại ngầm (không hiện "Đang tải", không giành bảng của BN khác)
    async function inspectCase(tiepNhanId, forceFresh = false, silent = false, opt = {}) {
        const tnId = String(tiepNhanId || '').trim();
        const ngam = !!opt.ngam;
        if (!ngam && tnId) viewTn = tnId;
        const dangXem = () => viewTn === tnId;
        const report = (msg) => {
            if (!dangXem() && tnId) return;
            if (silent) quietMsg = msg;
            else statusMsg = msg;
        };
        if (!tnId || !/^\d+$/.test(tnId)) {
            report(tnId ? 'Chưa xác định được bệnh nhân cần kiểm tra. Hãy bấm vào tên bệnh nhân trên danh sách HIS.'
                : 'Hãy bấm vào tên bệnh nhân trên danh sách HIS để kiểm tra.');
            isLoading = false;
            renderPanel();
            return;
        }

        const cached = cacheByTn.get(tnId);
        if (!forceFresh && isCacheReady(cached)) {
            lastTiepNhanId = tnId;
            statusMsg = '';
            quietMsg = '';
            showCached(tnId);
            updateIdInput(true);
            return;
        }

        const uuid = findUuid();
        if (!uuid) {
            if (dangXem()) isLoading = false;
            report(`Đã chọn bệnh nhân${activeWinName ? ' ' + activeWinName : ''} nhưng chưa có phiên làm việc. Hãy bấm tải lại 1 thao tác trên HIS rồi nhấn 🔍 Kiểm tra.`);
            renderPanel();
            return;
        }
        if (inflight.has(tnId)) return;   // đang đọc rồi, xong sẽ tự hiện nếu vẫn đang xem BN này
        inflight.add(tnId);

        if (!ngam) {
            isLoading = true;
            statusMsg = '';
            if (!silent) view = 'case';
        }
        if (dangXem()) quietMsg = '';
        renderPanel();

        try {
            const d = await fetchCaseData(tnId, uuid);
            const r = analyzeCase(tnId, d.info, d.items, d.warning21, d.incomplete);
            capNhatDong(tnId, r);
            if (dangXem()) {
                lastTiepNhanId = tnId;
                activeWinName = d.info?.TENBENHNHAN || activeWinName;
                lastResult = r;
                pushHistory(r);
                updateIdInput(true);
            }
        } catch (err) {
            report((ngam ? 'Chưa đọc lại được, đang hiện dữ liệu cũ: ' : 'Lỗi kiểm tra: ') + (err?.message || err));
        } finally {
            inflight.delete(tnId);
            if (dangXem()) isLoading = false;
            renderPanel();
        }
    }

    // Kết quả mới của 1 BN → cập nhật luôn dòng tương ứng ở tab Hàng loạt
    function capNhatDong(tnId, r) {
        const row = batch.results.find(x => x.tnId === String(tnId));
        if (row) { row.r = r; row.err = ''; row.cho = false; }
    }

    function clearCurrent() {
        lastResult = null;
        viewTn = '';
        isLoading = false;
        lastTiepNhanId = '';
        activeWinName = '';
        statusMsg = '';
        quietMsg = '';
        const inp = document.getElementById('v5-tnid');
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
            const cc = cacheByTn.get(tnId);
            if (cc && cc.info) {
                await fetchExtraActors(tnId, cc.info, uuid, true);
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
        const khongRo = extra.loi ? CHUA_TAI : 'Chưa rõ';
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
            return fallback || khongRo;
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
            ? { raw: startReal.raw, t: startReal.t, source: '', note: kbDangKy, actor: doctor || khongRo }
            : (kbP.first
                ? { raw: kbRow.raw, t: kbRow.t, source: kbRow.source, note: 'chưa có giờ bắt đầu khám – tạm dùng giờ đăng ký phiếu khám' + (kbRow.note ? ', ' + kbRow.note : ''), actor: doctor || khongRo }
                : { raw: '', t: null, source: '', note: '', actor: '' });
        const clsM = fromRow(clsP, doctor);
        const thuocM = fromRow(thuocP, extra.bsXuTri ? extra.bsXuTri + ' (BS xử trí)' : doctor);

        const milestones = [
            { key: 'tiepnhan', label: '1. Tiếp nhận', raw: rawTiepNhan, t: parseHisTime(rawTiepNhan), important: false, isRef: false, actor: rawTiepNhan ? (nguoiTiepNhan || khongRo) : '', actorLabel: 'Người tiếp nhận' },
            { key: 'kb', label: '2. Bắt đầu khám', ...kbM, important: false, isRef: false, actorLabel: 'BS khám' },
            { key: 'cls', label: '3. Chỉ định CLS / DV', ...clsM, important: false, isRef: false, actorLabel: 'Người chỉ định' },
            { key: 'thuoc', label: '4. Kê đơn thuốc', ...thuocM, important: true, isRef: false, actorLabel: 'Người kê' },
            { key: 'duyet_vp', label: '5. Duyệt viện phí / KT', raw: rawDuyetVP, t: parseHisTime(rawDuyetVP), important: true, isRef: false, actor: rawDuyetVP ? (nguoiDuyet || 'Chưa rõ') : '', actorLabel: 'Người duyệt' },
            { key: 'ravien', label: '6. Ra viện / Kết thúc', raw: rawRaVien, t: parseHisTime(rawRaVien), important: true, isRef: false, actor: rawRaVien ? (nguoiRaVien || khongRo) : '', actorLabel: 'Người kết thúc' },
            { key: 'quyettoan', label: 'Quyết toán (tham khảo)', raw: rawQuyetToan, t: parseHisTime(rawQuyetToan), important: false, isRef: true }
        ];

        let prev = null;
        milestones.forEach(m => {
            m.delta = '—';
            m.isErr = false;
            m.isMissingReq = false;
            m.isGapErr = false;
            m.isXem = false;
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
        const actorsOf = (...ms) => ms.map(m => m && m.actor).filter(coTen);

        for (const [kA, kB, msg] of ORDER_PAIRS) {
            const a = byKey[kA], b = byKey[kB];
            if (a?.t && b?.t && a.t.ms > b.t.ms) {
                const xem = coTheDat(b.t, a.t.ms - b.t.ms);
                if (xem) { a.isXem = true; b.isXem = true; } else { a.isErr = true; b.isErr = true; }
                const text = `${msg}: ${a.raw} > ${b.raw}` + (xem ? ' (giờ sau ghi tròn phút, có thể không sai)' : '');
                if (!xem) errors.push(text);
                const hints = [validWindow(kB, byKey, start), validWindow(kA, byKey, start)].filter(Boolean);
                issues.push({ type: 'order', typeLabel: xem ? 'Cần xem' : 'Ngược thứ tự', muc: xem ? 'xem' : 'do', text, hints, actors: actorsOf(a, b) });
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
        missing.forEach(t => issues.push({ type: 'missing', typeLabel: 'Thiếu mốc', text: t, hints: [], actors: [doctor, byKey.ravien.actor].filter(coTen) }));

        const gaps = [];
        const gapRule = (on, label, target, thrSec, missingText, actorMs, hintKey) => {
            if (!on) return;
            const danhDau = (txt, xem) => { const m = actorMs && actorMs[0]; if (m) { if (xem) m.isXem = true; else m.isGapErr = true; m.gapNote = txt; } };   // 6.0.10
            const row = { label, thr: `≥ ${fmtSec(thrSec)}`, actual: '—', ok: null, note: '' };
            if (!start) {
                row.note = 'Chưa xác định giờ bắt đầu';
            } else if (!target) {
                // 6.0.15: chỉ báo thiếu giờ kết thúc khi đã khám xong; không rõ trạng thái mà ca từ hôm trước → cần xem
                const tt = trangThaiKham(tnId);
                const caCu = dayKeyOf(start.t.ms) < dayKeyOf(Date.now());
                const muc = !missingText ? '' : tt === 'xong' ? 'do' : (tt === '' && caCu ? 'xem' : '');
                if (missingText && !muc) {
                    row.note = tt ? 'Chưa kết thúc khám' : 'Chưa có giờ kết thúc (chưa rõ đã khám xong chưa)';
                } else if (missingText) {
                    row.ok = muc === 'xem' ? 'xem' : false;
                    row.note = missingText;
                    danhDau(missingText, muc === 'xem');
                    issues.push({ type: 'gap', hang: 2, muc, typeLabel: muc === 'xem' ? 'Cần xem' : 'Thiếu mốc', text: `${label}: ${missingText}`, hints: [], actors: [doctor, ...actorsOf(...actorMs)].filter(Boolean) });
                } else {
                    row.note = 'Không có mốc này';
                }
            } else {
                const diff = target.t.ms - start.t.ms;
                row.actual = fmtDelta(diff);
                const xem = coTheDat(target.t, thrSec * 1000 - diff);   // 6.0.15
                if (xem) {
                    row.ok = 'xem';
                    row.note = `Cách ${fmtDelta(diff)} (ngưỡng ${fmtSec(thrSec)}), giờ ghi tròn phút nên chưa chắc sai`;
                    danhDau(`cách ${fmtDelta(diff)}, giờ ghi tròn phút – cần xem (ngưỡng ${fmtSec(thrSec)})`, true);
                } else if (diff < 0) {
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
                if (row.ok === false || xem) {
                    const hint = hintKey
                        ? validWindow(hintKey, byKey, start)
                        : `Giờ kết thúc hợp lệ: từ ${fmtTime(start.t.ms + thrSec * 1000)} trở đi`;
                    issues.push({
                        type: 'gap', muc: xem ? 'xem' : 'do', typeLabel: xem ? 'Cần xem' : 'Khoảng cách',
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
            loiNguoi: !!extra.loi, docLuc: docLuc(cacheByTn.get(String(tnId))),
            checkedAt: new Date().toLocaleTimeString('vi-VN')
        };

        if (start) {
            caseSummaries.set(String(tnId), {
                tnId: String(tnId),
                name: info?.TENBENHNHAN || '',
                startMs: start.t.ms,
                startRaw: start.raw,
                startHasSec: start.t.hasSec,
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
        const thieu = settings.thrBnGap * 1000 - gapMs;
        return { status: thieu > 0 ? (coTheDat({ hasSec: me.startHasSec !== false }, thieu) ? 'xem' : 'viol') : 'ok', prev, gapMs, key: g.key, groupBy: g.groupBy };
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
        if (!hit) return { status: 'ok', me };
        return { status: coTheDat({ hasSec: me.startHasSec !== false }, hit.endMs - me.startMs) ? 'xem' : 'viol', prev: hit, me };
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
        if (nb.status === 'viol' || nb.status === 'xem') {
            out.push({
                type: 'neighbor', muc: nb.status === 'xem' ? 'xem' : 'do', typeLabel: nb.status === 'xem' ? 'Cần xem' : 'BN liền nhau',
                text: `Giờ bắt đầu chỉ cách BN liền trước ${fmtSec(nb.gapMs / 1000)} (ngưỡng ${fmtSec(settings.thrBnGap)}) — BN trước: ${nb.prev.name || 'Chưa rõ tên'} bắt đầu ${nb.prev.startRaw}`,
                hints: [`Giờ bắt đầu hợp lệ: từ ${fmtTime(nb.prev.startMs + settings.thrBnGap * 1000)} trở đi`],
                actors: [r.doctor].filter(Boolean)
            });
        }
        const ov = overlapCheck(r);
        if (ov.status === 'viol' || ov.status === 'xem') {
            out.push({
                type: 'overlap', muc: ov.status === 'xem' ? 'xem' : 'do', typeLabel: ov.status === 'xem' ? 'Cần xem' : 'Chồng ca',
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
            case 'xem':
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
            case 'xem':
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
                                        trangThai: getCI(d, ['TENTRANGTHAIKB']),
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

    // 6.0.15: đọc 1 BN; loi = chuỗi lỗi nếu không đọc được trọn vẹn
    async function docMotBN(p, choDungLai) {
        try {
            if (choDungLai && conMoi(p.tnId)) {
                const c = cacheByTn.get(p.tnId);
                return { tnId: p.tnId, name: c.info?.TENBENHNHAN || p.name, r: analyzeCase(p.tnId, c.info, c.items, '', false), err: '', loi: '' };
            }
            const uuid = findUuid();
            if (!uuid) throw new Error('chưa có phiên làm việc');
            inflight.add(p.tnId);
            let d;
            try { d = await fetchCaseData(p.tnId, uuid); } finally { inflight.delete(p.tnId); }
            const r = analyzeCase(p.tnId, d.info, d.items, d.warning21, d.incomplete);
            const delay = Math.max(0, Math.round(+settings.batchDelayMs || 0));
            if (delay) await sleep(delay);
            if (viewTn === p.tnId && lastResult && String(lastResult.tnId) === p.tnId && !isLoading) lastResult = r;
            return { tnId: p.tnId, name: r.info?.TENBENHNHAN || p.name, r, err: '', loi: d.incomplete ? (d.warning21 || 'dữ liệu chưa đủ') : '' };
        } catch (e) {
            const m = e?.message || String(e);
            return { tnId: p.tnId, name: p.name, r: null, err: m, loi: m };
        }
    }
    const LOI_LIEN_TIEP = 3;
    const loiPhien = (m) => (/HTML thay vì JSON|HTTP 40[13]|phiên|session|uuid/i.test(m || '') ? ' Có thể đã hết phiên: hãy đăng nhập lại HIS.' : '');

    // che: '' = chạy mới, 'tiep' = chạy tiếp từ chỗ dừng, 'tongket' = 📋 đọc lại toàn bộ
    async function runBatch(che) {
        if (batch.running || quet.chay) return;
        batch.msg = '';
        if (che === 'tiep') {
            const lui = Math.min(LOI_LIEN_TIEP, batch.done);
            batch.done -= lui;   // làm lại các BN vừa lỗi
            const lam = new Set(batch.list.slice(batch.done).map(p => p.tnId));
            batch.results = batch.results.filter(x => !lam.has(x.tnId));
        } else {
            const g = collectGridPatients();
            if (!g || !g.list.length) {
                batch.msg = 'Không tìm thấy danh sách bệnh nhân trên màn hình. Hãy mở danh sách bệnh nhân trên HIS rồi bấm lại.';
                renderPanel();
                return;
            }
            batch.gridWarn = (g.records && g.records > g.list.length)
                ? `Lưới có ${g.records} BN nhưng chỉ đọc được ${g.list.length} BN (đang phân trang). Hãy cho HIS hiển thị nhiều dòng hơn rồi kiểm tra lại để đủ.`
                : '';
            batch.list = g.list;
            batch.done = 0;
            batch.results = [];
            batch.tongKet = che === 'tongket';
        }
        if (!findUuid()) {
            batch.msg = 'Chưa có phiên làm việc. Hãy bấm tải lại 1 thao tác trên HIS rồi kiểm tra lại.';
            renderPanel();
            return;
        }
        batch.running = true;
        batch.stop = false;
        batch.dungLoi = false;
        batch.finishedAt = '';
        renderPanel();

        let lien = 0;
        while (batch.done < batch.list.length && !batch.stop) {
            const p = batch.list[batch.done];
            batch.current = p.name || 'bệnh nhân';
            renderPanel();
            let row;
            if (batch.tongKet && trangThaiKham(p.tnId) === 'cho') row = { tnId: p.tnId, name: p.name, r: null, err: '', loi: '', cho: true };   // chờ khám: chưa có gì để kiểm tra
            else row = await docMotBN(p, batch.reuse && !batch.tongKet);
            batch.results.push(row);
            batch.done++;
            quet.sig.set(p.tnId, chuKy(p.tnId));
            lien = row.loi ? lien + 1 : 0;
            if (lien >= LOI_LIEN_TIEP) {
                batch.dungLoi = true;
                batch.msg = `Đã dừng vì ${LOI_LIEN_TIEP} BN liên tiếp không đọc được: ${row.loi.replace(/\.$/, '')}.${loiPhien(row.loi)} Xử lý xong bấm ▶ Chạy tiếp.`;
                break;
            }
        }
        batch.running = false;
        batch.current = '';
        batch.finishedAt = new Date().toLocaleTimeString('vi-VN');
        ghiNhanLoi(false);
        renderPanel();
    }

    // ---------- 6.0.15: 🔄 Tự quét định kỳ ----------
    // "Chữ ký" dòng lưới: đổi trạng thái / giờ / biểu tượng CLS… thì đọc lại BN đó
    function chuKy(tn) {
        const g = gridMetaByTn.get(String(tn)) || {}, raw = rowRawByTn.get(String(tn)) || {};
        const o = {};
        Object.keys(raw).sort().forEach(k => { if (!/^(RN|CB)$/.test(k)) o[k] = raw[k]; });
        return JSON.stringify([g.trangThai || '', g.thoiGianBd || '', o]);
    }
    function canQuet(tn) {
        if (trangThaiKham(tn) === 'cho') return false;
        const row = batch.results.find(x => x.tnId === tn);
        if (!row || !row.r || row.loi || row.r.incomplete || row.r.loiNguoi) return true;
        if (!row.r.end) return true;
        return quet.sig.get(tn) !== chuKy(tn);
    }
    function coPopup() {
        const o = new Set();
        try { bnTimPopup(document, 0, o); } catch (e) {}
        return o.size > 0;
    }
    // Đếm lỗi đỏ chưa từng thấy (dem = false: chỉ ghi nhớ, vì bạn đang xem trực tiếp)
    function ghiNhanLoi(dem) {
        batch.results.forEach(row => {
            if (!row.r) return;
            getIssues(row.r).filter(laDo).forEach(e => {
                const k = row.tnId + '|' + e.type + '|' + e.text;
                if (quet.daBiet.has(k)) return;
                quet.daBiet.add(k);
                if (dem) quet.coMoi++;
            });
        });
    }
    function batTatQuet(on) {
        settings.tuQuet = !!on;
        saveSettings();
        quet.hang = null;
        quet.lanToi = on ? Date.now() : 0;
        quet.msg = on ? 'Đã bật, chuẩn bị quét lượt đầu…' : '';
        renderPanel();
    }
    async function nhipQuet() {
        if (!settings.tuQuet || quet.chay || batch.running || document.hidden) return;
        if (!quet.lanToi) quet.lanToi = Date.now() + 20000;   // vừa mở trang: chờ lưới tải
        if (Date.now() < quet.lanToi || isLoading || bn.chay) return;
        if (coPopup()) { datMsgQuet('Tạm hoãn vì đang mở popup HIS'); return; }
        if (!findUuid()) { datMsgQuet('Chờ phiên làm việc HIS'); return; }
        const chuKyMs = Math.max(5, Number(settings.tuQuetPhut) || 15) * 60000;
        if (!quet.hang) {
            const g = collectGridPatients();
            if (!g || !g.list.length) { quet.lanToi = Date.now() + 60000; datMsgQuet('Không thấy danh sách BN trên màn hình, thử lại sau 1 phút'); return; }
            batch.gridWarn = (g.records && g.records > g.list.length) ? `Lưới có ${g.records} BN nhưng chỉ đọc được ${g.list.length} BN (đang phân trang).` : '';
            const co = new Set(batch.list.map(p => p.tnId));
            g.list.forEach(p => { if (!co.has(p.tnId)) batch.list.push(p); });
            quet.hang = g.list.filter(p => canQuet(p.tnId));
            quet.tong = quet.hang.length;
        }
        quet.chay = true;
        let lien = 0, loi = '';
        try {
            while (quet.hang && quet.hang.length && settings.tuQuet) {
                if (coPopup() || document.hidden || batch.running) return;   // làm tiếp phần còn lại ở nhịp sau
                const p = quet.hang[0];
                datMsgQuet(`Đang quét ${quet.tong - quet.hang.length + 1}/${quet.tong}: ${p.name || 'bệnh nhân'}`);
                const row = await docMotBN(p, true);
                if (!quet.hang) return;
                quet.hang.shift();
                quet.sig.set(p.tnId, chuKy(p.tnId));
                const i = batch.results.findIndex(x => x.tnId === p.tnId);
                if (i < 0) batch.results.push(row);
                else if (row.r || !batch.results[i].r) batch.results[i] = row;
                else batch.results[i].loi = row.loi;   // đọc lỗi: giữ kết quả cũ, lần sau đọc lại
                lien = row.loi ? lien + 1 : 0;
                if (lien >= LOI_LIEN_TIEP) { loi = row.loi; break; }
            }
            if (!settings.tuQuet) return;
            quet.hang = null;
            quet.lanCuoi = Date.now();
            quet.lanToi = Date.now() + chuKyMs;
            ghiNhanLoi(true);
            quet.msg = loi ? `Dừng lượt này vì ${LOI_LIEN_TIEP} BN liên tiếp không đọc được: ${loi.replace(/\.$/, '')}.${loiPhien(loi)}` : `Quét ${quet.tong} BN`;
            renderPanel();
        } finally { quet.chay = false; }
    }
    function datMsgQuet(t) {
        if (quet.msg === t) return;
        quet.msg = t;
        const el = document.getElementById('v5-quetst');
        if (el) el.textContent = quetTxt();
    }
    function quetTxt() {
        if (!settings.tuQuet) return 'Đang tắt';
        const con = quet.lanToi - Date.now();
        return (quet.lanCuoi ? `Lần cuối ${bnGio(quet.lanCuoi)} · ` : '') + quet.msg + (!quet.chay && !quet.hang && con > 60000 ? ` · lần tới sau ${Math.ceil(con / 60000)} phút` : '');
    }

    function personsOfResult(r) {
        const set = new Set();
        if (!r) return set;
        if (r.doctor) set.add(r.doctor);
        r.milestones.forEach(m => { if (coTen(m.actor)) set.add(m.actor); });
        return set;
    }

    function filteredBatchRows() {
        return batch.results.filter(row => {
            const issues = row.r ? getIssues(row.r) : [];
            const hasErr = !!row.err || issues.length > 0 || !!row.r?.incomplete;
            if (row.cho) return !batch.onlyErr && !batch.filterType && !batch.filterPerson;
            if (batch.onlyErr && !hasErr) return false;
            if (batch.filterType) {   // 6.0.14
                if (batch.filterType === 'data') { if (!(row.err || row.r?.incomplete)) return false; }
                else if (batch.filterType === 'xem') { if (!issues.some(e => !laDo(e))) return false; }
                else if (!issues.some(e => laDo(e) && loaiCua(e) === batch.filterType)) return false;
            }
            if (!batch.filterPerson) return true;
            const p = batch.filterPerson;
            if (issues.some(e => e.actors.includes(p))) return true;
            if (batch.onlyErr) return false;
            return personsOfResult(row.r).has(p);
        });
    }

    function updateIdInput(force = false) {
        const inp = document.getElementById('v5-tnid');
        if (!inp) return;
        const displayName = lastResult?.info?.TENBENHNHAN || activeWinName || '';
        if (force || (!inp.matches(':focus') && displayName)) {
            inp.value = displayName;
        }
    }

    // ---------- 6.0.14: kéo thả nút nổi & panel, nhớ vị trí ----------
    const POS_KEY = 'soica.v6.pos';
    let viTri = (() => {
        try { const p = JSON.parse(localStorage.getItem(POS_KEY) || '{}'); return p && typeof p === 'object' ? p : {}; }
        catch (e) { return {}; }
    })();
    function luuViTri() {
        try { localStorage.setItem(POS_KEY, JSON.stringify(viTri)); } catch (e) {}
    }
    function datViTri(el, p) {
        if (!el || !p || !isFinite(p.x) || !isFinite(p.y)) return;
        const w = el.offsetWidth, h = el.offsetHeight;
        if (!w || !h) return;
        const x = Math.min(Math.max(0, p.x), Math.max(0, window.innerWidth - w));
        const y = Math.min(Math.max(0, p.y), Math.max(0, window.innerHeight - h));
        el.style.left = x + 'px';
        el.style.top = y + 'px';
        el.style.right = 'auto';
        el.style.bottom = 'auto';
    }
    function apDungViTri() {
        const fab = document.getElementById('v5-fab');
        const panel = document.getElementById('v5-panel');
        if (viTri.fab) datViTri(fab, viTri.fab);
        if (viTri.panel && panel && panel.classList.contains('open')) datViTri(panel, viTri.panel);
    }
    function viTriMacDinh() {
        viTri = {};
        luuViTri();
        ['v5-fab', 'v5-panel'].forEach(id => {
            const el = document.getElementById(id);
            if (el) { el.style.left = ''; el.style.top = ''; el.style.right = ''; el.style.bottom = ''; }
        });
    }
    function keoTha(el, handle, ten) {
        if (!el || !handle) return;
        handle.addEventListener('mousedown', e => {
            if (e.button !== 0) return;
            if (ten === 'panel' && e.target.closest && e.target.closest('button, input, select, textarea, label, a')) return;
            const r = el.getBoundingClientRect();
            const dx = e.clientX - r.left, dy = e.clientY - r.top, x0 = e.clientX, y0 = e.clientY;
            let keo = false;
            let phu = null;
            const move = ev => {
                if (!keo && Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < 5) return;
                if (!keo) {
                    keo = true;
                    // lớp phủ trong suốt để chuột không bị iframe HIS "nuốt" khi kéo
                    phu = document.createElement('div');
                    phu.style.cssText = 'position:fixed;inset:0;z-index:2147483646;cursor:move;background:transparent;';
                    document.body.appendChild(phu);
                }
                datViTri(el, { x: ev.clientX - dx, y: ev.clientY - dy });
                ev.preventDefault();
            };
            const up = () => {
                document.removeEventListener('mousemove', move, true);
                document.removeEventListener('mouseup', up, true);
                if (phu) phu.remove();
                if (keo) {
                    const rr = el.getBoundingClientRect();
                    viTri[ten] = { x: Math.round(rr.left), y: Math.round(rr.top) };
                    luuViTri();
                    el.__vuaKeo = true;
                    setTimeout(() => { el.__vuaKeo = false; }, 0);
                }
            };
            document.addEventListener('mousemove', move, true);
            document.addEventListener('mouseup', up, true);
            e.preventDefault();
        });
    }

    // ---------- Giao diện ----------
    function buildUI() {
        if (document.getElementById('v5-root')) return;
        const style = document.createElement('style');
        style.textContent = `
            #v5-fab {
                position: fixed; right: 14px; bottom: 14px; z-index: 999999;
                background: #0f172a; color: #fff; border: 1px solid #334155;
                border-radius: 999px; padding: 9px 15px; font: 700 12px system-ui, sans-serif;
                cursor: pointer; box-shadow: 0 4px 14px rgba(0,0,0,.28);
            }
            #v5-fab.has-err { background: #b91c1c; border-color: #fca5a5; }
            #v5-fab.quiet { background: #92400e; border-color: #fcd34d; }
            #v5-panel {
                position: fixed; right: 14px; bottom: 56px; z-index: 999999;
                width: 540px; max-width: calc(100vw - 24px); max-height: 84vh;
                background: #fff; color: #0f172a; border: 1px solid #cbd5e1;
                border-radius: 10px; box-shadow: 0 12px 32px rgba(0,0,0,.25);
                font: 12px system-ui, sans-serif; display: none; flex-direction: column; overflow: hidden;
            }
            #v5-panel.open { display: flex; }
            .v5-hd {
                background: #0f172a; color: #fff; padding: 7px 11px;
                display: flex; justify-content: space-between; align-items: center; font-weight: 700; gap: 6px;
            }
            .v5-tabs { display: flex; gap: 4px; }
            .v5-tabs button {
                background: #1e293b; color: #cbd5e1; border: 1px solid #334155; border-radius: 5px;
                padding: 3px 7px; font: 600 11px system-ui, sans-serif; cursor: pointer;
            }
            .v5-tabs button.on { background: #0284c7; color: #fff; border-color: #0284c7; }
            .v5-search {
                display: flex; gap: 5px; padding: 7px 9px; background: #f8fafc; border-bottom: 1px solid #e2e8f0;
            }
            .v5-search input {
                flex: 1; border: 1px solid #cbd5e1; border-radius: 6px; padding: 5px 8px; font: 12px system-ui, sans-serif;
                background: #fff; color: #0f172a;
            }
            .v5-search button {
                border: none; border-radius: 6px; padding: 5px 9px; font: 700 11px system-ui, sans-serif;
                cursor: pointer; background: #0284c7; color: #fff; white-space: nowrap;
            }
            .v5-search button.clr { background: #fee2e2; color: #b91c1c; }
            #v5-content { display: flex; flex-direction: column; overflow: hidden; flex: 1; min-height: 0; }
            .v5-bn {
                background: #f0f9ff; border-bottom: 1px solid #bae6fd; padding: 7px 10px; font-size: 11px;
            }
            .v5-bn b { color: #0c4a6e; font-size: 12px; }
            .v5-status {
                background: #fef2f2; border-bottom: 1px solid #fecaca; color: #991b1b;
                padding: 6px 10px; font-size: 11px; word-break: break-word;
            }
            .v5-quiet {
                background: #f8fafc; border-bottom: 1px solid #e2e8f0; color: #64748b;
                padding: 4px 10px; font-size: 10px; word-break: break-word;
            }
            .v5-keygrid {
                display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px;
                padding: 7px 9px; background: #fff7ed; border-bottom: 1px solid #fed7aa;
            }
            .v5-keycard {
                background: #fff; border: 1px solid #fdba74; border-radius: 6px; padding: 5px 6px;
            }
            .v5-keycard.err { background: #fee2e2; border-color: #f87171; }
            .v5-keycard .k-lbl { font-size: 10px; font-weight: 700; color: #9a3412; }
            .v5-keycard.err .k-lbl { color: #991b1b; }
            .v5-keycard .k-val { font-size: 11px; font-weight: 700; color: #0f172a; margin-top: 2px; word-break: break-word; }
            .v5-warn {
                background: #fffbeb; border-bottom: 1px solid #fde68a; color: #92400e;
                padding: 5px 10px; font-size: 11px; word-break: break-word;
            }
            .v5-warn.red { background: #fee2e2; border-color: #fca5a5; color: #991b1b; font-weight: 700; }
            .v5-actions {
                display: flex; gap: 5px; padding: 6px 9px; border-bottom: 1px solid #e2e8f0; background: #fff; flex-wrap: wrap; align-items: center;
            }
            .v5-actions button, .v5-btn {
                border: 1px solid #cbd5e1; background: #fff; color: #0f172a; border-radius: 6px;
                padding: 4px 8px; font: 600 11px system-ui, sans-serif; cursor: pointer;
            }
            .v5-btn.pri { background: #0284c7; color: #fff; border-color: #0284c7; }
            .v5-btn.stop { background: #fee2e2; color: #b91c1c; border-color: #fca5a5; }
            .v5-actions select { font: 11px system-ui, sans-serif; max-width: 180px; }
            .v5-body { padding: 8px 10px; overflow-y: auto; flex: 1; }
            .v5-tbl { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 8px; }
            .v5-tbl th, .v5-tbl td { border: 1px solid #e2e8f0; padding: 5px; text-align: left; vertical-align: top; }
            .v5-tbl th { background: #f1f5f9; font-weight: 700; font-size: 10px; }
            .v5-tbl tr.imp td { background: #fffbeb; }
            .v5-tbl tr.ref td { background: #f8fafc; color: #64748b; }
            .v5-tbl tr.err td { background: #fee2e2; color: #991b1b; font-weight: 600; }
            .v5-tbl tr.click { cursor: pointer; }
            .v5-tbl tr.click:hover td { background: #e0f2fe; }
            .v5-src { font-size: 10px; color: #475569; font-weight: 400; margin-top: 2px; }
            .v5-act { font-size: 10px; color: #0f172a; margin-top: 2px; font-weight: 400; }
            .v5-badge { display: inline-block; padding: 1px 5px; border-radius: 4px; font-size: 10px; font-weight: 700; white-space: nowrap; }
            .v5-badge.ok { background: #dcfce7; color: #166534; }
            .v5-badge.miss { background: #f1f5f9; color: #64748b; }
            .v5-badge.ref { background: #e2e8f0; color: #475569; }
            .v5-badge.err { background: #dc2626; color: #fff; }
            .v5-badge.unk { background: #fef3c7; color: #92400e; }
            details.v5-det { border: 1px solid #e2e8f0; border-radius: 6px; margin-bottom: 6px; background: #f8fafc; }
            details.v5-det summary { padding: 6px 8px; font-weight: 700; font-size: 11px; cursor: pointer; }
            .v5-list { padding: 0 8px 6px; font-size: 11px; }
            .v5-item { border-top: 1px dashed #cbd5e1; padding: 4px 0; }
            .v5-hist-btn {
                display: flex; justify-content: space-between; width: 100%; text-align: left;
                background: #fff; border: 1px solid #e2e8f0; border-radius: 5px;
                padding: 4px 7px; margin-top: 4px; cursor: pointer; font: 11px system-ui, sans-serif;
            }
            .v5-hist-btn:hover { background: #e0f2fe; }
            .v5-err-box {
                background: #fef2f2; border: 1px solid #fca5a5; border-radius: 6px;
                padding: 6px 8px; color: #991b1b; font-size: 11px; margin-top: 6px;
            }
            .v5-err-box .hint { color: #1e3a8a; font-size: 10px; margin: 1px 0 3px 12px; }
            .v5-miss-box {
                background: #fee2e2; border: 2px solid #dc2626; border-radius: 6px;
                padding: 6px 8px; color: #7f1d1d; font-size: 11px; font-weight: 700; margin-bottom: 8px;
            }
            .v5-set label { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 3px 0; font-size: 11px; }
            .v5-set input[type=number] { width: 80px; }
            .v5-set h4 { margin: 10px 0 4px; font-size: 11px; color: #0c4a6e; }
            .v5-note { font-size: 10px; color: #64748b; margin: 2px 0 6px; }
            #v5-fab { touch-action: none; user-select: none; }
            .v5-hd { cursor: move; user-select: none; }
            .v5-hd button { cursor: pointer; }
            .v5-foot { text-align: center; font-size: 10px; color: #94a3b8; padding: 3px; border-top: 1px solid #e2e8f0; background: #f8fafc; }
            details.v5-tools { border: 1px dashed #cbd5e1; border-radius: 6px; margin-top: 10px; padding: 0 8px 6px; }
            details.v5-tools summary { padding: 6px 0; font-weight: 700; font-size: 11px; color: #0c4a6e; cursor: pointer; }
            .v5-tbl tr.bs-row { cursor: pointer; }
            .v5-tbl tr.bs-row:hover td { background: #e0f2fe; }
            .v5-tbl tr.bs-row.on td { background: #dbeafe; font-weight: 700; }
            .ktl-bn-toast .ktl-bn-body { cursor: pointer; }
        `;
        document.head.appendChild(style);

        const root = document.createElement('div');
        root.id = 'v5-root';
        root.innerHTML = `
            <div id="v5-panel">
                <div class="v5-hd">
                    <span>Kiểm Tra Lỗi</span>
                    <span class="v5-tabs">
                        <button data-view="case">Ca</button>
                        <button data-view="batch">Hàng loạt</button>
                        <button data-view="settings">⚙️</button>
                        <button id="v5-close" style="background:none;border:none;color:#fff;font-size:15px;cursor:pointer;">✕</button>
                    </span>
                </div>
                <div class="v5-search">
                    <input id="v5-tnid" type="text" readonly placeholder="Bấm vào tên bệnh nhân trên danh sách HIS..." value="${escHtml(lastResult?.info?.TENBENHNHAN || activeWinName)}">
                    <button id="v5-clr" class="clr" title="Xóa ca đang hiển thị">Xóa</button>
                    <button id="v5-go">🔍 Kiểm tra</button>
                </div>
                <div id="v5-content"></div>
                <div class="v5-foot">Design by BS Dũng</div>
            </div>
            <button id="v5-fab">🕵️ Kiểm Tra Lỗi</button>
        `;
        document.body.appendChild(root);

        const fab = document.getElementById('v5-fab');
        const panel = document.getElementById('v5-panel');
        const toggle = () => {
            if (fab.__vuaKeo) return;
            panelOpen = !panelOpen;
            panel.classList.toggle('open', panelOpen);
            if (panelOpen) {
                if (quet.coMoi) { quet.coMoi = 0; view = 'batch'; batch.onlyErr = true; }   // 6.0.15: mở thẳng danh sách lỗi mới
                updateIdInput();
                renderPanel();
                apDungViTri();
            }
        };
        fab.onclick = toggle;
        document.getElementById('v5-close').onclick = toggle;
        keoTha(fab, fab, 'fab');
        keoTha(panel, panel.querySelector('.v5-hd'), 'panel');
        apDungViTri();
        window.addEventListener('resize', apDungViTri);
        document.getElementById('v5-clr').onclick = clearCurrent;
        document.getElementById('v5-go').onclick = () => {
            xoaChung(lastTiepNhanId);
            inspectCase(lastTiepNhanId, true, false);
        };
        root.querySelectorAll('.v5-tabs button[data-view]').forEach(btn => {
            btn.onclick = () => {
                view = btn.dataset.view;
                renderPanel();
            };
        });
    }

    function updateFab() {
        const fab = document.getElementById('v5-fab');
        if (!fab) return;
        fab.classList.remove('has-err', 'quiet');
        fab.title = '';
        if (bn.coBao && !batch.running) {
            fab.classList.add('has-err');
            fab.textContent = `🔔 ${bn.coBao} cảnh báo mới`;
            fab.title = 'Có giờ chưa hợp lệ – xem thông báo đỏ phía trên';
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
            const iss = getIssues(lastResult);
            const ec = iss.filter(laDo).length, xc = iss.length - ec;
            const bnName = lastResult.info?.TENBENHNHAN || activeWinName || 'Bệnh nhân';
            fab.classList.toggle('has-err', ec > 0);
            fab.classList.toggle('quiet', !ec && xc > 0);
            fab.textContent = ec > 0 ? `🚨 ${bnName} (${ec} lỗi)` : xc ? `🟡 ${bnName} (${xc} cần xem)` : `✅ ${bnName}`;
            if (lastResult.incomplete) fab.textContent += ' ⚠️';
        } else {
            fab.textContent = `🕵️ Kiểm Tra Lỗi`;
        }
        if (quet.coMoi && !batch.running) {
            fab.classList.add('has-err');
            fab.textContent += ` · 🔄 ${quet.coMoi} lỗi mới`;
            fab.title = 'Tự quét thấy lỗi mới – bấm để xem danh sách';
        }
    }

    function renderPanel() {
        updateFab();
        document.querySelectorAll('#v5-root .v5-tabs button[data-view]').forEach(b => {
            b.classList.toggle('on', b.dataset.view === view);
        });
        const box = document.getElementById('v5-content');
        if (!box) return;
        if (view === 'settings') return renderSettings(box);
        if (view === 'batch') return renderBatch(box);
        return renderCase(box);
    }

    function historyHtml() {
        if (!historyList.length) return '<div style="color:#64748b;padding:4px 0;">Chưa có ca nào.</div>';
        return historyList.map(h =>
            `<button class="v5-hist-btn" data-tn="${escHtml(h.tnId)}"><span><b>${escHtml(h.name)}</b></span><span>${h.errCount ? `🚨 ${h.errCount} lỗi` : '✅ Đạt'} • ${escHtml(h.at)}</span></button>`
        ).join('') + `<button class="v5-btn stop v5-hist-clear" style="margin-top:6px;">🗑 Xoá lịch sử</button>`;
    }

    function bindHistory(box) {
        box.querySelectorAll('.v5-hist-btn').forEach(btn => {
            btn.onclick = () => inspectCase(btn.dataset.tn, false, false);
        });
        box.querySelectorAll('.v5-hist-clear').forEach(btn => { btn.onclick = clearHistory; });
    }

    function renderCase(box) {
        const statusHtml = (statusMsg ? `<div class="v5-status">⚠️ ${escHtml(statusMsg)}</div>` : '')
            + (quietMsg ? `<div class="v5-quiet">ℹ️ Lần tự kiểm tra gần nhất: ${escHtml(quietMsg)}</div>` : '');

        if (isLoading) {
            const label = activeWinName || 'bệnh nhân đang chọn';
            box.innerHTML = `${statusHtml}<div style="padding:18px;text-align:center;color:#0284c7;font-weight:600;">Đang tải dữ liệu:<br><b>${escHtml(label)}</b>...</div>`;
            return;
        }
        if (!lastResult) {
            box.innerHTML = `${statusHtml}<div class="v5-body"><div style="padding:10px;text-align:center;color:#64748b;font-size:11px;">Bấm trực tiếp vào <b>tên bệnh nhân</b> trên danh sách HIS — bảng sẽ tự động kiểm tra ngay.</div>
                <b style="font-size:11px;">Lịch sử kiểm tra gần đây (${historyList.length}):</b>${historyHtml()}</div>`;
            bindHistory(box);
            return;
        }

        const r = lastResult;
        const i = r.info;
        const byKey = Object.fromEntries(r.milestones.map(m => [m.key, m]));
        const actorHtml = m => m.actor ? `<div class="v5-act">${escHtml(m.actorLabel || 'Người thực hiện')}: <b>${escHtml(m.actor)}</b></div>` : '';
        const keyCards = [byKey.thuoc, byKey.duyet_vp, byKey.ravien].map(m => `
            <div class="v5-keycard ${m.isErr || m.isMissingReq || m.isGapErr ? 'err' : ''}">
                <div class="k-lbl">${escHtml(m.label)}</div>
                <div class="k-val">${escHtml(m.raw || (m.isMissingReq ? 'THIẾU (bắt buộc)' : '—'))}</div>
                ${actorHtml(m)}
            </div>
        `).join('');

        const rowsHtml = r.milestones.map(m => {
            const badge = m.isRef
                ? `<span class="v5-badge ref">TK</span>`
                : (m.isMissingReq
                    ? `<span class="v5-badge err">Thiếu BB</span>`
                    : (!m.raw
                        ? `<span class="v5-badge miss">Thiếu</span>`
                        : (m.isErr || m.isGapErr
                            ? (m.isErr ? `<span class="v5-badge err">Lỗi</span>` : '') + (m.isErr && m.isGapErr ? '<br>' : '') + (m.isGapErr ? `<span class="v5-badge err">Quá sớm</span>` : '')
                            : (m.isXem ? `<span class="v5-badge unk">Cần xem</span>` : `<span class="v5-badge ok">Đạt</span>`))));
            const trCls = m.isRef ? 'ref' : (m.isErr || m.isMissingReq || m.isGapErr ? 'err' : (m.important ? 'imp' : ''));
            const src = m.source ? `<div class="v5-src">Từ dòng: ${escHtml(m.source)}${m.note ? ` <i>(${escHtml(m.note)})</i>` : ''}</div>` : (m.note ? `<div class="v5-src"><i>${escHtml(m.note)}</i></div>` : '');
            const gapHtml = (m.isGapErr || m.isXem) && m.gapNote ? `<div class="v5-src" style="color:${m.isGapErr ? '#b91c1c' : '#92400e'};font-weight:700;">⏱ ${escHtml(m.gapNote)}</div>` : '';
            return `<tr class="${trCls}">
                <td>${m.important ? '<b>★ ' + escHtml(m.label) + '</b>' : escHtml(m.label)}${actorHtml(m)}</td>
                <td><b>${escHtml(m.raw || '—')}</b>${src}${gapHtml}</td>
                <td style="white-space:nowrap;">${escHtml(m.delta)}</td>
                <td style="text-align:center;">${badge}</td>
            </tr>`;
        }).join('');

        const nb = neighborCheck(r);
        const gapBadge = ok => ok === 'xem' ? '<span class="v5-badge unk">Cần xem</span>' : ok === false ? '<span class="v5-badge err">Vi phạm</span>' : (ok ? '<span class="v5-badge ok">Đạt</span>' : '<span class="v5-badge unk">Chưa rõ</span>');
        const gapRows = r.gaps.map(g => `<tr class="${g.ok === false ? 'err' : ''}"><td>${escHtml(g.label)}</td><td style="white-space:nowrap;">${escHtml(g.actual)}</td><td style="white-space:nowrap;">${escHtml(g.thr)}</td><td>${gapBadge(g.ok)}${g.note ? `<div class="v5-src">${escHtml(g.note)}</div>` : ''}</td></tr>`).join('')
            + (settings.ruleBnGap ? `<tr class="${nb.status === 'viol' ? 'err' : ''}"><td>Giữa 2 BN liền nhau cùng BS</td><td style="white-space:nowrap;">${nb.gapMs != null ? escHtml(fmtDelta(nb.gapMs)) : '—'}</td><td style="white-space:nowrap;">≥ ${escHtml(fmtSec(settings.thrBnGap))}</td><td>${gapBadge(nb.status === 'viol' ? false : nb.status === 'xem' ? 'xem' : (nb.status === 'ok' ? true : null))}<div class="v5-src">${escHtml(neighborText(nb))}</div></td></tr>` : '')
            + (settings.ruleOverlap ? (() => {
                const ov = overlapCheck(r);
                return `<tr class="${ov.status === 'viol' ? 'err' : ''}"><td>Chồng ca với BN trước cùng BS</td><td style="white-space:nowrap;">${ov.status === 'viol' ? escHtml(fmtDelta(ov.me.startMs - ov.prev.endMs)) : '—'}</td><td style="white-space:nowrap;">BN trước kết thúc trước</td><td>${gapBadge(ov.status === 'viol' ? false : ov.status === 'xem' ? 'xem' : (ov.status === 'ok' ? true : null))}<div class="v5-src">${escHtml(overlapText(ov))}</div></td></tr>`;
            })() : '');

        const warnHtml = r.warning21
            ? `<div class="v5-warn ${r.incomplete ? 'red' : ''}">⚠️ Chi tiết thuốc/CLS: ${escHtml(r.warning21)}${r.incomplete ? ' — mốc sớm nhất có thể chưa đúng.' : ''}</div>`
            : (r.incomplete ? `<div class="v5-warn red">⚠️ Dữ liệu chưa đủ — mốc sớm nhất có thể chưa đúng.</div>` : '');

        const extra = extraActorsCache.get(String(r.tnId)) || { bySoPhieu: {} };
        const actorF = fieldsOf('rowActorFields');
        const timeF = fieldsOf('rowTimeFields');
        const ROW_ACTOR_RE = /(NGUOITAO_CLS|NGUOITAO|NGUOICAPNHAT|CHIDINH|NGUOIKE|NGUOI_KE|NGUOITAO|NGUOI_TAO|NGUOITHUCHIEN|NGUOI_THUCHIEN|BACSI|BS_|^BS|NHANVIEN|TENNV|USER)/;
        const itemHtml = (x, lbl, ext) => {
            const sp = getCI(x, ['SOPHIEU']);
            const who = findPersonSmart(x, actorF, ROW_ACTOR_RE) || (sp && extra.bySoPhieu[sp]) || r.doctor || '';
            const huy = isCancelledRow(x) ? ' • <b style="color:#b91c1c;">ĐÃ HUỶ</b>' : '';
            return `<div class="v5-item"><b>${escHtml(x.TENDICHVU)}</b> (${escHtml(x.SOLUONG)} ${escHtml(x.DVT)})<div style="font-size:10px;color:#475569;">${lbl}: <b>${escHtml(getCI(x, timeF) || '—')}</b> • ${ext}${who ? ' • ' + escHtml(who) : ''}${huy}</div></div>`;
        };
        const thuocHtml = r.thuocItems.length
            ? r.thuocItems.map(x => itemHtml(x, 'Kê', 'Phiếu: ' + escHtml(x.SOPHIEU || ''))).join('')
            : '<div style="color:#64748b;padding:4px 0;">Không có thuốc.</div>';
        const clsHtml = r.clsItems.length
            ? r.clsItems.map(x => itemHtml(x, 'Chỉ định', escHtml(x.TENKHOANMUC || ''))).join('')
            : '<div style="color:#64748b;padding:4px 0;">Không có CLS / dịch vụ khác.</div>';

        const issues = getIssues(r).filter(e => e.type !== 'missing');
        const missHtml = r.missing.length
            ? `<div class="v5-miss-box">⛔ THIẾU MỐC BẮT BUỘC:${r.missing.map(t => `<div>• ${escHtml(t)}</div>`).join('')}</div>`
            : '';
        const errHtml = issues.length
            ? `<div class="v5-err-box"><b>⚠️ Phát hiện ${issues.filter(laDo).length} lỗi${issues.some(e => !laDo(e)) ? ', ' + issues.filter(e => !laDo(e)).length + ' cần xem' : ''}:</b>${issues.map((e, idx) => `<div>${idx + 1}. [${escHtml(e.typeLabel)}] ${escHtml(e.text)}${e.actors.length ? ` <i>(liên quan: ${escHtml([...new Set(e.actors)].join(', '))})</i>` : ''}</div>${e.hints.map(h => `<div class="hint">→ Khoảng hợp lệ để xem lại: ${escHtml(h)}</div>`).join('')}`).join('')}<div class="v5-src" style="margin-top:4px;">Gợi ý chỉ để tự xem lại trên HIS — script không sửa giờ nào.</div></div>`
            : `<div style="background:#dcfce7;border:1px solid #86efac;border-radius:6px;padding:6px 8px;color:#166534;font-size:11px;font-weight:600;margin-top:6px;">✅ Không phát hiện mốc nào ngược thứ tự hay vi phạm khoảng cách.</div>`;

        box.innerHTML = `
            ${statusHtml}
            <div class="v5-bn">
                <b>${escHtml(i.TENBENHNHAN || activeWinName || 'Chưa rõ tên')}</b>${i.MABENHNHAN ? ` (${escHtml(i.MABENHNHAN)})` : ''}
                <div style="margin-top:2px;color:#334155;">${escHtml(i.ORG_NAME_P || '')} • CĐ: ${escHtml(i.BENHCHINH || '')}${i.BENHPHU ? '; ' + escHtml(i.BENHPHU) : ''}</div>
                <div style="margin-top:2px;color:#334155;">BS: <b>${escHtml(r.doctor || (r.loiNguoi ? CHUA_TAI : 'Chưa rõ'))}</b> • Bắt đầu: <b>${escHtml(r.start ? r.start.raw : 'Chưa rõ')}</b> • Kết thúc: <b>${escHtml(r.end ? r.end.raw : 'Chưa ghi')}</b></div>
            </div>
            <div class="v5-keygrid">${keyCards}</div>
            ${warnHtml}
            <div class="v5-actions">
                <button id="v5-reload">↻ Tải lại ca này</button>
                <span class="v5-note" style="margin:0;">${r.docLuc ? 'Đọc từ HIS lúc ' + bnGio(r.docLuc) : ''}${batDau.has(String(r.tnId)) ? ' · nháy đúp vào khám lúc ' + bnGio(batDau.get(String(r.tnId)).luc) : ''}${inflight.has(String(r.tnId)) ? ' · đang đọc lại…' : ''}${r.loiNguoi ? ' · <b style="color:#92400e;">chưa tải đủ người thực hiện, bấm ↻ để thử lại</b>' : ''}</span>
            </div>
            <div class="v5-body">
                ${missHtml}
                <table class="v5-tbl">
                    <thead><tr><th>Mốc / Người làm</th><th>Thời gian</th><th>Lệch</th><th style="text-align:center;">TT</th></tr></thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
                <table class="v5-tbl">
                    <thead><tr><th>⏱ Khoảng cách thời gian</th><th>Thực tế</th><th>Ngưỡng</th><th>TT</th></tr></thead>
                    <tbody>${gapRows || '<tr><td colspan="4">Đã tắt mọi quy tắc trong ⚙️.</td></tr>'}</tbody>
                </table>
                ${errHtml}
                <details class="v5-det" open style="margin-top:8px;">
                    <summary>💊 Thuốc đã kê (${r.thuocItems.length})</summary>
                    <div class="v5-list">${thuocHtml}</div>
                </details>
                <details class="v5-det">
                    <summary>🧪 CLS / Dịch vụ khác (${r.clsItems.length})</summary>
                    <div class="v5-list">${clsHtml}</div>
                </details>
                <details class="v5-det">
                    <summary>🕘 Lịch sử đã kiểm tra (${historyList.length})</summary>
                    <div class="v5-list">${historyHtml()}</div>
                </details>
            </div>
        `;

        document.getElementById('v5-reload').onclick = () => {
            xoaChung(r.tnId);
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

        const dongHtml = (row, idx) => {
            if (row.cho) return `<tr><td>${idx + 1}</td><td><b>${escHtml(row.name || 'Chưa rõ tên')}</b></td><td>—</td><td>—</td><td><span class="v5-badge miss">Chờ khám</span></td></tr>`;
            if (!row.r) {
                return `<tr class="err"><td>${idx + 1}</td><td><b>${escHtml(row.name || 'Chưa rõ tên')}</b></td><td>—</td><td>—</td><td>Lỗi tải: ${escHtml(row.err)}</td></tr>`;
            }
            const r = row.r;
            const iss = getIssues(r);
            const list = iss.map(e => `<div>• [${escHtml(e.typeLabel)}] ${escHtml(e.text)}</div>`).join('')
                + (r.incomplete ? `<div style="color:#92400e;">• Dữ liệu chưa đủ</div>` : '');
            return `<tr class="click ${iss.some(laDo) ? 'err' : iss.length ? 'imp' : ''}" data-tn="${escHtml(r.tnId)}">
                <td>${idx + 1}</td>
                <td><b>${escHtml(r.info?.TENBENHNHAN || row.name || 'Chưa rõ tên')}</b></td>
                <td>${escHtml(r.doctor || 'Chưa rõ')}</td>
                <td style="white-space:nowrap;">${escHtml(r.start ? r.start.raw : '—')}</td>
                <td>${list || '<span class="v5-badge ok">Đạt</span>'}</td>
            </tr>`;
        };
        const bang = (ds) => `<table class="v5-tbl"><thead><tr><th>#</th><th>Bệnh nhân</th><th>BS</th><th>Bắt đầu</th><th>Cảnh báo</th></tr></thead><tbody>${ds.map(dongHtml).join('') || '<tr><td colspan="5">Không có ca nào khớp bộ lọc.</td></tr>'}</tbody></table>`;
        // 6.0.15: 📋 tổng kết – xếp theo mức nặng: ngược thứ tự → chồng ca → thiếu mốc → quá sớm / BN liền nhau → cần xem
        const hangCua = (e) => (!laDo(e) ? 9 : e.hang != null ? e.hang : { order: 0, overlap: 1, missing: 2, gap: 3, neighbor: 3 }[e.type]);
        const tongKetHtml = () => {
            const loiTai = [], xemLai = [], chua = [];
            let dat = 0;
            rows.forEach(row => {
                if (row.cho) { chua.push(row); return; }
                if (!row.r) { loiTai.push(row); return; }
                const iss = getIssues(row.r);
                if (iss.length) xemLai.push({ row, h: Math.min(...iss.map(hangCua)) });
                else if (row.r.incomplete) loiTai.push(row);
                else if (!row.r.end) chua.push(row);
                else dat++;
            });
            xemLai.sort((a, b) => a.h - b.h || (a.row.r.start ? a.row.r.start.t.ms : 0) - (b.row.r.start ? b.row.r.start.t.ms : 0));
            const muc = (t, ds, mo) => (ds.length ? `<details class="v5-det" ${mo ? 'open' : ''}><summary>${t} (${ds.length})</summary><div class="v5-list">${bang(ds)}</div></details>` : '');
            return `<div class="v5-note" style="font-size:12px;"><b>📋 Tổng kết:</b> ${xemLai.length} cần xem lại · ${chua.length} chưa kết thúc khám · ${loiTai.length} chưa đọc được · ${dat} đạt</div>`
                + muc('🚨 Cần xem lại, nặng trước', xemLai.map(x => x.row), true) + muc('⚠️ Chưa đọc được', loiTai, true) + muc('⏳ Chưa kết thúc khám', chua, false);
        };

        // 6.0.14: thống kê theo BS + lọc theo loại cảnh báo
        const LOAI = [['order', 'Ngược thứ tự'], ['gap', 'Khoảng cách'], ['missing', 'Thiếu mốc'], ['neighbor', 'BN liền nhau'], ['overlap', 'Chồng ca']];
        const typeOpts = [['', '— Tất cả loại cảnh báo —'], ...LOAI, ['xem', 'Cần xem (vàng)'], ['data', 'Lỗi tải / dữ liệu chưa đủ']]
            .map(([v, t]) => `<option value="${v}" ${v === batch.filterType ? 'selected' : ''}>${escHtml(t)}</option>`).join('');
        const thongKe = new Map();
        batch.results.forEach(row => {
            if (!row.r) return;
            const bs = row.r.doctor || '';
            const t = thongKe.get(bs) || { ca: 0, coLoi: 0, dem: {} };
            const iss = getIssues(row.r);
            t.ca++;
            if (iss.some(laDo) || row.r.incomplete) t.coLoi++;
            iss.filter(laDo).forEach(e => { const l = loaiCua(e); t.dem[l] = (t.dem[l] || 0) + 1; });
            thongKe.set(bs, t);
        });
        const tkRows = [...thongKe.entries()]
            .sort((a, b) => b[1].coLoi - a[1].coLoi || b[1].ca - a[1].ca || a[0].localeCompare(b[0], 'vi'))
            .map(([bs, t]) => `<tr class="${bs ? 'bs-row' : ''} ${bs && bs === batch.filterPerson ? 'on' : ''}" data-bs="${escHtml(bs)}">
                <td>${escHtml(bs || 'Chưa rõ BS')}</td><td style="text-align:center;">${t.ca}</td>
                <td style="text-align:center;${t.coLoi ? 'color:#b91c1c;font-weight:700;' : ''}">${t.coLoi}</td>
                ${LOAI.map(([k]) => `<td style="text-align:center;">${t.dem[k] ? `<b style="color:#b91c1c;">${t.dem[k]}</b>` : '·'}</td>`).join('')}
            </tr>`).join('');
        const tkHtml = thongKe.size ? `<details class="v5-det" open>
                <summary>📊 Thống kê theo BS (${thongKe.size})</summary>
                <div class="v5-list"><table class="v5-tbl" style="margin:0;">
                    <thead><tr><th>BS</th><th>Số ca</th><th>Có CB</th>${LOAI.map(([, t]) => `<th>${escHtml(t)}</th>`).join('')}</tr></thead>
                    <tbody>${tkRows}</tbody>
                </table><div class="v5-note">Bấm vào 1 BS để lọc danh sách theo BS đó, bấm lại để bỏ lọc.</div></div>
            </details>` : '';

        const progress = batch.running
            ? `<div class="v5-warn">⏳ Đang kiểm tra ${batch.done}/${batch.list.length}: ${escHtml(batch.current)}</div>`
            : (batch.finishedAt ? `<div class="v5-quiet">Xong lúc ${escHtml(batch.finishedAt)}: ${batch.results.length}/${batch.list.length} BN, ${errCases} ca có cảnh báo.</div>` : '');

        box.innerHTML = `
            ${batch.msg ? `<div class="v5-status">⚠️ ${escHtml(batch.msg)}</div>` : ''}
            ${batch.gridWarn ? `<div class="v5-warn red">⚠️ ${escHtml(batch.gridWarn)}</div>` : ''}
            ${noDoctor ? `<div class="v5-warn">Chưa xác định được bác sĩ của các ca nên quy tắc "giữa 2 BN liền nhau" chưa chạy.</div>` : ''}
            ${progress}
            <div class="v5-actions">
                ${batch.running
                    ? `<button class="v5-btn stop" id="v5-bstop">⏹ Dừng</button>`
                    : `${batch.dungLoi && batch.done < batch.list.length + LOI_LIEN_TIEP ? '<button class="v5-btn pri" id="v5-btiep">▶ Chạy tiếp từ chỗ dừng</button>' : ''}<button class="v5-btn pri" id="v5-brun">▶ Kiểm tra hàng loạt</button><button class="v5-btn" id="v5-btk" title="Đọc lại toàn bộ BN đang hiện trên lưới từ HIS">📋 Tổng kết cuối buổi</button>`}
                <label style="font-size:11px;"><input type="checkbox" id="v5-breuse" ${batch.reuse ? 'checked' : ''}> Dùng lại ca vừa đọc (≤ 2 phút)</label>
            </div>
            <div class="v5-actions">
                <label style="font-size:11px;"><input type="checkbox" id="v5-quet" ${settings.tuQuet ? 'checked' : ''}> 🔄 Tự quét ${escHtml(Math.max(5, Number(settings.tuQuetPhut) || 15))} phút / lần</label>
                <span class="v5-note" id="v5-quetst" style="margin:0;">${escHtml(quetTxt())}</span>
            </div>
            <div class="v5-actions">
                <select id="v5-bperson">${personOpts}</select>
                <select id="v5-btype">${typeOpts}</select>
                <label style="font-size:11px;"><input type="checkbox" id="v5-bonly" ${batch.onlyErr ? 'checked' : ''}> Chỉ ca có cảnh báo</label>
                <span class="v5-note">Hiện ${rows.length}/${batch.results.length}</span>
            </div>
            <div class="v5-body">
                ${tkHtml}
                ${batch.results.length
                    ? `${batch.tongKet ? tongKetHtml() : bang(rows)}
                       <div class="v5-note">Bấm vào 1 dòng để xem chi tiết ca.</div>`
                    : `<div style="padding:10px;color:#64748b;font-size:11px;">Mở danh sách bệnh nhân trên HIS (lọc đúng ngày / bác sĩ / phòng cần kiểm tra), rồi bấm ▶. Script kiểm tra lần lượt từng BN, chỉ đọc dữ liệu, không sửa gì trên HIS.</div>`}
            </div>`;

        const run = document.getElementById('v5-brun');
        if (run) run.onclick = () => runBatch('');
        const tiep = document.getElementById('v5-btiep');
        if (tiep) tiep.onclick = () => runBatch('tiep');
        const tk = document.getElementById('v5-btk');
        if (tk) tk.onclick = () => { batch.onlyErr = false; batch.filterPerson = ''; batch.filterType = ''; runBatch('tongket'); };
        document.getElementById('v5-quet').onchange = e => batTatQuet(e.target.checked);
        const stop = document.getElementById('v5-bstop');
        if (stop) stop.onclick = () => { batch.stop = true; };
        document.getElementById('v5-breuse').onchange = e => { batch.reuse = e.target.checked; };
        document.getElementById('v5-bperson').onchange = e => { batch.filterPerson = e.target.value; renderPanel(); };
        document.getElementById('v5-bonly').onchange = e => { batch.onlyErr = e.target.checked; renderPanel(); };
        document.getElementById('v5-btype').onchange = e => { batch.filterType = e.target.value; renderPanel(); };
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
                viewTn = tn;
                isLoading = false;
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
        const chk = (key, label) => `<label>${label}<input type="checkbox" data-key="${key}" ${settings[key] ? 'checked' : ''}></label>`;
        const txt = (key, label) => `<label>${label}<input type="text" data-key="${key}" value="${escHtml(settings[key] || '')}" style="width:150px;"></label>`;
        box.innerHTML = `
            <div class="v5-actions">
                <button class="v5-btn pri" id="v5-ssave">💾 Lưu cài đặt</button>
                <button class="v5-btn" id="v5-sreset">↺ Mặc định</button>
                <span class="v5-note">Lưu trên máy này (localStorage).</span>
            </div>
            <div class="v5-body v5-set">
                <h4>⏱ Ngưỡng khoảng cách (giây)</h4>
                ${chk('ruleBnGap', 'Bật: giữa 2 BN liền nhau của cùng bác sĩ')}
                ${num('thrBnGap', 'Giờ bắt đầu BN sau − BN trước tối thiểu')}
                ${chk('ruleCls', 'Bật: Khám → Chỉ định CLS')}
                ${num('thrCls', 'CLS sau giờ bắt đầu tối thiểu')}
                ${chk('ruleThuoc', 'Bật: Khám → Kê đơn thuốc')}
                ${num('thrThuoc', 'Kê đơn sau giờ bắt đầu tối thiểu')}
                ${chk('ruleEnd', 'Bật: Giờ kết thúc')}
                ${num('thrEnd', 'Kết thúc sau giờ bắt đầu tối thiểu')}
                ${chk('ruleOverlap', 'Bật: chồng ca (bắt đầu BN sau khi BN trước cùng BS chưa kết thúc)')}
                <h4>🕘 Tuỳ chọn thời gian</h4>
                ${chk('startFallbackKb', 'Không thấy giờ bắt đầu khám thì dùng giờ phiếu khám (KB) sớm nhất')}
                <h4>👤 Tuỳ chọn người thực hiện</h4>
                ${chk('roomFallback', 'Chưa rõ BS thì so BN liền nhau / chồng ca theo phòng')}
                <h4>⚙️ Khác</h4>
                ${num('pageSize', 'Số dòng mỗi trang khi tải chi tiết')}
                ${num('tuQuetPhut', '🔄 Tự quét: số phút giữa 2 lần (ít nhất 5)')}
                ${num('batchDelayMs', 'Nghỉ giữa 2 BN khi kiểm tra hàng loạt (ms)')}
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:3px 0;font-size:11px;">Vị trí nút nổi & panel (kéo thả để đổi)<button class="v5-btn" id="v5-posreset" type="button">↺ Về vị trí mặc định</button></div>
                <h4>🔔 Báo ngay khi lưu (CLS, đơn thuốc, giờ kết thúc, BN liền nhau, chồng ca)</h4>
                ${chk('bnOn', 'Bật báo ngay')}
                ${chk('bnLenh', 'Cách 1 – theo lệnh HIS')}
                ${chk('bnNut', 'Cách 2 – theo nút bấm')}
                ${chk('bnPopup', 'Cách 3 – khi popup HIS đóng (mở lâu: 30 giây / lần)')}
                ${chk('soTruoc', 'So ô giờ ngay trong popup, trước khi lưu (CLS, đơn thuốc, kết thúc khám)')}
                ${chk('bdOn', 'Nháy đúp BN chờ khám: đối chiếu giờ bắt đầu khám với HIS')}
                ${chk('ruleChuaKT', 'Báo khi bắt đầu khám mà BN trước chưa kết thúc khám')}
                <div class="v5-note">Dùng các ngưỡng ở trên và quy tắc nào đang bật. Mỗi phiếu với mỗi giờ chỉ báo 1 lần, sửa giờ thì xét lại. Bấm vào thông báo đỏ để mở ca.</div>
                <div style="display:flex;gap:5px;margin-bottom:4px;align-items:center;"><button class="v5-btn" id="v5-bntest">🔎 Kiểm tra ngay ca đang chọn</button><span class="v5-note" id="v5-bnst" style="margin:0;">${escHtml(bn.trangThai || '')}</span></div>
                <details class="v5-tools" id="v5-tools" ${moCongCu || rec.on || rawBusy ? 'open' : ''}>
                    <summary>🛠 Công cụ dò (tên lệnh, ID nút, ghi lệnh HIS, dữ liệu thô)</summary>
                    <h4>🔔 Tên lệnh / ID nút dùng để báo ngay</h4>
                    ${txt('bnLenhThuoc', 'Tên lệnh lưu đơn thuốc (cách nhau dấu phẩy)')}
                    ${txt('bnLenhCls', 'Tên lệnh lưu CLS (để trống nếu chưa biết)')}
                    ${txt('bnNutThuoc', 'ID nút Lưu đơn thuốc')}
                    ${txt('bnNutCls', 'ID nút Lưu CLS')}
                    ${txt('bnNutKetThuc', 'ID nút Kết thúc khám')}
                    <h4>⏺ Ghi lệnh HIS – tìm lệnh Lưu chỉ định CLS / Lưu đơn thuốc</h4>
                    <div class="v5-note">Bấm ghi → trên HIS lưu thử 1 chỉ định CLS và 1 đơn thuốc → bấm Dừng (hoặc chờ hết ${REC_GIAY} giây) → Copy gửi lại. Chỉ ghi giờ, khung, tên lệnh, thành công / lỗi – không ghi dữ liệu bệnh nhân.</div>
                    <div style="display:flex;gap:5px;align-items:center;margin-bottom:4px;flex-wrap:wrap;">
                        ${rec.on ? '<button class="v5-btn stop" id="v5-recstop">⏹ Dừng ghi</button>' : '<button class="v5-btn pri" id="v5-recgo">⏺ Ghi lệnh HIS (' + REC_GIAY + ' giây)</button>'}
                        ${!rec.on && rec.list.length ? '<button class="v5-btn" id="v5-reccopy">📋 Copy</button>' : ''}
                        <span id="v5-recst" class="v5-note" style="margin:0;"></span>
                    </div>
                    ${rec.list.length || rec.on ? '<textarea id="v5-rectxt" readonly style="width:100%;box-sizing:border-box;height:160px;font:10px monospace;"></textarea>' : ''}
                    <h4>🧾 Dữ liệu thô – dò tên trường người thực hiện</h4>
                    <div class="v5-note">Bấm tên bệnh nhân trên HIS trước, rồi bấm nút. Chỉ đọc, đã bỏ tên / mã / CCCD / địa chỉ bệnh nhân. Copy gửi lại để chốt trường BS khám, người tiếp nhận, người kê, người kết thúc.</div>
                    <div style="display:flex;gap:5px;margin-bottom:4px;">
                        <button class="v5-btn pri" id="v5-raw" ${rawBusy ? 'disabled' : ''}>🧾 Lấy dữ liệu thô ca đang chọn</button>
                        ${rawDump ? '<button class="v5-btn" id="v5-rawcopy">📋 Copy</button>' : ''}
                    </div>
                    ${rawDump ? `<textarea id="v5-rawtxt" readonly style="width:100%;box-sizing:border-box;height:220px;font:10px monospace;">${escHtml(rawDump)}</textarea>` : ''}
                </details>
            </div>`;
        document.getElementById('v5-ssave').onclick = () => {
            box.querySelectorAll('[data-key]').forEach(el => {
                const k = el.dataset.key;
                if (el.type === 'checkbox') settings[k] = el.checked;
                else if (el.type === 'number') settings[k] = Math.max(0, Number(el.value) || 0);
                else settings[k] = el.value.trim();
            });
            saveSettings();
            reanalyzeAll();
            alert('Đã lưu cài đặt.');
            renderPanel();
        };
        document.getElementById('v5-raw').onclick = dumpRaw;
        const tools = document.getElementById('v5-tools');
        if (tools) tools.addEventListener('toggle', () => { moCongCu = tools.open; });
        const pr = document.getElementById('v5-posreset'); if (pr) pr.onclick = () => { viTriMacDinh(); };
        const bt = document.getElementById('v5-bntest'); if (bt) bt.onclick = () => bnKiemTra('bấm thử', true);
        const rg = document.getElementById('v5-recgo'); if (rg) rg.onclick = batDauGhi;
        const rs = document.getElementById('v5-recstop'); if (rs) rs.onclick = dungGhi;
        const rcp = document.getElementById('v5-reccopy');
        if (rcp) rcp.onclick = async () => {
            const t = chuGhi();
            try { await navigator.clipboard.writeText(t); rcp.textContent = '✔ Đã copy'; }
            catch (e) { const ta = document.getElementById('v5-rectxt'); if (ta) { ta.select(); try { document.execCommand('copy'); rcp.textContent = '✔ Đã copy'; } catch (_) {} } }
        };
        capNhatGhi();
        const rc = document.getElementById('v5-rawcopy');
        if (rc) rc.onclick = async () => {
            try { await navigator.clipboard.writeText(rawDump); rc.textContent = '✔ Đã copy'; }
            catch (e) { const ta = document.getElementById('v5-rawtxt'); if (ta) { ta.select(); try { document.execCommand('copy'); rc.textContent = '✔ Đã copy'; } catch (_) {} } }
        };
        document.getElementById('v5-sreset').onclick = () => {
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
    const BN_DABAO_KEY = 'soica.v6.dabao';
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
        const el = document.getElementById('v5-bnst');
        if (el) el.textContent = bn.trangThai;
    }

    // Đọc danh sách phiếu CLS (loại 1, 2) + đơn thuốc của lượt khám – trả null nếu thiếu ID / phiên
    async function bnDocPhieu(tn, moi) {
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
            docChung(key, 'CLS1', kb, () => callPagingQueryRaw('NT.024.DSPHIEUCLS', opt(1), uuid, 'KHOADIEUTRI asc, ', 500), moi),
            docChung(key, 'CLS2', kb, () => callPagingQueryRaw('NT.024.DSPHIEUCLS', opt(2), uuid, 'KHOADIEUTRI asc, ', 500), moi),
            hs ? docChung(key, 'THUOC', kb, () => callPagingQueryRaw('NT.024.DSTHUOCVT', [
                { name: '[0]', value: String(kb) }, { name: '[1]', value: String(bnId) },
                { name: '[2]', value: '7;' }, { name: '[3]', value: String(hs) }
            ], uuid, '', 200), moi) : Promise.resolve([])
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
    async function bnDocMoc(tn, moi) {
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
            kb && ph ? docChung(key, 'EV002', kb, () => callSpO('NGT02K001.EV002', kb + '$' + ph, uuid), moi).then(a => a[0] || null).catch(() => null) : Promise.resolve(null),
            docChung(key, 'TT11', '', () => callSpO('VPI01T001.11', key, uuid), moi).then(a => a[0] || null).catch(() => null)
        ]);
        if (out.info) { const cc = getCache(key); cc.info = out.info; cc.infoAt = Date.now(); }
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
                if (ds) { bn.base = new Map(ds.map(x => [x.loai + '|' + x.sp, x.gio ? x.gio.ms : 0])); phan.push(`đã ghi nhớ ${ds.length} phiếu`); }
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
        try { ds = await bnDocPhieu(tn, true); } catch (e) { loiDs = e.message || String(e); }
        if (tn !== bn.tn) return;
        let moi = [];
        if (ds) {
            const now = Date.now();
            moi = epBuoc ? ds : ds.filter(x => bn.base
                ? !bn.base.has(x.loai + '|' + x.sp) || bn.base.get(x.loai + '|' + x.sp) !== (x.gio ? x.gio.ms : 0)   // 6.0.16: phiếu mới hoặc vừa sửa giờ
                : (x.gio && Math.abs(now - x.gio.ms) < BN_MOI_MS));
            if (!bn.base) bn.base = new Map();
            moi.forEach(x => { const cu = bn.base.get(x.loai + '|' + x.sp); if (cu && cu !== (x.gio ? x.gio.ms : 0)) { x.cuMs = cu; bnDongTag(tn + '|' + x.loai + '|' + x.sp); } });
            ds.forEach(x => bn.base.set(x.loai + '|' + x.sp, x.gio ? x.gio.ms : 0));
            if (moi.length) coDoi = true;
        }

        // 2) Giờ bắt đầu / kết thúc đọc mới
        const moc = await bnDocMoc(tn, true);
        if (tn !== bn.tn) return;
        const m = bnTinhMoc(tn, moc);
        const bd = m.start;
        const base = bn.baseMoc || { startRaw: '', endRaw: '' };
        const moiBD = bnLaMoi(bd, base.startRaw, epBuoc);
        const moiKT = bnLaMoi(m.end, base.endRaw, epBuoc);
        if (moiBD || moiKT) coDoi = true;
        if (coDoi) { const cc = cacheByTn.get(String(tn)); if (cc) cc.itemsAt = 0; }   // 6.0.15: lần xem sau phải đọc lại

        // 3) Phiếu so với giờ bắt đầu
        if (moi.length) {
            if (!bd) {
                kq.push(`${moi.length} phiếu mới / vừa sửa nhưng chưa có giờ bắt đầu khám`);
                if (laNgoaiTru()) bnToast(`${ten} – chưa có giờ bắt đầu khám trên HIS nên chưa đối chiếu được ${moi.length} phiếu vừa lưu.`, 'Phiếu ' + moi.map(x => x.sp).join(', '), tn, { muc: 'vang', tag: tn + '|thieubd', tuDong: 20000 });
            }
            else {
                const soSua = moi.filter(x => x.cuMs).length;
                kq.push(`${moi.length - soSua} phiếu mới` + (soSua ? `, ${soSua} phiếu vừa sửa giờ` : ''));
                const thieuGio = moi.filter(x => !x.gio);
                if (thieuGio.length && laNgoaiTru()) bnToast(`${ten} – phiếu ${thieuGio.map(x => x.sp).join(', ')} không có giờ trên HIS nên chưa đối chiếu được.`, 'phát hiện qua: ' + nguon, tn, { muc: 'vang', tag: tn + '|thieugio', tuDong: 20000 });
                for (const x of moi) {
                    const k = tn + '|' + x.loai + '|' + x.sp + '|' + (x.gio ? x.gio.ms : 0);
                    if (!epBuoc && !x.cuMs && bn.daBao.has(k)) continue;   // vừa sửa giờ thì luôn xét lại
                    if (!x.gio) continue;
                    const laCls = x.loai === 'cls';
                    if (laCls ? !settings.ruleCls : !settings.ruleThuoc) continue;
                    const thr = Number(laCls ? settings.thrCls : settings.thrThuoc) || 0;
                    const diff = (x.gio.ms - bd.ms) / 1000;
                    bn.daBao.add(k);
                    if (diff >= thr) continue;
                    if (coTheDat(x.gio, (thr - diff) * 1000)) { kq.push(`phiếu ${x.sp} ghi giờ tròn phút, cần xem`); continue; }
                    const viec = laCls ? 'Chỉ định CLS' : 'Kê đơn';
                    const mota = diff < 0
                        ? `${viec} lúc ${bnGio(x.gio.ms)} – sớm hơn giờ bắt đầu khám (${bnGio(bd.ms)})`
                        : `${viec} chỉ cách ${fmtSec(diff)} sau bắt đầu khám (ngưỡng ${fmtSec(thr)})`;
                    bnToast(`⚠ ${ten} – ${mota}. Giờ hợp lệ: từ ${bnGio(bd.ms + thr * 1000)}.`,
                        `Phiếu ${x.sp}${x.cuMs ? ' · vừa sửa từ ' + bnGio(x.cuMs) : ''} · phát hiện qua: ${nguon}`, tn, { tag: tn + '|' + x.loai + '|' + x.sp });
                    bnDongTag('luu|' + tn + '|' + x.loai);   // gộp với thông báo lúc bấm Lưu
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
                bnDongTag(tn + '|kt');   // 6.0.16: giờ kết thúc vừa đổi → bỏ thông báo của giờ cũ
                const thr = Number(settings.thrEnd) || 0;
                const diff = (m.end.ms - bd.ms) / 1000;
                kq.push('đã xét giờ kết thúc');
                if (coTheDat(m.end, (thr - diff) * 1000)) kq.push('giờ kết thúc ghi tròn phút, cần xem');
                else if (diff < thr) {
                    const mota = diff < 0
                        ? `Giờ kết thúc ${bnGio(m.end.ms)} sớm hơn giờ bắt đầu khám (${bnGio(bd.ms)})`
                        : `Kết thúc chỉ cách ${fmtSec(diff)} sau bắt đầu khám (ngưỡng ${fmtSec(thr)})`;
                    bnToast(`⚠ ${ten} – ${mota}. Giờ hợp lệ: từ ${bnGio(bd.ms + thr * 1000)}.`,
                        `Giờ kết thúc ${m.end.raw} · phát hiện qua: ${nguon}`, tn, { tag: tn + '|kt' });
                    bnDongTag('luu|' + tn + '|kt');
                    soBao++;
                }
            }
        }

        // 5) BN liền nhau / chồng ca – so với các ca đã kiểm tra trong phiên
        if (bd) {
            const key = String(tn);
            bnGhiTomTat(key, ten, m);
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
            inspectCase(String(tn), true, true, { ngam: true });
        }
        bnDatTrangThai(`${nguon}: ${kq.join(', ')} – ${soBao ? soBao + ' cảnh báo' : 'không có cảnh báo'}`);
    }

    function bnGhiTomTat(key, ten, m) {
        const bd = m.start;
        const cur = caseSummaries.get(key) || { tnId: key, name: ten, room: m.room };
        cur.startMs = bd.ms; cur.startRaw = bd.raw; cur.startHasSec = bd.hasSec; cur.dayKey = dayKeyOf(bd.ms);
        if (m.doctor) cur.doctor = m.doctor;
        if (m.end) { cur.endMs = m.end.ms; cur.endRaw = m.end.raw; }
        else if (cur.endMs == null) { cur.endMs = null; cur.endRaw = ''; }
        if (!cur.name) cur.name = ten;
        caseSummaries.set(key, cur);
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
        panelOpen = true;
        const p = document.getElementById('v5-panel');
        if (p) p.classList.add('open');
        lastTiepNhanId = String(tn);
        view = 'case';
        viewTn = String(tn);
        renderPanel();
        apDungViTri();
        inspectCase(String(tn), true, false);
    }

    // 6.0.16: opt = { muc: 'do' (mặc định) | 'vang' | 'xanh', tag: cùng tag thì thay cái cũ, tuDong: ms tự tắt }
    const MAU_BAO = { do: ['#b91c1c', '#fca5a5'], vang: ['#92400e', '#fcd34d'], xanh: ['#166534', '#86efac'] };
    function bnDongTag(tag) {
        const box = document.getElementById('ktl-bn-box');
        if (box && tag) for (const x of [...box.children]) if (x.__tag === tag && x.__dong) x.__dong();
    }
    function bnToast(chinh, phu, tn, opt = {}) {
        const muc = opt.muc || 'do', [nenBao, vienBao] = MAU_BAO[muc];
        if (opt.tag) bnDongTag(opt.tag);
        let box = document.getElementById('ktl-bn-box');
        if (!box) {
            box = document.createElement('div');
            box.id = 'ktl-bn-box';
            box.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:2147483647;display:flex;flex-direction:column;gap:6px;width:max-content;max-width:min(720px,92vw);pointer-events:none;';
            (document.body || document.documentElement).appendChild(box);
        }
        while (box.children.length >= 5) (([...box.children].find(x => x.__muc !== 'do') || box.firstChild).__dong)();   // bỏ thông báo xanh / vàng trước
        const el = document.createElement('div');
        el.className = 'ktl-bn-toast';
        el.style.cssText = `pointer-events:auto;background:${nenBao};color:#fff;border:2px solid ${vienBao};border-radius:8px;padding:8px 36px 8px 12px;box-shadow:0 6px 20px rgba(0,0,0,.35);font:600 14px/1.35 system-ui,sans-serif;position:relative;`;
        el.innerHTML = `<div class="ktl-bn-body" title="${tn ? 'Bấm để mở ca này trong Kiểm Tra Lỗi' : ''}"><div>${escHtml(chinh)}</div><div style="font:400 11px system-ui,sans-serif;opacity:.9;margin-top:3px;">${escHtml(phu)}${tn ? ' · bấm để mở ca' : ''}</div></div>`
            + '<button type="button" title="Đóng" style="position:absolute;top:4px;right:6px;background:transparent;border:0;color:#fff;font:700 17px system-ui,sans-serif;cursor:pointer;">✕</button>';
        const dong = () => { if (!el.isConnected) return; el.remove(); if (muc === 'do') { bn.coBao = Math.max(0, bn.coBao - 1); updateFab(); } };
        el.__dong = dong; el.__tag = opt.tag || ''; el.__muc = muc;
        if (opt.tuDong) setTimeout(dong, opt.tuDong);
        el.querySelector('button').onclick = dong;
        if (tn) el.querySelector('.ktl-bn-body').onclick = () => { dong(); bnMoCa(tn); };
        box.appendChild(el);
        if (muc === 'do') { bn.coBao++; updateFab(); }
    }

    // ---------- 6.0.16 (D): nháy đúp BN chờ khám → đối chiếu giờ bắt đầu khám với HIS ----------
    const BD_KEY = 'soica.v6.batdau';
    const BD_LAN = [800, 2000, 4000, 7000, 11000, 15000];   // các lần đọc lại HIS sau khi nháy đúp (ms)
    const BD_LECH = 2 * 60 * 1000;                          // giờ HIS lệch lúc nháy đúp quá 2 phút → báo vàng
    const batDau = new Map();   // tn → { tn, ten, luc, dang, start }
    const laNgoaiTru = () => { let u = location.href; try { u = decodeURIComponent(u); } catch (e) {} return !/\/noitru\//i.test(u); };
    function moiDoc(doc, depth, out) {
        if (!doc || depth > 6) return out;
        out.push(doc);
        let ifs = [];
        try { ifs = doc.querySelectorAll('iframe'); } catch (e) {}
        ifs.forEach(f => { try { if (f.contentDocument) moiDoc(f.contentDocument, depth + 1, out); } catch (e) {} });
        return out;
    }
    function dangOTheChoKham() {
        for (const d of moiDoc(document, 0, [])) {
            const t = d.getElementById('tabChoKham');
            if (!t || !isVisible(t)) continue;
            const li = t.closest('li') || t;
            if ([t, li, t.querySelector('a')].some(x => x && (/\b(active|ui-state-active|ui-tabs-active|selected)\b/.test(x.className || '') || x.getAttribute('aria-selected') === 'true'))) return true;
        }
        return false;
    }
    // BN đã bắt đầu khám trên máy này trong ngày (giữ qua F5) – để biết BN liền trước
    function docDsBatDau() {
        try { const o = JSON.parse(localStorage.getItem(BD_KEY) || '{}'); return o.ngay === dayKeyOf(Date.now()) && Array.isArray(o.ds) ? o.ds : []; }
        catch (e) { return []; }
    }
    function ghiDsBatDau(x) {
        const ds = docDsBatDau().filter(y => y.tnId !== x.tnId); ds.push(x);
        try { localStorage.setItem(BD_KEY, JSON.stringify({ ngay: dayKeyOf(Date.now()), ds: ds.slice(-80) })); } catch (e) {}
    }

    function onDocDbl(e, doc, win) {
        if (!settings.bnOn || !settings.bdOn || !laNgoaiTru()) return;
        if (!e.target || !e.target.closest || e.target.closest('#v5-root')) return;
        const tr = e.target.closest('tr.jqgrow, tr[role="row"]');
        if (!tr) return;
        const { tnId, name, thoiGianBd } = extractRowInfo(tr, win);
        if (!tnId) return;
        const tt = trangThaiKham(tnId);
        if (!(tt === 'cho' || (!tt && dangOTheChoKham()))) return;   // chỉ BN đang chờ khám
        const cu = batDau.get(String(tnId));
        if (cu && cu.dang) return;
        const g = gridMetaByTn.get(String(tnId));
        if (g) g.thoiGianBd = '';   // giờ trên dòng chờ khám là giờ cũ, không dùng làm giờ bắt đầu
        const truoc = [thoiGianBd, String(bn.tn) === String(tnId) && bn.baseMoc ? bn.baseMoc.startRaw : ''].filter(Boolean);
        xuLyBatDau({ tn: String(tnId), ten: name || 'Bệnh nhân', luc: Date.now(), truoc, dang: true, start: null });
    }

    async function xuLyBatDau(o) {
        const key = o.tn;
        batDau.set(key, o);
        let m = null, docDuoc = false;
        try {
            for (const ms of BD_LAN) {
                const cho = o.luc + ms - Date.now();
                if (cho > 0) await sleep(cho);
                if (batDau.get(key) !== o) return;
                const moc = await bnDocMoc(key, true);
                if (!moc.ev2 && !moc.info) continue;
                docDuoc = true;
                m = bnTinhMoc(key, moc);
                // đúng giờ vừa nháy đúp thì nhận ngay; còn lệch nhiều thì chờ HIS ghi xong rồi mới kết luận
                if (m.start && Math.abs(m.start.ms - o.luc) <= BD_LECH) break;
            }
        } finally { o.dang = false; }
        if (batDau.get(key) !== o) return;
        const nhayDup = 'nháy đúp lúc ' + bnGio(o.luc) + ' (giờ máy tính)';
        if (!docDuoc) { bnToast(`${o.ten} – chưa đọc được giờ bắt đầu khám từ HIS (mạng hoặc phiên đăng nhập).`, nhayDup, key, { muc: 'vang', tag: 'bd|' + key, tuDong: 20000 }); return; }
        if (!m || !m.start) {
            bnToast(`${o.ten} – HIS chưa ghi giờ bắt đầu khám sau 15 giây. Xem BN đã sang Đang khám chưa, nếu chưa thì nháy đúp lại.`, nhayDup, key, { muc: 'vang', tag: 'bd|' + key });
            bnDatTrangThai(`${o.ten}: HIS chưa ghi giờ bắt đầu khám`);
            return;
        }
        o.start = m.start;
        bnGhiTomTat(key, o.ten, m);
        const g = gridMetaByTn.get(key) || {};
        ghiDsBatDau({ tnId: key, name: o.ten, startMs: m.start.ms, startRaw: m.start.raw, startHasSec: m.start.hasSec, doctor: m.doctor || '', khamBenhId: g.khamBenhId || '', phongId: g.phongId || '' });
        if (String(bn.tn) === key) {
            bn.baseMoc = { startRaw: m.start.raw, endRaw: m.end ? m.end.raw : (bn.baseMoc || {}).endRaw || '' };
            soGio.tn = key; soGio.start = m.start; soGio.luc = Date.now();
        }
        const lech = Math.abs(m.start.ms - o.luc) > BD_LECH;
        bnToast(lech ? `${o.ten} – giờ bắt đầu khám trên HIS là ${m.start.raw}, lệch ${fmtDelta(m.start.ms - o.luc)} so với lúc nháy đúp. Cần xem lại.`
                     : `${o.ten} – bắt đầu khám ${bnGio(m.start.ms)} (HIS)`,
            nhayDup, key, { muc: lech ? 'vang' : 'xanh', tag: 'bd|' + key, tuDong: lech ? 0 : 6000 });
        let so = 0;
        try { so = await xetBnTruoc(key); } catch (e) {}
        bnLuuDaBao();
        const cc = cacheByTn.get(key); if (cc) cc.itemsAt = 0;
        if (viewTn === key && !inflight.has(key)) inspectCase(key, true, true, { ngam: isCacheReady(cc) });
        bnDatTrangThai(`${o.ten}: bắt đầu khám ${m.start.raw} – ${so ? so + ' cảnh báo' : 'không có cảnh báo'}`);
    }

    // BN liền trước (cùng BS, hoặc BN vừa bắt đầu trước đó trên máy này): đọc lại giờ kết thúc từ HIS rồi so
    async function xetBnTruoc(key) {
        const me = caseSummaries.get(key);
        if (!me) return 0;
        const ung = new Map(), khacBS = (s) => !!(s.doctor && me.doctor && s.doctor !== me.doctor);
        for (const s of docDsBatDau()) if (s.tnId !== key && s.startMs <= me.startMs && dayKeyOf(s.startMs) === me.dayKey && !khacBS(s)) ung.set(s.tnId, s);
        for (const s of caseSummaries.values()) if (s.tnId !== key && s.dayKey === me.dayKey && s.startMs <= me.startMs && ((me.doctor && s.doctor === me.doctor) || (ung.has(s.tnId) && !khacBS(s)))) ung.set(s.tnId, Object.assign({}, ung.get(s.tnId), s));
        let tr = null;
        for (const s of ung.values()) if (!tr || s.startMs > tr.startMs) tr = s;
        if (!tr) return 0;
        const ten = me.name || 'Bệnh nhân', tenTr = tr.name || 'chưa rõ tên', phu = `BN trước: ${tenTr} bắt đầu ${tr.startRaw} · phát hiện qua: nháy đúp`;
        let so = 0;
        if (settings.ruleBnGap) {
            const gap = me.startMs - tr.startMs, thieu = settings.thrBnGap * 1000 - gap, k = key + '|ln|' + me.startMs + '|' + tr.tnId;
            if (thieu > 0 && !coTheDat({ hasSec: me.startHasSec !== false }, thieu) && !bn.daBao.has(k)) {
                bn.daBao.add(k); so++;
                bnToast(`⚠ ${ten} – bắt đầu khám chỉ cách BN liền trước ${fmtSec(gap / 1000)} (ngưỡng ${fmtSec(settings.thrBnGap)}). Giờ hợp lệ: từ ${bnGio(tr.startMs + settings.thrBnGap * 1000)}.`, phu, key);
            }
        }
        if (settings.ruleOverlap || settings.ruleChuaKT) {
            saveGridMeta(tr.tnId, { khamBenhId: tr.khamBenhId, phongId: tr.phongId });
            const moc = await bnDocMoc(tr.tnId, true);
            if (moc.ev2 || moc.info) {
                const pm = bnTinhMoc(tr.tnId, moc), k = key + '|cc|' + me.startMs + '|' + tr.tnId;
                if (pm.start) bnGhiTomTat(tr.tnId, tenTr, pm);
                if (!bn.daBao.has(k)) {
                    if (pm.end && settings.ruleOverlap && pm.end.ms > me.startMs && !coTheDat({ hasSec: me.startHasSec !== false }, pm.end.ms - me.startMs)) {
                        bn.daBao.add(k); so++;
                        bnToast(`⚠ ${ten} – bắt đầu khám lúc ${bnGio(me.startMs)} khi BN trước chưa kết thúc (kết thúc ${bnGio(pm.end.ms)}).`, phu, key);
                    } else if (!pm.end && settings.ruleChuaKT) {
                        bn.daBao.add(k); so++;
                        bnToast(`⚠ ${ten} – bắt đầu khám khi BN trước (${tenTr}) chưa kết thúc khám.`, phu, key);
                    }
                }
            }
        }
        return so;
    }

    // ---------- 6.0.16 (B): so ô giờ trong popup với giờ bắt đầu khám, trước khi lưu (không chặn, không sửa giờ) ----------
    const SO_GIO = [
        { loai: 'cls', id: 'txtTGCHIDINH', viec: 'Chỉ định CLS', rule: 'ruleCls', thr: 'thrCls' },
        { loai: 'thuoc', id: 'txtTHOI_GIAN', viec: 'Kê đơn', rule: 'ruleThuoc', thr: 'thrThuoc' },
        { loai: 'kt', id: 'txtTHOIGIANRAVIEN', viec: 'Kết thúc khám', rule: 'ruleEnd', thr: 'thrEnd' }
    ];
    const NUT_LUU = '#btnKyCa, #btnSaveCA, #btnSave, [id^="btnLuu"], [id^="btnKySo"]';
    const soGio = { tn: '', start: null, luc: 0, dang: false, mo: false, danh: new Map() };   // danh: ô giờ → { kieu, nhan, vien }
    const soGioBat = () => settings.bnOn && settings.soTruoc && laNgoaiTru();

    function oGioDangMo() {
        const out = [];
        for (const d of moiDoc(document, 0, [])) for (const sp of SO_GIO) {
            const el = d.getElementById(sp.id);
            if (el && el.tagName === 'INPUT' && bnLaHien(el)) out.push({ sp, el });
        }
        return out;
    }
    // Popup mở cho dòng đang chọn trên lưới; dòng đó khác BN vừa bấm thì theo dòng đang chọn
    function dongBoDongChon() {
        for (const d of moiDoc(document, 0, [])) {
            const g = d.getElementById('grdDSBenhNhan');
            const ds = g ? g.querySelectorAll('tr.jqgrow[aria-selected="true"], tr.jqgrow.ui-state-highlight') : [];
            if (ds.length !== 1) continue;
            const { tnId, name } = extractRowInfo(ds[0], d.defaultView);
            if (tnId && String(tnId) !== String(bn.tn)) bnChonBN(tnId, name);
            return;
        }
    }
    async function docMocSoGio() {
        const tn = String(bn.tn || '');
        if (soGio.tn !== tn) { soGio.tn = tn; soGio.start = null; soGio.luc = 0; }
        if (!tn || soGio.dang || (soGio.start && Date.now() - soGio.luc < 60000) || (!soGio.start && Date.now() - soGio.luc < 8000)) return;
        soGio.dang = true; soGio.luc = Date.now();
        try {
            const m = bnTinhMoc(tn, await bnDocMoc(tn, true));
            if (soGio.tn === tn && m.start) soGio.start = m.start;
        } catch (e) {} finally { soGio.dang = false; }
    }
    function xetOGio(sp, el) {
        const gt = String(el.value || '').trim();
        if (!gt || !settings[sp.rule] || !bn.tn || soGio.tn !== String(bn.tn)) return null;
        const t = parseHisTime(gt);
        if (!t || !t.hasTime) return null;
        const bd = soGio.start;
        if (!bd) return soGio.dang ? null : { muc: 'chua', chu: 'Chưa có giờ bắt đầu khám – chưa đối chiếu được' };
        const thr = Number(settings[sp.thr]) || 0, diff = (t.ms - bd.ms) / 1000, tu = 'Hợp lệ từ ' + bnGio(bd.ms + thr * 1000);
        if (diff >= thr) return { muc: 'ok', t };
        const mota = diff < 0 ? `Sớm hơn giờ bắt đầu khám (${bnGio(bd.ms)})` : `Sớm quá, chỉ cách ${fmtSec(diff)}`;
        return { muc: coTheDat(t, (thr - diff) * 1000) ? 'vang' : 'do', chu: `${mota}. ${tu}`, mota, tu, t };
    }
    const MAU_GIO = { do: ['#dc2626', '#b91c1c'], vang: ['#f59e0b', '#92400e'], chua: ['', '#475569'] };
    function boDanh(el) {
        const d = soGio.danh.get(el);
        if (!d) return;
        soGio.danh.delete(el);
        try { d.nhan.remove(); } catch (e) {}
        try { el.style.outline = d.vien; } catch (e) {}
    }
    function danhDau(el, r) {
        let d = soGio.danh.get(el);
        const [vien, nen] = MAU_GIO[r.muc];
        if (!d) {
            const nhan = el.ownerDocument.createElement('div');
            nhan.className = 'ktl-sogio';
            d = { nhan, vien: el.style.outline, khoa: '' };
            soGio.danh.set(el, d);
            (el.ownerDocument.body || el.ownerDocument.documentElement).appendChild(nhan);
        }
        const q = el.getBoundingClientRect(), w = el.ownerDocument.defaultView, duoi = q.bottom + 26 <= w.innerHeight;
        const khoa = [r.muc, r.chu, Math.round(q.left), Math.round(q.top), duoi].join('|');
        if (khoa === d.khoa) return;   // không đổi thì không đụng vào trang
        d.khoa = khoa;
        el.style.outline = vien ? '2px solid ' + vien : d.vien;
        d.nhan.textContent = (r.muc === 'chua' ? '' : '⚠ ') + r.chu;
        d.nhan.style.cssText = `position:fixed;z-index:99990;pointer-events:none;left:${Math.max(2, Math.round(Math.min(q.left, w.innerWidth - 330)))}px;top:${Math.round(duoi ? q.bottom + 3 : q.top - 24)}px;max-width:320px;background:${nen};color:#fff;border-radius:4px;padding:2px 7px;font:600 12px/1.35 system-ui,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.3);`;
    }
    function nhipSoGio() {
        const mo = soGioBat() ? oGioDangMo() : [];
        for (const el of [...soGio.danh.keys()]) if (!mo.some(x => x.el === el)) boDanh(el);
        if (!mo.length) { soGio.mo = false; return; }
        if (!soGio.mo) { soGio.mo = true; dongBoDongChon(); }
        docMocSoGio();
        for (const { sp, el } of mo) {
            const r = xetOGio(sp, el);
            if (!r || r.muc === 'ok') { boDanh(el); if (r) bnDongTag('luu|' + bn.tn + '|' + sp.loai); }   // đã sửa đúng giờ → tắt thông báo lúc bấm Lưu
            else danhDau(el, r);
        }
    }
    function soGioKhiLuu(e, doc) {
        if (!soGioBat() || !e.target || !e.target.closest || !e.target.closest(NUT_LUU)) return;
        for (const sp of SO_GIO) {
            const el = doc.getElementById(sp.id);
            if (!el || !bnLaHien(el)) continue;
            const r = xetOGio(sp, el);
            if (r && r.muc === 'do') bnToast(`⚠ ${bn.ten || 'Bệnh nhân'} – ${sp.viec} lúc ${bnGio(r.t.ms)}: ${r.mota.charAt(0).toLowerCase() + r.mota.slice(1)}. ${r.tu}.`,
                'Vừa bấm Lưu khi giờ còn sai – HIS có thể đã lưu, mở lại phiếu để sửa giờ', bn.tn, { tag: 'luu|' + bn.tn + '|' + sp.loai });
        }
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
        if (batch.running || quet.chay || isLoading || inflight.size || rawBusy) return;   // đang bận thì để lần sau
        ngayHienTai = d;
        const giu = new Set([lastResult ? String(lastResult.tnId) : '', String(bn.tn || '')].filter(Boolean));
        const loc = (map) => { for (const k of [...map.keys()]) if (!giu.has(String(k))) map.delete(k); };
        [cacheByTn, extraActorsCache, rowRawByTn, gridMetaByTn].forEach(loc);
        caseSummaries.clear(); batDau.clear();
        batch.results = []; batch.list = []; batch.done = 0; batch.finishedAt = ''; batch.gridWarn = ''; batch.filterPerson = ''; batch.tongKet = false; batch.dungLoi = false;
        quet.sig.clear(); quet.daBiet.clear(); quet.coMoi = 0; quet.hang = null; dungChung.clear();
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
    setInterval(() => { if (!document.hidden) { try { nhipSoGio(); } catch (e) {} } }, 1000);   // 6.0.16
    setInterval(() => { nhipQuet().catch(e => { quet.chay = false; quet.hang = null; quet.lanToi = Date.now() + 60000; datMsgQuet('Lỗi: ' + (e.message || e)); }); const q = document.getElementById('v5-quetst'); if (q) q.textContent = quetTxt(); }, 5000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) henQuetKhung(); });
    setInterval(() => { try { donBoNhoNgayMoi(); } catch (e) {} }, 60000);
})();
