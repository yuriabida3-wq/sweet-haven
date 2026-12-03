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

    const bkPayModeEl = document.querySelector('input[name="bkPayMode"]:checked');
    const wantsMpesa = bkPayModeEl ? bkPayModeEl.value === 'mpesa' : false;
    playCelebration();
    if (wantsMpesa && deposit > 0) {
        triggerBookingStkPush(bookingId, phone, deposit, Object.assign({}, record, {
            packagePrice: pkg.price,
            extraGuestsCost: extraGuests * EXTRA_GUEST_PRICE,
            labelsCost: labelsAdded ? LABEL_ADDON_PRICE : 0
        }));
    }
}

async function triggerBookingStkPush(bookingId, phone, depositAmount, fullRecord) {
    const summaryEl = document.getElementById('thankYouSummary');
    if (!summaryEl) return;
    let box = document.getElementById('mpesaStatusBox');
    if (!box) {
        box = document.createElement('div');
        box.id = 'mpesaStatusBox';
        box.className = 'mpesa-status-box';
        summaryEl.insertBefore(box, summaryEl.firstChild);
    }
    box.innerHTML = '<strong>Sending 50% Deposit Prompt...</strong><br>Sending KSh ' + Number(depositAmount).toLocaleString() + ' M-Pesa STK Push to ' + escapeHtml(phone) + '.';

    try {
        const res = await fetch('/api/pay/stk-push', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderId: bookingId, phone: phone })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
            box.className = 'mpesa-status-box warn';
            box.innerHTML = '<strong>M-Pesa Prompt Notice:</strong> ' + escapeHtml(data.error || 'Could not send prompt right now.') + '<br><span style="font-size:0.78rem;">Your booking (' + escapeHtml(bookingId) + ') is saved. Confirm via WhatsApp below.</span>';
            return;
        }
        box.innerHTML = '<strong>Check Your Phone for M-Pesa PIN!</strong><br>Enter your PIN to pay the 50% deposit (<strong>KSh ' + Number(data.amount).toLocaleString() + '</strong>).'
            + '<div style="margin-top:8px;"><button type="button" id="recheckBkMpesaBtn" class="btn btn-primary" style="padding:7px 14px;font-size:0.8rem;">I Have Paid - Check Status</button></div>';

        const checkOnce = async () => {
            try {
                const sr = await fetch('/api/pay/status?id=' + encodeURIComponent(bookingId));
                if (!sr.ok) return false;
                const sd = await sr.json();
                if (sd.paid) {
                    box.className = 'mpesa-status-box paid';
                    box.innerHTML = '<strong>Deposit Confirmed!</strong> Status: <strong>' + escapeHtml(sd.status) + '</strong>'
                        + (sd.mpesaReceipt ? '<br><strong>M-Pesa Receipt:</strong> ' + escapeHtml(sd.mpesaReceipt) : '');
                    if (window.SweetHavenReceipt && fullRecord) {
                        window.SweetHavenReceipt.save(Object.assign({}, fullRecord, {
                            status: sd.status,
                            mpesaReceipt: sd.mpesaReceipt || ''
                        }));
                    }
                    return true;
                }
                if (sd.failed) {
                    box.className = 'mpesa-status-box warn';
                    box.innerHTML = '<strong>Deposit Not Completed:</strong> ' + escapeHtml(sd.message || 'Cancelled or timed out.')
                        + '<br><button type="button" id="retryBkStkBtn" class="btn btn-primary" style="margin-top:6px;padding:6px 12px;font-size:0.78rem;">Retry M-Pesa Prompt</button>';
                    const rb = document.getElementById('retryBkStkBtn');
                    if (rb) rb.onclick = () => triggerBookingStkPush(bookingId, phone, depositAmount, fullRecord);
                    return true;
                }
            } catch (_) {}
            return false;
        };

        const btn = document.getElementById('recheckBkMpesaBtn');
        if (btn) btn.onclick = () => { checkOnce(); };

        let tries = 0;
        const timer = setInterval(async () => {
            tries++;
            const done = await checkOnce();
            if (done || tries >= 15) clearInterval(timer);
        }, 3000);
    } catch (_) {
        box.className = 'mpesa-status-box warn';
        box.innerText = 'Network issue sending M-Pesa prompt. Your booking is saved; tap WhatsApp below if needed.';
    }
}

function playCelebration() {
    const overlay = document.getElementById('paymentCelebration');
    const container = document.getElementById('confettiContainer');
    container.innerHTML = '';
    const palette = ['#ff4081', '#d81b60', '#7b1fa2', '#38bdf8', '#fbbf24'];
    for (let i = 0; i < 55; i++) {
        const piece = document.createElement('div');
        piece.className = 'css-confetti';
        piece.style.left = Math.random() * 100 + '%';
        piece.style.background = palette[i % palette.length];
        piece.style.animationDelay = (Math.random() * 0.9) + 's';
        piece.style.animationDuration = (1.8 + Math.random() * 1.1) + 's';
        container.appendChild(piece);
    }
    overlay.classList.add('active');
    setTimeout(() => {
        overlay.classList.remove('active');
        document.getElementById('thankYouModal').style.display = 'flex';
    }, 2000);
}

function sendBookingWhatsApp() {
    if (currentBookingWhatsApp) window.open(currentBookingWhatsApp, '_blank');
}

function closeThankYou() {
    document.getElementById('thankYouModal').style.display = 'none';
}
