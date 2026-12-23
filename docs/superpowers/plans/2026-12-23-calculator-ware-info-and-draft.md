# Calculator Ware Info and Layout Draft Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a ware's container type and volume in the station calculator, and keep the layout for the tab when leaving the page (issue #184).

**Architecture:** A `StationWareLinkComponent` replaces the plain ware name in the Resources column: a link with a native-popover card. The calculator's rows, settings and layout name become `linkedSignal`s of one computed `opened` draft, which picks between the draft in session storage and the layout link; an effect writes every change back.

**Tech Stack:** Angular 22 (signals, signal forms, router), Tailwind 4, Vitest with jsdom.

**Spec:** [2026-12-23-calculator-ware-info-and-draft-design.md](../specs/2026-12-23-calculator-ware-info-and-draft-design.md)

## Global Constraints

- No new dependency. The card uses the native popover.
- Follow sibling code: signals, `[formField]`, `linkedSignal`, tabs, single quotes, short doc comments on classes and non-obvious members.
- Storage goes through `LocalStorage`; no direct `sessionStorage` access elsewhere outside tests.
- A clicked share link or "Open in Station Calculator" always shows exactly the linked layout.
- Share link format (`l`, `sun`, `wf`, `hq`) does not change.
- New texts carry `i18n` and are translated in all 12 `src/locale/messages.*.json` files. "Transport", "Volume" and "Price" already exist there and must keep their ids.
- Work on branch `feat/calculator-ware-info`, created from `dev`. Don't merge or push.

## Review Focus

1. Loading or starting another layout at the plain address, then going Back to an older layout link: the link's own layout shows, not the unrelated one. (Task 3)
2. A number field left empty before leaving: stored as `null`, it comes back as a usable number. (Task 2)
3. Touch: tapping a ware name follows the link without flashing the card. (Task 1)
4. Leaving the name before the delay ends, or navigating while the card is open: no card is left behind. (Task 1)
5. A ware the station makes and uses up in equal amounts: no m³/h, also when the net is a tiny rounding remainder. (Task 1)

---

### Task 1: Ware link, card and expanded line

**Files:**
- Create: `src/app/station/components/station-resources/station-ware-link.component.ts` and `.html`
- Modify: `src/app/station/components/station-resources/station-resources.component.ts` and `.html`
- Modify: `src/app/station/components/station-calculator.model.ts`
- Modify: `src/locale/messages.json` and the 12 translations
- Test: `src/app/station/components/station-resources/station-resources.component.spec.ts` (new)

**Interfaces:**
- Produces: `StationCalculatorModel.flowVolume(ware: Ware, amount: number): number | undefined`
- Produces: `StationWareLinkComponent`, selector `app-station-ware-link`, inputs `ware: Ware` and `amount: number` (both required), `readonly open: Signal<boolean>`

- [ ] **Step 1: Create the branch**

Run: `git switch -c feat/calculator-ware-info`

- [ ] **Step 2: Write the failing tests**

Set up with `provideRouter([])`, `vi.useFakeTimers()`, and stub `HTMLElement.prototype.showPopover` (jsdom has none). Render `StationResourcesComponent` with one resource: the ware `hullparts` from `WareService`, `amount: 1200`, `items: []`. Derive expected numbers from `ware.volume`, not literals.

| Test name | Assertions |
|---|---|
| `works out the volume of the hourly amount` | `flowVolume(ware, -10)` is `10 * ware.volume`; `flowVolume(ware, 0)` and `flowVolume(ware, 1e-9)` are `undefined` |
| `links each ware to its page without expanding the row` | link `href` is `/wares/hullparts`; clicking it leaves `expanded()` empty; clicking the row's amount cell expands it |
| `shows the card after a short hover` | `pointerenter` with `pointerType: 'mouse'`: no `[role=tooltip]` at 299 ms; at 300 ms it contains the name, `Container`, the volume with `m³`, the price range and the flow with `m³/h` |
| `opens no card when the pointer leaves early` | `pointerleave` at 200 ms, then advance 1000 ms: no `[role=tooltip]` |
| `opens no card on touch` | `pointerenter` with `pointerType: 'touch'`, advance 1000 ms: no `[role=tooltip]` |
| `opens the card on keyboard focus` | with `matches(':focus-visible')` true, `focus` opens at once and `blur` closes; with it false, `focus` opens nothing |
| `closes the card on Escape, scroll and click` | each one, on an open card, removes `[role=tooltip]` |
| `shows the ware facts in the expanded row` | after expanding, the text contains `Container`, the volume with `m³ each`, and the flow with `m³/h`; with `amount: 0` it contains no `m³/h` |

- [ ] **Step 3: Run them to verify they fail**

Run: `npx ng test --watch=false --include src/app/station/components/station-resources/station-resources.component.spec.ts`
Expected: FAIL, `flowVolume` and the ware link don't exist.

- [ ] **Step 4: Add `flowVolume` to `StationCalculatorModel`**

`Math.abs(amount) * ware.volume`, or `undefined` when the amount rounds to 0, as the row then shows 0.

- [ ] **Step 5: Implement `StationWareLinkComponent`**

- Template: `<a [routerLink]="['/wares', ware().id]">` with the name, and `@if (open())` a `<div popover="manual" role="tooltip">` whose id the link names in `aria-describedby` while open.
- Card: the name, then Transport (`enumLabel`), Volume (`12 m³`), Price (`priceRange`) and Flow (`14,400 m³/h`, `number: '1.0-0'`, row left out when undefined). Use plain `i18n` on the labels so the existing translation ids are reused.
- The link keeps the row's red or green and underlines on hover. Its click handler stops propagation, so the row does not toggle, and closes the card.
- Open after 300 ms on `pointerenter` unless `pointerType === 'touch'`; at once on `focus` when the link matches `:focus-visible`. Close, and cancel a pending timer, on `pointerleave`, `blur`, click, Escape, scroll and destroy.
- Listen for Escape and scroll on `document` only while open; scroll needs `capture: true` as it doesn't bubble.
- An `afterRenderEffect` calls `showPopover()` and places the panel: below the link, above it when there is no room, at least 8 px inside the viewport. `position: fixed`, `pointer-events-none`, colors and border as in `language-select.component.html`.

- [ ] **Step 6: Use it in the resources table**

Replace `{{ item.ware.name }}` with the component. When expanded, render a first row with `colspan="2"`, muted text and `pl-8`: `Container · 12 m³ each · 14,400 m³/h`, the last part only when `flowVolume` is defined.

- [ ] **Step 7: Run the tests**

Run the command of Step 3. Expected: PASS.

- [ ] **Step 8: Translate the new texts**

Run `npx ng extract-i18n`. Check that the diff of `messages.json` holds only the new texts ("Flow" and the "m³ each" text), and revert unrelated churn. Add the same ids, translated, to all 12 `messages.*.json` files, with the placeholders unchanged.

- [ ] **Step 9: Lint and commit**

Run: `npx ng lint`. Expected: no errors.

```bash
git add src/app/station src/locale docs/superpowers
git commit -m "Show the volume and container type of the wares in the station calculator (#184)"
```

### Task 2: Draft storage

**Files:**
- Create: `src/app/station/station-draft.ts`
- Modify: `src/app/core/services/local-storage.ts`
- Test: `src/app/station/station-draft.spec.ts` (new), `src/app/core/services/local-storage.spec.ts`

**Interfaces:**
- Produces: `type StorageArea = 'local' | 'session'`; `LocalStorage.read(key, fallback, parse?, area: StorageArea = 'local')` and `LocalStorage.write(key, value, area: StorageArea = 'local')`. Existing callers are unchanged.
- Produces, in `station-draft.ts`:

```ts
export interface StationDraft {
	rows: ModuleRow[];
	settings: StationSettings;
	/** name of the open saved layout, '' without one */
	name: string;
	/** the layout link the draft came from, see `StationDrafts.linkKey` */
	link?: string;
}

export class StationDrafts {
	static readonly KEY = 'station-calculator-draft';
	/** Identifies a layout link by its params; undefined without a layout. */
	static linkKey(l?: string, sun?: string, wf?: string, hq?: string): string | undefined;
	static empty(): StationDraft;
	/** The draft of this tab, without the modules `isModule` doesn't know. */
	static read(isModule: (id: string) => boolean): StationDraft | undefined;
	static write(draft: StationDraft): void;
}
```

- [ ] **Step 1: Write the failing tests**

Clear both storages in `beforeEach`.

| Test name | Assertions |
|---|---|
| `keeps session values apart from local ones` | `LocalStorage.write('k', 1, 'session')`: `read('k', 0, undefined, 'session')` is 1, `read('k', 0)` is 0 |
| `reads back what was written` | a draft with rows, changed settings, name and link round-trips with `toEqual` |
| `ignores an unreadable draft` | raw `{broken`, `null`, `5` and `{"rows":"x"}` under `KEY` each read as `undefined` |
| `drops unknown modules and keeps unpicked rows` | rows `known`, `gone`, `''` read as `known`, `''`; only `gone` reads as the single empty row `{ moduleId: '', count: 1 }` |
| `replaces empty or wrong values` | `count: null` reads as 0; `sunlight: null` reads as 100; `isHq: 'yes'` reads as false; a missing setting reads as its default |
| `tells layout links apart` | `linkKey()` and `linkKey(undefined, '50')` are `undefined`; `linkKey('a')`, `linkKey('a', '50')` and `linkKey('a', undefined, '50')` all differ |

- [ ] **Step 2: Run them to verify they fail**

Run: `npx ng test --watch=false --include src/app/station/station-draft.spec.ts --include src/app/core/services/local-storage.spec.ts`
Expected: FAIL, the module and the `area` parameter don't exist.

- [ ] **Step 3: Implement both**

Access the storage object inside the existing `try`, as reading `window.sessionStorage` can itself throw. `read` keeps a setting only when it has the type of its value in `DEFAULT_STATION_SETTINGS`. `empty()` returns fresh objects: one empty row, the default settings, name `''`.

- [ ] **Step 4: Run the tests**

Run the command of Step 2. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/station src/app/core/services
git commit -m "Store a station calculator draft per tab (#184)"
```

### Task 3: Restore the draft in the calculator

**Files:**
- Modify: `src/app/station/components/station-calculator.component.ts`
- Test: `src/app/station/components/station-calculator.component.spec.ts`

**Interfaces:**
- Consumes: `StationDraft`, `StationDrafts` (Task 2); `StationLayoutLink.parse`, `parseSunlight`, `parseWorkforce`.
- `rows`, `settings` and `layout` stay public writable signals with their current types.

- [ ] **Step 1: Write the failing tests**

Clear `sessionStorage` in a `beforeEach` of the whole file, since drafts would otherwise leak between tests. The new tests use `RouterTestingHarness` with `provideRouter([{ path: 'station-calculator', component: StationCalculatorComponent }, { path: 'wares', component: <empty component> }], withComponentInputBinding())` and `Location.back()`. Go to `/wares` before the first calculator visit, so that visits count as clicks. L1 and L2 are links to different modules; "edit" sets a row count to 7.

| Test name | Steps | Expected |
|---|---|---|
| `keeps the layout when coming back from another page` | plain, edit, set sunlight 50 and workforce 600 by hand with enough habitats, load a named layout first; `/wares`; plain | same rows, settings and `layout()?.name` |
| `opens a clicked layout link as linked` | L1, edit, `/wares`, L1 | the count of L1, not 7 |
| `resets the settings for a clicked layout link` | plain, set sunlight 50, `/wares`, L1 | sunlight 100, no layout name |
| `restores the edits when going back to a layout link` | L1, edit, `/wares`, back | 7 |
| `opens the linked layout when the draft came from another link` | L1, edit, L2, back | the count of L1 |
| `keeps the layout when the menu entry is clicked on a layout link` | L1, edit, plain | 7 |
| `finds the edits again after the menu entry` | L1, edit, plain, back | 7 |
| `does not show another layout under an old link` | L1, plain, `newLayout()`, back | the rows of L1 |
| `starts empty after New` | plain, edit, `newLayout()`, `/wares`, plain | one empty row |
| `restores the edits on a refresh of a layout link` | write a draft with the link key of L1 and count 7, then L1 as the first navigation | 7 |
| `opens a loaded link when the draft came from elsewhere` | write a draft without a link, then L1 as the first navigation | the count of L1 |

Call `await fixture.whenStable()` after each edit so the draft is written.

- [ ] **Step 2: Run them to verify they fail**

Run: `npx ng test --watch=false --include src/app/station/components/station-calculator.component.spec.ts`
Expected: the new tests that expect kept edits FAIL; the older tests pass.

- [ ] **Step 3: Implement**

- `linkKey = computed(...)` from the four inputs.
- `opened = computed<StationDraft>(...)` depends on `linkKey` only; everything else is read in `untracked`:

```ts
const draft = StationDrafts.read((id) => !!this.moduleService.getEntity(id));
if (link === undefined) {
	return draft ?? StationDrafts.empty();
}
return draft?.link === link && this.canRestore() ? draft : this.linkedDraft(link);
```

- `canRestore(): boolean`: take `router.currentNavigation() ?? router.lastSuccessfulNavigation()`. True without a navigation, for the first one (`id === 1`, a page load) and for any trigger other than `'imperative'` (Back and Forward). False for a clicked link.
- `linkedDraft(link: string): StationDraft`: `StationDrafts.empty()` with the parsed rows (the empty row when unreadable), `sun` as the sunlight, `wf` as `partialWorkforce` with `autoWorkforce: false`, `hq === '1'` as `isHq`, and `link`.
- `rows`, `settings` and `layout` become `linkedSignal`s of `opened()`; `layout` is `{ name, config: rows }`, or `null` for an empty name.
- `origin = linkedSignal(() => this.opened().link)`. `loadLayoutInternal` sets it to `linkKey()`: a layout loaded at the plain address no longer belongs to the old link, while one loaded on a link survives a refresh there.
- Remove the three effects that applied `sun`, `hq` and `wf`; `linkedDraft` replaces them. Those params are now ignored without `l`; no link of the site does that.
- Add one effect that writes `{ rows, settings, name, link: origin() }` with `StationDrafts.write`. Keep the workforce slider effect.

- [ ] **Step 4: Run the whole test suite, lint and build**

Run: `npx ng test --watch=false`, `npx ng lint`, `npx ng build`
Expected: all pass. A spec elsewhere that renders the calculator (station suggestions) may need the `sessionStorage` clearing too.

- [ ] **Step 5: Commit**

```bash
git add src/app
git commit -m "Keep the station calculator layout when leaving the page (#184)"
```

### Task 4: Check it in Chrome

**Files:** none, except fixes, each with a failing test first.

- [ ] **Step 1: Start the app** with `npm start` (port 4321) and load a real save on the Savegames page. If no save file is at hand, ask the user for one.
- [ ] **Step 2: Ware info.** In light and dark: hover a ware, reach one with Tab, close with Escape, scroll with the card open, hover the last row at the bottom of the window, expand a row, compare the figures with the ware page. Repeat at phone width.
- [ ] **Step 3: Draft.** Edit, open a ware page, go Back; use the menu; refresh; open a share link in the same tab; open an own station from the empire page, edit it, leave, go Back, then click it again and see the original. Check that two tabs keep separate layouts.
- [ ] **Step 4: Language.** Switch to German and check the new texts.
- [ ] **Step 5: Report** what was checked and any deviation. Check the console for errors.
