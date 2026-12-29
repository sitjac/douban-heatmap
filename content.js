(function () {
    'use strict';
    console.log('[Douban Heatmap] Script injected on', location.href);

    try {

    // 1. Extract the profile UID from the current URL
    const match = location.pathname.match(/^\/people\/([^/]+)/);
    if (!match) {
        console.log('[Douban Heatmap] Not a profile page, skipping');
        return;
    }
    const uid = match[1];
    const STORAGE_KEY = `douban_movie_heatmap_${uid}`;
    const TOTAL_KEY = `douban_movie_heatmap_total_${uid}`;
    const LAYOUT_KEY = `douban_movie_heatmap_layout_${uid}`;

    const TYPE_LABELS = {
        movie: '影视',
        book: '读书',
        music: '音乐'
    };

    const STATUS_LABELS = {
        movie: { wish: '想看', do: '在看', collect: '看过' },
        book: { wish: '想读', do: '在读', collect: '读过' },
        music: { wish: '想听', do: '在听', collect: '听过' }
    };

    const TYPE_ORDER = ['movie', 'book', 'music'];

    // Light to dark shades for each media type
    const MEDIA_COLORS = {
        movie: ['#b7dcff', '#5aa9ff', '#1f6feb'],
        book: ['#b6ecc2', '#4cc36a', '#1f8f45'],
        music: ['#ffd0b0', '#ff9a5c', '#e8621c']
    };

    const CATEGORIES = [
        { type: 'movie', status: 'collect' },
        { type: 'movie', status: 'do' },
        { type: 'movie', status: 'wish' },
        { type: 'book', status: 'collect' },
        { type: 'book', status: 'do' },
        { type: 'book', status: 'wish' },
        { type: 'music', status: 'collect' },
        { type: 'music', status: 'do' },
        { type: 'music', status: 'wish' }
    ];

    // 2. Create and inject the heatmap container
    const profileNode = document.querySelector('#db-usr-profile') || document.querySelector('.article');
    if (!profileNode) {
        console.warn('[Douban Heatmap] Could not find #db-usr-profile / .article container');
        return;
    }

    const container = document.createElement('div');
    container.id = 'db-movie-heatmap-box';
    container.style.cssText = 'margin: 20px 0; padding: 14px 16px; border: 1px solid #e5e5e5; border-radius: 6px; background: #fff;';
    container.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
            <div style="display:flex; align-items:center; gap:6px;">
                <span id="hm-drag-handle" draggable="true" title="拖动调整模块位置" style="cursor:move; color:#bbb; font-size:14px; line-height:1; user-select:none; padding:0 2px;">⠿</span>
                <span style="font-size:15px; font-weight:bold; color:#222;">书影音记录</span>
                <span id="hm-year-label" style="font-size:12px; color:#888;">近一年</span>
                <button id="hm-info-toggle" title="查看说明" style="width:18px; height:18px; line-height:16px; padding:0; border-radius:50%; border:1px solid #ccc; background:#fff; color:#888; font-size:12px; cursor:pointer;">?</button>
            </div>
            <div id="hm-controls" style="display:flex; flex-wrap:wrap; gap:6px; align-items:center; justify-content:flex-end; margin-left:auto;">
                <select id="hm-type-select" style="font-size:12px; padding:2px 4px;">
                    <option value="all">全部类型</option>
                    <option value="movie">影视</option>
                    <option value="book">读书</option>
                    <option value="music">音乐</option>
                </select>
                <select id="hm-status-select" style="font-size:12px; padding:2px 4px;">
                    <option value="all">全部状态</option>
                    <option value="wish">想看/想读/想听</option>
                    <option value="do">在看/在读/在听</option>
                    <option value="collect">看过/读过/听过</option>
                </select>
                <select id="hm-year-select" style="font-size:12px; padding:2px 4px;"></select>
                <button id="hm-sync-btn" style="font-size:12px; padding:2px 8px; cursor:pointer; background:#eef9eb; border:1px solid #b8e2b0; color:#2b7a1f; border-radius:3px;">同步记录</button>
            </div>
        </div>
        <div id="hm-sync-row" style="margin-bottom:10px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                <span id="hm-status" style="font-size:12px; color:#888;"></span>
                <span id="hm-progress-text" style="font-size:12px; color:#888; margin-left:auto; text-align:right;"></span>
            </div>
            <div id="hm-progress-track" style="display:none; height:4px; margin-top:5px; background:#f0f0f0; border-radius:2px; overflow:hidden;">
                <div id="hm-progress-fill" style="height:100%; width:0%; background:#4cc36a; transition:width .2s;"></div>
            </div>
        </div>
        <div id="hm-graph-wrap" style="padding-bottom:4px;"></div>
        <div id="hm-detail-bar" style="margin-top:8px; padding:4px 6px; font-size:12px; color:#666; min-height:18px; line-height:1.6; background:#fafafa; border-radius:4px;">将鼠标悬停在格子上查看当天记录</div>
        <div id="hm-info-panel" style="margin-top:10px; padding-top:10px; border-top:1px solid #f0f0f0;">
            <div style="font-size:12px; color:#666; line-height:1.6;">你在豆瓣每一天的书影音记录。每一次想、在、过的标记，都会点亮当天的小格子，记录越多，颜色越深。</div>
            <div id="hm-legend" style="display:flex; flex-wrap:wrap; gap:20px; margin-top:10px;"></div>
        </div>
    `;
    profileNode.insertAdjacentElement('afterend', container);
    console.log('[Douban Heatmap] Container inserted', container);

    const statusEl = container.querySelector('#hm-status');
    const progressTextEl = container.querySelector('#hm-progress-text');
    const progressTrack = container.querySelector('#hm-progress-track');
    const progressFill = container.querySelector('#hm-progress-fill');
    const graphWrap = container.querySelector('#hm-graph-wrap');
    const detailBar = container.querySelector('#hm-detail-bar');
    const yearSelect = container.querySelector('#hm-year-select');
    const typeSelect = container.querySelector('#hm-type-select');
    const statusSelect = container.querySelector('#hm-status-select');
    const syncBtn = container.querySelector('#hm-sync-btn');
    const infoToggle = container.querySelector('#hm-info-toggle');
    const infoPanel = container.querySelector('#hm-info-panel');
    const legendEl = container.querySelector('#hm-legend');
    const dragHandle = container.querySelector('#hm-drag-handle');

    function renderLegend() {
        legendEl.innerHTML = TYPE_ORDER.map((type) => {
            const colors = MEDIA_COLORS[type];
            const swatches = [colors[2], colors[1], colors[0]].map((color) =>
                `<span style="display:inline-block; width:18px; height:10px; border-radius:2px; background:${color};"></span>`
            ).join('');
            return `
                <div>
                    <div style="font-size:12px; color:#666; margin-bottom:4px;">${TYPE_LABELS[type]}</div>
                    <div style="display:flex; gap:2px;">${swatches}</div>
                    <div style="display:flex; justify-content:space-between; font-size:11px; color:#999; margin-top:2px;"><span>多</span><span>少</span></div>
                </div>
            `;
        }).join('');
    }
    renderLegend();

    // 3. Extension storage and background fetch wrappers
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[ch]));

    function normalizeRecord(record) {
        return {
            ...record,
            type: record.type || 'movie',
            status: record.status || 'collect'
        };
    }

    function recordKey(item) {
        return `${item.type}_${item.status}_${item.id}_${item.date}`;
    }

    function getCached() {
        return new Promise((resolve) => {
            chrome.storage.local.get(STORAGE_KEY, (result) => {
                const records = result[STORAGE_KEY];
                resolve(Array.isArray(records) ? records.map(normalizeRecord) : []);
            });
        });
    }

    function setCached(records) {
        return new Promise((resolve) => {
            chrome.storage.local.set({ [STORAGE_KEY]: records }, resolve);
        });
    }

    function getStoredTotal() {
        return new Promise((resolve) => {
            chrome.storage.local.get(TOTAL_KEY, (result) => {
                resolve(Number(result[TOTAL_KEY]) || 0);
            });
        });
    }

    function setStoredTotal(total) {
        return new Promise((resolve) => {
            chrome.storage.local.set({ [TOTAL_KEY]: total }, resolve);
        });
    }

    function getStoredLayout() {
        return new Promise((resolve) => {
            chrome.storage.local.get(LAYOUT_KEY, (result) => {
                resolve(result[LAYOUT_KEY] || null);
            });
        });
    }

    function setStoredLayout(layout) {
        return new Promise((resolve) => {
            chrome.storage.local.set({ [LAYOUT_KEY]: layout }, resolve);
        });
    }

    // 6. Module drag-and-drop layout, following Douban's module sorting pattern
    function getLayoutModules() {
        const article = container.parentNode;
        if (!article) return [];
        return Array.from(article.children).filter((el) =>
            el !== container && el.tagName === 'DIV' && el.id
        );
    }

    function findInsertBeforeNode(clientY) {
        const modules = getLayoutModules();
        for (const mod of modules) {
            const rect = mod.getBoundingClientRect();
            if (clientY < rect.top + rect.height / 2) {
                return mod;
            }
        }
        const last = modules[modules.length - 1];
        return last ? last.nextElementSibling : null;
    }

    async function restoreLayout() {
        const layout = await getStoredLayout();
        const article = container.parentNode;
        if (!article || !layout) return;

        if (layout.beforeId) {
            const before = document.getElementById(layout.beforeId);
            if (before && before.parentNode === article && before !== container) {
                article.insertBefore(container, before);
                return;
            }
        }
        if (typeof layout.index === 'number') {
            const children = Array.from(article.children).filter((el) => el !== container);
            const ref = children[layout.index] || null;
            article.insertBefore(container, ref);
        }
    }

    async function saveLayout() {
        const article = container.parentNode;
        if (!article) return;
        const next = container.nextElementSibling;
        const beforeId = next && next.id ? next.id : '';
        const index = Array.from(article.children).indexOf(container);
        await setStoredLayout({ beforeId, index });
    }

    function setupDragLayout() {
        const article = container.parentNode;
        if (!article) return;

        const placeholder = document.createElement('div');
        placeholder.className = 'db-movie-heatmap-placeholder';
        placeholder.style.cssText = 'display:none; height:48px; margin:8px 0; border:2px dashed #b8e2b0; border-radius:6px; background:#f7fdf5; box-sizing:border-box;';

        let dragging = false;

        function cleanupDrag() {
            dragging = false;
            placeholder.remove();
            container.style.opacity = '';
        }

        dragHandle.addEventListener('dragstart', (e) => {
            dragging = true;
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', 'db-movie-heatmap');
            container.style.opacity = '0.4';
            placeholder.style.display = 'none';
        });

        article.addEventListener('dragover', (e) => {
            if (!dragging) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            const ref = findInsertBeforeNode(e.clientY);
            placeholder.style.display = 'block';
            if (ref !== placeholder) {
                if (ref && ref.parentNode === article) {
                    article.insertBefore(placeholder, ref);
                } else {
                    article.appendChild(placeholder);
                }
            }
        });

        article.addEventListener('dragleave', (e) => {
            if (!dragging) return;
            if (!e.relatedTarget || !article.contains(e.relatedTarget)) {
                placeholder.style.display = 'none';
            }
        });

        article.addEventListener('drop', (e) => {
            if (!dragging) return;
            e.preventDefault();
            if (placeholder.parentNode === article) {
                article.insertBefore(container, placeholder);
            }
            placeholder.remove();
            container.style.opacity = '';
            saveLayout();
            cleanupDrag();
        });

        dragHandle.addEventListener('dragend', () => {
            cleanupDrag();
        });
    }

    setupDragLayout();

    let knownTotal = 0;

    function renderProgress(processed, total, showBar) {
        if (total > 0) {
            const percent = Math.max(0, Math.min(100, Math.round((processed / total) * 100)));
            progressTextEl.textContent = `已同步 ${processed} / 共 ${total} 条（${percent}%）`;
            progressTrack.style.display = showBar ? 'block' : 'none';
            progressFill.style.width = `${percent}%`;
        } else {
            progressTextEl.textContent = `已同步 ${processed} 条`;
            progressTrack.style.display = 'none';
            progressFill.style.width = '0%';
        }
    }

    async function persistMap(map) {
        const merged = Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
        await setCached(merged);
        return merged;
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

    function parseCollectPage(html, type, status) {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const nodes = doc.querySelectorAll('.grid-view .item, .subject-item');
        const items = Array.from(nodes).map((el) => {
            const linkEl = el.querySelector('.title a') || el.querySelector('.info h2 a') || el.querySelector('.info a');
            const url = linkEl ? linkEl.href : '';
            const idMatch = url.match(/subject\/(\d+)/);

            let title = '未知条目';
            if (linkEl) {
                const titleAttr = linkEl.getAttribute('title');
                const emEl = linkEl.querySelector('em');
                if (titleAttr) {
                    title = titleAttr.trim();
                } else if (emEl) {
                    title = emEl.textContent.trim();
                } else {
                    title = linkEl.textContent.trim().split('/')[0].trim();
                }
            }

            const dateText = el.querySelector('.date')?.textContent || '';
            const dateMatch = dateText.match(/\d{4}-\d{2}-\d{2}/);
            const date = dateMatch ? dateMatch[0] : '';
            const ratingClass = Array.from(el.querySelectorAll('span')).find((s) => /^rating\d-t$/.test(s.className))?.className || '';
            const rating = ratingClass ? Number(ratingClass.match(/\d/)[0]) : 0;
            return {
                id: idMatch ? idMatch[1] : title + date,
                title,
                date,
                rating,
                url,
                type,
                status
            };
        });
        const hasNext = Boolean(doc.querySelector('.paginator .next a'));
        const titleMatch = doc.title.match(/\((\d+)\)\s*$/);
        const total = titleMatch ? Number(titleMatch[1]) : 0;
        const thisPageEl = doc.querySelector('.paginator .thispage');
        let totalPages = 0;
        if (thisPageEl) {
            const dataTotal = Number(thisPageEl.getAttribute('data-total-page'));
            if (dataTotal > 0) {
                totalPages = dataTotal;
            } else {
                const startNums = Array.from(doc.querySelectorAll('.paginator a[href*="start="]'))
                    .map((a) => {
                        const m = (a.getAttribute('href') || '').match(/[?&]start=(\d+)/);
                        return m ? Number(m[1]) : 0;
                    })
                    .filter((n) => n > 0);
                if (startNums.length) {
                    totalPages = Math.floor(Math.max(...startNums) / 15) + 1;
                } else {
                    totalPages = nodes.length ? 1 : 0;
                }
            }
        } else {
            totalPages = nodes.length ? 1 : 0;
        }
        return { items, hasNext, total, totalPages };
    }

    async function fetchCollectPage(category, start) {
        const { type, status } = category;
        const url = `https://${type}.douban.com/people/${uid}/${status}?start=${start}&sort=time&rating=all&filter=all&mode=grid&type=all`;
        const html = await requestCollectPage(url);
        return parseCollectPage(html, type, status);
    }

    // 4. Incremental / full sync logic
    let isSyncing = false;
    let activeMap = null;

    async function syncRecords(incrementalOnly = false) {
        if (isSyncing) return;
        isSyncing = true;
        syncBtn.disabled = true;
        let added = 0;
        let totalCount = knownTotal;

        try {
            const cached = await getCached();
            const map = new Map(cached.map((item) => [recordKey(item), item]));
            activeMap = map;

            // First pass: fetch page 1 of every list to learn total counts
            const firstPages = [];
            let fetchedTotal = 0;
            for (let ci = 0; ci < CATEGORIES.length; ci++) {
                const category = CATEGORIES[ci];
                const { type, status } = category;
                statusEl.textContent = `正在获取分类信息 ${TYPE_LABELS[type]} · ${STATUS_LABELS[type][status]}（${ci + 1}/${CATEGORIES.length}）...`;
                renderProgress(map.size, knownTotal, false);
                const page = await fetchCollectPage(category, 0);
                firstPages.push(page);
                fetchedTotal += page.total;
                if (ci < CATEGORIES.length - 1) {
                    await sleep(900 + Math.random() * 400);
                }
            }
            totalCount = fetchedTotal;
            knownTotal = totalCount;
            await setStoredTotal(totalCount);

            // Second pass: process pages, reusing page 1 results
            for (let ci = 0; ci < CATEGORIES.length; ci++) {
                const category = CATEGORIES[ci];
                const { type, status } = category;
                const totalPages = firstPages[ci].totalPages || 1;
                let pageData = firstPages[ci];
                let start = 0;
                let pageNumber = 1;

                while (true) {
                    statusEl.textContent = `正在同步 ${TYPE_LABELS[type]} · ${STATUS_LABELS[type][status]}（${ci + 1}/${CATEGORIES.length}）第 ${pageNumber}/${Math.max(totalPages, pageNumber)} 页`;
                    renderProgress(map.size, totalCount, true);

                    const items = pageData.items;
                    if (!items.length) break;

                    let hitCached = false;
                    for (const item of items) {
                        const key = recordKey(item);
                        if (map.has(key)) {
                            hitCached = true;
                        } else {
                            map.set(key, item);
                            added++;
                        }
                    }
                    renderProgress(map.size, totalCount, true);

                    // Stop immediately in incremental mode once a cached entry is found
                    if (incrementalOnly && hitCached) break;
                    if (!pageData.hasNext) break;

                    statusEl.textContent = `正在同步 ${TYPE_LABELS[type]} · ${STATUS_LABELS[type][status]}（${ci + 1}/${CATEGORIES.length}）第 ${pageNumber + 1}/${Math.max(totalPages, pageNumber + 1)} 页`;
                    renderProgress(map.size, totalCount, true);
                    await sleep(1500 + Math.random() * 800); // Random delay to avoid rate limiting
                    start += 15;
                    pageNumber++;
                    pageData = await fetchCollectPage(category, start);
                }

                await persistMap(map);
                if (ci < CATEGORIES.length - 1) {
                    await sleep(500 + Math.random() * 400);
                }
            }

            const merged = await persistMap(map);
            statusEl.textContent = added > 0
                ? `新增 ${added} 条（共 ${merged.length} 条）`
                : `已是最新（共 ${merged.length} 条）`;
            renderProgress(merged.length, totalCount, false);
            await refreshUI();
        } catch (err) {
            if (activeMap) {
                try { await persistMap(activeMap); } catch (e) { /* Ignore persistence errors during recovery */ }
            }
            statusEl.textContent = `同步中断：${err.message}`;
            renderProgress(activeMap ? activeMap.size : 0, totalCount || knownTotal, false);
            try { await refreshUI(); } catch (e) { /* Ignore UI refresh errors during recovery */ }
        } finally {
            isSyncing = false;
            activeMap = null;
            syncBtn.disabled = false;
        }
    }

    // 5. Render the SVG heatmap
    function renderHeatmap(records, selectedYear, selectedType, selectedStatus) {
        const filtered = records.filter((r) =>
            (selectedType === 'all' || r.type === selectedType) &&
            (selectedStatus === 'all' || r.status === selectedStatus)
        );

        const countByDate = {};
        filtered.forEach((r) => {
            if (!r.date) return;
            if (!countByDate[r.date]) countByDate[r.date] = [];
            countByDate[r.date].push(r);
        });

        // Compute the date range (recent year or a specific calendar year)
        const endDate = selectedYear === 'recent' ? new Date() : new Date(`${selectedYear}-12-31T00:00:00`);
        const startDate = selectedYear === 'recent'
            ? new Date(endDate.getFullYear() - 1, endDate.getMonth(), endDate.getDate())
            : new Date(`${selectedYear}-01-01T00:00:00`);

        // Align the start date to Sunday
        startDate.setDate(startDate.getDate() - startDate.getDay());

        // Pre-compute dates so we can size cells to fit the container width
        const dates = [];
        const cur = new Date(startDate);
        while (cur <= endDate) {
            const yyyy = cur.getFullYear();
            const mm = String(cur.getMonth() + 1).padStart(2, '0');
            const dd = String(cur.getDate()).padStart(2, '0');
            dates.push({
                dateStr: `${yyyy}-${mm}-${dd}`,
                row: cur.getDay()
            });
            cur.setDate(cur.getDate() + 1);
        }

        const totalCols = Math.max(1, Math.ceil(dates.length / 7));
        const availableWidth = graphWrap.clientWidth || Math.max(240, container.clientWidth - 32);

        // Fit all weeks into the available width (no horizontal scrollbar)
        let gap = 3;
        let cellSize = Math.floor((availableWidth - gap * (totalCols - 1)) / totalCols);
        if (cellSize < 6) {
            gap = 2;
            cellSize = Math.floor((availableWidth - gap * (totalCols - 1)) / totalCols);
        }
        cellSize = Math.max(3, Math.min(cellSize, 14));
        const step = cellSize + gap;
        const topPad = 18;

        let rects = '';
        dates.forEach(({ dateStr, row }, index) => {
            const col = Math.floor(index / 7);
            const dayItems = countByDate[dateStr] || [];
            const x = col * step;
            const y = topPad + row * step;

            if (!dayItems.length) {
                rects += `<g class="hm-cell" data-date="${dateStr}" style="cursor:pointer;"><rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="2" fill="#ebedf0"></rect><rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" fill="transparent"></rect></g>`;
            } else {
                const counts = {};
                dayItems.forEach((item) => {
                    counts[item.type] = (counts[item.type] || 0) + 1;
                });
                const presentTypes = TYPE_ORDER.filter((type) => counts[type]);
                const segmentCount = presentTypes.length;
                const segmentGap = segmentCount > 1 ? 1 : 0;
                const segmentHeight = (cellSize - segmentGap * (segmentCount - 1)) / segmentCount;
                let inner = '';
                presentTypes.forEach((type, idx) => {
                    const count = counts[type];
                    const level = count === 1 ? 0 : count === 2 ? 1 : 2;
                    const fill = MEDIA_COLORS[type][level];
                    const segmentY = y + idx * (segmentHeight + segmentGap);
                    const rx = segmentCount === 1 ? 2 : (segmentCount === 2 ? 1.5 : 1);
                    inner += `<rect x="${x}" y="${segmentY}" width="${cellSize}" height="${segmentHeight}" rx="${rx}" fill="${fill}"></rect>`;
                });
                rects += `<g class="hm-cell" data-date="${dateStr}" style="cursor:pointer;">${inner}<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" fill="transparent"></rect></g>`;
            }
        });

        const svgWidth = totalCols * step - gap;
        const svgHeight = topPad + 7 * step;

        // Month labels above the columns, skipping labels that would overlap
        let monthLabels = '';
        let lastLabelEnd = -10;
        const estimateTextWidth = (text) => Array.from(text).reduce((sum, ch) => sum + (ch.charCodeAt(0) > 255 ? 10 : 5.8), 0);
        const monthDate = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
        while (monthDate <= endDate) {
            if (monthDate >= startDate) {
                const colIndex = Math.round((monthDate - startDate) / (7 * 24 * 60 * 60 * 1000));
                const label = monthDate.getMonth() === 0
                    ? `${monthDate.getFullYear()}年1月`
                    : `${monthDate.getMonth() + 1}月`;
                const labelX = colIndex * step;
                if (labelX >= lastLabelEnd + 6) {
                    const labelWidth = estimateTextWidth(label);
                    const x = labelX + labelWidth > svgWidth ? svgWidth - labelWidth : labelX;
                    monthLabels += `<text x="${Math.max(0, x)}" y="11" font-size="10" fill="#999">${label}</text>`;
                    lastLabelEnd = labelX + labelWidth;
                }
            }
            monthDate.setMonth(monthDate.getMonth() + 1);
        }

        graphWrap.innerHTML = `<svg width="${svgWidth}" height="${svgHeight}" style="display:block; max-width:100%;">${monthLabels}${rects}</svg>`;

        // Bind hover / click interactions
        const showDetail = (dateStr) => {
            const list = countByDate[dateStr] || [];
            if (!list.length) {
                detailBar.textContent = `${dateStr}：无记录`;
                return;
            }

            const statusOrder = ['collect', 'do', 'wish'];
            const sorted = list.slice().sort((a, b) => {
                const typeDiff = TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type);
                if (typeDiff !== 0) return typeDiff;
                return statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status);
            });

            const groups = new Map();
            sorted.forEach((item) => {
                const key = `${item.type}_${item.status}`;
                if (!groups.has(key)) {
                    groups.set(key, { type: item.type, status: item.status, items: [] });
                }
                groups.get(key).items.push(item);
            });

            const groupLines = Array.from(groups.values()).map((group) => {
                const typeLabel = TYPE_LABELS[group.type] || '影视';
                const statusLabel = (STATUS_LABELS[group.type] && STATUS_LABELS[group.type][group.status]) || group.status;
                const color = MEDIA_COLORS[group.type] ? MEDIA_COLORS[group.type][2] : '#666';
                const itemsHtml = group.items.map((item) => {
                    const fullText = `《${item.title}》${item.rating ? `（${item.rating}★）` : ''}`;
                    return `<div style="display:block; min-width:0; padding:1px 0; white-space:normal; overflow-wrap:anywhere;" title="${escapeHtml(fullText)}">${escapeHtml(fullText)}</div>`;
                }).join('');
                return `
                    <div style="display:flex; align-items:flex-start; gap:8px; min-width:0; padding:2px 0;">
                        <span style="flex:0 0 auto; white-space:nowrap; color:${color}; font-weight:bold;">${typeLabel} · ${statusLabel}（${group.items.length}）</span>
                        <div style="display:flex; flex-direction:column; gap:2px; flex:1 1 auto; min-width:0;">${itemsHtml}</div>
                    </div>`;
            }).join('');

            detailBar.innerHTML = `<div style="font-weight:bold; color:#333; margin-bottom:2px;">${dateStr}（共 ${list.length} 条）</div>${groupLines}`;
        };

        graphWrap.querySelectorAll('.hm-cell').forEach((cell) => {
            const dateStr = cell.getAttribute('data-date');
            cell.addEventListener('mouseenter', () => showDetail(dateStr));
            cell.addEventListener('click', () => showDetail(dateStr));
        });
    }

    async function refreshUI() {
        const records = await getCached();
        const years = Array.from(new Set(records.map((r) => r.date?.slice(0, 4)).filter(Boolean))).sort((a, b) => b - a);
        const currentVal = yearSelect.value || 'recent';

        yearSelect.innerHTML = `<option value="recent">近一年</option>` + years.map((y) => `<option value="${y}">${y} 年</option>`).join('');
        yearSelect.value = years.includes(currentVal) || currentVal === 'recent' ? currentVal : 'recent';

        renderHeatmap(records, yearSelect.value, typeSelect.value, statusSelect.value);
    }

    async function updateHeatmap() {
        container.querySelector('#hm-year-label').textContent = yearSelect.value === 'recent' ? '近一年' : `${yearSelect.value} 年`;
        renderHeatmap(await getCached(), yearSelect.value, typeSelect.value, statusSelect.value);
    }

    yearSelect.addEventListener('change', updateHeatmap);
    typeSelect.addEventListener('change', updateHeatmap);
    statusSelect.addEventListener('change', updateHeatmap);

    // Re-render when the container width changes so cells keep filling the panel
    let resizeTimer = null;
    let lastGraphWidth = graphWrap.clientWidth;
    const scheduleRelayout = () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            lastGraphWidth = graphWrap.clientWidth;
            updateHeatmap();
        }, 120);
    };
    window.addEventListener('resize', scheduleRelayout);
    if (typeof ResizeObserver !== 'undefined') {
        const resizeObserver = new ResizeObserver(() => {
            const width = graphWrap.clientWidth;
            if (Math.abs(width - lastGraphWidth) < 1) return;
            lastGraphWidth = width;
            scheduleRelayout();
        });
        resizeObserver.observe(graphWrap);
    }
    syncBtn.addEventListener('click', () => syncRecords(false));
    infoToggle.addEventListener('click', () => {
        infoPanel.style.display = infoPanel.style.display === 'none' ? 'block' : 'none';
    });

    // Render immediately; restore saved module layout, then run a silent incremental sync
    (async () => {
        await restoreLayout();
        const initialRecords = await getCached();
        knownTotal = await getStoredTotal();
        await refreshUI();
        if (initialRecords.length > 0) {
            renderProgress(initialRecords.length, knownTotal, false);
            syncRecords(true);
        } else {
            renderProgress(0, knownTotal, false);
            statusEl.textContent = '首次使用请点击「同步记录」获取数据。';
        }
    })();
    } catch (err) {
        console.error('[Douban Heatmap] Runtime error', err);
        const tip = document.createElement('div');
        tip.id = 'db-movie-heatmap-error';
        tip.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#fff3cd;color:#856404;padding:8px 12px;font-size:13px;border-bottom:1px solid #ffeeba;';
        tip.textContent = '书影音记录运行出错：' + (err && err.message ? err.message : err);
        if (document.body) document.body.appendChild(tip);
    }
})();
