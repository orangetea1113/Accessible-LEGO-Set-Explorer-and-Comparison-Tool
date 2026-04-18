// I write the JavaScript code after looking at the following page 
// https://www.cssscript.com/kanban-local-storage/

document.getElementById('year').textContent = new Date().getFullYear();

const TRACKER_STORAGE_KEY = 'legoTrackedSets';
const SET_DATA = window.LEGO_SET_DATA || {};

function normalizeCategory(category) {
    if (category === 'wishlist' || category === 'backlog' || category === 'completed') return category;
    if (category === 'Want to Build' || category === 'Wishlist') return 'wishlist';
    if (category === 'To Build' || category === 'In Progress') return 'backlog';
    if (category === 'Built' || category === 'Completed') return 'completed';
    return 'wishlist';
}

function getTrackedSets() {
    try {
        const raw = localStorage.getItem(TRACKER_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.map((item) => ({
            ...item,
            category: normalizeCategory(item.category)
        }));
    } catch (error) {
        return [];
    }
}

function saveTrackedSets(sets) {
    localStorage.setItem(TRACKER_STORAGE_KEY, JSON.stringify(sets));
}

function renderTrackedSets() {
    const tracked = getTrackedSets();
    
    const grouped = {
        'wishlist': [],
        'backlog': [],
        'completed': []
    };
    
    tracked.forEach(item => {
        const category = item.category || 'wishlist';
        if (grouped[category]) {
            grouped[category].push(item);
        }
    });
    
    Object.keys(grouped).forEach(categoryKey => {
        const column = document.getElementById(categoryKey);
        if (!column) return;
        
        const columnContent = column.querySelector('.column-content');
        const countSpan = column.querySelector('.count');
        const items = grouped[categoryKey];
        
        countSpan.textContent = items.length;
        
        if (items.length === 0) {
            columnContent.innerHTML = '<p class="tracker-empty-state">No sets yet</p>';
            return;
        }
        
        let html = '';
        items.forEach((item, idx) => {
            const setData = SET_DATA[item.id];
            const image = setData ? setData.image : '';
            const alt = setData ? setData.alt : item.name;
            
            html += `
                <div class="tracker-card card-surface" data-set-id="${item.id}">
                    ${image ? `<img src="${image}" alt="${alt}">` : ''}
                    <div class="card-details">
                        <p class="card-title">${item.name}</p>
                        <label for="status-${categoryKey}-${idx}">Status:</label>
                        <select id="status-${categoryKey}-${idx}" class="status-select" data-set-id="${item.id}">
                            <option value="wishlist" ${item.category === 'wishlist' ? 'selected' : ''}>Want to Build</option>
                            <option value="backlog" ${item.category === 'backlog' ? 'selected' : ''}>To Build</option>
                            <option value="completed" ${item.category === 'completed' ? 'selected' : ''}>Built</option>
                        </select>
                        <button class="btn-remove" data-set-id="${item.id}">Remove</button>
                    </div>
                </div>
            `;
        });
        
        columnContent.innerHTML = html;
    });
}

function populateSearchOptions() {
    const datalist = document.getElementById('tracker-set-options');
    if (!datalist) return;

    datalist.innerHTML = Object.values(SET_DATA)
        .map((set) => `<option value="${set.name}"></option>`)
        .join('');
}

function addSetFromSearch() {
    const input = document.getElementById('tracker-search-input');
    const categorySelect = document.getElementById('tracker-add-category');

    if (!input || !categorySelect) return;

    const keyword = input.value.trim().toLowerCase();
    if (!keyword) return;

    const matched = Object.values(SET_DATA).find((set) => set.name.toLowerCase() === keyword)
        || Object.values(SET_DATA).find((set) => set.name.toLowerCase().includes(keyword));

    if (!matched) {
        alert('Set not found. Try another name.');
        return;
    }

    const tracked = getTrackedSets();
    const idx = tracked.findIndex((item) => item.id === matched.id);
    const targetCategory = normalizeCategory(categorySelect.value);

    if (idx >= 0) {
        tracked[idx].category = targetCategory;
        tracked[idx].addedDate = new Date().toISOString();
    } else {
        tracked.push({
            id: matched.id,
            name: matched.name,
            category: targetCategory,
            addedDate: new Date().toISOString()
        });
    }

    saveTrackedSets(tracked);
    renderTrackedSets();
    input.value = '';
}

document.addEventListener('DOMContentLoaded', () => {
    const trackerBoard = document.querySelector('.tracker-board');
    if (!trackerBoard) return;

    populateSearchOptions();
    renderTrackedSets();

    const addBtn = document.getElementById('tracker-add-btn');
    const searchInput = document.getElementById('tracker-search-input');

    if (addBtn) {
        addBtn.addEventListener('click', addSetFromSearch);
    }

    if (searchInput) {
        searchInput.addEventListener('keydown', (event) => {
            if (event.key === 'Enter') {
                event.preventDefault();
                addSetFromSearch();
            }
        });
    }

    document.addEventListener('change', (e) => {
        if (!e.target.classList.contains('status-select')) return;

        const targetColumnId = normalizeCategory(e.target.value);
        const setId = e.target.dataset.setId;
        if (!setId) return;

        const tracked = getTrackedSets();
        const index = tracked.findIndex(item => item.id === setId);
        if (index !== -1) {
            tracked[index].category = targetColumnId;
            saveTrackedSets(tracked);
            renderTrackedSets();
        }
    });

    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('btn-remove')) {
            const setId = e.target.dataset.setId;
            const tracked = getTrackedSets();
            const filtered = tracked.filter(item => item.id !== setId);
            saveTrackedSets(filtered);
            renderTrackedSets();
        }
    });
});