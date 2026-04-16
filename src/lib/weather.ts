import { format, parseISO, isWithinInterval, addHours, subHours, isAfter } from 'date-fns';

export interface WeatherData {
  isMock?: boolean;
  current: {
    temp: number;
    windSpeed: number;
    windDirection: number;
    pressure: number;
    time: string;
    waveHeight: number;
  };
  daily: {
    sunrise: string[];
    sunset: string[];
    time: string[];
  };
  hourly: {
    time: string[];
    windSpeed: number[];
    windDirection: number[];
    pressure: number[];
    waveHeight: number[];
  };
}

export type SpotId = 'nautical_club' | 'megaro' | 'umbrellas';

export interface AjingAnalysis {
  score: number;
  recommendation: string;
  beaufort: number;
  windDirectionText: string;
  isIdealTime: boolean;
  jigheadWeight: string;
  siliconeColor: string;
  justification: string;
  spotName: string;
  waveHeight: number;
  moonIllumination: number;
}

export const getMoonIllumination = (date: Date): number => {
  const referenceDate = new Date(2000, 0, 6, 18, 14, 0);
  const synodicMonth = 29.53058867;
  const diff = (date.getTime() - referenceDate.getTime()) / (1000 * 60 * 60 * 24);
  const phase = (diff % synodicMonth) / synodicMonth;
  return Math.round(((1 - Math.cos(2 * Math.PI * phase)) / 2) * 100);
};

export const kmhToBeaufort = (kmh: number): number => {
  if (kmh < 1) return 0;
  if (kmh < 6) return 1;
  if (kmh < 12) return 2;
  if (kmh < 20) return 3;
  if (kmh < 29) return 4;
  if (kmh < 39) return 5;
  if (kmh < 50) return 6;
  if (kmh < 62) return 7;
  if (kmh < 75) return 8;
  if (kmh < 89) return 9;
  if (kmh < 103) return 10;
  if (kmh < 118) return 11;
  return 12;
};

export const getWindDirectionText = (degree: number): string => {
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round(degree / 45) % 8;
  return directions[index];
};

export const analyzeAjing = (
  windSpeedKmh: number,
  windDirection: number,
  pressure: number,
  currentTimeStr: string,
  sunsetTimeStr: string,
  waveHeight: number,
  spotId: SpotId = 'megaro'
): AjingAnalysis => {
  const beaufort = kmhToBeaufort(windSpeedKmh);
  const currentTime = parseISO(currentTimeStr);
  const sunsetTime = parseISO(sunsetTimeStr);
  const moonIllumination = getMoonIllumination(currentTime);
  
  let score = 5;
  let recommendation = "";
  let spotName = "";
  let justification = "";

  // Wind Sectors (Διορθωμένα για ακρίβεια)
  const isNorth = windDirection >= 337.5 || windDirection < 22.5;
  const isNE = windDirection >= 22.5 && windDirection < 67.5;
  const isNW = windDirection >= 292.5 && windDirection < 337.5;
  const isSouth = windDirection >= 157.5 && windDirection < 202.5;
  const isSW = windDirection >= 202.5 && windDirection < 247.5;
  const isSE = windDirection >= 112.5 && windDirection < 157.5;
  
  const isStrictNorthSector = isNorth || isNE; // Αποκλείει τον Βαρδάρη
  const isSouthSector = isSouth || isSW || isSE;

  const idealInterval = {
    start: subHours(sunsetTime, 2),
    end: addHours(sunsetTime, 2)
  };
  const isIdealTime = isWithinInterval(currentTime, idealInterval);
  const isNight = isAfter(currentTime, sunsetTime);

  // Spot Specific Logic
  switch (spotId) {
    case 'nautical_club':
      spotName = "Ναυτικός Όμιλος (Φάρος)";
      if (beaufort < 2) {
        score = 10;
        recommendation = "Κορυφαία επιλογή. Τα ρεύματα εδώ αρκούν ακόμα και με άπνοια.";
      } else if (isSouthSector && beaufort > 3) {
        score = 4;
        recommendation = "Δύσκολο σημείο. Έντονος κυματισμός και ρεύμα από τον Νοτιά.";
      } else {
        score = 7;
        recommendation = "Καλή επιλογή για βαθιά νερά.";
      }
      break;

    case 'megaro':
      spotName = "Μέγαρο Μουσικής";
      if (isNW && beaufort <= 3) {
        score = 10;
        recommendation = "Ιδανικό! Το κτίριο προστατεύει από τον Βαρδάρη (NW).";
      } else if (isStrictNorthSector && beaufort > 3) {
        score = 3;
        recommendation = "Πολύς Βοριάς. Χτυπάει κάθετα, αναζητήστε υπήνεμα σημεία.";
      } else {
        score = 6;
        recommendation = "Σταθερό σημείο για Ajing.";
      }
      break;

    case 'umbrellas':
      spotName = "Ομπρέλες";
      score = 6; // Base score για τη μέρα
      if (isIdealTime || isNight) {
        score += 2; // Bonus για το σκοτάδι/σούρουπο
      }
      if (beaufort <= 2) {
        score += 2;
        recommendation = "Ιδανικές συνθήκες για ρηχά νερά.";
      } else if (beaufort > 3) {
        score = 2; // Αυστηρή ποινή για τα ρηχά
        recommendation = "Αποφύγετε το σημείο. Πολύς αέρας για τόσο ρηχά νερά.";
      } else {
          recommendation = "Προσοχή στην παρουσίαση λόγω ελαφρού κυματισμού.";
      }

      // Wave logic for umbrellas
      if (waveHeight > 0.3) {
        score = 2;
        recommendation = "Αδύνατη η παρουσίαση ελαφριού τεχνητού λόγω κυματισμού.";
      }
      break;
  }

  // Pressure Bonus
  if (pressure >= 1010 && pressure <= 1015) score += 1;

  // Moon Logic
  if (isNight && moonIllumination > 85) {
    score -= 2;
    justification += "(Ποινή Score λόγω Πανσελήνου: Τα ψάρια σκορπάνε) ";
  }

  // Jighead Weight Logic
  let jigheadWeight = "";
  if (waveHeight > 0.3) {
    jigheadWeight = "2.0g - 3.0g";
  } else {
    let baseWeight = 1.5;
    if (beaufort < 2) baseWeight = 0.8;
    else if (beaufort <= 3) baseWeight = 1.5;
    else baseWeight = 2.5;

    // Nautical Club always +0.5g
    if (spotId === 'nautical_club') baseWeight += 0.5;

    if (baseWeight < 1.0) jigheadWeight = "0.5g - 1.0g";
    else if (baseWeight < 2.0) jigheadWeight = "1.2g - 2.0g";
    else jigheadWeight = "2.0g - 3.0g (ή Caro/Sinker)";
  }

  // Silicone Color Logic (Διορθωμένη θολότητα)
  let siliconeColor = "";
  const isTurbid = isSouthSector && beaufort >= 3; // Η πραγματική αιτία της θολούρας
  
  if (isTurbid) {
    siliconeColor = "Chartreuse, Orange (Θολά νερά λόγω κυματισμού)";
  } else if (isNight) {
    siliconeColor = "Glow, UV Keimura, Solid Pink";
  } else {
    siliconeColor = "Natural colors (Sardine, Clear)";
  }

  // Final Clamp
  score = Math.min(10, Math.max(1, score));

  return {
    score,
    recommendation,
    beaufort,
    windDirectionText: getWindDirectionText(windDirection),
    isIdealTime,
    jigheadWeight,
    siliconeColor,
    justification: justification + recommendation,
    spotName,
    waveHeight,
    moonIllumination
  };
};

export const fetchWeatherData = async (): Promise<WeatherData> => {
  const weatherUrl = "https://api.open-meteo.com/v1/forecast?latitude=40.61&longitude=22.95&current=temperature_2m,wind_speed_10m,wind_direction_10m,surface_pressure&hourly=wind_speed_10m,wind_direction_10m,surface_pressure&daily=sunset,sunrise&timezone=Europe%2FAthens";
  const marineUrl = "https://marine-api.open-meteo.com/v1/marine?latitude=40.61&longitude=22.95&hourly=wave_height&timezone=Europe%2FAthens";
  
  try {
    const [weatherRes, marineRes] = await Promise.all([
      fetch(weatherUrl),
      fetch(marineUrl)
    ]);

    if (!weatherRes.ok || !marineRes.ok) throw new Error('Network response was not ok');
    
    const weatherData = await weatherRes.json();
    const marineData = await marineRes.json();

    // Find current wave height (closest to current time)
    const currentTimeStr = weatherData.current.time;
    const hourlyIndex = marineData.hourly.time.indexOf(currentTimeStr);
    const currentWaveHeight = hourlyIndex !== -1 ? marineData.hourly.wave_height[hourlyIndex] : (marineData.hourly.wave_height[0] || 0);

    return {
      isMock: false,
      current: {
        temp: weatherData.current.temperature_2m,
        windSpeed: weatherData.current.wind_speed_10m,
        windDirection: weatherData.current.wind_direction_10m,
        pressure: weatherData.current.surface_pressure,
        time: weatherData.current.time,
        waveHeight: currentWaveHeight,
      },
      daily: {
        sunrise: weatherData.daily.sunrise,
        sunset: weatherData.daily.sunset,
        time: weatherData.daily.time,
      },
      hourly: {
        time: weatherData.hourly.time,
        windSpeed: weatherData.hourly.wind_speed_10m,
        windDirection: weatherData.hourly.wind_direction_10m,
        pressure: weatherData.hourly.surface_pressure,
        waveHeight: marineData.hourly.wave_height,
      }
    };
  } catch (error) {
    console.warn("Weather API failed, using mock data:", error);
    const today = new Date();
    const dailyTime = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      return d.toISOString().split('T')[0];
    });
    const dailySunset = dailyTime.map(t => `${t}T20:00:00`);
    const dailySunrise = dailyTime.map(t => `${t}T07:00:00`);
    return {
      isMock: true,
      current: {
        temp: 18,
        windSpeed: 15,
        windDirection: 315,
        pressure: 1012,
        time: new Date().toISOString(),
        waveHeight: 0.2,
      },
      daily: {
        sunrise: dailySunrise,
        sunset: dailySunset,
        time: dailyTime,
      },
      hourly: {
        time: Array.from({ length: 168 }, (_, i) => {
          const d = new Date(today);
          d.setHours(i);
          return d.toISOString();
        }),
        windSpeed: Array(168).fill(15),
        windDirection: Array(168).fill(315),
        pressure: Array(168).fill(1012),
        waveHeight: Array(168).fill(0.2),
      }
    };
  }
};
