/**
 * js/state.js — Unified State Management
 * AppState singleton: compareList, trackerList, savedBuilds
 * localStorage reads/writes with in-memory cache + event system + cross-tab sync
 */
var AppState = (function () {
  'use strict';

  var DEBUG = false;
  var TRACKER_KEY = 'legoTrackedSets';
  var COMPARE_KEY = 'legoCompareSetIds';
  var BUILDS_KEY  = 'legoSavedBuilds';

  var listeners = {};

  /* ── Event system ── */
  function emit(event, data) {
    (listeners[event] || []).forEach(function (fn) { fn(data); });
  }

  function on(event, fn) {
    if (!listeners[event]) listeners[event] = [];
    listeners[event].push(fn);
  }

  function off(event, fn) {
    if (!listeners[event]) return;
    listeners[event] = listeners[event].filter(function (f) { return f !== fn; });
  }

  /* ── Compare list ── */
  function getCompareList() {
    try { return JSON.parse(localStorage.getItem(COMPARE_KEY) || '[]'); }
    catch (e) { return []; }
  }

  function getCompareCount() {
    return getCompareList().length;
  }

  function addToCompare(setId) {
    var list = getCompareList();
    if (list.indexOf(setId) === -1) {
      list.push(setId);
      localStorage.setItem(COMPARE_KEY, JSON.stringify(list));
      emit('compare-changed', { count: list.length, action: 'add', setId: setId });
      return true;
    }
    return false;
  }

  function removeFromCompare(setId) {
    var list = getCompareList().filter(function (id) { return id !== setId; });
    localStorage.setItem(COMPARE_KEY, JSON.stringify(list));
    emit('compare-changed', { count: list.length, action: 'remove', setId: setId });
  }

  function isInCompare(setId) {
    return getCompareList().indexOf(setId) !== -1;
  }

  /* ── Tracker list ── */
  function getTrackerList() {
    try {
      var raw = localStorage.getItem(TRACKER_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) { return []; }
  }

  function getTrackerCounts() {
    var tracked = getTrackerList();
    return {
      total:     tracked.length,
      wishlist:  tracked.filter(function (t) { return t.category === 'wishlist'; }).length,
      backlog:   tracked.filter(function (t) { return t.category === 'backlog'; }).length,
      completed: tracked.filter(function (t) { return t.category === 'completed'; }).length
    };
  }

  /* ── Saved builds ── */
  function getSavedBuilds() {
    try {
      var raw = localStorage.getItem(BUILDS_KEY);
      var parsed = JSON.parse(raw || '[]');
      DEBUG && console.log('[AppState] getSavedBuilds: found', parsed.length, 'builds');
      if (parsed.length > 0) {
        DEBUG && console.log('[AppState]   first build keys:', Object.keys(parsed[0]));
        DEBUG && console.log('[AppState]   first build.data type:', typeof parsed[0].data, 'isArray:', Array.isArray(parsed[0].data), 'len:', parsed[0].data ? parsed[0].data.length : 'N/A');
      }
      return parsed;
    }
    catch (e) {
      DEBUG && console.error('[AppState] getSavedBuilds error:', e);
      return [];
    }
  }

  function saveBuild(name, data) {
    var builds = getSavedBuilds();
    DEBUG && console.log('[AppState] saveBuild: name="' + name + '", data is array=' + Array.isArray(data) + ', length=' + data.length);
    var entry = {
      id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
      name: name,
      data: data,
      createdAt: new Date().toISOString()
    };
    builds.push(entry);
    var json = JSON.stringify(builds);
    DEBUG && console.log('[AppState] saveBuild: storing', json.length, 'bytes to localStorage');
    localStorage.setItem(BUILDS_KEY, json);
    // Verify round-trip
    var verify = JSON.parse(localStorage.getItem(BUILDS_KEY) || '[]');
    DEBUG && console.log('[AppState] saveBuild: verified,', verify.length, 'builds in storage, last build data len=', verify[verify.length - 1].data.length);
    emit('builds-changed', { count: builds.length });
    return entry;
  }

  function deleteBuild(id) {
    var builds = getSavedBuilds().filter(function (b) { return b.id !== id; });
    localStorage.setItem(BUILDS_KEY, JSON.stringify(builds));
    emit('builds-changed', { count: builds.length });
  }

  /* ── Cross-tab sync ── */
  window.addEventListener('storage', function (e) {
    if (e.key === COMPARE_KEY) emit('compare-changed', { count: getCompareCount() });
    if (e.key === TRACKER_KEY) emit('tracker-changed', getTrackerCounts());
    if (e.key === BUILDS_KEY)  emit('builds-changed',  { count: getSavedBuilds().length });
  });

  /* ── Toast helper ── */
  var toastTimer = null;
  function toast(msg, duration) {
    duration = duration || 2500;
    var container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(function () {
      el.addEventListener('animationend', function () { el.remove(); });
      el.style.animation = 'toastOut 0.3s ease-out forwards';
    }, duration);
  }

  /* ── Public API ── */
  return {
    on: on, off: off, emit: emit,
    getCompareList:    getCompareList,
    getCompareCount:   getCompareCount,
    addToCompare:      addToCompare,
    removeFromCompare: removeFromCompare,
    isInCompare:       isInCompare,
    getTrackerList:    getTrackerList,
    getTrackerCounts:  getTrackerCounts,
    getSavedBuilds:    getSavedBuilds,
    saveBuild:         saveBuild,
    deleteBuild:       deleteBuild,
    toast:             toast
  };
})();
