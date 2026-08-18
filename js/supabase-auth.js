// ============================================================
// Supabase Auth Module — simple email/password via GoTrue API
// No external SDK required
// ============================================================

var SUPABASE_AUTH_URL = SUPABASE_URL + "/auth/v1";

// ---- local session ----
var _authSession = null;

function getStoredSession() {
    try {
        var raw = localStorage.getItem("lego_auth_session");
        return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
}

function setStoredSession(session) {
    _authSession = session;
    if (session) {
        localStorage.setItem("lego_auth_session", JSON.stringify(session));
    } else {
        localStorage.removeItem("lego_auth_session");
    }
}

// ---- API helpers ----

function authHeaders(token) {
    return {
        "apikey":        SUPABASE_ANON_KEY,
        "Authorization": "Bearer " + (token || SUPABASE_ANON_KEY),
        "Content-Type":  "application/json"
    };
}

// ---- Auth actions ----

// Sign up
async function authSignUp(email, password) {
    var resp = await fetch(SUPABASE_AUTH_URL + "/signup", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ email: email, password: password })
    });
    if (!resp.ok) {
        var err = await resp.json();
        throw new Error(err.msg || err.message || "Signup failed");
    }
    var data = await resp.json();
    setStoredSession(data);
    return data;
}

// Sign in
async function authSignIn(email, password) {
    var resp = await fetch(SUPABASE_AUTH_URL + "/token?grant_type=password", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ email: email, password: password })
    });
    if (!resp.ok) {
        var err = await resp.json();
        throw new Error(err.error_description || err.msg || "Sign in failed");
    }
    var data = await resp.json();
    setStoredSession(data);
    return data;
}

// Sign out
async function authSignOut() {
    var session = getStoredSession();
    if (session && session.access_token) {
        try {
            await fetch(SUPABASE_AUTH_URL + "/logout", {
                method: "POST",
                headers: authHeaders(session.access_token)
            });
        } catch (e) { /* ignore */ }
    }
    setStoredSession(null);
}

// Check if logged in
function authIsLoggedIn() {
    var session = _authSession || getStoredSession();
    if (!session || !session.access_token) return false;
    // Check expiry
    if (session.expires_at && Date.now() / 1000 > session.expires_at) {
        setStoredSession(null);
        return false;
    }
    return true;
}

// Get current access token
function authGetToken() {
    var session = _authSession || getStoredSession();
    return session ? session.access_token : null;
}

// Get current user
function authGetUser() {
    var session = _authSession || getStoredSession();
    return session ? session.user : null;
}

// Restore session on page load
(function () {
    _authSession = getStoredSession();
})();
