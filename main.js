let properties = [];
let filteredProperties = [];
let currentPage = 1;
const itemsPerPage = 4;

let propertyGrid, searchInput, typeFilter, statusFilter, priceFilter, bedsFilter, clearFilters, activeFilters, resultsCount, paginationControls;

document.addEventListener('DOMContentLoaded', function() {
    propertyGrid = document.getElementById('propertyGrid');
    if (!propertyGrid) return;

    searchInput = document.getElementById('searchInput');
    typeFilter = document.getElementById('typeFilter');
    statusFilter = document.getElementById('statusFilter');
    priceFilter = document.getElementById('priceFilter');
    bedsFilter = document.getElementById('bedsFilter');
    clearFilters = document.getElementById('clearFilters');
    activeFilters = document.getElementById('activeFilters');
    resultsCount = document.getElementById('resultsCount');
    paginationControls = document.getElementById('paginationControls');

    loadProperties();
    
    searchInput?.addEventListener('input', () => { currentPage = 1; applyFilters(); });
    typeFilter?.addEventListener('change', () => { currentPage = 1; applyFilters(); });
    statusFilter?.addEventListener('change', () => { currentPage = 1; applyFilters(); });
    priceFilter?.addEventListener('change', () => { currentPage = 1; applyFilters(); });
    bedsFilter?.addEventListener('change', () => { currentPage = 1; applyFilters(); });
    clearFilters?.addEventListener('click', () => { currentPage = 1; clearAllFilters(); });
});

async function loadProperties() {
    try {
        const res = await fetch('/api/properties');
        if (!res.ok) throw new Error('Failed');
        properties = await res.json();
        filteredProperties = [...properties];
        applyFiltersFromURL();
        renderPaginatedProperties();
        updateResultsCount(filteredProperties.length);
    } catch (err) {
        console.error('Load error:', err);
        propertyGrid.innerHTML = '<p style="text-align:center; grid-column:1/-1; color: var(--text-gray);">Failed to load properties.</p>';
    }
}

function applyFilters() {
    const search = searchInput?.value.toLowerCase() || '';
    const type = typeFilter?.value || '';
    const status = statusFilter?.value || '';
    const price = priceFilter?.value || '';
    const beds = bedsFilter?.value || '';

    filteredProperties = properties.filter(p => {
        if (search && !p.title.toLowerCase().includes(search) && !p.location.toLowerCase().includes(search)) return false;
        if (type && p.type !== type) return false;
        if (status && p.status !== status) return false;
        if (price) {
            const [min, max] = price.split('-').map(Number);
            if (min && p.price < min) return false;
            if (max && p.price > max) return false;
        }
        if (beds && p.beds < parseInt(beds)) return false;
        return true;
    });

    currentPage = 1;
    renderPaginatedProperties();
    updateResultsCount(filteredProperties.length);
    updateActiveFiltersTags();
    updateURLParams();
}

function renderPaginatedProperties() {
    if (!propertyGrid) return;
    const totalPages = Math.ceil(filteredProperties.length / itemsPerPage);
    if (currentPage > totalPages) currentPage = totalPages || 1;
    const start = (currentPage - 1) * itemsPerPage;
    const pageItems = filteredProperties.slice(start, start + itemsPerPage);
    
    propertyGrid.innerHTML = pageItems.map(p => `
        <div class="property-card">
            <div class="property-image">
                <img src="${p.image}" alt="${p.title}" onerror="this.src='https://via.placeholder.com/400x300?text=No+Image'">
                <span class="badge" style="${p.badge === 'For Rent' ? 'background: var(--secondary);' : ''}">${p.badge || (p.status === 'for_sale' ? 'For Sale' : 'For Rent')}</span>
            </div>
            <div class="property-info">
                <div class="property-price">${p.priceDisplay}</div>
                <h3 class="property-title">${p.title}</h3>
                <div class="property-location"> ${p.location}</div>
                <div class="property-features">
                    <span class="feature">🛏️ ${p.beds} Beds</span>
                    <span class="feature">🛁 ${p.baths} Baths</span>
                    <span class="feature">${Number(p.sqft||0).toLocaleString()} sqft</span>
                </div>
                <a href="/details?id=${p.id}" class="btn btn-primary" style="margin-top: 1rem; width: 100%; text-align: center;">View Details</a>
            </div>
        </div>
    `).join('');
    
    renderPaginationControls(totalPages);
}

function renderPaginationControls(totalPages) {
    if (!paginationControls || totalPages <= 1) { paginationControls.innerHTML = ''; return; }
    let html = `<button class="page-btn" ${currentPage === 1 ? 'disabled' : ''} onclick="goToPage(${currentPage - 1})">← Prev</button>`;
    for (let i = 1; i <= totalPages; i++) {
        if (i === 1 || i === totalPages || (i >= currentPage - 1 && i <= currentPage + 1)) {
            html += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>`;
        } else if (i === currentPage - 2 || i === currentPage + 2) {
            html += `<span class="page-dots">...</span>`;
        }
    }
    html += `<button class="page-btn" ${currentPage === totalPages ? 'disabled' : ''} onclick="goToPage(${currentPage + 1})">Next →</button>`;
    paginationControls.innerHTML = html;
}

function goToPage(page) {
    const totalPages = Math.ceil(filteredProperties.length / itemsPerPage);
    if (page < 1 || page > totalPages) return;
    currentPage = page;
    renderPaginatedProperties();
    updateURLParams();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateResultsCount(count) {
    if (resultsCount) resultsCount.textContent = `${count} property${count !== 1 ? 'ies' : ''} found`;
}

function updateActiveFiltersTags() {
    if (!activeFilters) return;
    const tags = [];
    if (searchInput?.value) tags.push(`<span class="badge" style="background: var(--secondary); cursor: pointer;" onclick="clearSearch()">🔍 "${searchInput.value}" ✕</span>`);
    if (typeFilter?.value) tags.push(`<span class="badge" style="background: var(--secondary); cursor: pointer;" onclick="clearFilter('type')">🏠 ${typeFilter.options[typeFilter.selectedIndex].text} ✕</span>`);
    if (statusFilter?.value) tags.push(`<span class="badge" style="background: var(--secondary); cursor: pointer;" onclick="clearFilter('status')">📊 ${statusFilter.options[statusFilter.selectedIndex].text} ✕</span>`);
    if (priceFilter?.value) tags.push(`<span class="badge" style="background: var(--secondary); cursor: pointer;" onclick="clearFilter('price')">💰 ${priceFilter.options[priceFilter.selectedIndex].text} ✕</span>`);
    if (bedsFilter?.value) tags.push(`<span class="badge" style="background: var(--secondary); cursor: pointer;" onclick="clearFilter('beds')">️ ${bedsFilter.options[bedsFilter.selectedIndex].text}+ Beds ✕</span>`);
    activeFilters.innerHTML = tags.join('');
}

function clearAllFilters() {
    if (searchInput) searchInput.value = '';
    if (typeFilter) typeFilter.value = '';
    if (statusFilter) statusFilter.value = '';
    if (priceFilter) priceFilter.value = '';
    if (bedsFilter) bedsFilter.value = '';
    applyFilters();
    if (activeFilters) activeFilters.innerHTML = '';
}

function clearSearch() { if (searchInput) searchInput.value = ''; currentPage = 1; applyFilters(); }
function clearFilter(type) {
    if (type === 'type' && typeFilter) typeFilter.value = '';
    if (type === 'status' && statusFilter) statusFilter.value = '';
    if (type === 'price' && priceFilter) priceFilter.value = '';
    if (type === 'beds' && bedsFilter) bedsFilter.value = '';
    currentPage = 1; applyFilters();
}

function updateURLParams() {
    const params = new URLSearchParams();
    if (searchInput?.value) params.set('search', searchInput.value);
    if (typeFilter?.value) params.set('type', typeFilter.value);
    if (statusFilter?.value) params.set('status', statusFilter.value);
    if (priceFilter?.value) params.set('price', priceFilter.value);
    if (bedsFilter?.value) params.set('beds', bedsFilter.value);
    if (currentPage > 1) params.set('page', currentPage);
    const newURL = params.toString() ? `?${params.toString()}` : '/listings';
    window.history.replaceState({}, '', newURL);
}

function applyFiltersFromURL() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('page')) currentPage = parseInt(params.get('page')) || 1;
    if (params.get('search') && searchInput) searchInput.value = params.get('search');
    if (params.get('type') && typeFilter) typeFilter.value = params.get('type');
    if (params.get('status') && statusFilter) statusFilter.value = params.get('status');
    if (params.get('price') && priceFilter) priceFilter.value = params.get('price');
    if (params.get('beds') && bedsFilter) bedsFilter.value = params.get('beds');
    if (params.toString()) applyFilters();
}