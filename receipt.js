(function () {
  'use strict';

  const STORE_KEY = 'sh_receipt_records_v1';
  const memRecords = {};
  let logoImg = null;
  let logoLoaded = false;

  (function preloadLogo() {
    const img = new Image();
    img.onload = function () {
      logoImg = img;
      logoLoaded = true;
    };
    img.onerror = function () {
      if (img.src.indexOf('logo3.webp') !== -1) {
        img.src = 'logo3.png';
      }
    };
    img.src = 'logo3.webp';
  })();

  function safeReadStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function safeWriteStore(map) {
    try {
      const keys = Object.keys(map);
      if (keys.length > 25) {
        keys.slice(0, keys.length - 25).forEach(function (k) {
          delete map[k];
        });
      }
      localStorage.setItem(STORE_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  function normalizeRecord(rec) {
    if (!rec) return null;
    const id = String(rec.id || rec.orderId || ('SH-' + Date.now().toString().slice(-6)));
    const isBooking =
      rec.kind === 'booking' ||
      rec.type === 'booking' ||
      Boolean(rec.pkg || rec.packageName || rec.eventDate);

    const total = Number(rec.total || rec.totalCost || rec.amount || 0);
    const extraGuests = Number(rec.extraGuests || 0);
    const extraGuestsCost = Number(
      rec.extraGuestsCost != null ? rec.extraGuestsCost : extraGuests * 200
    );
    const customLabels = Boolean(rec.customLabels || rec.labels);
    const labelsCost = Number(
      rec.labelsCost != null ? rec.labelsCost : (customLabels ? 2500 : 0)
    );
    const packagePrice = Number(
      rec.packagePrice != null
        ? rec.packagePrice
        : isBooking
          ? Math.max(0, total - extraGuestsCost - labelsCost)
          : 0
    );
    const deposit = isBooking ? Number(rec.deposit != null ? rec.deposit : Math.round(total * 0.5)) : 0;
    const balance = isBooking ? Number(rec.balance != null ? rec.balance : Math.max(0, total - deposit)) : 0;

    const flavors = Array.isArray(rec.flavors)
      ? rec.flavors.join(', ')
      : String(rec.flavors || rec.flavor || '');

    let items = Array.isArray(rec.items) ? rec.items : [];
    if (!isBooking && items.length === 0 && rec.item) {
      const qty = Number(rec.qty || 1);
      items = [
        {
          name: String(rec.item),
          qty: qty,
          price: qty > 0 && total > 0 ? Math.round(total / qty) : total,
          lineTotal: total,
          flavors: flavors
        }
      ];
    }

    return {
      id: id,
      type: isBooking ? 'booking' : 'order',
      status: String(rec.status || (isBooking ? 'Pending Deposit' : 'Received')),
      createdAt: String(rec.createdAt || rec.date || new Date().toLocaleString('en-KE')),
      customerName: String(rec.customerName || rec.name || (rec.phone ? 'Client (' + rec.phone + ')' : 'Valued Client')),
      phone: String(rec.phone || ''),
      email: String(rec.email || ''),
      orderType: String(!isBooking ? (rec.orderType || rec.type || '') : ''),
      zone: String(isBooking ? (rec.zone || rec.type || '') : ''),
      location: String(rec.location || rec.venue || rec.destination || rec.address || ''),
      notes: String(rec.notes || ''),
      items: items,
      summary: String(rec.summary || rec.item || ''),
      packageName: String(rec.packageName || rec.pkg || (isBooking ? rec.item || 'Live Cotton Candy Station' : '')),
      hours: String(rec.hours || ''),
      packagePrice: packagePrice,
      guests: Number(rec.guests || (isBooking ? rec.qty : 0) || 0),
      extraGuests: extraGuests,
      extraGuestsCost: extraGuestsCost,
      customLabels: customLabels,
      labelsCost: labelsCost,
      eventType: String(rec.eventType || ''),
      eventDate: String(rec.eventDate || ''),
      eventTime: String(rec.eventTime || ''),
      flavors: flavors,
      colors: String(rec.colors || ''),
      total: total,
      deposit: deposit,
      balance: balance,
      mpesaReceipt: String(rec.mpesaReceipt || ''),
      paymentVerified: rec.paymentVerified !== undefined ? Boolean(rec.paymentVerified) : ['Paid', 'Deposit Paid', 'Confirmed', 'Completed'].includes(String(rec.status || '')),
      trackUrl: String(
        rec.trackUrl ||
          (window.location.origin + '/track.html?id=' + encodeURIComponent(id))
      )
    };
  }

  function save(raw) {
    const rec = normalizeRecord(raw);
    if (!rec) return null;
    memRecords[rec.id] = rec;
    const store = safeReadStore();
    store[rec.id] = rec;
    safeWriteStore(store);
    return rec;
  }

  function get(id) {
    if (!id) return null;
    if (memRecords[id]) return memRecords[id];
    const store = safeReadStore();
    return store[id] || null;
  }

  function fmtKsh(n) {
    return 'KSh ' + Number(n || 0).toLocaleString('en-KE');
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxW) {
    const str = String(text || '').trim();
    if (!str) return [];
    const words = str.split(/\s+/);
    const lines = [];
    let current = '';
    for (let i = 0; i < words.length; i++) {
      const test = current ? current + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && current) {
        lines.push(current);
        current = words[i];
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function renderReceiptCanvas(rec) {
    const W = 1100;
    const pad = 64;
    const innerW = W - pad * 2;
    const measureCanvas = document.createElement('canvas');
    const mctx = measureCanvas.getContext('2d');

    const detailRows = [];
    detailRows.push(['Customer', rec.customerName]);
    if (rec.phone) detailRows.push(['Phone / WhatsApp', rec.phone]);
    if (rec.email) detailRows.push(['Email', rec.email]);
    if (rec.type === 'booking') {
      if (rec.eventType) detailRows.push(['Event Type', rec.eventType]);
      if (rec.eventDate) {
        detailRows.push([
          'Event Date',
          rec.eventDate + (rec.eventTime ? ' at ' + rec.eventTime : '')
        ]);
      }
      if (rec.zone) detailRows.push(['Zone', rec.zone]);
      if (rec.location) detailRows.push(['Venue / Location', rec.location]);
      if (rec.guests) detailRows.push(['Total Guests', String(rec.guests) + ' guests']);
      if (rec.flavors) detailRows.push(['Flavours', rec.flavors]);
      if (rec.colors) detailRows.push(['Colours', rec.colors]);
    } else {
      if (rec.orderType) detailRows.push(['Order Type', rec.orderType]);
      if (rec.location) detailRows.push(['Destination', rec.location]);
      if (rec.flavors) detailRows.push(['Flavour', rec.flavors]);
    }
    if (rec.mpesaReceipt) detailRows.push(['M-Pesa Receipt', rec.mpesaReceipt]);
    if (rec.notes) detailRows.push(['Notes', rec.notes]);

    mctx.font = '600 22px "Segoe UI", Arial, sans-serif';
    const measuredDetails = detailRows.map(function (row) {
      const lines = wrapLines(mctx, row[1], innerW - 290);
      return {
        label: row[0],
        lines: lines.length ? lines : ['-'],
        height: Math.max(36, lines.length * 29 + 12)
      };
    });

    const lineItems = [];
    if (rec.type === 'booking') {
      lineItems.push({
        title: (rec.packageName || 'Live Cotton Candy Station') + ' Package' + (rec.hours ? ' (' + rec.hours + ')' : ''),
        sub: 'Includes attendant, branded stand setup & packdown, takeaway cup per guest, celebrant gift set, flavours & colours',
        amount: fmtKsh(rec.packagePrice || rec.total)
      });
      if (rec.extraGuests > 0) {
        lineItems.push({
          title: 'Extra Guests (' + rec.extraGuests + ' x KSh 200)',
          sub: 'Additional guests beyond base package',
          amount: fmtKsh(rec.extraGuestsCost || rec.extraGuests * 200)
        });
      }
      if (rec.customLabels || rec.labelsCost > 0) {
        lineItems.push({
          title: 'Themed or Personalised Cup Labels',
          sub: 'Custom event branding on cups',
          amount: fmtKsh(rec.labelsCost || 2500)
        });
      }
    } else if (rec.items.length > 0) {
      rec.items.forEach(function (it) {
        const qty = Number(it.qty || it.quantity || 1);
        const unit = Number(it.price || 0);
        const lineTotal = Number(it.lineTotal || qty * unit);
        const flav = it.flavors || it.flavor || '';
        lineItems.push({
          title: qty + ' x ' + String(it.name || 'Sweet Haven Item'),
          sub: flav ? 'Flavour: ' + flav : 'Freshly spun cotton candy',
          amount: lineTotal > 0 ? fmtKsh(lineTotal) : 'To be confirmed'
        });
      });
    } else {
      lineItems.push({
        title: rec.summary || 'Sweet Haven Order',
        sub: 'Freshly prepared cotton candy order',
        amount: rec.total > 0 ? fmtKsh(rec.total) : 'To be confirmed'
      });
    }

    mctx.font = '500 18px "Segoe UI", Arial, sans-serif';
    const measuredItems = lineItems.map(function (it) {
      const subLines = wrapLines(mctx, it.sub, innerW - 240);
      return {
        title: it.title,
        subLines: subLines,
        amount: it.amount,
        height: 44 + subLines.length * 24 + 18
      };
    });

    const headerH = 230;
    const metaBarH = 92;
    const detailsBoxH = 68 + measuredDetails.reduce(function (s, r) { return s + r.height; }, 0) + 20;
    const itemsBoxH = 74 + measuredItems.reduce(function (s, r) { return s + r.height; }, 0) + 20;
    const totalsBoxH = rec.type === 'booking' ? 245 : 138;
    const footerH = 225;
    const H = headerH + 28 + metaBarH + 24 + detailsBoxH + 24 + itemsBoxH + 24 + totalsBoxH + 28 + footerH;

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#fff8fb';
    ctx.fillRect(0, 0, W, H);

    const grad = ctx.createLinearGradient(0, 0, W, headerH);
    grad.addColorStop(0, '#ff80ab');
    grad.addColorStop(1, '#d81b60');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, headerH);

    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(W - 90, 40, 110, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(110, headerH - 10, 75, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const logoCx = pad + 62;
    const logoCy = headerH / 2;
    const logoR = 56;
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(logoCx, logoCy, logoR + 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(logoCx, logoCy, logoR, 0, Math.PI * 2);
    ctx.clip();
    if (logoLoaded && logoImg) {
      try {
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(logoImg, logoCx - logoR, logoCy - logoR, logoR * 2, logoR * 2);
      } catch (_) {
        ctx.fillStyle = '#fce4ec';
        ctx.fillRect(logoCx - logoR, logoCy - logoR, logoR * 2, logoR * 2);
      }
    } else {
      ctx.fillStyle = '#fce4ec';
      ctx.fillRect(logoCx - logoR, logoCy - logoR, logoR * 2, logoR * 2);
      ctx.fillStyle = '#d81b60';
      ctx.font = '800 38px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SH', logoCx, logoCy);
    }
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '800 44px "Segoe UI", Arial, sans-serif';
    ctx.fillText('SWEET HAVEN', pad + 148, 96);

    ctx.font = '600 22px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fillText(
      rec.type === 'booking'
        ? 'Live Cotton Candy Station - Official Booking Receipt'
        : 'Sweet Moments, Fluffy Clouds - Official Order Receipt',
      pad + 148,
      132
    );

    ctx.font = '500 18px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillText('Bungoma Town, Kenya  |  WhatsApp: 0740503058  |  @sweethavenbg', pad + 148, 168);

    let y = headerH + 28;
    roundRectPath(ctx, pad, y, innerW, metaBarH, 18);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#f8bbd0';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#880e4f';
    ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
    ctx.fillText('REFERENCE ID', pad + 26, y + 34);
    ctx.fillStyle = '#2d1620';
    ctx.font = '800 26px "Segoe UI", Arial, sans-serif';
    ctx.fillText(rec.id, pad + 26, y + 68);

    ctx.fillStyle = '#880e4f';
    ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
    ctx.fillText('ISSUED', pad + 330, y + 34);
    ctx.fillStyle = '#2d1620';
    ctx.font = '600 21px "Segoe UI", Arial, sans-serif';
    ctx.fillText(rec.createdAt, pad + 330, y + 67);

    const pillW = 240;
    const pillX = pad + innerW - pillW - 22;
    roundRectPath(ctx, pillX, y + 20, pillW, 52, 26);
    ctx.fillStyle = '#fce4ec';
    ctx.fill();
    ctx.strokeStyle = '#ec407a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ad1457';
    ctx.font = '700 18px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(rec.status.toUpperCase(), pillX + pillW / 2, y + 53);
    ctx.textAlign = 'left';

    y += metaBarH + 24;
    roundRectPath(ctx, pad, y, innerW, detailsBoxH, 18);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#f8bbd0';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#d81b60';
    ctx.font = '800 22px "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      rec.type === 'booking' ? 'CLIENT & EVENT DETAILS' : 'CUSTOMER & DELIVERY DETAILS',
      pad + 26,
      y + 42
    );

    let ry = y + 76;
    measuredDetails.forEach(function (row) {
      ctx.fillStyle = '#7b5364';
      ctx.font = '600 20px "Segoe UI", Arial, sans-serif';
      ctx.fillText(row.label, pad + 26, ry);

      ctx.fillStyle = '#2d1620';
      ctx.font = '600 22px "Segoe UI", Arial, sans-serif';
      row.lines.forEach(function (ln, idx) {
        ctx.fillText(ln, pad + 270, ry + idx * 29);
      });
      ry += row.height;
    });

    y += detailsBoxH + 24;
    roundRectPath(ctx, pad, y, innerW, itemsBoxH, 18);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#f8bbd0';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#d81b60';
    ctx.font = '800 22px "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      rec.type === 'booking' ? 'PACKAGE & ADD-ONS SUMMARY' : 'ORDER ITEMS',
      pad + 26,
      y + 42
    );

    let iy = y + 82;
    measuredItems.forEach(function (it, idx) {
      if (idx > 0) {
        ctx.strokeStyle = '#fce4ec';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(pad + 26, iy - 24);
        ctx.lineTo(pad + innerW - 26, iy - 24);
        ctx.stroke();
      }
      ctx.fillStyle = '#2d1620';
      ctx.font = '700 22px "Segoe UI", Arial, sans-serif';
      ctx.fillText(it.title, pad + 26, iy);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#ad1457';
      ctx.font = '800 23px "Segoe UI", Arial, sans-serif';
      ctx.fillText(it.amount, pad + innerW - 26, iy);
      ctx.textAlign = 'left';

      ctx.fillStyle = '#6e4b59';
      ctx.font = '500 18px "Segoe UI", Arial, sans-serif';
      it.subLines.forEach(function (ln, li) {
        ctx.fillText(ln, pad + 26, iy + 27 + li * 24);
      });

      iy += it.height;
    });

    y += itemsBoxH + 24;
    roundRectPath(ctx, pad, y, innerW, totalsBoxH, 18);
    ctx.fillStyle = '#fff0f6';
    ctx.fill();
    ctx.strokeStyle = '#ec407a';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#880e4f';
    ctx.font = '700 22px "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      rec.type === 'booking' ? 'TOTAL ESTIMATED COST' : 'TOTAL AMOUNT',
      pad + 28,
      y + 52
    );
    ctx.textAlign = 'right';
    ctx.fillStyle = '#d81b60';
    ctx.font = '800 36px "Segoe UI", Arial, sans-serif';
    ctx.fillText(rec.total > 0 ? fmtKsh(rec.total) : 'To be confirmed', pad + innerW - 28, y + 54);
    ctx.textAlign = 'left';

    if (rec.type === 'booking') {
      const boxW = (innerW - 76) / 2;
      const sy = y + 80;

      roundRectPath(ctx, pad + 26, sy, boxW, 96, 14);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#f48fb1';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ad1457';
      ctx.font = '700 17px "Segoe UI", Arial, sans-serif';
      ctx.fillText('50% DEPOSIT TO SECURE DATE', pad + 44, sy + 36);
      ctx.fillStyle = '#2d1620';
      ctx.font = '800 28px "Segoe UI", Arial, sans-serif';
      ctx.fillText(fmtKsh(rec.deposit), pad + 44, sy + 74);

      roundRectPath(ctx, pad + 50 + boxW, sy, boxW, 96, 14);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#f48fb1';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#7b5364';
      ctx.font = '700 17px "Segoe UI", Arial, sans-serif';
      ctx.fillText('BALANCE DUE ON EVENT DAY', pad + 68 + boxW, sy + 36);
      ctx.fillStyle = '#2d1620';
      ctx.font = '800 28px "Segoe UI", Arial, sans-serif';
      ctx.fillText(fmtKsh(rec.balance), pad + 68 + boxW, sy + 74);

      ctx.fillStyle = '#6e4b59';
      ctx.font = '600 17px "Segoe UI", Arial, sans-serif';
      ctx.fillText(
        'Book at least 5 days ahead. Free transport within Bungoma town; transport fee applies beyond.',
        pad + 28,
        y + 214
      );
    } else {
      ctx.fillStyle = '#6e4b59';
      ctx.font = '600 18px "Segoe UI", Arial, sans-serif';
      ctx.fillText(
        'Order details sent directly to the Sweet Haven Owner Dashboard.',
        pad + 28,
        y + 102
      );
    }

    y += totalsBoxH + 28;
    roundRectPath(ctx, pad, y, innerW, 185, 18);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#f8bbd0';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#d81b60';
    ctx.font = '800 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText('TRACK YOUR ORDER / BOOKING ONLINE', pad + 26, y + 40);

    ctx.fillStyle = '#2d1620';
    ctx.font = '600 19px "Segoe UI", Arial, sans-serif';
    const trackLines = wrapLines(ctx, rec.trackUrl, innerW - 52);
    trackLines.slice(0, 2).forEach(function (ln, i) {
      ctx.fillText(ln, pad + 26, y + 74 + i * 26);
    });

    ctx.fillStyle = '#7b5364';
    ctx.font = '500 17px "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      'WhatsApp: 0740503058   |   Instagram: @sweethavenbg   |   TikTok: @sweet.havenke',
      pad + 26,
      y + 136
    );
    ctx.fillText(
      'Email: sweethavenofficial@gmail.com   |   Open Daily 8:00 AM - 5:00 PM (Bungoma, Kenya)',
      pad + 26,
      y + 163
    );

    return canvas;
  }

  function canvasToPdfBlob(canvas) {
    const dataUrl = canvas.toDataURL('image/jpeg', 0.98);
    const b64 = dataUrl.split(',')[1];
    const binStr = atob(b64);
    const imgBytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) {
      imgBytes[i] = binStr.charCodeAt(i);
    }

    const W = canvas.width;
    const H = canvas.height;
    const pageW = 595.28;
    const pageH = Number((pageW * (H / W)).toFixed(2));

    const enc = new TextEncoder();
    const chunks = [];
    let pos = 0;

    function pushBytes(u8) {
      chunks.push(u8);
      pos += u8.length;
    }
    function pushStr(str) {
      pushBytes(enc.encode(str));
    }

    pushBytes(
      new Uint8Array([
        0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a,
        0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a
      ])
    );

    const offsets = [0];

    offsets.push(pos);
    pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    offsets.push(pos);
    pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

    offsets.push(pos);
    pushStr(
      '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' +
        pageW + ' ' + pageH +
        '] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n'
    );

    offsets.push(pos);
    pushStr(
      '4 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + W +
        ' /Height ' + H +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' +
        imgBytes.length + ' >>\nstream\n'
    );
    pushBytes(imgBytes);
    pushStr('\nendstream\nendobj\n');

    const content = 'q\n' + pageW + ' 0 0 ' + pageH + ' 0 0 cm\n/Im0 Do\nQ\n';
    offsets.push(pos);
    pushStr('5 0 obj\n<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream\nendobj\n');

    const xrefPos = pos;
    pushStr('xref\n0 6\n0000000000 65535 f \n');
    for (let i = 1; i <= 5; i++) {
      pushStr(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
    }
    pushStr('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n');

    return new Blob(chunks, { type: 'application/pdf' });
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 10000);
  }

  function download(idOrRecord, btnEl) {
    const rec = typeof idOrRecord === 'string' ? get(idOrRecord) : normalizeRecord(idOrRecord);
    if (!rec) {
      if(window.SweetHavenNotify)SweetHavenNotify.toast('Receipt data not ready yet. Please refresh and try again.','warning');
      return false;
    }
    if (Number(rec.total || 0) > 0 && !rec.paymentVerified && !['Paid', 'Deposit Paid', 'Confirmed', 'Completed'].includes(rec.status)) {
      if(window.SweetHavenNotify)SweetHavenNotify.toast('Your official receipt is unlocked once M-Pesa payment is verified.','warning');
      return false;
    }
    const safeId = rec.id.replace(/[^a-zA-Z0-9_-]/g, '');
    const canvas = renderReceiptCanvas(rec);
    try {
      const pdfBlob = canvasToPdfBlob(canvas);
      triggerDownload(pdfBlob, 'Sweet-Haven-Receipt-' + safeId + '.pdf');
    } catch (_) {
      canvas.toBlob(function (pngBlob) {
        if (pngBlob) {
          triggerDownload(pngBlob, 'Sweet-Haven-Receipt-' + safeId + '.png');
        }
      }, 'image/png');
    }
    if (btnEl) {
      const oldText = btnEl.textContent;
      btnEl.textContent = 'PDF Receipt Downloaded';
      setTimeout(function () {
        btnEl.textContent = oldText;
      }, 2500);
    }
    return true;
  }

  document.addEventListener('click', function (e) {
    const btn = e.target && e.target.closest ? e.target.closest('[data-download-pdf]') : null;
    if (!btn) return;
    const id = btn.getAttribute('data-download-pdf');
    if (id) download(id, btn);
  });


  function copyTextFallback(text, inputEl) {
    if (inputEl && typeof inputEl.select === 'function') {
      inputEl.focus();
      inputEl.select();
      inputEl.setSelectionRange(0, text.length);
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (_) {}
    document.body.removeChild(ta);
  }

  document.addEventListener('click', function (e) {
    const copyBtn = e.target && e.target.closest ? e.target.closest('[data-copy-track]') : null;
    if (!copyBtn) return;
    const url = copyBtn.getAttribute('data-copy-track');
    if (!url) return;
    const box = copyBtn.closest('.track-share-box');
    const inputEl = box ? box.querySelector('.track-url-input') : null;

    const markCopied = function () {
      const oldText = copyBtn.textContent;
      copyBtn.textContent = 'Copied!';
      copyBtn.classList.add('copied');
      setTimeout(function () {
        copyBtn.textContent = oldText;
        copyBtn.classList.remove('copied');
      }, 2200);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(markCopied).catch(function () {
        copyTextFallback(url, inputEl);
        markCopied();
      });
    } else {
      copyTextFallback(url, inputEl);
      markCopied();
    }
  });

  window.SweetHavenReceipt = {
    save: save,
    get: get,
    download: download,
    normalizeRecord: normalizeRecord
  };
})();
