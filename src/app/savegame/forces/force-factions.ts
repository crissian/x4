/** The factions whose forces are read: a list of faction ids, or `'all'` for every owner except `player`. */
export type FactionSelection = readonly string[] | 'all';

/**
 * The factions the save reader collects forces for. Add ids to read more factions, or set `'all'` (measure the
 * save size first).
 *
 * - A job with no waiting ships is attributed by its id prefix, and kept only when that faction owns a read ship or
 *   station. Factions whose job ids don't start with the faction id (split uses `zyarth_…`, buccaneers uses `buc_…`)
 *   lose their idle jobs.
 * - `'all'` was measured at about 2.8 MB of JSON per save (against about 78 KB for xenon + khaak), and the ships tab
 *   renders one non-paginated grid per group, so large factions (1000+ ships) need pagination before widening.
 */
export const FORCE_FACTIONS: FactionSelection = ['xenon', 'khaak'];
