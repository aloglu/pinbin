(function () {
  try {
    var t = localStorage.getItem('pb-theme');
    if (t === 'dark' || t === 'light') document.documentElement.setAttribute('data-theme', t);
    var f = localStorage.getItem('pb-font');
    if (f === 'instrument') document.documentElement.setAttribute('data-font', 'instrument');
  } catch (e) {}

  try {
    var path = location.pathname || '/';
    var base = path === '/guest' || path.indexOf('/guest/') === 0 ? '/guest' : '';
    window.__pinbinBoot = fetch(base + '/api/bootstrap', { credentials: 'same-origin' })
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .catch(function () {
        return null;
      });
  } catch (e) {}
})();
