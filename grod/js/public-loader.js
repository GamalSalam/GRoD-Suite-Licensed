/* Loads only the public UI. Equation scripts are deliberately absent from this page. */
(async function () {
  const load = (src) => new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = src; s.onload = resolve; s.onerror = () => reject(new Error('Could not load ' + src)); document.body.appendChild(s);
  });
  try {
    await window.GRoDRemote.bootstrap();
    for (const file of ['js/ui/public-units.js', 'js/ui/catalog-client.js', 'js/ui/gsdiagParsers.js', 'js/ui/charts.js', 'js/ui/report.js']) await load(file);
    window.GRoDRemote.attachFunctions();
    for (const file of ['js/ui/app.js', 'js/ui/wizard.js']) await load(file);
    document.getElementById('btnLicense')?.addEventListener('click', () => window.GRoDRemote.activatePrompt());
  } catch (error) {
    const box = document.createElement('div');
    box.setAttribute('role', 'alert');
    box.style.cssText = 'position:fixed;z-index:99999;inset:12px 12px auto;padding:14px;background:#5b1d1d;color:white;border-radius:8px;font:14px system-ui';
    box.textContent = 'Cannot connect to the calculation service. Check the Cloudflare URL in js/cloudflare-config.js and try again. ' + error.message;
    document.body.appendChild(box);
  }
})();
