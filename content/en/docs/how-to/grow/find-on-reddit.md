---
title: "Find posts on Reddit"
description: "Search Reddit by keywords in your own signed-in Google Chrome, narrow by subreddit and time, and know what a stop means."
weight: 128
---

Search Reddit's own search page for posts that match your keywords. The search
runs in the Google Chrome profile mapped to your Blowhorn profile, signed in as
you, at a person's pace. It is read-only: nothing is posted, voted on or
followed.

## Before you start

- Map your Chrome profile and add the Blowhorn extension, as in
  [Map your Chrome profiles](/docs/how-to/set-up/map-chrome-profiles/). Keep the
  extension up to date: an older one cannot read Reddit.
- Sign in to Reddit in that Chrome profile yourself. A search never signs in
  for you.
- The profile needs its Reddit account recorded, so that Blowhorn can check who
  is signed in before it reads. If a search says no account is recorded, run
  `blowhorn profile status --check-sessions --profile <name>`.
- Your account needs the **Read Reddit** permission. Your organization's admin
  gives it by adding the Platform Read keychain to your role. Without it the
  search skips Reddit, says your account does not hold Read Reddit, and reads
  nothing from Reddit; a search on `all` still searches the other platforms.

## Turn Reddit reading on

Reddit reading is off until you turn it on. In the app, turn on **Reddit
reading** in Settings, Advanced. On the command line:

```bash
blowhorn config set defaults.reddit_reading true
```

To turn it off again, set it to `false`.

## Search

```bash
# See the page a search would open. Nothing is opened or read.
blowhorn find --platform reddit --profile personal --query "service mesh" --dry-run

# Newest posts first (the default).
blowhorn find --platform reddit --profile personal --query "service mesh"

# One subreddit, the top posts of the past week.
blowhorn find --platform reddit --profile personal --query "gitops" --subreddit kubernetes --sort top --window week
```

Removed and deleted posts are left out, and the results heading says how many.
Add `--json` to get one document with the posts, their addresses and whether the
search finished.

With Reddit reading on, `--platform all` searches Reddit after Bluesky and
GitHub.

## Narrow a search

| Flag | Effect |
| --- | --- |
| `--subreddit <name>` | Search one subreddit, by its name (`kubernetes` or `r/kubernetes`) or a link to it or to a post in it (`https://www.reddit.com/r/kubernetes/`); a link that names no subreddit is refused |
| `--sort latest` or `top` | Newest first (the default) or highest ranked |
| `--window hour`, `day`, `week`, `month`, `year` or `all` | With `--sort top` only |
| `--limit <number>` | Stop once this many posts are read, 1 to 100 (a number outside that is refused) |

Reddit's search page has no equivalent for the other `find` filters, such as
`--since` or `--author`, so a Reddit search refuses them by name.

## When a search stops

One run opens at most 10 search pages, and one profile at most 50 Reddit pages in
a day on this computer, with a pause of several seconds between pages. Each run
also counts the two pages that check who is signed in, so a run starts only while
at least one search page of the day is left. A run that reaches
`--limit` or the end of the results stops there.

A search also stops at the first sign that Reddit does not want the page read.
Posts read before the stop are still shown.

| What you are told | What to do |
| --- | --- |
| Reddit sent the read to its sign-in page, or nobody is signed in | Sign in to Reddit in your own Chrome |
| Reddit is asking for a human check | Complete it in your own Chrome |
| Reddit refused the read (403) or asked for a pause (429) | Leave it until tomorrow |
| Blowhorn could not read or save the day's Reddit count on this computer | Check that your user can write to Blowhorn's folder, then run it again |

After Reddit sends the read to its sign-in page, asks for a human check, refuses
or asks for a pause, Blowhorn reads no more Reddit pages for that profile until
tomorrow. The same applies once the day's 50 pages are used. A later search
that day is held, not failed: `--json` reports it as `held`, with the reason.

The day's count is kept on this computer. When Blowhorn cannot read or save it,
or cannot keep a stop Reddit asked for, the search reports a failure instead of
a hold, and `--json` gives the cause `local_state_unavailable`, because without
the count Blowhorn cannot tell how much of the day is left.

## Related

- [`blowhorn find`](/docs/reference/cli/find/) - every flag.
- [Reddit](/docs/reference/platforms/reddit/) - what Blowhorn does on Reddit.
- [Why Blowhorn uses your own browser](/docs/explanation/your-own-chrome/) - why the search runs in your Chrome.
