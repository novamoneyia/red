// Visible TESTNET notice for every public NovaMoney page (legal: testnet assets are not real).
// Keep the 3 copies identical: landing/assets/, explorer/, scan/assets/ — each site is its own
// origin and the CSP only allows 'self' scripts. Checked by scan/test_scan.mjs.
(function () {
  var TEXT = {
    en: 'Test network. NVM and the tokens or assets on this network have no economic value and do not represent rights over real-world property.',
    es: 'Red de pruebas. Los NVM y los tokens o activos de esta red no tienen valor económico ni representan derechos sobre bienes reales.',
    pt: 'Rede de testes. O NVM e os tokens ou ativos desta rede não têm valor econômico nem representam direitos sobre bens reais.'
  };

  function lang() {
    var b = document.body.className;            // ide-guide.html switches language via <body class>
    var l = /\b(en|es|pt)\b/.test(b) ? b.match(/\b(en|es|pt)\b/)[1] : (document.documentElement.lang || navigator.language || 'en');
    l = l.slice(0, 2).toLowerCase();
    return TEXT[l] ? l : 'en';
  }

  var bar = document.createElement('div');
  bar.id = 'testnet-banner';
  bar.setAttribute('role', 'note');
  bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483000;background:#f5b301;color:#1a1300;' +
    'font:500 13px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center;padding:7px 16px;' +
    'box-shadow:0 -2px 8px rgba(0,0,0,.25)';
  var tag = document.createElement('strong');
  tag.textContent = 'TESTNET';
  tag.style.cssText = 'letter-spacing:.06em;margin-right:8px;color:#1a1300;font-weight:800';   // pages style <strong>
  var msg = document.createElement('span');
  msg.style.color = '#1a1300';
  bar.append(tag, msg);

  function render() {
    var l = lang();
    msg.textContent = TEXT[l];
    bar.lang = l;
    document.body.style.paddingBottom = bar.offsetHeight + 'px';   // never hide the page's last line
  }

  document.body.append(bar);
  render();
  new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  new MutationObserver(render).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', render);
})();
