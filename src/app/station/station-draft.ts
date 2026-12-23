import { LocalStorage } from '../core/services/local-storage';
import { DEFAULT_STATION_SETTINGS, ModuleRow, StationSettings } from './components/station-calculator.model';

/** What the station calculator shows, kept while the user visits other pages. */
export interface StationDraft {
	rows: ModuleRow[];
	settings: StationSettings;
	/** name of the open saved layout, '' without one */
	name: string;
	/** the layout link the draft came from, see `StationDrafts.linkKey` */
	link?: string;
}

/** The station calculator draft of this browser tab. It is gone when the tab closes; saved layouts are for keeping. */
export class StationDrafts {
	static readonly KEY = 'station-calculator-draft';

	/** Identifies a layout link by its params (see `StationLayoutLink`); undefined without a layout. */
	static linkKey(l?: string, sun?: string, wf?: string, hq?: string): string | undefined {
		return l ? JSON.stringify([l, sun ?? '', wf ?? '', hq ?? '']) : undefined;
	}

	static empty(): StationDraft {
		return { rows: [{ moduleId: '', count: 1 }], settings: { ...DEFAULT_STATION_SETTINGS }, name: '' };
	}

	/** The draft of this tab, without the modules `isModule` doesn't know; undefined when missing or unreadable. */
	static read(isModule: (id: string) => boolean): StationDraft | undefined {
		return LocalStorage.read<StationDraft | undefined>(
			StationDrafts.KEY,
			undefined,
			(value) => StationDrafts.parse(value, isModule),
			'session'
		);
	}

	static write(draft: StationDraft) {
		LocalStorage.write(StationDrafts.KEY, draft, 'session');
	}

	private static parse(value: unknown, isModule: (id: string) => boolean): StationDraft | undefined {
		const stored = value as Partial<Record<keyof StationDraft, unknown>> | null;
		if (!Array.isArray(stored?.rows)) {
			return undefined;
		}
		const empty = StationDrafts.empty();
		const rows = (stored.rows as (Partial<ModuleRow> | null)[]).flatMap((x) =>
			typeof x?.moduleId === 'string' && (!x.moduleId || isModule(x.moduleId))
				? [{ moduleId: x.moduleId, count: Number(x.count) || 0 }]
				: []
		);
		return {
			rows: rows.length ? rows : empty.rows,
			settings: StationDrafts.parseSettings(stored.settings),
			name: typeof stored.name === 'string' ? stored.name : '',
			link: typeof stored.link === 'string' ? stored.link : undefined,
		};
	}

	/** The defaults, replaced by the stored values of the same type: an emptied number field is stored as null. */
	private static parseSettings(value: unknown): StationSettings {
		const stored = (value ?? {}) as Record<string, unknown>;
		const defaults = Object.entries(DEFAULT_STATION_SETTINGS);
		return Object.fromEntries(
			defaults.map(([key, byDefault]) => [key, typeof stored[key] === typeof byDefault ? stored[key] : byDefault])
		) as unknown as StationSettings;
	}
}
