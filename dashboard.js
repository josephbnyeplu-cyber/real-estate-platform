// ===== AUTH CHECK & LOGOUT SETUP =====
(async function() {
    try {
        const res = await fetch('/api/properties');
        if (res.status === 401 || res.redirected) window.location.href = '/admin-login';
    } catch (err) { window.location.href = '/admin-login'; }

    document.addEventListener('DOMContentLoaded', function() {
        const header = document.querySelector('.dashboard-header .container');
        if (header) {
            const logoutBtn = document.createElement('button');
            logoutBtn.className = 'btn btn-outline';
            logoutBtn.style.cssText = 'background: rgba(255,255,255,0.2); color: white; border: 2px solid white; margin-top: 0.5rem;';
            logoutBtn.textContent = ' Logout';
            logoutBtn.onclick = async () => {
                await fetch('/api/auth/logout', { method: 'POST' });
                window.location.href = '/admin-login';
            };
            header.appendChild(logoutBtn);
        }
    });
})();

let properties = [];

document.addEventListener('DOMContentLoaded', function() { loadProperties(); });

async function loadProperties() {
    try {
        const res = await fetch('/api/properties');
        if (!res.ok) throw new Error('Failed');
        properties = await res.json();
        renderTable();
        updateStats();
    } catch (err) { window.location.href = '/admin-login'; }
}

function renderTable() {
    const tbody = document.getElementById('propertiesTableBody');
    if (!tbody) return;
    if (properties.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 3rem; color: var(--text-gray);">No properties found.</td></tr>`;
        return;
    }
    tbody.innerHTML = properties.map(prop => `
        <tr>
            <td><img src="${prop.image}" alt="Img" class="property-image-thumb" onerror="this.src='https://via.placeholder.com/60'"></td>
            <td><div style="font-weight: 600; color: var(--primary);">${prop.title}</div><div style="font-size: 0.85rem; color: var(--text-gray);">${prop.location}</div></td>
            <td style="font-weight: 600;">${prop.priceDisplay}</td>
            <td style="text-transform: capitalize;">${prop.type}</td>
            <td><span style="padding: 0.25rem 0.75rem; background: ${prop.status === 'for_sale' ? '#10B981' : '#3B82F6'}20; color: ${prop.status === 'for_sale' ? '#10B981' : '#3B82F6'}; border-radius: 6px; font-size: 0.85rem;">${prop.status === 'for_sale' ? 'For Sale' : 'For Rent'}</span></td>
            <td>${prop.beds} bed • ${prop.baths} bath • ${prop.sqft} sqft</td>
            <td>
                <button class="btn btn-primary btn-sm" onclick="editProperty('${prop.id}')">Edit</button>
                <button class="btn btn-danger btn-sm" onclick="deleteProperty('${prop.id}')">Delete</button>
            </td>
        </tr>
    `).join('');
}

function updateStats() {
    document.getElementById('totalProperties').textContent = properties.length;
    document.getElementById('forSaleCount').textContent = properties.filter(p => p.status === 'for_sale').length;
    document.getElementById('forRentCount').textContent = properties.filter(p => p.status === 'for_rent').length;
    document.getElementById('totalValue').textContent = '$' + properties.reduce((sum, p) => sum + (Number(p.price)||0), 0).toLocaleString();
}

// ✅ Preview Image Before Upload
function previewImage(input) {
    const file = input.files[0];
    const preview = document.getElementById('imagePreview');
    const text = document.getElementById('uploadText');
    if (file) {
        const reader = new FileReader();
        reader.onload = e => {
            preview.src = e.target.result;
            preview.style.display = 'block';
            text.style.display = 'none';
        };
        reader.readAsDataURL(file);
    }
}

function openModal(isEdit = false) {
    document.getElementById('propertyModal').classList.add('active');
    document.getElementById('modalTitle').textContent = isEdit ? 'Edit Property' : 'Add New Property';
    if (!isEdit) {
        document.getElementById('propertyForm').reset();
        document.getElementById('propertyId').value = '';
        document.getElementById('imagePreview').style.display = 'none';
        document.getElementById('uploadText').style.display = 'block';
    }
}

function closeModal() { document.getElementById('propertyModal').classList.remove('active'); }

// ✅ SUBMIT FORM (Handles File Upload)
document.getElementById('propertyForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    const id = document.getElementById('propertyId').value;
    
    // Use FormData to send files + text
    const formData = new FormData(this);
    
    // Add text fields that might not be captured by file input logic
    formData.append('title', document.getElementById('title').value);
    formData.append('price', document.getElementById('price').value);
    formData.append('priceDisplay', document.getElementById('priceDisplay').value);
    formData.append('type', document.getElementById('type').value);
    formData.append('status', document.getElementById('status').value);
    formData.append('location', document.getElementById('location').value);
    formData.append('beds', document.getElementById('beds').value);
    formData.append('baths', document.getElementById('baths').value);
    formData.append('sqft', document.getElementById('sqft').value);
    formData.append('description', document.getElementById('description').value);
    formData.append('badge', document.getElementById('badge').value || 'For Sale');

    try {
        const url = id ? `/api/properties/${id}` : '/api/properties';
        const method = id ? 'PUT' : 'POST';
        
        const res = await fetch(url, {
            method: method,
            body: formData // ✅ No JSON.stringify here!
        });
        
        if (!res.ok) throw new Error('Failed');
        closeModal();
        await loadProperties();
        alert('Property saved!');
    } catch (err) {
        console.error(err);
        alert('Error saving property');
    }
});

async function editProperty(id) {
    const prop = properties.find(p => p.id === id);
    if (!prop) return;
    
    document.getElementById('propertyId').value = prop.id;
    document.getElementById('title').value = prop.title;
    document.getElementById('price').value = prop.price;
    document.getElementById('priceDisplay').value = prop.priceDisplay;
    document.getElementById('type').value = prop.type;
    document.getElementById('status').value = prop.status;
    document.getElementById('location').value = prop.location;
    document.getElementById('beds').value = prop.beds;
    document.getElementById('baths').value = prop.baths;
    document.getElementById('sqft').value = prop.sqft;
    document.getElementById('description').value = prop.description || '';
    document.getElementById('badge').value = prop.badge || '';

    // Show existing image
    const preview = document.getElementById('imagePreview');
    const text = document.getElementById('uploadText');
    if (prop.image) {
        preview.src = prop.image;
        preview.style.display = 'block';
        text.style.display = 'none';
    } else {
        preview.style.display = 'none';
        text.style.display = 'block';
    }
    
    openModal(true);
}

async function deleteProperty(id) {
    if (!confirm('Delete this property?')) return;
    try {
        const res = await fetch(`/api/properties/${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Failed');
        await loadProperties();
        alert('Deleted!');
    } catch (err) { alert('Error deleting'); }
}

document.getElementById('propertyModal').addEventListener('click', function(e) { if (e.target === this) closeModal(); });