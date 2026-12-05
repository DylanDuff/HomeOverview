// Removes an account and drops its messages from the inbox
export default defineEventHandler(async (event): Promise<{ ok: true }> => {
  await removeEmailAccount(getRouterParam(event, 'id') ?? '')
  return { ok: true }
})
