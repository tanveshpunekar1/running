import { useAuth } from "@/lib/auth-context";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { BottomNav } from "@/components/bottom-nav";
import { useLocation } from "wouter";
import { 
  MapPin, 
  TrendingUp, 
  Grid3X3, 
  LogOut, 
  Calendar,
  Clock,
  Route
} from "lucide-react";
import type { UserStats, Run } from "@shared/schema";

function StatCard({ 
  label, 
  value, 
  unit, 
  icon: Icon 
}: { 
  label: string; 
  value: string | number; 
  unit?: string; 
  icon: React.ElementType;
}) {
  return (
    <Card className="bg-card border-card-border">
      <CardContent className="p-4 text-center">
        <Icon className="w-5 h-5 text-primary mx-auto mb-2" />
        <p className="text-2xl font-bold tabular-nums">{value}</p>
        {unit && <p className="text-xs text-muted-foreground">{unit}</p>}
        <p className="text-xs text-muted-foreground mt-1">{label}</p>
      </CardContent>
    </Card>
  );
}

function RunHistoryItem({ run }: { run: Run }) {
  const date = new Date(run.startTime);
  const formattedDate = date.toLocaleDateString("en-US", { 
    month: "short", 
    day: "numeric" 
  });
  const formattedTime = date.toLocaleTimeString("en-US", { 
    hour: "numeric", 
    minute: "2-digit" 
  });
  
  const durationMins = Math.round((run.totalDurationSec || 0) / 60);
  
  return (
    <div className="flex items-center gap-4 py-4">
      <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
        <Route className="w-5 h-5 text-primary" />
      </div>
      
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="font-medium">{(run.totalDistanceKm || 0).toFixed(2)} km</p>
          {run.avgPace && (
            <span className="text-xs text-muted-foreground">@ {run.avgPace}/km</span>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Calendar className="w-3 h-3" />
          <span>{formattedDate}</span>
          <Clock className="w-3 h-3 ml-2" />
          <span>{formattedTime}</span>
        </div>
      </div>
      
      <div className="text-right">
        <p className="text-sm font-medium tabular-nums">{durationMins} min</p>
        <p className="text-xs text-muted-foreground">{run.calories || 0} cal</p>
      </div>
    </div>
  );
}

export default function Profile() {
  const { user, logout } = useAuth();
  const [, setLocation] = useLocation();

  const { data: statsData, isLoading: statsLoading } = useQuery<{ stats: UserStats }>({
    queryKey: ["/api/territory/summary"],
  });

  const { data: runsData, isLoading: runsLoading } = useQuery<{ runs: Run[] }>({
    queryKey: ["/api/runs/my"],
  });

  const handleLogout = () => {
    logout();
    setLocation("/");
  };

  const stats = statsData?.stats;
  const runs = runsData?.runs || [];
  const recentRuns = runs.slice(0, 5);

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="px-6 py-6">
        <div className="flex items-center gap-4 mb-8">
          <Avatar className="w-16 h-16">
            <AvatarFallback className="bg-primary text-primary-foreground text-xl">
              {user?.name?.slice(0, 2).toUpperCase() || "??"}
            </AvatarFallback>
          </Avatar>
          
          <div className="flex-1">
            <h1 className="text-xl font-bold" data-testid="text-username">{user?.name}</h1>
            <p className="text-sm text-muted-foreground">{user?.email}</p>
            <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
              <MapPin className="w-3 h-3" />
              <span>{user?.city}, {user?.country}</span>
            </div>
          </div>
        </div>

        <div className="mb-8">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">
            Your Stats
          </h2>
          
          <div className="grid grid-cols-3 gap-3">
            {statsLoading ? (
              <>
                <Skeleton className="h-28" />
                <Skeleton className="h-28" />
                <Skeleton className="h-28" />
              </>
            ) : (
              <>
                <StatCard 
                  label="Total Distance" 
                  value={(stats?.totalDistanceKm || 0).toFixed(1)} 
                  unit="km"
                  icon={TrendingUp}
                />
                <StatCard 
                  label="Tiles Owned" 
                  value={stats?.totalTilesOwned || 0} 
                  icon={Grid3X3}
                />
                <StatCard 
                  label="Territory" 
                  value={(stats?.totalAreaKm2 || 0).toFixed(2)} 
                  unit="km²"
                  icon={MapPin}
                />
              </>
            )}
          </div>
        </div>

        <div className="mb-8">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">
            Recent Runs
          </h2>
          
          <Card className="bg-card border-card-border">
            <CardContent className="p-0 divide-y divide-border">
              {runsLoading ? (
                <div className="p-4 space-y-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center gap-4">
                      <Skeleton className="w-12 h-12 rounded-lg" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-3 w-32" />
                      </div>
                      <div className="space-y-2">
                        <Skeleton className="h-4 w-12" />
                        <Skeleton className="h-3 w-8" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : recentRuns.length > 0 ? (
                <div className="px-4">
                  {recentRuns.map((run) => (
                    <RunHistoryItem key={run.id} run={run} />
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center text-muted-foreground">
                  <Route className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p>No runs yet</p>
                  <p className="text-sm">Start your first run to see history</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Button
          variant="outline"
          size="lg"
          className="w-full h-12 rounded-full text-destructive hover:text-destructive"
          onClick={handleLogout}
          data-testid="button-logout"
        >
          <LogOut className="mr-2 w-4 h-4" />
          Logout
        </Button>
      </div>

      <BottomNav />
    </div>
  );
}
