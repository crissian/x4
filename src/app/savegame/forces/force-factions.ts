/** The factions whose forces are read: a list of faction ids, or `'all'` for every owner, the player included. */
export type FactionSelection = readonly string[] | 'all';

/**
 * The factions the save reader collects forces for: every faction, the player's included. Changing it needs a
 * SAVEGAME_SCHEMA_VERSION bump, so stored saves are read again.
 *
 * - A job with no waiting ships is attributed by its id prefix, and kept only when that faction owns a read ship or
 *   station. Factions whose job ids don't start with the faction id (split uses `zyarth_…`, buccaneers uses `buc_…`)
 *   lose their idle jobs.
 * - `'all'` was measured at about 2.2 MB of JSON per save (8,000 ships, 1,450 stations, 1,000 jobs), against about
 *   250 KB for xenon + khaak; reading the save takes about as long either way.
 */
export const FORCE_FACTIONS: FactionSelection = 'all';
