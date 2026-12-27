// Real names are never written in this public code. A personal link brings them, after the # sign, which browsers do not
// send to the server, and they are kept on this phone only:  #kid=Name/हिंदी&papa=Name/हिंदी&mummy=Name/हिंदी&hide=nana
export function readNames(store) {
  const h = new URLSearchParams(location.hash.slice(1)); if (h.has('kid')) store.set('names', Object.fromEntries([...h].slice(0, 20).map(([k, v]) => [k, v.slice(0, 60)])));
  const raw = store.get('names', {}) || {}, out = { hide: String(raw.hide || '').split(',') };
  for (const k in raw) if (k !== 'hide') { const [show, speak] = String(raw[k]).split('/'); if (show.trim()) out[k] = { show: show.trim(), speak: (speak || show).trim() }; }
  return out;
}
