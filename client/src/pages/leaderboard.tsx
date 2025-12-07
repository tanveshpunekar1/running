import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { BottomNav } from "@/components/bottom-nav";
import { Trophy, Globe, MapPin, Calendar, TrendingUp } from "lucide-react";
import type { LeaderboardEntry } from "@shared/schema";

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-yellow-400 to-yellow-600 flex items-center justify-center">
        <Trophy className="w-4 h-4 text-yellow-900" />
      </div>
    );
  }
  if (rank === 2) {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-gray-300 to-gray-400 flex items-center justify-center">
        <span className="text-sm font-bold text-gray-700">2</span>
      </div>
    );
  }
  if (rank === 3) {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-600 to-amber-700 flex items-center justify-center">
        <span className="text-sm font-bold text-amber-100">3</span>
      </div>
    );
  }
  return (
    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
      <span className="text-sm font-medium">{rank}</span>
    </div>
  );
}

function LeaderboardRow({ entry, currentUserId }: { entry: LeaderboardEntry; currentUserId?: string }) {
  const isCurrentUser = entry.userId === currentUserId;
  
  return (
    <div 
      className={`flex items-center gap-4 p-4 ${isCurrentUser ? "bg-primary/5 rounded-lg" : ""}`}
      data-testid={`leaderboard-row-${entry.rank}`}
    >
      <RankBadge rank={entry.rank} />
      
      <Avatar className="w-10 h-10">
        <AvatarFallback className={`${isCurrentUser ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
          {entry.name.slice(0, 2).toUpperCase()}
        </AvatarFallback>
      </Avatar>
      
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className={`font-medium truncate ${isCurrentUser ? "text-primary" : ""}`}>
            {entry.name}
          </p>
          {isCurrentUser && (
            <span className="text-[10px] bg-primary text-primary-foreground px-1.5 py-0.5 rounded">YOU</span>
          )}
        </div>
        <p className="text-xs text-muted-foreground">{entry.city}</p>
      </div>
      
      <div className="text-right">
        <p className="text-sm font-semibold tabular-nums">{entry.totalTilesOwned} tiles</p>
        <p className="text-xs text-muted-foreground tabular-nums">{entry.totalAreaKm2.toFixed(2)} km²</p>
      </div>
    </div>
  );
}

function LeaderboardSkeleton() {
  return (
    <div className="space-y-2">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="flex items-center gap-4 p-4">
          <Skeleton className="w-8 h-8 rounded-full" />
          <Skeleton className="w-10 h-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-16" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-3 w-12" />
          </div>
        </div>
      ))}
    </div>
  );
}

function TopThree({ entries }: { entries: LeaderboardEntry[] }) {
  if (entries.length < 3) return null;
  
  const [first, second, third] = entries;
  
  return (
    <div className="flex items-end justify-center gap-4 py-6">
      <div className="flex flex-col items-center">
        <Avatar className="w-14 h-14 mb-2 ring-2 ring-gray-400">
          <AvatarFallback className="bg-gray-200 text-gray-700">
            {second.name.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <p className="text-sm font-medium truncate max-w-[80px]">{second.name}</p>
        <p className="text-xs text-muted-foreground">{second.totalTilesOwned} tiles</p>
        <div className="mt-2 w-16 h-16 bg-gray-300 rounded-t-lg flex items-center justify-center">
          <span className="text-2xl font-bold text-gray-600">2</span>
        </div>
      </div>
      
      <div className="flex flex-col items-center">
        <div className="relative">
          <Avatar className="w-16 h-16 mb-2 ring-4 ring-yellow-400">
            <AvatarFallback className="bg-yellow-100 text-yellow-700">
              {first.name.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <Trophy className="absolute -top-2 -right-2 w-6 h-6 text-yellow-500" />
        </div>
        <p className="text-sm font-medium truncate max-w-[80px]">{first.name}</p>
        <p className="text-xs text-muted-foreground">{first.totalTilesOwned} tiles</p>
        <div className="mt-2 w-16 h-24 bg-yellow-400 rounded-t-lg flex items-center justify-center">
          <span className="text-2xl font-bold text-yellow-800">1</span>
        </div>
      </div>
      
      <div className="flex flex-col items-center">
        <Avatar className="w-14 h-14 mb-2 ring-2 ring-amber-600">
          <AvatarFallback className="bg-amber-100 text-amber-700">
            {third.name.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <p className="text-sm font-medium truncate max-w-[80px]">{third.name}</p>
        <p className="text-xs text-muted-foreground">{third.totalTilesOwned} tiles</p>
        <div className="mt-2 w-16 h-12 bg-amber-600 rounded-t-lg flex items-center justify-center">
          <span className="text-2xl font-bold text-amber-100">3</span>
        </div>
      </div>
    </div>
  );
}

export default function Leaderboard() {
  const { user, token } = useAuth();
  const [activeTab, setActiveTab] = useState("global");

  const { data: globalData, isLoading: globalLoading } = useQuery<{ entries: LeaderboardEntry[] }>({
    queryKey: ["/api/leaderboards/global"],
    enabled: !!token,
  });

  const { data: localData, isLoading: localLoading } = useQuery<{ entries: LeaderboardEntry[] }>({
    queryKey: ["/api/leaderboards/local"],
    enabled: !!token,
  });

  const { data: competitionData, isLoading: competitionLoading } = useQuery<{ entries: LeaderboardEntry[] }>({
    queryKey: ["/api/leaderboards/competition"],
    enabled: !!token,
  });

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="px-6 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">Leaderboard</h1>
          <p className="text-muted-foreground text-sm">See how you rank against other runners</p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="w-full grid grid-cols-3 mb-6">
            <TabsTrigger value="global" className="flex items-center gap-2" data-testid="tab-global">
              <Globe className="w-4 h-4" />
              Global
            </TabsTrigger>
            <TabsTrigger value="local" className="flex items-center gap-2" data-testid="tab-local">
              <MapPin className="w-4 h-4" />
              Local
            </TabsTrigger>
            <TabsTrigger value="monthly" className="flex items-center gap-2" data-testid="tab-monthly">
              <Calendar className="w-4 h-4" />
              Monthly
            </TabsTrigger>
          </TabsList>

          <TabsContent value="global" className="mt-0">
            {globalLoading ? (
              <LeaderboardSkeleton />
            ) : (
              <>
                {globalData?.entries && globalData.entries.length >= 3 && (
                  <TopThree entries={globalData.entries} />
                )}
                <Card className="bg-card border-card-border">
                  <CardContent className="p-0 divide-y divide-border">
                    {globalData?.entries?.slice(3).map((entry) => (
                      <LeaderboardRow 
                        key={entry.userId} 
                        entry={entry} 
                        currentUserId={user?.id}
                      />
                    ))}
                    {(!globalData?.entries || globalData.entries.length === 0) && (
                      <div className="p-8 text-center text-muted-foreground">
                        <TrendingUp className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p>No rankings yet</p>
                        <p className="text-sm">Start running to claim your spot!</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>

          <TabsContent value="local" className="mt-0">
            {localLoading ? (
              <LeaderboardSkeleton />
            ) : (
              <>
                {localData?.entries && localData.entries.length >= 3 && (
                  <TopThree entries={localData.entries} />
                )}
                <Card className="bg-card border-card-border">
                  <CardContent className="p-0 divide-y divide-border">
                    {localData?.entries?.slice(3).map((entry) => (
                      <LeaderboardRow 
                        key={entry.userId} 
                        entry={entry} 
                        currentUserId={user?.id}
                      />
                    ))}
                    {(!localData?.entries || localData.entries.length === 0) && (
                      <div className="p-8 text-center text-muted-foreground">
                        <MapPin className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p>No local rankings</p>
                        <p className="text-sm">Be the first in {user?.city}!</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>

          <TabsContent value="monthly" className="mt-0">
            {competitionLoading ? (
              <LeaderboardSkeleton />
            ) : (
              <>
                {competitionData?.entries && competitionData.entries.length >= 3 && (
                  <TopThree entries={competitionData.entries} />
                )}
                <Card className="bg-card border-card-border">
                  <CardContent className="p-0 divide-y divide-border">
                    {competitionData?.entries?.slice(3).map((entry) => (
                      <LeaderboardRow 
                        key={entry.userId} 
                        entry={entry} 
                        currentUserId={user?.id}
                      />
                    ))}
                    {(!competitionData?.entries || competitionData.entries.length === 0) && (
                      <div className="p-8 text-center text-muted-foreground">
                        <Calendar className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p>No competition active</p>
                        <p className="text-sm">Check back next month!</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <BottomNav />
    </div>
  );
}
