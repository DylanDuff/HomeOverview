// Starts the Home Assistant MQTT bridge (server/utils/mqttBridge.ts) when a
// broker is configured. Without NUXT_MQTT_URL it stays off.
export default defineNitroPlugin((nitroApp) => {
  const { mqtt } = useRuntimeConfig()
  if (!mqtt.url) return
  const client = startMqttBridge(mqtt)
  nitroApp.hooks.hook('close', () => {
    client.end()
  })
})
