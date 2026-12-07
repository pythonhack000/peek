// The share card travels inside the QR code as a compact URL parameter.
export const encodeCard = (card) => btoa(unescape(encodeURIComponent(JSON.stringify(card)))).replace(/=+$/, '')
export function decodeCard(s) { try { return JSON.parse(decodeURIComponent(escape(atob(s)))) } catch { return null } }
