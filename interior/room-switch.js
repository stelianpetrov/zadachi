/* Падащо меню в долната лента на 3D моделите за смяна между стаите. */
(function () {
  var me = document.currentScript;
  var base = new URL('./', me ? me.src : location.href); // .../interior/
  var V = '?v=rs15';
  var ROOMS = [
    ['apartament/model.html', 'Целият апартамент', 'apartament/'],
    ['koridor/v3/model.html', 'Коридор', 'koridor/'],
    ['hol-kuhnya/v5/model.html', 'Хол + кухня', 'hol-kuhnya/'],
    ['spalnya/model.html', 'Спалня', 'spalnya/'],
    ['detska/model.html', 'Детска', 'detska/'],
    ['banya/model.html', 'Баня', 'banya/']
  ];

  // Варианти на една и съща стая: второ меню „Вариант“ (само в пълната версия за компютър).
  var VARIANTS = {
    'hol-kuhnya/': [
      ['hol-kuhnya/v5/model.html', 'v5 · ⭐ E / кухня 5 / плот 2'],
      ['hol-kuhnya/v4/model.html', 'v4 · пейка + хладилник'],
      ['hol-kuhnya/model-v3.html', 'v3 · с остров'],
      ['hol-kuhnya/model-v2.html', 'v2 · с полуостров'],
      ['hol-kuhnya/novo-razpredelenie.html', 'Ново разпределение']
    ],
    'koridor/': [
      ['koridor/v3/model.html', 'v3 · ⭐'],
      ['koridor/v7/model.html', 'v7'],
      ['koridor/v1/model.html', 'v1']
    ]
  };

  // 28.12: на компютър (мишка, широк екран) по подразбиране е пълната версия с всички бутони,
  // менюто „Вариант“ и надписите; на телефон/таблет е изчистената (само сцената + „Стая“).
  // ?pulen=1 винаги дава пълната, ?pulen=0 винаги изчистената.
  var Q = new URLSearchParams(location.search).get('pulen');
  var DESKTOP = !!(window.matchMedia && matchMedia('(hover:hover) and (pointer:fine) and (min-width:700px)').matches);
  var FULL = Q === '1' || (Q !== '0' && DESKTOP);
  var KEEP = Q === '1' ? '&pulen=1' : Q === '0' ? '&pulen=0' : '';

  function init() {
    var bar = document.querySelector('.bar') || document.getElementById('bar');
    if (!bar || document.getElementById('roomSwitch')) return;
    var here = location.pathname;
    var sel = document.createElement('select');
    sel.id = 'roomSwitch';
    sel.setAttribute('aria-label', 'Смени стаята');
    var matched = false;
    ROOMS.forEach(function (r) {
      var o = document.createElement('option');
      var url = new URL(r[0], base);
      o.value = url.pathname + V + KEEP;
      o.textContent = r[1];
      if (!matched && here.indexOf(new URL(r[2], base).pathname) === 0) { o.selected = true; matched = true; }
      sel.appendChild(o);
    });
    sel.addEventListener('change', function () { location.href = sel.value + (sel.value.indexOf('?')<0?'?v=i14':''); });

    var vsel = null;
    if (FULL)
    Object.keys(VARIANTS).forEach(function (k) {
      if (vsel || here.indexOf(new URL(k, base).pathname) !== 0) return;
      vsel = document.createElement('select');
      vsel.id = 'variantSwitch';
      vsel.setAttribute('aria-label', 'Смени варианта');
      VARIANTS[k].forEach(function (v) {
        var o = document.createElement('option');
        var p = new URL(v[0], base).pathname;
        o.value = p + V + KEEP;
        o.textContent = v[1];
        if (here === p) o.selected = true;
        vsel.appendChild(o);
      });
      vsel.addEventListener('change', function () { location.href = vsel.value + (vsel.value.indexOf('?')<0?'?v=i14':''); });
    });

    var css = document.createElement('style');
    if (bar.classList.contains('bar')) {
      css.textContent =
        '.rs-group{align-items:center;padding:4px 6px 4px 12px}' +
        '.rs-group label{font-size:13px;color:var(--muted,#888);margin-right:2px}' +
        '#roomSwitch,#variantSwitch{font:inherit;font-size:14px;font-weight:500;color:var(--on-ink,#2a2420);background:var(--on,#e6dccb);' +
        'border:0;border-radius:9px;padding:0 30px 0 12px;min-height:40px;cursor:pointer;-webkit-appearance:none;appearance:none;' +
        'background-image:linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%);' +
        'background-position:calc(100% - 16px) 50%,calc(100% - 11px) 50%;background-size:5px 5px;background-repeat:no-repeat}' +
        '#roomSwitch option,#variantSwitch option{color:#2a2420;background:#fff}' +
        '#roomSwitch:focus-visible,#variantSwitch:focus-visible{outline:2px solid #d9a760;outline-offset:2px}' +
        '@media (max-width:700px){.rs-group label{display:none}#roomSwitch,#variantSwitch{font-size:13px}}';
      var g = document.createElement('div');
      g.className = 'group rs-group';
      g.setAttribute('role', 'group');
      var lab = document.createElement('label');
      lab.htmlFor = 'roomSwitch';
      lab.textContent = 'Стая';
      g.appendChild(lab);
      g.appendChild(sel);
      if (vsel) {
        var vl = document.createElement('label');
        vl.htmlFor = 'variantSwitch';
        vl.textContent = 'Вариант';
        vl.style.marginLeft = '8px';
        g.appendChild(vl);
        g.appendChild(vsel);
      }
      bar.insertBefore(g, bar.firstChild);
    } else {
      css.textContent =
        '#roomSwitch,#variantSwitch{font:500 13px "IBM Plex Sans",system-ui,sans-serif;padding:8px 30px 8px 12px;border:1px solid #22211e;' +
        'background-color:#22211e;color:#fffdf6;border-radius:8px;cursor:pointer;min-height:36px;-webkit-appearance:none;appearance:none;' +
        'background-image:linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%);' +
        'background-position:calc(100% - 16px) 50%,calc(100% - 11px) 50%;background-size:5px 5px;background-repeat:no-repeat}' +
        '#roomSwitch option,#variantSwitch option{color:#22211e;background:#fff}' +
        '@media (max-width:700px){#roomSwitch,#variantSwitch{font-size:12.5px}}';
      var sep = document.createElement('span');
      sep.className = 'sep';
      bar.insertBefore(sep, bar.firstChild);
      bar.insertBefore(sel, sep);
      if (vsel) bar.insertBefore(vsel, sep);
    }
    // 10.12: на телефон само 3D проектът, без бутони и надписи; остава единствено менюто „Стая“.
    var hide =
      '.bar>*:not(.rs-group),#bar>*:not(#roomSwitch){display:none!important}' +
      '#bar{padding:6px!important;gap:0!important;background:transparent!important;border:0!important;box-shadow:none!important;left:50%!important;right:auto!important;transform:translateX(-50%)!important;width:auto!important}' +
      '.rs-group label,#variantSwitch{display:none!important}' +
      '.__all,.hint,#hint,#pad,#tip,.pad{display:none!important}';
    if (!FULL) css.textContent += hide;
    // На телефон с ?pulen=1 линкът „← Целият апартамент“ застъпва лентата; менюто вече го съдържа.
    else css.textContent += '@media (max-width:700px){.__all{display:none!important}}';
    document.head.appendChild(css);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
