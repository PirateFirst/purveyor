(function (root) {
  'use strict';
  const key = 'purveyor.locale.v1';
  const valid = x => ['en', 'es', 'fr'].includes(x);
  function resolve(saved, languages, fallback) {
    if (valid(saved)) return saved;
    for (const value of [...(Array.isArray(languages) ? languages : []), fallback]) {
      if (typeof value !== 'string') continue;
      const code = value.trim().toLowerCase().split(/[-_]/)[0];
      if (valid(code)) return code;
    }
    return 'en';
  }
  function detect(host) {
    let saved = null;
    try { saved = host.localStorage.getItem(key); } catch {}
    const nav = host.navigator || {};
    return resolve(saved, nav.languages, nav.language);
  }
  function choose(host, code) {
    if (!valid(code) && code !== 'auto') throw new RangeError('Unsupported locale');
    let persisted = false;
    try {
      if (code === 'auto') host.localStorage.removeItem(key);
      else host.localStorage.setItem(key, code);
      persisted = true;
    } catch {}
    const nav = host.navigator || {};
    return {code: resolve(code, nav.languages, nav.language), persisted};
  }
  const tag = code => code === 'fr' ? 'fr-CA' : code === 'es' ? 'es-MX' : 'en';
  const api = Object.freeze({key, resolve, detect, choose, tag});
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PurveyorLocale = api;
})(globalThis);
