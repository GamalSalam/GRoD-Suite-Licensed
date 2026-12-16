/* GRoD browser client: catalog/bootstrap data plus protected calculation requests. */
(function (root) {
  'use strict';
  const KEY_NAME = 'grod-suite-license-key';
  const base = () => String(root.GROD_SUITE_API_BASE || '').replace(/\/$/, '');
  const encode = (_k, v) => (typeof v === 'number' && !Number.isFinite(v)) ? { $n: String(v) } : (ArrayBuffer.isView(v) ? Array.from(v) : v);
  const decode = (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) && '$n' in v && Object.keys(v).length === 1) ? Number(v.$n) : v;
  function key() { try { return root.localStorage.getItem(KEY_NAME) || ''; } catch (_) { return ''; } }
  function saveKey(value) { try { root.localStorage.setItem(KEY_NAME, value); } catch (_) {} }
  async function request(path, body) {
    const response = await fetch(base() + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? {} : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body, encode)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const messages = {
        license_required: 'A license key is required to run calculations.',
        invalid_license: 'This license key is invalid.',
        license_expired: 'This license has expired. Contact the app owner for a renewal.',
        calculation_failed: data.message || 'The calculation failed. Check the inputs.'
      };
      if (data.error === 'license_expired' || data.error === 'invalid_license') {
        try { root.localStorage.removeItem(KEY_NAME); } catch (_) {}
      }
      const error = new Error(messages[data.error] || data.message || data.error || 'Cloudflare request failed.');
      error.code = data.error; error.status = response.status; throw error;
    }
    return data;
  }
  async function activate(value) {
    const license = String(value || '').trim();
    if (!license) throw new Error('Enter a license key to continue.');
    const data = await request('/api/license/validate', { key: license });
    saveKey(license);
    return data;
  }
  async function requireKey() {
    let license = key();
    if (!license) {
      license = root.prompt('Enter your GRoD Suite license key:') || '';
      if (!license) throw new Error('A license key is required to run calculations.');
      await activate(license);
    }
    return license;
  }
  async function call(name, args) {
    const license = await requireKey();
    const data = await request('/api/grod/' + encodeURIComponent(name), { key: license, args: args || [] });
    return JSON.parse(JSON.stringify(data.result), decode);
  }
  function attachFunctions() {
    const names = [
      'runFullGRoDAnalysis', 'runDiagnosticGRoDAnalysis', 'performGibbsDownholeDiagnostic',
      'computeFourBarStrokeIn', 'designEmpiricalTaperLengths', 'buildRodStringByOption',
      'runApiUnitSearch', 'computeRequiredSinkerBar', 'designGSRoDSinkerBarIterative',
      'computeAutoDampingGSRoD', 'lookupGSRoDRecommendedUnitSize', 'calculateFluidProperties',
      'calculatePumpCapacityAndEfficiency', 'calculateWellboreFluidPressures', 'calculateIPR',
      'runApiRP11L', 'generateBuildAndHoldSurvey'
    ];
    for (const name of names) root.GRoD[name] = (...args) => call(name, args);
    let pending = {};
    root.GRoD.api = {
      call,
      debounced(name, args, ms) { return new Promise((resolve, reject) => { clearTimeout(pending[name]); pending[name] = setTimeout(() => call(name, args).then(resolve, reject), ms); }); },
      ensureRun: async () => activate(key() || root.prompt('Enter your GRoD Suite license key:')),
      invalidateRun() {}
    };
  }
  async function bootstrap() {
    const data = await request('/api/grod/bootstrap');
    Object.assign(root.GRoD = root.GRoD || {}, data);
  }
  root.GRoDRemote = { bootstrap, call, activate, attachFunctions, activatePrompt() {
    const value = root.prompt('Enter your GRoD Suite license key:', key());
    if (value === null) return;
    activate(value).then((x) => root.alert('License active until ' + new Date(x.expiresAt * 1000).toLocaleDateString() + '.'))
      .catch((e) => root.alert(e.message));
  }, signOut() { try { root.localStorage.removeItem(KEY_NAME); } catch (_) {} } };
})(window);
