// ==UserScript==
// @name         HIS - Soi Ca Bệnh (VPI01T001.11 + .21)
// @namespace    https://github.com/anhdungbvlg-dot/ANHDUNG
// @version      5.9.0
// @description  Bấm trực tiếp vào tên bệnh nhân trên danh sách (jqGrid, kể cả iframe) tự lấy TIEPNHANID, kiểm tra 3 mốc trọng tâm (Kê đơn thuốc, Duyệt viện phí/KT, Ra viện/Kết thúc), hiển thị tên người duyệt (NGUOIDUYET) ngay bên dưới mục 5. Duyệt viện phí / KT. Giờ Quyết toán đưa xuống cuối chỉ để tham khảo.
// @author       Anh Dũng
// @match        *://bvbacgiang.vncare.vn/vnpthis/*
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function () {
    'use strict';
    if (window.top !== window.self) return;

    let lastUuid = '';
    let lastTiepNhanId = '';
    let lastJsonUrl = '';
    let lastPagingUrl = '';
    let lastPagingMethod = 'POST';
    let lastResult = null;
    let statusMsg = '';
    let historyList = [];
    let panelOpen = false;
    let isLoading = false;
    let autoInspectTimer = null;
    let activeWinName = '';

    const cacheByTn = new Map();
    const attachedDocs = new WeakSet();

    function getCache(tnId) {
        if (!cacheByTn.has(tnId)) {
            cacheByTn.set(tnId, { tnId, info: null, items: null });
        }
        return cacheByTn.get(tnId);
    }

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

    function escHtml(s) {
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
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

    function pushHistory(result) {
        if (!result || !result.tnId) return;
        historyList = historyList.filter(x => x.tnId !== result.tnId);
        historyList.unshift({
            tnId: result.tnId,
            name: result.info?.TENBENHNHAN || 'Chưa rõ tên',
            maBn: result.info?.MABENHNHAN || '',
            errCount: result.errors.length,
            at: result.checkedAt
        });
        if (historyList.length > 10) historyList.pop();
    }

    function extractRowInfo(tr, win) {
        if (!tr) return { tnId: '', name: '' };
        let tnId = '';
        let name = '';

        const tds = tr.querySelectorAll('td[aria-describedby]');
        for (const td of tds) {
            const desc = (td.getAttribute('aria-describedby') || '').toUpperCase();
            const txt = (td.getAttribute('title') || td.textContent || '').trim();
            if (!tnId && desc.endsWith('TIEPNHANID') && /^\d{4,}$/.test(txt)) {
                tnId = txt;
            }
            if (!name && (desc.endsWith('TENBENHNHAN') || desc.endsWith('TEN_BN') || desc.endsWith('HOTEN')) && txt && txt !== '-') {
                name = txt;
            }
        }

        if (!tnId || !name) {
            try {
                const $ = (win && (win.jQuery || win.$)) || window.jQuery || window.$;
                const table = tr.closest('table.ui-jqgrid-btable');
                if ($ && table && tr.id) {
                    const rowData = $(table).jqGrid('getRowData', tr.id);
                    if (rowData) {
                        if (!tnId) {
                            const v = getCI(rowData, ['TIEPNHANID']);
                            if (/^\d{4,}$/.test(v)) tnId = v;
                        }
                        if (!name) {
                            name = getCI(rowData, ['TENBENHNHAN', 'TEN_BN', 'HOTEN']);
                        }
                    }
                    if (!tnId) {
                        const local = $(table).jqGrid('getLocalRow', tr.id);
                        if (local) {
                            const v = getCI(local, ['TIEPNHANID']);
                            if (/^\d{4,}$/.test(v)) tnId = v;
                            if (!name) name = getCI(local, ['TENBENHNHAN', 'TEN_BN', 'HOTEN']);
                        }
                    }
                }
            } catch (e) {}
        }

        return { tnId, name };
    }

    function onDocClick(e, doc, win) {
        if (e.target && e.target.closest && e.target.closest('#v5-root')) return;
        const tr = e.target && e.target.closest ? e.target.closest('tr.jqgrow, tr[role="row"]') : null;
        if (!tr) return;

        const { tnId, name } = extractRowInfo(tr, win);
        if (!tnId) return;

        lastTiepNhanId = tnId;
        activeWinName = name || '';
        statusMsg = '';
        updateIdInput(true);

        if (autoInspectTimer) clearTimeout(autoInspectTimer);

        const cached = cacheByTn.get(tnId);
        if (cached && cached.info && Array.isArray(cached.items)) {
            isLoading = false;
            lastResult = analyzeCase(tnId, cached.info, cached.items, '');
            pushHistory(lastResult);
            renderPanel();
            return;
        }

        isLoading = true;
        renderPanel();

        autoInspectTimer = setTimeout(() => {
            const c2 = cacheByTn.get(tnId);
            if (c2 && c2.info && Array.isArray(c2.items)) {
                isLoading = false;
                lastResult = analyzeCase(tnId, c2.info, c2.items, '');
                pushHistory(lastResult);
                renderPanel();
            } else {
                inspectCase(tnId, true, true);
            }
        }, 450);
    }

    function attachListenersToDoc(doc, win) {
        if (!doc || attachedDocs.has(doc)) return;
        attachedDocs.add(doc);
        try {
            doc.addEventListener('click', (e) => onDocClick(e, doc, win), true);
        } catch (e) {}
    }

    function hookAllWindows() {
        attachListenersToDoc(document, window);
        const iframes = document.querySelectorAll('iframe');
        iframes.forEach(fr => {
            try {
                const win = fr.contentWindow;
                const doc = fr.contentDocument || (win && win.document);
                if (doc) attachListenersToDoc(doc, win);
                if (win && !win.__hisXhrHooked && win.XMLHttpRequest) {
                    hookXhr(win);
                }
            } catch (e) {}
        });
    }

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
                const rawSrc = str.includes('postData=') ? str : url;
                const m = rawSrc.match(/postData=([^&]+)/);
                if (m) {
                    const j = JSON.parse(decodeURIComponent(m[1]));
                    if (j.uuid) lastUuid = j.uuid;
                    if (Array.isArray(j.options) && j.params?.[0] === 'VPI01T001.21') {
                        const tn = j.options.find(o => o.name === '[0]')?.value;
                        if (tn) {
                            xhr.__hisSp = '21';
                            xhr.__hisTn = String(tn).trim();
                            lastTiepNhanId = xhr.__hisTn;
                        }
                    }
                }
            }
        } catch (e) {}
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
            return origOpen.apply(this, arguments);
        };
        targetWin.XMLHttpRequest.prototype.send = function (body) {
            if (this.__hisUrl && this.__hisUrl.includes('RestService')) {
                sniffRequest(this, this.__hisMethod, this.__hisUrl, body);
                this.addEventListener('load', function () {
                    try {
                        const txt = this.responseText || '';
                        if (this.__hisSp === '11' && txt.startsWith('{')) {
                            const res = JSON.parse(txt);
                            const arr = typeof res.result === 'string'
                                ? JSON.parse(res.result || '[]')
                                : (Array.isArray(res.result) ? res.result : []);
                            if (arr[0]) {
                                if (autoInspectTimer) clearTimeout(autoInspectTimer);
                                const c = getCache(this.__hisTn);
                                c.info = arr[0];
                                lastTiepNhanId = this.__hisTn;
                                isLoading = false;
                                statusMsg = '';
                                lastResult = analyzeCase(
                                    c.tnId,
                                    c.info,
                                    Array.isArray(c.items) ? c.items : [],
                                    Array.isArray(c.items) ? '' : 'Đang chờ dữ liệu chi tiết VPI01T001.21...'
                                );
                                pushHistory(lastResult);
                                updateIdInput(true);
                                renderPanel();
                            }
                        } else if (this.__hisSp === '21' && txt.startsWith('{')) {
                            const res = JSON.parse(txt);
                            const rows = Array.isArray(res.rows) ? res.rows : [];
                            const c = getCache(this.__hisTn);
                            c.items = rows;
                            lastTiepNhanId = this.__hisTn;
                            if (c.info) {
                                isLoading = false;
                                statusMsg = '';
                                lastResult = analyzeCase(c.tnId, c.info, c.items, '');
                                pushHistory(lastResult);
                                updateIdInput(true);
                                renderPanel();
                            }
                        }
                    } catch (e) {}
                });
            }
            return origSend.apply(this, arguments);
        };
    }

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

    function callRestJson(payload) {
        const url = lastJsonUrl || lastPagingUrl || '/vnpthis/RestService';
        return fetch(url, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json; charset=UTF-8',
                'X-Requested-With': 'XMLHttpRequest'
            },
            body: JSON.stringify(payload)
        }).then(r => parseJsonSafe(r, 'VPI01T001.11'));
    }

    async function callRestPaging21(tnId, uuid) {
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
        const buildFormStr = (sidxVal, rowsVal) => {
            const p = new URLSearchParams();
            p.set('postData', JSON.stringify(postDataObj));
            p.set('_search', 'false');
            p.set('nd', String(Date.now()));
            p.set('rows', String(rowsVal));
            p.set('page', '1');
            p.set('sidx', sidxVal);
            p.set('sord', 'asc');
            return p.toString();
        };

        const attempts = [
            { method: 'POST', body: buildFormStr('', 1000) },
            { method: 'GET', qs: buildFormStr('', 1000) },
            { method: 'POST', body: buildFormStr('DOITUONG asc, NHOM_MABHYT asc', 1000) }
        ];
        if (lastPagingMethod === 'GET') {
            attempts.unshift(attempts.splice(1, 1)[0]);
        }

        let lastErr = null;
        for (const a of attempts) {
            try {
                if (a.method === 'GET') {
                    const r = await fetch(`${baseUrl}?${a.qs}`, {
                        method: 'GET',
                        credentials: 'same-origin',
                        headers: { 'X-Requested-With': 'XMLHttpRequest' }
                    });
                    return await parseJsonSafe(r, 'VPI01T001.21');
                } else {
                    const r = await fetch(baseUrl, {
                        method: 'POST',
                        credentials: 'same-origin',
                        headers: {
                            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: a.body
                    });
                    return await parseJsonSafe(r, 'VPI01T001.21');
                }
            } catch (e) {
                lastErr = e;
            }
        }
        throw lastErr || new Error('VPI01T001.21 thất bại');
    }

    async function inspectCase(tiepNhanId, forceFresh = false, silent = false) {
        const tnId = String(tiepNhanId || '').trim();
        if (!tnId) {
            statusMsg = 'Chưa có TIEPNHANID (chỉ gồm số, ví dụ 1619015).';
            renderPanel();
            return;
        }
        if (!/^\d+$/.test(tnId)) {
            statusMsg = 'Mã cần nhập là TIEPNHANID (dãy số), không phải mã BN hoặc tên.';
            renderPanel();
            return;
        }

        const cached = cacheByTn.get(tnId);
        if (!forceFresh && cached && cached.info && Array.isArray(cached.items)) {
            lastTiepNhanId = tnId;
            statusMsg = '';
            lastResult = analyzeCase(tnId, cached.info, cached.items, '');
            pushHistory(lastResult);
            updateIdInput(true);
            renderPanel();
            return;
        }

        const uuid = findUuid();
        if (!uuid) {
            isLoading = false;
            statusMsg = `Đã bắt TIEPNHANID ${tnId}${activeWinName ? ' (' + activeWinName + ')' : ''} nhưng chưa có phiên làm việc (uuid). Hãy bấm tải lại 1 thao tác trên HIS rồi nhấn 🔍 Soi.`;
            renderPanel();
            return;
        }

        isLoading = true;
        statusMsg = '';
        renderPanel();

        try {
            const res11 = await callRestJson({
                func: 'ajaxCALL_SP_O',
                params: ['VPI01T001.11', tnId, 0],
                uuid
            });
            if (res11?.error_code && res11.error_code !== 0) {
                throw new Error(res11.error_msg || 'Lỗi gọi VPI01T001.11');
            }
            const infoList = typeof res11?.result === 'string'
                ? JSON.parse(res11.result || '[]')
                : (Array.isArray(res11?.result) ? res11.result : []);
            const info = infoList[0] || null;
            if (!info) throw new Error(`Không tìm thấy dữ liệu cho TIEPNHANID = ${tnId}`);

            let items = [];
            let warning21 = '';
            try {
                const res21 = await callRestPaging21(tnId, uuid);
                items = Array.isArray(res21?.rows) ? res21.rows : [];
            } catch (err21) {
                warning21 = err21?.message || String(err21);
            }

            const c = getCache(tnId);
            c.info = info;
            if (items.length || !Array.isArray(c.items)) c.items = items;

            lastTiepNhanId = tnId;
            lastResult = analyzeCase(tnId, c.info, c.items || [], warning21);
            pushHistory(lastResult);
            updateIdInput(true);
        } catch (err) {
            statusMsg = 'Lỗi soi ca: ' + (err?.message || err);
        } finally {
            isLoading = false;
            renderPanel();
        }
    }

    function clearCurrent() {
        lastResult = null;
        lastTiepNhanId = '';
        activeWinName = '';
        statusMsg = '';
        const inp = document.getElementById('v5-tnid');
        if (inp) inp.value = '';
        renderPanel();
    }

    function analyzeCase(tnId, info, items, warning21) {
        const kbItems = items.filter(isKbRow);
        const thuocItems = items.filter(isThuocRow);
        const clsItems = items.filter(x => !isKbRow(x) && !isThuocRow(x));

        const earliest = arr => {
            const times = arr.map(x => {
                const raw = getCI(x, ['NGAYMAUBENHPHAM', 'NGAYKE', 'NGAYTAO']);
                return { x, raw, t: parseHisTime(raw) };
            }).filter(o => o.raw);
            times.sort((a, b) => (a.t?.ms ?? 9e15) - (b.t?.ms ?? 9e15));
            return times[0] || null;
        };

        const kbFirst = earliest(kbItems);
        const clsFirst = earliest(clsItems);
        const thuocFirst = earliest(thuocItems);

        const rawTiepNhan = getCI(info, ['NGAYTIEPNHAN', 'NGAYVAO']);
        const rawDuyetVP = getCI(info, ['NGAYDUYET_VP', 'NGAYDUYET']);
        const rawRaVien = getCI(info, ['NGAYRAVIEN', 'NGAY_RA_VIEN']);
        const rawQuyetToan = getCI(info, ['NGAYQUYETTOAN', 'NGAY_QUYET_TOAN']);
        const nguoiDuyet = getCI(info, ['NGUOIDUYET', 'NGUOIDUYET_VP', 'NGUOI_DUYET']);

        // Quyết toán được đưa xuống cuối và đánh dấu isRef = true (chỉ để tham khảo, không so sánh)
        const milestones = [
            { key: 'tiepnhan', label: '1. Tiếp nhận', field: 'NGAYTIEPNHAN', raw: rawTiepNhan, t: parseHisTime(rawTiepNhan), important: false, isRef: false },
            { key: 'kb', label: '2. Phiếu khám (KB)', field: 'NGAYMAUBENHPHAM', raw: kbFirst ? kbFirst.raw : '', t: kbFirst ? kbFirst.t : null, important: false, isRef: false },
            { key: 'cls', label: '3. Chỉ định CLS / DV', field: 'NGAYMAUBENHPHAM', raw: clsFirst ? clsFirst.raw : '', t: clsFirst ? clsFirst.t : null, important: false, isRef: false },
            { key: 'thuoc', label: '4. Kê đơn thuốc', field: 'NGAYMAUBENHPHAM', raw: thuocFirst ? thuocFirst.raw : '', t: thuocFirst ? thuocFirst.t : null, important: true, isRef: false },
            { key: 'duyet_vp', label: '5. Duyệt viện phí / KT', field: 'NGAYDUYET_VP', raw: rawDuyetVP, t: parseHisTime(rawDuyetVP), important: true, isRef: false, actor: nguoiDuyet, actorLabel: 'Người duyệt' },
            { key: 'ravien', label: '6. Ra viện / Kết thúc', field: 'NGAYRAVIEN', raw: rawRaVien, t: parseHisTime(rawRaVien), important: true, isRef: false },
            { key: 'quyettoan', label: 'Quyết toán (tham khảo)', field: 'NGAYQUYETTOAN', raw: rawQuyetToan, t: parseHisTime(rawQuyetToan), important: false, isRef: true }
        ];

        let prev = null;
        milestones.forEach(m => {
            m.delta = '—';
            m.isErr = false;
            if (m.isRef) {
                m.delta = 'Tham khảo';
                return;
            }
            if (m.t && prev) {
                const diff = m.t.ms - prev.t.ms;
                m.delta = fmtDelta(diff);
                if (diff < 0) m.isErr = true;
            }
            if (m.t) prev = m;
        });

        const byKey = Object.fromEntries(milestones.map(m => [m.key, m]));
        const errors = [];
        const checkPair = (kA, kB, msg) => {
            const a = byKey[kA], b = byKey[kB];
            if (a?.t && b?.t && a.t.ms > b.t.ms) {
                a.isErr = true;
                b.isErr = true;
                errors.push(`${msg}: ${a.field} (${a.raw}) > ${b.field} (${b.raw})`);
            }
        };

        checkPair('tiepnhan', 'kb', 'Tiếp nhận sau giờ khám');
        checkPair('kb', 'cls', 'Phiếu khám sau chỉ định CLS');
        checkPair('kb', 'thuoc', 'Phiếu khám sau giờ kê đơn thuốc');
        checkPair('cls', 'duyet_vp', 'Chỉ định CLS sau duyệt VP');
        checkPair('thuoc', 'duyet_vp', 'Kê đơn thuốc sau duyệt VP');
        checkPair('ravien', 'duyet_vp', 'Ra viện sau duyệt VP / KT');

        return {
            tnId, info, nguoiDuyet, milestones, errors,
            kbItems, thuocItems, clsItems, warning21,
            checkedAt: new Date().toLocaleTimeString('vi-VN')
        };
    }

    function buildReportText(r) {
        const i = r.info;
        const lines = [
            `BÁO CÁO SOI CA BỆNH HIS (VPI01T001.11 + .21)`,
            `BN: ${i.TENBENHNHAN || ''} (${i.MABENHNHAN || ''}) | TIEPNHANID: ${r.tnId}`,
            `Phòng: ${i.ORG_NAME_P || ''} | Chẩn đoán: ${i.BENHCHINH || ''}${i.BENHPHU ? '; ' + i.BENHPHU : ''}`,
            ``,
            `--- MỐC TRỌNG TÂM ---`,
            ...r.milestones.filter(m => m.important).map(m => `${m.label} (${m.field}): ${m.raw || '—'}${m.actor ? ` | ${m.actorLabel || 'Người thực hiện'}: ${m.actor}` : ''}`),
            ``,
            `--- TẤT CẢ MỐC THỜI GIAN ---`,
            ...r.milestones.map(m => {
                if (m.isRef) return `[THAM KHẢO] ${m.label}: ${m.raw || '—'}`;
                const st = !m.raw ? '[THIẾU]' : (m.isErr ? '[LỖI]' : '[ĐẠT]');
                return `${st} ${m.label}: ${m.raw || '—'}${m.actor ? ` (${m.actorLabel || 'Người thực hiện'}: ${m.actor})` : ''} | Lệch: ${m.delta}`;
            })
        ];
        if (r.errors.length) {
            lines.push('', '--- CẢNH BÁO LỆCH GIỜ ---');
            r.errors.forEach((e, idx) => lines.push(`${idx + 1}. ${e}`));
        }
        return lines.join('\n');
    }

    function downloadFile(content, filename, type) {
        const blob = new Blob([content], { type });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    }

    function exportCSV(r) {
        const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const rows = [['LOAI', 'TEN_MUC', 'THOI_GIAN', 'TRUONG_GOC', 'SO_LUONG', 'DVT', 'CHENH_LECH', 'TRANG_THAI']];
        rows.push(['THONG_TIN', 'Người duyệt', r.nguoiDuyet || '', 'NGUOIDUYET', '', '', '', '']);
        r.milestones.forEach(m => {
            const tt = m.isRef ? 'Tham khảo' : (!m.raw ? 'Thiếu' : (m.isErr ? 'Lỗi' : 'Đạt'));
            rows.push(['MOC_GIO', m.label, m.raw, m.field, '', '', m.delta, tt]);
        });
        r.thuocItems.forEach(x => {
            rows.push(['THUOC', x.TENDICHVU || '', getCI(x, ['NGAYMAUBENHPHAM']), 'NGAYMAUBENHPHAM', x.SOLUONG || '', x.DVT || '', '', '']);
        });
        r.clsItems.forEach(x => {
            rows.push(['CLS_DV', x.TENDICHVU || '', getCI(x, ['NGAYMAUBENHPHAM']), 'NGAYMAUBENHPHAM', x.SOLUONG || '', x.DVT || '', '', '']);
        });
        downloadFile('\uFEFF' + rows.map(line => line.map(esc).join(',')).join('\n'), `soica_${r.tnId}.csv`, 'text/csv;charset=utf-8;');
    }

    function updateIdInput(force = false) {
        const inp = document.getElementById('v5-tnid');
        if (!inp) return;
        if (force || (!inp.matches(':focus') && lastTiepNhanId)) {
            inp.value = lastTiepNhanId;
        }
    }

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
            #v5-panel {
                position: fixed; right: 14px; bottom: 56px; z-index: 999999;
                width: 470px; max-width: calc(100vw - 24px); max-height: 84vh;
                background: #fff; color: #0f172a; border: 1px solid #cbd5e1;
                border-radius: 10px; box-shadow: 0 12px 32px rgba(0,0,0,.25);
                font: 12px system-ui, sans-serif; display: none; flex-direction: column; overflow: hidden;
            }
            #v5-panel.open { display: flex; }
            .v5-hd {
                background: #0f172a; color: #fff; padding: 8px 11px;
                display: flex; justify-content: space-between; align-items: center; font-weight: 700;
            }
            .v5-search {
                display: flex; gap: 5px; padding: 7px 9px; background: #f8fafc; border-bottom: 1px solid #e2e8f0;
            }
            .v5-search input {
                flex: 1; border: 1px solid #cbd5e1; border-radius: 6px; padding: 5px 8px; font: 12px system-ui, sans-serif;
            }
            .v5-search button {
                border: none; border-radius: 6px; padding: 5px 9px; font: 700 11px system-ui, sans-serif;
                cursor: pointer; background: #0284c7; color: #fff; white-space: nowrap;
            }
            .v5-search button.clr { background: #fee2e2; color: #b91c1c; }
            .v5-bn {
                background: #f0f9ff; border-bottom: 1px solid #bae6fd; padding: 7px 10px; font-size: 11px;
            }
            .v5-bn b { color: #0c4a6e; font-size: 12px; }
            .v5-status {
                background: #fef2f2; border-bottom: 1px solid #fecaca; color: #991b1b;
                padding: 6px 10px; font-size: 11px; word-break: break-word;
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
            .v5-keycard .k-fld { font-size: 9px; color: #64748b; }
            .v5-warn {
                background: #fffbeb; border-bottom: 1px solid #fde68a; color: #92400e;
                padding: 5px 10px; font-size: 11px; word-break: break-word;
            }
            .v5-actions {
                display: flex; gap: 5px; padding: 6px 9px; border-bottom: 1px solid #e2e8f0; background: #fff; flex-wrap: wrap;
            }
            .v5-actions button {
                border: 1px solid #cbd5e1; background: #fff; color: #0f172a; border-radius: 6px;
                padding: 4px 8px; font: 600 11px system-ui, sans-serif; cursor: pointer;
            }
            .v5-body { padding: 8px 10px; overflow-y: auto; flex: 1; }
            .v5-tbl { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 8px; }
            .v5-tbl th, .v5-tbl td { border: 1px solid #e2e8f0; padding: 5px; text-align: left; vertical-align: top; }
            .v5-tbl th { background: #f1f5f9; font-weight: 700; font-size: 10px; }
            .v5-tbl tr.imp td { background: #fffbeb; }
            .v5-tbl tr.ref td { background: #f8fafc; color: #64748b; }
            .v5-tbl tr.err td { background: #fee2e2; color: #991b1b; font-weight: 600; }
            .v5-badge { display: inline-block; padding: 1px 5px; border-radius: 4px; font-size: 10px; font-weight: 700; white-space: nowrap; }
            .v5-badge.ok { background: #dcfce7; color: #166534; }
            .v5-badge.miss { background: #f1f5f9; color: #64748b; }
            .v5-badge.ref { background: #e2e8f0; color: #475569; }
            .v5-badge.err { background: #dc2626; color: #fff; }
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
        `;
        document.head.appendChild(style);

        const root = document.createElement('div');
        root.id = 'v5-root';
        root.innerHTML = `
            <div id="v5-panel">
                <div class="v5-hd">
                    <span>Soi Ca Bệnh v5.9</span>
                    <button id="v5-close" style="background:none;border:none;color:#fff;font-size:15px;cursor:pointer;">✕</button>
                </div>
                <div class="v5-search">
                    <input id="v5-tnid" type="text" placeholder="Tự lấy TIEPNHANID (vd: 1619015)..." value="${escHtml(lastTiepNhanId)}">
                    <button id="v5-clr" class="clr" title="Xóa ca đang hiển thị">Xóa</button>
                    <button id="v5-go">🔍 Soi</button>
                </div>
                <div id="v5-content"></div>
            </div>
            <button id="v5-fab">🕵️ Soi ca (v5.9)</button>
        `;
        document.body.appendChild(root);

        const toggle = () => {
            panelOpen = !panelOpen;
            document.getElementById('v5-panel').classList.toggle('open', panelOpen);
            if (panelOpen) {
                updateIdInput();
                renderPanel();
            }
        };
        document.getElementById('v5-fab').onclick = toggle;
        document.getElementById('v5-close').onclick = toggle;
        document.getElementById('v5-clr').onclick = clearCurrent;
        document.getElementById('v5-go').onclick = () => {
            const val = document.getElementById('v5-tnid').value.trim() || lastTiepNhanId;
            inspectCase(val, true, false);
        };
        document.getElementById('v5-tnid').onkeydown = e => {
            if (e.key === 'Enter') document.getElementById('v5-go').click();
        };
    }

    function renderPanel() {
        const fab = document.getElementById('v5-fab');
        if (fab) {
            if (isLoading) {
                fab.classList.remove('has-err');
                fab.textContent = `⏳ ${activeWinName || lastTiepNhanId || 'Đang tải...'}`;
            } else if (lastResult) {
                const ec = lastResult.errors.length;
                fab.classList.toggle('has-err', ec > 0);
                fab.textContent = ec > 0 ? `🚨 ${lastResult.tnId} (${ec} lỗi)` : `✅ ${lastResult.tnId}`;
            } else {
                fab.classList.remove('has-err');
                fab.textContent = '🕵️ Soi ca (v5.9)';
            }
        }
        const box = document.getElementById('v5-content');
        if (!box) return;

        const statusHtml = statusMsg ? `<div class="v5-status">⚠️ ${escHtml(statusMsg)}</div>` : '';

        if (isLoading) {
            const label = activeWinName ? `${activeWinName} (${lastTiepNhanId})` : `TIEPNHANID ${lastTiepNhanId}`;
            box.innerHTML = `${statusHtml}<div style="padding:18px;text-align:center;color:#0284c7;font-weight:600;">Đang chuyển sang & tải dữ liệu:<br><b>${escHtml(label)}</b>...</div>`;
            return;
        }
        if (!lastResult) {
            const histEmpty = historyList.length
                ? `<div style="padding:8px 10px;"><b style="font-size:11px;">Lịch sử soi gần đây:</b>${historyList.map(h => `<button class="v5-hist-btn" data-tn="${escHtml(h.tnId)}"><span><b>${escHtml(h.name)}</b> (${escHtml(h.tnId)})</span><span>${h.errCount ? `🚨 ${h.errCount}` : '✅'} ${escHtml(h.at)}</span></button>`).join('')}</div>`
                : '';
            box.innerHTML = `${statusHtml}<div style="padding:16px;text-align:center;color:#64748b;font-size:11px;">Bấm trực tiếp vào <b>tên bệnh nhân</b> trên danh sách HIS — bảng sẽ tự lấy <b>TIEPNHANID</b> và kiểm tra ngay.</div>${histEmpty}`;
            box.querySelectorAll('.v5-hist-btn').forEach(btn => {
                btn.onclick = () => inspectCase(btn.dataset.tn, false, false);
            });
            return;
        }

        const r = lastResult;
        const i = r.info;
        const byKey = Object.fromEntries(r.milestones.map(m => [m.key, m]));
        const keyCards = [byKey.thuoc, byKey.duyet_vp, byKey.ravien].map(m => `
            <div class="v5-keycard ${m.isErr ? 'err' : ''}">
                <div class="k-lbl">${escHtml(m.label)}</div>
                <div class="k-val">${escHtml(m.raw || '—')}</div>
                <div class="k-fld">${escHtml(m.field)}</div>
                ${m.actor ? `<div style="font-size:10px;color:#0f172a;margin-top:2px;">${escHtml(m.actorLabel || 'Người thực hiện')}: <b>${escHtml(m.actor)}</b></div>` : ''}
            </div>
        `).join('');

        const rowsHtml = r.milestones.map(m => {
            const badge = m.isRef
                ? `<span class="v5-badge ref">TK</span>`
                : (!m.raw
                    ? `<span class="v5-badge miss">Thiếu</span>`
                    : (m.isErr ? `<span class="v5-badge err">Lỗi</span>` : `<span class="v5-badge ok">Đạt</span>`));
            const trCls = m.isRef ? 'ref' : (m.isErr ? 'err' : (m.important ? 'imp' : ''));
            return `<tr class="${trCls}">
                <td>${m.important ? '<b>★ ' + escHtml(m.label) + '</b>' : escHtml(m.label)}${m.actor ? `<div style="font-size:10px;color:#0f172a;margin-top:2px;font-weight:400;">${escHtml(m.actorLabel || 'Người thực hiện')}: <b>${escHtml(m.actor)}</b></div>` : ''}</td>
                <td><b>${escHtml(m.raw || '—')}</b><div style="font-size:10px;color:#475569;">${escHtml(m.field)}</div></td>
                <td style="white-space:nowrap;">${escHtml(m.delta)}</td>
                <td style="text-align:center;">${badge}</td>
            </tr>`;
        }).join('');

        const warnHtml = r.warning21
            ? `<div class="v5-warn">⚠️ Chi tiết thuốc/CLS: ${escHtml(r.warning21)}</div>`
            : '';

        const thuocHtml = r.thuocItems.length
            ? r.thuocItems.map(x => `<div class="v5-item"><b>${escHtml(x.TENDICHVU)}</b> (${escHtml(x.SOLUONG)} ${escHtml(x.DVT)})<div style="font-size:10px;color:#475569;">Kê: <b>${escHtml(getCI(x, ['NGAYMAUBENHPHAM']) || '—')}</b> • Phiếu: ${escHtml(x.SOPHIEU || '')}</div></div>`).join('')
            : '<div style="color:#64748b;padding:4px 0;">Không có thuốc.</div>';

        const clsHtml = r.clsItems.length
            ? r.clsItems.map(x => `<div class="v5-item"><b>${escHtml(x.TENDICHVU)}</b> (${escHtml(x.SOLUONG)} ${escHtml(x.DVT)})<div style="font-size:10px;color:#475569;">Chỉ định: <b>${escHtml(getCI(x, ['NGAYMAUBENHPHAM']) || '—')}</b> • ${escHtml(x.TENKHOANMUC || '')}</div></div>`).join('')
            : '<div style="color:#64748b;padding:4px 0;">Không có CLS / dịch vụ khác.</div>';

        const histHtml = historyList.map(h =>
            `<button class="v5-hist-btn" data-tn="${escHtml(h.tnId)}"><span><b>${escHtml(h.name)}</b> • TN: ${escHtml(h.tnId)}</span><span>${h.errCount ? `🚨 ${h.errCount} lỗi` : '✅ Đạt'} • ${escHtml(h.at)}</span></button>`
        ).join('');

        const errHtml = r.errors.length
            ? `<div class="v5-err-box"><b>⚠️ Phát hiện ${r.errors.length} lỗi lệch giờ:</b>${r.errors.map((e, idx) => `<div>${idx + 1}. ${escHtml(e)}</div>`).join('')}</div>`
            : `<div style="background:#dcfce7;border:1px solid #86efac;border-radius:6px;padding:6px 8px;color:#166534;font-size:11px;font-weight:600;margin-top:6px;">✅ Không phát hiện mốc giờ nào ngược thứ tự.</div>`;

        box.innerHTML = `
            ${statusHtml}
            <div class="v5-bn">
                <b>${escHtml(i.TENBENHNHAN || '')}</b> (${escHtml(i.MABENHNHAN || '')}) • TN: <b>${escHtml(r.tnId)}</b>
                <div style="margin-top:2px;color:#334155;">${escHtml(i.ORG_NAME_P || '')} • CĐ: ${escHtml(i.BENHCHINH || '')}${i.BENHPHU ? '; ' + escHtml(i.BENHPHU) : ''}</div>
            </div>
            <div class="v5-keygrid">${keyCards}</div>
            ${warnHtml}
            <div class="v5-actions">
                <button id="v5-copy">📋 Copy</button>
                <button id="v5-csv">📥 CSV</button>
                <button id="v5-json">📄 JSON</button>
                <button id="v5-reload">↻ Tải lại ca này</button>
            </div>
            <div class="v5-body">
                <table class="v5-tbl">
                    <thead><tr><th>Mốc</th><th>Thời gian</th><th>Lệch</th><th style="text-align:center;">TT</th></tr></thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
                <details class="v5-det" open>
                    <summary>💊 Thuốc đã kê (${r.thuocItems.length})</summary>
                    <div class="v5-list">${thuocHtml}</div>
                </details>
                <details class="v5-det">
                    <summary>🧪 CLS / Dịch vụ khác (${r.clsItems.length})</summary>
                    <div class="v5-list">${clsHtml}</div>
                </details>
                <details class="v5-det">
                    <summary>🕘 Lịch sử đã soi (${historyList.length})</summary>
                    <div class="v5-list">${histHtml}</div>
                </details>
                ${errHtml}
            </div>
        `;

        document.getElementById('v5-copy').onclick = () => {
            navigator.clipboard?.writeText(buildReportText(r)).then(() => alert('Đã copy báo cáo!'));
        };
        document.getElementById('v5-csv').onclick = () => exportCSV(r);
        document.getElementById('v5-json').onclick = () => downloadFile(JSON.stringify(r, null, 2), `soica_${r.tnId}.json`, 'application/json');
        document.getElementById('v5-reload').onclick = () => inspectCase(r.tnId, true, false);
        box.querySelectorAll('.v5-hist-btn').forEach(btn => {
            btn.onclick = () => inspectCase(btn.dataset.tn, false, false);
        });
    }

    hookXhr(window);
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            buildUI();
            hookAllWindows();
        });
    } else {
        buildUI();
        hookAllWindows();
    }
    setInterval(hookAllWindows, 2000);
})();
