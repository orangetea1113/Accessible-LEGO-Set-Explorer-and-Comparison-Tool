/**
 * compare.js — Compare page
 * Uses AppState for compare list management + cross-tab sync
 */

var COMPARE_SET_DATA_CACHE = null;

function getAllSets() {
    if (COMPARE_SET_DATA_CACHE) return COMPARE_SET_DATA_CACHE;
    var builtin = window.LEGO_SET_DATA || {};
    var custom = {};
    try { custom = JSON.parse(localStorage.getItem('legoCustomSets') || '{}'); }
    catch (e) { /* ignore */ }
    COMPARE_SET_DATA_CACHE = Object.assign({}, builtin, custom);
    return COMPARE_SET_DATA_CACHE;
}

function difficultyBadgeClass(difficulty) {
    return 'badge badge-' + (difficulty || 'easy').toLowerCase();
}

/* ── Render ── */
function renderCompareTable(compareTable, selectedSets) {
    var headCells = selectedSets.map(function (set) {
        return '<th>' +
            '<img src="' + (set.image || 'images/placeholder.jpg') + '" alt="' + (set.alt || set.name) + '">' +
            '<p class="card-title">' + (set.name || '') + '</p>' +
            '<button class="btn-remove" data-id="' + set.id + '">Remove</button>' +
        '</th>';
    }).join('');

    compareTable.innerHTML =
        '<thead><tr><th class="feature-column">Features</th>' + headCells + '</tr></thead>' +
        '<tbody>' +
            '<tr><td class="feature-column">Theme</td>' + selectedSets.map(function (s) { return '<td>' + (s.theme || '') + '</td>'; }).join('') + '</tr>' +
            '<tr><td class="feature-column">Difficulty</td>' + selectedSets.map(function (s) { return '<td><span class="' + difficultyBadgeClass(s.difficulty) + '">' + (s.difficulty || '') + '</span></td>'; }).join('') + '</tr>' +
            '<tr><td class="feature-column">Est. Build Time</td>' + selectedSets.map(function (s) { return '<td>' + (s.buildTime || '') + '</td>'; }).join('') + '</tr>' +
            '<tr><td class="feature-column">Accessibility</td>' + selectedSets.map(function (s) { return '<td>' + (s.accessibility || '') + '</td>'; }).join('') + '</tr>' +
        '</tbody>';
}

function renderEmptyState(compareTable) {
    compareTable.innerHTML =
        '<thead><tr><th class="feature-column">Features</th></tr></thead>' +
        '<tbody><tr><td class="feature-column">' +
            '<div class="compare-empty-state">' +
                '<span class="compare-empty-icon">&#129514;</span>' +
                '<p>No sets selected for comparison yet.</p>' +
                '<a href="browse.html" class="compare-empty-cta">&#128269; Browse Sets to Compare</a>' +
            '</div>' +
        '</td></tr></tbody>';
}

/* ── Init ── */
document.addEventListener('DOMContentLoaded', function () {
    var compareTable = document.querySelector('.compare-table');
    if (!compareTable) return;

    function rerender() {
        var SET_DATA = getAllSets();
        var ids = AppState.getCompareList();
        var selectedSets = ids.map(function (id) { return SET_DATA[id]; }).filter(Boolean);

        if (selectedSets.length === 0) {
            renderEmptyState(compareTable);
        } else {
            renderCompareTable(compareTable, selectedSets);
        }
    }

    // Remove button handler
    compareTable.addEventListener('click', function (e) {
        var btn = e.target.closest('.btn-remove');
        if (!btn) return;
        AppState.removeFromCompare(btn.dataset.id);
        AppState.toast('Set removed from comparison.');
        rerender();
    });

    // Listen for cross-tab / cross-page changes
    AppState.on('compare-changed', rerender);

    // Initial render
    rerender();
});
