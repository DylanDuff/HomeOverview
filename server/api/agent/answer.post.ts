// A tap on an agent view's choices option or reply button (body: { source,
// value }). Rejected unless the current view offers that answer.
export default defineEventHandler(async (event) => {
  const { source, value } = await readBody<{ source?: unknown, value?: unknown }>(event) ?? {}
  if (typeof source !== 'string' || typeof value !== 'string') throw createError({ statusCode: 400, message: 'source and value are required' })
  const recorded = await recordAgentViewAnswer(source, value)
  if (!recorded) throw createError({ statusCode: 409, message: 'The view on screen doesn\'t offer that answer' })
  return recorded
})
