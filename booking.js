function getBookingDefaults() {
  return window.SweetHavenPromo ? window.SweetHavenPromo.DEFAULT_BOOKING_CONFIG : {
    kicker: 'Live Cotton Candy Station',
    heroTitle: 'Make Your Celebration Sweeter!',
    heroSubtitle: 'Sweet moments. Fluffy clouds. Unforgettable celebrations. Bring our live cotton candy stand, attendant, and custom treats straight to your event.',
    promoHighlight: '',
    minDaysAhead: 5,
    depositPercent: 50,
    extraGuestPrice: 200,
    labelsAddonPrice: 2500,
    labelsAddonTitle: 'Themed Cup Labels Add-on',
    labelsAddonNote: 'Personalise each cup with the guest of honour name or event logo.',
    includesNote: 'Live cotton candy station, dedicated server, ingredients & cones included.',
    durationRibbon: 'Packages run 1.5 - 3 hours of fresh live spinning.',
    transportFreeLabel: 'Bungoma Town (Free transport)',
    transportFreeNote: 'Free transport within Bungoma town.',
    transportOutsideLabel: 'Outside Bungoma Town (Transport fee applies)',
    transportOutsideNote: 'Events outside Bungoma town attract a small transport fee.',
    flavors: ['Strawberry', 'Vanilla', 'Bubblegum', 'Blueberry', 'Mango', 'Cotton Candy Classic'],
    packages: [
      { key: 'mini', name: 'Mini Sweet', badge: 'Intimate', limit: 10, price: 4000, hours: '1.5 hours', offerText: '', active: true },
      { key: 'little', name: 'Little Sweet', badge: 'Most Popular', limit: 20, price: 6000, hours: '3 hours', offerText: '', active: true },
      { key: 'treat', name: 'Sweet Treat', badge: 'Great Value', limit: 40, price: 9500, hours: '3 hours', offerText: '', active: true },
      { key: 'celebration', name: 'Sweet Celebration', badge: 'Big Events', limit: 60, price: 13000, hours: '3 hours', offerText: '', active: true }
    ]
  };
}

let BOOKING_CFG = getBookingDefaults();
let SALES_CFG = window.SweetHavenPromo ? window.SweetHavenPromo.DEFAULT_SALES_CONFIG : { bannerText: '', freeDeliveryMin: 0, rules: [] };
let PACKAGES = {};
let PACKAGE_ORDER = [];
let EXTRA_GUEST_PRICE = 200;
let LABEL_ADDON_PRICE = 2500;
let AVAILABLE_FLAVORS = ['Strawberry', 'Vanilla', 'Bubblegum', 'Blueberry', 'Mango', 'Cotton Candy Classic'];
let selectedPackageKey = 'little';
let selectedFlavors = ['Strawberry', 'Vanilla'];
let currentBookingWhatsApp = '';

function escapeHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function getMinBookingDateStr() {
  const days = Math.max(0, Number(BOOKING_CFG.minDaysAhead !== undefined ? BOOKING_CFG.minDaysAhead : 5) || 0);
  const d = new Date();
  d.setDate(d.getDate() + days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return yyyy + '-' + mm + '-' + dd;
}

function daysAheadFromDateStr(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return 0;
  const keNow = new Date(Date.now() + 3 * 3600 * 1000);
  const todayUtc = Date.UTC(keNow.getUTCFullYear(), keNow.getUTCMonth(), keNow.getUTCDate());
  const parts = String(dateStr).split('-').map(Number);
  return Math.round((Date.UTC(parts[0], parts[1] - 1, parts[2]) - todayUtc) / 86400000);
}

function spawnCloudOrbs() {
  const box = document.getElementById('cloudOrbs');
  if (!box || box.children.length > 0) return;
  const colors = ['#ffc1e3', '#f8bbd0', '#bae6fd', '#e1bee7'];
  for (let i = 0; i < 6; i++) {
    const orb = document.createElement('div');
    orb.className = 'cloud-orb';
    const size = 90 + Math.random() * 140;
    orb.style.width = size + 'px';
    orb.style.height = size + 'px';
    orb.style.background = colors[i % colors.length];
    orb.style.left = Math.round(Math.random() * 90) + '%';
    orb.style.top = Math.round(Math.random() * 90) + '%';
    orb.style.animationDelay = (-i * 3) + 's';
    box.appendChild(orb);
  }
}

function applyCloudBookingSettings(settings) {
  const norm = window.SweetHavenPromo ? window.SweetHavenPromo.normalizeSettings(settings) : { bookingConfig: getBookingDefaults(), salesConfig: SALES_CFG };
  BOOKING_CFG = norm.bookingConfig;
  SALES_CFG = norm.salesConfig;

  EXTRA_GUEST_PRICE = Math.max(0, Number(BOOKING_CFG.extraGuestPrice !== undefined ? BOOKING_CFG.extraGuestPrice : 200) || 0);
  LABEL_ADDON_PRICE = Math.max(0, Number(BOOKING_CFG.labelsAddonPrice !== undefined ? BOOKING_CFG.labelsAddonPrice : 2500) || 0);
  AVAILABLE_FLAVORS = (Array.isArray(BOOKING_CFG.flavors) && BOOKING_CFG.flavors.length)
    ? BOOKING_CFG.flavors.slice()
    : getBookingDefaults().flavors.slice();

  selectedFlavors = selectedFlavors.filter(function (f) { return AVAILABLE_FLAVORS.indexOf(f) !== -1; });
  if (!selectedFlavors.length && AVAILABLE_FLAVORS.length) selectedFlavors = [AVAILABLE_FLAVORS[0]];

  const activePkgs = (Array.isArray(BOOKING_CFG.packages) ? BOOKING_CFG.packages : []).filter(function (p) { return p && p.active !== false; });
  const pkgList = activePkgs.length ? activePkgs : getBookingDefaults().packages;
  PACKAGES = {};
  PACKAGE_ORDER = [];
  pkgList.forEach(function (p) {
    PACKAGES[p.key] = {
      key: p.key,
      name: p.name,
      badge: p.badge || '',
      limit: Math.max(1, Number(p.limit) || 20),
      price: Math.max(0, Number(p.price) || 0),
      hours: p.hours || '3 hours',
      offerText: p.offerText || ''
    };
    PACKAGE_ORDER.push(p.key);
  });

  if (!PACKAGES[selectedPackageKey]) {
    selectedPackageKey = PACKAGE_ORDER.indexOf('little') !== -1 ? 'little' : PACKAGE_ORDER[0];
  }

  // Hero & copy
  const kickerEl = document.getElementById('bkKicker');
  if (kickerEl && BOOKING_CFG.kicker) kickerEl.textContent = BOOKING_CFG.kicker;
  const hTitle = document.getElementById('bkHeroTitle');
  if (hTitle && BOOKING_CFG.heroTitle) hTitle.textContent = BOOKING_CFG.heroTitle;
  const hSub = document.getElementById('bkHeroSub');
  if (hSub && BOOKING_CFG.heroSubtitle) hSub.textContent = BOOKING_CFG.heroSubtitle;

  const aTitle = document.getElementById('bkAddonTitle');
  if (aTitle && BOOKING_CFG.labelsAddonTitle) aTitle.textContent = BOOKING_CFG.labelsAddonTitle;
  const aFee = document.getElementById('bkAddonFeeLabel');
  if (aFee) aFee.textContent = '+KSh ' + LABEL_ADDON_PRICE.toLocaleString();
  const sRate = document.getElementById('sumExtraRate');
  if (sRate) sRate.textContent = EXTRA_GUEST_PRICE.toLocaleString();

  const zFreeR = document.getElementById('bkZoneFreeRadio');
  const zFreeT = document.getElementById('bkZoneFreeText');
  if (zFreeR && BOOKING_CFG.transportFreeLabel) zFreeR.value = BOOKING_CFG.transportFreeLabel;
  if (zFreeT && BOOKING_CFG.transportFreeLabel) zFreeT.textContent = BOOKING_CFG.transportFreeLabel;

  const zOutR = document.getElementById('bkZoneOutRadio');
  const zOutT = document.getElementById('bkZoneOutText');
  if (zOutR && BOOKING_CFG.transportOutsideLabel) zOutR.value = BOOKING_CFG.transportOutsideLabel;
  if (zOutT && BOOKING_CFG.transportOutsideLabel) zOutT.textContent = BOOKING_CFG.transportOutsideLabel;

  const depPct = BOOKING_CFG.depositPercent || 50;
  ['sumDepositPctLabel', 'tyDepositPct'].forEach(function (id) {
    const el = document.getElementById(id);
    if (el) el.textContent = String(depPct);
  });
  const balPctEl = document.getElementById('sumBalancePctLabel');
  if (balPctEl) balPctEl.textContent = String(Math.max(0, 100 - depPct));

  const dateInput = document.getElementById('bkDate');
  if (dateInput) dateInput.min = getMinBookingDateStr();

  if (window.SweetHavenPromo && window.SweetHavenPromo.applyContactInfo) window.SweetHavenPromo.applyContactInfo(settings && settings.contactInfo ? settings.contactInfo : null);
  renderBookingDeals();
  renderPackagesGrid();
  renderPackageSelect();
  renderFlavorChips();
  recalcBooking();
}

function renderBookingDeals() {
  const wrap = document.getElementById('bkDealsBannerWrap');
  if (!wrap || !window.SweetHavenPromo) return;
  window.SweetHavenPromo.renderDealsShowcase(wrap, SALES_CFG, {
    target: 'bookings',
    extraHighlight: BOOKING_CFG.promoHighlight || '',
    onPickCode: function (code) {
      const inp = document.getElementById('bkPromoInput');
      if (inp) {
        inp.value = code;
        recalcBooking();
        inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  });
}

function renderPackagesGrid() {
  const grid = document.getElementById('packagesGrid');
  if (!grid) return;
  grid.innerHTML = PACKAGE_ORDER.map(function (key, idx) {
    const p = PACKAGES[key];
    const isSel = key === selectedPackageKey;
    const pInfo = window.SweetHavenPromo
      ? window.SweetHavenPromo.getItemBadgeInfo({ salesConfig: SALES_CFG, target: 'bookings', unitPrice: p.price })
      : null;
    const priceHtml = (pInfo && pInfo.hasImmediateDiscount)
      ? ('<div class="pkg-price-pill"><span class="price-strike" style="color:rgba(255,255,255,0.72);font-size:1rem;">KSh ' + p.price.toLocaleString() + '</span> KSh ' + pInfo.discountedPrice.toLocaleString() + '</div>')
      : ('<div class="pkg-price-pill">KSh ' + p.price.toLocaleString() + '</div>');
    const pillHtml = p.badge
      ? ('<span class="pkg-pill">' + escapeHtml(p.badge) + '</span>')
      : '';
    const offerHtml = p.offerText
      ? ('<div class="pkg-offer-pill">' + escapeHtml(p.offerText) + '</div>')
      : ((pInfo && pInfo.badgeText) ? ('<div class="pkg-offer-pill">' + escapeHtml(pInfo.badgeText) + '</div>') : '');
    return '<div class="pkg-tile pkg-tone-' + (idx % 4) + (isSel ? ' selected' : '') + '" data-pkg="' + escapeHtml(key) + '" onclick="selectPackage(\'' + escapeHtml(key) + '\')">'
      + '<div>' + pillHtml + '<div class="pkg-title">' + escapeHtml(p.name) + '</div><div class="pkg-guests">Up to ' + p.limit + ' guests</div></div>'
      + '<div>' + priceHtml + '<div class="pkg-hours">' + escapeHtml(p.hours) + ' live spinning</div>' + offerHtml + '</div>'
      + '</div>';
  }).join('');
}

function renderPackageSelect() {
  const sel = document.getElementById('bkPackage');
  if (!sel) return;
  sel.innerHTML = PACKAGE_ORDER.map(function (key) {
    const p = PACKAGES[key];
    return '<option value="' + escapeHtml(key) + '">' + escapeHtml(p.name) + ' (Up to ' + p.limit + ' guests - KSh ' + p.price.toLocaleString() + ')</option>';
  }).join('');
  sel.value = selectedPackageKey;
}

function toggleLabelsAddon() {
  const cb = document.getElementById('bkLabels');
  if (!cb) return;
  cb.checked = !cb.checked;
  recalcBooking();
}

function renderFlavorChips() {
  const box = document.getElementById('bkFlavorChips');
  if (!box) return;
  box.innerHTML = '';
  AVAILABLE_FLAVORS.forEach(function (flav) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'flavor-chip' + (selectedFlavors.indexOf(flav) !== -1 ? ' active' : '');
    btn.textContent = flav;
    btn.addEventListener('click', function () {
      const idx = selectedFlavors.indexOf(flav);
      if (idx === -1) {
        selectedFlavors.push(flav);
      } else {
        if (selectedFlavors.length === 1) return;
        selectedFlavors.splice(idx, 1);
      }
      renderFlavorChips();
    });
    box.appendChild(btn);
  });
}

function selectPackage(key) {
  if (!PACKAGES[key]) return;
  selectedPackageKey = key;
  document.querySelectorAll('.pkg-tile').forEach(function (el) {
    el.classList.toggle('selected', el.getAttribute('data-pkg') === key);
  });
  const sel = document.getElementById('bkPackage');
  if (sel) sel.value = key;
  const guestsInput = document.getElementById('bkGuests');
  if (guestsInput) guestsInput.value = PACKAGES[key].limit;
  recalcBooking();
}

function onPackageDropdownChange() {
  const sel = document.getElementById('bkPackage');
  if (sel && PACKAGES[sel.value]) selectPackage(sel.value);
}

function computeBookingQuote() {
  const pkg = PACKAGES[selectedPackageKey] || PACKAGES[PACKAGE_ORDER[0]];
  const guestsInput = document.getElementById('bkGuests');
  const guests = Math.max(1, parseInt(guestsInput ? guestsInput.value : pkg.limit, 10) || pkg.limit);
  const extraGuests = Math.max(0, guests - pkg.limit);
  const extraCost = extraGuests * EXTRA_GUEST_PRICE;
  const labelsOn = Boolean(document.getElementById('bkLabels') && document.getElementById('bkLabels').checked);
  const labelsCost = labelsOn ? LABEL_ADDON_PRICE : 0;
  const subtotal = pkg.price + extraCost + labelsCost;

  const promoEl = document.getElementById('bkPromoInput');
  const promoCode = promoEl ? promoEl.value.trim().toUpperCase() : '';
  const eventDateVal = document.getElementById('bkDate') ? document.getElementById('bkDate').value : '';
  const daysAhead = daysAheadFromDateStr(eventDateVal);

  let disc = { subtotal: subtotal, discountAmount: 0, discountLabel: '', appliedCode: '', codeInvalidReason: '', finalTotal: subtotal, nudge: '' };
  if (window.SweetHavenPromo) {
    disc = window.SweetHavenPromo.evaluateDiscounts({
      salesConfig: SALES_CFG,
      target: 'bookings',
      subtotal: subtotal,
      qty: 1,
      promoCode: promoCode,
      guests: guests,
      daysAhead: daysAhead
    });
  }

  const depPct = BOOKING_CFG.depositPercent || 50;
  const total = disc.finalTotal;
  const deposit = Math.round(total * (depPct / 100));
  const balance = Math.max(0, total - deposit);

  return { pkg, guests, extraGuests, extraCost, labelsOn, labelsCost, subtotal, disc, total, deposit, balance, depPct, promoCode };
}

function recalcBooking() {
  if (!PACKAGE_ORDER.length) return;
  const q = computeBookingQuote();

  const tile = document.getElementById('addonTileCard');
  const tileStatus = document.getElementById('addonTileStatus');
  if (tile) tile.classList.toggle('active', q.labelsOn);
  if (tileStatus) tileStatus.textContent = q.labelsOn ? ('Added (+KSh ' + LABEL_ADDON_PRICE.toLocaleString() + ')') : 'Tap to add to your quote below';

  const setText = function (id, val) { const el = document.getElementById(id); if (el) el.textContent = val; };
  setText('sumBase', 'KSh ' + q.pkg.price.toLocaleString());
  setText('sumExtraCount', String(q.extraGuests));
  setText('sumExtra', 'KSh ' + q.extraCost.toLocaleString());
  setText('sumLabels', 'KSh ' + q.labelsCost.toLocaleString());
  setText('sumTotal', 'KSh ' + q.total.toLocaleString());
  setText('sumDeposit', 'KSh ' + q.deposit.toLocaleString());
  setText('sumBalance', 'KSh ' + q.balance.toLocaleString());

  const rowExtra = document.getElementById('rowExtra'); if (rowExtra) rowExtra.classList.toggle('muted', q.extraGuests === 0);
  const rowLabels = document.getElementById('rowLabels'); if (rowLabels) rowLabels.classList.toggle('muted', !q.labelsOn);

  const rowDisc = document.getElementById('rowBkDiscount');
  if (rowDisc) {
    if (q.disc.discountAmount > 0) {
      rowDisc.style.display = 'flex';
      rowDisc.classList.remove('muted');
      setText('sumDiscountLabel', q.disc.discountLabel || 'Booking Discount');
      setText('sumDiscountAmt', '-KSh ' + q.disc.discountAmount.toLocaleString());
    } else {
      rowDisc.style.display = 'none';
    }
  }

  const fb = document.getElementById('bkPromoFeedback');
  if (fb) {
    if (q.disc.codeInvalidReason) {
      fb.style.color = '#b91c1c';
      fb.textContent = q.disc.codeInvalidReason;
    } else if (q.disc.appliedCode) {
      fb.style.color = '#15803d';
      fb.textContent = 'Promo code ' + q.disc.appliedCode + ' applied!';
    } else {
      fb.textContent = '';
    }
  }

  const nudgeEl = document.getElementById('bkNudgeBox');
  if (nudgeEl) {
    if (q.disc.nudge) {
      nudgeEl.style.display = 'block';
      nudgeEl.textContent = q.disc.nudge;
    } else {
      nudgeEl.style.display = 'none';
    }
  }

  const checkedZone = document.querySelector('input[name="bkZone"]:checked');
  const zone = checkedZone ? checkedZone.value : (BOOKING_CFG.transportFreeLabel || 'Bungoma Town (Free transport)');
  const transportNote = document.getElementById('sumTransportNote');
  if (transportNote) {
    const isFree = zone === (BOOKING_CFG.transportFreeLabel || 'Bungoma Town (Free transport)') || zone.indexOf('Free') !== -1;
    transportNote.textContent = isFree
      ? (BOOKING_CFG.transportFreeNote || 'Free transport within Bungoma town.')
      : (BOOKING_CFG.transportOutsideNote || 'Events outside Bungoma town attract a small transport fee.');
  }

  const tip = document.getElementById('upgradeTip');
  if (tip) {
    const curCost = q.pkg.price + q.extraCost;
    let better = null;
    for (let i = 0; i < PACKAGE_ORDER.length; i++) {
      const k = PACKAGE_ORDER[i];
      const p = PACKAGES[k];
      const altCost = p.price + Math.max(0, q.guests - p.limit) * EXTRA_GUEST_PRICE;
      if (p.limit >= q.pkg.limit && k !== selectedPackageKey && altCost <= curCost) {
        better = { key: k, pkg: p, altCost: altCost };
      }
    }
    if (better) {
      tip.style.display = 'block';
      tip.innerHTML = 'Tip: Switch to <strong>' + escapeHtml(better.pkg.name) + '</strong> (up to ' + better.pkg.limit + ' guests, ' + escapeHtml(better.pkg.hours) + ') for KSh ' + better.altCost.toLocaleString() + '. <button type="button" onclick="selectPackage(\'' + escapeHtml(better.key) + '\')" style="margin-left:6px;border:none;background:#d81b60;color:#fff;padding:3px 9px;border-radius:8px;cursor:pointer;font-weight:700;">Switch</button>';
    } else {
      tip.style.display = 'none';
    }
  }
}

function playCelebration() {
  const cel = document.getElementById('paymentCelebration');
  const box = document.getElementById('confettiContainer');
  if (!cel) {
    const ty = document.getElementById('thankYouModal');
    if (ty) ty.style.display = 'flex';
    return;
  }
  if (box) {
    box.innerHTML = '';
    const colors = ['#ff4081', '#ff80ab', '#ffd600', '#0ea5e9', '#a855f7'];
    for (let i = 0; i < 28; i++) {
      const sp = document.createElement('span');
      sp.className = 'confetti-piece';
      sp.style.left = Math.round(Math.random() * 100) + '%';
      sp.style.background = colors[i % colors.length];
      sp.style.animationDelay = (Math.random() * 0.6).toFixed(2) + 's';
      box.appendChild(sp);
    }
  }
  cel.classList.add('open');
  setTimeout(function () {
    cel.classList.remove('open');
    const ty = document.getElementById('thankYouModal');
    if (ty) ty.style.display = 'flex';
  }, 1900);
}

function closeThankYou() {
  const ty = document.getElementById('thankYouModal');
  if (ty) ty.style.display = 'none';
}

async function submitBooking() {
  const q = computeBookingQuote();
  const pkg = q.pkg;
  const name = (document.getElementById('bkName').value || '').trim();
  const phone = (document.getElementById('bkPhone').value || '').trim();
  const eventDate = document.getElementById('bkDate').value;
  const eventType = (document.getElementById('bkEventType').value || '').trim();
  const checkedZone = document.querySelector('input[name="bkZone"]:checked');
  const zone = checkedZone ? checkedZone.value : (BOOKING_CFG.transportFreeLabel || 'Bungoma Town (Free transport)');
  const venue = (document.getElementById('bkVenue').value || '').trim();
  const colors = (document.getElementById('bkColors').value || '').trim() || 'Pink & Blue';

  if (!name) { alert('Please enter your name.'); return; }
  if (phone.replace(/\D/g, '').length < 9) { alert('Please enter a valid Kenyan M-Pesa phone number.'); return; }
  if (!eventDate) { alert('Please choose an event date.'); return; }
  const minStr = getMinBookingDateStr();
  if (eventDate < minStr) {
    alert('Please select an event date at least ' + (BOOKING_CFG.minDaysAhead || 5) + ' days in advance.');
    return;
  }
  if (!venue) { alert('Please enter your event venue.'); return; }

  const bookingId = 'SHB-' + Math.floor(1000 + Math.random() * 9000);
  const record = {
    id: bookingId,
    kind: 'booking',
    name: name,
    phone: phone,
    packageKey: pkg.key,
    pkg: pkg.name,
    hours: pkg.hours,
    guests: q.guests,
    extraGuests: q.extraGuests,
    labels: q.labelsOn,
    eventDate: eventDate,
    eventType: eventType || 'Celebration',
    zone: zone,
    venue: venue,
    flavors: selectedFlavors.join(', '),
    colors: colors,
    promoCode: q.disc.appliedCode || q.promoCode || '',
    subtotal: q.subtotal,
    discountAmount: q.disc.discountAmount,
    discountLabel: q.disc.discountLabel,
    depositPercent: q.depPct,
    total: q.total,
    deposit: q.deposit,
    balance: q.balance,
    status: 'Pending Deposit',
    date: new Date().toLocaleString()
  };

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record)
    });
    const srv = await res.json().catch(function () { return {}; });
    if (!res.ok) {
      alert(srv.error || 'Could not submit booking. Please check your details.');
      return;
    }
    if (typeof srv.total === 'number') record.total = srv.total;
    if (typeof srv.deposit === 'number') record.deposit = srv.deposit;
    if (typeof srv.balance === 'number') record.balance = srv.balance;
    if (typeof srv.discountAmount === 'number') record.discountAmount = srv.discountAmount;
    if (srv.discountLabel) record.discountLabel = srv.discountLabel;
  } catch (_) {}

  try {
    const bookings = JSON.parse(localStorage.getItem('sweetHavenBookings')) || [];
    bookings.push(record);
    localStorage.setItem('sweetHavenBookings', JSON.stringify(bookings));
  } catch (_) {}

  const trackUrl = window.location.origin + '/track.html?id=' + encodeURIComponent(bookingId);
  const msg = [
    '*SWEET HAVEN EVENT RECEIPT*',
    '----------------------------',
    '*Booking ID:* ' + bookingId,
    '*Client:* ' + name,
    '*Phone:* ' + phone,
    '*Package:* ' + pkg.name + ' (Up to ' + pkg.limit + ' guests, ' + pkg.hours + ')',
    '*Guests:* ' + q.guests + (q.extraGuests ? ' (+' + q.extraGuests + ' extra)' : ''),
    '*Event Date:* ' + eventDate,
    '*Celebration:* ' + record.eventType,
    '*Zone:* ' + zone,
    '*Venue:* ' + venue,
    '*Flavours:* ' + selectedFlavors.join(', '),
    '*Colours:* ' + colors,
    '*Themed Labels:* ' + (q.labelsOn ? ('Yes (+KSh ' + LABEL_ADDON_PRICE + ')') : 'No'),
    record.discountAmount > 0 ? ('*Discount:* -KSh ' + record.discountAmount + ' (' + record.discountLabel + ')') : '',
    '----------------------------',
    '*Total:* KSh ' + record.total,
    '*' + record.depositPercent + '% Deposit:* KSh ' + record.deposit,
    '*Balance on Day:* KSh ' + record.balance,
    '*Track Booking:* ' + trackUrl
  ].filter(Boolean).join('\n');

  currentBookingWhatsApp = 'https://wa.me/254740503058?text=' + encodeURIComponent(msg);

  const enriched = Object.assign({}, record, {
    packagePrice: pkg.price,
    extraGuestsCost: q.extraGuests * EXTRA_GUEST_PRICE,
    labelsCost: q.labelsOn ? LABEL_ADDON_PRICE : 0
  });
  if (window.SweetHavenReceipt) window.SweetHavenReceipt.save(enriched);

  const discRowHtml = record.discountAmount > 0
    ? ('<strong style="color:#15803d;">Discount:</strong> -KSh ' + Number(record.discountAmount).toLocaleString() + ' (' + escapeHtml(record.discountLabel) + ')<br>')
    : '';

  document.getElementById('thankYouSummary').innerHTML =
    '<div style="text-align:center;margin-bottom:8px;"><img src="logo3.webp" onerror="this.onerror=null;this.src=\'logo3.png\'" alt="Sweet Haven" style="width:46px;height:46px;border-radius:50%;object-fit:cover;"><div style="font-weight:700;color:#d81b60;">Sweet Haven Booking Receipt</div></div>'
    + '<div style="text-align:left;font-size:0.85rem;line-height:1.55;">'
    + '<strong>Booking ID:</strong> ' + escapeHtml(bookingId) + '<br>'
    + '<strong>Client:</strong> ' + escapeHtml(name) + ' (' + escapeHtml(phone) + ')<br>'
    + '<strong>Package:</strong> ' + escapeHtml(pkg.name) + ' (' + q.guests + ' guests)<br>'
    + '<strong>Event Date:</strong> ' + escapeHtml(eventDate) + '<br>'
    + '<strong>Venue:</strong> ' + escapeHtml(venue) + '<br>'
    + discRowHtml
    + '<strong>Total:</strong> KSh ' + Number(record.total).toLocaleString() + '<br>'
    + '<strong>' + record.depositPercent + '% Deposit:</strong> KSh ' + Number(record.deposit).toLocaleString() + ' | <strong>Balance:</strong> KSh ' + Number(record.balance).toLocaleString() + '</div>'
    + '<div class="track-share-box">'
    + '<div class="track-share-head"><span class="track-share-dot"></span><span>Sweet Haven Live Tracking</span></div>'
    + '<div class="track-share-sub">Copy &amp; save your link to check status anytime:</div>'
    + '<div class="track-share-row">'
    + '<input type="text" class="track-url-input" value="' + escapeHtml(trackUrl) + '" readonly aria-label="Tracking link">'
    + '<button type="button" class="btn-copy-track" data-copy-track="' + escapeHtml(trackUrl) + '">Copy Link</button>'
    + '</div></div>'
    + '<a href="track.html?id=' + encodeURIComponent(bookingId) + '" class="btn btn-primary" style="display:block;margin-top:12px;text-decoration:none;text-align:center;">Track Your Booking Live</a>'
    + '<button type="button" class="btn btn-pdf" data-download-pdf="' + escapeHtml(bookingId) + '" style="width:100%;margin-top:10px;">Download PDF Receipt</button>';

  startBookingMpesaWaiting(bookingId, phone, record.deposit, enriched);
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
  const depPct = (fullRecord && fullRecord.depositPercent) ? fullRecord.depositPercent : (BOOKING_CFG.depositPercent || 50);

  titleEl.textContent = 'Waiting for M-Pesa PIN';
  msgEl.textContent = 'Sending ' + depPct + '% booking deposit prompt to ' + phone + '. Check your phone and enter your PIN.';
  amtEl.textContent = depPct + '% Deposit: KSh ' + Number(depositAmount).toLocaleString();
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

document.addEventListener('DOMContentLoaded', function () {
  spawnCloudOrbs();
  if (window.SweetHavenPromo) {
    window.SweetHavenPromo.loadSettings(function (s) {
      applyCloudBookingSettings(s);
    });
  } else {
    applyCloudBookingSettings({});
  }
  const bkPromo = document.getElementById('bkPromoInput');
  if (bkPromo) {
    bkPromo.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); recalcBooking(); }
    });
  }
});
