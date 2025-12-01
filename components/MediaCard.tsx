import React from 'react';
import { Star, Tv, Film } from 'lucide-react';
import { MediaItem } from '../types';

interface Props {
  item: MediaItem;
  onClick: (item: MediaItem) => void;
}

export const MediaCard: React.FC<Props> = ({ item, onClick }) => {
  const imageUrl = item.poster_path 
    ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
    : `https://picsum.photos/500/750?blur=2`;

  const rating = item.vote_average ? item.vote_average.toFixed(1) : 'NR';
  const year = item.release_date 
    ? item.release_date.split('-')[0] 
    : item.first_air_date 
      ? item.first_air_date.split('-')[0] 
      : 'N/A';

  return (
    <div 
      onClick={() => onClick(item)}
      className="group relative flex flex-col bg-surface rounded-xl overflow-hidden cursor-pointer hover:scale-[1.02] transition-transform duration-300 shadow-lg border border-white/5"
    >
      <div className="aspect-[2/3] w-full overflow-hidden relative">
        <img 
          src={imageUrl} 
          alt={item.title || item.name} 
          loading="lazy"
          className="w-full h-full object-cover group-hover:opacity-80 transition-opacity duration-300"
        />
        <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-md px-2 py-1 rounded-md flex items-center gap-1 text-xs font-bold text-yellow-400">
          <Star size={10} fill="currentColor" />
          <span>{rating}</span>
        </div>
        <div className="absolute top-2 left-2 bg-black/60 backdrop-blur-md p-1.5 rounded-md text-white/80">
          {item.media_type === 'tv' ? <Tv size={12} /> : <Film size={12} />}
        </div>
      </div>
      <div className="p-3 flex flex-col gap-1">
        <h3 className="text-sm font-semibold text-white truncate group-hover:text-primary transition-colors">
          {item.title || item.name}
        </h3>
        <span className="text-xs text-slate-500">{year}</span>
      </div>
    </div>
  );
};
