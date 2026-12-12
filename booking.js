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
    const colors = ['#ff4081', '#ff80ab', '#ffd54f', '#38bdf8', '#a855f7'];
    for (let i = 0; i < 42; i++) {
      const sp = document.createElement('span');
      sp.className = 'confetti-piece';
      sp.style.left = Math.round(Math.random() * 100) + '%';
      sp.style.width = (8 + Math.round(Math.random() * 7)) + 'px';
      sp.style.height = (10 + Math.round(Math.random() * 10)) + 'px';
      sp.style.borderRadius = (i % 2 === 0) ? '50%' : '3px';
      sp.style.background = colors[i % colors.length];
      sp.style.animationDelay = (Math.random() * 0.9).toFixed(2) + 's';
      sp.style.animationDuration = (2 + Math.random() * 1.2).toFixed(2) + 's';
      box.appendChild(sp);
    }
  }
  cel.classList.add('active');
  setTimeout(function () {
    cel.classList.remove('active');
    const ty = document.getElementById('thankYouModal');
    if (ty) ty.style.display = 'flex';
  }, 2400);
}

function closeThankYou() {
  const ty = document.getElementById('thankYouModal');
  if (ty) ty.style.display = 'none';
}

let isSubmittingBooking = false;
async function submitBooking() {
  if (isSubmittingBooking) return;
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

  if (!name) { SweetHavenNotify.inline('bookingInlineErr','Please enter your name.','error','#bkName'); return; }
  if (phone.replace(/\D/g, '').length < 9) { SweetHavenNotify.inline('bookingInlineErr','Please enter a valid Kenyan M-Pesa phone number.','error','#bkPhone'); return; }
  if (!eventDate) { SweetHavenNotify.inline('bookingInlineErr','Please choose an event date.','error','#bkDate'); return; }
  const minStr = getMinBookingDateStr();
  if (eventDate < minStr) {
    SweetHavenNotify.inline('bookingInlineErr','Please select an event date at least ' + (BOOKING_CFG.minDaysAhead || 5) + ' days in advance.','warning','#bkDate');
    return;
  }
  if (!venue) { SweetHavenNotify.inline('bookingInlineErr','Please enter your event venue.','error','#bkVenue'); return; }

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
    paymentVerified: false,
    status: 'Awaiting Payment',
    date: new Date().toLocaleString()
  };

  const bkBtn = document.getElementById('bkSubmitBtn'); if(window.SweetHavenNotify)SweetHavenNotify.clearInline('bookingInlineErr');
  isSubmittingBooking = true;
  if (bkBtn) {
    bkBtn.dataset.origText = bkBtn.textContent;
    bkBtn.textContent = 'Sending Deposit Prompt...';
    bkBtn.classList.add('sh-btn-busy');
    bkBtn.disabled = true;
  }
  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record)
    });
    const srv = await res.json().catch(function () { return {}; });
    if (!res.ok) {
      SweetHavenNotify.inline('bookingInlineErr','Step 1 failed (' + (srv.errorCode || 'BOOKING_ERROR') + '): ' + (srv.error || 'Could not submit booking. Please check your details.'),'error');
      return;
    }
    if (srv.id) record.id = srv.id;
    if (typeof srv.total === 'number') record.total = srv.total;
    if (typeof srv.deposit === 'number') record.deposit = srv.deposit;
    if (typeof srv.balance === 'number') record.balance = srv.balance;
    if (typeof srv.discountAmount === 'number') record.discountAmount = srv.discountAmount;
    if (srv.discountLabel) record.discountLabel = srv.discountLabel;
  } catch (_) {
    SweetHavenNotify.inline('bookingInlineErr','Network error connecting to Sweet Haven booking checkout. Please try again.','error');
    return;
  } finally {
    isSubmittingBooking = false;
    if (bkBtn) {
      bkBtn.textContent = bkBtn.dataset.origText || 'Submit & Pay Deposit';
      bkBtn.classList.remove('sh-btn-busy');
      bkBtn.disabled = false;
    }
  }

  const enriched = Object.assign({}, record, {
    packagePrice: pkg.price,
    extraGuestsCost: q.extraGuests * EXTRA_GUEST_PRICE,
    labelsCost: q.labelsOn ? LABEL_ADDON_PRICE : 0
  });

  startBookingMpesaWaiting(record.id, phone, record.deposit, enriched);
}

function renderVerifiedBookingSummary(finalRecord) {
  const bookingId = finalRecord.id;
  const trackUrl = window.location.origin + '/track.html?id=' + encodeURIComponent(bookingId);
  const waNum = (window.SweetHavenPromo && window.SweetHavenPromo.getContactInfo)
    ? (window.SweetHavenPromo.getContactInfo().whatsappNumber || '254740503058')
    : '254740503058';

  const msg = [
    '*SWEET HAVEN VERIFIED EVENT BOOKING*',
    '*Booking ID:* ' + bookingId,
    finalRecord.mpesaReceipt ? ('*M-Pesa Receipt:* ' + finalRecord.mpesaReceipt) : '',
    '*Client:* ' + finalRecord.name,
    '*Package:* ' + finalRecord.pkg + ' (' + finalRecord.guests + ' guests, ' + finalRecord.hours + ')',
    '*Event Date:* ' + finalRecord.eventDate,
    '*Venue:* ' + finalRecord.venue,
    '*' + finalRecord.depositPercent + '% Deposit Paid:* KSh ' + Number(finalRecord.deposit || 0).toLocaleString(),
    '*Balance on Event Day:* KSh ' + Number(finalRecord.balance || 0).toLocaleString(),
    '*Track Booking:* ' + trackUrl
  ].filter(Boolean).join('\n');

  currentBookingWhatsApp = 'https://wa.me/' + String(waNum).replace(/\D/g, '') + '?text=' + encodeURIComponent(msg);

  const tyPct = document.getElementById('tyDepositPct');
  if (tyPct) tyPct.textContent = String(finalRecord.depositPercent || 50);

  const summaryEl = document.getElementById('thankYouSummary');
  if (!summaryEl) return;

  summaryEl.innerHTML =
    '<div class="sh-ty-receipt-box">'
    + '<div class="sh-ty-row"><span>Booking Ref</span><strong>' + escapeHtml(bookingId) + '</strong></div>'
    + (finalRecord.mpesaReceipt ? '<div class="sh-ty-row"><span>M-Pesa Ref</span><strong>' + escapeHtml(finalRecord.mpesaReceipt) + '</strong></div>' : '')
    + '<div class="sh-ty-row"><span>Package</span><strong>' + escapeHtml(finalRecord.pkg) + ' (' + finalRecord.guests + ' guests)</strong></div>'
    + '<div class="sh-ty-row"><span>Event Date</span><strong>' + escapeHtml(finalRecord.eventDate) + '</strong></div>'
    + '<div class="sh-ty-row"><span>Deposit Paid (' + finalRecord.depositPercent + '%)</span><strong>KSh ' + Number(finalRecord.deposit || 0).toLocaleString() + '</strong></div>'
    + '<div class="sh-ty-row"><span>Event Day Balance</span><strong>KSh ' + Number(finalRecord.balance || 0).toLocaleString() + '</strong></div>'
    + '</div>'
    + '<div class="sh-ty-actions">'
    + '<button type="button" class="sh-ty-dl-btn" data-download-pdf="' + escapeHtml(bookingId) + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> Download Official PDF Receipt</button>'
    + '<div class="track-share-box">'
    + '<div class="track-share-head"><span class="track-share-dot"></span><span>Live Tracking Link</span></div>'
    + '<div class="track-share-row">'
    + '<input type="text" class="track-url-input" value="' + escapeHtml(trackUrl) + '" readonly aria-label="Tracking link">'
    + '<button type="button" class="btn-copy-track" data-copy-track="' + escapeHtml(trackUrl) + '">Copy</button>'
    + '</div>'
    + '<a href="track.html?id=' + encodeURIComponent(bookingId) + '" class="btn btn-outline" style="display:block;margin-top:8px;text-decoration:none;text-align:center;border-color:#f48fb1;color:#ad1457;font-size:0.86rem;">Open Live Tracking &rarr;</a>'
    + '</div>'
    + '<button type="button" class="sh-ty-wa-btn" onclick="sendBookingWhatsApp()"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.46 0 .1 5.36.1 11.96c0 2.1.55 4.16 1.6 5.97L0 24l6.24-1.64a11.9 11.9 0 0 0 5.82 1.49h.01c6.6 0 11.96-5.36 11.96-11.96 0-3.19-1.24-6.19-3.51-8.41zm-8.46 18.35h-.01a9.9 9.9 0 0 1-5.05-1.38l-.36-.21-3.7.97.99-3.61-.24-.37a9.9 9.9 0 0 1-1.52-5.27c0-5.47 4.45-9.92 9.93-9.92 2.65 0 5.14 1.03 7.01 2.91a9.86 9.86 0 0 1 2.9 7.02c0 5.47-4.45 9.92-9.95 9.92zm5.44-7.43c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.14-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 201-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35z"/></svg> Send Booking on WhatsApp</button>'
    + '</div>'
    + '<p class="sh-ty-legal-note">Date secured upon verified deposit. Remaining balance is due on event day.</p>';
}

async function startBookingMpesaWaiting(bookingId, phone, depositAmount, fullRecord) {
  if (!window.SweetHavenPayUI) return;
  window.SweetHavenPayUI.runCheckout({
    orderId: bookingId,
    phone: phone,
    amount: depositAmount,
    kind: 'booking',
    recordSnapshot: fullRecord,
    depositPercent: (fullRecord && fullRecord.depositPercent) ? fullRecord.depositPercent : (BOOKING_CFG.depositPercent || 50),
    onPaid: function (sd) {
      const finalRecord = Object.assign({}, fullRecord, {
        id: bookingId,
        phone: sd.verifiedPhone || phone,
        status: sd.status || 'Deposit Paid',
        paymentVerified: true,
        mpesaReceipt: sd.mpesaReceipt || ''
      });
      try {
        const bookings = JSON.parse(localStorage.getItem('sweetHavenBookings') || '[]');
        const exBk = bookings.findIndex(x => x && x.id === finalRecord.id);
        if (exBk >= 0) bookings[exBk] = finalRecord; else bookings.push(finalRecord);
        localStorage.setItem('sweetHavenBookings', JSON.stringify(bookings));
      } catch (_) {}
      if (window.SweetHavenReceipt) window.SweetHavenReceipt.save(finalRecord);
      renderVerifiedBookingSummary(finalRecord);
      playCelebration();
    }
  });
}

document.addEventListener('DOMContentLoaded', function () {
  spawnCloudOrbs();
  if (window.SweetHavenPayUI && window.SweetHavenPayUI.checkPendingRecovery) {
    window.SweetHavenPayUI.checkPendingRecovery('booking', function (draft, sd) {
      const finalRecord = Object.assign({}, draft.record || {}, {
        id: draft.orderId,
        phone: sd.verifiedPhone || draft.phone,
        status: sd.status || 'Deposit Paid',
        paymentVerified: true,
        mpesaReceipt: sd.mpesaReceipt || ''
      });
      try {
        const bookings = JSON.parse(localStorage.getItem('sweetHavenBookings') || '[]');
        if (!bookings.some(b => b.id === finalRecord.id)) {
          bookings.push(finalRecord);
          localStorage.setItem('sweetHavenBookings', JSON.stringify(bookings));
        }
      } catch (_) {}
      if (window.SweetHavenReceipt) window.SweetHavenReceipt.save(finalRecord);
      renderVerifiedBookingSummary(finalRecord);
      playCelebration();
    });
  }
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
