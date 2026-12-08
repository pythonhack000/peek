// The share card travels inside the QR code as a compact URL parameter.
export const encodeCard = (card) => {
  const bytes = new TextEncoder().encode(JSON.stringify(card))
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replace(/=+$/, '')
}
export function decodeCard(s) {
  try {
    const bytes = Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return null
  }
}
