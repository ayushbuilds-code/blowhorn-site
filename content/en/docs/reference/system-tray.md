---
title: "The system tray icon"
description: "What the Blowhorn icon in the Windows system tray is for, where Windows puts it, what a click and a right click do, what each icon state means, and how to turn it off."
weight: 212
---

On Windows, Blowhorn keeps an icon in the system tray, near the clock on your
taskbar. Windows and Blowhorn's own Settings call this place the notification
area. The icon shows at a glance whether Blowhorn is working, paused or needs
you, and it opens Blowhorn's controls without opening the full window. It stays
there when you close the console, so scheduled work carries on in sight.

On a Mac the same icon sits at the top of the screen. See
[The menu bar icon](/docs/reference/menu-bar/).

## Where Windows puts the icon

Windows decides whether a new icon shows on the taskbar or waits under **Show
hidden icons**, the **^** arrow near the clock. Blowhorn's icon usually starts
there. You can drag it onto the taskbar once and it stays:
[Keep the icon in sight](/docs/how-to/set-up/install-on-windows-preview/#keep-the-icon-in-sight)
has the steps.

## Click and right click

| You do | What happens |
|---|---|
| Click the icon | The popover opens beside it: what is next, what was just done, a button for new work and the duty switches. A second click closes it. |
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
- **Quit Blowhorn** quits the app.

## What the icon tells you

Rest the pointer on the icon to read its state in words.

| Icon | What it means | The words you can read |
|---|---|---|
| The horn in full color | On duty, and nothing needs you. | "Blowhorn · live" |
| A dimmed horn with a yellow pause badge | This computer's scheduled work is paused. | "Blowhorn · paused 12 min" |
| The horn with a coral exclamation mark | An item needs you, or Blowhorn can't reach your account. | "Blowhorn · 2 need you", "Blowhorn · can't reach your account" or "Blowhorn · waiting on a Blowhorn update" |

## Settings for the icon

The settings are in **Settings** > **Background & updates**, under **Startup**:

- **Show in the notification area** keeps the icon there. It is on when you
  install Blowhorn. With it off, closing the console leaves Blowhorn running
  with no icon. Open **Blowhorn** again from the Start menu to get the console
  back.
- **Start in the notification area** starts Blowhorn with no window, only the
  icon. It needs **Show in the notification area** on.

## Related

- [The Blowhorn app, screen by screen](/docs/reference/use-the-desktop-app/) - the popover and the console in full.
- [The menu bar icon](/docs/reference/menu-bar/) - the same icon on a Mac.
- [Install the Windows preview](/docs/how-to/set-up/install-on-windows-preview/) - install it and keep the icon in sight.
- [Pause and resume posting](/docs/how-to/schedule/pause/) - every way to hold scheduled work.
