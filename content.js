(function () {
    'use strict';
    console.log('[Douban Movie Heatmap] Script injected on', location.href);

    try {

    // 1. Extract the profile UID from the current URL
    const match = location.pathname.match(/^\/people\/([^/]+)/);
    if (!match) {
        console.log('[Douban Movie Heatmap] Not a profile page, skipping');
        return;
    }
    const uid = match[1];
    const STORAGE_KEY = `douban_movie_heatmap_${uid}`;

    // 2. Create and inject the heatmap container
    const profileNode = document.querySelector('#db-usr-profile') || document.querySelector('.article');
    if (!profileNode) {
        console.warn('[Douban Movie Heatmap] Could not find #db-usr-profile / .article container');
        return;
    }

    const container = document.createElement('div');
    container.id = 'db-movie-heatmap-box';
    container.style.cssText = 'margin: 20px 0; padding: 14px 16px; border: 1px solid #e5e5e5; border-radius: 6px; background: #fff;';
    container.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <span style="font-size:14px; font-weight:bold; color:#007722;">Viewing Heatmap · <span id="hm-year-label">Recent Year</span></span>
            <div style="display:flex; gap:8px; align-items:center;">
                <span id="hm-status" style="font-size:12px; color:#888;"></span>
                <select id="hm-year-select" style="font-size:12px; padding:2px 4px;"></select>
                <button id="hm-sync-btn" style="font-size:12px; padding:2px 8px; cursor:pointer; background:#eef9eb; border:1px solid #b8e2b0; color:#2b7a1f; border-radius:3px;">Sync Records</button>
            </div>
        </div>
        <div id="hm-graph-wrap" style="overflow-x:auto; padding-bottom:4px;"></div>
        <div id="hm-detail-bar" style="margin-top:8px; font-size:12px; color:#666; min-height:18px;">Hover over a cell to view the movies watched on that day</div>
    `;
    profileNode.insertAdjacentElement('afterend', container);
    console.log('[Douban Movie Heatmap] Container inserted', container);

    const statusEl = container.querySelector('#hm-status');
    const graphWrap = container.querySelector('#hm-graph-wrap');
    const detailBar = container.querySelector('#hm-detail-bar');
    const yearSelect = container.querySelector('#hm-year-select');
    const syncBtn = container.querySelector('#hm-sync-btn');

    // 3. Extension storage and background fetch wrappers
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[ch]));

    function getCached() {
        return new Promise((resolve) => {
            chrome.storage.local.get(STORAGE_KEY, (result) => {
                const records = result[STORAGE_KEY];
                resolve(Array.isArray(records) ? records : []);
            });
        });
    }

    function setCached(records) {
        return new Promise((resolve) => {
            chrome.storage.local.set({ [STORAGE_KEY]: records }, resolve);
        });
    }

    function requestCollectPage(url) {
        return new Promise((resolve, reject) => {
            chrome.runtime.sendMessage({ type: 'FETCH_COLLECT_PAGE', url }, (response) => {
                if (chrome.runtime.lastError) {
                    reject(new Error(chrome.runtime.lastError.message));
                    return;
                }
                if (!response || !response.ok) {
                    reject(new Error(response && response.error ? response.error : 'Request failed'));
                    return;
                }
                resolve(response.html);
            });
        });
    }

    async function fetchCollectPage(start) {
        const url = `https://movie.douban.com/people/${uid}/collect?start=${start}&sort=time&rating=all&filter=all&mode=grid&type=all`;
        const html = await requestCollectPage(url);
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const items = Array.from(doc.querySelectorAll('.grid-view .item')).map((el) => {
            const linkEl = el.querySelector('.title a');
            const url = linkEl ? linkEl.href : '';
            const idMatch = url.match(/subject\/(\d+)/);
            const title = linkEl
                ? (linkEl.querySelector('em')?.textContent || linkEl.textContent).trim().split('/')[0].trim()
                : 'Unknown title';
            const date = el.querySelector('.date')?.textContent.trim() || '';
            const ratingClass = Array.from(el.querySelectorAll('span')).find((s) => /^rating\d-t$/.test(s.className))?.className || '';
            const rating = ratingClass ? Number(ratingClass.match(/\d/)[0]) : 0;
            return { id: idMatch ? idMatch[1] : title + date, title, date, rating, url };
        });
        const hasNext = Boolean(doc.querySelector('.paginator .next a'));
        return { items, hasNext };
    }

    // 4. Incremental / full sync logic
    let isSyncing = false;
    async function syncRecords(incrementalOnly = false) {
        if (isSyncing) return;
        isSyncing = true;
        syncBtn.disabled = true;

        try {
            const cached = await getCached();
            const map = new Map(cached.map((item) => [`${item.id}_${item.date}`, item]));
            let start = 0;
            let added = 0;

            while (true) {
                statusEl.textContent = `Fetching page ${start / 15 + 1}...`;
                const { items, hasNext } = await fetchCollectPage(start);
                if (!items.length) break;

                let hitCached = false;
                for (const item of items) {
                    const key = `${item.id}_${item.date}`;
                    if (map.has(key)) {
                        hitCached = true;
                    } else {
                        map.set(key, item);
                        added++;
                    }
                }

                // Stop immediately in incremental mode once a cached entry is found
                if (incrementalOnly && hitCached) break;
                if (!hasNext) break;

                start += 15;
                await sleep(1500 + Math.random() * 800); // Random delay to avoid rate limiting
            }

            const merged = Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
            await setCached(merged);
            statusEl.textContent = added > 0
                ? `Added ${added} new record(s) (${merged.length} total)`
                : `Up to date (${merged.length} total)`;
            await refreshUI();
        } catch (err) {
            statusEl.textContent = `Sync interrupted: ${err.message}`;
        } finally {
            isSyncing = false;
            syncBtn.disabled = false;
        }
    }

    // 5. Render the SVG heatmap
    function renderHeatmap(records, selectedYear) {
        const countByDate = {};
        records.forEach((r) => {
            if (!r.date) return;
            if (!countByDate[r.date]) countByDate[r.date] = [];
            countByDate[r.date].push(r);
        });

        // Compute the date range (recent year or a specific calendar year)
        let endDate = selectedYear === 'recent' ? new Date() : new Date(`${selectedYear}-12-31T00:00:00`);
        let startDate = selectedYear === 'recent'
            ? new Date(endDate.getFullYear() - 1, endDate.getMonth(), endDate.getDate())
            : new Date(`${selectedYear}-01-01T00:00:00`);

        // Align the start date to Sunday
        startDate.setDate(startDate.getDate() - startDate.getDay());

        const cellSize = 11;
        const gap = 3;
        const step = cellSize + gap;
        const colors = ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'];

        let col = 0;
        let lastCol = 0;
        let rects = '';
        const cur = new Date(startDate);

        while (cur <= endDate) {
            const row = cur.getDay();
            lastCol = col;
            const yyyy = cur.getFullYear();
            const mm = String(cur.getMonth() + 1).padStart(2, '0');
            const dd = String(cur.getDate()).padStart(2, '0');
            const dateStr = `${yyyy}-${mm}-${dd}`;

            const dayItems = countByDate[dateStr] || [];
            const count = dayItems.length;
            const level = count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count === 3 ? 3 : 4;

            rects += `<rect x="${col * step}" y="${row * step}" width="${cellSize}" height="${cellSize}" rx="2" fill="${colors[level]}" data-date="${dateStr}" style="cursor:pointer;"></rect>`;

            if (row === 6) col++;
            cur.setDate(cur.getDate() + 1);
        }

        const svgWidth = (lastCol + 1) * step;
        const svgHeight = 7 * step;
        graphWrap.innerHTML = `<svg width="${svgWidth}" height="${svgHeight}" style="display:block;">${rects}</svg>`;

        // Bind hover interactions
        graphWrap.querySelectorAll('rect').forEach((rect) => {
            rect.addEventListener('mouseenter', () => {
                const d = rect.getAttribute('data-date');
                const list = countByDate[d] || [];
                if (!list.length) {
                    detailBar.textContent = `${d}: No viewing records`;
                } else {
                    const names = list.map((i) => `"${escapeHtml(i.title)}"${i.rating ? ` (${i.rating}★)` : ''}`).join(', ');
                    detailBar.innerHTML = `<strong>${d}</strong> (${list.length} title${list.length > 1 ? 's' : ''}): ${names}`;
                }
            });
        });
    }

    async function refreshUI() {
        const records = await getCached();
        const years = Array.from(new Set(records.map((r) => r.date?.slice(0, 4)).filter(Boolean))).sort((a, b) => b - a);
        const currentVal = yearSelect.value || 'recent';

        yearSelect.innerHTML = `<option value="recent">Recent Year</option>` + years.map((y) => `<option value="${y}">${y}</option>`).join('');
        yearSelect.value = years.includes(currentVal) || currentVal === 'recent' ? currentVal : 'recent';

        renderHeatmap(records, yearSelect.value);
    }

    yearSelect.addEventListener('change', async () => {
        container.querySelector('#hm-year-label').textContent = yearSelect.value === 'recent' ? 'Recent Year' : yearSelect.value;
        renderHeatmap(await getCached(), yearSelect.value);
    });

    syncBtn.addEventListener('click', () => syncRecords(false));

    // Render immediately; if cache exists, run a silent incremental sync
    (async () => {
        const initialRecords = await getCached();
        await refreshUI();
        if (initialRecords.length > 0) {
            syncRecords(true);
        } else {
            statusEl.textContent = 'First run: click "Sync Records" to fetch your history.';
        }
    })();
    } catch (err) {
        console.error('[Douban Movie Heatmap] Runtime error', err);
        const tip = document.createElement('div');
        tip.id = 'db-movie-heatmap-error';
        tip.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#fff3cd;color:#856404;padding:8px 12px;font-size:13px;border-bottom:1px solid #ffeeba;';
        tip.textContent = 'Douban Movie Heatmap error: ' + (err && err.message ? err.message : err);
        if (document.body) document.body.appendChild(tip);
    }
})();
