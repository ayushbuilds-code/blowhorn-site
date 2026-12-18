---
title: "Reddit"
linkTitle: "Reddit"
description: "What Blowhorn can do on Reddit, and how each action behaves there."
weight: 227
---

Blowhorn works on Reddit in your own signed-in Google Chrome, through the Blowhorn extension. Sign in to Reddit there once, by hand. The credential Blowhorn checks is `RDDT_USERNAME`, kept in your account.

Posts to the subreddit the activity's "Destination" names as `r/<name>`; with
no subreddit the activity is skipped, never guessed. Comments when "Comment
on" holds a Reddit post or comment address. Amplifies with an upvote.

<!-- BEGIN generated limits: cargo xtask capabilities-docs; do not edit -->

## Limits

The limits Blowhorn knows for Reddit.

| Limit | Value |
|---|---|
| Title | 300 |

<!-- END generated limits -->

## Supported actions

{{< supported-actions "reddit" >}}

## Reddit posts and comments

Posting needs the subreddit in "Destination" or, for an upvote, in
"Amplify". Commenting needs a Reddit address in "Comment on" plus a
"Message Text". Both `post` and `comment` act on comment activities; an activity
already marked done is never acted on twice.

## Reading Reddit

`blowhorn find --platform reddit` searches Reddit's own search page in the
Chrome profile mapped to your Blowhorn profile, signed in as you. Blowhorn does
not read Reddit through an API, a feed or a server of its own. A search is
read-only and never signs in for you. `blowhorn watch` reads Reddit the same
way to keep watching your keywords, and a scheduled watch reads it only when
that watch allows it.

Reading is off unless `defaults.reddit_reading` is on
([configuration](/docs/reference/configuration/)). One run loads at most 10 search pages and
one profile at most 50 Reddit pages a day on a computer, the two that check who
is signed in included, 4 to 12 seconds apart before the run's pace. Reading stops for the day when Reddit sends a read to its sign-in
page, asks for a human check, or answers 403 or 429. Removed and deleted posts
are never returned.

### Subreddits you have joined

`blowhorn communities --platform reddit --profile <name>` lists the subreddits
your Reddit account has joined, from a list kept on your computer, and opens no
browser. `--refresh` reads the list again from Reddit's own joined-subreddits
page in the same Chrome profile and keeps it. That read loads up to 5 pages of
100, counts against the same 50 pages a day, and needs `defaults.reddit_reading`
on. It is never run on a timer, so the list changes only when you ask. A list
read as a different Reddit account than the profile's is never shown, and a
failed or held refresh leaves the kept list as it was. The list says when it was
read, and when Reddit had more joined subreddits than one read holds.

## Related

- [Find posts on Reddit](/docs/how-to/grow/find-on-reddit/) - turn reading on and search.
- [Watch keywords](/docs/how-to/grow/watch-keywords/) - keep searching and see only what is new.
- [All platforms](/docs/reference/platforms/) - every platform, side by side.
- [Preview and publish queued posts](/docs/how-to/publish/post-content/) - the posting run.
- [Content queue columns and activity states](/docs/reference/content-queue/) - every column each platform reads.
- [Messages and exit codes](/docs/reference/messages/) - what a refusal means.
- [Who can post as whom](/docs/explanation/eligibility/) - why a credential is permission.
- [Why Blowhorn uses your own browser](/docs/explanation/your-own-chrome/) - browser versus API.
- [You're in control](/docs/explanation/youre-in-control/) - every safety control in one place.
- [Field Manual: Reddit](https://blowhorn.ai/field-manual/reddit/) - what the Reddit feed rewards and what it penalizes.
- [Platform action matrix](https://blowhorn.ai/field-manual/action-matrix/) - safe versus risky actions, per platform.
- [Developer distribution](https://blowhorn.ai/solutions/developer-distribution/) - Reddit beside the other developer channels, for a launch.
