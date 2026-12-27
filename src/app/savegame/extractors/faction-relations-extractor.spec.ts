import { describe, expect, it } from 'vitest';
import { XmlExtractorRunner } from '../../core/xml/xml-extractor';
import { FactionRelationsExtractor } from './faction-relations-extractor';

async function read(factions: string): Promise<unknown> {
	const stream = new ReadableStream<string>({
		start(controller) {
			controller.enqueue(`<savegame><universe><factions>${factions}</factions></universe></savegame>`);
			controller.close();
		},
	});
	const results = await XmlExtractorRunner.run(stream, [new FactionRelationsExtractor()]);
	return results['factionRelations'];
}

const faction = (id: string, relations: string, attributes = '') =>
	`<faction id="${id}"${attributes}><relations>${relations}</relations><booster faction="player" amount="0.25"/></faction>`;

describe('FactionRelationsExtractor', () => {
	it('reads the relations of every faction, with the boosters added', async () => {
		const xml =
			faction(
				'argon',
				'<relation faction="terran" relation="-0.011"/><booster faction="terran" relation="-0.66" time="1"/>'
			) + faction('terran', '<relation faction="argon" relation="-0.671"/>');
		expect(await read(xml)).toEqual({
			argon: { terran: expect.closeTo(-0.671) },
			terran: { argon: -0.671 },
		});
	});

	it('leaves out inactive factions and visitor stand-ins, also as the other side', async () => {
		const xml =
			faction(
				'argon',
				'<relation faction="trinity" relation="0.5"/><relation faction="visitor001" relation="1"/><relation faction="xenon" relation="-1"/>'
			) +
			faction('trinity', '<relation faction="argon" relation="0.5"/>', ' active="0"') +
			faction('visitor001', '<relation faction="argon" relation="1"/>') +
			faction('xenon', '');
		expect(await read(xml)).toEqual({ argon: { xenon: -1 }, xenon: {} });
	});
});
