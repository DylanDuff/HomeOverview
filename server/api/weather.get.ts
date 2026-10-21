interface WeatherCondition {
  id: number;
  icon: string;
  main: string;
  description: string;
}

interface ForecastEntry {
  dt: number;
  dt_txt: string;
  pop: number;
  sys: { pod: "d" | "n" };
  main: {
    temp: number;
    temp_min: number;
    temp_max: number;
    feels_like: number;
    humidity: number;
    pressure: number;
    dew_point: number;
    sea_level: number;
    grnd_level: number;
    temp_kf: number;
  };
  wind: { deg: number; speed: number; gust: number };
  clouds: { all: number };
  weather: WeatherCondition[];
  visibility: number;
  rain?: { "3h": number };
}

interface WeatherResponse {
  cod: string;
  message: number;
  cnt: number;
  city: {
    id: number;
    name: string;
    country: string;
    population: number;
    timezone: number;
    sunrise: number;
    sunset: number;
    coord: { lat: number; lon: number };
  };
  list: ForecastEntry[];
}

const FORECAST_URL = "https://api.openweathermap.org/data/2.5/forecast";

// Penrith, NSW, Australia
const LOCATION = { lat: -33.7507, lon: 150.6877 };

export default cached(async (): Promise<WeatherResponse> => {
  const config = useRuntimeConfig();

  return await $fetch<WeatherResponse>(FORECAST_URL, {
    query: { ...LOCATION, units: "metric", appid: config.openWeatherKey },
  });
}, 60 * 10); // 10 minutes
