import { Component } from '@angular/core';
import { LucideCoffee } from '@lucide/angular';

/** The header's support link: opens the Buy Me a Coffee page in a new tab. */
@Component({
	selector: 'app-support-menu',
	imports: [LucideCoffee],
	templateUrl: './support-menu.component.html',
	host: { class: 'shrink-0' },
})
export class SupportMenuComponent {}
