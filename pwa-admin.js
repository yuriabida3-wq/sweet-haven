if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    console.log('[admin-pwa] registering SW');
    navigator.serviceWorker.register('/sw-admin.js').then(function (reg) {
      console.log('[admin-pwa] SW registered', reg.scope);
      reg.addEventListener('updatefound', function () {
        var nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', function () {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            if (confirm('Admin update available. Reload to apply?')) {
              nw.postMessage({ type: 'SKIP_WAITING' });
              location.reload();
            }
          }
        });
      });
    }).catch(function (err) { console.warn('[admin-pwa] SW registration failed:', err); });
  });
}
