export const DEFAULT_BOOKING_CONFIG = {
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

export const DEFAULT_CONTACT_INFO = {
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

export const DEFAULT_SALES_CONFIG = {
  bannerText: '',
  freeDeliveryMin: 0,
  rules: []
};

export const DEFAULT_SETTINGS = {
  heroPriceBadge: 'Mini Cup — KSh 100 | Maxi Cup — KSh 159',
  bookingConfig: DEFAULT_BOOKING_CONFIG,
  salesConfig: DEFAULT_SALES_CONFIG,
  contactInfo: DEFAULT_CONTACT_INFO
};

function txt(val, max = 140) {
  return String(val === undefined || val === null ? '' : val).replace(/[<>]/g, '').trim().slice(0, max);
}

function intRange(val, fallback, min, max) {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function sanitizeBookingConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const def = DEFAULT_BOOKING_CONFIG;

  const rawFlavors = Array.isArray(src.flavors)
    ? src.flavors
    : (typeof src.flavors === 'string' ? src.flavors.split(',') : def.flavors);
  const flavors = [];
  const seenFlav = new Set();
  for (const f of rawFlavors) {
    const c = txt(f, 40);
    if (c && !seenFlav.has(c.toLowerCase())) {
      seenFlav.add(c.toLowerCase());
      flavors.push(c);
    }
    if (flavors.length >= 20) break;
  }

  const rawPkgs = Array.isArray(src.packages) && src.packages.length ? src.packages : def.packages;
  const packages = [];
  const seenKey = new Set();
  rawPkgs.forEach((p, idx) => {
    if (!p || typeof p !== 'object') return;
    let key = txt(p.key || p.name || ('pkg_' + (idx + 1)), 32).toLowerCase().replace(/[^a-z0-9_-]/g, '_').replace(/^_+|_+$/g, '');
    if (!key) key = 'pkg_' + (idx + 1);
    while (seenKey.has(key)) key += '_' + (idx + 1);
    seenKey.add(key);
    const name = txt(p.name, 48);
    if (!name) return;
    packages.push({
      key,
      name,
      badge: txt(p.badge, 28),
      limit: intRange(p.limit, 20, 1, 2000),
      price: intRange(p.price, 4000, 0, 1000000),
      hours: txt(p.hours || '3 hours', 28) || '3 hours',
      offerText: txt(p.offerText, 64),
      active: p.active !== false
    });
  });

  return {
    kicker: txt(src.kicker !== undefined ? src.kicker : def.kicker, 60) || def.kicker,
    heroTitle: txt(src.heroTitle !== undefined ? src.heroTitle : def.heroTitle, 90) || def.heroTitle,
    heroSubtitle: txt(src.heroSubtitle !== undefined ? src.heroSubtitle : def.heroSubtitle, 240) || def.heroSubtitle,
    promoHighlight: txt(src.promoHighlight !== undefined ? src.promoHighlight : def.promoHighlight, 160),
    minDaysAhead: intRange(src.minDaysAhead, def.minDaysAhead, 0, 90),
    depositPercent: intRange(src.depositPercent, def.depositPercent, 10, 100),
    extraGuestPrice: intRange(src.extraGuestPrice, def.extraGuestPrice, 0, 50000),
    labelsAddonPrice: intRange(src.labelsAddonPrice, def.labelsAddonPrice, 0, 100000),
    labelsAddonTitle: txt(src.labelsAddonTitle !== undefined ? src.labelsAddonTitle : def.labelsAddonTitle, 64) || def.labelsAddonTitle,
    labelsAddonNote: txt(src.labelsAddonNote !== undefined ? src.labelsAddonNote : def.labelsAddonNote, 140) || def.labelsAddonNote,
    includesNote: txt(src.includesNote !== undefined ? src.includesNote : def.includesNote, 160) || def.includesNote,
    durationRibbon: txt(src.durationRibbon !== undefined ? src.durationRibbon : def.durationRibbon, 120) || def.durationRibbon,
    transportFreeLabel: txt(src.transportFreeLabel !== undefined ? src.transportFreeLabel : def.transportFreeLabel, 70) || def.transportFreeLabel,
    transportFreeNote: txt(src.transportFreeNote !== undefined ? src.transportFreeNote : def.transportFreeNote, 120) || def.transportFreeNote,
    transportOutsideLabel: txt(src.transportOutsideLabel !== undefined ? src.transportOutsideLabel : def.transportOutsideLabel, 70) || def.transportOutsideLabel,
    transportOutsideNote: txt(src.transportOutsideNote !== undefined ? src.transportOutsideNote : def.transportOutsideNote, 140) || def.transportOutsideNote,
    flavors: flavors.length ? flavors : def.flavors.slice(),
    packages: packages.length ? packages : def.packages.map((p) => ({ ...p }))
  };
}

const VALID_KINDS = new Set(['bulk_qty', 'min_spend', 'sitewide', 'promo_code', 'guest_tier', 'early_bird']);
const VALID_TARGETS = new Set(['all', 'products', 'merch', 'bookings']);

export function sanitizeSalesConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const rawRules = Array.isArray(src.rules) ? src.rules : [];
  const rules = [];
  const seenIds = new Set();

  rawRules.forEach((r, idx) => {
    if (!r || typeof r !== 'object') return;
    let id = txt(r.id || ('rule_' + (idx + 1)), 32).replace(/[^a-zA-Z0-9_-]/g, '');
    if (!id) id = 'rule_' + (idx + 1);
    while (seenIds.has(id)) id += '_' + idx;
    seenIds.add(id);

    const kind = VALID_KINDS.has(r.kind) ? r.kind : 'bulk_qty';
    const target = VALID_TARGETS.has(r.target) ? r.target : 'all';
    const discountType = r.discountType === 'fixed' ? 'fixed' : 'percent';
    const value = discountType === 'percent'
      ? intRange(r.value, 10, 1, 90)
      : intRange(r.value, 100, 1, 500000);
    const code = kind === 'promo_code'
      ? String(r.code || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 20)
      : '';
    if (kind === 'promo_code' && !code) return;

    rules.push({
      id,
      name: txt(r.name, 64) || 'Sweet Deal',
      active: r.active !== false,
      kind,
      target,
      minQty: intRange(r.minQty, kind === 'bulk_qty' ? 5 : (kind === 'guest_tier' ? 40 : (kind === 'early_bird' ? 14 : 0)), 0, 5000),
      minSpend: intRange(r.minSpend, kind === 'min_spend' ? 1500 : 0, 0, 1000000),
      discountType,
      value,
      code,
      badge: txt(r.badge, 36)
    });
  });

  return {
    bannerText: txt(src.bannerText, 160),
    freeDeliveryMin: intRange(src.freeDeliveryMin, 0, 0, 1000000),
    rules: rules.slice(0, 25)
  };
}

function normalizeContactNumbers(rawPhone) {
  const cleaned = String(rawPhone || '').trim();
  const digits = cleaned.replace(/\D/g, '');
  let wa = '254740503058';
  let tel = '+254740503058';
  if (digits.length >= 9) {
    if (digits.startsWith('254') && digits.length >= 12) {
      wa = digits;
      tel = '+' + digits;
    } else if (digits.startsWith('0') && digits.length >= 10) {
      wa = '254' + digits.slice(1);
      tel = '+254' + digits.slice(1);
    } else if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) {
      wa = '254' + digits;
      tel = '+254' + digits;
    } else {
      wa = digits;
      tel = cleaned.startsWith('+') ? ('+' + digits) : ('+' + digits);
    }
  }
  return { wa, tel };
}

export function sanitizeContactInfo(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const d = DEFAULT_CONTACT_INFO;
  const phoneDisplay = txt(src.phoneDisplay !== undefined ? src.phoneDisplay : d.phoneDisplay, 32) || d.phoneDisplay;
  const nums = normalizeContactNumbers(phoneDisplay);
  const waCustom = String(src.whatsappNumber || '').replace(/\D/g, '');
  const whatsappNumber = waCustom.length >= 9 ? waCustom : nums.wa;
  const email = txt(src.email !== undefined ? src.email : d.email, 90) || d.email;
  const address = txt(src.address !== undefined ? src.address : d.address, 120) || d.address;
  const hours = txt(src.hours !== undefined ? src.hours : d.hours, 80) || d.hours;
  const cleanSocialUrl = (u, fallback) => {
    const v = String(u || '').trim();
    return /^https?:\/\//i.test(v) ? v.slice(0, 160) : fallback;
  };
  return {
    phoneDisplay,
    phoneTel: nums.tel,
    whatsappNumber,
    email,
    address,
    hours,
    instagramUrl: cleanSocialUrl(src.instagramUrl, d.instagramUrl),
    instagramHandle: txt(src.instagramHandle !== undefined ? src.instagramHandle : d.instagramHandle, 48) || d.instagramHandle,
    tiktokUrl: cleanSocialUrl(src.tiktokUrl, d.tiktokUrl),
    tiktokHandle: txt(src.tiktokHandle !== undefined ? src.tiktokHandle : d.tiktokHandle, 48) || d.tiktokHandle
  };
}

export function mergeSettings(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  const heroPriceBadge = s.heroPriceBadge === '' ? '' : (s.heroPriceBadge !== undefined ? txt(s.heroPriceBadge, 140) : DEFAULT_SETTINGS.heroPriceBadge);
  return {
    heroPriceBadge,
    bookingConfig: sanitizeBookingConfig(s.bookingConfig),
    salesConfig: sanitizeSalesConfig(s.salesConfig),
    contactInfo: sanitizeContactInfo(s.contactInfo),
    updatedAt: s.updatedAt || ''
  };
}

export function evaluateDiscounts({ salesConfig, target, subtotal, qty = 1, promoCode = '', guests = 0, daysAhead = 0 }) {
  const sub = Math.max(0, Math.round(Number(subtotal) || 0));
  const sc = salesConfig && typeof salesConfig === 'object' ? salesConfig : DEFAULT_SALES_CONFIG;
  const rules = Array.isArray(sc.rules) ? sc.rules : [];
  const normCode = String(promoCode || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 20);

  let bestRule = null;
  let bestSavings = 0;
  let codeRuleMatched = null;
  let codeInvalidReason = '';

  if (sub > 0) {
    for (const r of rules) {
      if (!r || !r.active) continue;
      if (r.target !== 'all' && r.target !== target) continue;

      let eligible = false;
      if (r.kind === 'sitewide') {
        eligible = true;
      } else if (r.kind === 'bulk_qty') {
        eligible = target !== 'bookings' && Number(qty) >= Math.max(1, Number(r.minQty) || 1);
      } else if (r.kind === 'min_spend') {
        eligible = sub >= Math.max(1, Number(r.minSpend) || 1);
      } else if (r.kind === 'guest_tier') {
        eligible = target === 'bookings' && Number(guests) >= Math.max(1, Number(r.minQty) || 1);
      } else if (r.kind === 'early_bird') {
        eligible = target === 'bookings' && Number(daysAhead) >= Math.max(1, Number(r.minQty) || 1);
      } else if (r.kind === 'promo_code') {
        if (normCode && normCode === r.code) {
          codeRuleMatched = r;
          const reqSpend = Number(r.minSpend) || 0;
          const reqQty = Number(r.minQty) || 0;
          if (sub < reqSpend) {
            codeInvalidReason = 'Minimum spend KSh ' + reqSpend.toLocaleString() + ' required for ' + r.code + '.';
          } else if (reqQty > 0 && Number(qty) < reqQty) {
            codeInvalidReason = 'Minimum ' + reqQty + ' items required for ' + r.code + '.';
          } else {
            eligible = true;
          }
        }
      }

      if (!eligible) continue;
      const savings = r.discountType === 'fixed'
        ? Math.min(sub, Math.max(0, Math.round(Number(r.value) || 0)))
        : Math.min(sub, Math.round(sub * (Math.min(90, Math.max(1, Number(r.value) || 0)) / 100)));

      if (savings > bestSavings) {
        bestSavings = savings;
        bestRule = r;
      }
    }
  }

  if (normCode && !codeRuleMatched) {
    codeInvalidReason = 'Promo code "' + normCode + '" is not active for this item.';
  }

  const finalTotal = Math.max(0, sub - bestSavings);
  const freeMin = Math.max(0, Number(sc.freeDeliveryMin) || 0);
  const freeDelivery = freeMin > 0 && finalTotal >= freeMin;

  let discountLabel = '';
  if (bestRule && bestSavings > 0) {
    const valStr = bestRule.discountType === 'fixed'
      ? ('KSh ' + Number(bestRule.value).toLocaleString() + ' Off')
      : (Number(bestRule.value) + '% Off');
    discountLabel = (bestRule.badge || bestRule.name || valStr) + ' (' + valStr + ')';
  }

  return {
    subtotal: sub,
    discountAmount: bestSavings,
    discountLabel,
    appliedRuleId: bestRule ? bestRule.id : '',
    appliedCode: (bestRule && bestRule.kind === 'promo_code') ? bestRule.code : '',
    codeInvalidReason,
    finalTotal,
    freeDelivery
  };
}
