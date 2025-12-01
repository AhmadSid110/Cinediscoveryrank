import { MediaItem, MediaDetail, SearchFilters, Episode } from "../types";

const BASE_URL = "https://api.themoviedb.org/3";

export const getTrending = async (apiKey: string, timeWindow: 'day' | 'week' = 'day'): Promise<MediaItem[]> => {
  if (!apiKey) return [];
  const res = await fetch(`${BASE_URL}/trending/all/${timeWindow}?api_key=${apiKey}`);
  const data = await res.json();
  return data.results || [];
};

export const searchMedia = async (apiKey: string, query: string): Promise<MediaItem[]> => {
  if (!apiKey) return [];
  const res = await fetch(`${BASE_URL}/search/multi?api_key=${apiKey}&query=${encodeURIComponent(query)}&include_adult=false`);
  const data = await res.json();
  return data.results || [];
};

export const discoverMedia = async (apiKey: string, filters: SearchFilters): Promise<MediaItem[]> => {
  if (!apiKey) return [];
  
  let url = `${BASE_URL}/discover/${filters.media_type}?api_key=${apiKey}&sort_by=${filters.sort_by || 'popularity.desc'}&include_adult=false&vote_count.gte=100`;

  if (filters.year) url += `&primary_release_year=${filters.year}`;
  if (filters.with_genres) url += `&with_genres=${filters.with_genres}`;
  
  const res = await fetch(url);
  const data = await res.json();
  
  // Explicitly inject media_type since discover endpoints don't return it
  const results = data.results?.map((item: any) => ({
    ...item,
    media_type: filters.media_type
  })) || [];

  return results;
};

export const getMediaDetails = async (apiKey: string, id: number, type: 'movie' | 'tv'): Promise<MediaDetail | null> => {
  if (!apiKey) return null;
  const res = await fetch(`${BASE_URL}/${type}/${id}?api_key=${apiKey}&append_to_response=credits,similar,release_dates,content_ratings,external_ids`);
  if (!res.ok) return null;
  return await res.json();
};

export const getSeasonEpisodes = async (apiKey: string, tvId: number, seasonNumber: number): Promise<Episode[]> => {
  if (!apiKey) return [];
  const res = await fetch(`${BASE_URL}/tv/${tvId}/season/${seasonNumber}?api_key=${apiKey}`);
  const data = await res.json();
  return data.episodes || [];
};