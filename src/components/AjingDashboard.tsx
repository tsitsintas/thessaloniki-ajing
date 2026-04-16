import { useEffect, useState } from 'react';
import { 
  Wind, 
  MapPin, 
  Sunset, 
  Gauge, 
  TrendingUp, 
  AlertCircle, 
  CheckCircle2,
  Calendar,
  Waves
} from 'lucide-react';
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from '@/components/ui/card';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  fetchWeatherData, 
  analyzeAjing, 
  WeatherData, 
  AjingAnalysis, 
  SpotId,
  kmhToBeaufort,
  getWindDirectionText
} from '@/src/lib/weather';
import { format, parseISO } from 'date-fns';
import { el } from 'date-fns/locale';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from 'recharts';

export default function AjingDashboard() {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [analyses, setAnalyses] = useState<Record<SpotId, AjingAnalysis> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeSpot, setActiveSpot] = useState<SpotId>('megaro');

  useEffect(() => {
    async function loadData() {
      try {
        const data = await fetchWeatherData();
        setWeather(data);
        
        const spots: SpotId[] = ['nautical_club', 'megaro', 'umbrellas'];
        const spotAnalyses = spots.reduce((acc, spotId) => {
          acc[spotId] = analyzeAjing(
            data.current.windSpeed,
            data.current.windDirection,
            data.current.pressure,
            data.current.time,
            data.daily.sunset[0],
            data.current.waveHeight,
            spotId
          );
          return acc;
        }, {} as Record<SpotId, AjingAnalysis>);

        setAnalyses(spotAnalyses);
      } catch (err) {
        setError('Αποτυχία φόρτωσης δεδομένων καιρού.');
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
    const interval = setInterval(loadData, 1000 * 60 * 15);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="p-4 md:p-8 space-y-6 max-w-7xl mx-auto">
        <div className="flex justify-between items-center">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-6 w-32" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!weather || !analyses) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-4 text-center">
        <AlertCircle className="w-12 h-12 text-destructive mb-4" />
        <h2 className="text-2xl font-bold mb-2">Σφάλμα</h2>
        <p className="text-muted-foreground">Δεν ήταν δυνατή η φόρτωση των δεδομένων.</p>
      </div>
    );
  }

  const currentAnalysis = analyses[activeSpot];

  const getScoreColor = (score: number) => {
    if (score >= 8) return 'text-green-500';
    if (score >= 5) return 'text-blue-500';
    return 'text-orange-500';
  };

  const forecastData = weather.daily.time.map((time, index) => {
    const sunset = weather.daily.sunset[index];
    const sunsetHour = parseISO(sunset).getHours();
    const hourlyIndex = weather.hourly.time.findIndex(t => t.startsWith(time) && parseISO(t).getHours() === sunsetHour);
    
    const windSpeed = weather.hourly.windSpeed[hourlyIndex] || 0;
    const windDir = weather.hourly.windDirection[hourlyIndex] || 0;
    const pressure = weather.hourly.pressure[hourlyIndex] || 0;
    const waveHeight = weather.hourly.waveHeight[hourlyIndex] || 0;
    
    const dailyAnalysis = analyzeAjing(
      windSpeed,
      windDir,
      pressure,
      sunset,
      sunset,
      waveHeight,
      activeSpot
    );

    return {
      date: time,
      sunset: format(parseISO(sunset), 'HH:mm'),
      wind: `${windSpeed.toFixed(1)} km/h (${kmhToBeaufort(windSpeed)} Bft)`,
      dir: getWindDirectionText(windDir),
      pressure: `${pressure.toFixed(0)} hPa`,
      score: dailyAnalysis.score,
      recommendation: dailyAnalysis.recommendation
    };
  });

  const hourlyForecastData = weather.hourly.time.slice(0, 24).map((time, index) => {
    const windSpeed = weather.hourly.windSpeed[index];
    const windDir = weather.hourly.windDirection[index];
    const pressure = weather.hourly.pressure[index];
    const waveHeight = weather.hourly.waveHeight[index];
    const dayIndex = weather.daily.time.findIndex(d => time.startsWith(d));
    const sunset = weather.daily.sunset[dayIndex] || weather.daily.sunset[0];

    const hourAnalysis = analyzeAjing(
      windSpeed,
      windDir,
      pressure,
      time,
      sunset,
      waveHeight,
      activeSpot
    );

    return {
      time: format(parseISO(time), 'HH:mm'),
      wind: `${kmhToBeaufort(windSpeed)} Bft`,
      dir: getWindDirectionText(windDir),
      wave: `${waveHeight.toFixed(1)}m`,
      score: hourAnalysis.score,
      recommendation: hourAnalysis.recommendation,
      jighead: hourAnalysis.jigheadWeight,
      color: hourAnalysis.siliconeColor,
      justification: hourAnalysis.justification
    };
  });

  return (
    <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto animate-in fade-in duration-700">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b pb-6 relative">
        {weather.isMock && (
          <div className="absolute -top-4 left-0 right-0 flex justify-center">
            <Badge className="bg-amber-500 hover:bg-amber-600 text-white border-none animate-pulse">
              Offline Mode — Demo Data
            </Badge>
          </div>
        )}
        <div>
          <h1 className="text-4xl font-black tracking-tighter text-slate-900 uppercase">
            Thessaloniki <span className="text-blue-600">Ajing</span> Forecast
          </h1>
          <div className="flex flex-wrap gap-2 mt-3">
            {(['nautical_club', 'megaro', 'umbrellas'] as SpotId[]).map((id) => (
              <button
                key={id}
                onClick={() => setActiveSpot(id)}
                className={`px-4 py-2 rounded-full text-xs font-bold transition-all border-2 ${
                  activeSpot === id 
                    ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-200 scale-105' 
                    : 'bg-white border-slate-200 text-slate-500 hover:border-blue-300'
                }`}
              >
                {id === 'nautical_club' ? 'Ναυτικός Όμιλος' : id === 'megaro' ? 'Μέγαρο Μουσικής' : 'Ομπρέλες'}
                <span className={`ml-2 px-1.5 py-0.5 rounded-md text-[10px] ${
                  analyses[id].score >= 8 ? 'bg-green-100 text-green-700' : 
                  analyses[id].score >= 5 ? 'bg-blue-100 text-blue-700' : 'bg-orange-100 text-orange-700'
                }`}>
                  {analyses[id].score}/10
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="text-right">
          <Badge variant="outline" className="text-xs font-mono">
            Τελευταία ενημέρωση: {format(parseISO(weather.current.time), 'HH:mm', { locale: el })}
          </Badge>
        </div>
      </header>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Score Card */}
        <Card className="lg:col-span-1 border-2 border-slate-100 shadow-xl shadow-slate-200/50 overflow-hidden bg-gradient-to-br from-white to-slate-50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
              <TrendingUp className="w-4 h-4" /> {currentAnalysis.spotName} Score
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center py-6">
            <div className={`text-8xl font-black tabular-nums ${getScoreColor(currentAnalysis.score)}`}>
              {currentAnalysis.score}<span className="text-2xl text-slate-300">/10</span>
            </div>
            <div className="mt-4 text-center">
              <p className="font-bold text-slate-800 text-lg leading-tight">
                {currentAnalysis.score >= 8 ? 'Εξαιρετικές Συνθήκες!' : currentAnalysis.score >= 5 ? 'Καλά για Ψάρεμα' : 'Δύσκολες Συνθήκες'}
              </p>
              <p className="text-sm text-slate-500 mt-1">
                {currentAnalysis.isIdealTime ? 'Ιδανική ώρα (Sunset Window)' : 'Εκτός ιδανικού χρονικού παραθύρου'}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Current Status Card */}
        <Card className="lg:col-span-2 border-2 border-slate-100 shadow-xl shadow-slate-200/50">
          <CardHeader>
            <CardTitle className="text-sm font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
              <Waves className="w-4 h-4" /> Current Conditions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-400 uppercase">Αέρας</p>
                <div className="flex items-center gap-2">
                  <Wind className="w-5 h-5 text-blue-500" />
                  <span className="text-xl font-bold">{weather.current.windSpeed} <span className="text-sm font-normal text-slate-400">km/h</span></span>
                </div>
                <p className="text-xs text-slate-500">{currentAnalysis.beaufort} Beaufort</p>
              </div>
              
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-400 uppercase">Κατεύθυνση</p>
                <div className="flex items-center gap-2">
                  <div 
                    className="w-5 h-5 flex items-center justify-center transition-transform duration-500"
                    style={{ transform: `rotate(${weather.current.windDirection}deg)` }}
                  >
                    <TrendingUp className="w-5 h-5 text-blue-500" />
                  </div>
                  <span className="text-xl font-bold">{weather.current.windDirection}°</span>
                </div>
                <p className="text-xs text-slate-500">{currentAnalysis.windDirectionText}</p>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-400 uppercase">Πίεση</p>
                <div className="flex items-center gap-2">
                  <Gauge className="w-5 h-5 text-blue-500" />
                  <span className="text-xl font-bold">{weather.current.pressure} <span className="text-sm font-normal text-slate-400">hPa</span></span>
                </div>
                <p className="text-xs text-slate-500">Επιφάνεια</p>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-400 uppercase">Δύση Ηλίου</p>
                <div className="flex items-center gap-2">
                  <Sunset className="w-5 h-5 text-orange-500" />
                  <span className="text-xl font-bold">{format(parseISO(weather.daily.sunset[0]), 'HH:mm')}</span>
                </div>
                <p className="text-xs text-slate-500">Sunset</p>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-400 uppercase">Κύμα</p>
                <div className="flex items-center gap-2">
                  <Waves className="w-5 h-5 text-blue-400" />
                  <span className="text-xl font-bold">{weather.current.waveHeight.toFixed(1)} <span className="text-sm font-normal text-slate-400">m</span></span>
                </div>
                <p className="text-xs text-slate-500">Wave Height</p>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-400 uppercase">Σελήνη</p>
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full bg-slate-200 flex items-center justify-center overflow-hidden relative">
                    <div 
                      className="absolute inset-0 bg-yellow-200 transition-all duration-1000"
                      style={{ width: `${currentAnalysis.moonIllumination}%` }}
                    />
                  </div>
                  <span className="text-xl font-bold">{currentAnalysis.moonIllumination}%</span>
                </div>
                <p className="text-xs text-slate-500">Illumination</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Gear & Colors Advice */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-l-8 border-l-blue-600 shadow-lg">
          <CardContent className="flex items-start gap-4 py-6">
            <div className="bg-blue-50 p-3 rounded-full">
              <MapPin className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400 mb-1">Spot Recommendation</h3>
              <p className="text-xl font-bold text-slate-800 leading-tight">
                {currentAnalysis.recommendation}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-8 border-l-orange-500 shadow-lg">
          <CardContent className="flex items-start gap-4 py-6">
            <div className="bg-orange-50 p-3 rounded-full">
              <CheckCircle2 className="w-6 h-6 text-orange-500" />
            </div>
            <div className="grid grid-cols-2 gap-4 w-full">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400 mb-1">Jighead Advice</h3>
                <p className="text-lg font-bold text-slate-800">{currentAnalysis.jigheadWeight}</p>
              </div>
              <div>
                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400 mb-1">Silicone Colors</h3>
                <p className="text-lg font-bold text-slate-800">{currentAnalysis.siliconeColor}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Hourly Analysis */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-blue-600" /> Σημερινή Ωριαία Ανάλυση (Επόμενες 24 Ώρες)
          </h2>
          <Badge variant="secondary" className="text-[10px] uppercase tracking-tighter">Scroll Horizontal →</Badge>
        </div>
        <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide snap-x">
          {hourlyForecastData.map((hour, i) => (
            <Card key={i} className="min-w-[280px] flex-shrink-0 snap-start border-2 border-slate-100 hover:border-blue-200 transition-colors shadow-md">
              <CardHeader className="pb-2 border-b bg-slate-50/50">
                <div className="flex justify-between items-center">
                  <span className="text-lg font-black text-slate-900">{hour.time}</span>
                  <Badge className={`${hour.score >= 8 ? 'bg-green-500' : hour.score >= 5 ? 'bg-blue-500' : 'bg-orange-500'} text-white border-none`}>
                    {hour.score}/10
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="pt-4 space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400 font-bold uppercase text-[10px]">Αέρας / Κύμα</span>
                  <span className="font-bold">{hour.wind} {hour.dir} / {hour.wave}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400 font-bold uppercase text-[10px]">Jighead</span>
                  <span className="font-bold text-blue-600">{hour.jighead}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400 font-bold uppercase text-[10px]">Χρώμα</span>
                  <span className="font-bold text-slate-700">{hour.color}</span>
                </div>
                <div className="pt-2 border-t">
                  <p className="text-[11px] text-slate-500 italic leading-tight">
                    {hour.justification}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Weekly Forecast */}
      <Card className="border-2 border-slate-100 shadow-xl shadow-slate-200/50 overflow-hidden">
        <CardHeader className="bg-slate-50/50 border-b">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <Calendar className="w-5 h-5 text-blue-600" /> Weekly Sunset Forecast
              </CardTitle>
              <CardDescription>Πρόβλεψη συνθηκών κατά την ώρα του σουρούπου</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/50 hover:bg-slate-50/50">
                <TableHead className="w-[150px] font-bold">Ημερομηνία</TableHead>
                <TableHead className="font-bold">Δύση</TableHead>
                <TableHead className="font-bold">Αέρας (Sunset)</TableHead>
                <TableHead className="font-bold">Πίεση</TableHead>
                <TableHead className="font-bold">Score</TableHead>
                <TableHead className="font-bold">Πρόταση</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {forecastData.map((day, i) => (
                <TableRow key={day.date} className={i === 0 ? 'bg-blue-50/30' : ''}>
                  <TableCell className="font-medium">
                    {format(parseISO(day.date), 'EEEE d MMM', { locale: el })}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1 text-orange-600 font-medium">
                      <Sunset className="w-3 h-3" /> {day.sunset}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-bold">{day.wind}</span>
                      <span className="text-xs text-slate-500">{day.dir}</span>
                    </div>
                  </TableCell>
                  <TableCell>{day.pressure}</TableCell>
                  <TableCell>
                    <Badge 
                      className={`${day.score >= 8 ? 'bg-green-500' : day.score >= 5 ? 'bg-blue-500' : 'bg-orange-500'} text-white border-none`}
                    >
                      {day.score}/10
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-[300px] text-sm text-slate-600 italic">
                    {day.recommendation}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Footer / Disclaimer */}
      <footer className="text-center py-8 text-slate-400 text-xs space-y-2">
        <p>© {new Date().getFullYear()} Thessaloniki Ajing Forecast — Built for Light Game Enthusiasts</p>
        <p>Data provided by Open-Meteo API. Fishing is unpredictable, always prioritize safety.</p>
      </footer>
    </div>
  );
}
