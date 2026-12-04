import type { SaveHostileShip, SaveHostileStation } from '../hostiles/save-hostiles-model';

/** The open components the hostiles extractor keeps: every component gets one, so a node's depth tells what an element is directly inside. */
export interface HostileSectorNode {
	kind: 'sector';
	id: string;
}
export interface HostileShipNode {
	kind: 'ship';
	/** the Xenon or Kha'ak ship in a sector */
	hostile?: SaveHostileShip;
}
export interface HostileStationNode {
	kind: 'station';
	/** the Xenon or Kha'ak station in a sector */
	hostile?: SaveHostileStation;
}
/** a storage module of a hostile station */
export interface HostileStorageNode {
	kind: 'storage';
	station: SaveHostileStation;
}
export interface HostileOtherNode {
	kind: 'other';
}
export type HostileNode = HostileSectorNode | HostileShipNode | HostileStationNode | HostileStorageNode | HostileOtherNode;
