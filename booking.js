const PACKAGES = {
    mini:        { name: 'Mini Sweet',        limit: 10, price: 4000,  hours: '1.5 hours' },
    little:      { name: 'Little Sweet',      limit: 20, price: 6000,  hours: '3 hours' },
    treat:       { name: 'Sweet Treat',       limit: 40, price: 9500,  hours: '3 hours' },
    celebration: { name: 'Sweet Celebration', limit: 60, price: 13000, hours: '3 hours' }
};
const EXTRA_GUEST_PRICE = 200;
const LABEL_ADDON_PRICE = 2500;
const AVAILABLE_FLAVORS = ['Strawberry', 'Vanilla', 'Bubblegum', 'Blueberry', 'Mango', 'Cotton Candy Classic'];

let selectedPackageKey = 'little';
let selectedFlavors = ['Strawberry', 'Vanilla'];
let currentBookingWhatsApp = '';

function escapeHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function getMinBookingDateStr() {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

document.addEventListener('DOMContentLoaded', () => {
    spawnCloudOrbs();
    const dateInput = document.getElementById('bkDate');
    const minStr = getMinBookingDateStr();
    dateInput.min = minStr;
    dateInput.value = minStr;
    renderFlavorChips();
    recalcBooking();
});

function spawnCloudOrbs() {
    const box = document.getElementById('cloudOrbs');
    if (!box) return;
    const colors = ['#ffc1e3', '#f8bbd0', '#bae6fd', '#e1bee7'];
    for (let i = 0; i < 10; i++) {
        const orb = document.createElement('div');
        orb.className = 'cloud-orb';
        const size = 90 + Math.random() * 140;
        orb.style.width = size + 'px';
        orb.style.height = size + 'px';
        orb.style.left = (Math.random() * 95) + '%';
        orb.style.top = (Math.random() * 95) + '%';
        orb.style.background = colors[i % colors.length];
        orb.style.animationDelay = (Math.random() * 6) + 's';
        orb.style.animationDuration = (14 + Math.random() * 10) + 's';
        box.appendChild(orb);
    }
}

function openPosterModal() {
    document.getElementById('posterLightbox').style.display = 'flex';
}
function closePosterModal() {
    document.getElementById('posterLightbox').style.display = 'none';
}

function toggleLabelsAddon() {
    const cb = document.getElementById('bkLabels');
    cb.checked = !cb.checked;
    recalcBooking();
}

function renderFlavorChips() {
    const box = document.getElementById('bkFlavorChips');
    box.innerHTML = '';
    AVAILABLE_FLAVORS.forEach((flv, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'flavor-chip' + (selectedFlavors.includes(flv) ? ' selected' : '');
        btn.style.animationDelay = (i * 0.06) + 's';
        btn.textContent = flv;
        btn.addEventListener('click', () => {
            if (selectedFlavors.includes(flv)) {
                if (selectedFlavors.length === 1) { alert('Keep at least one flavour selected.'); return; }
                selectedFlavors = selectedFlavors.filter(f => f !== flv);
                btn.classList.remove('selected');
            } else {
                selectedFlavors.push(flv);
                btn.classList.add('selected', 'sparkling');
                setTimeout(() => btn.classList.remove('sparkling'), 700);
            }
        });
        box.appendChild(btn);
    });
}

function selectPackage(key) {
    if (!PACKAGES[key]) return;
    selectedPackageKey = key;
    document.getElementById('bkPackage').value = key;
    document.querySelectorAll('.pkg-tile').forEach(c => {
        c.classList.toggle('selected', c.dataset.pkg === key);
    });
    const guestsInput = document.getElementById('bkGuests');
    if (parseInt(guestsInput.value, 10) < 1 || !guestsInput.value) {
        guestsInput.value = PACKAGES[key].limit;
    }
    recalcBooking();
}

function onPackageDropdownChange() {
    selectPackage(document.getElementById('bkPackage').value);
}

function recalcBooking() {
    const pkg = PACKAGES[selectedPackageKey];
    const guests = Math.max(1, parseInt(document.getElementById('bkGuests').value, 10) || pkg.limit);
    const extraGuests = Math.max(0, guests - pkg.limit);
    const extraCost = extraGuests * EXTRA_GUEST_PRICE;
    const labelsOn = document.getElementById('bkLabels').checked;
    const labelsCost = labelsOn ? LABEL_ADDON_PRICE : 0;
    const total = pkg.price + extraCost + labelsCost;
    const deposit = Math.round(total * 0.5);
    const balance = total - deposit;

    const tile = document.getElementById('addonTileCard');
    const tileStatus = document.getElementById('addonTileStatus');
    if (tile && tileStatus) {
        tile.classList.toggle('active', labelsOn);
        tileStatus.innerText = labelsOn ? 'Added (+KSh 2,500) — tap to remove' : 'Tap to add to your quote below';
    }

    document.getElementById('sumBase').innerText = 'KSh ' + pkg.price.toLocaleString();
    document.getElementById('sumExtraCount').innerText = extraGuests;
    document.getElementById('sumExtra').innerText = 'KSh ' + extraCost.toLocaleString();
    document.getElementById('sumLabels').innerText = 'KSh ' + labelsCost.toLocaleString();
    const rowExtra = document.getElementById('rowExtra'); if (rowExtra) rowExtra.classList.toggle('muted', extraGuests === 0);
    const rowLabels = document.getElementById('rowLabels'); if (rowLabels) rowLabels.classList.toggle('muted', !labelsOn);
    document.getElementById('sumTotal').innerText = 'KSh ' + total.toLocaleString();
    document.getElementById('sumDeposit').innerText = 'KSh ' + deposit.toLocaleString();
    document.getElementById('sumBalance').innerText = 'KSh ' + balance.toLocaleString();

    const zone = document.querySelector('input[name="bkZone"]:checked').value;
    document.getElementById('sumTransportNote').innerText = zone.startsWith('Bungoma')
        ? 'Free transport within Bungoma town.'
        : 'Outside Bungoma town: transport fee applies and will be confirmed on WhatsApp.';

    const tip = document.getElementById('upgradeTip');
    const order = ['mini', 'little', 'treat', 'celebration'];
    const curCost = pkg.price + extraCost;
    let better = null;
    order.forEach(k => {
        if (k === selectedPackageKey) return;
        const p = PACKAGES[k];
        const altCost = p.price + Math.max(0, guests - p.limit) * EXTRA_GUEST_PRICE;
        if (altCost <= curCost && p.limit > pkg.limit) {
            if (!better || altCost < better.cost) better = { key: k, pkg: p, cost: altCost };
        }
    });
    if (better) {
        tip.style.display = 'block';
        tip.innerHTML = `<strong>Save Money Tip:</strong> For ${guests} guests, <strong>${escapeHtml(better.pkg.name)}</strong> costs KSh ${better.cost.toLocaleString()} and includes up to ${better.pkg.hours}. <button type="button" onclick="selectPackage('${better.key}')" style="margin-left:8px;padding:3px 10px;border-radius:10px;border:none;background:#d81b60;color:#fff;cursor:pointer;">Switch</button>`;
    } else {
        tip.style.display = 'none';
    }
}

async function submitBooking() {
    const pkg = PACKAGES[selectedPackageKey];
    const guests = Math.max(1, parseInt(document.getElementById('bkGuests').value, 10) || pkg.limit);
    const name = document.getElementById('bkName').value.trim();
    const phone = document.getElementById('bkPhone').value.trim();
    const eventDate = document.getElementById('bkDate').value;
    const eventType = document.getElementById('bkEventType').value.trim();
    const zone = document.querySelector('input[name="bkZone"]:checked').value;
    const venue = document.getElementById('bkVenue').value.trim();
    const colors = document.getElementById('bkColors').value.trim() || 'Pink & Blue';
    const labelsAdded = document.getElementById('bkLabels').checked;

    if (!name || !phone || !eventDate || !eventType || !venue) { alert('Please fill in all required booking fields.'); return; }
    if (phone.replace(/\D/g, '').length < 9) { alert('Please enter a valid Kenyan phone number.'); return; }
    const minStr = getMinBookingDateStr();
    if (eventDate < minStr) { alert('Bookings must be made at least 5 days ahead (earliest: ' + minStr + ').'); return; }

    const extraGuests = Math.max(0, guests - pkg.limit);
    const total = pkg.price + (extraGuests * EXTRA_GUEST_PRICE) + (labelsAdded ? LABEL_ADDON_PRICE : 0);
    const deposit = Math.round(total * 0.5);
    const balance = total - deposit;
    const bookingId = 'SHB-' + Math.floor(1000 + Math.random() * 9000);

    const record = {
        id: bookingId,
        kind: 'booking',
        name, phone,
        pkg: pkg.name,
        hours: pkg.hours,
        guests, extraGuests,
        labels: labelsAdded,
        eventDate, eventType, zone, venue,
        flavors: selectedFlavors.join(', '),
        colors, total, deposit, balance,
        status: 'Pending Deposit',
        createdAt: new Date().toLocaleString()
    };

    const bookings = JSON.parse(localStorage.getItem('sweetHavenBookings')) || [];
    bookings.push(record);
    localStorage.setItem('sweetHavenBookings', JSON.stringify(bookings));

    try {
        await fetch('/api/orders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(record)
        });
    } catch (_) {}

    const trackUrl = window.location.origin + '/track.html?id=' + encodeURIComponent(bookingId);

    const msg = [
        '*SWEET HAVEN EVENT RECEIPT*',
        '----------------------------',
        '*Booking ID:* ' + bookingId,
        '*Client:* ' + name,
        '*Phone:* ' + phone,
        '*Package:* ' + pkg.name + ' (Up to ' + pkg.limit + ' guests, ' + pkg.hours + ')',
        '*Guests:* ' + guests + (extraGuests ? ' (+' + extraGuests + ' extra)' : ''),
        '*Event Date:* ' + eventDate,
        '*Celebration:* ' + eventType,
        '*Zone:* ' + zone,
        '*Venue:* ' + venue,
        '*Flavours:* ' + selectedFlavors.join(', '),
        '*Colours:* ' + colors,
        '*Themed Labels:* ' + (labelsAdded ? 'Yes (+KSh 2,500)' : 'No'),
        '----------------------------',
        '*Total:* KSh ' + total,
        '*50% Deposit:* KSh ' + deposit,
        '*Balance on Day:* KSh ' + balance,
        '*Track Booking:* ' + trackUrl
    ].join('\n');

    currentBookingWhatsApp = 'https://wa.me/254740503058?text=' + encodeURIComponent(msg);

    if (window.SweetHavenReceipt) {
        window.SweetHavenReceipt.save(Object.assign({}, record, {
            packagePrice: pkg.price,
            extraGuestsCost: extraGuests * EXTRA_GUEST_PRICE,
            labelsCost: labelsAdded ? LABEL_ADDON_PRICE : 0
        }));
    }
    document.getElementById('thankYouSummary').innerHTML =
        '<div style="text-align:center;margin-bottom:8px;"><img src="logo3.webp" onerror="this.onerror=null;this.src=\'logo3.png\'" alt="Sweet Haven" style="width:46px;height:46px;border-radius:50%;object-fit:cover;"><div style="font-weight:700;color:#d81b60;">Sweet Haven Booking Receipt</div></div>'
        + '<div style="text-align:left;font-size:0.85rem;line-height:1.55;">'
        + '<strong>Booking ID:</strong> ' + escapeHtml(bookingId) + '<br>'
        + '<strong>Client:</strong> ' + escapeHtml(name) + ' (' + escapeHtml(phone) + ')<br>'
        + '<strong>Package:</strong> ' + escapeHtml(pkg.name) + ' (' + guests + ' guests)<br>'
        + '<strong>Event Date:</strong> ' + escapeHtml(eventDate) + '<br>'
        + '<strong>Venue:</strong> ' + escapeHtml(venue) + '<br>'
        + '<strong>Total:</strong> KSh ' + total.toLocaleString() + '<br>'
        + '<strong>50% Deposit:</strong> KSh ' + deposit.toLocaleString() + ' | <strong>Balance:</strong> KSh ' + balance.toLocaleString() + '</div>'
        + '<div class="track-share-box">'
            + '<div class="track-share-head"><span class="track-share-dot"></span><span>Sweet Haven Live Tracking</span></div>'
            + '<div class="track-share-sub">Copy &amp; save your link to check status anytime:</div>'
            + '<div class="track-share-row">'
            + '<input type="text" class="track-url-input" value="' + escapeHtml(trackUrl) + '" readonly aria-label="Tracking link">'
            + '<button type="button" class="btn-copy-track" data-copy-track="' + escapeHtml(trackUrl) + '">Copy Link</button>'
            + '</div></div>'
        + '<a href="track.html?id=' + encodeURIComponent(bookingId) + '" class="btn btn-primary" style="display:block;margin-top:12px;text-decoration:none;text-align:center;">Track Your Booking Live</a>'
        + '<button type="button" class="btn btn-pdf" data-download-pdf="' + escapeHtml(bookingId) + '" style="width:100%;margin-top:10px;">Download PDF Receipt</button>';

    startBookingMpesaWaiting(bookingId, phone, deposit, Object.assign({}, record, {
            packagePrice: pkg.price,
            extraGuestsCost: extraGuests * EXTRA_GUEST_PRICE,
            labelsCost: labelsAdded ? LABEL_ADDON_PRICE : 0
        }));
}

async function startBookingMpesaWaiting(bookingId, phone, depositAmount, fullRecord) {
    const waitModal = document.getElementById('mpesaWaitModal');
    const titleEl = document.getElementById('mpesaWaitTitle');
    const msgEl = document.getElementById('mpesaWaitMsg');
    const amtEl = document.getElementById('mpesaWaitAmount');
    const dotsEl = document.getElementById('mpesaWaitDots');
    const errEl = document.getElementById('mpesaWaitError');
    const checkBtn = document.getElementById('mpesaWaitCheckBtn');
    const retryBtn = document.getElementById('mpesaWaitRetryBtn');
    const receiptBtn = document.getElementById('mpesaWaitReceiptBtn');

    if (!waitModal) { playCelebration(); return; }

    let pollTimer = null;
    const stopPoll = () => { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } };

    titleEl.textContent = 'Waiting for M-Pesa PIN';
    msgEl.textContent = 'Sending 50% booking deposit prompt to ' + phone + '. Check your phone and enter your PIN.';
    amtEl.textContent = '50% Deposit: KSh ' + Number(depositAmount).toLocaleString();
    dotsEl.style.display = 'block';
    errEl.style.display = 'none';
    retryBtn.style.display = 'none';
    checkBtn.style.display = 'block';
    waitModal.classList.add('open');

    receiptBtn.onclick = () => {
        stopPoll();
        waitModal.classList.remove('open');
        const ty = document.getElementById('thankYouModal');
        if (ty) ty.style.display = 'flex';
    };

    retryBtn.onclick = () => {
        stopPoll();
        startBookingMpesaWaiting(bookingId, phone, depositAmount, fullRecord);
    };

    try {
        const res = await fetch('/api/pay/stk-push', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderId: bookingId, phone: phone })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
            dotsEl.style.display = 'none';
            titleEl.textContent = 'M-Pesa Prompt Notice';
            errEl.style.display = 'block';
            errEl.textContent = data.error || 'Could not send M-Pesa deposit prompt right now.';
            retryBtn.style.display = 'block';
            return;
        }
        msgEl.textContent = 'Prompt sent to ' + phone + '! Waiting for you to enter your M-Pesa PIN...';

        const checkOnce = async () => {
            try {
                const sr = await fetch('/api/pay/status?id=' + encodeURIComponent(bookingId));
                if (!sr.ok) return false;
                const sd = await sr.json();
                if (sd.paid) {
                    stopPoll();
                    waitModal.classList.remove('open');
                    if (window.SweetHavenReceipt && fullRecord) {
                        window.SweetHavenReceipt.save(Object.assign({}, fullRecord, {
                            status: sd.status,
                            mpesaReceipt: sd.mpesaReceipt || ''
                        }));
                    }
                    playCelebration();
                    return true;
                }
                if (sd.failed) {
                    stopPoll();
                    dotsEl.style.display = 'none';
                    titleEl.textContent = 'Deposit Not Completed';
                    errEl.style.display = 'block';
                    errEl.textContent = sd.message || 'The M-Pesa prompt was cancelled or timed out.';
                    retryBtn.style.display = 'block';
                    return true;
                }
            } catch (_) {}
            return false;
        };

        checkBtn.onclick = () => { checkOnce(); };
        let tries = 0;
        pollTimer = setInterval(async () => {
            tries++;
            const done = await checkOnce();
            if (done || tries >= 20) stopPoll();
        }, 3000);
    } catch (_) {
        dotsEl.style.display = 'none';
        titleEl.textContent = 'Connection Issue';
        errEl.style.display = 'block';
        errEl.textContent = 'Network issue sending M-Pesa prompt. Tap Retry or view your booking receipt.';
        retryBtn.style.display = 'block';
    }
}
