/* A shareable 9:16 Panchang card. Keep text away from mobile Status controls. */
(() => {
  'use strict';

  async function render(d) {
    const art = new Image();
    art.src = '/assets/devotional/temple.webp';
    await Promise.allSettled([
      art.decode(),
      document.fonts?.load('500 40px Hind', 'तिथि दर्शन'),
      document.fonts?.load('700 72px Hind', 'तिथि दर्शन')
    ]);

    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('Canvas unavailable');
    const ink = '#342620', muted = '#754d3e', accent = '#782535';

    function rect(x, y, w, h, fill) {
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, w, h);
    }
    function line(value, x, y, size, color = ink, weight = 500, width = 880) {
      ctx.font = `${weight} ${size}px Hind, "Noto Sans Devanagari", sans-serif`;
      ctx.fillStyle = color;
      ctx.fillText(value, x, y, width);
    }

    rect(0, 0, 1080, 1920, '#fff6e7');
    rect(64, 184, 952, 460, '#6e1d32');
    if (art.naturalWidth) {
      const crop = art.naturalHeight * 460 / 590;
      ctx.drawImage(art, 0, (art.naturalHeight - crop) / 2, art.naturalWidth, crop, 426, 184, 590, 460);
    }
    const shade = ctx.createLinearGradient(64, 0, 1016, 0);
    shade.addColorStop(0, '#561327');
    shade.addColorStop(.48, '#742235');
    shade.addColorStop(1, '#49162139');
    rect(64, 184, 952, 460, shade);
    line('तिथि दर्शन', 100, 272, 62, '#ffe0aa', 700);
    line(d.city, 100, 337, 42, '#fff7e6', 700);
    line(d.day, 100, 395, 36, '#ffe2bb');
    line('सूर्योदय की तिथि', 100, 480, 39, '#ffd397');
    line(d.tithi, 100, 555, 72, '#fff7e6', 700);
    if (d.end) line('तिथि समाप्ति · ' + d.end, 100, 614, 37, '#ffe2bb');

    line('व्रत / पर्व', 100, 728, 37, accent, 700);
    line(d.festival, 100, 796, 57, ink, 700);
    const times = [
      ['सूर्योदय', d.sunrise], ['सूर्यास्त', d.sunset],
      ['राहुकाल', d.rahu], ['अभिजीत मुहूर्त', d.abhijit]
    ].filter(([, value]) => value);
    times.forEach(([label, value], i) => {
      const x = 100 + i % 2 * 452, y = 850 + Math.floor(i / 2) * 132;
      rect(x, y, 428, 112, '#f6e6d4');
      line(label, x + 18, y + 42, 32, muted);
      line(value, x + 18, y + 87, 37, ink, 700, 392);
    });
    const knowledgeY = 850 + Math.ceil(times.length / 2) * 132;
    line('पंचांग की एक बात', 100, knowledgeY + 68, 40, accent, 700);
    if (d.nakshatra) line('नक्षत्र · ' + d.nakshatra + '   योग · ' + d.yoga + '   करण · ' + d.karana,
      100, knowledgeY + 125, 39, ink, 700);
    line('तिथि चंद्रमा और सूर्य के कोणीय अंतर के 12° के चरण से तय होती है।',
      100, knowledgeY + (d.nakshatra ? 180 : 125), 37, ink);
    const tradition = [d.deity && 'आराधना · ' + d.deity, d.color && 'वस्त्र · ' + d.color].filter(Boolean);
    if (tradition.length) line('लोक-परंपरा  |  ' + tradition.join('  |  '), 100, knowledgeY + 244, 35, muted);

    rect(100, 1582, 880, 2, '#d9b99b');
    line(d.estimated ? 'स्थानीय सौर समय अनुमानित · IST' : 'स्थानीय पंचांग · सभी समय IST', 100, 1642, 37, accent, 700);
    return new Promise((resolve, reject) =>
      canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('Image unavailable')), 'image/png'));
  }

  function setup(d, target, filename) {
    const cardUrl = new URL(target, location.origin);
    cardUrl.searchParams.set('card', '1');
    const caption = [
      [d.city, d.day].join(' · '),
      'तिथि · ' + d.tithi,
      'व्रत / पर्व · ' + d.festival,
      'सूर्योदय · ' + d.sunrise + ' | राहुकाल · ' + d.rahu,
      cardUrl.href
    ].join('\n');
    const element = suffix => document.getElementById('td-photo-' + suffix);
    const dialog = element('dialog'), preview = element('preview'), status = element('status');
    const share = element('share'), save = element('save'), wa = element('wa');
    wa.href = 'https://wa.me/?text=' + encodeURIComponent(caption);
    let file, objectUrl, preparing = false;

    function download() {
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = file.name;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
    }

    async function open() {
      if (!dialog.open) dialog.showModal();
      if (file || preparing) return;
      preparing = true;
      status.textContent = 'कार्ड तैयार हो रहा है…';
      try {
        const blob = await render(d);
        file = new File([blob], filename, {type:'image/png'});
        objectUrl = URL.createObjectURL(blob);
        preview.src = objectUrl;
        preview.hidden = false;
        save.disabled = false;
        share.disabled = false;
        const native = navigator.share && navigator.canShare?.({files:[file]});
        share.hidden = !native;
        status.textContent = native ? 'फोटो शेयर करते समय WhatsApp चुनें।' : 'PNG सेव करके WhatsApp में फोटो भेजें।';
      } catch {
        status.textContent = 'कार्ड तैयार नहीं हो सका। आप जानकारी वाला लिंक भेज सकते हैं।';
      } finally {
        preparing = false;
      }
    }

    for (const button of document.querySelectorAll('[data-td-photo-open]')) button.addEventListener('click', open);
    for (const control of document.querySelectorAll('[data-td-link-preview]')) {
      if (control.tagName === 'A') control.href = wa.href;
      else control.addEventListener('click', () => window.open(wa.href, '_blank', 'noopener'));
    }
    element('close').addEventListener('click', () => dialog.close());
    element('copy').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(cardUrl.href);
        status.textContent = 'कार्ड का लिंक कॉपी हो गया।';
      } catch {
        status.textContent = cardUrl.href;
      }
    });
    save.addEventListener('click', download);
    share.addEventListener('click', async () => {
      try {
        await navigator.share({files:[file], text:caption});
      } catch (error) {
        if (error.name !== 'AbortError') status.textContent = 'PNG सेव करके WhatsApp में फोटो भेजें।';
      }
    });
    if (new URLSearchParams(location.search).get('card') === '1') void open();
  }

  window.TithiStatusCard = Object.freeze({render, setup});
})();
