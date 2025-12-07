import { useAuth } from "@/lib/auth-context";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Link } from "wouter";
import { 
  Play, 
  MapPin, 
  Trophy, 
  TrendingUp, 
  Flame,
  Target,
  ChevronRight
} from "lucide-react";
import { BottomNav } from "@/components/bottom-nav";
import type { LeaderboardEntry, UserStats, Run, Competition } from "@shared/schema";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 18) return "Good Afternoon";
  return "Good Evening";
}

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
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-muted-foreground mb-2">
          <Icon className="w-4 h-4" />
          <span className="text-xs font-medium uppercase tracking-wider">{label}</span>
        </div>
        <div className="flex items-baseline gap-1">
          <span className="text-2xl font-bold tabular-nums">{value}</span>
          {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
        </div>
      </CardContent>
    </Card>
  );
}

function ComparisonCard({ todayKm, yesterdayKm, todayCal, yesterdayCal }: {
  todayKm: number;
  yesterdayKm: number;
  todayCal: number;
  yesterdayCal: number;
}) {
  const distanceDiff = todayKm - yesterdayKm;
  const calDiff = todayCal - yesterdayCal;

  return (
    <Card className="bg-card border-card-border overflow-hidden">
      <CardContent className="p-0">
        <div className="grid grid-cols-2 divide-x divide-border">
          <div className="p-4">
            <div className="text-xs text-muted-foreground mb-1">Yesterday</div>
            <div className="text-lg font-semibold tabular-nums">{yesterdayKm.toFixed(1)} km</div>
            <div className="text-sm text-muted-foreground">{yesterdayCal} cal</div>
          </div>
          <div className="p-4 bg-primary/5">
            <div className="text-xs text-primary mb-1 font-medium">Today</div>
            <div className="text-lg font-semibold tabular-nums">{todayKm.toFixed(1)} km</div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">{todayCal} cal</span>
              {distanceDiff !== 0 && (
                <Badge 
                  variant={distanceDiff > 0 ? "default" : "secondary"}
                  className="text-[10px] px-1.5"
                >
                  {distanceDiff > 0 ? "+" : ""}{distanceDiff.toFixed(1)}
                </Badge>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ChallengeCard({ 
  title, 
  target, 
  current, 
  unit 
}: { 
  title: string; 
  target: number; 
  current: number; 
  unit: string;
}) {
  const progress = Math.min((current / target) * 100, 100);
  
  return (
    <Card className="bg-card border-card-border">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-chart-4/20 flex items-center justify-center">
              <Target className="w-4 h-4 text-chart-4" />
            </div>
            <span className="font-medium text-sm">{title}</span>
          </div>
          <Badge variant="outline" className="text-xs">Monthly</Badge>
        </div>
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Progress</span>
            <span className="font-semibold tabular-nums">{current.toFixed(1)} / {target} {unit}</span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div 
              className="h-full bg-primary rounded-full transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function LeaderPreview({ entries }: { entries: LeaderboardEntry[] }) {
  if (!entries.length) return null;

  return (
    <Card className="bg-card border-card-border">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-chart-4" />
            <span className="font-medium text-sm">Local Leaders</span>
          </div>
          <Link href="/leaderboard">
            <button className="text-xs text-muted-foreground flex items-center gap-1" data-testid="link-leaderboard">
              View all <ChevronRight className="w-3 h-3" />
            </button>
          </Link>
        </div>
        <div className="space-y-3">
          {entries.slice(0, 3).map((entry, index) => (
            <div key={entry.userId} className="flex items-center gap-3">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                index === 0 ? "bg-chart-4 text-background" :
                index === 1 ? "bg-muted-foreground/30" :
                "bg-muted"
              }`}>
                {entry.rank}
              </div>
              <Avatar className="w-8 h-8">
                <AvatarFallback className="bg-primary/10 text-primary text-xs">
                  {entry.name.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{entry.name}</p>
                <p className="text-xs text-muted-foreground">{entry.totalTilesOwned} tiles</p>
              </div>
              <span className="text-xs text-muted-foreground tabular-nums">
                {entry.totalAreaKm2.toFixed(2)} km²
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function Home() {
  const { user, token } = useAuth();

  const { data: stats, isLoading: statsLoading } = useQuery<{ stats: UserStats }>({
    queryKey: ["/api/territory/summary"],
    enabled: !!token,
  });

  const { data: leaderboard } = useQuery<{ entries: LeaderboardEntry[] }>({
    queryKey: ["/api/leaderboards/local"],
    enabled: !!token,
  });

  const { data: runsData } = useQuery<{ runs: Run[] }>({
    queryKey: ["/api/runs/my"],
    enabled: !!token,
  });

  const { data: competition } = useQuery<{ competition: Competition | null; entries: number }>({
    queryKey: ["/api/competition/current"],
    enabled: !!token,
  });

  const todayRuns = runsData?.runs?.filter(r => {
    const runDate = new Date(r.startTime);
    const today = new Date();
    return runDate.toDateString() === today.toDateString();
  }) || [];

  const yesterdayRuns = runsData?.runs?.filter(r => {
    const runDate = new Date(r.startTime);
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return runDate.toDateString() === yesterday.toDateString();
  }) || [];

  const todayKm = todayRuns.reduce((sum, r) => sum + (r.totalDistanceKm || 0), 0);
  const todayCal = todayRuns.reduce((sum, r) => sum + (r.calories || 0), 0);
  const yesterdayKm = yesterdayRuns.reduce((sum, r) => sum + (r.totalDistanceKm || 0), 0);
  const yesterdayCal = yesterdayRuns.reduce((sum, r) => sum + (r.calories || 0), 0);

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="px-6 py-6">
        <div className="mb-6">
          <p className="text-muted-foreground text-sm">{getGreeting()}</p>
          <h1 className="text-2xl font-bold" data-testid="text-greeting">
            {user?.name || "Runner"}
          </h1>
        </div>

        <ComparisonCard 
          todayKm={todayKm}
          yesterdayKm={yesterdayKm}
          todayCal={todayCal}
          yesterdayCal={yesterdayCal}
        />

        <div className="grid grid-cols-3 gap-3 mt-4">
          {statsLoading ? (
            <>
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </>
          ) : (
            <>
              <StatCard 
                label="Distance" 
                value={(stats?.stats?.totalDistanceKm || 0).toFixed(1)} 
                unit="km"
                icon={TrendingUp}
              />
              <StatCard 
                label="Tiles" 
                value={stats?.stats?.totalTilesOwned || 0} 
                icon={MapPin}
              />
              <StatCard 
                label="Area" 
                value={(stats?.stats?.totalAreaKm2 || 0).toFixed(2)} 
                unit="km²"
                icon={Flame}
              />
            </>
          )}
        </div>

        <div className="mt-6">
          <ChallengeCard 
            title="Monthly 30KM"
            target={30}
            current={stats?.stats?.totalDistanceKm || 0}
            unit="km"
          />
        </div>

        <div className="mt-6">
          <LeaderPreview entries={leaderboard?.entries || []} />
        </div>

        <div className="mt-8">
          <Link href="/run">
            <Button 
              size="lg" 
              className="w-full h-14 text-base font-semibold rounded-full"
              style={{ boxShadow: "var(--neon-glow)" }}
              data-testid="button-start-run"
            >
              <Play className="mr-2 w-5 h-5" />
              Start Run
            </Button>
          </Link>
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
