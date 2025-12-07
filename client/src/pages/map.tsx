import { useState, useEffect, useCallback } from "react";
import { MapContainer, TileLayer, Rectangle, Popup, useMap, useMapEvents } from "react-leaflet";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { BottomNav } from "@/components/bottom-nav";
import { MapPin, User, Clock, Grid3X3 } from "lucide-react";
import type { TileWithOwner } from "@shared/schema";
import "leaflet/dist/leaflet.css";

const GRID_SIZE = 0.001;
const TILE_AREA_KM2 = 0.01;

function getTileBounds(tileId: string): [[number, number], [number, number]] {
  const [xStr, yStr] = tileId.split("_");
  const x = parseInt(xStr);
  const y = parseInt(yStr);
  
  const minLng = x * GRID_SIZE - 180;
  const maxLng = (x + 1) * GRID_SIZE - 180;
  const minLat = y * GRID_SIZE - 90;
  const maxLat = (y + 1) * GRID_SIZE - 90;
  
  return [[minLat, minLng], [maxLat, maxLng]];
}

function TileOverlay({ 
  tile, 
  currentUserId,
  onClick 
}: { 
  tile: TileWithOwner; 
  currentUserId: string | undefined;
  onClick: () => void;
}) {
  const bounds = getTileBounds(tile.id);
  const isOwned = !!tile.ownership;
  const isMine = tile.ownership?.ownerId === currentUserId;
  
  let color = "rgba(100, 100, 100, 0.3)";
  let borderColor = "rgba(100, 100, 100, 0.5)";
  
  if (isOwned) {
    if (isMine) {
      color = "rgba(34, 197, 94, 0.4)";
      borderColor = "rgba(34, 197, 94, 0.8)";
    } else {
      color = "rgba(239, 68, 68, 0.4)";
      borderColor = "rgba(239, 68, 68, 0.8)";
    }
  }

  return (
    <Rectangle
      bounds={bounds}
      pathOptions={{
        color: borderColor,
        fillColor: color,
        fillOpacity: 0.6,
        weight: 1,
      }}
      eventHandlers={{ click: onClick }}
    />
  );
}

function MapEventHandler({ onBoundsChange }: { onBoundsChange: (bounds: { lat: number; lng: number; radiusKm: number }) => void }) {
  const map = useMapEvents({
    moveend: () => {
      const center = map.getCenter();
      const bounds = map.getBounds();
      const ne = bounds.getNorthEast();
      const sw = bounds.getSouthWest();
      
      const latDiff = ne.lat - sw.lat;
      const lngDiff = ne.lng - sw.lng;
      const radiusKm = Math.max(latDiff, lngDiff) * 111 / 2;
      
      onBoundsChange({
        lat: center.lat,
        lng: center.lng,
        radiusKm: Math.min(radiusKm, 5),
      });
    },
  });
  
  return null;
}

function CenterOnUser({ position }: { position: [number, number] | null }) {
  const map = useMap();
  
  useEffect(() => {
    if (position) {
      map.setView(position, 15);
    }
  }, [position, map]);
  
  return null;
}

export default function TerritoryMap() {
  const { user, token } = useAuth();
  const [userPosition, setUserPosition] = useState<[number, number] | null>(null);
  const [mapBounds, setMapBounds] = useState({ lat: 40.7128, lng: -74.006, radiusKm: 2 });
  const [selectedTile, setSelectedTile] = useState<TileWithOwner | null>(null);

  useEffect(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserPosition([position.coords.latitude, position.coords.longitude]);
          setMapBounds({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            radiusKm: 2,
          });
        },
        () => {
          setUserPosition([40.7128, -74.006]);
        }
      );
    }
  }, []);

  const { data: territoryData, isLoading } = useQuery<{ tiles: TileWithOwner[] }>({
    queryKey: ["/api/territory/around", mapBounds.lat, mapBounds.lng, mapBounds.radiusKm],
    queryFn: async () => {
      const res = await fetch(
        `/api/territory/around?lat=${mapBounds.lat}&lng=${mapBounds.lng}&radiusKm=${mapBounds.radiusKm}`,
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      if (!res.ok) throw new Error("Failed to fetch territory");
      return res.json();
    },
    enabled: !!mapBounds,
    staleTime: 30000,
  });

  const { data: summaryData } = useQuery<{ stats: { totalTilesOwned: number; totalAreaKm2: number } }>({
    queryKey: ["/api/territory/my"],
    enabled: !!token,
  });

  const handleBoundsChange = useCallback((bounds: { lat: number; lng: number; radiusKm: number }) => {
    setMapBounds(bounds);
  }, []);

  const tiles = territoryData?.tiles || [];
  const myTiles = tiles.filter(t => t.ownership?.ownerId === user?.id).length;
  const otherTiles = tiles.filter(t => t.ownership && t.ownership.ownerId !== user?.id).length;

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="h-[calc(100vh-10rem)] relative">
        <MapContainer
          center={userPosition || [40.7128, -74.006]}
          zoom={15}
          style={{ height: "100%", width: "100%" }}
          zoomControl={false}
        >
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />
          <CenterOnUser position={userPosition} />
          <MapEventHandler onBoundsChange={handleBoundsChange} />
          
          {tiles.map((tile) => (
            <TileOverlay
              key={tile.id}
              tile={tile}
              currentUserId={user?.id}
              onClick={() => setSelectedTile(tile)}
            />
          ))}
          
          {selectedTile && (
            <Popup
              position={[selectedTile.centerLat, selectedTile.centerLng]}
              onClose={() => setSelectedTile(null)}
            >
              <div className="p-1 min-w-[150px]">
                {selectedTile.ownership ? (
                  <>
                    <div className="flex items-center gap-2 mb-2">
                      <User className="w-4 h-4" />
                      <span className="font-medium">{selectedTile.ownership.owner?.name || "Unknown"}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-gray-600">
                      <Clock className="w-3 h-3" />
                      <span>
                        {new Date(selectedTile.ownership.capturedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-gray-600 mt-1">
                      <Grid3X3 className="w-3 h-3" />
                      <span>{TILE_AREA_KM2} km²</span>
                    </div>
                  </>
                ) : (
                  <div className="text-gray-500">Unclaimed territory</div>
                )}
              </div>
            </Popup>
          )}
        </MapContainer>

        <div className="absolute top-4 left-4 z-[1000]">
          <Card className="bg-background/90 backdrop-blur-md border-border">
            <CardContent className="p-3">
              <div className="flex items-center gap-4 text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-sm bg-primary" />
                  <span>You ({myTiles})</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-sm bg-destructive" />
                  <span>Others ({otherTiles})</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-sm bg-muted" />
                  <span>Unclaimed</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {isLoading && (
          <div className="absolute top-4 right-4 z-[1000]">
            <Badge variant="secondary" className="animate-pulse">
              Loading tiles...
            </Badge>
          </div>
        )}
      </div>

      <div className="px-6 py-4">
        <Card className="bg-card border-card-border">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <MapPin className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium">Your Territory</p>
                  <p className="text-xs text-muted-foreground">
                    {summaryData?.stats?.totalTilesOwned || 0} tiles captured
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold tabular-nums" data-testid="text-total-area">
                  {(summaryData?.stats?.totalAreaKm2 || 0).toFixed(2)}
                </p>
                <p className="text-xs text-muted-foreground">km² total</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <BottomNav />
    </div>
  );
}
