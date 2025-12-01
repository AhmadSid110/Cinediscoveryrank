export interface MediaItem {
  id: number;
  title?: string;
  name?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string;
  vote_average: number;
  release_date?: string;
  first_air_date?: string;
  media_type: 'movie' | 'tv' | 'person';
  genre_ids: number[];
}

export interface MediaDetail extends MediaItem {
  genres: { id: number; name: string }[];
  runtime?: number;
  episode_run_time?: number[];
  number_of_seasons?: number;
  seasons?: Season[];
  credits?: {
    cast: CastMember[];
    crew: CrewMember[];
  };
  content_ratings?: {
    results: {
      iso_3166_1: string;
      rating: string;
    }[];
  };
  release_dates?: {
    results: {
      iso_3166_1: string;
      release_dates: {
        certification: string;
      }[];
    }[];
  };
}

export interface Season {
  id: number;
  name: string;
  season_number: number;
  episode_count: number;
  air_date: string;
  poster_path: string | null;
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
}

export interface CrewMember {
  id: number;
  name: string;
  job: string;
}

export interface SearchFilters {
  query?: string;
  year?: number;
  with_genres?: string; // Comma separated IDs
  sort_by?: string;
  media_type?: 'movie' | 'tv';
  explanation?: string; // AI explanation
}

export interface AIAnalysisResult {
  thoughtProcess: string;
  suggestedFilters: SearchFilters;
  relevantKeywords: string[];
}

export interface Episode {
  id: number;
  name: string;
  overview: string;
  vote_average: number;
  air_date: string;
  episode_number: number;
  season_number: number;
  still_path: string | null;
}

export enum AppView {
  HOME = 'HOME',
  SEARCH = 'SEARCH',
  WATCHLIST = 'WATCHLIST',
  SETTINGS = 'SETTINGS'
}