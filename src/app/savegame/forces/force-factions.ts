/** The factions whose forces are read: a list of faction ids, or `'all'` for every owner except `player`. */
export type FactionSelection = readonly string[] | 'all';

/**
 * The factions the save reader collects forces for. Add ids to read more factions, or set `'all'` (measure the
 * save size first).
 */
export const FORCE_FACTIONS: FactionSelection = ['xenon', 'khaak'];
