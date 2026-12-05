// Sender helpers shared by the dashboard and the server.

// "Energy Co <billing@example.com>" → "Energy Co"
export function senderName(from: string): string {
  return from.match(/^([^<]+)</)?.[1]?.trim().replace(/^"|"$/g, '') || from
}

// "Energy Co <billing@example.com>" → "billing@example.com". The key a
// hidden sender is stored under, so always lower case.
export function senderAddress(from: string): string {
  return (from.match(/<([^>]+)>/)?.[1] ?? from).trim().toLowerCase()
}

// "Energy Co <billing@example.com>" → "EC", "mum@example.com" → "M".
// The avatar on each inbox row.
export function senderInitials(from: string): string {
  const name = senderName(from).replace(/@.*$/, '')
  const words = name.split(/[\s._-]+/).filter(word => /\p{L}|\d/u.test(word))
  return words.slice(0, 2).map(word => [...word.replace(/^[^\p{L}\d]+/u, '')][0] ?? '').join('').toUpperCase() || '?'
}
