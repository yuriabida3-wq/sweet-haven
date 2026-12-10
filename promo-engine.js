(function (global) {
  'use strict';

  var SETTINGS_STORAGE_KEY = 'sweetHavenSiteSettings';

  var DEFAULT_BOOKING_CONFIG = {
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

  var DEFAULT_CONTACT_INFO = {
    phoneDisplay: '0740 503 058',
    phoneTel: '+254740503058',
    whatsappNumber: '254740503058',
    email: 'sweethavenofficial@gmail.com',
    address: 'Bungoma Town, Kenya',
    hours: 'Mon - Sat: 8:00 AM - 5:00 PM',
    instagramUrl: 'https://www.instagram.com/sweethavenbg',
    instagramHandle: '@sweethavenbg',
    tiktokUrl: 'https://www.tiktok.com/@sweet.havenke',
    tiktokHandle: '@sweet.havenke'
  };

  var DEFAULT_SALES_CONFIG = {
    bannerText: '',
    freeDeliveryMin: 0,
    rules: []
  };

  function esc(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function normalizeSettings(raw) {
    var s = raw && typeof raw === 'object' ? raw : {};
    var defBc = clone(DEFAULT_BOOKING_CONFIG);
    var srcBc = s.bookingConfig && typeof s.bookingConfig === 'object' ? s.bookingConfig : {};
    var bc = Object.assign({}, defBc, srcBc);
    if (!Array.isArray(bc.flavors) || !bc.flavors.length) bc.flavors = defBc.flavors.slice();
    if (!Array.isArray(bc.packages) || !bc.packages.length) bc.packages = defBc.packages.slice();
    bc.minDaysAhead = Math.max(0, Math.round(Number(bc.minDaysAhead !== undefined ? bc.minDaysAhead : 5) || 0));
    bc.depositPercent = Math.min(100, Math.max(10, Math.round(Number(bc.depositPercent) || 50)));
    bc.extraGuestPrice = Math.max(0, Math.round(Number(bc.extraGuestPrice !== undefined ? bc.extraGuestPrice : 200) || 0));
    bc.labelsAddonPrice = Math.max(0, Math.round(Number(bc.labelsAddonPrice !== undefined ? bc.labelsAddonPrice : 2500) || 0));

    var srcSc = s.salesConfig && typeof s.salesConfig === 'object' ? s.salesConfig : {};
    var sc = {
      bannerText: String(srcSc.bannerText || ''),
      freeDeliveryMin: Math.max(0, Math.round(Number(srcSc.freeDeliveryMin) || 0)),
      rules: Array.isArray(srcSc.rules) ? srcSc.rules.slice() : []
    };

    return {
      heroPriceBadge: s.heroPriceBadge !== undefined ? s.heroPriceBadge : 'Mini Cup — KSh 100 | Maxi Cup — KSh 159',
      bookingConfig: bc,
      salesConfig: sc,
      contactInfo: Object.assign({}, DEFAULT_CONTACT_INFO, (s.contactInfo && typeof s.contactInfo === 'object') ? s.contactInfo : {}),
      updatedAt: s.updatedAt || ''
    };
  }

  function getCachedSettings() {
    try {
      var raw = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) || 'null');
      return raw ? normalizeSettings(raw) : normalizeSettings({});
    } catch (_) {
      return normalizeSettings({});
    }
  }

  function saveCachedSettings(settings) {
    var norm = normalizeSettings(settings);
    try { localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(norm)); } catch (_) {}
    return norm;
  }

  function loadSettings(onReady) {
    var cached = getCachedSettings();
    if (typeof onReady === 'function') {
      try { onReady(cached, true); } catch (_) {}
    }
    fetch('/api/settings')
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        if (data && data.settings) {
          var fresh = saveCachedSettings(data.settings);
          if (typeof onReady === 'function') onReady(fresh, false);
        }
      })
      .catch(function () {});
    return cached;
  }

  function evaluateDiscounts(opts) {
    var o = opts || {};
    var sub = Math.max(0, Math.round(Number(o.subtotal) || 0));
    var sc = o.salesConfig && typeof o.salesConfig === 'object' ? o.salesConfig : DEFAULT_SALES_CONFIG;
    var rules = Array.isArray(sc.rules) ? sc.rules : [];
    var target = o.target || 'products';
    var qty = Math.max(1, Number(o.qty) || 1);
    var guests = Math.max(0, Number(o.guests) || 0);
    var daysAhead = Number(o.daysAhead) || 0;
    var normCode = String(o.promoCode || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 20);

    var bestRule = null;
    var bestSavings = 0;
    var codeRuleMatched = null;
    var codeInvalidReason = '';

    if (sub > 0) {
      for (var i = 0; i < rules.length; i++) {
        var r = rules[i];
        if (!r || r.active === false) continue;
        if (r.target !== 'all' && r.target !== target) continue;

        var eligible = false;
        if (r.kind === 'sitewide') {
          eligible = true;
        } else if (r.kind === 'bulk_qty') {
          eligible = target !== 'bookings' && qty >= Math.max(1, Number(r.minQty) || 1);
        } else if (r.kind === 'min_spend') {
          eligible = sub >= Math.max(1, Number(r.minSpend) || 1);
        } else if (r.kind === 'guest_tier') {
          eligible = target === 'bookings' && guests >= Math.max(1, Number(r.minQty) || 1);
        } else if (r.kind === 'early_bird') {
          eligible = target === 'bookings' && daysAhead >= Math.max(1, Number(r.minQty) || 1);
        } else if (r.kind === 'promo_code') {
          if (normCode && normCode === String(r.code || '').toUpperCase()) {
            codeRuleMatched = r;
            var reqSpend = Number(r.minSpend) || 0;
            var reqQty = Number(r.minQty) || 0;
            if (sub < reqSpend) {
              codeInvalidReason = 'Minimum spend KSh ' + reqSpend.toLocaleString() + ' required for ' + r.code + '.';
            } else if (reqQty > 0 && qty < reqQty) {
              codeInvalidReason = 'Minimum ' + reqQty + ' items required for ' + r.code + '.';
            } else {
              eligible = true;
            }
          }
        }

        if (!eligible) continue;
        var savings = r.discountType === 'fixed'
          ? Math.min(sub, Math.max(0, Math.round(Number(r.value) || 0)))
          : Math.min(sub, Math.round(sub * (Math.min(90, Math.max(1, Number(r.value) || 0)) / 100)));

        if (savings > bestSavings) {
          bestSavings = savings;
          bestRule = r;
        }
      }
    }

    if (normCode && !codeRuleMatched) {
      codeInvalidReason = 'Promo code "' + normCode + '" is not active here.';
    }

    var finalTotal = Math.max(0, sub - bestSavings);
    var freeMin = Math.max(0, Number(sc.freeDeliveryMin) || 0);
    var freeDelivery = target !== 'bookings' && freeMin > 0 && finalTotal >= freeMin;

    var discountLabel = '';
    if (bestRule && bestSavings > 0) {
      var valStr = bestRule.discountType === 'fixed'
        ? ('KSh ' + Number(bestRule.value).toLocaleString() + ' Off')
        : (Number(bestRule.value) + '% Off');
      discountLabel = (bestRule.badge || bestRule.name || valStr) + ' (' + valStr + ')';
    }

    var nudge = getNextNudge({
      salesConfig: sc,
      target: target,
      subtotal: sub,
      qty: qty,
      guests: guests,
      daysAhead: daysAhead,
      currentSavings: bestSavings,
      freeDelivery: freeDelivery
    });

    return {
      subtotal: sub,
      discountAmount: bestSavings,
      discountLabel: discountLabel,
      appliedRule: bestRule,
      appliedCode: (bestRule && bestRule.kind === 'promo_code') ? bestRule.code : '',
      codeInvalidReason: codeInvalidReason,
      finalTotal: finalTotal,
      freeDelivery: freeDelivery,
      nudge: nudge
    };
  }

  function getNextNudge(opts) {
    var sc = opts.salesConfig || DEFAULT_SALES_CONFIG;
    var rules = Array.isArray(sc.rules) ? sc.rules : [];
    var target = opts.target || 'products';
    var qty = Number(opts.qty) || 1;
    var sub = Number(opts.subtotal) || 0;
    var guests = Number(opts.guests) || 0;
    var bestMsg = '';

    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      if (!r || r.active === false) continue;
      if (r.target !== 'all' && r.target !== target) continue;
      var valStr = r.discountType === 'fixed' ? ('KSh ' + Number(r.value).toLocaleString() + ' Off') : (Number(r.value) + '% Off');

      if (r.kind === 'bulk_qty' && target !== 'bookings') {
        var mq = Math.max(1, Number(r.minQty) || 1);
        if (qty < mq) {
          var more = mq - qty;
          bestMsg = 'Tip: Add ' + more + ' more to unlock ' + valStr + (r.name ? ' (' + r.name + ')' : '') + '!';
          break;
        }
      } else if (r.kind === 'min_spend' && sub > 0) {
        var ms = Math.max(1, Number(r.minSpend) || 1);
        if (sub < ms) {
          bestMsg = 'Tip: Add KSh ' + (ms - sub).toLocaleString() + ' more to unlock ' + valStr + '!';
          break;
        }
      } else if (r.kind === 'guest_tier' && target === 'bookings') {
        var mg = Math.max(1, Number(r.minQty) || 1);
        if (guests < mg) {
          bestMsg = 'Tip: ' + (mg - guests) + ' more guests unlocks ' + valStr + ' (' + (r.name || 'Big Event Deal') + ')!';
          break;
        }
      }
    }

    if (!bestMsg && target !== 'bookings' && sc.freeDeliveryMin > 0 && sub > 0 && sub < sc.freeDeliveryMin) {
      bestMsg = 'Add KSh ' + (sc.freeDeliveryMin - sub).toLocaleString() + ' more to unlock FREE Delivery!';
    }
    return bestMsg;
  }

  function getItemBadgeInfo(opts) {
    var sc = opts.salesConfig || DEFAULT_SALES_CONFIG;
    var rules = Array.isArray(sc.rules) ? sc.rules : [];
    var target = opts.target || 'products';
    var price = Math.max(0, Number(opts.unitPrice) || 0);
    var siteRule = null;
    var bestSitePrice = price;
    var hints = [];

    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      if (!r || r.active === false) continue;
      if (r.target !== 'all' && r.target !== target) continue;
      var valStr = r.discountType === 'fixed' ? ('KSh ' + Number(r.value).toLocaleString() + ' OFF') : (Number(r.value) + '% OFF');

      if (r.kind === 'sitewide' && price > 0) {
        var discAmt = r.discountType === 'fixed'
          ? Math.min(price, Number(r.value) || 0)
          : Math.round(price * ((Number(r.value) || 0) / 100));
        var pAfter = Math.max(0, price - discAmt);
        if (pAfter < bestSitePrice) {
          bestSitePrice = pAfter;
          siteRule = r;
        }
      } else if (r.kind === 'bulk_qty') {
        hints.push('Buy ' + Math.max(1, Number(r.minQty) || 1) + '+ Save ' + valStr);
      } else if (r.kind === 'min_spend') {
        hints.push('Spend KSh ' + Number(r.minSpend || 0).toLocaleString() + '+ Get ' + valStr);
      } else if (r.kind === 'guest_tier') {
        hints.push((Number(r.minQty) || 40) + '+ Guests: ' + valStr);
      } else if (r.kind === 'early_bird') {
        hints.push('Book ' + (Number(r.minQty) || 14) + '+ days early: ' + valStr);
      }
    }

    var badgeText = '';
    if (siteRule) {
      badgeText = siteRule.badge || (siteRule.discountType === 'fixed' ? ('KSh ' + Number(siteRule.value).toLocaleString() + ' OFF') : (Number(siteRule.value) + '% OFF'));
    }

    return {
      hasImmediateDiscount: Boolean(siteRule && bestSitePrice < price),
      originalPrice: price,
      discountedPrice: bestSitePrice,
      badgeText: badgeText,
      hintText: hints[0] || ''
    };
  }

  function formatRulePill(r) {
    var valStr = r.discountType === 'fixed' ? ('KSh ' + Number(r.value).toLocaleString() + ' Off') : (Number(r.value) + '% Off');
    var scope = r.target === 'all' ? 'All Items & Events'
      : (r.target === 'products' ? 'Cotton Candy' : (r.target === 'merch' ? 'Merch' : 'Event Bookings'));

    var desc = '';
    if (r.kind === 'bulk_qty') desc = 'Buy ' + Math.max(1, Number(r.minQty) || 1) + '+ on ' + scope + ' &mdash; ' + valStr;
    else if (r.kind === 'min_spend') desc = 'Spend KSh ' + Number(r.minSpend || 0).toLocaleString() + '+ (' + scope + ') &mdash; ' + valStr;
    else if (r.kind === 'sitewide') desc = (r.name || 'Flash Sale') + ' on ' + scope + ' &mdash; ' + valStr;
    else if (r.kind === 'promo_code') desc = 'Code for ' + scope + ': ' + valStr + (r.minSpend ? ' (Min KSh ' + Number(r.minSpend).toLocaleString() + ')' : '');
    else if (r.kind === 'guest_tier') desc = Math.max(1, Number(r.minQty) || 40) + '+ Event Guests &mdash; ' + valStr;
    else if (r.kind === 'early_bird') desc = 'Book ' + Math.max(1, Number(r.minQty) || 14) + '+ Days Ahead &mdash; ' + valStr;
    return { valStr: valStr, desc: desc, code: r.kind === 'promo_code' ? r.code : '', badge: r.badge || valStr };
  }

  function renderDealsShowcase(container, salesConfig, opts) {
    if (!container) return;
    var o = opts || {};
    var sc = salesConfig && typeof salesConfig === 'object' ? salesConfig : DEFAULT_SALES_CONFIG;
    var rules = (Array.isArray(sc.rules) ? sc.rules : []).filter(function (r) {
      if (!r || r.active === false) return false;
      if (!o.target || o.target === 'all') return true;
      return r.target === 'all' || r.target === o.target;
    });
    var hasFree = sc.freeDeliveryMin > 0 && o.target !== 'bookings';
    var hasCustomText = Boolean(String(sc.bannerText || '').trim()) || Boolean(String(o.extraHighlight || '').trim());

    if (!rules.length && !hasFree && !hasCustomText) {
      container.innerHTML = '';
      container.style.display = 'none';
      return;
    }

    var pillsHtml = rules.map(function (r) {
      var p = formatRulePill(r);
      var codeBtn = p.code
        ? '<button type="button" class="sh-deal-code-btn" data-promo-pick="' + esc(p.code) + '">Use ' + esc(p.code) + '</button>'
        : '';
      return '<div class="sh-deal-pill"><span class="sh-deal-tag">' + esc(p.badge) + '</span><span>' + p.desc + '</span>' + codeBtn + '</div>';
    }).join('');

    if (hasFree) {
      pillsHtml += '<div class="sh-deal-pill"><span class="sh-deal-tag">FREE DELIVERY</span><span>Orders over KSh ' + Number(sc.freeDeliveryMin).toLocaleString() + '</span></div>';
    }
    if (o.extraHighlight) {
      pillsHtml += '<div class="sh-deal-pill"><span class="sh-deal-tag">EVENT OFFER</span><span>' + esc(o.extraHighlight) + '</span></div>';
    }

    var titleText = String(sc.bannerText || '').trim() || 'Active Sweet Haven Deals & Savings';
    container.style.display = 'block';
    container.innerHTML =
      '<div class="sh-deals-showcase">'
      + '<div class="sh-deals-head"><div class="sh-deals-title">' + esc(titleText) + '</div>'
      + '<span style="font-size:0.78rem;color:#9d174d;font-weight:600;">Discounts apply automatically at checkout</span></div>'
      + '<div class="sh-deals-list">' + pillsHtml + '</div>'
      + '</div>';

    if (typeof o.onPickCode === 'function') {
      container.querySelectorAll('[data-promo-pick]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          o.onPickCode(btn.getAttribute('data-promo-pick'));
        });
      });
    }
  }

  function applyContactInfo(contactInfo) {
    var ci = Object.assign({}, DEFAULT_CONTACT_INFO, contactInfo || {});
    var setText = function (sel, val) {
      document.querySelectorAll(sel).forEach(function (el) { el.textContent = val; });
    };
    var setHref = function (sel, val) {
      document.querySelectorAll(sel).forEach(function (el) { el.setAttribute('href', val); });
    };
    setText('[data-sh-phone]', ci.phoneDisplay);
    setText('[data-sh-phone-tel]', ci.phoneTel);
    setHref('[data-sh-tel-link]', 'tel:' + ci.phoneTel);
    setHref('[data-sh-wa-link]', 'https://wa.me/' + ci.whatsappNumber + '?text=' + encodeURIComponent('Hello Sweet Haven! I would like to inquire.'));
    setText('[data-sh-email]', ci.email);
    setHref('[data-sh-email-link]', 'mailto:' + ci.email);
    setText('[data-sh-address]', ci.address);
    setText('[data-sh-hours]', ci.hours);
    setHref('[data-sh-map-link]', 'https://maps.google.com/?q=' + encodeURIComponent(ci.address));
    setHref('[data-sh-ig-link]', ci.instagramUrl);
    setText('[data-sh-ig-handle]', ci.instagramHandle);
    setHref('[data-sh-tt-link]', ci.tiktokUrl);
    setText('[data-sh-tt-handle]', ci.tiktokHandle);
    document.querySelectorAll('.whatsapp-fab').forEach(function (fab) {
      fab.setAttribute('href', 'https://wa.me/' + ci.whatsappNumber + '?text=' + encodeURIComponent('Hello Sweet Haven! I would like to inquire.'));
    });
  }

  global.SweetHavenPromo = {
    DEFAULT_BOOKING_CONFIG: DEFAULT_BOOKING_CONFIG,
    DEFAULT_SALES_CONFIG: DEFAULT_SALES_CONFIG,
    DEFAULT_CONTACT_INFO: DEFAULT_CONTACT_INFO,
    applyContactInfo: applyContactInfo,
    normalizeSettings: normalizeSettings,
    getCachedSettings: getCachedSettings,
    saveCachedSettings: saveCachedSettings,
    loadSettings: loadSettings,
    evaluateDiscounts: evaluateDiscounts,
    getNextNudge: getNextNudge,
    getItemBadgeInfo: getItemBadgeInfo,
    renderDealsShowcase: renderDealsShowcase
  };

  function initSmartHamburgerFade() {
    var btns = document.querySelectorAll('.sh-hamburger-float');
    if (!btns.length) return;
    var update = function () {
      var scrolled = (window.scrollY || window.pageYOffset || 0) > 40;
      btns.forEach(function (b) {
        b.classList.toggle('is-scrolled', scrolled);
      });
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSmartHamburgerFade);
  } else {
    initSmartHamburgerFade();
  }
})(window);

/* sh-pay-ui-module */
(function (global) {
  const PENDING_KEY = 'sh_pending_checkout_v1';

  // Global crash & storage resilience guard
  const safe = {
    getJson: function (key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (_) { return fallback; }
    },
    setJson: function (key, val) {
      try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
    },
    remove: function (key) {
      try { localStorage.removeItem(key); } catch (_) {}
    }
  };

  if (!global.__shCrashGuardBound) {
    global.__shCrashGuardBound = true;
    global.addEventListener('unhandledrejection', function (e) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
    });
  }
  global.SweetHavenSafe = safe;

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  const ICONS = {
    cancel: '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
    wallet: '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/><circle cx="17" cy="14" r="1.2"/></svg>',
    lock: '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    clock: '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    phone: '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2" width="12" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>',
    wifi: '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>'
  };

  function getScenarioMeta(code, opts) {
    const amt = Number(opts && opts.amount ? opts.amount : 0).toLocaleString();
    const phone = esc((opts && opts.phone) || '');
    const customMsg = opts && opts.message ? esc(opts.message) : '';
    const map = {
      CANCELLED: {
        badge: 'PROMPT CANCELLED', tone: 'rose', icon: ICONS.cancel,
        title: 'Payment Prompt Cancelled',
        desc: 'You closed the M-Pesa PIN popup on ' + (phone || 'your phone') + '. No money was deducted and no order was placed.',
        primaryText: 'Resend M-Pesa Prompt', secondaryText: 'Use Different Number', secondaryMode: 'edit-phone', showPhoneEdit: false
      },
      INSUFFICIENT_FUNDS: {
        badge: 'INSUFFICIENT BALANCE', tone: 'amber', icon: ICONS.wallet,
        title: 'Insufficient M-Pesa Balance',
        desc: 'Your M-Pesa balance could not cover KSh ' + amt + '. Top up or switch to another M-Pesa number below.',
        primaryText: 'Retry Payment Now', secondaryText: 'Try Another Number', secondaryMode: 'edit-phone', showPhoneEdit: false
      },
      WRONG_PIN: {
        badge: 'INCORRECT M-PESA PIN', tone: 'rose', icon: ICONS.lock,
        title: 'Incorrect M-Pesa PIN',
        desc: 'The M-Pesa PIN entered was incorrect. Check your PIN carefully so your SIM stays safe, then retry.',
        primaryText: 'Send Fresh Prompt', secondaryText: 'Change Phone Number', secondaryMode: 'edit-phone', showPhoneEdit: false
      },
      TIMEOUT: {
        badge: 'PROMPT TIMED OUT', tone: 'plum', icon: ICONS.clock,
        title: 'M-Pesa Prompt Expired',
        desc: 'Safaricom timed out waiting for PIN entry on ' + (phone || 'your phone') + '. Already paid via M-Pesa SMS? Tap Verify Status first before resending.',
        primaryText: 'Resend Fresh Prompt', secondaryText: 'I Already Paid - Verify Status', secondaryMode: 'verify-status', showPhoneEdit: false
      },
      INVALID_NUMBER: {
        badge: 'CHECK PHONE NUMBER', tone: 'rose', icon: ICONS.phone,
        title: 'Invalid M-Pesa Number',
        desc: customMsg || 'Safaricom M-Pesa could not reach that number. Enter an active Kenyan Safaricom number below.',
        primaryText: 'Send Prompt to This Number', secondaryText: '', secondaryMode: '', showPhoneEdit: true
      },
      AMOUNT_MISMATCH: {
        badge: 'INCOMPLETE PAYMENT', tone: 'amber', icon: ICONS.wallet,
        title: 'Payment Amount Mismatch',
        desc: customMsg || ('Received payment did not match the required KSh ' + amt + '. Re-verify status or retry full payment.'),
        primaryText: 'Retry Full Amount', secondaryText: 'Verify Payment Status', secondaryMode: 'verify-status', showPhoneEdit: false
      },
      GATEWAY_TIMEOUT: {
        badge: 'GATEWAY DELAY', tone: 'plum', icon: ICONS.wifi,
        title: 'M-Pesa Gateway Delayed',
        desc: 'Connection took too long to respond. If a prompt arrived on your phone and you entered your PIN, tap Check If Already Paid.',
        primaryText: 'Resend M-Pesa Prompt', secondaryText: 'Check If Already Paid', secondaryMode: 'verify-status', showPhoneEdit: false
      },
      NETWORK_ERROR: {
        badge: 'OFFLINE / CONNECTION LOST', tone: 'plum', icon: ICONS.wifi,
        title: 'Connection Interrupted',
        desc: 'Your internet went offline. If you already completed M-Pesa on your phone, we will automatically verify once your data reconnects.',
        primaryText: 'Try Again', secondaryText: 'Check Payment Status', secondaryMode: 'verify-status', showPhoneEdit: false
      },
      RATE_LIMIT: {
        badge: 'TOO MANY ATTEMPTS', tone: 'amber', icon: ICONS.clock,
        title: 'Please Wait a Moment',
        desc: customMsg || 'Too many payment attempts were sent briefly. Wait 1 to 2 minutes before retrying.',
        primaryText: 'Check Payment Status', secondaryText: 'Close', secondaryMode: 'close', showPhoneEdit: false
      },
      SESSION_EXPIRED: {
        badge: 'SESSION EXPIRED', tone: 'plum', icon: ICONS.clock,
        title: 'Checkout Session Expired',
        desc: 'This checkout session expired. Please return to checkout and submit your order fresh.',
        primaryText: 'Back to Checkout', secondaryText: '', secondaryMode: '', isCloseOnly: true, showPhoneEdit: false
      },
      GATEWAY_REJECTED: {
        badge: 'PROMPT NOT SENT', tone: 'rose', icon: ICONS.phone,
        title: 'Could Not Trigger M-Pesa',
        desc: customMsg || 'M-Pesa declined to send the prompt right now. Confirm your line is registered on M-Pesa and try again.',
        primaryText: 'Retry Payment', secondaryText: 'Edit Phone Number', secondaryMode: 'edit-phone', showPhoneEdit: false
      }
    };
    return map[code] || {
      badge: 'PAYMENT UNVERIFIED', tone: 'rose', icon: ICONS.cancel,
      title: 'Payment Not Completed',
      desc: customMsg || 'Your M-Pesa payment was not completed. No funds were deducted and no order was passed.',
      primaryText: 'Try Payment Again', secondaryText: 'Edit Phone Number', secondaryMode: 'edit-phone', showPhoneEdit: false
    };
  }

  let activePoll = null;
  let onlineHandler = null;
  function clearActivePoll() {
    if (activePoll) { clearInterval(activePoll); activePoll = null; }
    if (onlineHandler) { global.removeEventListener('online', onlineHandler); onlineHandler = null; }
  }

  function runCheckout(opts) {
    const waitModal = document.getElementById('mpesaWaitModal');
    if (!waitModal) return;

    const card = waitModal.querySelector('.mpesa-wait-card');
    const activeView = document.getElementById('mpesaActiveView');
    const errorView = document.getElementById('mpesaErrorView');
    const titleEl = document.getElementById('mpesaWaitTitle');
    const msgEl = document.getElementById('mpesaWaitMsg');
    const amtEl = document.getElementById('mpesaWaitAmount');
    const step1 = document.getElementById('mpesaStep1');
    const step2 = document.getElementById('mpesaStep2');
    const step3 = document.getElementById('mpesaStep3');
    const checkBtn = document.getElementById('mpesaWaitCheckBtn');
    const cancelBtn = document.getElementById('mpesaWaitCancelBtn');

    const errBadge = document.getElementById('mpesaErrBadge');
    const errIcon = document.getElementById('mpesaErrIcon');
    const errTitle = document.getElementById('mpesaErrTitle');
    const errDesc = document.getElementById('mpesaErrDesc');
    const errPhoneWrap = document.getElementById('mpesaErrPhoneWrap');
    const errPhoneInput = document.getElementById('mpesaErrPhoneInput');
    const errPrimaryBtn = document.getElementById('mpesaErrPrimaryBtn');
    const errSecondaryBtn = document.getElementById('mpesaErrSecondaryBtn');
    const errCloseBtn = document.getElementById('mpesaErrCloseBtn');
    const errStep1 = document.getElementById('mpesaErrStep1');
    const errStep2 = document.getElementById('mpesaErrStep2');
    const errStep3 = document.getElementById('mpesaErrStep3');
    let isChecking = false, isSendingStk = false;
    function setBusy(btn, on, txt) {
      if (!btn) return;
      if (on) { if (!btn.dataset.orig) btn.dataset.orig = btn.textContent; if (txt) btn.textContent = txt; btn.disabled = true; btn.classList.add('sh-btn-busy'); }
      else { if (btn.dataset.orig) { btn.textContent = btn.dataset.orig; delete btn.dataset.orig; } btn.disabled = false; btn.classList.remove('sh-btn-busy'); }
    }

    let currentPhone = String(opts.phone || '').trim();
    const orderId = String(opts.orderId || '');
    const amount = Number(opts.amount || 0);
    const kind = opts.kind === 'booking' ? 'booking' : 'order';
    const depPct = Number(opts.depositPercent || 50);

    safe.setJson(PENDING_KEY, {
      orderId: orderId,
      kind: kind,
      phone: currentPhone,
      amount: amount,
      depositPercent: depPct,
      record: opts.recordSnapshot || null,
      ts: Date.now()
    });

    function setSteps(s1, s2, s3) {
      if (step1) step1.className = 'mpesa-step ' + s1;
      if (step2) step2.className = 'mpesa-step ' + s2;
      if (step3) step3.className = 'mpesa-step ' + s3;
    }

    function showWaiting() {
      if (card) card.classList.remove('is-error-state');
      if (activeView) activeView.style.display = 'block';
      if (errorView) errorView.style.display = 'none';
      if (titleEl) titleEl.textContent = 'Sending M-Pesa Prompt';
      if (msgEl) msgEl.textContent = 'Requesting ' + (kind === 'booking' ? (depPct + '% deposit ') : '') + 'M-Pesa prompt for ' + currentPhone + '...';
      if (amtEl) amtEl.textContent = (kind === 'booking' ? (depPct + '% Deposit: ') : 'Total: ') + 'KSh ' + amount.toLocaleString();
      setSteps('is-active', '', '');
      waitModal.classList.add('open');
    }

    function closeAll(keepDraft) {
      clearActivePoll();
      if (!keepDraft) safe.remove(PENDING_KEY);
      waitModal.classList.remove('open');
      if (typeof opts.onCancel === 'function') opts.onCancel();
    }

    function showScenarioError(code, message) {
      if (activePoll) { clearInterval(activePoll); activePoll = null; }
      const dbScen = {
        DB_WRITE_FAILED: { badge: 'STEP 3: DATABASE ERROR', tone: 'amber', icon: ICONS.wallet, failStep: 3, title: 'Database Failed to Save Order', desc: message || 'Payment check responded, but database failed to record it. Tap Verify & Save below — do NOT pay twice.', primaryText: 'Verify & Retry Save', primaryMode: 'verify-status', secondaryText: 'Close', secondaryMode: 'close', showPhoneEdit: false },
        DB_READ_FAILED: { badge: 'STEP 1: DATABASE ERROR', tone: 'rose', icon: ICONS.cancel, failStep: 1, title: 'Database Unavailable', desc: message || 'Could not load order before sending prompt. No money charged.', primaryText: 'Retry Payment Request', secondaryText: 'Close', secondaryMode: 'close', showPhoneEdit: false },
        GATEWAY_CONFIG: { badge: 'STEP 1: GATEWAY ERROR', tone: 'rose', icon: ICONS.cancel, failStep: 1, title: 'M-Pesa Gateway Unavailable', desc: message || 'Payment gateway unavailable. No money deducted.', primaryText: 'Close', isCloseOnly: true, secondaryText: '', showPhoneEdit: false },
        RATE_LIMIT: { badge: 'STEP 1: RATE LIMIT', tone: 'amber', icon: ICONS.clock, failStep: 1, title: 'Too Many Requests', desc: message || 'Wait a couple of minutes before trying again.', primaryText: 'Close', isCloseOnly: true, secondaryText: '', showPhoneEdit: false },
        GATEWAY_TIMEOUT: { badge: 'STEP 1: GATEWAY TIMEOUT', tone: 'plum', icon: ICONS.clock, failStep: 1, title: 'M-Pesa Gateway Timed Out', desc: message || 'If a PIN prompt appears on your phone, enter PIN then tap Verify Status.', primaryText: 'Verify Payment Status', primaryMode: 'verify-status', secondaryText: 'Resend Prompt', secondaryMode: 'resend', showPhoneEdit: false }
      };
      const fMap = { INVALID_NUMBER: 1, GATEWAY_REJECTED: 1, NETWORK_ERROR: 1, SESSION_EXPIRED: 1, CANCELLED: 2, INSUFFICIENT_FUNDS: 2, WRONG_PIN: 2, TIMEOUT: 2, PAYMENT_FAILED: 2, AMOUNT_MISMATCH: 3, DB_WRITE_FAILED: 3 };
      const meta = dbScen[code] || getScenarioMeta(code, { amount: amount, phone: currentPhone, message: message });
      const fsIdx = meta.failStep || fMap[code] || 2;
      if (errStep1) errStep1.className = 'mpesa-step ' + (fsIdx === 1 ? 'is-error' : 'is-done');
      if (errStep2) errStep2.className = 'mpesa-step ' + (fsIdx === 2 ? 'is-error' : (fsIdx > 2 ? 'is-done' : ''));
      if (errStep3) errStep3.className = 'mpesa-step ' + (fsIdx === 3 ? 'is-error' : '');
      if (card) card.classList.add('is-error-state');
      if (activeView) activeView.style.display = 'none';
      if (errorView) errorView.style.display = 'block';
      if (errBadge) { errBadge.textContent = meta.badge; errBadge.className = 'sh-err-badge tone-' + meta.tone; }
      if (errIcon) { errIcon.innerHTML = meta.icon; errIcon.className = 'sh-err-icon-wrap tone-' + meta.tone; }
      if (errTitle) errTitle.textContent = meta.title;
      if (errDesc) errDesc.textContent = meta.desc;
      if (errPhoneWrap) errPhoneWrap.style.display = meta.showPhoneEdit ? 'block' : 'none';
      if (errPhoneInput) errPhoneInput.value = currentPhone;

      if (errPrimaryBtn) {
        errPrimaryBtn.textContent = meta.primaryText;
        setBusy(errPrimaryBtn, false);
        errPrimaryBtn.onclick = function () {
          if (meta.isCloseOnly) { closeAll(false); return; }
          if (meta.primaryMode === 'verify-status') { showWaiting(); setSteps('is-done', 'is-done', 'is-active'); if (titleEl) titleEl.textContent = 'Verifying & Saving'; checkOnce(true); return; }
          if (errPhoneWrap && errPhoneWrap.style.display !== 'none' && errPhoneInput) {
            const nextPhone = errPhoneInput.value.trim();
            if (nextPhone.replace(/\D/g, '').length < 9) {
              errDesc.textContent = 'Enter a valid Kenyan M-Pesa mobile number (07XX XXX XXX).';
              errPhoneInput.focus();
              return;
            }
            currentPhone = nextPhone;
          }
          initiateStk();
        };
      }

      if (errSecondaryBtn) {
        if (meta.secondaryText) {
          errSecondaryBtn.style.display = 'block';
          errSecondaryBtn.textContent = meta.secondaryText;
          errSecondaryBtn.onclick = function () {
            if (meta.secondaryMode === 'verify-status') {
              showWaiting();
              if (titleEl) titleEl.textContent = 'Verifying Payment';
              if (msgEl) msgEl.textContent = 'Checking M-Pesa confirmation for ' + currentPhone + '...';
              checkOnce(true);
            } else if (meta.secondaryMode === 'edit-phone') {
              if (errPhoneWrap) errPhoneWrap.style.display = 'block';
              if (errPhoneInput) { errPhoneInput.value = currentPhone; errPhoneInput.focus(); }
              if (errPrimaryBtn) errPrimaryBtn.textContent = 'Send Prompt to New Number';
              errSecondaryBtn.style.display = 'none';
            } else if (meta.secondaryMode === 'resend') {
              initiateStk();
            } else {
              closeAll(false);
            }
          };
        } else {
          errSecondaryBtn.style.display = 'none';
        }
      }

      if (errCloseBtn) errCloseBtn.onclick = function () { closeAll(code === 'NETWORK_ERROR' || code === 'TIMEOUT'); };
      waitModal.classList.add('open');
    }

    async function checkOnce(fromManualCheck) {
      if (fromManualCheck) { if (isChecking) return false; isChecking = true; setBusy(checkBtn, true, 'Verifying M-Pesa...'); }
      try {
        const sr = await fetch('/api/pay/status?id=' + encodeURIComponent(orderId), { cache: 'no-store' });
        const sd = await sr.json().catch(function () { return {}; });
        if (!sr.ok) {
          if (sr.status === 404) { safe.remove(PENDING_KEY); showScenarioError('SESSION_EXPIRED', sd.error); return true; }
          if (sd.errorCode === 'DB_WRITE_FAILED' || sd.errorCode === 'DB_READ_FAILED') { showScenarioError(sd.errorCode, sd.message || sd.error); return true; }
          if (fromManualCheck) showScenarioError('NETWORK_ERROR', sd.error);
          return false;
        }
        if (sd.paid) {
          clearActivePoll();
          safe.remove(PENDING_KEY);
          setSteps('is-done', 'is-done', 'is-done');
          if (titleEl) titleEl.textContent = 'Payment Verified!';
          if (msgEl) msgEl.textContent = 'Confirmation received. Unlocking your receipt...';
          setTimeout(function () {
            waitModal.classList.remove('open');
            if (typeof opts.onPaid === 'function') opts.onPaid(Object.assign({}, sd, { verifiedPhone: currentPhone }));
          }, 380);
          return true;
        }
        if (sd.failed) {
          showScenarioError(sd.errorCode || 'PAYMENT_FAILED', sd.message);
          return true;
        }
        if (fromManualCheck && msgEl) {
          msgEl.textContent = 'Still waiting for Safaricom M-Pesa confirmation on ' + currentPhone + '.';
        }
      } catch (_) {
        if (fromManualCheck) showScenarioError('NETWORK_ERROR', 'Unable to verify right now. Check your connection.');
      } finally {
        if (fromManualCheck) { isChecking = false; setBusy(checkBtn, false); }
      }
      return false;
    }

    // Re-check automatically if user drops offline and reconnects
    clearActivePoll();
    onlineHandler = function () {
      if (waitModal.classList.contains('open')) checkOnce(true);
    };
    global.addEventListener('online', onlineHandler);

    async function initiateStk() {
      if (isSendingStk) return;
      isSendingStk = true;
      if (activePoll) { clearInterval(activePoll); activePoll = null; }
      showWaiting();
      setBusy(checkBtn, true, 'Sending STK Prompt...');
      if (cancelBtn) cancelBtn.onclick = function () { closeAll(false); };
      if (checkBtn) checkBtn.onclick = function () { checkOnce(true); };

      try {
        const res = await fetch('/api/pay/stk-push', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId: orderId, phone: currentPhone })
        });
        const data = await res.json().catch(function () { return {}; });
        if (!res.ok || !data.ok) {
          showScenarioError(data.errorCode || (res.status === 404 ? 'SESSION_EXPIRED' : 'GATEWAY_REJECTED'), data.error);
          return;
        }
        if (data.alreadyPaid) {
          clearActivePoll();
          safe.remove(PENDING_KEY);
          waitModal.classList.remove('open');
          if (typeof opts.onPaid === 'function') opts.onPaid(Object.assign({}, data, { paid: true, verifiedPhone: currentPhone }));
          return;
        }
        isSendingStk = false; setBusy(checkBtn, false);
        setSteps('is-done', 'is-active', '');
        if (titleEl) titleEl.textContent = 'Waiting for M-Pesa PIN';
        if (msgEl) msgEl.textContent = 'Prompt sent to ' + currentPhone + '! Check your phone screen and enter your M-Pesa PIN.';

        let tries = 0;
        activePoll = setInterval(async function () {
          tries += 1;
          const done = await checkOnce(false);
          if (done) return;
          if (tries >= 30) {
            showScenarioError('TIMEOUT', 'No M-Pesa confirmation received within 90 seconds.');
          }
        }, 3000);
      } catch (_) {
        showScenarioError('NETWORK_ERROR', 'Could not reach Sweet Haven payment gateway.');
      } finally {
        isSendingStk = false; setBusy(checkBtn, false);
      }
    }

    initiateStk();
  }

  async function checkPendingRecovery(kind, onPaidRecovered) {
    const draft = safe.getJson(PENDING_KEY, null);
    if (!draft || !draft.orderId || draft.kind !== kind) return;
    if (Date.now() - Number(draft.ts || 0) > 2 * 3600 * 1000) {
      safe.remove(PENDING_KEY);
      return;
    }
    try {
      const res = await fetch('/api/pay/status?id=' + encodeURIComponent(draft.orderId), { cache: 'no-store' });
      if (res.status === 404) { safe.remove(PENDING_KEY); return; }
      const sd = await res.json().catch(function () { return {}; });
      if (sd && sd.paid) {
        safe.remove(PENDING_KEY);
        if (typeof onPaidRecovered === 'function') onPaidRecovered(draft, sd);
      }
    } catch (_) {}
  }

  global.SweetHavenPayUI = {
    runCheckout: runCheckout,
    clearActivePoll: clearActivePoll,
    checkPendingRecovery: checkPendingRecovery
  };
})(window);


(function (global) {
  'use strict';

  var ICONS = {
    error: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
    warning: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    success: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>',
    info: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
  };

  function cleanMsg(msg) {
    return String(msg || 'Notice').replace(/[✅❌⚠️🍭💌]/g, '').trim();
  }

  function ensureFallbackCss(stack) {
    if (document.getElementById('shNotifyFallbackCss')) return;
    try {
      if (stack && global.getComputedStyle(stack).position === 'fixed') return;
    } catch (_) {}
    var st = document.createElement('style');
    st.id = 'shNotifyFallbackCss';
    st.textContent =
      '.sh-toast-stack{position:fixed;top:76px;right:14px;z-index:99999;display:flex;flex-direction:column;gap:10px;max-width:min(380px,calc(100vw - 28px));pointer-events:none;}' +
      '.sh-toast{pointer-events:auto;display:flex;align-items:flex-start;gap:10px;padding:12px 14px;border-radius:16px;font-family:"Poppins",sans-serif;font-size:.86rem;font-weight:600;line-height:1.45;box-shadow:0 12px 30px rgba(74,21,75,.16);border:2px solid #ffd6e5;background:#fff;color:#4a154b;transform:translateY(-8px);opacity:0;transition:transform .22s ease,opacity .22s ease;}' +
      '.sh-toast.show{transform:translateY(0);opacity:1;}' +
      '.sh-toast.tone-error{background:#fff1f2;border-color:#fda4af;color:#9f1239;}' +
      '.sh-toast.tone-warning{background:#fffbeb;border-color:#fcd34d;color:#92400e;}' +
      '.sh-toast.tone-success{background:#f0fdf4;border-color:#86efac;color:#166534;}' +
      '.sh-toast.tone-info{background:#fdf2f8;border-color:#f9a8d4;color:#831843;}' +
      '.sh-toast-ico{flex-shrink:0;display:inline-flex;margin-top:2px;}' +
      '.sh-toast-msg{flex:1;word-break:break-word;}' +
      '.sh-toast-close{border:none;background:transparent;color:inherit;opacity:.7;cursor:pointer;font-size:1rem;line-height:1;padding:2px 4px;font-weight:700;}' +
      '.sh-inline-notice{display:flex;align-items:flex-start;gap:9px;padding:11px 13px;border-radius:14px;margin:10px 0 4px;font-family:"Poppins",sans-serif;font-size:.84rem;font-weight:600;line-height:1.4;border:1.5px solid #fda4af;background:#fff1f2;color:#9f1239;text-align:left;}' +
      '.sh-inline-notice.tone-warning{background:#fffbeb;border-color:#fcd34d;color:#92400e;}' +
      '.sh-inline-notice.tone-success{background:#f0fdf4;border-color:#86efac;color:#166534;}';
    document.head.appendChild(st);
  }

  function getStack() {
    var stack = document.getElementById('shToastStack');
    if (!stack && document.body) {
      stack = document.createElement('div');
      stack.id = 'shToastStack';
      stack.className = 'sh-toast-stack';
      stack.setAttribute('aria-live', 'polite');
      document.body.appendChild(stack);
      ensureFallbackCss(stack);
    }
    return stack;
  }

  function toast(msg, type, ms) {
    var tone = ICONS[type] ? type : 'info';
    var stack = getStack();
    if (!stack) return;
    while (stack.children.length >= 3) {
      stack.removeChild(stack.firstChild);
    }
    var el = document.createElement('div');
    el.className = 'sh-toast tone-' + tone;
    el.setAttribute('role', tone === 'error' ? 'alert' : 'status');

    var ico = document.createElement('span');
    ico.className = 'sh-toast-ico';
    ico.innerHTML = ICONS[tone];

    var txt = document.createElement('span');
    txt.className = 'sh-toast-msg';
    txt.textContent = cleanMsg(msg);

    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'sh-toast-close';
    close.setAttribute('aria-label', 'Dismiss notice');
    close.textContent = '\u00d7';

    function dismiss() {
      el.classList.remove('show');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 220);
    }
    close.addEventListener('click', dismiss);

    el.appendChild(ico);
    el.appendChild(txt);
    el.appendChild(close);
    stack.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('show'); });

    var duration = typeof ms === 'number' ? ms : (tone === 'error' ? 6200 : 4800);
    if (duration > 0) setTimeout(dismiss, duration);
  }

  function clearInline(boxId) {
    var box = document.getElementById(boxId);
    if (!box) return;
    box.style.display = 'none';
    box.textContent = '';
    box.className = 'sh-inline-notice';
  }

  function inline(boxId, msg, type, focusTarget) {
    var tone = ICONS[type] ? type : 'error';
    var box = document.getElementById(boxId);
    if (!box) { toast(msg, tone); return; }

    box.className = 'sh-inline-notice tone-' + tone;
    box.innerHTML = '';

    var ico = document.createElement('span');
    ico.className = 'sh-toast-ico';
    ico.innerHTML = ICONS[tone];

    var txt = document.createElement('span');
    txt.className = 'sh-toast-msg';
    txt.textContent = cleanMsg(msg);

    box.appendChild(ico);
    box.appendChild(txt);
    box.style.display = 'flex';
    try { box.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}

    if (focusTarget) {
      var targetEl = typeof focusTarget === 'string'
        ? (document.getElementById(focusTarget) || document.querySelector(focusTarget))
        : focusTarget;
      if (targetEl && typeof targetEl.focus === 'function') {
        try { targetEl.focus(); } catch (_) {}
      }
    }

    var scope = box.closest('form, .modal-content, .booking-form-card') || box.parentElement;
    if (scope && !scope.dataset.shClearBound) {
      scope.dataset.shClearBound = '1';
      scope.addEventListener('input', function () {
        scope.querySelectorAll('.sh-inline-notice').forEach(function (n) {
          if (n.style.display !== 'none') clearInline(n.id);
        });
      });
      scope.addEventListener('change', function () {
        scope.querySelectorAll('.sh-inline-notice').forEach(function (n) {
          if (n.style.display !== 'none') clearInline(n.id);
        });
      });
    }
  }

  global.SweetHavenNotify = {
    toast: toast,
    inline: inline,
    clearInline: clearInline
  };
})(window);
