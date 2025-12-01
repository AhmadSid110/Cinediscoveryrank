import React, { useState, useEffect } from 'react';
import { 
  Home, Search, Library, User, Settings, Film, Tv, Star, 
  X, LogOut, Check, Plus, AlertCircle, Loader, 
  Sparkles, LogIn, Filter, FileSearch, ArrowRight, Zap
} from 'lucide-react';
import { analyzeUserQuery } from './services/geminiService';
import { getTrending, discoverMedia, searchMedia } from './services/tmdbService';
import { DetailView } from './components/DetailView';
import { SettingsModal } from './components/SettingsModal';
import { MediaCard } from './components/MediaCard';

// ==========================================
// MOCK DATA (Fallback)
// ==========================================
const TMDB_BASE_URL = "https://api.themoviedb.org/3";
const IMAGE_BASE_URL = "https://image.tmdb.org/t/p/w500";

const MOCK_DATA_MIXED: any[] = [
  { id: 1, title: "Inception", vote_average: 8.8, release_date: "2010-07-15", media_type: 'movie', genre_ids: [28, 878, 12], overview: "Cobb, a skilled thief who commits corporate espionage by infiltrating the subconscious." },
  { id: 2, name: "Rick and Morty", vote_average: 8.7, first_air_date: "2013-12-02", media_type: 'tv', genre_ids: [16, 35, 10765], overview: "Rick is a mentally-unbalanced but scientifically gifted old man who has recently reconnected with his family." },
  { id: 3, name: "Stranger Things", vote_average: 8.6, first_air_date: "2016-07-15", media_type: 'tv', genre_ids: [18, 9648, 10765], overview: "When a young boy vanishes, a small town uncovers a mystery." },
  { id: 4, name: "Breaking Bad", vote_average: 9.5, first_air_date: "2008-01-20", media_type: 'tv', genre_ids: [18], overview: "A high school chemistry teacher turned meth kingpin." },
];

function useSafeLocalStorage(key: string, initialValue: any) {
  const [storedValue, setStoredValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (e) { return initialValue; }
  });
  const setValue = (value: any) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      window.localStorage.setItem(key, JSON.stringify(valueToStore));
    } catch (e) {}
  };
  return [storedValue, setValue];
}

// ==========================================
// MAIN APP
// ==========================================

function MediaApp() {
  const [activeTab, setActiveTab] = useState('home'); 
  const [apiKeys, setApiKeys] = useSafeLocalStorage('app_api_keys_v9', { tmdb: '', omdb: '' });
  const [watchlist, setWatchlist] = useSafeLocalStorage('app_watchlist_v3', []);
  const [user, setUser] = useSafeLocalStorage('app_user_v1', null); 
  
  const [homeItems, setHomeItems] = useState<any[]>([]); // Start empty
  const [results, setResults] = useState<any[]>(MOCK_DATA_MIXED);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('Loading...');
  
  const [selectedMovie, setSelectedMovie] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [parsedFilter, setParsedFilter] = useState<string | null>(null); 
  const [showSettings, setShowSettings] = useState(false);

  // --- LIVE DATA FETCH FOR HOME ---
  useEffect(() => {
    const fetchHomeData = async () => {
      if (!apiKeys.tmdb) {
        setHomeItems(MOCK_DATA_MIXED);
        return;
      }
      try {
        const trending = await getTrending(apiKeys.tmdb);
        setHomeItems(trending.length > 0 ? trending : MOCK_DATA_MIXED);
      } catch (e) {
        console.error("Home fetch error:", e);
        setHomeItems(MOCK_DATA_MIXED);
      }
    };
    fetchHomeData();
  }, [apiKeys.tmdb]);

  // --- AUTH ---
  const handleGoogleSignIn = () => {
    setIsLoading(true);
    setTimeout(() => {
      setUser({ uid: 'demo-123', displayName: 'Demo User', email: 'user@gmail.com', photoURL: 'https://ui-avatars.com/api/?name=Demo+User&background=0D8ABC&color=fff' });
      setIsLoading(false);
    }, 800);
  };

  // --- SEARCH HANDLER ---
  const handleSearch = async (queryOverride: string | null = null) => {
    const queryToUse = queryOverride || searchQuery;
    if (!queryToUse.trim()) return;

    setIsLoading(true);
    setLoadingText('Thinking...');
    setResults([]);
    setParsedFilter(null);
    setActiveTab('search');

    try {
      // 1. Check for specific "Deep Search" pattern locally first (faster)
      // e.g. "Rick and Morty episode about pickle"
      const lower = queryToUse.toLowerCase();
      const deepPattern = lower.match(/(.*?)\s+episodes?\s+(?:with|about|featuring)\s+(.*)/i);
      
      if (deepPattern) {
         // Fallback to basic text search if no TMDB key for deep search
         if (!apiKeys.tmdb) {
           handleTextSearch(queryToUse);
           return;
         }
         
         const showName = deepPattern[1].replace(/\b(top|rated|best|watch)\b/g, '').trim();
         const contentQuery = deepPattern[2].trim();
         setParsedFilter(`Deep Analysis: "${showName}" episodes about "${contentQuery}"`);
         await handleDeepEpisodeSearch(showName, 10, contentQuery);
         return;
      }

      // 2. Use Gemini AI for Smart Filtering
      if (process.env.API_KEY || true) { // Always try AI analysis, fallback handles failure
         setLoadingText('AI Analyzing...');
         const aiResult = await analyzeUserQuery(queryToUse);
         
         if (aiResult.thoughtProcess && !aiResult.thoughtProcess.includes("unavailable")) {
            setParsedFilter(`AI Filter: ${aiResult.suggestedFilters.media_type === 'tv' ? 'TV Shows' : 'Movies'} • ${aiResult.thoughtProcess}`);
            
            // If explicit query text was extracted, do a text search
            if (aiResult.suggestedFilters.query && aiResult.suggestedFilters.query !== queryToUse) {
               await handleTextSearch(aiResult.suggestedFilters.query);
            } else {
               // Otherwise do a discovery search
               const items = await discoverMedia(apiKeys.tmdb, aiResult.suggestedFilters);
               setResults(items);
            }
            setIsLoading(false);
            return;
         }
      }

      // 3. Fallback to Simple Text Search
      setParsedFilter(`Searching: "${queryToUse}"`);
      await handleTextSearch(queryToUse);

    } catch (e) { 
      console.error(e); 
      setResults([]); 
    } finally { 
      setIsLoading(false); 
    }
  };

  // --- HELPERS ---
  const handleTextSearch = async (query: string) => {
    if (!apiKeys.tmdb) {
      setResults(MOCK_DATA_MIXED.filter(m => (m.title||m.name).toLowerCase().includes(query.toLowerCase())));
      return;
    }
    const items = await searchMedia(apiKeys.tmdb, query);
    setResults(items);
  };

  const handleDeepEpisodeSearch = async (showName: string, limit: number, contentKeyword: string) => {
    // This is a specialized function that requires iterating seasons
    // For brevity, we re-implement a robust version here or use the service if extended
    // Re-using logic from previous mock but utilizing fetch
    setLoadingText(`Scanning show "${showName}"...`);
    const searchRes = await fetch(`${TMDB_BASE_URL}/search/tv?api_key=${apiKeys.tmdb}&query=${encodeURIComponent(showName)}`);
    const searchData = await searchRes.json();
    if (!searchData.results?.[0]) { setResults([]); setIsLoading(false); return; }
    const show = searchData.results[0];

    const detailsRes = await fetch(`${TMDB_BASE_URL}/tv/${show.id}?api_key=${apiKeys.tmdb}`);
    const details = await detailsRes.json();

    setLoadingText(`Analyzing ${details.number_of_seasons} seasons...`);
    
    // Scan up to 10 seasons for performance
    const seasonsToScan = Math.min(details.number_of_seasons, 10);
    let allEpisodes: any[] = [];
    
    const promises = [];
    for (let i = 1; i <= seasonsToScan; i++) {
      promises.push(fetch(`${TMDB_BASE_URL}/tv/${show.id}/season/${i}?api_key=${apiKeys.tmdb}`).then(r => r.json()));
    }
    const seasons = await Promise.all(promises);
    seasons.forEach(s => { if(s.episodes) allEpisodes.push(...s.episodes); });

    const keyword = contentKeyword.toLowerCase();
    const filtered = allEpisodes.filter(ep => 
       (ep.overview && ep.overview.toLowerCase().includes(keyword)) || 
       (ep.name && ep.name.toLowerCase().includes(keyword))
    );

    setResults(filtered.slice(0, limit).map(e => ({
      ...e, 
      media_type: 'episode', 
      show_name: show.name, 
      poster_path: e.still_path || show.poster_path 
    })));
    setIsLoading(false);
  };

  const toggleWatchlist = (item: any) => {
    setWatchlist((prev: any[]) => {
      const exists = prev.find(i => i.id === item.id);
      return exists ? prev.filter(i => i.id !== item.id) : [...prev, item];
    });
  };

  // --- RENDERERS ---

  const renderHome = () => (
    <div className="pb-24 animate-in fade-in duration-500">
      <div className="sticky top-0 z-30 bg-background/80 backdrop-blur-md p-4 border-b border-white/5 flex justify-between items-center">
        <div className="flex items-center gap-2 text-primary">
          <Film className="fill-current" />
          <span className="font-bold text-xl text-white tracking-tight">CineMind AI</span>
        </div>
        <div className="flex items-center gap-2">
           {apiKeys.tmdb ? <span className="text-[10px] bg-green-500/10 text-green-400 px-2 py-1 rounded border border-green-500/20 font-medium">Online</span> : <button onClick={() => setShowSettings(true)} className="text-[10px] bg-amber-500/10 text-amber-400 px-2 py-1 rounded border border-amber-500/20 font-medium hover:bg-amber-500/20">Setup Key</button>}
        </div>
      </div>
      <div className="p-4 max-w-7xl mx-auto">
        <header className="mb-8 mt-2">
          <h1 className="text-3xl font-bold mb-2 text-white">{user ? `Welcome back, ${user.displayName.split(' ')[0]}` : 'Discover'}</h1>
          <p className="text-slate-400">Explore the universe of cinema and television.</p>
        </header>
        
        <div className="flex gap-3 overflow-x-auto pb-4 no-scrollbar mb-8">
          <PresetCard icon={<Star className="text-yellow-400" size={18}/>} title="Top Rated" subtitle="All Time" onClick={() => handleSearch("Top rated movies of all time")} />
          <PresetCard icon={<Zap className="text-blue-400" size={18}/>} title="Sci-Fi" subtitle="Popular" onClick={() => handleSearch("Best Science Fiction movies 2024")} />
          <PresetCard icon={<Tv className="text-purple-400" size={18}/>} title="TV Series" subtitle="Trending" onClick={() => handleSearch("Trending TV shows")} />
          <PresetCard icon={<Sparkles className="text-pink-400" size={18}/>} title="Hidden Gems" subtitle="Critically Acclaimed" onClick={() => handleSearch("Underrated critically acclaimed movies")} />
        </div>
        
        <h2 className="font-bold text-xl mb-4 text-white flex items-center gap-2"><ArrowRight className="text-primary" size={20}/> Trending Now</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {homeItems.length > 0 ? homeItems.map(item => <MediaCard key={item.id} item={item} onClick={setSelectedMovie} />) : <div className="col-span-full py-20 text-center text-slate-500">Connecting to TMDB...</div>}
        </div>
      </div>
    </div>
  );

  const renderSearch = () => (
    <div className="p-4 pb-24 max-w-7xl mx-auto animate-in fade-in duration-300">
      <h2 className="text-2xl font-bold mb-6 mt-2">Smart Search</h2>
      <div className="relative mb-6">
        <Search className="absolute left-4 top-3.5 text-slate-400" size={20}/>
        <input 
          autoFocus type="text" placeholder="Try: '90s action movies' or 'Best episodes of The Office'"
          className="w-full bg-surface border border-white/10 rounded-xl py-3 pl-12 pr-4 text-white focus:ring-2 focus:ring-primary outline-none transition-all placeholder:text-slate-600"
          value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
        />
        {searchQuery && <button onClick={() => setSearchQuery('')} className="absolute right-4 top-3.5 text-slate-500 hover:text-white"><X size={18}/></button>}
      </div>
      
      {parsedFilter && (
        <div className="mb-6 bg-primary/10 border border-primary/20 p-4 rounded-xl flex items-start gap-3">
          {parsedFilter.includes('Deep') || parsedFilter.includes('AI') ? <Sparkles className="text-primary shrink-0 mt-0.5" size={18}/> : <Filter className="text-primary shrink-0 mt-0.5" size={18} />}
          <div className="text-sm">
            <span className="text-primary font-bold block mb-1">Analysis Active</span>
            <p className="text-slate-300 leading-relaxed">{parsedFilter}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {isLoading ? (
           <div className="col-span-full flex flex-col justify-center items-center py-32 text-slate-500">
             <Loader className="animate-spin mb-4 text-primary" size={32}/>
             <span className="text-sm font-medium animate-pulse">{loadingText}</span>
           </div>
        ) : (
          results.length > 0 ? results.map((item, index) => (
            item.media_type === 'episode' ? (
              <div key={item.id} onClick={() => setSelectedMovie(item)} className="col-span-2 sm:col-span-2 md:col-span-1 bg-surface border border-white/5 rounded-xl p-3 flex gap-3 cursor-pointer hover:bg-white/5 transition-colors">
                 <img src={item.still_path ? `${IMAGE_BASE_URL}${item.still_path}` : 'https://placehold.co/100x100?text=Ep'} className="w-20 h-20 object-cover rounded-lg bg-black"/>
                 <div className="flex-1 min-w-0 flex flex-col justify-center">
                   <h4 className="font-bold text-sm truncate">{item.name}</h4>
                   <p className="text-xs text-slate-400 line-clamp-2">{item.overview}</p>
                 </div>
              </div>
            ) : <MediaCard key={item.id} item={item} onClick={setSelectedMovie} />
          )) : <div className="col-span-full text-center py-20 text-slate-500">
             <FileSearch size={48} className="mx-auto mb-4 opacity-20"/>
             <p>No results found. Try a different query.</p>
          </div>
        )}
      </div>
    </div>
  );

  const renderProfile = () => (
    <div className="p-4 pb-24 max-w-lg mx-auto animate-in slide-in-from-right-10 duration-300">
      <h2 className="text-2xl font-bold mb-8 mt-2">Profile & Settings</h2>
      
      {!user ? (
        <div className="bg-surface rounded-2xl p-8 border border-white/5 text-center mb-6 shadow-xl">
          <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4">
            <User size={32} className="text-slate-400" />
          </div>
          <h3 className="font-bold text-lg mb-2 text-white">Guest User</h3>
          <p className="text-sm text-slate-400 mb-6">Sign in to sync your watchlist across devices.</p>
          <button onClick={handleGoogleSignIn} className="w-full bg-white text-black py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-slate-200 transition-colors">
             <LogIn size={18}/> Sign in with Google
          </button>
        </div>
      ) : (
        <div className="bg-surface rounded-2xl p-6 border border-white/5 flex items-center justify-between mb-6 shadow-lg">
           <div className="flex items-center gap-4">
              <img src={user.photoURL} className="w-14 h-14 rounded-full border-2 border-primary"/>
              <div>
                <div className="font-bold text-lg text-white">{user.displayName}</div>
                <div className="text-sm text-slate-400">{user.email}</div>
              </div>
           </div>
           <button onClick={() => setUser(null)} className="p-3 bg-white/5 hover:bg-red-500/20 text-slate-400 hover:text-red-500 rounded-full transition-colors"><LogOut size={20}/></button>
        </div>
      )}

      <div className="bg-surface rounded-2xl border border-white/5 p-1 overflow-hidden">
        <button onClick={() => setShowSettings(true)} className="w-full text-left p-4 hover:bg-white/5 rounded-xl flex items-center justify-between transition-colors">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-500/20 rounded-lg text-blue-400"><Settings size={20}/></div>
            <span className="font-medium text-slate-200">API Configuration</span>
          </div>
          <ArrowRight size={16} className="text-slate-600"/>
        </button>
        <div className="h-[1px] bg-white/5 mx-4"></div>
        <button onClick={() => setActiveTab('watchlist')} className="w-full text-left p-4 hover:bg-white/5 rounded-xl flex items-center justify-between transition-colors">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-500/20 rounded-lg text-purple-400"><Library size={20}/></div>
            <span className="font-medium text-slate-200">My Watchlist</span>
          </div>
          <span className="text-xs font-bold bg-white/10 px-2 py-1 rounded text-slate-400">{watchlist.length}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-slate-100 font-sans selection:bg-primary/30">
      {activeTab === 'home' && renderHome()}
      {activeTab === 'search' && renderSearch()}
      {activeTab === 'watchlist' && (
        <div className="p-4 pb-24 max-w-7xl mx-auto animate-in fade-in duration-300">
           <h2 className="text-2xl font-bold mb-6 flex items-center gap-3 mt-2"><Library className="text-primary"/> Your Watchlist</h2>
           {watchlist.length === 0 ? (
             <div className="text-center py-32 text-slate-500 bg-surface/50 rounded-2xl border border-white/5 border-dashed">
               <Film size={48} className="mx-auto mb-4 opacity-20"/>
               <p>Your watchlist is empty.</p>
               <button onClick={() => setActiveTab('home')} className="mt-4 text-primary font-medium hover:underline">Start exploring</button>
             </div>
           ) : (
             <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
               {watchlist.map((item: any) => <MediaCard key={item.id} item={item} onClick={setSelectedMovie} />)}
             </div>
           )}
        </div>
      )}
      {activeTab === 'profile' && renderProfile()}

      {/* Navigation */}
      <div className="fixed bottom-0 w-full bg-background/90 backdrop-blur-xl border-t border-white/5 pb-safe pt-2 px-6 flex justify-between items-center z-40 h-20 md:px-12 lg:px-24">
        <NavButton icon={<Home size={24}/>} label="Home" active={activeTab === 'home'} onClick={() => setActiveTab('home')} />
        <NavButton icon={<Search size={24}/>} label="Search" active={activeTab === 'search'} onClick={() => setActiveTab('search')} />
        <NavButton icon={<Library size={24}/>} label="Watchlist" active={activeTab === 'watchlist'} onClick={() => setActiveTab('watchlist')} />
        <NavButton icon={<User size={24}/>} label="Profile" active={activeTab === 'profile'} onClick={() => setActiveTab('profile')} />
      </div>

      {/* Modals */}
      {selectedMovie && (
        <DetailView 
          item={selectedMovie} 
          apiKey={apiKeys.tmdb} 
          onClose={() => setSelectedMovie(null)} 
          isInWatchlist={watchlist.some((i: any) => i.id === selectedMovie.id)}
          onToggleWatchlist={() => toggleWatchlist(selectedMovie)}
        />
      )}
      
      <SettingsModal 
        isOpen={showSettings} 
        onClose={() => setShowSettings(false)} 
        currentKey={apiKeys.tmdb} 
        onSave={(key) => setApiKeys(prev => ({...prev, tmdb: key}))}
      />
    </div>
  );
}

// --- SUB COMPONENTS ---
const NavButton = ({ icon, label, active, onClick }: any) => (
  <button onClick={onClick} className={`flex flex-col items-center gap-1.5 transition-all p-2 rounded-xl active:scale-95 ${active ? 'text-primary' : 'text-slate-500 hover:text-slate-300'}`}>
    {icon}
    <span className="text-[10px] font-medium tracking-wide">{label}</span>
  </button>
);

const PresetCard = ({ icon, title, subtitle, onClick }: any) => (
  <button onClick={onClick} className={`flex-shrink-0 w-36 p-4 rounded-2xl border text-left bg-surface border-white/5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/10 transition-all group`}>
    <div className={`mb-3 w-10 h-10 rounded-full flex items-center justify-center bg-black/50 group-hover:scale-110 transition-transform`}>{icon}</div>
    <div className="text-sm font-bold text-white group-hover:text-primary transition-colors">{title}</div>
    <div className="text-[11px] text-slate-500 group-hover:text-slate-400">{subtitle}</div>
  </button>
);

class ErrorBoundary extends React.Component<any, any> {
  constructor(props: any) { super(props); this.state = { hasError: false }; }
  static getDerivedStateFromError(error: any) { return { hasError: true }; }
  componentDidCatch(error: any, errorInfo: any) { console.error("Uncaught error:", error, errorInfo); }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-6 text-center">
          <AlertCircle size={48} className="text-red-500 mb-4" />
          <h1 className="text-xl font-bold mb-2">Something went wrong</h1>
          <button onClick={() => { localStorage.clear(); window.location.reload(); }} className="bg-white text-black px-6 py-2 rounded-lg mt-4 font-bold">Reset Application</button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <MediaApp />
    </ErrorBoundary>
  );
}