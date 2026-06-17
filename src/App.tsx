import React, { useEffect, useState } from 'react';
import { Trophy, RefreshCw, Activity, CheckCircle, Target, MinusCircle, Flame, Clock } from 'lucide-react';
import { format, parseISO } from 'date-fns';

export default function App() {
  const [data, setData] = useState<any>(null);
  const [liveData, setLiveData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());
  
  const [authError, setAuthError] = useState(false);
  const [customToken, setCustomToken] = useState(localStorage.getItem('dacopa_token') || '');

  const saveToken = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('dacopa_token', customToken);
    setAuthError(false);
    fetchData();
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('dacopa_token');
      const cleanToken = token ? token.replace(/[^\x20-\x7E]/g, '') : null;
      const headers = cleanToken ? { 'Authorization': cleanToken.startsWith('Bearer') ? cleanToken : `Bearer ${cleanToken}` } : undefined;

      const [res, liveRes, dashboardRes] = await Promise.all([
        fetch('/api/leaderboard', { headers }),
        fetch('/api/live', { headers }),
        fetch('/api/dashboard', { headers })
      ]);
      
      const safeJson = async (r: Response) => {
        try {
          return await r.json();
        } catch {
          return { error: 'Parse Error', authError: r.status === 401 || r.status === 403 };
        }
      };
      
      const json = await safeJson(res);
      const liveJson = await safeJson(liveRes);
      const dashboardJson = await safeJson(dashboardRes);
      
      if (res.status === 401 || liveRes.status === 401 || dashboardRes.status === 401 || json.authError || liveJson.authError || dashboardJson.authError) {
        setAuthError(true);
      } else {
        setAuthError(false);
      }

      setData(json);
      setLiveData({
         ...liveJson,
         dashboardValues: dashboardJson
      });
      setLastRefreshed(new Date());
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 60000); // 1 min refresh
    return () => clearInterval(interval);
  }, []);

  if (!data || !liveData) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-200">
        <RefreshCw className="w-8 h-8 animate-spin text-emerald-500 mb-4" />
        <p className="text-xl">Loading Da Copa 2026...</p>
      </div>
    );
  }

  const standings = liveData.liveStandings || liveData.standings || liveData.finalizedStandings || data.standings || [];
  
  // Find matches safely from anywhere in the responses
  let liveMatches: any[] = [];
  let finishedMatches: any[] = [];

  const extractMatches = (obj: any): any[] => {
    if (!obj) return [];
    if (Array.isArray(obj)) return obj;
    let matches: any[] = [];
    if (obj.liveMatches && Array.isArray(obj.liveMatches)) matches = matches.concat(obj.liveMatches);
    if (obj.matches && Array.isArray(obj.matches)) matches = matches.concat(obj.matches);
    if (obj.data && Array.isArray(obj.data)) matches = matches.concat(obj.data);
    if (obj.data && obj.data.matches && Array.isArray(obj.data.matches)) matches = matches.concat(obj.data.matches);
    if (obj.dashboard && obj.dashboard.matches && Array.isArray(obj.dashboard.matches)) matches = matches.concat(obj.dashboard.matches);
    return matches;
  };

  const possibleMatches = [
    ...extractMatches(liveData),
    ...extractMatches(liveData.dashboardValues),
    ...extractMatches(data)
  ];

  // Some may just be embedded deeply
  const searchValuesForMatches = (obj: any) => {
    let found: any[] = [];
    if (!obj || typeof obj !== 'object') return [];
    for (const key in obj) {
      if (Array.isArray(obj[key])) {
        if (obj[key].length > 0 && (obj[key][0].homeTeamName || obj[key][0].homeTeam || obj[key][0].awayTeam)) {
          found = found.concat(obj[key]);
        }
      } else if (typeof obj[key] === 'object') {
        found = found.concat(searchValuesForMatches(obj[key]));
      }
    }
    return found;
  };

  const deepMatches = searchValuesForMatches(liveData.dashboardValues || {});
  const deduplicatedMatches = Array.from(new Map([...possibleMatches, ...deepMatches].filter(m => m && (m.homeTeamName || m.homeTeam?.name)).map(m => [m.id || m.matchId || m.homeTeamName, m])).values());

  const isLive = (m: any) => m.status === 'LIVE' || m.status === 'IN_PLAY' || m.status === 'IN_PROGRESS' || m.live || m.matchMinute;
  
  if (liveMatches.length === 0) {
    liveMatches = deduplicatedMatches.filter(m => isLive(m));
  }
  
  finishedMatches = deduplicatedMatches.filter(m => m.status === 'FINISHED' || m.status === 'COMPLETED');
  
  // Normalize match structure for the UI
  liveMatches = liveMatches.map((m: any) => ({
    matchId: m.id || m.matchId || Math.random().toString(),
    homeTeamName: m.homeTeamName || m.homeTeam?.name || m.homeTeam,
    awayTeamName: m.awayTeamName || m.awayTeam?.name || m.awayTeam,
    homeScore: m.homeScore ?? m.homeTeam?.score ?? m.homeTeamScore ?? 0,
    awayScore: m.awayScore ?? m.awayTeam?.score ?? m.awayTeamScore ?? 0,
    matchMinute: m.matchMinute || m.minute || '',
  }));
  
  finishedMatches = finishedMatches.map((m: any) => ({
    matchId: m.id || m.matchId || Math.random().toString(),
    homeTeamName: m.homeTeamName || m.homeTeam?.name || m.homeTeam,
    awayTeamName: m.awayTeamName || m.awayTeam?.name || m.awayTeam,
    homeScore: m.homeScore ?? m.homeTeam?.score ?? m.homeTeamScore ?? 0,
    awayScore: m.awayScore ?? m.awayTeam?.score ?? m.awayTeamScore ?? 0,
  }));

  return (
    <div className="min-h-screen bg-slate-950 text-slate-300 font-sans selection:bg-emerald-500/30">
      {/* Header */}
      <header className="bg-slate-900 border-b border-slate-800 sticky text-slate-100 top-0 z-10 shadow-md">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Trophy className="w-6 h-6 text-emerald-400" />
            <h1 className="text-xl font-bold tracking-tight">Copa 2026 Leaderboard</h1>
          </div>
          <div className="flex items-center gap-4 text-sm text-slate-400">
            <span className="hidden sm:inline">Last updated: {format(lastRefreshed, 'HH:mm:ss')}</span>
            <button 
              onClick={fetchData}
              disabled={loading}
              className="p-2 hover:bg-slate-800 rounded-full transition-colors disabled:opacity-50"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 md:px-6 py-8">
        {authError && (
          <div className="mb-6 p-5 bg-slate-900 border border-rose-500/50 rounded-xl shadow-sm">
            <div className="flex items-start md:items-center gap-3 flex-col md:flex-row justify-between">
              <div className="flex items-center gap-3 text-rose-400">
                <Activity className="w-5 h-5 shrink-0" />
                <span><strong>API Token Inválido ou Expirado</strong></span>
              </div>
            </div>
            <form onSubmit={saveToken} className="mt-4 flex gap-3 flex-col sm:flex-row">
              <input 
                type="text" 
                value={customToken}
                onChange={(e) => setCustomToken(e.target.value)}
                placeholder="Insira o seu User Token da Da Copa..."
                className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-4 py-2 text-sm text-slate-200 focus:outline-none focus:border-emerald-500 transition-colors"
                required
              />
              <button 
                type="submit" 
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-medium px-6 py-2 rounded-lg transition-colors text-sm"
              >
                Salvar Token
              </button>
            </form>
          </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Main Leaderboard Table */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
              <div className="px-6 py-4 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
                <h2 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
                  <Flame className="w-5 h-5 text-orange-500" />
                  Standings
                </h2>
                <span className="text-xs font-medium px-2.5 py-1 bg-emerald-500/10 text-emerald-400 rounded-full">
                  {standings.length} Players
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-900/80 border-b border-slate-800 text-slate-400 uppercase tracking-wider text-xs">
                      <th className="px-6 py-4 font-medium">Rank</th>
                      <th className="px-6 py-4 font-medium">Player</th>
                      <th className="px-6 py-4 font-medium text-right text-emerald-400">Points</th>
                      <th className="px-6 py-4 font-medium text-center" title="Exact Scores (75pts)">Exact</th>
                      <th className="px-6 py-4 font-medium text-center" title="Correct Winner (30pts)">Winner</th>
                      <th className="px-6 py-4 font-medium text-center" title="Total Predictions">Pred.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/50">
                    {standings.map((row: any) => {
                      const trend = row.prevPosition ? row.prevPosition - row.rank : 0;
                      return (
                        <tr key={row.user.id} className="hover:bg-slate-800/30 transition-colors group">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className={`w-6 h-6 flex items-center justify-center rounded-full text-xs font-bold ${row.rank === 1 ? 'bg-yellow-500/20 text-yellow-400' : row.rank === 2 ? 'bg-slate-400/20 text-slate-300' : row.rank === 3 ? 'bg-amber-600/20 text-amber-500' : 'bg-slate-800 text-slate-400'}`}>
                                {row.rank}
                              </span>
                              {trend > 0 ? (
                                <span className="text-xs text-emerald-500 font-bold" title={`Up ${trend}`}>&#9650;</span>
                              ) : trend < 0 ? (
                                <span className="text-xs text-rose-500 font-bold" title={`Down ${Math.abs(trend)}`}>&#9660;</span>
                              ) : (
                                <span className="text-xs text-slate-600 block w-2"></span>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex flex-col">
                              <span className="font-semibold text-slate-200 group-hover:text-emerald-400 transition-colors">{row.user.displayName}</span>
                              <span className="text-xs text-slate-500">@{row.user.handle}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right font-bold text-lg text-emerald-400">
                            {row.totalPoints}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center text-slate-400">
                            {row.exactScoreCount}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center text-slate-400">
                            {row.correctWinnerCount}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center text-slate-400">
                            {row.predictionsCount}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            
            {/* Live Matches */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
                <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-rose-500 animate-pulse" />
                  Live Matches
                </h2>
                {liveMatches.length > 0 && (
                  <span className="flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-2 w-2 rounded-full bg-rose-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                  </span>
                )}
              </div>
              <div className="p-2 space-y-2">
                {liveMatches.length === 0 ? (
                  <div className="p-6 text-center text-slate-500 text-sm">
                    <Clock className="w-8 h-8 opacity-20 mx-auto mb-2" />
                    <p>No matches currently in play.</p>
                  </div>
                ) : (
                  liveMatches.map((match: any) => (
                    <div key={match.matchId} className="bg-slate-950 rounded-lg p-4 border border-rose-900/30">
                      <div className="flex justify-between items-center text-xs text-rose-500 font-medium mb-3">
                        <span className="animate-pulse">{match.matchMinute ? `${match.matchMinute}'` : 'In Play'}</span>
                        <span>LIVE</span>
                      </div>
                      <div className="space-y-3">
                        <div className="flex justify-between items-center">
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-semibold text-slate-200">{match.homeTeamName}</span>
                          </div>
                          <span className="text-lg font-bold text-slate-100 bg-slate-800 px-3 py-1 rounded">{match.homeScore}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-semibold text-slate-200">{match.awayTeamName}</span>
                          </div>
                          <span className="text-lg font-bold text-slate-100 bg-slate-800 px-3 py-1 rounded">{match.awayScore}</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Finished Matches (Recent 3) */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-slate-800 bg-slate-900/50">
                <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-slate-400" />
                  Recent Results
                </h2>
              </div>
              <div className="p-2 space-y-2">
                {finishedMatches.slice().reverse().slice(0, 4).map((match: any) => (
                  <div key={match.matchId} className="bg-slate-950/50 rounded-lg p-3 hover:bg-slate-800/30 transition-colors border border-transparent hover:border-slate-800">
                    <div className="flex justify-between items-center text-[10px] text-slate-500 font-medium mb-2 uppercase tracking-wider">
                      <span>{format(parseISO(match.scheduledAt), 'MMM dd - HH:mm')}</span>
                      <span>FT</span>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span className={`text-sm ${match.homeScore > match.awayScore ? 'font-bold text-slate-200' : 'text-slate-400'}`}>
                          {match.homeTeamName}
                        </span>
                        <span className={`text-sm ${match.homeScore > match.awayScore ? 'font-bold text-slate-200' : 'text-slate-500'}`}>
                          {match.homeScore}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className={`text-sm ${match.awayScore > match.homeScore ? 'font-bold text-slate-200' : 'text-slate-400'}`}>
                          {match.awayTeamName}
                        </span>
                        <span className={`text-sm ${match.awayScore > match.homeScore ? 'font-bold text-slate-200' : 'text-slate-500'}`}>
                          {match.awayScore}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>
      </main>
      
      <footer className="border-t border-slate-800 bg-slate-900 mt-12 py-8">
         <div className="max-w-7xl mx-auto px-4 md:px-6 text-center text-slate-500 text-sm flex flex-col items-center justify-center gap-2">
           <Trophy className="w-5 h-5 text-slate-700" />
           <p>Powered by Da Copa API</p>
         </div>
      </footer>
    </div>
  );
}
