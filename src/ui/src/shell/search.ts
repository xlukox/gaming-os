import { createContext, useContext } from 'react';

/** Text typed into the search bar at the top of every screen. Empty = not searching. */
export const SearchContext = createContext('');

export function useSearchQuery(): string {
  return useContext(SearchContext);
}

/** Lower case, without accents, so "zeme" finds "Země" and "witcher" finds "The Witcher". */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** True when every word of the query appears somewhere in the title. */
export function matchesQuery(title: string, query: string): boolean {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const target = normalize(title);
  return words.every((word) => target.includes(word));
}
