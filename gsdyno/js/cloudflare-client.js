/* Browser client for the private GSDyno Cloudflare Worker. */
(function (root) {
  'use strict';
  const GSDyno = root.GSDyno = root.GSDyno || {};
  const KEY_NAME = 'grod-suite-license-key';
  const base = () => String(root.GSDYNO_API_BASE || '').replace(/\/$/, '');
  class RemoteError extends Error {
    constructor(code, message, status) { super(message || code); this.name = 'RemoteError'; this.code = code; this.status = status || 0; }
  }
  function getKey() { try { return root.localStorage.getItem(KEY_NAME) || ''; } catch (_) { return ''; } }
  async function activate(value) {
    const key = String(value || '').trim();
    if (!key) throw new RemoteError('license_required', 'Enter a license key to continue.', 401);
    const response = await fetch(base() + '/api/license/validate', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.valid) throw new RemoteError(data.error || 'invalid_license', licenseMessage(data.error), response.status);
    try { root.localStorage.setItem(KEY_NAME, key); } catch (_) {}
    return data;
  }
  function licenseMessage(code) {
    if (code === 'license_expired') return 'This license has expired. Contact the app owner for a renewal.';
    if (code === 'invalid_license') return 'That license key is not valid.';
    return 'A valid license is required to run calculations.';
  }
  async function ensureLicense() {
    let key = getKey();
    if (!key) {
      throw new RemoteError('license_required', 'Return to the Suite home page and activate a license to run calculations.', 401);
    }
    return key;
  }
  async function call(method, payload) {
    const key = await ensureLicense();
    const response = await fetch(base() + '/api/gsdyno/' + encodeURIComponent(method), {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ key, payload: payload || {} })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (data.error === 'invalid_license' || data.error === 'license_expired') {
        try { root.localStorage.removeItem(KEY_NAME); } catch (_) {}
      }
      const message = data.error === 'license_expired' || data.error === 'invalid_license'
        ? licenseMessage(data.error)
        : (data.message || (data.error === 'license_required' ? licenseMessage(data.error) : 'Calculation failed. Check your inputs.'));
      throw new RemoteError(data.error || 'server_error', message, response.status);
    }
    return data.result;
  }
  GSDyno.Remote = {
    RemoteError,
    start(callback) { try { callback(); } catch (error) { if (root.alert) root.alert(error.message); } },
    async activate(value) { return activate(value); },
    signOut() { try { root.localStorage.removeItem(KEY_NAME); } catch (_) {} },
    catalog: () => call('catalog', {}),
    diagnose: (well) => call('diagnose', { well }),
    gearbox: (payload) => call('gearbox', payload),
    cwMove: (payload) => call('cwmove', payload),
    quickCbe: (payload) => call('quickcbe', payload)
  };
})(window);
