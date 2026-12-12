const FALLBACK_IMG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='200'%3E%3Crect width='100%25' height='100%25' fill='%23fce4ec'/%3E%3Ctext x='50%25' y='52%25' dominant-baseline='middle' text-anchor='middle' fill='%23d81b60' font-family='sans-serif' font-size='18'%3ESweet Haven%3C/text%3E%3C/svg%3E";
let currentProduct = { name: '', price: 0, flavors: [] };
let currentFlavor = '';
let quantity = 1;
let currentOrderWhatsApp = '';

const defaultProducts = [];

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
    return FALLBACK_IMG;
}

async function loadProductsFromCloud() {
    try {
        const kvRes = await fetch('/api/products');
        if (kvRes.ok) {
            const kvData = await kvRes.json();
            if (kvData && Array.isArray(kvData.products)) {
                try { localStorage.setItem('sweetHavenProducts', JSON.stringify(kvData.products)); } catch (_) {}
                return kvData.products;
            }
        }
    } catch (_) {}
    try {
        return JSON.parse(localStorage.getItem('sweetHavenProducts')) || [];
    } catch (_) {
        return [];
    }
}

function catalogSig(arr) {
    if (!Array.isArray(arr)) return '';
    return arr.map(x => (x.id || '') + ':' + (x.price || 0) + ':' + (x.stock ?? '') + ':' + (x.name || '') + ':' + (x.image ? x.image.length : 0)).join('|');
}

document.addEventListener('DOMContentLoaded', () => {
    const cachedProds = getProducts();
    const cachedMerch = getMerch();
    if (cachedProds.length) renderStoreProducts(cachedProds);
    if (cachedMerch.length) renderStoreMerch(cachedMerch);
    applyHeroSettings(getCachedSettings());
    Promise.all([loadProductsFromCloud(), loadMerchFromCloud(), loadSettingsFromCloud()]).then(([freshProds, freshMerch, freshSettings]) => {
        if (!cachedProds.length || catalogSig(freshProds) !== catalogSig(cachedProds)) renderStoreProducts(freshProds);
        if (!cachedMerch.length || catalogSig(freshMerch) !== catalogSig(cachedMerch)) renderStoreMerch(freshMerch);
        if (freshSettings) applyHeroSettings(freshSettings);
    });
    if (window.SweetHavenPayUI && window.SweetHavenPayUI.checkPendingRecovery) {
        window.SweetHavenPayUI.checkPendingRecovery('order', function (draft, sd) {
            const finalRecord = Object.assign({}, draft.record || {}, {
                id: draft.orderId,
                phone: sd.verifiedPhone || draft.phone,
                status: sd.status || 'Paid',
                paymentVerified: true,
                mpesaReceipt: sd.mpesaReceipt || ''
            });
            try {
                const orders = JSON.parse(localStorage.getItem('sweetHavenOrders') || '[]');
                if (!orders.some(o => o.id === finalRecord.id)) {
                    orders.push(finalRecord);
                    localStorage.setItem('sweetHavenOrders', JSON.stringify(orders));
                }
            } catch (_) {}
            if (window.SweetHavenReceipt) window.SweetHavenReceipt.save(finalRecord);
            renderVerifiedOrderSummary(finalRecord);
            playPaymentCelebration();
        });
    }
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
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (let i = 0; i < 8; i++) {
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

function getMerch() {
    try { return JSON.parse(localStorage.getItem('sweetHavenMerch')) || []; } catch (_) { return []; }
}

async function loadMerchFromCloud() {
    try {
        const res = await fetch('/api/merch');
        if (res.ok) {
            const data = await res.json();
            if (data && Array.isArray(data.merch)) {
                try { localStorage.setItem('sweetHavenMerch', JSON.stringify(data.merch)); } catch (_) {}
                return data.merch;
            }
        }
    } catch (_) {}
    return getMerch();
}

function buildCatalogCardHtml(prod, kind) {
    const flavors = Array.isArray(prod.flavors) ? prod.flavors : [];
    const presets = Array.isArray(prod.presets) ? prod.presets : [];
    const pid = safeId(prod.id);
    const imgUrl = sanitizeImageUrl(prod.image);
    const hasStock = prod.stock !== undefined && prod.stock !== null && prod.stock !== '';
    const stockNum = hasStock ? Math.max(0, Number(prod.stock) || 0) : null;
    const lowThresh = Math.max(1, Number(prod.lowStockThreshold) || 5);
    const isSoldOut = hasStock && stockNum <= 0;
    const isLow = hasStock && stockNum > 0 && stockNum <= lowThresh;

    const sc = window.SweetHavenPromo && window.__shSettings ? window.__shSettings.salesConfig : null;
    const pInfo = window.SweetHavenPromo
        ? window.SweetHavenPromo.getItemBadgeInfo({ salesConfig: sc, target: kind === 'merch' ? 'merch' : 'products', unitPrice: Number(prod.price) || 0 })
        : null;

    let badgeText = prod.offer || '';
    if (!badgeText && pInfo && pInfo.badgeText) badgeText = pInfo.badgeText;
    const isPromoBadge = Boolean(pInfo && pInfo.badgeText && badgeText === pInfo.badgeText);

    const stockBadge = isSoldOut
        ? '<span class="stock-badge out">Sold Out</span>'
        : (isLow ? '<span class="stock-badge low">Only ' + stockNum + ' left!</span>' : '');

    const shownFlavors = flavors.slice(0, 3);
    const extraFlavors = Math.max(0, flavors.length - shownFlavors.length);
    const flavorHtml = shownFlavors.length
        ? '<div class="flavor-tags">' + shownFlavors.map((f) => '<span class="flavor-tag">' + escapeHtml(f) + '</span>').join('') + (extraFlavors ? '<span class="flavor-tag">+' + extraFlavors + '</span>' : '') + '</div>'
        : '';

    const presetHint = presets.length > 0
        ? '<span class="preset-tag">' + presets.length + ' bundle option' + (presets.length > 1 ? 's' : '') + '</span>'
        : '';
    const dealHint = (pInfo && pInfo.hintText)
        ? '<span class="sh-promo-hint">' + escapeHtml(pInfo.hintText) + '</span>'
        : '';

    const priceHtml = (pInfo && pInfo.hasImmediateDiscount)
        ? '<div class="product-price"><span class="price-strike">KSh ' + pInfo.originalPrice.toLocaleString() + '</span><span class="price-promo">KSh ' + pInfo.discountedPrice.toLocaleString() + '</span></div>'
        : '<div class="product-price">KSh ' + (Number(prod.price) || 0).toLocaleString() + '</div>';

    return `
    <article class="product-card sh-split-card${isSoldOut ? ' is-sold-out' : ''}" role="button" tabindex="0" onclick="openOrderModalById('${pid}', '${kind}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openOrderModalById('${pid}', '${kind}');}">
        <div class="sh-card-media">
            ${stockBadge}
            ${badgeText ? `<span class="badge${isPromoBadge ? ' promo-badge' : ''}">${escapeHtml(badgeText)}</span>` : ''}
            <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(prod.name)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" class="product-img" onerror="this.onerror=null;this.src=FALLBACK_IMG">
        </div>
        <div class="sh-card-body">
            <h3 class="product-title">${escapeHtml(String(prod.name || '').toUpperCase())}</h3>
            <p class="product-desc">${escapeHtml(prod.desc || 'Tap to view full details, choose flavor & order.')}</p>
            ${flavorHtml}
            <div class="sh-card-hints">${presetHint}${dealHint}</div>
            <div class="sh-card-foot">
                ${priceHtml}
                <span class="btn btn-order sh-card-cta">${isSoldOut ? 'Out of Stock' : 'Tap to Order &rarr;'}</span>
            </div>
        </div>
    </article>`;
}

function renderStoreProducts(products) {
    const grid = document.getElementById('productGrid');
    if (!grid) return;
    if (!products) products = getProducts();
    if (products.length === 0) {
        grid.innerHTML = '<p style="text-align: center; width: 100%; color: #888;">Our fresh cotton candy menu is being stocked — check back shortly!</p>';
        return;
    }
    grid.innerHTML = products.map((p) => buildCatalogCardHtml(p, 'order')).join('');
}

function renderStoreMerch(merchList) {
    const grid = document.getElementById('merchGrid');
    if (!grid) return;
    const list = Array.isArray(merchList) ? merchList : getMerch();
    if (!list.length) {
        grid.innerHTML = '<p style="text-align: center; width: 100%; color: #888;">Official Sweet Haven merchandise dropping soon!</p>';
        return;
    }
    grid.innerHTML = list.map((m) => buildCatalogCardHtml(m, 'merch')).join('');
}



let selectedPresetLabel = '';

function openOrderModalById(id, kind) {
    const itemKind = kind === 'merch' ? 'merch' : 'order';
    const source = itemKind === 'merch' ? getMerch() : getProducts();
    const prod = source.find(p => safeId(p.id) === id);
    if (!prod) return;
    if (prod.stock !== undefined && prod.stock !== null && prod.stock !== '' && Number(prod.stock) <= 0) {
        SweetHavenNotify.toast('Sorry, this item is currently out of stock.','warning');
        return;
    }
    openOrderModal(prod.name, prod.price, prod.flavors || [], {
        id: safeId(prod.id),
        kind: itemKind,
        desc: prod.desc || '',
        image: sanitizeImageUrl(prod.image),
        offer: prod.offer || '',
        presets: Array.isArray(prod.presets) ? prod.presets : [],
        stock: prod.stock,
        lowStockThreshold: prod.lowStockThreshold
    });
}

function openOrderModal(productName, price, flavors, meta) { currentOrderIdemKey = 'ord_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8); if(window.SweetHavenNotify)SweetHavenNotify.clearInline('orderInlineErr');
    const info = meta || {};
    const hasStock = info.stock !== undefined && info.stock !== null && info.stock !== '';
    currentProduct = {
        id: info.id || '',
        kind: info.kind || 'order',
        name: productName,
        price: Number(price) || 0,
        flavors: Array.isArray(flavors) ? flavors : [],
        presets: Array.isArray(info.presets) ? info.presets : [],
        stock: hasStock ? Math.max(0, Number(info.stock) || 0) : null,
        lowStockThreshold: Math.max(1, Number(info.lowStockThreshold) || 5)
    };
    currentFlavor = '';
    selectedPresetLabel = '';
    quantity = 1;
    document.getElementById('modalProductName').value = productName;
    const mTitle = document.getElementById('modalProductTitle');
    if (mTitle) mTitle.textContent = productName || 'Complete Your Order';
    const mImgWrap = document.getElementById('modalProductImgWrap');
    const mImg = document.getElementById('modalProductImg');
    if (mImgWrap && mImg) {
        if (info.image) {
            mImg.src = info.image;
            mImg.alt = productName || 'Sweet Haven Item';
            mImgWrap.style.display = 'block';
        } else {
            mImgWrap.style.display = 'none';
        }
    }
    const mOffer = document.getElementById('modalProductOffer');
    if (mOffer) {
        if (info.offer) {
            mOffer.textContent = info.offer;
            mOffer.style.display = 'inline-block';
        } else {
            mOffer.style.display = 'none';
        }
    }
    const mDesc = document.getElementById('modalProductDesc');
    if (mDesc) {
        mDesc.textContent = info.desc
            ? info.desc
            : 'Tell us what treat or custom pack you would like and enter your Kenyan M-Pesa number below to order.';
    }
    const mUnit = document.getElementById('modalUnitPriceBadge');
    if (mUnit) {
        mUnit.textContent = (Number(price) > 0) ? ('KSh ' + Number(price).toLocaleString() + ' each') : 'Custom Order';
    }
    document.getElementById('modalQuantity').value = 1;
    document.getElementById('modalPhone').value = '';
    var pIn = document.getElementById('modalPromoInput');
    if (pIn) pIn.value = window.__pendingPromoCode || '';
    window.__pendingPromoCode = '';
    document.getElementById('modalDestination').value = '';
    document.getElementById('destinationGroup').style.display = 'none';
    document.querySelector('input[name="orderType"][value="Pickup"]').checked = true;

    const stockAlert = document.getElementById('modalStockAlert');
    if (stockAlert) {
        if (currentProduct.stock !== null && currentProduct.stock <= currentProduct.lowStockThreshold) {
            stockAlert.style.display = 'block';
            stockAlert.textContent = 'Low Stock Alert: Only ' + currentProduct.stock + ' remaining!';
        } else {
            stockAlert.style.display = 'none';
        }
    }

    const presetGroup = document.getElementById('presetGroup');
    const presetOptions = document.getElementById('presetOptions');
    if (presetGroup && presetOptions) {
        const availablePresets = currentProduct.presets.filter(
            (pr) => currentProduct.stock === null || Number(pr.qty) <= currentProduct.stock
        );
        if (availablePresets.length > 0) {
            presetGroup.style.display = 'block';
            presetOptions.innerHTML = '';
            const singleBtn = document.createElement('button');
            singleBtn.type = 'button';
            singleBtn.className = 'preset-chip active';
            singleBtn.textContent = 'Single (1 for KSh ' + currentProduct.price + ')';
            singleBtn.addEventListener('click', () => {
                presetOptions.querySelectorAll('.preset-chip').forEach(c => c.classList.remove('active'));
                singleBtn.classList.add('active');
                quantity = 1;
                selectedPresetLabel = '';
                document.getElementById('modalQuantity').value = 1;
                updateTotal();
            });
            presetOptions.appendChild(singleBtn);

            availablePresets.forEach((pr) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'preset-chip';
                const q = Math.max(1, Number(pr.qty) || 1);
                const p = Math.max(0, Number(pr.price) || 0);
                b.textContent = (pr.label ? pr.label + ': ' : '') + q + ' for KSh ' + p.toLocaleString();
                b.addEventListener('click', () => {
                    presetOptions.querySelectorAll('.preset-chip').forEach(c => c.classList.remove('active'));
                    b.classList.add('active');
                    quantity = q;
                    selectedPresetLabel = pr.label || (q + ' Pack');
                    document.getElementById('modalQuantity').value = q;
                    updateTotal();
                });
                presetOptions.appendChild(b);
            });
        } else {
            presetGroup.style.display = 'none';
            presetOptions.innerHTML = '';
        }
    }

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
    var om = document.getElementById('orderModal'); om.style.display = 'flex'; om.scrollTop = 0; var mc = om.querySelector('.modal-content'); if (mc) mc.scrollTop = 0; requestAnimationFrame(function(){ om.classList.add('is-open'); });
}

function selectFlavor(flavor, btn) {
    currentFlavor = flavor;
    document.querySelectorAll('.flavor-chip').forEach(c => c.classList.remove('selected', 'sparkling'));
    btn.classList.add('selected', 'sparkling');
    setTimeout(() => btn.classList.remove('sparkling'), 800);
}

function closeOrderModal() { var om = document.getElementById('orderModal'); om.classList.remove('is-open'); om.style.display = 'none'; }

function changeQty(amount) {
    quantity += amount;
    if (quantity < 1) quantity = 1;
    if (currentProduct.stock !== null && quantity > currentProduct.stock) {
        quantity = currentProduct.stock;
        SweetHavenNotify.toast('Only ' + currentProduct.stock + ' left in stock.','warning');
    }
    document.getElementById('modalQuantity').value = quantity;
    const presetOptions = document.getElementById('presetOptions');
    if (presetOptions) {
        presetOptions.querySelectorAll('.preset-chip').forEach(c => c.classList.remove('active'));
    }
    selectedPresetLabel = '';
    updateTotal();
}

function toggleDestination() { const type = document.querySelector('input[name="orderType"]:checked').value; document.getElementById('destinationGroup').style.display = (type === 'Delivery') ? 'block' : 'none'; }

function computeCurrentOrderTotal() {
    const presets = Array.isArray(currentProduct.presets) ? currentProduct.presets : [];
    const matched = presets.find((pr) => Number(pr.qty) === quantity && Number(pr.price) > 0);
    const subtotal = matched ? Number(matched.price) : (currentProduct.price * quantity);
    const presetLabel = matched ? (matched.label || (quantity + ' Pack Preset')) : '';
    const promoEl = document.getElementById('modalPromoInput');
    const promoCode = promoEl ? promoEl.value.trim().toUpperCase() : '';
    const sc = (window.__shSettings && window.__shSettings.salesConfig) ? window.__shSettings.salesConfig : null;
    if (window.SweetHavenPromo && sc && subtotal > 0) {
        const target = currentProduct.kind === 'merch' ? 'merch' : 'products';
        const d = window.SweetHavenPromo.evaluateDiscounts({
            salesConfig: sc,
            target: target,
            subtotal: subtotal,
            qty: quantity,
            promoCode: promoCode
        });
        return {
            subtotal: d.subtotal,
            discountAmount: d.discountAmount,
            discountLabel: d.discountLabel,
            appliedCode: d.appliedCode,
            codeInvalidReason: d.codeInvalidReason,
            freeDelivery: d.freeDelivery,
            nudge: d.nudge,
            total: d.finalTotal,
            presetLabel: presetLabel,
            promoCode: promoCode
        };
    }
    return { subtotal: subtotal, discountAmount: 0, discountLabel: '', appliedCode: '', codeInvalidReason: '', freeDelivery: false, nudge: '', total: subtotal, presetLabel: presetLabel, promoCode: promoCode };
}

function applyModalPromo() {
    updateTotal();
}

function updateTotal() {
    const submitBtn = document.getElementById('ordSubmitBtn') || document.querySelector('#orderModal button[onclick*="submitOrder"]');
    const calc = computeCurrentOrderTotal();
    if (submitBtn && !submitBtn.disabled) submitBtn.textContent = calc.total > 0 ? ('Pay KSh ' + calc.total.toLocaleString() + ' with M-Pesa') : 'Request Custom Quote';
    const row = document.getElementById('modalDiscountRow');
    const lbl = document.getElementById('modalDiscountLabel');
    const val = document.getElementById('modalDiscountValue');
    const fb = document.getElementById('modalPromoFeedback');
    const nudgeEl = document.getElementById('modalNudgeBox');
    const freeEl = document.getElementById('modalFreeDeliveryBadge');

    if (row && lbl && val) {
        if (calc.discountAmount > 0) {
            row.style.display = 'flex';
            lbl.textContent = calc.discountLabel || 'Discount Applied';
            val.textContent = '-KSh ' + calc.discountAmount.toLocaleString();
        } else {
            row.style.display = 'none';
        }
    }
    if (fb) {
        if (calc.codeInvalidReason) {
            fb.style.color = '#b91c1c';
            fb.textContent = calc.codeInvalidReason;
        } else if (calc.appliedCode) {
            fb.style.color = '#15803d';
            fb.textContent = 'Promo code ' + calc.appliedCode + ' applied!';
        } else {
            fb.textContent = '';
        }
    }
    if (nudgeEl) {
        if (calc.nudge) {
            nudgeEl.style.display = 'block';
            nudgeEl.textContent = calc.nudge;
        } else {
            nudgeEl.style.display = 'none';
        }
    }
    if (freeEl) {
        freeEl.style.display = calc.freeDelivery ? 'inline-block' : 'none';
    }
    document.getElementById('modalTotalPrice').innerText = (currentProduct.price === 0 && calc.total === 0)
        ? 'To be confirmed'
        : ('KSh ' + calc.total.toLocaleString() + (calc.presetLabel ? ' (Bundle Applied)' : ''));
}

let isSubmittingOrder = false;
let currentOrderIdemKey = '';
async function submitOrder() {
    if (isSubmittingOrder) return;
    const submitBtn = document.getElementById('ordSubmitBtn') || document.querySelector('#orderModal button[onclick*="submitOrder"]');
    const name = document.getElementById('modalName') ? document.getElementById('modalName').value.trim() : '';
    const qty = parseInt(document.getElementById('modalQuantity').value, 10) || 1;
    const phone = document.getElementById('modalPhone').value.trim();
    const orderType = document.querySelector('input[name="orderType"]:checked').value;
    const destination = document.getElementById('modalDestination').value.trim();
    const calc = computeCurrentOrderTotal();
    const total = calc.total;
    const prefix = currentProduct.kind === 'merch' ? 'SHM-' : 'SH-';
    const receiptId = prefix + Math.floor(1000 + Math.random() * 9000);

    if (document.getElementById('modalName') && name.length < 2) { SweetHavenNotify.inline('orderInlineErr','Step 1: Enter your full name for your receipt & delivery.','error','#modalName'); return; }
    if (phone.replace(/\D/g, '').length < 9) { SweetHavenNotify.inline('orderInlineErr','Please enter a valid Kenyan M-Pesa phone number.','error','#orderModal input[type=tel]'); return; }
    if (orderType === 'Delivery' && destination === '') { SweetHavenNotify.inline('orderInlineErr','Please enter your delivery destination.','error','#orderModal input[type=text]'); return; }
    if (currentProduct.flavors.length > 0 && !currentFlavor) { SweetHavenNotify.inline('orderInlineErr','Please choose your favorite flavor.','warning'); return; }
    if (currentProduct.stock !== null && qty > currentProduct.stock) { SweetHavenNotify.inline('orderInlineErr','Only ' + currentProduct.stock + ' left in stock.','warning'); return; }
    if (!total || total <= 0) {
        SweetHavenNotify.inline('orderInlineErr','Items without a fixed price must be requested via the Inquiry Inbox or WhatsApp.','warning');
        return;
    }

    const orderRecord = {
        id: receiptId,
        kind: currentProduct.kind || 'order',
        name,
        productId: currentProduct.id || '',
        phone,
        item: currentProduct.name,
        flavor: currentFlavor,
        presetLabel: calc.presetLabel,
        promoCode: calc.appliedCode || calc.promoCode || '',
        subtotal: calc.subtotal,
        discountAmount: calc.discountAmount || 0,
        discountLabel: calc.discountLabel || '',
        freeDelivery: Boolean(calc.freeDelivery),
        qty,
        type: orderType,
        destination,
        idempotencyKey: (currentOrderIdemKey || 'ord_' + Date.now().toString(36)) + '_' + qty + '_' + phone.replace(/\D/g, '').slice(-9) + '_' + total,
        total,
        paymentVerified: false,
        status: 'Awaiting Payment',
        date: new Date().toLocaleString()
    };

    isSubmittingOrder = true;
    if (submitBtn) {
        submitBtn.dataset.origText = submitBtn.textContent;
        submitBtn.textContent = 'Sending M-Pesa Request...';
        submitBtn.classList.add('sh-btn-busy');
        submitBtn.disabled = true;
    }
    try {
        const res = await fetch('/api/orders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(orderRecord)
        });
        const srv = await res.json().catch(() => ({}));
        if (!res.ok) {
            SweetHavenNotify.inline('orderInlineErr','Step 1 failed (' + (srv.errorCode || 'ORDER_ERROR') + '): ' + (srv.error || 'Could not save order. Please try again.'),'error');
            return;
        }
        if (srv.id) orderRecord.id = srv.id;
        if (typeof srv.total === 'number') orderRecord.total = srv.total;
        if (typeof srv.subtotal === 'number') orderRecord.subtotal = srv.subtotal;
        if (typeof srv.discountAmount === 'number') orderRecord.discountAmount = srv.discountAmount;
        if (srv.discountLabel) orderRecord.discountLabel = srv.discountLabel;
        if (typeof srv.freeDelivery === 'boolean') orderRecord.freeDelivery = srv.freeDelivery;
    } catch (_) {
        SweetHavenNotify.inline('orderInlineErr','Network error connecting to Sweet Haven checkout. Please try again.','error');
        return;
    } finally {
        isSubmittingOrder = false;
        if (submitBtn) {
            submitBtn.textContent = submitBtn.dataset.origText || ('Pay KSh ' + Number(total || 0).toLocaleString() + ' with M-Pesa');
            submitBtn.classList.remove('sh-btn-busy');
            submitBtn.disabled = false;
        }
    }

    closeOrderModal();
    startMpesaWaitingFlow(orderRecord.id, phone, orderRecord.total, orderRecord);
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

function renderVerifiedOrderSummary(finalRecord) {
    const orderId = finalRecord.id;
    const trackUrl = window.location.origin + '/track.html?id=' + encodeURIComponent(orderId);
    const waNum = (window.SweetHavenPromo && window.SweetHavenPromo.getContactInfo)
        ? (window.SweetHavenPromo.getContactInfo().whatsappNumber || '254740503058')
        : '254740503058';

    const waLines = [
        '*SWEET HAVEN VERIFIED ORDER*',
        '*Order ID:* ' + orderId,
        finalRecord.mpesaReceipt ? ('*M-Pesa Receipt:* ' + finalRecord.mpesaReceipt) : '',
        '*Item:* ' + finalRecord.item + (finalRecord.flavor ? ' (' + finalRecord.flavor + ')' : '') + ' x ' + finalRecord.qty,
        '*Total Paid:* KSh ' + Number(finalRecord.total || 0).toLocaleString(),
        '*Fulfillment:* ' + finalRecord.type + (finalRecord.destination ? ' (' + finalRecord.destination + ')' : ''),
        '*Live Tracking:* ' + trackUrl
    ].filter(Boolean).join('\n');
    currentOrderWhatsApp = 'https://wa.me/' + String(waNum).replace(/\D/g, '') + '?text=' + encodeURIComponent(waLines);

    const summaryEl = document.getElementById('thankYouSummary');
    if (!summaryEl) return;

    summaryEl.innerHTML =
        '<div class="sh-ty-receipt-box">'
        + '<div class="sh-ty-row"><span>Order Ref</span><strong>' + escapeHtml(orderId) + '</strong></div>'
        + (finalRecord.name ? '<div class="sh-ty-row"><span>Customer</span><strong>' + escapeHtml(finalRecord.name) + '</strong></div>' : '')
        + (finalRecord.mpesaReceipt ? '<div class="sh-ty-row"><span>M-Pesa Ref</span><strong>' + escapeHtml(finalRecord.mpesaReceipt) + '</strong></div>' : '')
        + '<div class="sh-ty-row"><span>Treat</span><strong>' + escapeHtml(finalRecord.item) + (finalRecord.flavor ? ' (' + escapeHtml(finalRecord.flavor) + ')' : '') + ' &times; ' + finalRecord.qty + '</strong></div>'
        + '<div class="sh-ty-row"><span>Total Paid</span><strong>KSh ' + Number(finalRecord.total || 0).toLocaleString() + '</strong></div>'
        + '<div class="sh-ty-row"><span>Delivery / Pickup</span><strong>' + escapeHtml(finalRecord.type) + (finalRecord.destination ? ' &middot; ' + escapeHtml(finalRecord.destination) : '') + '</strong></div>'
        + '</div>'
        + '<div class="sh-ty-actions">'
        + '<button type="button" class="sh-ty-dl-btn" data-download-pdf="' + escapeHtml(orderId) + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> Download Official PDF Receipt</button>'
        + '<div class="track-share-box">'
        + '<div class="track-share-head"><span class="track-share-dot"></span><span>Live Tracking Link</span></div>'
        + '<div class="track-share-row">'
        + '<input type="text" class="track-url-input" value="' + escapeHtml(trackUrl) + '" readonly aria-label="Tracking link">'
        + '<button type="button" class="btn-copy-track" data-copy-track="' + escapeHtml(trackUrl) + '">Copy</button>'
        + '</div>'
        + '<a href="track.html?id=' + encodeURIComponent(orderId) + '" class="btn btn-outline" style="display:block;margin-top:8px;text-decoration:none;text-align:center;border-color:#f48fb1;color:#ad1457;font-size:0.86rem;">Open Live Tracking &rarr;</a>'
        + '</div>'
        + '<button type="button" class="sh-ty-wa-btn" onclick="sendWhatsAppFromThankYou()"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.46 0 .1 5.36.1 11.96c0 2.1.55 4.16 1.6 5.97L0 24l6.24-1.64a11.9 11.9 0 0 0 5.82 1.49h.01c6.6 0 11.96-5.36 11.96-11.96 0-3.19-1.24-6.19-3.51-8.41zm-8.46 18.35h-.01a9.9 9.9 0 0 1-5.05-1.38l-.36-.21-3.7.97.99-3.61-.24-.37a9.9 9.9 0 0 1-1.52-5.27c0-5.47 4.45-9.92 9.93-9.92 2.65 0 5.14 1.03 7.01 2.91a9.86 9.86 0 0 1 2.9 7.02c0 5.47-4.45 9.92-9.95 9.92zm5.44-7.43c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.14-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 201-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35z"/></svg> Send Confirmation on WhatsApp</button>'
        + '</div>';
}

async function startMpesaWaitingFlow(orderId, phone, amount, baseRecord) {
    if (!window.SweetHavenPayUI) return;
    window.SweetHavenPayUI.runCheckout({
        orderId: orderId,
        phone: phone,
        amount: amount,
        kind: 'order',
        recordSnapshot: baseRecord,
        onPaid: function (sd) {
            const finalRecord = Object.assign({}, baseRecord, {
                id: orderId,
                phone: sd.verifiedPhone || phone,
                status: sd.status || 'Paid',
                paymentVerified: true,
                mpesaReceipt: sd.mpesaReceipt || ''
            });
            try {
                currentOrderIdemKey = '';
                const orders = JSON.parse(localStorage.getItem('sweetHavenOrders') || '[]');
                const ex = orders.findIndex(x => x && x.id === finalRecord.id);
                if (ex >= 0) orders[ex] = finalRecord; else orders.push(finalRecord);
                localStorage.setItem('sweetHavenOrders', JSON.stringify(orders));
            } catch (_) {}
            if (window.SweetHavenReceipt) window.SweetHavenReceipt.save(finalRecord);
            renderVerifiedOrderSummary(finalRecord);
            playPaymentCelebration();
        }
    });
}

// ============ HALL OF FAME VAULT & ANIMATIONS ============
let hofUnlocked = false;
let hofEntriesCache = null;

async function fetchHofEntries() {
    try {
        const res = await fetch('/api/hall-of-fame');
        if (res.ok) {
            const data = await res.json();
            if (data && Array.isArray(data.entries)) {
                try { localStorage.setItem('sweetHavenHof', JSON.stringify(data.entries)); } catch (_) {}
                hofEntriesCache = data.entries;
                return data.entries;
            }
        }
    } catch (_) {}
    try {
        const local = JSON.parse(localStorage.getItem('sweetHavenHof') || '[]');
        hofEntriesCache = Array.isArray(local) ? local : [];
        return hofEntriesCache;
    } catch (_) { return []; }
}

function renderHofCards(entries) {
    const grid = document.getElementById('hofGrid');
    if (!grid) return;
    if (!entries || entries.length === 0) {
        grid.innerHTML = '<div class="hof-card" style="grid-column:1/-1;max-width:460px;margin:0 auto;"><span class="hof-rank-pill">Sweet Haven VIP</span><h3 class="hof-name">First Legends Coming Soon</h3><p class="hof-desc">Order your favourite treats or book our live station to earn a spot in the Sweet Haven Hall of Fame!</p></div>';
        return;
    }
    grid.innerHTML = entries.map((e, idx) => {
        const imgSrc = sanitizeImageUrl(e.image) || FALLBACK_IMG;
        const badge = escapeHtml(e.badge || 'Sweet Legend');
        const delay = (idx * 0.12).toFixed(2);
        return '<div class="hof-card" style="animation-delay:' + delay + 's;">'
            + '<span class="hof-rank-pill">' + badge + '</span>'
            + '<div class="hof-avatar-ring"><img class="hof-avatar" src="' + escapeHtml(imgSrc) + '" alt="' + escapeHtml(e.name) + '" onerror="this.onerror=null;this.src=FALLBACK_IMG"></div>'
            + '<h3 class="hof-name">' + escapeHtml(e.name) + '</h3>'
            + '<p class="hof-desc">' + escapeHtml(e.description) + '</p>'
            + '</div>';
    }).join('');
}

function spawnHofSparks() {
    const layer = document.getElementById('hofBurstLayer');
    if (!layer) return;
    layer.innerHTML = '';
    const colors = ['#ff80ab', '#d81b60', '#fbbf24', '#38bdf8', '#c084fc'];
    for (let i = 0; i < 24; i++) {
        const sp = document.createElement('span');
        sp.className = 'hof-spark';
        const angle = (i / 24) * Math.PI * 2;
        const dist = 70 + Math.random() * 140;
        sp.style.setProperty('--tx', Math.round(Math.cos(angle) * dist) + 'px');
        sp.style.setProperty('--ty', Math.round(Math.sin(angle) * dist) + 'px');
        sp.style.background = colors[i % colors.length];
        layer.appendChild(sp);
    }
    setTimeout(() => { layer.innerHTML = ''; }, 1000);
}

async function unlockHallOfFame() {
    const vault = document.getElementById('hofVaultCard');
    const stage = document.getElementById('hofStage');
    if (!vault || !stage) return;
    if (hofUnlocked) {
        stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
    }
    hofUnlocked = true;
    const entriesPromise = fetchHofEntries();
    vault.classList.add('unlocking');
    spawnHofSparks();

    setTimeout(async () => {
        const entries = await entriesPromise;
        vault.style.display = 'none';
        renderHofCards(entries);
        stage.classList.add('unlocked');
    }, 680);
}

window.unlockHallOfFame = unlockHallOfFame;


function getCachedSettings() {
    try { return JSON.parse(localStorage.getItem('sweetHavenSiteSettings') || 'null'); } catch (_) { return null; }
}

function applyHeroSettings(settings) {
    const el = document.getElementById('heroPriceBadge');
    if (!el || !settings || settings.heroPriceBadge === undefined) return;
    const text = String(settings.heroPriceBadge || '').trim();
    if (!text) {
        el.style.display = 'none';
    } else {
        el.textContent = text;
        el.style.display = 'inline-block';
    }
}

async function loadSettingsFromCloud() {
    try {
        const res = await fetch('/api/settings');
        if (res.ok) {
            const data = await res.json();
            if (data && data.settings) {
                try { localStorage.setItem('sweetHavenSiteSettings', JSON.stringify(data.settings)); } catch (_) {}
                return data.settings;
            }
        }
    } catch (_) {}
    return getCachedSettings();
}

function toggleVendorInquiryExtras() {
    const topicEl = document.getElementById('inqTopic');
    const extras = document.getElementById('inqVendorExtras');
    const msgEl = document.getElementById('inqMessage');
    if (!topicEl || !extras) return;
    const isVendor = topicEl.value === 'Hire Sweet Haven as Event Vendor' || topicEl.value === 'Event Live Station';
    extras.style.display = isVendor ? 'block' : 'none';
    if (msgEl) {
        msgEl.placeholder = isVendor
            ? 'Tell us about your event venue, hours needed, vendor booth terms, or preferred packages...'
            : 'Tell us your question, preferred flavors, quantity, town, or event date...';
    }
}

function openInquiryModal(presetTopic) { if(window.SweetHavenNotify)SweetHavenNotify.clearInline('inquiryInlineErr');
    const m = document.getElementById('inquiryModal');
    const formWrap = document.getElementById('inquiryFormWrap');
    const okWrap = document.getElementById('inquirySuccessWrap');
    if (formWrap) formWrap.style.display = 'block';
    if (okWrap) okWrap.style.display = 'none';
    ['inqName', 'inqPhone', 'inqLocation', 'inqMessage', 'inqEventDate', 'inqCrowd'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    const topicEl = document.getElementById('inqTopic');
    if (topicEl && presetTopic) topicEl.value = presetTopic;
    toggleVendorInquiryExtras();
    if (m) m.style.display = 'flex';
}

function closeInquiryModal() {
    const m = document.getElementById('inquiryModal');
    if (m) m.style.display = 'none';
}

async function submitInquiry() {
    const name = (document.getElementById('inqName') && document.getElementById('inqName').value || '').trim();
    const phone = (document.getElementById('inqPhone') && document.getElementById('inqPhone').value || '').trim();
    const location = (document.getElementById('inqLocation') && document.getElementById('inqLocation').value || '').trim();
    const topic = (document.getElementById('inqTopic') && document.getElementById('inqTopic').value || 'General Question').trim();
    const evDate = (document.getElementById('inqEventDate') && document.getElementById('inqEventDate').value || '').trim();
    const evCrowd = (document.getElementById('inqCrowd') && document.getElementById('inqCrowd').value || '').trim();
    const rawMsg = (document.getElementById('inqMessage') && document.getElementById('inqMessage').value || '').trim();
    const extraParts = [];
    if (evDate) extraParts.push('Event Date: ' + evDate);
    if (evCrowd) extraParts.push('Crowd/Event: ' + evCrowd);
    const message = extraParts.length ? ('[' + extraParts.join(' | ') + '] ' + rawMsg) : rawMsg;

    if (!name) { SweetHavenNotify.inline('inquiryInlineErr','Please enter your name.','error','#inquiryModal input[type=text]'); return; }
    if (phone.replace(/\D/g, '').length < 9) { SweetHavenNotify.inline('inquiryInlineErr','Please enter a valid Kenyan phone number.','error','#inquiryModal input[type=tel]'); return; }
    if (!message || message.length < 3) { SweetHavenNotify.inline('inquiryInlineErr','Please write your inquiry or message.','error','#inquiryModal textarea'); return; }

    const btn = document.getElementById('inqSubmitBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }
    try {
        const res = await fetch('/api/inquiries', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, phone, location, topic, message })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
            SweetHavenNotify.inline('inquiryInlineErr',data.error || 'Could not send message. Please try again.','error');
            return;
        }
        const refEl = document.getElementById('inqRefText');
        if (refEl) refEl.textContent = data.id || 'Sent';
        const fw = document.getElementById('inquiryFormWrap');
        const sw = document.getElementById('inquirySuccessWrap');
        if (fw) fw.style.display = 'none';
        if (sw) sw.style.display = 'block';
    } catch (_) {
        SweetHavenNotify.inline('inquiryInlineErr','Network error sending message. Please check your connection and try again.','error');
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Send Message to Inbox 💌'; }
    }
}

function toggleShDrawer(open) {
    const d = document.getElementById('shDrawer');
    const b = document.getElementById('shDrawerBackdrop');
    if (!d || !b) return;
    const isOpen = typeof open === 'boolean' ? open : !d.classList.contains('open');
    d.classList.toggle('open', isOpen);
    b.classList.toggle('open', isOpen);
}

// === SWEET HAVEN PROMO ENGINE PATCH ===
window.__shSettings = (window.SweetHavenPromo && window.SweetHavenPromo.getCachedSettings()) || {};
function renderPublicDealsBanner(settings) {
    window.__shSettings = settings || window.__shSettings;
    var wrap = document.getElementById('shDealsBannerWrap');
    if (wrap && window.SweetHavenPromo && window.__shSettings) {
        window.SweetHavenPromo.renderDealsShowcase(wrap, window.__shSettings.salesConfig, {
            target: 'all',
            onPickCode: function(code) {
                window.__pendingPromoCode = code;
                var inp = document.getElementById('modalPromoInput');
                if (inp) { inp.value = code; updateTotal(); }
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(code).catch(function(){});
                }
                var grid = document.getElementById('productGrid');
                if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    }
}
document.addEventListener('DOMContentLoaded', function() {
    var applyAll = function(s) {
        if (!s) return;
        window.__shSettings = s;
        if (typeof applyHeroSettings === 'function') applyHeroSettings(s);
        if (window.SweetHavenPromo && window.SweetHavenPromo.applyContactInfo) window.SweetHavenPromo.applyContactInfo(s.contactInfo);
        renderPublicDealsBanner(s);
        if (typeof renderStoreProducts === 'function') renderStoreProducts();
        if (typeof renderMerchSection === 'function') renderMerchSection();
    };
    if (window.SweetHavenPromo) {
        window.SweetHavenPromo.loadSettings(applyAll);
    }
    var pi = document.getElementById('modalPromoInput');
    if (pi) pi.addEventListener('keydown', function(e) { if (e.key === 'Enter') { e.preventDefault(); applyModalPromo(); } });
});
window.applyModalPromo = applyModalPromo;

function openTermsModal() {
    var m = document.getElementById('termsModal');
    if (m) { m.style.display = 'flex'; requestAnimationFrame(function(){ m.classList.add('is-open'); }); }
}
function closeTermsModal() {
    var m = document.getElementById('termsModal');
    if (m) { m.classList.remove('is-open'); m.style.display = 'none'; }
}
window.openTermsModal = openTermsModal;
window.closeTermsModal = closeTermsModal;
