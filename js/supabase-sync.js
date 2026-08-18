// ============================================================
// Cloud Sync — sync localStorage.legoTrackedSets ↔ Supabase user_sets
// Depends on: supabase-config.js, supabase-auth.js
// Storage format: [{id, name, category, addedDate}]
// Category mapping: wishlist → want to build, backlog → to build, completed → built
// ============================================================

var TRACKER_KEY = "legoTrackedSets";

// ---- Read localStorage (array format) ----
function getTrackedSets() {
    try {
        var raw = localStorage.getItem(TRACKER_KEY);
        if (!raw) return [];
        var parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed;
    } catch (e) { return []; }
}

function saveTrackedSets(arr) {
    localStorage.setItem(TRACKER_KEY, JSON.stringify(arr));
}

// ---- Pull tracked sets from cloud → array ----
async function syncPullTrackedSets() {
    if (!authIsLoggedIn() || !isSupabaseConfigured()) return null;

    var token = authGetToken();
    try {
        var rows = await supabaseRequestAuthed("GET", "/user_sets", null, { select: "*" }, token);
        return (rows || []).map(function (row) {
            // Map category back: cloud stores 'want','tracked','built' → our categories
            var catMap = { want: "wishlist", tracked: "backlog", built: "completed" };
            return {
                id: row.set_id,
                name: row.set_id, // name will be filled from SET_DATA on render
                category: catMap[row.status] || "wishlist",
                addedDate: row.updated_at || new Date().toISOString()
            };
        });
    } catch (e) {
        console.warn("syncPull error:", e.message);
        return null;
    }
}

// ---- Push one set to cloud ----
async function syncPushTrackedSet(item) {
    if (!authIsLoggedIn() || !isSupabaseConfigured()) return false;

    // Map category to cloud status
    var catMap = { wishlist: "want", backlog: "tracked", completed: "built" };
    var status = catMap[item.category] || "want";

    var token = authGetToken();
    try {
        // upsert: delete then insert
        await supabaseRequestAuthed("DELETE", "/user_sets", null, { set_id: "eq." + item.id }, token);
        await supabaseRequestAuthed("POST", "/user_sets", [{
            set_id: item.id,
            status: status
        }], { select: "*" }, token);
        return true;
    } catch (e) {
        console.warn("syncPush error:", e.message);
        return false;
    }
}

// ---- Remove one set from cloud ----
async function syncDeleteTrackedSet(setId) {
    if (!authIsLoggedIn() || !isSupabaseConfigured()) return false;
    var token = authGetToken();
    try {
        await supabaseRequestAuthed("DELETE", "/user_sets", null, { set_id: "eq." + setId }, token);
        return true;
    } catch (e) { return false; }
}

// ---- Batch push all localStorage → cloud ----
async function syncPushAllTrackedSets() {
    if (!authIsLoggedIn() || !isSupabaseConfigured()) return 0;

    var local = getTrackedSets();
    if (local.length === 0) return 0;

    var pushed = 0;
    for (var i = 0; i < local.length; i++) {
        try {
            var ok = await syncPushTrackedSet(local[i]);
            if (ok) pushed++;
        } catch (e) { /* skip */ }
    }
    return pushed;
}

// ---- Full sync: merge cloud + local (cloud wins by updated_at) ----
async function syncFullMerge() {
    if (!authIsLoggedIn() || !isSupabaseConfigured()) return getTrackedSets();

    var cloud = await syncPullTrackedSets();
    var local = getTrackedSets();

    if (!cloud || cloud.length === 0) return local;

    // Build index by id
    var merged = {};
    // local entries first
    local.forEach(function (item) {
        merged[item.id] = item;
    });
    // cloud wins (keeps cloud category)
    cloud.forEach(function (item) {
        merged[item.id] = item;
    });

    // Convert back to array, sorted by addedDate desc
    var result = Object.values(merged);
    result.sort(function (a, b) {
        return (b.addedDate || "").localeCompare(a.addedDate || "");
    });

    saveTrackedSets(result);
    return result;
}

// ---- Helper: authenticated request with user token ----
async function supabaseRequestAuthed(method, path, body, params, token) {
    var url = SUPABASE_URL + "/rest/v1" + path;
    if (params) {
        var parts = [];
        Object.keys(params).forEach(function (k) {
            parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(params[k]));
        });
        url += "?" + parts.join("&");
    }

    var headers = {
        "apikey":        SUPABASE_ANON_KEY,
        "Authorization": "Bearer " + token,
        "Content-Type":  "application/json",
        "Prefer":        "return=representation"
    };

    var opts = { method: method, headers: headers };
    if (body) opts.body = JSON.stringify(body);

    var resp = await fetch(url, opts);
    if (!resp.ok) {
        var err = await resp.text();
        throw new Error("Supabase authed " + method + " error " + resp.status + ": " + err);
    }
    if (method === "DELETE") return true;
    return resp.json();
}
