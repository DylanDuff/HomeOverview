// Hides or unhides a sender in the dashboard's inbox. Returns the new list.
export default defineEventHandler(async (event): Promise<string[]> => {
  const { address, hidden } = await readBody<{ address?: unknown, hidden?: unknown }>(event) ?? {}
  if (typeof address !== 'string' || typeof hidden !== 'boolean') {
    throw createError({ statusCode: 400, message: 'Expected { address, hidden }.' })
  }
  return await setSenderHidden(address, hidden)
})
