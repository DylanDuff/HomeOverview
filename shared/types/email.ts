// Emails worth the household's attention. An agent decides what goes here
// and publishes the list via MCP set_emails; the dashboard shows it as-is.
export interface Email {
  subject: string
  from: string
  // One short sentence on why it matters
  summary: string
  receivedAt?: string // ISO 8601
}

// generatedAt is set when an agent published the list (absent for dummy data)
export interface EmailFeed {
  emails: Email[]
  generatedAt?: string
}
