import type { ForceLookups } from './faction-forces-model';

/** Test lookups: names are `name:<id>`; a station whose code starts `SY` is a shipyard, else a defence station. */
export const lookups: ForceLookups = {
	shipName: (m) => `name:${m}`,
	sectorName: (id) => `name:${id}`,
	orderName: (id) => `name:${id}`,
	assignmentName: (id) => `name:${id}`,
	stationName: (s) => `name:${s.code}`,
	stationType: (s) => (s.code.startsWith('SY') ? 'shipyard' : 'defence'),
	wareName: (id) => `name:${id}`,
	jobName: (id) => `name:${id}`,
	habitatCapacity: (id) => (id === 'hab_s' ? 250 : 0),
};
