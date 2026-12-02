// Forget the saved layout: back to the TV and every light
export default defineEventHandler(async (): Promise<string[]> => await savePanelEntities(null))
