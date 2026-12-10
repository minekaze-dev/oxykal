import React, { useEffect, useState, useCallback } from 'react';
import {
  Sun,
  CloudSun,
  Cloud,
  CloudRain,
  CloudLightning,
  CloudFog,
  Droplets,
  Wind,
  MapPin,
  RefreshCw,
} from 'lucide-react';

interface CityOption {
  name: string;
  lat: number;
  lon: number;
}

const INDONESIA_CITIES: CityOption[] = [
  { name: 'Jakarta', lat: -6.2088, lon: 106.8456 },
  { name: 'Bandung', lat: -6.9175, lon: 107.6191 },
  { name: 'Surabaya', lat: -7.2575, lon: 112.7521 },
  { name: 'Medan', lat: 3.5952, lon: 98.6722 },
  { name: 'Semarang', lat: -6.9667, lon: 110.4167 },
  { name: 'Yogyakarta', lat: -7.7956, lon: 110.3695 },
  { name: 'Denpasar', lat: -8.6705, lon: 115.2126 },
  { name: 'Makassar', lat: -5.1477, lon: 119.4327 },
];

interface HourlySlot {
  time: string;
  temp: number;
  code: number;
}

interface WeatherData {
  temp: number;
  high: number;
  low: number;
  humidity: number;
  wind: number;
  code: number;
  hourly: HourlySlot[];
}

const DEFAULT_WEATHER: WeatherData = {
  temp: 30,
  high: 33,
  low: 25,
  humidity: 68,
  wind: 11,
  code: 2,
  hourly: [
    { time: '12:00', temp: 31, code: 1 },
    { time: '15:00', temp: 32, code: 2 },
    { time: '18:00', temp: 29, code: 3 },
    { time: '21:00', temp: 27, code: 2 },
  ],
};

function getWeatherLabel(code: number): string {
  if (code === 0) return 'Cerah';
  if (code <= 2) return 'Cerah Berawan';
  if (code === 3) return 'Berawan';
  if (code <= 48) return 'Berkabut';
  if (code <= 57) return 'Gerimis';
  if (code <= 67) return 'Hujan Ringan';
  if (code <= 82) return 'Hujan Deras';
  return 'Badai Petir';
}

function WeatherGlyph({ code, className = 'w-6 h-6' }: { code: number; className?: string }) {
  if (code === 0) return <Sun className={`${className} text-amber-300`} />;
  if (code <= 2) return <CloudSun className={`${className} text-amber-200`} />;
  if (code === 3) return <Cloud className={`${className} text-slate-200`} />;
  if (code <= 48) return <CloudFog className={`${className} text-slate-300`} />;
  if (code <= 82) return <CloudRain className={`${className} text-sky-300`} />;
  return <CloudLightning className={`${className} text-amber-300`} />;
}

interface TabletWeatherWidgetProps {
  embedded?: boolean;
}

export const TabletWeatherWidget: React.FC<TabletWeatherWidgetProps> = ({ embedded = false }) => {
  const [selectedCity, setSelectedCity] = useState<CityOption>(() => {
    const saved = localStorage.getItem('oxykal_weather_city');
    return INDONESIA_CITIES.find((c) => c.name === saved) || INDONESIA_CITIES[0];
  });
  const [weather, setWeather] = useState<WeatherData>(DEFAULT_WEATHER);
  const [loading, setLoading] = useState<boolean>(false);

  const fetchWeather = useCallback(async (city: CityOption) => {
    setLoading(true);
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min&hourly=temperature_2m,weather_code&timezone=auto&forecast_days=1`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Weather API unavailable');
      const data = await res.json();

      const nowHour = new Date().getHours();
      const hourlyTimes: string[] = data?.hourly?.time || [];
      const hourlyTemps: number[] = data?.hourly?.temperature_2m || [];
      const hourlyCodes: number[] = data?.hourly?.weather_code || [];

      const slots: HourlySlot[] = [];
      for (let i = 0; i < hourlyTimes.length; i++) {
        const hourNum = parseInt(hourlyTimes[i].slice(11, 13), 10);
        if (hourNum >= nowHour && (hourNum - nowHour) % 3 === 0 && slots.length < 4) {
          slots.push({
            time: `${String(hourNum).padStart(2, '0')}:00`,
            temp: Math.round(hourlyTemps[i] ?? 29),
            code: hourlyCodes[i] ?? 2,
          });
        }
      }

      if (slots.length < 4 && hourlyTimes.length >= 22) {
        const fallbackHours = [9, 12, 15, 18];
        slots.length = 0;
        for (const h of fallbackHours) {
          slots.push({
            time: `${String(h).padStart(2, '0')}:00`,
            temp: Math.round(hourlyTemps[h] ?? 29),
            code: hourlyCodes[h] ?? 2,
          });
        }
      }

      setWeather({
        temp: Math.round(data?.current?.temperature_2m ?? 30),
        high: Math.round(data?.daily?.temperature_2m_max?.[0] ?? 33),
        low: Math.round(data?.daily?.temperature_2m_min?.[0] ?? 25),
        humidity: Math.round(data?.current?.relative_humidity_2m ?? 68),
        wind: Math.round(data?.current?.wind_speed_10m ?? 11),
        code: data?.current?.weather_code ?? 2,
        hourly: slots,
      });
    } catch {
      // Keep clean default weather data if offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWeather(selectedCity);
  }, [selectedCity, fetchWeather]);

  const handleCityChange = (cityName: string) => {
    const found = INDONESIA_CITIES.find((c) => c.name === cityName);
    if (found) {
      setSelectedCity(found);
      localStorage.setItem('oxykal_weather_city', found.name);
    }
  };

  return (
    <div
      className={
        embedded
          ? 'p-3 min-[390px]:p-3.5 sm:p-5 text-white flex flex-col justify-between gap-2 sm:gap-3 h-full'
          : 'rounded-2xl min-[390px]:rounded-3xl bg-slate-900/55 dark:bg-slate-950/60 backdrop-blur-xl border border-white/20 p-3 min-[390px]:p-3.5 sm:p-5 text-white shadow-xl flex flex-col justify-between gap-2 sm:gap-3'
      }
    >
      {/* Top row: City selector + Current Temp */}
      <div className="flex items-start justify-between gap-2 min-[390px]:gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <select
              aria-label="Pilih kota cuaca"
              value={selectedCity.name}
              onChange={(e) => handleCityChange(e.target.value)}
              className="bg-transparent text-white font-semibold text-sm sm:text-base tracking-tight focus:outline-none cursor-pointer pr-1 min-w-0 truncate"
            >
              {INDONESIA_CITIES.map((city) => (
                <option key={city.name} value={city.name} className="bg-slate-900 text-white">
                  {city.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => fetchWeather(selectedCity)}
              disabled={loading}
              className="p-1 rounded-full hover:bg-white/10 text-white/70 hover:text-white transition-colors cursor-pointer shrink-0"
              title="Perbarui Cuaca"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="flex items-baseline gap-2 min-[390px]:gap-2.5 mt-0.5 sm:mt-1">
            <span className="text-3xl min-[390px]:text-4xl sm:text-5xl font-bold tracking-tight tabular-nums leading-none shrink-0">
              {weather.temp}°
            </span>
            <div className="flex flex-col text-left min-w-0">
              <span className="text-xs sm:text-sm font-semibold text-white/95 truncate">
                {getWeatherLabel(weather.code)}
              </span>
              <span className="text-[10px] min-[390px]:text-[11px] sm:text-xs text-white/75 tabular-nums whitespace-nowrap">
                T: {weather.high}° · R: {weather.low}°
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1 sm:gap-1.5 shrink-0">
          <WeatherGlyph code={weather.code} className="w-8 h-8 min-[390px]:w-10 min-[390px]:h-10 sm:w-12 sm:h-12 drop-shadow-md" />
          <div className="flex items-center gap-1.5 min-[390px]:gap-2.5 text-[10px] min-[390px]:text-[11px] text-white/80 tabular-nums whitespace-nowrap">
            <span className="inline-flex items-center gap-0.5 min-[390px]:gap-1" title="Kelembapan">
              <Droplets className="w-3 h-3 text-sky-300 shrink-0" />
              {weather.humidity}%
            </span>
            <span className="inline-flex items-center gap-0.5 min-[390px]:gap-1" title="Kecepatan Angin">
              <Wind className="w-3 h-3 text-slate-200 shrink-0" />
              {weather.wind} km/j
            </span>
          </div>
        </div>
      </div>

      {/* Bottom row: Hourly mini forecast */}
      <div className="grid grid-cols-4 gap-1.5 min-[390px]:gap-2 pt-2 sm:pt-2.5 border-t border-white/15">
        {weather.hourly.map((slot) => (
          <div
            key={slot.time}
            className="flex flex-col items-center justify-center py-1 sm:py-1.5 px-1 rounded-xl bg-white/8 min-w-0"
          >
            <span className="text-[10px] sm:text-[11px] text-white/75 tabular-nums whitespace-nowrap">
              {slot.time}
            </span>
            <WeatherGlyph code={slot.code} className="w-3.5 h-3.5 sm:w-5 sm:h-5 my-0.5 sm:my-1" />
            <span className="text-xs sm:text-sm font-semibold tabular-nums">{slot.temp}°</span>
          </div>
        ))}
      </div>
    </div>
  );
};
