// The side panel's Home page layout: entity ids in display order
export default defineEventHandler(async (): Promise<string[]> => await getPanelEntities())
