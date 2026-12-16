(function () {
  const adminTrigger = document.getElementById('suiteAdminTrigger');
  if (adminTrigger) {
    let taps = 0, resetTimer;
    adminTrigger.addEventListener('click', () => {
      taps += 1;
      clearTimeout(resetTimer);
      if (taps >= 5) {
        window.location.assign('https://grod-suite-api.gamal-salama86.workers.dev/admin');
      } else {
        resetTimer = setTimeout(() => { taps = 0; }, 3000);
      }
    });
  }

  const button = document.getElementById('installAppBtn');
  if (!button) return;
  let installPrompt;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
    button.hidden = false;
  });
  button.addEventListener('click', async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    button.hidden = true;
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    button.hidden = true;
    const hint = document.getElementById('installHint');
    if (hint) hint.textContent = 'GRoD Suite is installed on this device.';
  });
})();
