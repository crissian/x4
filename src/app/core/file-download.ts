/** Saves a file the page made to the user's downloads. */
export class FileDownload {
	static save(blob: Blob, name: string): void {
		const url = URL.createObjectURL(blob);
		const link = document.createElement('a');
		link.href = url;
		link.download = name;
		link.click();
		URL.revokeObjectURL(url);
	}
}
