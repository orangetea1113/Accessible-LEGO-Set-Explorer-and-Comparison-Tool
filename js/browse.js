// ============================================================
// Browse page: filter, sort, add/delete custom sets
// + Set Detail Drawer (iPieces style)
// ============================================================

var _yearEl = document.getElementById("year");
if (_yearEl) _yearEl.textContent = new Date().getFullYear();

// ====== Config ======
var COMPARE_KEY     = "legoCompareSetIds";
var TRACKER_KEY     = "legoTrackedSets";
var REBRICKABLE_KEY = "e74b4f40f65e01a7a19a24aa17d91c3e";

var currentSort  = "name";
var searchTimer = null;
var lastSearchQuery = "";

// ====== Helpers: Compare (via AppState) ======
function getStoredCompareIds() {
    return AppState.getCompareList();
}
function saveStoredCompareIds(ids) {
    // AppState handles this internally via addToCompare/removeFromCompare
    // This stub remains for backward compat with existing code
}

// ====== Helpers: Tracker (shared with tracker.html) ======
function normalizeCategory(category) {
    if (category === "wishlist" || category === "backlog" || category === "completed") return category;
    if (category === "Want to Build" || category === "Wishlist") return "wishlist";
    if (category === "To Build" || category === "In Progress") return "backlog";
    if (category === "Built" || category === "Completed") return "completed";
    return null;
}

function getTrackedSets() {
    try {
        var raw = localStorage.getItem(TRACKER_KEY);
        if (!raw) return [];
        var parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.map(function (item) {
            return { id: item.id, category: normalizeCategory(item.category), name: item.name };
        });
    } catch (e) { return []; }
}

function saveTrackedSets(sets) {
    localStorage.setItem(TRACKER_KEY, JSON.stringify(sets));
}

function getTrackerCategoryForSet(setId) {
    var tracked = getTrackedSets();
    for (var i = 0; i < tracked.length; i++) {
        if (tracked[i].id === setId) return tracked[i].category;
    }
    return null;
}

function setTrackerCategory(setId, setName, category) {
    var tracked = getTrackedSets();
    var idx = -1;
    for (var i = 0; i < tracked.length; i++) {
        if (tracked[i].id === setId) { idx = i; break; }
    }
    if (category === null || category === "") {
        if (idx >= 0) {
            tracked.splice(idx, 1);
            saveTrackedSets(tracked);
            AppState.emit('tracker-changed', AppState.getTrackerCounts());
            AppState.toast('"' + setName + '" removed from My Sets.');
        }
    } else {
        var labels = { wishlist: 'Want to Build', backlog: 'To Build', completed: 'Built' };
        if (idx >= 0) {
            tracked[idx].category = category;
        } else {
            tracked.push({ id: setId, name: setName, category: category, addedDate: new Date().toISOString() });
        }
        saveTrackedSets(tracked);
        AppState.emit('tracker-changed', AppState.getTrackerCounts());
        AppState.toast('"' + setName + '" added to ' + (labels[category] || category) + '!');
    }
    syncTrackerSelects(setId);
}

function syncTrackerSelects(setId) {
    var cat = getTrackerCategoryForSet(setId);
    var selects = document.querySelectorAll('.tracker-select[data-set-id="' + setId + '"]');
    for (var i = 0; i < selects.length; i++) {
        selects[i].value = cat || "";
    }
    // Also sync drawer select
    var drawerSelect = document.getElementById('drawer-tracker-select');
    if (drawerSelect && drawerSelect.dataset.setId === setId) {
        drawerSelect.value = cat || "";
    }
}

function syncAllTrackerSelects() {
    var selects = document.querySelectorAll('.tracker-select');
    for (var i = 0; i < selects.length; i++) {
        var setId = selects[i].dataset.setId;
        var cat = getTrackerCategoryForSet(setId);
        selects[i].value = cat || "";
    }
}

// ====== Drawer ======
var drawerSetId = null;

function openDrawer(setId) {
    var SET_DATA = window.LEGO_SET_DATA || {};
    var s = SET_DATA[setId];
    if (!s) return;

    drawerSetId = setId;

    document.getElementById('drawer-img').src = s.image || 'images/placeholder.jpg';
    document.getElementById('drawer-img').alt = s.alt || s.name;
    document.getElementById('drawer-theme-badge').textContent = s.theme || 'Unknown';
    document.getElementById('drawer-title').textContent = s.name;
    document.getElementById('drawer-difficulty').textContent = s.difficulty || 'Unknown';
    document.getElementById('drawer-time').textContent = s.buildTime || 'Unknown';
    document.getElementById('drawer-a11y').textContent = s.accessibility || 'Standard instructions';

    // Tracker select
    var ds = document.getElementById('drawer-tracker-select');
    ds.dataset.setId = setId;
    ds.dataset.setName = s.name;
    var cat = getTrackerCategoryForSet(setId);
    ds.value = cat || "";

    document.getElementById('set-drawer').classList.add('open');
    document.getElementById('drawer-overlay').classList.add('open');
    document.body.style.overflow = 'hidden';
}

function closeDrawer() {
    document.getElementById('set-drawer').classList.remove('open');
    document.getElementById('drawer-overlay').classList.remove('open');
    document.body.style.overflow = '';
    drawerSetId = null;
}

// ====== Helpers: LocalStorage (fallback) ======
function getCustomSetsLocal() {
    try {
        var raw = localStorage.getItem("legoCustomSets");
        return raw ? JSON.parse(raw) : {};
    } catch (e) { return {}; }
}
function saveCustomSetsLocal(data) {
    localStorage.setItem("legoCustomSets", JSON.stringify(data));
}

// ====== Supabase Helpers ======
function isSupabaseConfigured() {
    return typeof SUPABASE_URL !== 'undefined' && SUPABASE_URL.length > 0 && SUPABASE_ANON_KEY.length > 0;
}

async function supabaseRequest(method, path, body, params) {
    var url = SUPABASE_URL + "/rest/v1" + path;
    if (params) {
        var parts = [];
        Object.keys(params).forEach(function (k) {
            parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(params[k]));
        });
        url += "?" + parts.join("&");
    }
    var headers = {
        "apikey":         SUPABASE_ANON_KEY,
        "Authorization":  "Bearer " + SUPABASE_ANON_KEY,
        "Content-Type":  "application/json",
        "Prefer":         "return=representation"
    };
    var opts = { method: method, headers: headers };
    if (body) opts.body = JSON.stringify(body);
    var resp = await fetch(url, opts);
    if (!resp.ok) {
        var err = await resp.text();
        throw new Error("Supabase " + method + " error " + resp.status + ": " + err);
    }
    if (method === "DELETE") return true;
    return resp.json();
}

async function fetchCustomSetsFromCloud() {
    var rows = await supabaseRequest("GET", "/custom_sets", null, { select: "*" });
    var result = {};
    (rows || []).forEach(function (row) {
        result[row.set_id] = {
            id:            row.set_id,
            name:          row.name,
            image:         row.image_url || "images/placeholder.jpg",
            alt:           row.alt || ("LEGO " + row.name),
            theme:         row.theme,
            themeKey:      row.theme_key,
            difficulty:    row.difficulty,
            difficultyKey: row.difficulty_key,
            buildTime:     row.build_time,
            timeKey:       row.time_key,
            accessibility:  row.accessibility
        };
    });
    return result;
}

async function saveCustomSetToCloud(setId, data) {
    await supabaseRequest("POST", "/custom_sets", [{
        set_id:         setId,
        name:           data.name,
        image_url:       data.image,
        alt:            data.alt,
        theme:           data.theme,
        theme_key:       data.themeKey,
        difficulty:      data.difficulty,
        difficulty_key:  data.difficultyKey,
        build_time:      data.buildTime,
        time_key:        data.timeKey,
        accessibility:    data.accessibility,
        updated_at:     new Date().toISOString()
    }], { select: "*" });
}

async function deleteCustomSetFromCloud(setId) {
    await supabaseRequest("DELETE", "/custom_sets", null, { set_id: "eq." + setId });
}

async function getCustomSets(callback) {
    if (isSupabaseConfigured()) {
        try {
            var cloud = await fetchCustomSetsFromCloud();
            var local = getCustomSetsLocal();
            Object.keys(local).forEach(function (id) {
                if (!cloud[id]) cloud[id] = local[id];
            });
            callback(null, cloud);
            return;
        } catch (e) { /* fall through */ }
    }
    callback(null, getCustomSetsLocal());
}

async function saveCustomSet(setId, data, callback) {
    var local = getCustomSetsLocal();
    local[setId] = data;
    saveCustomSetsLocal(local);

    if (isSupabaseConfigured()) {
        try { await saveCustomSetToCloud(setId, data); }
        catch (e) { /* non-blocking */ }
    }
    callback && callback(null);
}

async function deleteCustomSet(setId, callback) {
    var local = getCustomSetsLocal();
    delete local[setId];
    saveCustomSetsLocal(local);

    if (isSupabaseConfigured()) {
        try { await deleteCustomSetFromCloud(setId); }
        catch (e) { /* non-blocking */ }
    }

    AppState.removeFromCompare(setId);

    callback && callback(null);
}

// ====== Result count ======
function updateResultCount() {
    var visible = document.querySelectorAll(".set-card:not(.hidden-card)").length;
    var total   = document.querySelectorAll(".set-card").length;
    var el = document.querySelector(".results-count");
    if (!el) {
        el = document.createElement("p");
        el.className = "results-count";
        var grid = document.querySelector(".results-grid");
        var setGrid = grid ? grid.querySelector(".set-grid") : null;
        if (grid && setGrid) grid.insertBefore(el, setGrid);
    }
    if (el) el.textContent = "Showing " + visible + " of " + total + " sets";
}

// ====== Render Static Set Cards ======
function renderStaticSetCards() {
    var SET_DATA = window.LEGO_SET_DATA || {};
    var grid = document.querySelector(".set-grid");
    console.log('[DIAG] renderStaticSetCards: SET_DATA keys=' + Object.keys(SET_DATA).length + ' grid=' + !!grid);
    if (!grid) return;

    // Clear existing static cards (not custom ones)
    var existing = grid.querySelectorAll('[data-custom="0"], .set-card:not([data-custom="1"])');
    for (var i = 0; i < existing.length; i++) existing[i].remove();

    var selectedIds = {};
    getStoredCompareIds().forEach(function (id) { selectedIds[id] = true; });

    Object.keys(SET_DATA).forEach(function (id) {
        var s = SET_DATA[id];
        if (!s) return;

        var article = document.createElement("article");
        article.className = "set-card card-surface has-drawer";
        article.setAttribute("data-theme", s.themeKey || "");
        article.setAttribute("data-difficulty", s.difficultyKey || "");
        article.setAttribute("data-time", s.timeKey || "");
        article.setAttribute("data-custom", "0");
        article.setAttribute("data-set-id", id);

        article.innerHTML =
            '<img src="' + (s.image || "images/placeholder.jpg") + '" alt="' + (s.alt || s.name) + '">' +
            '<div class="set-info">' +
                '<h3>' + s.name + '</h3>' +
                '<p class="theme">Theme: ' + (s.theme || "Unknown") + '</p>' +
                '<ul class="set-stats">' +
                    '<li><strong>Difficulty:</strong> ' + (s.difficulty || "Unknown") + '</li>' +
                    '<li><strong>Build Time:</strong> ' + (s.buildTime || "Unknown") + '</li>' +
                    '<li><strong>Accessibility:</strong> ' + (s.accessibility || "N/A") + '</li>' +
                '</ul>' +
            '</div>' +
            '<div class="set-actions">' +
                '<label class="compare-checkbox">' +
                    '<input type="checkbox" name="compare" value="' + id + '" ' + (selectedIds[id] ? 'checked' : '') + '> Add to Compare' +
                '</label>' +
                '<div class="tracker-action">' +
                    '<select class="tracker-select" data-set-id="' + id + '" data-set-name="' + s.name + '">' +
                        '<option value="">-- Tracker --</option>' +
                        '<option value="wishlist">Want to Build</option>' +
                        '<option value="backlog">To Build</option>' +
                        '<option value="completed">Built</option>' +
                    '</select>' +
                '</div>' +
            '</div>';

        grid.appendChild(article);
    });
}

// ====== Render Custom Sets ======
function renderCustomSets(customData) {
    var grid = document.querySelector(".set-grid");
    if (!grid) return;

    var old = grid.querySelectorAll('[data-custom="1"]');
    for (var i = 0; i < old.length; i++) old[i].remove();

    var selectedIds = {};
    getStoredCompareIds().forEach(function (id) { selectedIds[id] = true; });

    var data = customData || getCustomSetsLocal();

    Object.keys(data).forEach(function (id) {
        var s = data[id];
        if (!s) return;

        var article = document.createElement("article");
        article.className = "set-card card-surface has-drawer";
        article.setAttribute("data-theme", s.themeKey || "");
        article.setAttribute("data-difficulty", s.difficultyKey || "");
        article.setAttribute("data-time", s.timeKey || "");
        article.setAttribute("data-custom", "1");
        article.setAttribute("data-set-id", id);

        article.innerHTML =
            '<button type="button" class="btn-delete-custom" data-id="' + id + '" title="Delete this custom set">&times;</button>' +
            '<img src="' + (s.image || "images/placeholder.jpg") + '" alt="' + (s.alt || s.name) + '">' +
            '<div class="set-info">' +
                '<h3>' + s.name + '</h3>' +
                '<p class="theme">Theme: ' + (s.theme || "Unknown") + '</p>' +
                '<ul class="set-stats">' +
                    '<li><strong>Difficulty:</strong> ' + (s.difficulty || "Unknown") + '</li>' +
                    '<li><strong>Build Time:</strong> ' + (s.buildTime || "Unknown") + '</li>' +
                    '<li><strong>Accessibility:</strong> ' + (s.accessibility || "N/A") + '</li>' +
                '</ul>' +
            '</div>' +
            '<div class="set-actions">' +
                '<label class="compare-checkbox">' +
                    '<input type="checkbox" name="compare" value="' + id + '" ' + (selectedIds[id] ? 'checked' : '') + '> Add to Compare' +
                '</label>' +
                '<div class="tracker-action">' +
                    '<select class="tracker-select" data-set-id="' + id + '" data-set-name="' + s.name + '">' +
                        '<option value="">-- Tracker --</option>' +
                        '<option value="wishlist">Want to Build</option>' +
                        '<option value="backlog">To Build</option>' +
                        '<option value="completed">Built</option>' +
                    '</select>' +
                '</div>' +
            '</div>';

        grid.appendChild(article);
    });

    updateResultCount();
    attachCompareListeners();
    bindDeleteButtons();
}

// ====== Sort ======
function applySort() {
    var grid = document.querySelector(".set-grid");
    if (!grid) return;

    var cards = [];
    for (var i = 0; i < grid.children.length; i++) {
        if (grid.children[i].classList.contains("set-card")) {
            cards.push(grid.children[i]);
        }
    }

    var order = { "easy": 1, "medium": 2, "hard": 3 };

    if (currentSort === "name") {
        cards.sort(function (a, b) {
            var na = (a.querySelector("h3") || {}).textContent || "";
            var nb = (b.querySelector("h3") || {}).textContent || "";
            return na.localeCompare(nb);
        });
    } else if (currentSort === "name-desc") {
        cards.sort(function (a, b) {
            var na = (a.querySelector("h3") || {}).textContent || "";
            var nb = (b.querySelector("h3") || {}).textContent || "";
            return nb.localeCompare(na);
        });
    } else if (currentSort === "difficulty") {
        cards.sort(function (a, b) {
            var da = order[(a.getAttribute("data-difficulty") || "")] || 0;
            var db = order[(b.getAttribute("data-difficulty") || "")] || 0;
            return da - db;
        });
    } else if (currentSort === "time") {
        var getMinutes = function (card) {
            var lis = card.querySelectorAll(".set-stats li");
            var li = lis.length > 1 ? lis[1] : null;
            if (!li) return 0;
            var m = li.textContent.match(/(\d+)/);
            return m ? parseInt(m[1]) : 0;
        };
        cards.sort(function (a, b) {
            return getMinutes(a) - getMinutes(b);
        });
    }

    cards.forEach(function (card) { grid.appendChild(card); });
}

// ====== Filter ======
function filterSets() {
    var checkedThemes = [];
    var ct = document.querySelectorAll('input[name="theme"]:checked');
    for (var i = 0; i < ct.length; i++) checkedThemes.push(ct[i].value);

    var checkedDiffs = [];
    var cd = document.querySelectorAll('input[name="difficulty"]:checked');
    for (var j = 0; j < cd.length; j++) checkedDiffs.push(cd[j].value);

    var checkedTimes = [];
    var ct2 = document.querySelectorAll('input[name="time"]:checked');
    for (var k = 0; k < ct2.length; k++) checkedTimes.push(ct2[k].value);

    var cards = document.querySelectorAll(".set-card");
    for (var l = 0; l < cards.length; l++) {
        var c = cards[l];
        var mT  = checkedThemes.length === 0 || checkedThemes.indexOf(c.getAttribute("data-theme")) !== -1;
        var mD  = checkedDiffs.length === 0  || checkedDiffs.indexOf(c.getAttribute("data-difficulty")) !== -1;
        var mTm = checkedTimes.length === 0  || checkedTimes.indexOf(c.getAttribute("data-time")) !== -1;
        c.classList.toggle("hidden-card", !(mT && mD && mTm));
    }
    updateResultCount();
}

// ====== Compare checkboxes ======
function attachCompareListeners() {
    var boxes = document.querySelectorAll('input[name="compare"]');
    for (var i = 0; i < boxes.length; i++) {
        (function (cb) {
            var clone = cb.cloneNode(true);
            cb.parentNode.replaceChild(clone, cb);
            clone.addEventListener("change", function () {
                if (this.checked) {
                    AppState.addToCompare(this.value);
                    var card = this.closest('.set-card');
                    var nameEl = card ? card.querySelector('h3') : null;
                    var name = nameEl ? nameEl.textContent : 'Set';
                    AppState.toast('"' + name + '" added to compare (' + AppState.getCompareCount() + ' total).');
                } else {
                    AppState.removeFromCompare(this.value);
                    AppState.toast('Set removed from compare (' + AppState.getCompareCount() + ' total).');
                }
            });
        })(boxes[i]);
    }
}

function bindDeleteButtons() {
    var btns = document.querySelectorAll('.btn-delete-custom');
    for (var i = 0; i < btns.length; i++) {
        (function (btn) {
            var clone = btn.cloneNode(true);
            btn.parentNode.replaceChild(clone, btn);
            clone.addEventListener('click', function (e) {
                e.stopPropagation();
                handleDeleteSet(this.getAttribute('data-id'));
            });
        })(btns[i]);
    }
}

async function handleDeleteSet(setId) {
    if (!confirm('Delete this custom set? This cannot be undone.')) return;
    await deleteCustomSet(setId, null);
    refreshCustomSets();
}

async function refreshCustomSets() {
    getCustomSets(function (err, data) {
        renderCustomSets(data);
        applySort();
        filterSets();
        syncAllTrackerSelects();
    });
}

// ====== Rebrickable API ======
function apiGet(path, callback) {
    var xhr = new XMLHttpRequest();
    xhr.open("GET", "https://rebrickable.com/api/v3" + path);
    xhr.setRequestHeader("Authorization", "key " + REBRICKABLE_KEY);
    xhr.onload = function () {
        if (xhr.status === 200) callback(null, JSON.parse(xhr.responseText));
        else callback(new Error(xhr.statusText));
    };
    xhr.onerror = function () { callback(new Error("Network error")); };
    xhr.send();
}

function estimateDifficulty(pieces) {
    if (pieces < 300) return "Easy";
    if (pieces < 800) return "Medium";
    return "Hard";
}
function estimateBuildTime(pieces) {
    if (pieces < 200)  return "Under 2 hours";
    if (pieces < 500)  return "2 - 5 hours";
    if (pieces < 1000) return "5 - 10 hours";
    if (pieces < 2000) return "10 - 20 hours";
    return "20+ hours";
}
function getThemeKey(themeName) {
    var m = (themeName || "").toLowerCase();
    if (m.indexOf("star") !== -1 || m.indexOf("sw") !== -1)     return "star-wars";
    if (m.indexOf("technic") !== -1)                                 return "technic";
    if (m.indexOf("friend") !== -1)                                 return "friends";
    if (m.indexOf("city") !== -1)                                   return "city";
    if (m.indexOf("creator") !== -1 || m.indexOf("ideas") !== -1) return "ideas";
    if (m.indexOf("botanic") !== -1 || m.indexOf("flower") !== -1) return "botanical";
    if (m.indexOf("art") !== -1 || m.indexOf("portrait") !== -1)  return "art";
    return "unknown";
}
function getTimeKey(buildTime) {
    var t = (buildTime || "").toLowerCase();
    if (t.indexOf("under") !== -1)      return "under-2";
    if (t.indexOf("2 - 5") !== -1)    return "2-5";
    if (t.indexOf("5 - 10") !== -1)   return "5-10";
    if (t.indexOf("10 - 20") !== -1)   return "10-20";
    return "over-20";
}

// ====== Modal Logic ======
function openModal()  { document.getElementById("add-set-modal").classList.remove("hidden"); }

function closeModal() {
    document.getElementById("add-set-modal").classList.add("hidden");
    var statusEl = document.getElementById("fetch-status");
    if (statusEl) {
        statusEl.textContent = "";
        statusEl.className = "form-hint";
    }
    document.getElementById("add-set-number").value = "";
    document.getElementById("add-set-name").value = "";
    document.getElementById("add-set-theme").value = "";
    document.getElementById("add-set-pieces").value = "";
    document.getElementById("add-set-difficulty").value = "Easy";
    document.getElementById("add-set-time").value = "Under 2 hours";
    document.getElementById("add-set-accessibility").value = "Standard instructions";
    document.getElementById("add-set-image").value = "";
    clearSearchResults();
}

function onSearchInput() {
    var query = document.getElementById("add-set-number").value.trim();
    var statusEl = document.getElementById("fetch-status");
    clearSearchResults();

    if (!query) {
        statusEl.textContent = "";
        statusEl.className = "form-hint";
        return;
    }

    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
        if (query === lastSearchQuery) return;
        lastSearchQuery = query;
        statusEl.textContent = "Searching...";
        statusEl.className = "form-hint";
        doSearch(query, statusEl);
    }, 400);
}

function doSearch(query, statusEl) {
    var isSetNumber = /^\d+(-\d+)?$/.test(query);
    if (isSetNumber) {
        apiGet("/lego/sets/" + encodeURIComponent(query) + "/", function (err, s) {
            if (!err && s) {
                loadSetIntoForm(s, statusEl);
            } else {
                apiSearch(query, statusEl);
            }
        });
    } else {
        apiSearch(query, statusEl);
    }
}

function apiSearch(query, statusEl) {
    apiGet("/lego/sets/?search=" + encodeURIComponent(query) + "&page_size=10", function (err, data) {
        if (err || !data || !data.results || data.results.length === 0) {
            statusEl.textContent = "No sets found. Try a different query.";
            statusEl.className = "form-hint error";
            return;
        }
        if (data.results.length === 1) {
            loadSetIntoForm(data.results[0], statusEl);
        } else {
            showSearchResults(data.results, statusEl);
        }
    });
}

function loadSetIntoForm(s, statusEl) {
    if (s.theme_id) {
        apiGet("/lego/themes/" + s.theme_id + "/", function (err2, t) {
            var themeName = (t && t.name) || "Unknown";
            fillSetForm(s, themeName, statusEl);
        });
    } else {
        fillSetForm(s, "Unknown", statusEl);
    }
}

function fillSetForm(s, themeName, statusEl) {
    document.getElementById("add-set-name").value       = s.name || "";
    document.getElementById("add-set-theme").value      = themeName;
    document.getElementById("add-set-pieces").value    = s.num_parts || "";
    document.getElementById("add-set-difficulty").value = estimateDifficulty(s.num_parts);
    document.getElementById("add-set-time").value       = estimateBuildTime(s.num_parts);
    document.getElementById("add-set-accessibility").value = "Standard instructions";
    document.getElementById("add-set-image").value      = s.set_img_url || "";

    statusEl.textContent = "Loaded: " + (s.name || s.set_num || "Unknown");
    statusEl.className = "form-hint success";
}

function showSearchResults(results, statusEl) {
    var container = document.getElementById("search-results");
    if (!container) return;

    container.innerHTML = "";
    var hint = document.createElement("p");
    hint.className = "form-hint";
    hint.textContent = "Multiple matches found. Click one to select:";
    container.appendChild(hint);

    var list = document.createElement("div");
    list.className = "search-results-list";

    results.forEach(function (s) {
        var item = document.createElement("div");
        item.className = "search-result-item";
        item.innerHTML =
            '<img src="' + (s.set_img_url || "") + '" alt="" class="search-result-thumb" onerror="this.style.display=\'none\'">' +
            '<div class="search-result-info">' +
                '<strong>' + (s.name || "Unknown") + '</strong>' +
                '<span>' + (s.set_num || "?") + ' &bull; ' + (s.num_parts || "?") + ' parts</span>' +
            '</div>';
        item.addEventListener("click", function () {
            loadSetIntoForm(s, statusEl);
            clearSearchResults();
        });
        list.appendChild(item);
    });

    container.appendChild(list);
    container.classList.remove("hidden");

    statusEl.textContent = "Found " + results.length + " matches. Select one above.";
    statusEl.className = "form-hint success";
}

function clearSearchResults() {
    var container = document.getElementById("search-results");
    if (container) {
        container.innerHTML = "";
        container.classList.add("hidden");
    }
}

async function handleSaveSet() {
    var setNum = document.getElementById("add-set-number").value.trim();
    if (!setNum) { alert("Set number is required."); return; }

    var name = document.getElementById("add-set-name").value.trim();
    if (!name) { alert("Name is required."); return; }

    var theme  = document.getElementById("add-set-theme").value.trim();
    var pieces = parseInt(document.getElementById("add-set-pieces").value) || 0;
    var diff   = document.getElementById("add-set-difficulty").value;
    var time   = document.getElementById("add-set-time").value;
    var acc    = document.getElementById("add-set-accessibility").value.trim();
    var img    = document.getElementById("add-set-image").value.trim();

    var newSet = {
        id:            setNum,
        name:          name,
        image:         img || "images/placeholder.jpg",
        alt:           "LEGO " + name,
        theme:         theme,
        themeKey:      getThemeKey(theme),
        difficulty:    diff,
        difficultyKey: diff.toLowerCase(),
        buildTime:     time,
        timeKey:       getTimeKey(time),
        accessibility:  acc
    };

    await saveCustomSet(setNum, newSet, null);

    closeModal();
    refreshCustomSets();
}

// ====== Init ======
document.addEventListener("DOMContentLoaded", function () {
    // Init shell (nav, auth, footer)
    Shell.initNav('browse');
    Shell.initAuth();
    Shell.initFooter();

    // Render static sets from data
    renderStaticSetCards();
    refreshCustomSets();
    applySort();
    filterSets();

    // Sort
    var sortSelect = document.getElementById("sort-select");
    if (sortSelect) {
        sortSelect.addEventListener("change", function () {
            currentSort = sortSelect.value;
            applySort();
            attachCompareListeners();
            filterSets();
        });
    }

    // Real-time filter
    var filterForm = document.querySelector(".filter-form");
    if (filterForm) {
        var cbs = filterForm.querySelectorAll('input[type="checkbox"]');
        for (var i = 0; i < cbs.length; i++) {
            cbs[i].addEventListener("input", function () { filterSets(); });
        }
        var applyBtn = document.querySelector(".filter-form .btn-primary");
        if (applyBtn) applyBtn.addEventListener("click", function () { filterSets(); });
        filterForm.addEventListener("reset", function () {
            setTimeout(function () {
                if (sortSelect) { sortSelect.value = "name"; currentSort = "name"; }
                applySort();
                attachCompareListeners();
                filterSets();
            }, 10);
        });
    }

    // Modal events
    var btnAdd = document.getElementById("btn-add-set");
    if (btnAdd) btnAdd.addEventListener("click", openModal);

    var modalClose = document.getElementById("modal-close");
    if (modalClose) modalClose.addEventListener("click", closeModal);

    var btnCancel = document.getElementById("btn-cancel-set");
    if (btnCancel) btnCancel.addEventListener("click", closeModal);

    var modal = document.getElementById("add-set-modal");
    if (modal) {
        modal.addEventListener("click", function (e) {
            if (e.target === e.currentTarget) closeModal();
        });
    }

    // Tracker select events (event delegation on grid)
    var grid = document.querySelector(".set-grid");
    if (grid) {
        grid.addEventListener("change", function (e) {
            if (!e.target.classList.contains("tracker-select")) return;
            var setId = e.target.dataset.setId;
            var setName = e.target.dataset.setName || "";
            var val = e.target.value || "";
            setTrackerCategory(setId, setName, val || null);
        });
    }

    // Drawer tracker select
    var drawerTracker = document.getElementById("drawer-tracker-select");
    if (drawerTracker) {
        drawerTracker.addEventListener("change", function () {
            var setId = this.dataset.setId;
            var setName = this.dataset.setName || "";
            var val = this.value || null;
            setTrackerCategory(setId, setName, val);
        });
    }

    // Drawer open: click on card (but not on buttons/selects/checkboxes inside set-actions)
    if (grid) {
        grid.addEventListener("click", function (e) {
            // Don't open drawer when clicking delete buttons, checkboxes, or selects
            if (e.target.closest('.btn-delete-custom')) return;
            if (e.target.closest('.set-actions')) return;
            var card = e.target.closest('.set-card');
            if (!card) return;
            var setId = card.getAttribute('data-set-id');
            if (setId) openDrawer(setId);
        });
    }

    // Drawer close
    var drawerClose = document.getElementById("drawer-close");
    if (drawerClose) drawerClose.addEventListener("click", closeDrawer);
    var drawerOverlay = document.getElementById("drawer-overlay");
    if (drawerOverlay) drawerOverlay.addEventListener("click", closeDrawer);

    // Init all tracker selects
    syncAllTrackerSelects();

    // Real-time search on input
    var inputNum = document.getElementById("add-set-number");
    if (inputNum) inputNum.addEventListener("input", onSearchInput);

    var btnFetch = document.getElementById("btn-fetch-set");
    if (btnFetch) btnFetch.addEventListener("click", function () {
        var query = document.getElementById("add-set-number").value.trim();
        var statusEl = document.getElementById("fetch-status");
        if (!query) {
            statusEl.textContent = "Please enter a set number or name.";
            statusEl.className = "form-hint error";
            return;
        }
        lastSearchQuery = "";
        doSearch(query, statusEl);
    });

    var btnSave = document.getElementById("btn-save-set");
    if (btnSave) btnSave.addEventListener("click", handleSaveSet);
});
