---
title: "The Blowhorn app, screen by screen"
description: "The menu-bar popover, the console screens, Setup, Settings, and what each one does."
weight: 211
---

What each part of the Blowhorn desktop app shows and does. For step-by-step
tasks, follow the how-to guides under [Related](#related).

## The app at a glance

The app has two parts: a small popover that opens from the Blowhorn icon in the
menu bar, and a full window called the console. The sketch below numbers the
console's main areas.

<figure class="docs-figure">
  <a href="/assets/docs/desktop-app/desktop-app-layout-annotated.webp"><img src="/assets/docs/desktop-app/desktop-app-layout-annotated.webp" alt="Layout sketch of the Blowhorn console window with numbered callouts: 1 window controls, 2 the rail on the left, 3 the screen toolbar, 4 the main area, 5 a details window, 6 the footer, 7 the New order button, 9 the notice line." width="1600" height="1095" loading="lazy" decoding="async"></a>
  <figcaption>The console layout, from the Blowhorn design file. The app may differ in small details.</figcaption>
</figure>

- **1. Window controls.** Close, hide and resize, as in any Mac app.
- **2. The rail.** The column on the left: the places you can go, this computer's
  duty switch and your account button.
- **3. The screen toolbar.** The screen's tabs and filters, its one button,
  and **Search** with its `⌘K` chip (`Ctrl+K` on Windows) in the upper right corner.
- **4. The main area.** The screen's list, table, calendar or cards.
- **5. Details window.** Clicking a row opens its details over the screen.
- **6. The footer.** A status line at the bottom of some screens.
- **7. The New order button.** The round **+** in the lower right of every
  screen.
- **8. The dimmed layer.** The screen dims behind an open window, such as New
  order. It is not drawn in the sketch.
- **9. The notice line.** Appears under the toolbar only when something needs
  you, such as an outage.

## The menu bar and the popover

The icon itself has its own page for each system:
[The menu bar icon](/docs/reference/menu-bar/) on macOS and
[The system tray icon](/docs/reference/system-tray/) on Windows. They say what a click and a
right click do and what each icon state means.

<figure class="docs-figure docs-figure--narrow">
  <a href="/assets/docs/desktop-app/popover.webp"><img src="/assets/docs/desktop-app/popover.webp" alt="The Blowhorn menu bar popover showing the header with help, settings and quit icons, three stats, the New order button, NEXT UP with three items, RECENTLY DONE with three posts, the This computer and Fleet duty switches, and the Open console button." width="760" height="876" loading="lazy" decoding="async"></a>
  <figcaption>The popover, opened from the Blowhorn icon in the menu bar. Shown with demo data.</figcaption>
</figure>

From top to bottom, the popover shows:

- **The header:** a `?` that says what the popover is for, **Settings** and
  **Quit**.
- **The scheduler line:** **Working now** while a check runs, or **Last check**
  and when it finished.
- **Three stats:** items that need you, runs in the last seven days, and the
  success share for that week. A dash means no runs or no reading.
- **New order**, or **New activity** when Major Blowhorn is off in Settings.
- **NEXT UP:** the next three due items. **open ›** opens one in Activity, and
  **N more ›** opens the rest in Activity.
- **RECENTLY DONE:** the three newest posts from the last seven days. **↗**
  opens a post's proof link in Google Chrome, and **N more ›** opens the rest
  in Content's **Sent** tab.
- **Duty:** the **This computer** and **Fleet** switches. Each name opens its
  screen.
- **Open console**, and an update card when a new version is ready.

A notice line appears under the header when something needs you, such as an
outage. To stop everything, use the [Posture](#posture) screen or
`blowhorn stop --all`.

<figure class="docs-figure docs-figure--narrow">
  <a href="/assets/docs/desktop-app/popover-off-duty-design.webp"><img src="/assets/docs/desktop-app/popover-off-duty-design.webp" alt="Design of the popover while this computer is off duty: an OFF DUTY board says what holds this computer and lists four waiting items, above RECENTLY DONE and the duty switches." width="760" height="1098" loading="lazy" decoding="async"></a>
  <figcaption>Off duty, the <strong>OFF DUTY</strong> board replaces <strong>NEXT UP</strong>. From the design file.</figcaption>
</figure>

While this computer is off duty, the **OFF DUTY** board replaces NEXT UP. It
says what holds this computer (its own switch, the fleet, quiet hours or a
stop) and lists the first waiting items. NEXT UP comes back when you go on
duty again.

### Drop a link, image or video

Drop something on the popover to start from it:

- **A link to a post or comment** on LinkedIn, X, Reddit, Bluesky, Slack or
  GitHub opens the engage sheet. It offers only the verbs that platform takes:
  Respond, Amplify or both. Only profiles with an active account on that
  platform are offered.
- **Any other link,** such as a Hacker News item, starts a new order from the
  page's title and summary.
- **An image or video** starts a new order.
- **Anything else** is refused with "Links, images or video only".

Respond or Amplify writes an approved item, due now, for each profile you pick.
**Undo** stays available for 10 seconds.

**New order** reads the page in front from the Blowhorn extension in Google
Chrome. An open post opens the engage sheet, and any other page starts a new
order from that page. Without the extension, New order still opens, and any
kind that needs the extension says so with **Install the extension** and **Try
again**.

When an update is ready, **Update** on the popover's update card installs it
and relaunches the app. See [Update Blowhorn](/docs/how-to/manage/update-blowhorn/).

## The console

<figure class="docs-figure">
  <a href="/assets/docs/desktop-app/console-home.webp"><img src="/assets/docs/desktop-app/console-home.webp" alt="The Blowhorn console on Home: the rail on the left with Dashboard, Activity, Profiles, Performance and Posture, a duty switch and the account button; in the main area a note from Major Blowhorn, the Fleet card with three computers on duty, and a Your results card; the round plus button in the lower right." width="1400" height="1141" loading="lazy" decoding="async"></a>
  <figcaption>The console on Home, with the rail on the left. Shown with demo data.</figcaption>
</figure>

The console is the full window. Open it from the popover. The rail lists five
places:

- **Dashboard**, which opens Home.
- **Activity**
- **Profiles**
- **Performance**
- **Posture**

Each screen reads live state when it opens. Until you are signed in and the
extension is ready, every place but Home is locked. See
[Set up Blowhorn at first muster](/docs/how-to/set-up/first-muster-setup/).

### Search and commands

Press `⌘K` (`Ctrl+K` on Windows), or choose **Search** in the upper right of a
screen, to open the command box. Type to narrow what it lists, use the arrow
keys to pick and press Return to run it.

- **Filter this screen.** On Activity, Routines, History and Profiles, the first
  line filters the screen's list for what you typed. The filter then shows as a
  chip beside **Search**. Click its **x** to clear it.
- **This screen's other actions.** For example, Reload activity and Capture a
  page from Chrome on Activity, Add sample routines on Routines, and
  Re-authenticate all profiles on Profiles.
- **Go anywhere.** Every place on the rail, This computer, Setup and Settings,
  plus New activity (`⌘N`, or `Ctrl+N` on Windows).

Lists that update on their own, such as History, have no Refresh button.
Activity reads again when you come back to the window.

### The duty switch

The switch at the bottom of the rail covers this computer only: **On duty** or
**Off duty**. Press it, or press ⌘⇧P, to change it. Hover it to see the next
scheduled run.

If the background service is not running, a line with a red light appears above
the switch: **Blowhorn service is not running on this computer**. Nothing
scheduled goes out until the service runs again. Click the line to open
[This computer](#this-computer), which says why and offers the fix. To take
every computer off duty, see [Pause and resume posting](/docs/how-to/schedule/pause/).

### The account button

The account button under the switch shows your photo or initials, your name,
and your organization and plan, for example "Acme · Free plan". It opens a menu
with:

- **Your account and plan**, which opens your account at
  [cloud.blowhorn.ai](https://cloud.blowhorn.ai).
- **Switch organization**, when you belong to more than one.
- **Settings** (⌘,).
- **Debug**, which opens the [Debug area](#debug-area-and-support).
- **Help and docs**.
- **Sign out**.

The menu works from the keyboard: the arrow keys move, Return chooses and Esc
closes.

When Blowhorn can't read who is signed in, the button says **Your account** with
a warning dot, and Search and the **+** button are hidden. Blowhorn tries again
by itself, after a few seconds at first and then every minute, and everything
comes back when the read answers. To try at once, choose **Try again** in the
menu. Once you have finished setup, Home and the menu bar also say
**Couldn't check your sign-in**, and Home has its own **Try again** in the lower
right corner.

## New order

The round **+** button in the lower right of every screen opens **New order**.
You can also press ⌘N, or Ctrl+N on Windows. Press and hold the button to fan
out shortcuts for each kind of order and each connected platform. When Blowhorn
can't read which accounts are connected, the fan offers every platform.

<figure class="docs-figure">
  <a href="/assets/docs/desktop-app/console-new-order.webp"><img src="/assets/docs/desktop-app/console-new-order.webp" alt="The New order window over the dimmed console, open on step 1 Dispatch to with platform tiles for LinkedIn, X, Reddit, Bluesky, Slack and GitHub, and the later steps From the desk of, The message, Landing zone and When to march waiting below." width="1400" height="1141" loading="lazy" decoding="async"></a>
  <figcaption>New order open on its first step, <strong>Dispatch to</strong>.</figcaption>
</figure>

An order is a form you fill in one step at a time. A finished step folds to a
one-line summary, and you can press it to change it.

1. **Dispatch to.** Pick one or more platforms: LinkedIn, X, Reddit, Bluesky,
   Slack, GitHub or YouTube. Then pick the kind of order. **Compose a dispatch** is a
   post, **Answer the line** is a reply to a link, and **Rally the troops**
   amplifies a link. Only kinds that every picked platform supports are
   offered. **Or run** lists one-off actions, such as **Accept invitations** on
   LinkedIn, **Follow accounts** on X, or **Collect analytics** on YouTube.
   **Watch keywords** searches Bluesky, GitHub and Reddit, and shows only with
   your organization's permission. See
   [Watch keywords](/docs/how-to/grow/watch-keywords/).
2. **From the desk of.** Pick one or more profiles. Each profile sends its own
   copy to each platform, so two platforms from two profiles makes four posts.
3. **The message.** Type the post, with a character count. Type `@` to tag
   someone. **Who's who** then asks you to confirm each tag's handle on each
   platform. LinkedIn can't carry tags yet, and YouTube takes none, so tags go
   to both as plain text. A
   **Radio net** sketches a conversation between profiles, but cannot deploy yet.
4. **Landing zone.** Drop or paste images or videos, or choose **LZ clear** for
   none.
5. **When to march.** Choose **On my mark** to send now, or pick a date and
   time. **Repeat it?** turns the order into a routine. See
   [Schedule a job](/docs/how-to/schedule/schedule-a-job/).

The buttons at the bottom:

- **Post now** or **Schedule** adds one post per platform and profile to the
  queue. Where your posts wait for
  [approval before publishing](/docs/reference/configuration/#approval-before-publishing),
  the button reads **Send for approval**.
  An action, such as **Watch keywords** or **Follow**, posts nothing, so its
  button reads **Run now** and the line beside it says when it runs.
- **Dry fire** rehearses the order. For each platform and profile, it opens the
  profile's browser, checks the sign-in and stops before composing. API-backed
  platforms open no browser and stop before sending. It saves nothing and ends
  with "Nothing was posted." Dry fire is for posts, not actions.
- **Hold in reserve** saves the posts unapproved, so nothing goes out until
  someone approves them in Activity.
- **Cancel** closes the order without saving.

After you deploy, the debrief lists each platform and when its posts go out.
**Debrief** opens Performance on this order's posts. If a platform
refuses, the debrief lists each refusal with **Re-engage** to retry or
**Withdraw** to drop it. What already went out is never sent twice.

## Activity

<figure class="docs-figure">
  <a href="/assets/docs/desktop-app/console-activity.webp"><img src="/assets/docs/desktop-app/console-activity.webp" alt="The Activity screen in List view: a toolbar with Filters, List and Calendar, and a table of posts and routines with columns for number, platform, profile, status, when it goes out and a preview." width="1400" height="1141" loading="lazy" decoding="async"></a>
  <figcaption>Activity in <strong>List</strong> view. Shown with demo data.</figcaption>
</figure>

Activity holds every post, routine and past run in one place.

- **List** and **Calendar** show the same items. Calendar has day, week and
  month views.
- The first time Activity or its routines load, **List** shows the first rows
  while the rest are read, and the footer says "loading the rest". Scrolling to
  the end shows more as they arrive. Counts and the calendar wait for the whole
  list, so a number you see is never a partial one.
- **Filters** narrows by time (Past, Upcoming), recurrence (Once, Recurring),
  status and date range.
- **Findings** shows once you have a keyword watch routine. It lists what
  your watches found, newest first, in **New**, **Snoozed**, **Handled**,
  **Ignored** and **All** tabs, with the number of new findings beside the
  title. Each finding has **Open**; on **New** it also has **Mark**, which
  opens **Mark handled**, **Ignore** and **Snooze a week**, and on the other
  tabs **Move to new**. See
  [Watch keywords](/docs/how-to/grow/watch-keywords/#watch-from-the-app).
- **History** is Activity with Past on and Upcoming off. Click a run to see
  what ran, how it ended and its log. A run that went through but did less
  than expected is marked done with a one-line result beside it, such as
  "Sent 0: Acme has no invite credits right now".

Click any item to open its details. Edits save as you make them.

- **A post** shows its message, where and when it goes out, and its result
  once sent. **Approve** or **Hold back** sits in the footer.
- **A routine** shows **What**, **When**, **Rules** and **Log** rows. Use
  **Do it now** to run it, the state pill to put it **On hold**, or its duty
  switch to hold just that routine. **Log** shows the last run's log when that
  run was on this computer, for about two weeks after it. A log stays on the
  computer that did the run, so for a run on another one, open the app there.
- **A routine left for another computer** says so under its status in the
  list and at the top of its details. A Windows computer cannot run every kind
  of routine yet, so it leaves the ones it cannot run for another computer. The
  routine stays scheduled, its next time goes by and nothing has failed.

Drag a routine on the calendar to move its next run. Times after the next one
are dashed because they are estimates.

## Profiles

<figure class="docs-figure">
  <a href="/assets/docs/desktop-app/console-profiles.webp"><img src="/assets/docs/desktop-app/console-profiles.webp" alt="The Profiles screen: tabs for All, Needs you and Excluded, buttons to check and re-authenticate all profiles, and one row per profile with dots for its Chrome profile and each platform, plus when it was last checked." width="1400" height="1141" loading="lazy" decoding="async"></a>
  <figcaption>Profiles, one row per profile. A gold dot marks something that needs you. Shown with demo data.</figcaption>
</figure>

Profiles lists every profile and the state of its accounts. Click a profile to
open it. It has three tabs:

- **Accounts:** each connected account. One that needs you reads **Reconnect**.
- **Browser:** the Google Chrome profiles on this computer. Turn each one on or
  off for Blowhorn, sign in to accounts, and set up YouTube. An account's last
  check, such as **Session valid**, shows only on the Chrome profile Blowhorn
  uses for that account. Another Chrome profile names the one in use, such as
  **On in Work.** When the profile has several Chrome profiles and none is
  chosen for an account, Blowhorn won't use that account until you choose one:
  the account is off on every Chrome profile, each reads **Choose which Chrome
  profile to use for X**, and turning it on in one Chrome profile chooses it.
  On the Browser tab, a Bluesky switch says what turning it on allows: Blowhorn
  can post, reply, follow and send direct messages as that account. If you are
  signed in to bsky.app in that Chrome profile with the account's own
  password, you paste nothing: saving the card makes the app password, named
  `Blowhorn <profile>`. If Blowhorn can't make it, Bluesky is left as it was
  and the row says why in one line, with **Add app password** to paste one
  instead. Setup's Confirm troops step works the same way. Any other case opens
  the app password panel, which
  starts with one line for its case: not signed in to bsky.app, signed in with
  an app password, a sign-in that needs bsky.app opened once, or signed in as a
  different account than the profile's. In setup and in Profiles, an app password
  you paste must have "Allow access to your direct messages" turned on, or the
  check refuses it and says so, even one you used before.
- **About:** the name, description and who the profile is for, and **Delete**.

Profiles shows the profiles of the organization you are signed in to. When it
has none, the screen names that organization and, if you belong to others,
points you to **Switch organization** in the account menu. A warning at the
bottom of the screen means Blowhorn could not read your profiles' accounts
right now, not that you have no profiles.

See [Map Blowhorn profiles to Chrome profiles](/docs/how-to/set-up/map-chrome-profiles/).

## Home

Home has two tabs:

- **Today:** whether Blowhorn is working and whether it needs you, your results,
  recent activity and what went wrong. The **Fleet** card lists every computer
  with its own duty switch. **Needs you** offers **Reconnect** for any account
  that has signed out. While setup is unfinished, the button that takes you back
  to it, such as **Finish setting up**, is in the lower right corner.
- **Resources:** tips, videos and the latest articles from Blowhorn.

## Performance

<figure class="docs-figure">
  <a href="/assets/docs/desktop-app/console-performance.webp"><img src="/assets/docs/desktop-app/console-performance.webp" alt="The Performance screen: a period trend, six figures, and cards for the top post, the best time and where it lands." width="1400" height="1141" loading="lazy" decoding="async"></a>
  <figcaption>Performance.</figcaption>
</figure>

**Performance** shows how the period went. Pick 30 days, 90 days or 12
months, a day, week or month grain, and all accounts or one. The chart draws
impressions, engagement or followers, and Compare adds the previous period as
a dashed line. Six figures sit under it: followers, engagement, clicks,
reach, posts and click rate. A figure that was not collected says "Not
collected yet". Engagement opens the rate by platform or by type. Three cards
name the top post, the best time to post, and where the impressions landed.
**Details** holds activity per profile, follower health, LinkedIn pages, the
HTML report and **Collect now**. The screen refreshes every 60 seconds. The
trend, the engagement chart and the charts inside Details each have
**Export**, which saves a PNG or a CSV. With no readings yet, the
screen draws no figures: it offers **Collect now**, which takes the first
readings. See
[Collect and read your analytics](/docs/how-to/measure/analytics/).

## This computer

Open This computer from its row on Home's Fleet card, or from the warning line
above the duty switch. It shows whether this computer is on duty, the
background service's state, the engine's version, and the Blowhorn extension
in each Chrome profile.

When something is wrong, it offers the one fix, such as **Register the
service** or **Start the service**. Its **Troubleshooting** tab shows the
service's log. See
[Keep posting when the app is closed](/docs/how-to/schedule/background-service/).

## Posture

<figure class="docs-figure">
  <a href="/assets/docs/desktop-app/console-posture.webp"><img src="/assets/docs/desktop-app/console-posture.webp" alt="The Posture screen on its Rules tab: a slider with Major Blowhorn at three positions set to Weapons tight, and below it a grid of profiles and platforms showing each one's preset, such as Safety on, Weapons tight, Weapons free or Warming." width="1400" height="1141" loading="lazy" decoding="async"></a>
  <figcaption>Posture on its <strong>Rules</strong> tab. Shown with demo data.</figcaption>
</figure>

Posture holds every rule and limit Blowhorn keeps. **Take leave for the
fleet** and **Stop everything** sit beside its tabs.

- **Rules:** a slider sets how carefully Blowhorn works for everyone:
  **Safety on** (slow), **Weapons tight** (normal) or **Weapons free** (fast).
  A grid below sets a different choice for one platform, one profile, or one
  profile on one platform. A filled chip is a choice; a dashed chip is inherited.
  See the precedence rules below.
- **Limits:** pace, daily caps, quiet hours, dry fire, typing and pointer
  timing. Each saves as you change it. **Require approval before publishing**
  is a Team plan feature: it shows off and cannot be turned on until your plan
  includes it. Hover or focus it for a link to the plans.
- **Protection:** what happens when a platform pushes back, what the last check
  held back, where your sign-ins live, and what Blowhorn will never do.

See [Choose your rules of engagement](/docs/how-to/settings/choose-your-rules-of-engagement/)
and [Which choice wins](/docs/reference/configuration/#which-choice-wins).

## Settings

Open Settings from the account menu, the menu-bar popover's gear, or press
⌘,. It opens as a window over the screen you are on, with its sections listed
down the left. Changes save as you make them, so there is no Save button. Close
it with the X or Esc and you are back where you were.

- **General:** appearance, notifications, Major Blowhorn, sounds and usage
  sharing. See [Change how the app looks](/docs/how-to/settings/appearance/).
- **Connections:** your Google Drive connections: connect, check again, rename
  and disconnect. See [Connect Google Drive](/docs/how-to/set-up/connect-google-drive/).
- **Background & updates:** startup, staying on duty after you quit, the
  update channel and uninstall.
- **Setup:** guided setup and the extension card, which sets the
  [extension mode](/docs/reference/chrome/#extension-mode-classic-or-background).
- **Advanced:** app paths and engine defaults.

Settings edits the same `.blowhorn.yaml` file the command line reads. See
[Settings and configuration](/docs/reference/configuration/).

## Setup

Setup is a checklist the app opens on when its engine is not ready. It checks
the engine, your organization connection, your Chrome profiles, and whether
this computer is on duty. Each row reports ok, warn or off, with the fix that
clears it. You can map Chrome profiles and register the background service
right from this screen.

If you are setting up for the first time, the app opens guided setup instead.
See [Set up Blowhorn at first muster](/docs/how-to/set-up/first-muster-setup/).

## Debug area and support

Something wrong? Send the team a diagnostics package from the app. No terminal needed.

1. Open the account menu, choose **Debug**, and find the **Support** card.
2. Click **Send diagnostics to support**. The dialog walks four steps:
   1. Build the package on this computer. Nothing is uploaded.
   2. Review every included file.
   3. Say what happened. Choose "No, send anonymously" or "Yes, respond to me" (asks for your email, name optional).
   4. Check the frozen request and the archive checksum, then Send.

Sending opens a support ticket with the team, and the dialog shows your case reference. Keep it if you write in. Replies go only to people who chose "Yes, respond to me", and we do not promise a response time. Anonymous cases are read but get no reply. A failed send keeps its state, so Try again resumes the same case without a duplicate. If support turns the case down, Try again cannot help, so the dialog offers Start over: a new package and a new case, keeping what you wrote.

What the package holds, and the matching CLI flow: [Reviewed support packages](/docs/reference/support-packages/).

## Related

- [Set up Blowhorn at first muster](/docs/how-to/set-up/first-muster-setup/) - guided setup.
- [Map Blowhorn profiles to Chrome profiles](/docs/how-to/set-up/map-chrome-profiles/) - the Setup panel behind the mapping.
- [Schedule a job](/docs/how-to/schedule/schedule-a-job/) - routines in Activity.
- [Pause and resume posting](/docs/how-to/schedule/pause/) - duty switches, leave and stop.
- [Choose your rules of engagement](/docs/how-to/settings/choose-your-rules-of-engagement/) - the Posture screen in practice.
- [Settings and configuration](/docs/reference/configuration/) - every option the app edits.
- [Reviewed support packages](/docs/reference/support-packages/) - what a support package holds.
- [How Blowhorn works](/docs/explanation/how-it-works/) - app, engine, extension and store.
- [Install the app](/docs/how-to/set-up/install-the-app/) - get the app onto a Mac.
- [The Chrome extension, at a glance](/docs/reference/use-the-chrome-extension/) - the side panel, its layout, and the toolbar button.
