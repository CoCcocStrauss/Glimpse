export type DailyContext = { time: string; weather?: string };
export function currentTimeLabel() {
  const hour = new Date().getHours();
  return hour < 5
    ? "深夜"
    : hour < 11
      ? "上午"
      : hour < 14
        ? "中午"
        : hour < 18
          ? "下午"
          : hour < 21
            ? "傍晚"
            : "夜晚";
}
function weatherLabel(code: number) {
  if (code === 0) return "晴朗";
  if (code <= 3) return "多云";
  if (code <= 48) return "有雾";
  if (code <= 67) return "下雨";
  if (code <= 77) return "下雪";
  if (code <= 82) return "阵雨";
  if (code <= 86) return "阵雪";
  if (code >= 95) return "雷雨";
  return "天气多变";
}
export async function readWeather(): Promise<string | undefined> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return;
  const position = await new Promise<GeolocationPosition | undefined>((resolve) => {
    navigator.geolocation.getCurrentPosition(resolve, () => resolve(undefined), {
      enableHighAccuracy: false,
      timeout: 4000,
      maximumAge: 3600000,
    });
  });
  if (!position) return;
  const lat = position.coords.latitude.toFixed(2),
    lon = position.coords.longitude.toFixed(2);
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 4000);
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=weather_code&timezone=auto`;
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) return;
    const data = (await response.json()) as { current?: { weather_code?: number } };
    return typeof data.current?.weather_code === "number"
      ? weatherLabel(data.current.weather_code)
      : undefined;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}
