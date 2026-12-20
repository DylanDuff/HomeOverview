// The agent-composed view, if one is published and not expired (SSR and
// the manual refresh; live changes arrive as { kind: 'view' } updates)
export default defineEventHandler(() => getAgentView())
