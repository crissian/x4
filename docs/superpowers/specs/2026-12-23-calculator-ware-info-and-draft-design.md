# Station calculator: ware info and keeping the layout (issue #184)

## Intent

People planning a station want a ware's container type and volume without leaving the calculator, and want to visit
other pages without losing their layout. Today the Resources column shows only names and amounts, and leaving the page
drops everything that was not saved.

## Goals

- See a ware's volume and container type from the Resources column, by mouse, keyboard and touch.
- Go to any page and back, or refresh, with the layout as it was.

Non-goals: restoring after the tab is closed (Save covers that), new share link parameters, ware cards on other pages.

Must not happen: a share link or "Open in Station Calculator" showing something other than what it links to.

## Approaches

Ware info:

- **Hover card plus a line in the expanded row (picked).** Fast with a mouse, and the line covers touch.
- Extra columns: always visible, but cramped in a third of the page.
- Browser tooltip: nearly free, but slow to appear and absent on touch.

Keeping the layout:

- **Per tab, in session storage (picked).** Tabs don't overwrite each other; gone when the tab closes.
- Local storage: survives a restart, but two tabs clash.
- In the address: shareable, but long, and most settings are not in the link format.

## Part 1: ware info

```
Resource                      Per Hour
v Hull Parts                     1,200
  +-------------------------------+
  | Hull Parts                    |
  | Transport   Container         |
  | Volume      12 m³             |
  | Price       146 - 269         |
  | Flow        14,400 m³/h       |
  +-------------------------------+
```

(Figures are illustrative.)

- The ware name becomes a link to `/wares/:id`. Clicking it navigates and does not toggle the row; clicking elsewhere on
  the row still expands it.
- Hovering the name for a short moment, or focusing it with the keyboard, opens the card. It closes on leave, blur,
  Escape, scroll or navigation. It opens no card on touch, where a tap follows the link.
- The card holds no controls and does not block the rows under it. It stays inside the viewport.
- The expanded row starts with the same facts on one line: `Container · 12 m³ each · 14,400 m³/h`.
- Flow is the size of the net hourly amount shown in the row, times the volume. It is left out when the amount is 0.
- Labels and formats match the ware page. New texts are marked for translation.

## Part 2: keeping the layout

The draft is the module rows, all settings (including workforce) and the name of the open saved layout, so Save still
writes to the same layout. It is written on every change.

| Arriving at the calculator | Shows |
|---|---|
| Menu or any link without a layout | the draft, or an empty calculator without one |
| Clicking a layout link in the site | the linked layout, which replaces the draft |
| Back or Forward to a layout link | the draft if it came from that link, else the linked layout |
| Refresh, or loading a layout link | the draft if it came from that link, else the linked layout |

- A draft remembers the link it came from. It keeps that when shown at the plain address, so Back to the link still
  finds the edits.
- Clicking the calculator's own menu entry while on a layout link keeps the current layout.
- **New** clears the rows and the layout name as today, and the draft follows.
- A draft that can't be read is ignored. Modules that no longer exist are dropped from it. Without storage, the page works
  as it does today.

## Constraints

- Follow the sibling code: signals, `[formField]`, `linkedSignal`, and the safe storage access of `LocalStorage`, extended
  to session storage rather than copied.
- Use the native popover, as the language picker does; no new dependency.

## Testing

- Unit tests: each row of the table above, the unreadable draft, the card's facts, and link clicks not toggling the row.
- In Chrome with a real save: hover, keyboard, ware page and Back, refresh, share link, opening an own station, two tabs.

## Left to the builder

File layout, the hover delay, the card's exact styling, and how the link of a draft is compared.
