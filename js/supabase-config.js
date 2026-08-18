// ============================================================
// Supabase Config for LEGO Set Explorer
// ============================================================
// HOW TO USE:
// 1. Create a free project at https://supabase.com
// 2. Go to Settings → API
// 3. Copy "Project URL"     → paste into SUPABASE_URL
// 4. Copy "anon public key" → paste into SUPABASE_ANON_KEY
// 5. Run the SQL below in Supabase → SQL Editor
// ============================================================

var SUPABASE_URL   = "https://lxexqsgfsugoumidvrhg.supabase.co";
var SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx4ZXhxc2dmc3Vnb3VtaWR2cmhnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5NDA2OTEsImV4cCI6MjA5NTUxNjY5MX0.t2L-3LsSTT6Dwv3sKbQBLYawD4RayGuyy9yDAvg0Nxo";

// Check if Supabase is configured
function isSupabaseConfigured() {
    return SUPABASE_URL !== "YOUR_PROJECT_URL_HERE" && SUPABASE_URL !== "";
}

// ========= REST API Helpers (no SDK needed) =========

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

    var opts = {
        method: method,
        headers: headers
    };
    if (body) opts.body = JSON.stringify(body);

    var resp = await fetch(url, opts);
    if (!resp.ok) {
        var err = await resp.text();
        throw new Error("Supabase " + method + " error " + resp.status + ": " + err);
    }
    if (method === "DELETE") return true;
    return resp.json();
}

// ========= High-level functions =========

// Fetch all custom sets → callback(err, { setId: {...} })
async function fetchAllCustomSets(callback) {
    if (!isSupabaseConfigured()) {
        callback(new Error("Supabase not configured"), null);
        return;
    }
    try {
        var rows = await supabaseRequest("GET", "/custom_sets", null, { select: "*" });
        var result = {};
        (rows || []).forEach(function (row) {
            result[row.set_id] = {
                id:             row.set_id,
                name:           row.name,
                image:          row.image_url || "images/placeholder.jpg",
                alt:            row.alt || ("LEGO " + row.name),
                theme:          row.theme,
                themeKey:       row.theme_key,
                difficulty:     row.difficulty,
                difficultyKey:  row.difficulty_key,
                buildTime:      row.build_time,
                timeKey:        row.time_key,
                accessibility:   row.accessibility
            };
        });
        callback(null, result);
    } catch (e) {
        callback(e, null);
    }
}

// Save/upsert one custom set → callback(err)
async function saveCustomSetToCloud(setId, data, callback) {
    if (!isSupabaseConfigured()) {
        callback(new Error("Supabase not configured"));
        return;
    }
    try {
        await supabaseRequest("POST", "/custom_sets", [{
            set_id:         setId,
            name:            data.name,
            image_url:       data.image,
            alt:             data.alt,
            theme:           data.theme,
            theme_key:       data.themeKey,
            difficulty:      data.difficulty,
            difficulty_key:  data.difficultyKey,
            build_time:      data.buildTime,
            time_key:        data.timeKey,
            accessibility:    data.accessibility,
            updated_at:      new Date().toISOString()
        }], { select: "*" });
        callback(null);
    } catch (e) {
        callback(e);
    }
}

// Delete one custom set → callback(err)
async function deleteCustomSetFromCloud(setId, callback) {
    if (!isSupabaseConfigured()) {
        callback(new Error("Supabase not configured"));
        return;
    }
    try {
        await supabaseRequest("DELETE", "/custom_sets", null, { set_id: "eq." + setId });
        callback(null);
    } catch (e) {
        callback(e);
    }
}
