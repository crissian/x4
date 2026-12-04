import { describe, expect, it } from 'vitest';
import { OrderReader, type OrderedShip } from './ship-order-reader';

describe('OrderReader', () => {
	it('keeps the default order and the first queued order', () => {
		const ship: OrderedShip = {};
		OrderReader.add(ship, { order: 'Patrol', default: '1' });
		OrderReader.add(ship, { order: 'Attack' });
		OrderReader.add(ship, { order: 'MoveWait' });
		OrderReader.add(ship, {});
		expect(ship).toEqual({ defaultOrder: 'Patrol', order: 'Attack' });
	});
});
