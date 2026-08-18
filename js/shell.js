/**
 * js/shell.js — Shared Shell: Nav, Auth Modal, Footer
 * All pages call Shell.initXXX() instead of inline HTML/JS.
 * Depends on: js/state.js, js/supabase-auth.js (for auth)
 */
var Shell = (function () {
  'use strict';

  /* ═══════════════════════════════════════════
     NAV
  ═══════════════════════════════════════════ */
  function initNav(currentPage) {
    var header = document.querySelector('header');
    if (!header) return;

    var compareCount  = AppState.getCompareCount();
    var trackerCounts = AppState.getTrackerCounts();

    function navLink(href, label, isCurrent, badgeCount) {
      var badgeHtml = badgeCount > 0 ? ' <span class="nav-badge">' + badgeCount + '</span>' : '';
      return '<li><a href="' + href + '"' + (isCurrent ? ' aria-current="page"' : '') + '>' + label + badgeHtml + '</a></li>';
    }

    header.innerHTML =
      '<a href="#main" class="skip">Skip to Main Content</a>' +
      '<nav class="navbar">' +
        '<a href="index.html" class="nav-brand">' +
          '<div class="nav-brand-blocks">' +
            '<span class="nav-stud nav-stud-r"></span>' +
            '<span class="nav-stud nav-stud-y"></span>' +
            '<span class="nav-stud nav-stud-b"></span>' +
            '<span class="nav-stud nav-stud-g"></span>' +
          '</div>LEGO Explorer</a>' +
        '<button class="nav-toggle" id="nav-toggle" aria-expanded="false" aria-label="Toggle navigation">' +
          '<span></span><span></span><span></span></button>' +
        '<ul class="nav-links" id="nav-links">' +
          navLink('index.html',   'Home',        currentPage === 'home') +
          navLink('browse.html',  'Browse Sets', currentPage === 'browse') +
          navLink('compare.html', 'Compare',     currentPage === 'compare', compareCount) +
          navLink('my-sets.html', 'My Sets',     currentPage === 'my-sets', trackerCounts.total) +
          navLink('builder.html', 'Builder',     currentPage === 'builder') +
        '</ul></nav>';

    // Hamburger
    var toggle = document.getElementById('nav-toggle');
    var links  = document.getElementById('nav-links');
    if (toggle && links) {
      toggle.addEventListener('click', function () {
        var open = links.classList.toggle('open');
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }

    // Auth area
    var navEl = header.querySelector('.navbar');
    var authArea = document.createElement('div');
    authArea.className = 'nav-auth-area';
    authArea.id = 'nav-auth-area';
    navEl.appendChild(authArea);
    updateAuthUI();

    // Listen for state changes
    AppState.on('compare-changed', updateNavBadges);
    AppState.on('tracker-changed', updateNavBadges);
  }

  function updateNavBadges() {
    var compareLink  = document.querySelector('.nav-links a[href="compare.html"]');
    var mySetsLink   = document.querySelector('.nav-links a[href="my-sets.html"]');
    var compareCount = AppState.getCompareCount();
    var trackerTotal = AppState.getTrackerCounts().total;

    [compareLink, mySetsLink].forEach(function (link, idx) {
      if (!link) return;
      var count = idx === 0 ? compareCount : trackerTotal;
      var badge = link.querySelector('.nav-badge');
      if (badge) badge.remove();
      if (count > 0) {
        var span = document.createElement('span');
        span.className = 'nav-badge';
        span.textContent = count;
        link.appendChild(span);
      }
    });
  }

  /* ═══════════════════════════════════════════
     AUTH
  ═══════════════════════════════════════════ */
  function initAuth() {
    if (document.getElementById('auth-overlay')) return; // already injected

    var overlay = document.createElement('div');
    overlay.className = 'auth-modal-overlay';
    overlay.id = 'auth-overlay';
    overlay.innerHTML =
      '<div class="auth-modal">' +
        '<button class="auth-close" id="auth-close" aria-label="Close">&times;</button>' +
        '<div class="auth-modal-title" id="auth-title">Welcome Back</div>' +
        '<div class="auth-modal-sub" id="auth-sub">Sign in to sync your collection across devices</div>' +
        '<div class="auth-error" id="auth-error"></div>' +
        '<form id="auth-form" autocomplete="on">' +
          '<div class="auth-field">' +
            '<label for="auth-email">Email</label>' +
            '<input type="email" id="auth-email" placeholder="you@example.com" required autocomplete="email">' +
          '</div>' +
          '<div class="auth-field">' +
            '<label for="auth-password">Password</label>' +
            '<input type="password" id="auth-password" placeholder="••••••••" required autocomplete="current-password" minlength="6">' +
          '</div>' +
          '<button type="submit" class="auth-submit" id="auth-submit-btn">Sign In</button>' +
        '</form>' +
        '<div class="auth-switch" id="auth-switch">' +
          "Don't have an account? " +
          '<a id="auth-switch-link">Sign Up</a>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);

    var isSignUp      = false;
    var authForm      = document.getElementById('auth-form');
    var authClose     = document.getElementById('auth-close');
    var authError     = document.getElementById('auth-error');
    var authSubmitBtn = document.getElementById('auth-submit-btn');
    var authSwitchEl  = document.getElementById('auth-switch-link');
    var authTitle     = document.getElementById('auth-title');
    var authSub       = document.getElementById('auth-sub');

    function showError(msg) { authError.textContent = msg; authError.style.display = 'block'; }
    function hideError()     { authError.style.display = 'none'; }

    function openModal(mode) {
      isSignUp = (mode === 'signup');
      authTitle.textContent     = isSignUp ? 'Create Account' : 'Welcome Back';
      authSub.textContent       = isSignUp ? 'Sign up to sync your collection across devices' : 'Sign in to sync your collection across devices';
      authSubmitBtn.textContent = isSignUp ? 'Sign Up' : 'Sign In';
      authSwitchEl.textContent  = isSignUp ? 'Sign In' : 'Sign Up';
      document.getElementById('auth-email').value    = '';
      document.getElementById('auth-password').value = '';
      hideError();
      overlay.classList.add('open');
    }

    function closeModal() { overlay.classList.remove('open'); }

    authClose.addEventListener('click', closeModal);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) closeModal(); });
    authSwitchEl.addEventListener('click', function () { openModal(isSignUp ? 'login' : 'signup'); });

    authForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      hideError();
      authSubmitBtn.disabled = true;
      authSubmitBtn.textContent = 'Please wait...';

      var email    = document.getElementById('auth-email').value.trim();
      var password = document.getElementById('auth-password').value;

      try {
        if (isSignUp) { await authSignUp(email, password); }
        else          { await authSignIn(email, password); }
        if (typeof syncPushAllTrackedSets === 'function') {
          await syncPushAllTrackedSets();
        }
        updateAuthUI();
        closeModal();
      } catch (err) {
        showError(err.message || 'Authentication failed.');
      } finally {
        authSubmitBtn.disabled = false;
        authSubmitBtn.textContent = isSignUp ? 'Sign Up' : 'Sign In';
      }
    });

    window.openAuthModal  = openModal;
    window.closeAuthModal = closeModal;
  }

  function updateAuthUI() {
    var area = document.getElementById('nav-auth-area');
    if (!area) return;

    var loggedIn = typeof authIsLoggedIn === 'function' && authIsLoggedIn();

    if (loggedIn) {
      var user = typeof authGetUser === 'function' ? authGetUser() : null;
      var name = user && user.email ? user.email.split('@')[0] : 'User';
      if (name.length > 14) name = name.substring(0, 12) + '\u2026';
      area.innerHTML =
        '<button class="btn-auth-nav logged-in" id="btn-auth-user">' +
          '<span class="auth-user-icon">\uD83E\uDDD1</span>' +
          '<span>' + name + '</span></button>';
      document.getElementById('btn-auth-user').addEventListener('click', async function () {
        if (confirm('Sign out?')) { await authSignOut(); updateAuthUI(); }
      });
    } else {
      area.innerHTML = '<button class="btn-auth-nav" id="btn-auth-login">\uD83D\uDD11 Sign In</button>';
      document.getElementById('btn-auth-login').addEventListener('click', function () {
        if (typeof openAuthModal === 'function') openAuthModal('login');
      });
    }

    // Cloud merge
    if (loggedIn && typeof syncFullMerge === 'function') {
      syncFullMerge().catch(function () {});
    }
  }

  /* ═══════════════════════════════════════════
     FOOTER
  ═══════════════════════════════════════════ */
  function initFooter() {
    var existing = document.querySelector('footer');
    if (existing) existing.remove();

    var footer = document.createElement('footer');
    footer.innerHTML =
      '<div class="footer-content">' +
        '<p>&copy; <span id="year"></span> LEGO Set Explorer</p>' +
        '<div class="footer-links">' +
          '<a href="index.html">Home</a>' +
          '<a href="browse.html">Browse</a>' +
          '<a href="compare.html">Compare</a>' +
          '<a href="my-sets.html">My Sets</a>' +
          '<a href="builder.html">Builder</a>' +
        '</div>' +
      '</div>';
    document.body.appendChild(footer);
    document.getElementById('year').textContent = new Date().getFullYear();
  }

  return {
    initNav:      initNav,
    initAuth:     initAuth,
    initFooter:   initFooter,
    updateAuthUI: updateAuthUI
  };
})();
