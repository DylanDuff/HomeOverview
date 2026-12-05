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
