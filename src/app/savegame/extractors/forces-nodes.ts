import type { SaveForceShip, SaveForceStation } from '../forces/save-forces-model';

/** The open components the forces extractor keeps: every component gets one, so a node's depth tells what an element is directly inside. */
export interface ForceSectorNode {
	kind: 'sector';
	id: string;
}
export interface ForceShipNode {
	kind: 'ship';
	/** the selected faction's ship in a sector */
	force?: SaveForceShip;
}
export interface ForceStationNode {
	kind: 'station';
	/** the selected faction's station in a sector */
	force?: SaveForceStation;
}
/** a storage module of a selected faction's station */
export interface ForceStorageNode {
	kind: 'storage';
	station: SaveForceStation;
}
export interface ForceOtherNode {
	kind: 'other';
}
export type ForceNode = ForceSectorNode | ForceShipNode | ForceStationNode | ForceStorageNode | ForceOtherNode;
