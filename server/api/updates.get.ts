// YYYY-MM-DD for today + offset days, so dummy chips stay relative to now
function dateFromToday(offset: number): string {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return date.toLocaleDateString('en-CA')
}

// Placeholder data until a direct summary source replaces n8n
export default defineEventHandler(() => ({
  output: [
    `You have <calendar date="${dateFromToday(0)}">Dentist at 3:30pm</calendar>`,
    `and <calendar date="${dateFromToday(1)}">Dinner with Sam</calendar>.`,
    `<deadline date="${dateFromToday(3)}">Sign lease renewal</deadline> is coming up,`,
    `and you should <action>pay the electricity bill</action>.`,
    `<weather-alert>Storms possible Thursday afternoon</weather-alert>.`,
    `<fyi>Bin night is Tuesday</fyi>.`,
  ].join(' '),
}))
