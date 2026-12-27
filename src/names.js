// The child's name is never written in this public code. A personal link brings it, after the # sign, which browsers do not
// send to the server, and it is kept on this phone only:  #kid=Name/हिंदी
export function readNames(store) {
  const kid = new URLSearchParams(location.hash.slice(1)).get('kid'); if (kid) store.set('names', { kid: kid.slice(0, 60) });
  const [show, speak] = String(store.get('names', {})?.kid || '').split('/'); return show.trim() ? { kid: { show: show.trim(), speak: (speak || show).trim() } } : {};
}
