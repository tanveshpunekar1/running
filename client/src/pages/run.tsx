import { useState, useEffect, useCallback, useRef } from "react";
import { useLocation } from "wouter";
import { MapContainer, TileLayer, Polyline, Circle, useMap } from "react-leaflet";
import { useAuth, useAuthenticatedFetch } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { BottomNav } from "@/components/bottom-nav";
import { 
  Play, 
  Pause, 
  Square, 
  MapPin, 
  Zap,
  Timer,
  Flame,
  Navigation
} from "lucide-react";
import "leaflet/dist/leaflet.css";

interface Position {
  lat: number;
  lng: number;
  timestamp: number;
}

type RunState = "idle" | "running" | "paused" | "finished";

function formatTime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return `${hrs.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

function calculateDistance(positions: Position[]): number {
  if (positions.length < 2) return 0;
  
  let total = 0;
  for (let i = 1; i < positions.length; i++) {
    const R = 6371;
    const dLat = ((positions[i].lat - positions[i - 1].lat) * Math.PI) / 180;
    const dLon = ((positions[i].lng - positions[i - 1].lng) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((positions[i - 1].lat * Math.PI) / 180) *
        Math.cos((positions[i].lat * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    total += R * c;
  }
  return total;
}

function calculatePace(distanceKm: number, seconds: number): string {
  if (distanceKm === 0 || seconds === 0) return "--:--";
  const paceMinPerKm = seconds / 60 / distanceKm;
  const mins = Math.floor(paceMinPerKm);
  const secs = Math.round((paceMinPerKm - mins) * 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function calculateCalories(distanceKm: number): number {
  return Math.round(distanceKm * 60);
}

function MapUpdater({ center }: { center: [number, number] | null }) {
  const map = useMap();
  
  useEffect(() => {
    if (center) {
      map.setView(center, 16);
    }
  }, [center, map]);
  
  return null;
}

const DEMO_PATH: [number, number][] = [
  [40.7128, -74.006],
  [40.7135, -74.0055],
  [40.7142, -74.005],
  [40.715, -74.0045],
  [40.7158, -74.004],
  [40.7165, -74.0035],
  [40.7172, -74.003],
  [40.718, -74.0025],
  [40.7187, -74.002],
  [40.7195, -74.0015],
  [40.72, -74.001],
  [40.7205, -74.0015],
  [40.721, -74.002],
  [40.7215, -74.0025],
  [40.722, -74.003],
];

export default function Run() {
  const [, setLocation] = useLocation();
  const { token } = useAuth();
  const authFetch = useAuthenticatedFetch();
  const { toast } = useToast();
  
  const [runState, setRunState] = useState<RunState>("idle");
  const [runId, setRunId] = useState<string | null>(null);
  const [positions, setPositions] = useState<Position[]>([]);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [gpsAvailable, setGpsAvailable] = useState(true);
  
  const watchIdRef = useRef<number | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const demoIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const demoIndexRef = useRef(0);
  const seqRef = useRef(0);

  const distance = calculateDistance(positions);
  const pace = calculatePace(distance, elapsedTime);
  const calories = calculateCalories(distance);
  const currentPosition = positions.length > 0 ? positions[positions.length - 1] : null;

  useEffect(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        () => setGpsAvailable(true),
        () => setGpsAvailable(false)
      );
    } else {
      setGpsAvailable(false);
    }
  }, []);

  const sendPoint = useCallback(async (lat: number, lng: number) => {
    if (!runId || !token) return;
    
    try {
      await authFetch(`/api/runs/${runId}/point`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lat, lng, timestamp: new Date().toISOString(), seq: seqRef.current++ }),
      });
    } catch (error) {
      console.error("Failed to send point:", error);
    }
  }, [runId, token, authFetch]);

  const startRun = async () => {
    try {
      const res = await authFetch("/api/runs/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      
      if (!res.ok) throw new Error("Failed to start run");
      
      const data = await res.json();
      setRunId(data.runId);
      setRunState("running");
      seqRef.current = 0;
      
      timerRef.current = setInterval(() => {
        setElapsedTime(prev => prev + 1);
      }, 1000);
      
      if (isDemoMode) {
        demoIndexRef.current = 0;
        const firstPos = DEMO_PATH[0];
        setPositions([{ lat: firstPos[0], lng: firstPos[1], timestamp: Date.now() }]);
        sendPoint(firstPos[0], firstPos[1]);
        
        demoIntervalRef.current = setInterval(() => {
          demoIndexRef.current++;
          if (demoIndexRef.current < DEMO_PATH.length) {
            const pos = DEMO_PATH[demoIndexRef.current];
            const newPos = { lat: pos[0], lng: pos[1], timestamp: Date.now() };
            setPositions(prev => [...prev, newPos]);
            sendPoint(pos[0], pos[1]);
          }
        }, 2000);
      } else {
        watchIdRef.current = navigator.geolocation.watchPosition(
          (position) => {
            const newPos = {
              lat: position.coords.latitude,
              lng: position.coords.longitude,
              timestamp: Date.now(),
            };
            setPositions(prev => [...prev, newPos]);
            sendPoint(newPos.lat, newPos.lng);
          },
          (error) => {
            console.error("GPS error:", error);
            toast({
              title: "GPS Error",
              description: "Unable to track location. Try demo mode.",
              variant: "destructive",
            });
          },
          { enableHighAccuracy: true, maximumAge: 1000, timeout: 10000 }
        );
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to start run",
        variant: "destructive",
      });
    }
  };

  const pauseRun = () => {
    setRunState("paused");
    if (timerRef.current) clearInterval(timerRef.current);
    if (demoIntervalRef.current) clearInterval(demoIntervalRef.current);
    if (watchIdRef.current) navigator.geolocation.clearWatch(watchIdRef.current);
  };

  const resumeRun = () => {
    setRunState("running");
    
    timerRef.current = setInterval(() => {
      setElapsedTime(prev => prev + 1);
    }, 1000);
    
    if (isDemoMode) {
      demoIntervalRef.current = setInterval(() => {
        demoIndexRef.current++;
        if (demoIndexRef.current < DEMO_PATH.length) {
          const pos = DEMO_PATH[demoIndexRef.current];
          const newPos = { lat: pos[0], lng: pos[1], timestamp: Date.now() };
          setPositions(prev => [...prev, newPos]);
          sendPoint(pos[0], pos[1]);
        }
      }, 2000);
    } else {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (position) => {
          const newPos = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            timestamp: Date.now(),
          };
          setPositions(prev => [...prev, newPos]);
          sendPoint(newPos.lat, newPos.lng);
        },
        (error) => console.error("GPS error:", error),
        { enableHighAccuracy: true, maximumAge: 1000, timeout: 10000 }
      );
    }
  };

  const finishRun = async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (demoIntervalRef.current) clearInterval(demoIntervalRef.current);
    if (watchIdRef.current) navigator.geolocation.clearWatch(watchIdRef.current);
    
    setRunState("finished");
    
    if (runId) {
      try {
        await authFetch(`/api/runs/${runId}/end`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        });
        
        toast({
          title: "Run Complete!",
          description: `You ran ${distance.toFixed(2)} km in ${formatTime(elapsedTime)}`,
        });
      } catch (error) {
        console.error("Failed to end run:", error);
      }
    }
  };

  const resetRun = () => {
    setRunState("idle");
    setRunId(null);
    setPositions([]);
    setElapsedTime(0);
    seqRef.current = 0;
    demoIndexRef.current = 0;
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (demoIntervalRef.current) clearInterval(demoIntervalRef.current);
      if (watchIdRef.current) navigator.geolocation.clearWatch(watchIdRef.current);
    };
  }, []);

  const mapCenter: [number, number] = currentPosition 
    ? [currentPosition.lat, currentPosition.lng] 
    : [40.7128, -74.006];

  const routeCoords: [number, number][] = positions.map(p => [p.lat, p.lng]);

  return (
    <div className="min-h-screen bg-background pb-24">
      {runState === "finished" ? (
        <div className="px-6 py-8">
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center mx-auto mb-4">
              <Zap className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-2xl font-bold mb-2">Run Complete!</h1>
            <p className="text-muted-foreground">Great job conquering the streets</p>
          </div>

          <Card className="bg-card border-card-border mb-6">
            <CardContent className="p-0">
              <div className="h-48 rounded-t-lg overflow-hidden">
                <MapContainer
                  center={mapCenter}
                  zoom={14}
                  style={{ height: "100%", width: "100%" }}
                  zoomControl={false}
                  attributionControl={false}
                >
                  <TileLayer
                    url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                  />
                  {routeCoords.length > 1 && (
                    <Polyline
                      positions={routeCoords}
                      pathOptions={{ color: "#22c55e", weight: 4 }}
                    />
                  )}
                </MapContainer>
              </div>
              <div className="grid grid-cols-3 divide-x divide-border p-4">
                <div className="text-center">
                  <p className="text-xs text-muted-foreground mb-1">Distance</p>
                  <p className="text-xl font-bold tabular-nums">{distance.toFixed(2)} km</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-muted-foreground mb-1">Duration</p>
                  <p className="text-xl font-bold tabular-nums">{formatTime(elapsedTime)}</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-muted-foreground mb-1">Pace</p>
                  <p className="text-xl font-bold tabular-nums">{pace}/km</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-3">
            <Button
              size="lg"
              className="w-full h-14 rounded-full"
              onClick={resetRun}
              data-testid="button-new-run"
            >
              <Play className="mr-2 w-5 h-5" />
              Start New Run
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="w-full h-14 rounded-full"
              onClick={() => setLocation("/home")}
              data-testid="button-go-home"
            >
              Back to Home
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="px-6 py-6">
            <div className="text-center mb-6">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">
                {runState === "idle" ? "Ready to Run" : runState === "paused" ? "Paused" : "Running"}
              </p>
              <p className="text-6xl font-bold tabular-nums font-mono" data-testid="text-timer">
                {formatTime(elapsedTime)}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-6">
              <Card className="bg-card border-card-border">
                <CardContent className="p-3 text-center">
                  <MapPin className="w-4 h-4 text-primary mx-auto mb-1" />
                  <p className="text-lg font-bold tabular-nums" data-testid="text-distance">{distance.toFixed(2)}</p>
                  <p className="text-[10px] text-muted-foreground uppercase">KM</p>
                </CardContent>
              </Card>
              <Card className="bg-card border-card-border">
                <CardContent className="p-3 text-center">
                  <Flame className="w-4 h-4 text-chart-5 mx-auto mb-1" />
                  <p className="text-lg font-bold tabular-nums" data-testid="text-calories">{calories}</p>
                  <p className="text-[10px] text-muted-foreground uppercase">CAL</p>
                </CardContent>
              </Card>
              <Card className="bg-card border-card-border">
                <CardContent className="p-3 text-center">
                  <Timer className="w-4 h-4 text-chart-4 mx-auto mb-1" />
                  <p className="text-lg font-bold tabular-nums" data-testid="text-pace">{pace}</p>
                  <p className="text-[10px] text-muted-foreground uppercase">/KM</p>
                </CardContent>
              </Card>
            </div>
          </div>

          <div className="h-64 relative">
            <MapContainer
              center={mapCenter}
              zoom={15}
              style={{ height: "100%", width: "100%" }}
              zoomControl={false}
              attributionControl={false}
            >
              <TileLayer
                url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
              />
              <MapUpdater center={currentPosition ? [currentPosition.lat, currentPosition.lng] : null} />
              {currentPosition && (
                <Circle
                  center={[currentPosition.lat, currentPosition.lng]}
                  radius={15}
                  pathOptions={{ color: "#22c55e", fillColor: "#22c55e", fillOpacity: 0.8 }}
                />
              )}
              {routeCoords.length > 1 && (
                <Polyline
                  positions={routeCoords}
                  pathOptions={{ color: "#22c55e", weight: 4 }}
                />
              )}
            </MapContainer>
            
            {runState === "idle" && (
              <div className="absolute bottom-4 left-4 z-[1000]">
                <Badge 
                  variant={isDemoMode ? "default" : "secondary"}
                  className="cursor-pointer"
                  onClick={() => setIsDemoMode(!isDemoMode)}
                  data-testid="button-demo-toggle"
                >
                  <Navigation className="w-3 h-3 mr-1" />
                  {isDemoMode ? "Demo Mode" : gpsAvailable ? "GPS Mode" : "No GPS"}
                </Badge>
              </div>
            )}
          </div>

          <div className="px-6 py-6">
            {runState === "idle" ? (
              <Button
                size="lg"
                className="w-full h-16 rounded-full text-lg"
                style={{ boxShadow: "var(--neon-glow)" }}
                onClick={startRun}
                data-testid="button-start"
              >
                <Play className="mr-2 w-6 h-6" />
                Start Run
              </Button>
            ) : runState === "running" ? (
              <div className="flex gap-4">
                <Button
                  size="lg"
                  variant="secondary"
                  className="flex-1 h-16 rounded-full text-lg"
                  onClick={pauseRun}
                  data-testid="button-pause"
                >
                  <Pause className="mr-2 w-6 h-6" />
                  Pause
                </Button>
                <Button
                  size="lg"
                  variant="destructive"
                  className="flex-1 h-16 rounded-full text-lg"
                  onClick={finishRun}
                  data-testid="button-finish"
                >
                  <Square className="mr-2 w-6 h-6" />
                  Finish
                </Button>
              </div>
            ) : (
              <div className="flex gap-4">
                <Button
                  size="lg"
                  className="flex-1 h-16 rounded-full text-lg"
                  onClick={resumeRun}
                  data-testid="button-resume"
                >
                  <Play className="mr-2 w-6 h-6" />
                  Resume
                </Button>
                <Button
                  size="lg"
                  variant="destructive"
                  className="flex-1 h-16 rounded-full text-lg"
                  onClick={finishRun}
                  data-testid="button-finish"
                >
                  <Square className="mr-2 w-6 h-6" />
                  Finish
                </Button>
              </div>
            )}
          </div>
        </>
      )}

      <BottomNav />
    </div>
  );
}
