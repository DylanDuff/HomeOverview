// Sender addresses hidden from the dashboard's inbox
export default defineEventHandler(async (): Promise<string[]> => await getHiddenSenders())
