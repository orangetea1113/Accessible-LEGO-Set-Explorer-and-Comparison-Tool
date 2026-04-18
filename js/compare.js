// I write the JavaScript code after looking at the following page 
// https://hamcode.net/posts/local-storage-for-shopping-cart-in-javascript/

document.getElementById("year").textContent = new Date().getFullYear();

const COMPARE_STORAGE_KEY = 'legoCompareSetIds';

const SET_DATA = window.LEGO_SET_DATA || {};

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

function difficultyBadgeClass(difficulty) {
    return `badge badge-${difficulty.toLowerCase()}`;
}

function renderCompareTable(compareTable, selectedSets) {
    const headCells = selectedSets.map((set) => `
        <th>
            <img src="${set.image}" alt="${set.alt}">
            <p class="card-title">${set.name}</p>
            <button class="btn-remove" data-id="${set.id}">Remove</button>
        </th>
    `).join('');

    compareTable.innerHTML = `
        <thead>
            <tr>
                <th class="feature-column">Features</th>
                ${headCells}
            </tr>
        </thead>
        <tbody>
            <tr>
                <td class="feature-column">Theme</td>
                ${selectedSets.map((set) => `<td>${set.theme}</td>`).join('')}
            </tr>
            <tr>
                <td class="feature-column">Difficulty</td>
                ${selectedSets.map((set) => `<td><span class="${difficultyBadgeClass(set.difficulty)}">${set.difficulty}</span></td>`).join('')}
            </tr>
            <tr>
                <td class="feature-column">Est. Build Time</td>
                ${selectedSets.map((set) => `<td>${set.buildTime}</td>`).join('')}
            </tr>
            <tr>
                <td class="feature-column">Accessibility</td>
                ${selectedSets.map((set) => `<td>${set.accessibility}</td>`).join('')}
            </tr>
        </tbody>
    `;
}

document.addEventListener('DOMContentLoaded', () => {
    const compareTable = document.querySelector('.compare-table');
    if (!compareTable) return;

    function rerenderFromStorage() {
        const selectedSets = getStoredCompareIds()
            .map((id) => SET_DATA[id])
            .filter(Boolean);

        if (selectedSets.length === 0) {
            compareTable.innerHTML = `
                <thead>
                    <tr>
                        <th class="feature-column">Features</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td class="feature-column">No set selected yet. Go back to Browse and add sets to compare.</td>
                    </tr>
                </tbody>
            `;
            return;
        }

        renderCompareTable(compareTable, selectedSets);
    }

    compareTable.addEventListener('click', (event) => {
        const button = event.target.closest('.btn-remove');
        if (!button) return;

        const idToRemove = button.dataset.id;
        const remaining = getStoredCompareIds().filter((id) => id !== idToRemove);
        saveStoredCompareIds(remaining);
        rerenderFromStorage();
    });

    rerenderFromStorage();
});