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
