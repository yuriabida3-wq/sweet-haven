const JSONBIN_BIN_ID = '6aac1335ffd5d1605312a216';
const JSONBIN_READ_KEY = '$2a$10$g/TSA0KoZQx7Q4ZbvAB2.OCgDQeeYRwGtFtY5Ht8.B7F6aXagYdzu';

const FALLBACK_IMG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='200'%3E%3Crect width='100%25' height='100%25' fill='%23fce4ec'/%3E%3Ctext x='50%25' y='52%25' dominant-baseline='middle' text-anchor='middle' fill='%23d81b60' font-family='sans-serif' font-size='18'%3ESweet Haven%3C/text%3E%3C/svg%3E";
let currentProduct = { name: '', price: 0, flavors: [] };
let currentFlavor = '';
let quantity = 1;
let currentOrderWhatsApp = '';

const defaultProducts = [
    { id: 'p1', name: 'Mini Cup', price: 100, desc: 'Small & sweet, perfect for a quick treat.', image: 'https://images.unsplash.com/photo-1575224300306-1b8da36134ec?ixlib=rb-1.2.1&auto=format&fit=crop&w=500&q=80', offer: 'Best Seller', flavors: ['Strawberry', 'Vanilla', 'Bubblegum'] },
    { id: 'p2', name: 'Maxi Cup', price: 159, desc: 'Bigger serving, bigger sweetness.', image: 'https://images.unsplash.com/photo-1601000938259-9e92002320b2?ixlib=rb-1.2.1&auto=format&fit=crop&w=500&q=80', offer: 'Popular', flavors: ['Chocolate', 'Mango', 'Blueberry', 'Cotton Candy'] }
];

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function safeId(id) {
    return String(id ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
}

function sanitizeImageUrl(url) {
    const val = String(url ?? '').trim();
    if (/^(https?:\/\/|data:image\/(png|jpeg|jpg|gif|webp);base64,|logo3\.(png|webp)$)/i.test(val)) return val;
    return 'https://via.placeholder.com/300x200?text=Sweet+Haven';
}

async function loadProductsFromCloud() {
    try {
        try {
            const kvRes = await fetch('/api/products');
            if (kvRes.ok) {
                const kvData = await kvRes.json();
                if (kvData && Array.isArray(kvData.products) && kvData.products.length > 0) {
                    try { localStorage.setItem('sweetHavenProducts', JSON.stringify(kvData.products)); } catch (_) {}
                    return kvData.products;
                }
            }
        } catch (_) {}
        const res = await fetch('https://api.jsonbin.io/v3/b/' + JSONBIN_BIN_ID + '/latest', {
            headers: { 'X-Access-Key': JSONBIN_READ_KEY }
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        let products = (data.record && Array.isArray(data.record.products)) ? data.record.products : [];
        if (products.length === 0) products = defaultProducts;
        try { localStorage.setItem('sweetHavenProducts', JSON.stringify(products)); } catch (_) {}
        return products;
    } catch (e) {
        console.warn('Cloud load failed, using local cache:', e);
        return JSON.parse(localStorage.getItem('sweetHavenProducts')) || defaultProducts;
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    const cached = getProducts();
    renderStoreProducts(cached);
    loadProductsFromCloud().then(fresh => {
        if (JSON.stringify(fresh) !== JSON.stringify(cached)) {
            renderStoreProducts(fresh);
        }
    });
    spawnCandyBackground();
    document.querySelectorAll('a[href^="#"]').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const targetId = this.getAttribute('href');
            if (targetId === '#') return;
            const targetElement = document.querySelector(targetId);
            if (targetElement) targetElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    });
});

function spawnCandyBackground() {
    const bg = document.getElementById('candyBg');
    const candies = ['🍭', '🍬', '🍫', '🧁', '🍩', '🍪', '💗', '💖', '✨'];
    for (let i = 0; i < 15; i++) {
        const el = document.createElement('div');
        el.className = 'candy-float';
        el.innerText = candies[Math.floor(Math.random() * candies.length)];
        el.style.left = Math.random() * 100 + '%';
        el.style.animationDelay = Math.random() * 15 + 's';
        el.style.animationDuration = (12 + Math.random() * 10) + 's';
        el.style.fontSize = (1.2 + Math.random() * 1.5) + 'rem';
        bg.appendChild(el);
    }
}

function getProducts() {
    return JSON.parse(localStorage.getItem('sweetHavenProducts')) || defaultProducts;
}

function renderStoreProducts(products) {
    const grid = document.getElementById('productGrid');
    if (!products) products = getProducts();
    if (products.length === 0) {
        grid.innerHTML = '<p style="text-align: center; width: 100%; color: #888;">No products available right now.</p>';
        return;
    }
    grid.innerHTML = products.map(prod => {
        const flavors = Array.isArray(prod.flavors) ? prod.flavors : [];
        const pid = safeId(prod.id);
        const imgUrl = sanitizeImageUrl(prod.image);
        return `
        <div class="product-card">
            ${prod.offer ? `<div class="badge">${escapeHtml(prod.offer)}</div>` : ''}
            <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(prod.name)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" class="product-img" onerror="this.onerror=null;this.src=FALLBACK_IMG"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='200'%3E%3Crect width='100%25' height='100%25' fill='%23fce4ec'/%3E%3Ctext x='50%25' y='52%25' dominant-baseline='middle' text-anchor='middle' fill='%23d81b60' font-family='sans-serif' font-size='18'%3ESweet Haven%3C/text%3E%3C/svg%3E\"">
            <h3 class="product-title">${escapeHtml(String(prod.name || '').toUpperCase())}</h3>
            <p class="product-desc">🍭 ${escapeHtml(prod.desc)}</p>
            ${flavors.length > 0 ? `<div class="flavor-tags">${flavors.map(f => `<span class="flavor-tag">${escapeHtml(f)}</span>`).join('')}</div>` : ''}
            <div class="product-price">KSh ${Number(prod.price) || 0}</div>
            <button onclick="openOrderModalById('${pid}')" class="btn btn-order">Order Now →</button>
        </div>`;
    }).join('');
}

function openOrderModalById(id) {
    const prod = getProducts().find(p => safeId(p.id) === id);
    if (!prod) return;
    openOrderModal(prod.name, prod.price, prod.flavors || []);
}

function openOrderModal(productName, price, flavors) {
    currentProduct = { name: productName, price: Number(price) || 0, flavors: Array.isArray(flavors) ? flavors : [] };
    currentFlavor = '';
    quantity = 1;
    document.getElementById('modalProductName').value = productName;
    document.getElementById('modalQuantity').value = 1;
    document.getElementById('modalPhone').value = '';
    document.getElementById('modalDestination').value = '';
    document.getElementById('destinationGroup').style.display = 'none';
    document.querySelector('input[name="orderType"][value="Pickup"]').checked = true;

    const flavorGroup = document.getElementById('flavorGroup');
    const flavorOptions = document.getElementById('flavorOptions');
    if (currentProduct.flavors.length > 0) {
        flavorGroup.style.display = 'block';
        flavorOptions.innerHTML = '';
        currentProduct.flavors.forEach((f, i) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'flavor-chip';
            btn.style.animationDelay = (i * 0.08) + 's';
            btn.textContent = f;
            btn.addEventListener('click', () => selectFlavor(f, btn));
            flavorOptions.appendChild(btn);
        });
    } else {
        flavorGroup.style.display = 'none';
        flavorOptions.innerHTML = '';
    }
    updateTotal();
    document.getElementById('orderModal').style.display = 'flex';
}

function selectFlavor(flavor, btn) {
    currentFlavor = flavor;
    document.querySelectorAll('.flavor-chip').forEach(c => c.classList.remove('selected', 'sparkling'));
    btn.classList.add('selected', 'sparkling');
    setTimeout(() => btn.classList.remove('sparkling'), 800);
}

function closeOrderModal() { document.getElementById('orderModal').style.display = 'none'; }
function changeQty(amount) { quantity += amount; if (quantity < 1) quantity = 1; document.getElementById('modalQuantity').value = quantity; updateTotal(); }
function toggleDestination() { const type = document.querySelector('input[name="orderType"]:checked').value; document.getElementById('destinationGroup').style.display = (type === 'Delivery') ? 'block' : 'none'; }
function updateTotal() { let baseTotal = currentProduct.price * quantity; document.getElementById('modalTotalPrice').innerText = (currentProduct.price === 0) ? 'To be confirmed' : 'KSh ' + baseTotal; }

async function submitOrder() {
    const qty = parseInt(document.getElementById('modalQuantity').value, 10) || 1;
    const phone = document.getElementById('modalPhone').value.trim();
    const orderType = document.querySelector('input[name="orderType"]:checked').value;
    const destination = document.getElementById('modalDestination').value.trim();
    const total = currentProduct.price * qty;
    const receiptId = 'SH-' + Math.floor(1000 + Math.random() * 9000);
    if (phone === '') { alert('Please enter your phone number.'); return; }
    if (orderType === 'Delivery' && destination === '') { alert('Please enter your delivery destination.'); return; }
    if (currentProduct.flavors.length > 0 && !currentFlavor) { alert('Please choose your favorite flavor 🍬'); return; }

    const orderRecord = {
        id: receiptId,
        kind: 'order',
        phone,
        item: currentProduct.name,
        flavor: currentFlavor,
        qty,
        type: orderType,
        destination,
        total,
        status: 'Pending',
        date: new Date().toLocaleString()
    };

    let orders = JSON.parse(localStorage.getItem('sweetHavenOrders')) || [];
    orders.push(orderRecord);
    localStorage.setItem('sweetHavenOrders', JSON.stringify(orders));

    try {
        await fetch('/api/orders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(orderRecord)
        });
    } catch (_) {}

    const trackUrl = window.location.origin + '/track.html?id=' + encodeURIComponent(receiptId);

    let message = '*SWEET HAVEN RECEIPT*\n----------------------------\n*Order ID:* ' + receiptId
        + '\n*Customer Phone:* ' + phone
        + '\n*Item:* ' + currentProduct.name
        + (currentFlavor ? '\n*Flavor:* ' + currentFlavor : '')
        + '\n*Quantity:* ' + qty
        + '\n*Order Type:* ' + orderType
        + (orderType === 'Delivery' ? '\n*Destination:* ' + destination + '\n*Delivery Fee:* To be confirmed' : '')
        + (currentProduct.price > 0 ? '\n*Total Amount:* KSh ' + total : '')
        + '\n----------------------------\n*Track Order:* ' + trackUrl;

    if (window.SweetHavenReceipt) { window.SweetHavenReceipt.save(orderRecord); }
    const summaryEl = document.getElementById('thankYouSummary');
    if (summaryEl) {
        summaryEl.innerHTML =
            '<div style="text-align:center;margin-bottom:8px;"><img src="logo3.webp" onerror="this.onerror=null;this.src=\'logo3.png\'" alt="Sweet Haven" style="width:46px;height:46px;border-radius:50%;object-fit:cover;"><div style="font-weight:700;color:#d81b60;">Sweet Haven Official Receipt</div></div>'
            + '<div style="text-align:left;font-size:0.86rem;line-height:1.55;">'
            + '<strong>Order ID:</strong> ' + escapeHtml(receiptId) + '<br>'
            + '<strong>Item:</strong> ' + escapeHtml(currentProduct.name) + (currentFlavor ? ' (' + escapeHtml(currentFlavor) + ')' : '') + ' &times; ' + qty + '<br>'
            + '<strong>Phone:</strong> ' + escapeHtml(phone) + '<br>'
            + '<strong>Type:</strong> ' + escapeHtml(orderType) + (destination ? ' (' + escapeHtml(destination) + ')' : '') + '<br>'
            + '<strong>Total:</strong> ' + (currentProduct.price > 0 ? 'KSh ' + total : 'To be confirmed') + '<br>'
            + '<strong>Status:</strong> Received by Sweet Haven</div>'
            + '<div class="track-share-box">'
            + '<div class="track-share-head"><span class="track-share-dot"></span><span>Sweet Haven Live Tracking</span></div>'
            + '<div class="track-share-sub">Copy &amp; save your link to check status anytime:</div>'
            + '<div class="track-share-row">'
            + '<input type="text" class="track-url-input" value="' + escapeHtml(trackUrl) + '" readonly aria-label="Tracking link">'
            + '<button type="button" class="btn-copy-track" data-copy-track="' + escapeHtml(trackUrl) + '">Copy Link</button>'
            + '</div></div>'
            + '<a href="track.html?id=' + encodeURIComponent(receiptId) + '" class="btn btn-primary" style="display:block;margin-top:12px;text-decoration:none;text-align:center;">Track Your Order Live</a>'
            + '<button type="button" class="btn btn-pdf" data-download-pdf="' + escapeHtml(receiptId) + '" style="width:100%;margin-top:10px;">Download PDF Receipt</button>';
    }

    currentOrderWhatsApp = 'https://wa.me/254740503058?text=' + encodeURIComponent(message);
    closeOrderModal();
    playPaymentCelebration();
}

function playPaymentCelebration() {
    const overlay = document.getElementById('paymentCelebration');
    const container = document.getElementById('confettiContainer');
    container.innerHTML = '';
    const emojis = ['🍭', '🍬', '🍫', '🧁', '🍩', '💗', '✨', '🎉', '🎊', '💖', '🍪'];
    for (let i = 0; i < 60; i++) {
        const c = document.createElement('div');
        c.className = 'confetti-piece';
        c.innerText = emojis[Math.floor(Math.random() * emojis.length)];
        c.style.left = Math.random() * 100 + '%';
        c.style.animationDelay = Math.random() * 1.5 + 's';
        c.style.animationDuration = (2 + Math.random() * 1.5) + 's';
        c.style.fontSize = (1.2 + Math.random() * 1.5) + 'rem';
        container.appendChild(c);
    }
    const burstEmojis = ['✨', '💖', '🍭', '🎉', '🍬', '💕', '⭐', '🌟'];
    burstEmojis.forEach((em, i) => {
        const b = document.createElement('div');
        b.className = 'celebration-burst';
        b.innerText = em;
        const angle = (i / burstEmojis.length) * Math.PI * 2;
        const dist = 130;
        b.style.setProperty('--bx', Math.cos(angle) * dist * 0.6 + 'px');
        b.style.setProperty('--by', Math.sin(angle) * dist * 0.6 + 'px');
        b.style.setProperty('--bx2', Math.cos(angle) * dist + 'px');
        b.style.setProperty('--by2', Math.sin(angle) * dist + 'px');
        b.style.animationDelay = '0.6s';
        document.querySelector('.celebration-center').appendChild(b);
        setTimeout(() => b.remove(), 2200);
    });
    overlay.classList.add('active');
    setTimeout(() => {
        overlay.classList.remove('active');
        document.getElementById('thankYouModal').style.display = 'flex';
    }, 2600);
}

function sendWhatsAppFromThankYou() { if (currentOrderWhatsApp) window.open(currentOrderWhatsApp, '_blank'); }
function closeThankYou() { document.getElementById('thankYouModal').style.display = 'none'; }

(function initProductThemeGlows() {
  const THEME_GLOW_SHADES = [
    '255, 128, 171', // Cotton Candy Pink
    '216, 27, 96',   // Sweet Haven Berry
    '56, 189, 248',  // Fluffy Sky Blue
    '192, 132, 252', // Berry Lavender
    '236, 64, 122',  // Bright Rose
    '251, 113, 133'  // Strawberry Pink
  ];

  function applyProductThemeGlows() {
    const cards = document.querySelectorAll('.product-card');
    let lastIdx = -1;
    cards.forEach((card) => {
      if (card.dataset.themeGlowSet === '1') return;
      let idx = Math.floor(Math.random() * THEME_GLOW_SHADES.length);
      if (THEME_GLOW_SHADES.length > 1 && idx === lastIdx) {
        idx = (idx + 1 + Math.floor(Math.random() * (THEME_GLOW_SHADES.length - 1))) % THEME_GLOW_SHADES.length;
      }
      lastIdx = idx;
      card.style.setProperty('--glow-rgb', THEME_GLOW_SHADES[idx]);
      card.classList.add('theme-glow');
      card.dataset.themeGlowSet = '1';
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyProductThemeGlows);
  } else {
    applyProductThemeGlows();
  }

  const observer = new MutationObserver(() => applyProductThemeGlows());
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
