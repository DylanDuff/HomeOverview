import type { SeerrFeed } from '#shared/types/seerr'

// Approves or declines one pending request on Seerr: { decision }
export default defineEventHandler(async (event): Promise<SeerrFeed> => {
  const id = Number(getRouterParam(event, 'id'))
  const { decision } = await readBody<{ decision?: unknown }>(event) ?? {}
  if (!Number.isInteger(id) || id < 1) throw createError({ statusCode: 400, message: 'Expected a request id.' })
  if (decision !== 'approve' && decision !== 'decline') throw createError({ statusCode: 400, message: 'Expected approve or decline.' })
  return await decideSeerrRequest(id, decision)
})
