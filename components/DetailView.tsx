import React, { useEffect, useState } from 'react';
import { X, Calendar, Clock, Star, PlayCircle, Layers, Plus, Check } from 'lucide-react';
import { MediaItem, MediaDetail, Episode } from '../types';
import { getMediaDetails, getSeasonEpisodes } from '../services/tmdbService';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

interface Props {
  item: MediaItem;
  apiKey: string;
  onClose: () => void;
  isInWatchlist: boolean;
  onToggleWatchlist: () => void;
}

export const DetailView: React.FC<Props> = ({ item, apiKey, onClose, isInWatchlist, onToggleWatchlist }) => {
  const [details, setDetails] = useState<MediaDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [rating, setRating] = useState<string>('NR');

  useEffect(() => {
    const fetchDetails = async () => {
      setLoading(true);
      const data = await getMediaDetails(apiKey, item.id, item.media_type === 'tv' ? 'tv' : 'movie');
      setDetails(data);
      
      // Extract Rating
      let r = "NR";
      if (item.media_type === 'tv') {
        const usRating = data?.content_ratings?.results?.find((x: any) => x.iso_3166_1 === "US");
        if (usRating) r = usRating.rating;
      } else {
        const usRelease = data?.release_dates?.results?.find((x: any) => x.iso_3166_1 === "US");
        const cert = usRelease?.release_dates.find((d: any) => d.certification);
        if (cert) r = cert.certification;
      }
      setRating(r);

      if (item.media_type === 'tv' && data) {
        // Default to season 1 or the first available season
        const seasonNum = data.seasons?.[0]?.season_number || 1;
        setSelectedSeason(seasonNum);
        const eps = await getSeasonEpisodes(apiKey, item.id, seasonNum);
        setEpisodes(eps);
      }
      setLoading(false);
    };
    fetchDetails();
  }, [item, apiKey]);

  useEffect(() => {
    const updateSeason = async () => {
      if (item.media_type === 'tv' && details) {
        const eps = await getSeasonEpisodes(apiKey, item.id, selectedSeason);
        setEpisodes(eps);
      }
    };
    if (details) updateSeason();
  }, [selectedSeason, apiKey, item.media_type, item.id]);

  const backdrop = details?.backdrop_path 
    ? `https://image.tmdb.org/t/p/original${details.backdrop_path}`
    : `https://picsum.photos/1200/600`;

  if (loading) return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 backdrop-blur-sm">
      <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-black/95 backdrop-blur-md animate-in fade-in duration-200">
      {/* Hero Section */}
      <div className="relative w-full h-[50vh] md:h-[60vh]">
        <div className="absolute inset-0">
          <img src={backdrop} className="w-full h-full object-cover opacity-50" alt="Backdrop" />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
        </div>
        
        <button 
          onClick={onClose}
          className="absolute top-6 right-6 p-2 bg-black/50 hover:bg-white/10 text-white rounded-full transition-colors z-20 backdrop-blur-md"
        >
          <X size={24} />
        </button>

        <div className="absolute bottom-0 left-0 right-0 p-6 md:p-12 max-w-7xl mx-auto">
          <h1 className="text-4xl md:text-6xl font-bold text-white mb-4 drop-shadow-xl leading-tight">
            {details?.title || details?.name}
          </h1>
          
          <div className="flex flex-wrap gap-4 items-center text-sm md:text-base text-slate-300 mb-6">
            <span className="flex items-center gap-1 bg-green-500/20 text-green-400 px-2 py-1 rounded-md border border-green-500/30">
              <Star size={16} fill="currentColor" /> {details?.vote_average?.toFixed(1)}
            </span>
            <span className="border border-slate-500 px-1.5 py-0.5 rounded text-slate-300 font-medium">
              {rating}
            </span>
            <span className="flex items-center gap-1">
              <Calendar size={16} /> {(details?.release_date || details?.first_air_date || '').split('-')[0]}
            </span>
            {details?.runtime && (
              <span className="flex items-center gap-1">
                <Clock size={16} /> {details.runtime}m
              </span>
            )}
            <div className="flex gap-2">
              {details?.genres?.map(g => (
                <span key={g.id} className="px-2 py-1 bg-white/10 rounded-full text-xs hover:bg-white/20 transition-colors">
                  {g.name}
                </span>
              ))}
            </div>
          </div>

          <div className="flex gap-4">
            <button className="bg-primary hover:bg-primary/90 text-white px-8 py-3 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95">
              <PlayCircle size={20} /> Watch Trailer
            </button>
            <button 
              onClick={onToggleWatchlist}
              className={`px-8 py-3 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95 border ${isInWatchlist ? 'bg-white/10 border-white/20 text-white' : 'bg-transparent border-white/30 text-white hover:bg-white/5'}`}
            >
              {isInWatchlist ? <><Check size={20} /> In Watchlist</> : <><Plus size={20} /> Add to List</>}
            </button>
          </div>
        </div>
      </div>

      {/* Content Section */}
      <div className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
        <div className="md:col-span-2 space-y-8">
          <section>
            <h2 className="text-xl font-bold text-white mb-3 flex items-center gap-2">
              <Layers className="text-primary" size={20}/> Overview
            </h2>
            <p className="text-slate-300 leading-relaxed text-lg font-light">
              {details?.overview}
            </p>
          </section>

          {/* TV Specific: Episode List & Quality Chart */}
          {item.media_type === 'tv' && (
            <section className="bg-surface p-6 rounded-2xl border border-white/5 animate-in slide-in-from-bottom-10 fade-in duration-500">
              <div className="flex flex-wrap justify-between items-center mb-6 gap-4">
                <h2 className="text-xl font-bold text-white">Episodes & Ratings</h2>
                {details?.seasons && details.seasons.length > 0 && (
                  <select 
                    value={selectedSeason}
                    onChange={(e) => setSelectedSeason(Number(e.target.value))}
                    className="bg-black border border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary text-slate-300 cursor-pointer"
                  >
                    {details.seasons.filter(s => s.name && s.episode_count > 0).map(season => (
                      <option key={season.id} value={season.season_number}>
                        {season.name} ({season.episode_count} eps)
                      </option>
                    ))}
                  </select>
                )}
              </div>
              
              {/* Chart */}
              {episodes.length > 1 && (
                <div className="h-64 w-full mb-8">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={episodes}>
                      <XAxis dataKey="episode_number" stroke="#64748b" tick={{fill: '#64748b'}} axisLine={false} tickLine={false} />
                      <YAxis domain={[0, 10]} stroke="#64748b" tick={{fill: '#64748b'}} axisLine={false} tickLine={false} />
                      <Tooltip 
                        contentStyle={{backgroundColor: '#18181b', border: '1px solid #333', borderRadius: '8px', color: '#fff'}}
                        itemStyle={{color: '#6366f1'}}
                        labelStyle={{color: '#94a3b8'}}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="vote_average" 
                        stroke="#6366f1" 
                        strokeWidth={3}
                        dot={{fill: '#6366f1', strokeWidth: 0}}
                        activeDot={{r: 6, fill: '#fff'}}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                  <p className="text-center text-xs text-slate-500 mt-2">Rating trend for current season</p>
                </div>
              )}

              {/* List */}
              <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2 no-scrollbar">
                {episodes.map(ep => (
                  <div key={ep.id} className="flex gap-4 p-3 rounded-xl hover:bg-white/5 transition-colors group">
                    <div className="w-32 aspect-video shrink-0 bg-slate-800 rounded-lg overflow-hidden relative">
                       <img src={ep.still_path ? `https://image.tmdb.org/t/p/w300${ep.still_path}` : 'https://placehold.co/300x169/1e293b/FFF?text=No+Image'} className="w-full h-full object-cover" loading="lazy"/>
                    </div>
                    <div className="flex-1 min-w-0">
                       <div className="flex justify-between items-start mb-1">
                         <h4 className="font-bold text-white text-sm group-hover:text-primary transition-colors">{ep.episode_number}. {ep.name}</h4>
                         <span className="flex items-center gap-1 text-xs font-bold text-green-400 bg-green-500/10 px-1.5 py-0.5 rounded"><Star size={10} fill="currentColor"/> {ep.vote_average?.toFixed(1)}</span>
                       </div>
                       <p className="text-xs text-slate-400 line-clamp-2">{ep.overview}</p>
                       <p className="text-[10px] text-slate-500 mt-1">{ep.air_date}</p>
                    </div>
                  </div>
                ))}
                {episodes.length === 0 && <p className="text-center text-slate-500 py-4">No episodes found for this season.</p>}
              </div>
            </section>
          )}
        </div>

        <div className="md:col-span-1 space-y-6">
           {/* Cast */}
           {details?.credits?.cast && (
             <div className="bg-surface rounded-2xl p-5 border border-white/5">
               <h3 className="font-bold text-white mb-4">Top Cast</h3>
               <div className="flex flex-col gap-4 max-h-[500px] overflow-y-auto no-scrollbar pr-2">
                 {details.credits.cast.slice(0, 10).map(actor => (
                   <div key={actor.id} className="flex items-center gap-3">
                     <img 
                       src={actor.profile_path ? `https://image.tmdb.org/t/p/w200${actor.profile_path}` : 'https://picsum.photos/50/50'} 
                       className="w-10 h-10 rounded-full object-cover bg-slate-800" 
                       alt={actor.name}
                     />
                     <div className="min-w-0">
                       <p className="text-sm font-medium text-white truncate">{actor.name}</p>
                       <p className="text-xs text-slate-400 truncate">{actor.character}</p>
                     </div>
                   </div>
                 ))}
               </div>
             </div>
           )}
        </div>
      </div>
    </div>
  );
};