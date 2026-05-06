require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const multer = require('multer');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data', 'properties.json');
const USERS_FILE = path.join(__dirname, 'data', 'users.json');

// --- IMAGE UPLOAD CONFIG ---
const storage = multer.diskStorage({
    destination: './uploads/',
    filename: (req, file, cb) => cb(null, 'prop-' + Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage });

// Middleware
app.use(express.static(path.join(__dirname)));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ===== HELPER FUNCTIONS =====
function readJSON(file) {
    try { return JSON.parse(fs.readFileSync(file, 'utf8')); } 
    catch { return file.includes('users') ? [] : { properties: [], nextId: 1 }; }
}
function writeJSON(file, data) { fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8'); }

// ===== AUTH MIDDLEWARE =====

// 1. Protect Main Site (Regular Users)
const requireUserAuth = (req, res, next) => {
    const token = req.cookies.userToken;
    if (!token) return res.redirect('/login');
    try { jwt.verify(token, process.env.JWT_SECRET); next(); } 
    catch { res.clearCookie('userToken'); res.redirect('/login'); }
};

// 2. Protect Admin Dashboard & Actions (Agents Only)
const requireAdminAuth = (req, res, next) => {
    const token = req.cookies.adminToken;
    if (!token) return res.status(403).json({ error: 'Access Denied. Agents Only.' });
    try { jwt.verify(token, process.env.JWT_SECRET); next(); } 
    catch { res.clearCookie('adminToken'); res.status(403).json({ error: 'Session Expired.' }); }
};

// 3. Protect Admin Dashboard Page (Redirects to Login Page)
const requireAdminPageAuth = (req, res, next) => {
    const token = req.cookies.adminToken;
    if (!token) return res.redirect('/admin-login');
    try { jwt.verify(token, process.env.JWT_SECRET); next(); } 
    catch { res.clearCookie('adminToken'); res.redirect('/admin-login'); }
};

// ===== AUTH ROUTES =====

// Regular User Register
app.post('/api/auth/register', async (req, res) => {
    const { name, email, password } = req.body;
    const users = readJSON(USERS_FILE);
    if (users.find(u => u.email === email)) return res.status(400).json({ error: 'Email already exists' });
    users.push({ id: Date.now().toString(), name, email, password, createdAt: new Date().toISOString() });
    writeJSON(USERS_FILE, users);
    const token = jwt.sign({ id: users[users.length-1].id, role: 'user' }, process.env.JWT_SECRET, { expiresIn: '24h' });
    res.cookie('userToken', token, { httpOnly: true, maxAge: 24*60*60*1000 });
    res.json({ success: true });
});

// Regular User Login
app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    const users = readJSON(USERS_FILE);
    const user = users.find(u => u.email === email && u.password === password);
    if (!user) return res.status(401).json({ error: 'Invalid email or password' });
    const token = jwt.sign({ id: user.id, role: 'user' }, process.env.JWT_SECRET, { expiresIn: '24h' });
    res.cookie('userToken', token, { httpOnly: true, maxAge: 24*60*60*1000 });
    res.json({ success: true });
});

// Admin Login (Agent)
app.post('/api/auth/admin-login', async (req, res) => {
    const { username, password } = req.body;
    if (username === process.env.ADMIN_USERNAME && password === process.env.ADMIN_PASSWORD) {
        const token = jwt.sign({ role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '24h' });
        res.cookie('adminToken', token, { httpOnly: true, maxAge: 24*60*60*1000 });
        res.json({ success: true });
    } else {
        res.status(401).json({ error: 'Invalid admin credentials' });
    }
});

// Check Auth Status (For UI Buttons)
app.get('/api/auth/status', (req, res) => {
    const adminToken = req.cookies.adminToken;
    const userToken = req.cookies.userToken;
    try {
        if (adminToken) { jwt.verify(adminToken, process.env.JWT_SECRET); return res.json({ role: 'admin' }); }
        if (userToken) { jwt.verify(userToken, process.env.JWT_SECRET); return res.json({ role: 'user' }); }
    } catch (e) {}
    res.json({ role: 'guest' });
});

app.post('/api/auth/logout', (req, res) => {
    res.clearCookie('userToken'); res.clearCookie('adminToken');
    res.json({ success: true });
});

// ===== PROPERTY API ROUTES =====

// GET Properties (Public - Everyone can view)
app.get('/api/properties', (req, res) => {
    try {
        const { search, type, status, price, beds } = req.query;
        const db = readJSON(DATA_FILE);
        let props = db.properties;
        if (search) props = props.filter(p => p.title.toLowerCase().includes(search) || p.location.toLowerCase().includes(search));
        if (type) props = props.filter(p => p.type === type);
        if (status) props = props.filter(p => p.status === status);
        if (price) { const [min, max] = price.split('-').map(Number); props = props.filter(p => (!min || p.price>=min) && (!max || p.price<=max)); }
        if (beds) props = props.filter(p => p.beds >= parseInt(beds));
        res.json(props);
    } catch { res.status(500).json({ error: 'Failed' }); }
});

app.get('/api/properties/:id', (req, res) => {
    const prop = readJSON(DATA_FILE).properties.find(p => p.id === req.params.id);
    prop ? res.json(prop) : res.status(404).json({ error: 'Not found' });
});

// ✅ CREATE Property (AGENT ONLY - Protected by requireAdminAuth)
app.post('/api/properties', requireAdminAuth, upload.single('image'), (req, res) => {
    const db = readJSON(DATA_FILE);
    const newProp = { id: String(db.nextId), ...req.body, image: req.file ? `/uploads/${req.file.filename}` : '', price: +req.body.price, beds: +req.body.beds, baths: +req.body.baths, sqft: +req.body.sqft, createdAt: new Date().toISOString() };
    db.properties.push(newProp); db.nextId++; writeJSON(DATA_FILE, db);
    res.status(201).json(newProp);
});

// ✅ UPDATE Property (AGENT ONLY)
app.put('/api/properties/:id', requireAdminAuth, upload.single('image'), (req, res) => {
    const db = readJSON(DATA_FILE); const idx = db.properties.findIndex(p => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Not found' });
    db.properties[idx] = { ...db.properties[idx], ...req.body, image: req.file ? `/uploads/${req.file.filename}` : db.properties[idx].image, price: +req.body.price, beds: +req.body.beds, baths: +req.body.baths, sqft: +req.body.sqft, updatedAt: new Date().toISOString() };
    writeJSON(DATA_FILE, db); res.json(db.properties[idx]);
});

// ✅ DELETE Property (AGENT ONLY)
app.delete('/api/properties/:id', requireAdminAuth, (req, res) => {
    const db = readJSON(DATA_FILE); const idx = db.properties.findIndex(p => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Not found' });
    db.properties.splice(idx, 1); writeJSON(DATA_FILE, db); res.json({ message: 'Deleted' });
});

app.post('/api/contact', (req, res) => { console.log(' Contact:', req.body); res.json({ success: true }); });

// ===== PAGE ROUTES =====

// Protected Main Site (Regular Users)
const mainPages = { '/': 'index.html', '/listings': 'listings.html', '/details': 'details.html', '/about': 'about.html', '/contact': 'contact.html', '/gallery': 'gallery.html' };
Object.entries(mainPages).forEach(([route, file]) => app.get(route, requireUserAuth, (req, res) => res.sendFile(path.join(__dirname, 'pages', file))));

// Public Auth Pages
app.get('/login', (req, res) => res.sendFile(path.join(__dirname, 'pages', 'login.html')));
app.get('/admin-login', (req, res) => res.sendFile(path.join(__dirname, 'pages', 'admin-login.html')));

// Protected Agent Dashboard (Agents Only)
app.get('/dashboard', requireAdminPageAuth, (req, res) => res.sendFile(path.join(__dirname, 'pages', 'dashboard.html')));

app.use((req, res) => res.status(404).send('404 - Not Found'));

app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
    console.log(` User routes protected. Agent routes secure.`);
});