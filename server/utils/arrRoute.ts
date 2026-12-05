import type { H3Event } from 'h3'
import { isArrService, type ArrService } from '#shared/types/arr'

// The `:service` route param, checked
export function arrServiceParam(event: H3Event): ArrService {
  const service = getRouterParam(event, 'service')
  if (!isArrService(service)) throw createError({ statusCode: 404, message: 'Unknown service.' })
  return service
}
