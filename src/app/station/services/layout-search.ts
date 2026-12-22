import { StationModule } from '../../shared/services/model/model';

/** Finds saved layouts by a search text typed in a filter box. */
export class LayoutSearch {
	/**
	 * Returns a test for one layout: every word of the text must appear, ignoring case, in the layout name, in the
	 * name of one of its modules or in the name of a ware they make. An empty text matches every layout.
	 */
	static matcher(text: string): (name: string, modules: readonly StationModule[]) => boolean {
		const words = text.toLowerCase().split(/\s+/).filter(Boolean);
		if (!words.length) {
			return () => true;
		}

		return (name, modules) => {
			const fields = [name, ...modules.flatMap((x) => [x.name, ...(x.product ?? []).map((y) => y.name)])].map(
				(x) => x.toLowerCase()
			);
			return words.every((word) => fields.some((field) => field.includes(word)));
		};
	}
}
