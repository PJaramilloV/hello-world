/** True when the page URL carries a `stats` parameter (e.g. `/?stats`): show the field's debug meter. */
export function statsRequested(search: string = typeof window !== 'undefined' ? window.location.search : ''): boolean {
  return new URLSearchParams(search).has('stats');
}
