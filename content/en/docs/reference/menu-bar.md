---
title: "The menu bar icon"
description: "What the Blowhorn icon in the macOS menu bar is for, what a click and a right click do, what each icon state means, and how to turn it off."
weight: 212
---

On a Mac, Blowhorn keeps an icon in the menu bar, at the top right of the
screen. It shows at a glance whether Blowhorn is working, paused or needs you,
and it opens Blowhorn's controls without opening the full window. It stays
there when you close the console, so scheduled work carries on in sight.

On Windows the same icon sits by the clock. See
[The system tray icon](/docs/reference/system-tray/).

<figure class="docs-figure docs-figure--narrow">
  <a href="/assets/docs/desktop-app/popover.webp"><img src="/assets/docs/desktop-app/popover.webp" alt="The Blowhorn popover open under its menu bar icon, with three stats, the New order button, NEXT UP, RECENTLY DONE, the This computer and Fleet duty switches, and the Open console button." width="760" height="876" loading="lazy" decoding="async"></a>
  <figcaption>A click on the icon opens the popover. Shown with demo data.</figcaption>
</figure>

## Click and right click

| You do | What happens |
|---|---|
| Click the icon | The popover opens under it: what is next, what was just done, a button for new work and the duty switches. A second click closes it. |
| Drop a link, image or video on the open popover | Blowhorn starts new work from it. |
| Right click the icon | A short menu opens. |

[The popover, from top to bottom](/docs/reference/use-the-desktop-app/#the-menu-bar-and-the-popover)
lists everything the popover shows and what you can drop on it.

The right-click menu has:

- **Open console** opens the full window.
- **Fix…** shows only when Blowhorn can't reach your account. It opens the
  screen that names the cause.
- **On duty** has a check mark while this computer is on duty. Choose it to
  pause this computer's scheduled work, and again to resume. It is greyed out
  while the fleet or a stop holds this computer.
- **Quit Blowhorn** quits the app. Whether scheduled work keeps running after
  that is your choice in Settings. See
  [Keep posting when the app is closed](/docs/how-to/schedule/background-service/).

## What the icon tells you

macOS draws the icon in black or white to suit your menu bar, so its shape
carries the state, not its color. Rest the pointer on it to read the state in
words.

| Icon | What it means | The words you can read |
|---|---|---|
| The horn | On duty, and nothing needs you. | "Blowhorn · live" |
| A lighter horn with pause bars beside it | This computer's scheduled work is paused. | "Blowhorn · paused 12 min" |
| The horn with an exclamation mark beside it | An item needs you, or Blowhorn can't reach your account. | "Blowhorn · 2 need you", "Blowhorn · can't reach your account" or "Blowhorn · waiting on a Blowhorn update" |

## Settings for the icon

The settings are in **Settings** > **Background & updates**, under **Startup**:

- **Show in the menu bar** keeps the icon there. It is on when you install
  Blowhorn. With it off, closing the console leaves Blowhorn running with no
  icon. Open Blowhorn again from your Applications folder to get the console
  back.
- **Start in the menu bar** starts Blowhorn with no window, only the icon. It
  needs **Show in the menu bar** on.

## Related

- [The Blowhorn app, screen by screen](/docs/reference/use-the-desktop-app/) - the popover and the console in full.
- [The system tray icon](/docs/reference/system-tray/) - the same icon on Windows.
- [Pause and resume posting](/docs/how-to/schedule/pause/) - every way to hold scheduled work.
- [Keep posting when the app is closed](/docs/how-to/schedule/background-service/) - what keeps running after you quit.
