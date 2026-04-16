// I write the JavaScript code after looking at the following page 
// https://dev.to/cwrcode/product-filter-and-search-using-html-css-and-javascript-583j

document.getElementById("year").textContent = new Date().getFullYear();

const COMPARE_STORAGE_KEY = 'legoCompareSetIds';

function getStoredCompareIds() {
    try {
        const raw = localStorage.getItem(COMPARE_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        return [];
    }
}

function saveStoredCompareIds(ids) {
    localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(ids));
}

function renderSetCards() {
    const setGrid = document.querySelector('.set-grid');
    const SET_DATA = window.LEGO_SET_DATA || {};
    const selectedIds = new Set(getStoredCompareIds());

    let html = '';
    Object.values(SET_DATA).forEach((set) => {
        html += `
            <article class="set-card card-surface" data-theme="${set.themeKey}" data-difficulty="${set.difficultyKey}" data-time="${set.timeKey}">
                <img src="${set.image}" alt="${set.alt}">
                <div class="set-info">
                    <h3>${set.name}</h3>
                    <p class="theme">Theme: ${set.theme}</p>
                    <ul class="set-stats">
                        <li><strong>Difficulty:</strong> ${set.difficulty}</li>
                        <li><strong>Build Time:</strong> ${set.buildTime}</li>
                        <li><strong>Accessibility:</strong> ${set.accessibility}</li>
                    </ul>
                </div>
                <div class="set-actions">
                    <label class="compare-checkbox">
                        <input type="checkbox" name="compare" value="${set.id}" ${selectedIds.has(set.id) ? 'checked' : ''}> Add to Compare
                    </label>
                </div>
            </article>
        `;
    });
    setGrid.innerHTML = html;
}

document.addEventListener('DOMContentLoaded', () => {
    renderSetCards();
    attachEventListeners();
    
    const filterForm = document.querySelector('.filter-form');
    const applyBtn = document.querySelector('.filter-form .btn-primary');

    if (!filterForm) return;

    applyBtn.addEventListener('click', filterSets);

    filterForm.addEventListener('reset', () => {
        setTimeout(filterSets, 10);
    });

    function filterSets() {
        const selectedThemes = Array.from(document.querySelectorAll('input[name="theme"]:checked')).map(cb => cb.value);
        const selectedDifficulties = Array.from(document.querySelectorAll('input[name="difficulty"]:checked')).map(cb => cb.value);
        const selectedTimes = Array.from(document.querySelectorAll('input[name="time"]:checked')).map(cb => cb.value);

        const setCards = document.querySelectorAll('.set-card');
        setCards.forEach(card => {
            const cardTheme = card.dataset.theme;
            const cardDifficulty = card.dataset.difficulty;
            const cardTime = card.dataset.time;

            const matchesTheme = selectedThemes.length === 0 || selectedThemes.includes(cardTheme);
            const matchesDifficulty = selectedDifficulties.length === 0 || selectedDifficulties.includes(cardDifficulty);
            const matchesTime = selectedTimes.length === 0 || selectedTimes.includes(cardTime);

            if (matchesTheme && matchesDifficulty && matchesTime) {
                card.classList.remove('hidden-card');
            } else {
                card.classList.add('hidden-card');
            }
        });
    }
});

function attachEventListeners() {
    const selectedIds = new Set(getStoredCompareIds());

    const compareCheckboxes = document.querySelectorAll('input[name="compare"]');
    compareCheckboxes.forEach((checkbox) => {
        checkbox.addEventListener('change', () => {
            if (checkbox.checked) {
                selectedIds.add(checkbox.value);
            } else {
                selectedIds.delete(checkbox.value);
            }

            saveStoredCompareIds(Array.from(selectedIds));
        });
    });
}