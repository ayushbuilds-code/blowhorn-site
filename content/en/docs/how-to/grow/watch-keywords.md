---
title: "Watch keywords"
description: "Keep searching Bluesky, GitHub and Reddit for your keywords, see only what is new each time, and mark what you have dealt with."
weight: 129
---

A watch searches Bluesky, GitHub and Reddit for your keywords as one profile,
and keeps what it finds on this computer, so each run tells you only what is
new since the last one. It is read-only: nothing is posted, voted on or
followed.

## Before you start

- You need your organization's permission to watch keywords. Ask your
  organization's admin for the **Watch Keywords** permission. Without it,
  `blowhorn watch` searches nothing and says so, and the app's New order does
  not offer **Watch keywords**. `blowhorn find` needs no Watch Keywords
  permission.
- Set up each platform the watch searches as you would for a search:
  [Find conversations on Bluesky](/docs/how-to/grow/find-on-bluesky/),
  [Find issues and pull requests on GitHub](/docs/how-to/grow/find-on-github/) and
  [Find posts on Reddit](/docs/how-to/grow/find-on-reddit/).
- To include Reddit, turn Reddit reading on: in the app, **Reddit reading** in
  Settings, Advanced; on the command line,
  `blowhorn config set defaults.reddit_reading true`. With it off, a watch on
  `all` searches Bluesky and GitHub and says Reddit was not searched, and the
  app offers no watch on Reddit. Reading Reddit also needs the **Read Reddit**
  permission: see [Let a watch read Reddit](#let-a-watch-read-reddit).

## Watch from the app

1. Press the round **+** to open New order.
2. In **Dispatch to**, pick the platforms to search: Bluesky, GitHub, Reddit or
   any mix of them. Under **Or run**, choose **Watch keywords**.
3. Pick the profile the watch searches as.
4. Type the **keywords**. Quote a phrase to keep it together. On Reddit you can
   also search one **subreddit**: type its name, such as `kubernetes` or
   `r/kubernetes`, or paste a link to it or to any post in it, such as
   `https://www.reddit.com/r/kubernetes/`. The watch saves the subreddit's name.
   A link that names no subreddit, such as a person's page or a search, is
   refused, saying so. To pick from the subreddits the profile has joined, see
   [Pick from your joined subreddits](#pick-from-your-joined-subreddits). When **sort by** is **top**, choose how far back it
   reaches with **time window**.
5. In **When to march**, choose **Now** to watch once, or **Schedule** and turn
   on **Repeat** to keep watching. A repeating watch searches one platform: with
   several picked, make one order per platform. Press **Lock it in**, then
   **Run now** or **Schedule** to send it.

### Pick from your joined subreddits

The **subreddit** field also lists the subreddits your profile's Reddit account
has joined. Type to narrow the list, then pick one; a name or link you type
yourself works as before. The same field is in the routine editor.

- **Load your subreddits** reads the list from Reddit in the profile's own
  Chrome and keeps it on this computer. It shows **as of** the day it was read,
  in a warning color once it is more than 30 days old. **Refresh** reads it
  again. The app never reads Reddit by itself: only these two buttons do, and
  opening the field only reads the list kept on this computer.
- With several profiles picked, the field lists every subreddit any of them
  joined, each tagged with the profiles that joined it. **Load** and
  **Refresh** read the profiles one after another.
- A list is shown only for the Reddit account the profile is recorded with. If
  that account changes, load the list again.
- If Reddit is signed out in the profile's Chrome, the field says so: sign in
  there, then refresh. If Reddit holds reading for the day, try again
  tomorrow. In both cases the list you had stays.
- With **Reddit reading** off, or without the **Read Reddit** permission, the
  field offers no button and says where to turn reading on or who gives the
  permission. See [Let a watch read Reddit](#let-a-watch-read-reddit).

Loading counts toward Reddit's daily page limit like a search does: two pages
to check who is signed in, then one per hundred subreddits, at most five. The
command line does the same with
[`blowhorn communities`](/docs/reference/cli/communities/).

To read what the watches found, open Activity and press **Findings** in its
toolbar. It shows only once you have a watch routine. The tabs sort findings
into **New**, **Snoozed**, **Handled**, **Ignored** and **All**. On each
finding:

- **Open** shows the discussion on its platform.
- On **New**, **Mark** opens **Mark handled**, **Ignore** and **Snooze a
  week**; each takes it off the tab. On the other tabs, **Move to new** brings
  it back.
- **Refresh** reads the findings again. The list does not refresh on its own.
- When your watches have found more than one read shows, the list says it
  shows the newest of how many.

Findings stay on the computer that ran the watch, so another computer shows its
own. Marking a finding changes nothing on the platform.

## Run a watch

```bash
# See what a watch would search. Nothing is read or kept.
blowhorn watch --profile personal --query "service mesh" --dry-run

# Bluesky and GitHub, and Reddit while Reddit reading is on.
blowhorn watch --profile personal --query "service mesh"

# GitHub only.
blowhorn watch --platform github --profile personal --query "retry storm"
```

The first line names the watch and the run. Each platform then says how many
results it read and how many are new, and lists the new ones. On the first run
every result is new; run the same command again and only what appeared since is
listed.

The same profile, platform, keywords and filters are the same watch, and a
subreddit's name and a link to it are the same filter. `--limit` changes how
many results each platform reads, from 1 to 100, not which watch it is. A number outside that range is refused, never cut to fit.

Add `--json` to get one document with the watch's name, the run number and,
for each platform, the ids of its new results.

## Keep watching on a schedule

From the command line, save the watch as a scheduled job. It needs its keywords:

```bash
blowhorn schedule save --payload '{"Command": "watch", "Profile": "personal", "Platform": "all", "Recurrence": "daily", "Params": "query=service mesh"}'
```

A scheduled watch keeps its findings under the job's number, so editing its
keywords keeps what it already found. Pausing and stopping hold it as they hold
any job: see [Pause and resume posting](/docs/how-to/schedule/pause/).

## Let a watch read Reddit

A watch reads Reddit only when your account holds the **Read Reddit**
permission. Your organization's admin gives it by adding the Platform Read
keychain to your role. It is the same for every watch: one you run yourself,
one on a schedule, and one an AI app runs for you.

Without the permission, the watch still searches the other platforms and says
Reddit was skipped because your account does not hold Read Reddit. Nothing is
read from Reddit.

## Read and mark what it found

```bash
# Everything your watches have found, newest first.
blowhorn findings list

# Only what is new in one watch.
blowhorn findings list --watch activity-42 --state new
```

Once you have dealt with a finding, mark it so it stops showing as new:

```bash
blowhorn findings mark <finding-id> handled
blowhorn findings mark <finding-id> ignored
blowhorn findings mark <finding-id> snoozed
```

A snoozed finding becomes new again after 7 days. What a discussion said is kept
for 7 days after a watch last saw it, and its link and your mark for 90. A post
seen removed or deleted is not listed again.

## When a watch stops

- Each run checks your permission first. Without it, or when it can't be
  checked (you're offline, say), nothing is searched. Run it again once you
  have the permission or are back online.
- When your organization has stopped all work, a watch reads nothing and says it
  was cancelled.
- When a run is told to stop partway, what it read before the stop is kept,
  and the platforms it had not reached yet are recorded as cancelled.
- When Blowhorn cannot read or save the day's Reddit count on this computer, the
  Reddit search fails rather than being held. Check that your user can write to
  Blowhorn's folder, then run it again.
- A Reddit read stops at a sign-in page, a human check, a refusal or a request
  to pause, as in [Find posts on Reddit](/docs/how-to/grow/find-on-reddit/#when-a-search-stops).
  The other platforms' results are still kept.

## Related

- [`blowhorn watch`](/docs/reference/cli/watch/) - every flag.
- [`blowhorn findings`](/docs/reference/cli/findings/) - listing and marking.
- [Schedule a job](/docs/how-to/schedule/schedule-a-job/) - more on scheduled jobs.
