/* B&D Realty — shared behaviour, loaded on every page.
   1. Lazy-loads background photos marked data-bg (cards on the Top 10 pages).
   2. Deep links: #tulum / #playa / #cancun pre-select a city filter; #<villa-id> opens that villa.
   3. bdLead(): saves a lead to the form service before WhatsApp opens (with where the visitor came from).
   4. Measurement: Google Analytics 4, Meta Pixel, Microsoft Clarity, cookie consent, lead events. */

/* Where every form lead is sent (guide, property pages, villas, beachfront, developments, investors, sell):
   the B&D Google Apps Script web app, which adds it to Pipedrive and emails Benjamin
   (source: bd-realty-coworker/tools/lead_receiver/Code.gs). Empty = leads are not saved. */
window.BD_FORM_ENDPOINT = 'https://script.google.com/macros/s/AKfycbwLD6uflc8c3wFHtsMmT4zNTgT3eWDc4jBQFt8YhCwpminQfDvQeeZzW9adb5mM_cex/exec';

/* Measurement IDs. Nothing loads while they are empty.
   ga4: 'G-XXXXXXXXXX' (Google Analytics) · metaPixel: '123456789012345' (Meta Events Manager) · clarity: 'abcdefghij' (Microsoft Clarity).
   GA4 starts cookieless (Consent Mode v2); cookies, the Meta Pixel and Clarity load only after the visitor accepts. */
window.BD_TRACKING = { ga4: 'G-5Q6N9L8Y05', metaPixel: '1094727400235955', clarity: 'zlboay4q7p' };

/* Where the visitor came from (UTM tags, ad click ids, referring site). Kept for this visit; also for
   later visits once cookies are accepted. Sent with every lead so the CRM knows the source. */
window.bdAttribution = function () {
  var out = {};
  try {
    var last = JSON.parse(sessionStorage.getItem('bd_last') || 'null'), first = JSON.parse(localStorage.getItem('bd_first') || 'null');
    first = first || last;
    if (last) Object.keys(last).forEach(function (k) { out[k] = last[k]; });
    if (first) Object.keys(first).forEach(function (k) { out['first_' + k] = first[k]; });
  } catch (e) {}
  return out;
};

window.bdTrack = function (name, params, pixelEvent, eventId) {
  try {
    if (window.gtag && window.BD_TRACKING.ga4) gtag('event', name, params || {});
    if (window.fbq && pixelEvent) fbq('track', pixelEvent, params || {}, eventId ? { eventID: eventId } : undefined);
  } catch (e) {}
};

window.bdLead = function (data) {
  try {
    data = data || {};
    var id = 'lead-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);  /* same id for Pixel + Conversions API */
    window.bdTrack('generate_lead', { method: 'form', form: String(data.source || document.title).slice(0, 90) }, 'Lead', id);
    if (!window.BD_FORM_ENDPOINT) return;
    data.page = location.href;
    data.language = document.documentElement.lang || 'en';
    data.event_id = id;
    /* for the Conversions API copy of this Lead: only used when the visitor accepted cookies */
    try { data.consent = localStorage.getItem('bd_consent') || ''; } catch (x) {}
    if (data.consent === 'granted') {
      var ck = function (n) { var m = document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; };
      data.fbp = ck('_fbp');
      data.fbc = ck('_fbc');
      data.ua = navigator.userAgent;
    }
    var a = window.bdAttribution();
    Object.keys(a).forEach(function (k) { data[k] = a[k]; });
    data.submittedAt = new Date().toLocaleString('en-GB', { timeZone: 'America/Cancun' }) + ' (Cancun)';
    var body = JSON.stringify(data);
    /* plain text, so the request needs no CORS preflight (the Google script reads it as JSON) */
    var sent = false;
    try { sent = navigator.sendBeacon && navigator.sendBeacon(window.BD_FORM_ENDPOINT, new Blob([body], { type: 'text/plain;charset=UTF-8' })); } catch (x) {}
    if (!sent) fetch(window.BD_FORM_ENDPOINT, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: body, keepalive: true });
  } catch (e) {}
};

(function () {
  /* 1. lazy backgrounds */
  var els = Array.prototype.slice.call(document.querySelectorAll('[data-bg]'));
  function show(el) { el.style.backgroundImage = "url('" + el.getAttribute('data-bg') + "')"; el.removeAttribute('data-bg'); }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } });
    }, { rootMargin: '600px 0px' });
    els.forEach(function (el) { io.observe(el); });
  } else { els.forEach(show); }

  /* 1b. ES / FR buttons go to the translated page this page declares (its hreflang link) */
  if (document.documentElement.lang === 'en') {
    Array.prototype.slice.call(document.querySelectorAll('.lang-btn[data-lang]')).forEach(function (b) {
      var lang = b.getAttribute('data-lang');
      var alt = document.querySelector('link[rel="alternate"][hreflang="' + lang + '"]');
      if (lang === 'en' || !alt) return;
      b.addEventListener('click', function (e) {
        e.stopImmediatePropagation(); e.preventDefault();
        location.href = alt.getAttribute('href').replace(/^https:\/\/www\.bdrealty\.mx\//, '/') + location.hash;
      }, true);
    });
  }

  /* 2. deep links */
  function route() {
    var h = (location.hash || '').slice(1).toLowerCase();
    if (!h) return;
    if (['tulum', 'playa', 'cancun'].indexOf(h) !== -1) {
      var btn = Array.prototype.slice.call(document.querySelectorAll('button[onclick]')).filter(function (b) {
        var oc = b.getAttribute('onclick') || '';
        return /filterVillas|selectCity|filterDevs/.test(oc) && oc.indexOf("'" + h + "'") !== -1;
      })[0];
      if (btn) btn.click();
      return;
    }
    /* the pages declare these with const, so they are global names but not window properties */
    if (typeof openVilla === 'function' && typeof villas !== 'undefined' && villas[h]) openVilla(h);
    else if (typeof openModal === 'function' && typeof developments !== 'undefined' && developments[h]) openModal(h);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', route); else route();
})();

/* 4. Measurement and consent */
(function () {
  var T = window.BD_TRACKING || {};
  var KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'gbraid', 'wbraid', 'fbclid', 'msclkid'];
  function consent() { try { return localStorage.getItem('bd_consent'); } catch (e) { return null; } }

  /* attribution: a new campaign or outside referrer starts a new "last touch" */
  try {
    var q = new URLSearchParams(location.search), touch = {}, has = false;
    KEYS.forEach(function (k) { var v = q.get(k); if (v) { touch[k] = v.slice(0, 150); has = true; } });
    var ref = document.referrer && document.referrer.indexOf(location.hostname) === -1 ? document.referrer.slice(0, 200) : '';
    if (has || ref || !sessionStorage.getItem('bd_last')) {
      touch.referrer = ref || touch.referrer || '(direct)';
      touch.landing_page = location.pathname;
      touch.seen_at = new Date().toISOString().slice(0, 16);
      if (has || ref || !sessionStorage.getItem('bd_last')) sessionStorage.setItem('bd_last', JSON.stringify(touch));
      if (consent() === 'granted' && !localStorage.getItem('bd_first')) localStorage.setItem('bd_first', JSON.stringify(touch));
    }
  } catch (e) {}

  function load(src) { var s = document.createElement('script'); s.async = true; s.src = src; document.head.appendChild(s); }

  if (T.ga4) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { dataLayer.push(arguments); };
    var g = consent() === 'granted' ? 'granted' : 'denied';
    gtag('consent', 'default', { ad_storage: g, ad_user_data: g, ad_personalization: g, analytics_storage: g, wait_for_update: 500 });
    gtag('js', new Date());
    gtag('config', T.ga4);
    load('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(T.ga4));
  }
  function pixel() {
    if (!T.metaPixel || window.fbq) return;
    var n = window.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
    if (!window._fbq) window._fbq = n;
    n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
    load('https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', T.metaPixel);
    fbq('track', 'PageView');
    var h1 = document.querySelector('.lp-title, h1');
    if (document.querySelector('.lp-main') && h1) fbq('track', 'ViewContent', { content_name: h1.textContent.trim().slice(0, 90), content_type: 'home_listing' });
  }
  function clarity() {
    if (!T.clarity || window.clarity) return;
    window.clarity = function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
    load('https://www.clarity.ms/tag/' + encodeURIComponent(T.clarity));
    window.clarity('consent');
  }
  function grant() {
    try { localStorage.setItem('bd_consent', 'granted'); if (!localStorage.getItem('bd_first')) localStorage.setItem('bd_first', sessionStorage.getItem('bd_last') || '{}'); } catch (e) {}
    if (window.gtag && T.ga4) gtag('consent', 'update', { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' });
    pixel(); clarity();
  }
  if (consent() === 'granted') { pixel(); clarity(); }

  /* banner: only when a measurement tool is switched on and the visitor has not chosen yet */
  window.bdConsentReset = function () { try { localStorage.removeItem('bd_consent'); localStorage.removeItem('bd_first'); } catch (e) {} location.reload(); };
  if ((T.ga4 || T.metaPixel || T.clarity) && !consent()) {
    var L = {
      en: ['We use cookies to understand how visitors use this site and to measure our advertising.', 'Accept', 'Decline', 'Privacy notice'],
      es: ['Usamos cookies para entender cómo se usa este sitio y medir nuestra publicidad.', 'Aceptar', 'Rechazar', 'Aviso de privacidad'],
      fr: ['Nous utilisons des cookies pour comprendre l’utilisation de ce site et mesurer nos publicités.', 'Accepter', 'Refuser', 'Politique de confidentialité']
    }[(document.documentElement.lang || 'en').slice(0, 2)] || null;
    L = L || ['We use cookies to understand how visitors use this site and to measure our advertising.', 'Accept', 'Decline', 'Privacy notice'];
    var bar = document.createElement('div');
    bar.className = 'bd-consent';
    bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', L[3]);
    bar.innerHTML = '<p>' + L[0] + ' <a href="privacy.html">' + L[3] + '</a></p><div><button type="button" data-c="no">' + L[2] + '</button><button type="button" data-c="yes">' + L[1] + '</button></div>';
    var css = document.createElement('style');
    css.textContent = '.bd-consent{position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;max-width:760px;margin:0 auto;background:#111009;color:#E8E2D6;padding:16px 20px;display:flex;gap:16px;align-items:center;justify-content:space-between;flex-wrap:wrap;font:13px/1.5 Raleway,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.25)}' +
      '.bd-consent p{margin:0;flex:1 1 320px}.bd-consent a{color:#C4B89A}.bd-consent div{display:flex;gap:8px}' +
      '.bd-consent button{font:inherit;font-size:11px;letter-spacing:.16em;text-transform:uppercase;padding:10px 16px;cursor:pointer;border:0.5px solid #C4B89A;background:transparent;color:#E8E2D6}' +
      '.bd-consent button[data-c=yes]{background:#C4B89A;color:#111009}';
    document.head.appendChild(css);
    bar.addEventListener('click', function (e) {
      var c = e.target.getAttribute && e.target.getAttribute('data-c');
      if (!c) return;
      if (c === 'yes') grant(); else { try { localStorage.setItem('bd_consent', 'denied'); } catch (x) {} }
      bar.remove();
    });
    (document.body ? Promise.resolve() : new Promise(function (r) { document.addEventListener('DOMContentLoaded', r); })).then(function () { document.body.appendChild(bar); });
  }

  /* lead events: WhatsApp, phone and email clicks. Paid-campaign visitors get a short source note in the WhatsApp message. */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href');
    if (/wa\.me\//.test(href)) {
      window.bdTrack('generate_lead', { method: 'whatsapp', link_text: (a.textContent || '').trim().slice(0, 60) }, 'Contact');
      try {
        var at = JSON.parse(sessionStorage.getItem('bd_last') || '{}');
        var src = at.utm_source || (at.gclid || at.gbraid || at.wbraid ? 'google ads' : at.fbclid ? 'facebook' : at.msclkid ? 'microsoft ads' : '');
        if (src && href.indexOf('ref%3A') === -1) {
          var note = '\n\n(ref: ' + [src, at.utm_medium, at.utm_campaign].filter(Boolean).join(' / ') + ')';
          a.setAttribute('href', href.indexOf('text=') !== -1 ? href + encodeURIComponent(note) : href + (href.indexOf('?') === -1 ? '?' : '&') + 'text=' + encodeURIComponent(note.trim()));
        }
      } catch (x) {}
    } else if (/^tel:/.test(href)) {
      window.bdTrack('generate_lead', { method: 'phone' }, 'Contact');
    } else if (/^mailto:/.test(href)) {
      window.bdTrack('generate_lead', { method: 'email' }, 'Contact');
    }
  }, true);
})();
