---
title: "Map Blowhorn profiles to Chrome profiles"
description: "Say which real Chrome profile each Blowhorn profile belongs to on this computer."
weight: 50
aliases: [/docs/how-to/map-chrome-profiles/]
---


Tell Blowhorn which of your real Google Chrome profiles each Blowhorn
profile belongs to on this computer. Every run that drives a browser reads
the mapping first and refuses a profile without one, so mapping is the
one-time setup every browser run depends on.

Map a Chrome profile set aside for Blowhorn, not the one you browse in.
The desktop app does not offer Chrome's main profile (`Default`) for a new
mapping; a mapping an earlier setup made to it keeps working. Why is in
[Why Blowhorn uses your own browser](/docs/explanation/your-own-chrome/#a-chrome-profile-of-its-own).

A mapping is identity, never permission: it does not make a profile
eligible for any platform. Eligibility is credential existence, decided in
your account ([Eligibility](/docs/explanation/eligibility/)).

Nothing in this guide runs a browser. What each command prints and its JSON
shape are in the [Chrome reference](/docs/reference/chrome/). How a run
then reaches Chrome is
[Choose how Blowhorn reaches Chrome](/docs/how-to/settings/launch-mode/):
by default runs drive Chrome through the Blowhorn extension, with no
Attach approval and no launched browser.

## From the desktop app

Each profile on **Profiles** has a **chrome** heading. It names the Chrome
profile the mapping records and whether that mapping holds. **Change** or
**map** opens the Chrome profiles list; a directory mapped to someone else
is disabled. **Confirm** maps the same directory again when Chrome's name
or account has changed. A deleted Chrome profile has no confirm: pick
another.

The Setup screen's **chrome profiles** row reports the same state for every
profile at once.

## Open the mapped profile

Choose **open in chrome** on a profile's **chrome** heading on **Profiles**
to open a window in exactly that Chrome profile -- Chrome shows the
profile's own name and picture in the window, so it cannot be mistaken for
another one. Sign in to a platform there yourself, then come back. The
platform **Set up** steps in **Chrome profiles** offer the same button, and
theirs opens that platform's sign-in page in the profile its mapping
chooses for that platform. So do the **Set up** steps on guided setup's
**Assign troops** screen, for a Chrome profile that is already mapped; a
choice you have not confirmed there has no mapping yet, so the button
answers with that refusal until you confirm. From a terminal:

```bash
blowhorn chrome open-profile ada
blowhorn chrome open-profile ada --sign-in linkedin
```

Blowhorn asks Chrome to open the window and steps back: it drives nothing
in it and never restarts or closes Chrome. A mapping that does not hold --
no mapping, a drifted name or account, a directory Chrome no longer has --
is refused by name and nothing opens.

## Confirm troops in guided setup

The first-muster setup's **Confirm troops** step does the whole job from what
Chrome already knows. For each Chrome profile it shows the Google account,
with the account photo Chrome shows for that profile (or its first letter
when Chrome shows one of its own pictures), and the platform accounts
discovery found there, proposes the Blowhorn
profile each one becomes, and lets you mark each Chrome profile and each
account in use or not in use. Confirming the ones in use creates the
profiles that don't exist yet in your organization, each representing the
member you pick under **Which person is this?**, or nobody for a brand.
When the Chrome profile's Google email belongs to exactly one member, that
member is picked for you; there is no email to type. If Blowhorn
can't list your organization's members, the card says so and offers only
**Nobody, a brand** until you choose **Discover**; if it can't list your
profiles, the step says so above the cards, so check again before you
create one rather than make a second profile for the same person. An
existing profile is named by its id. A `chrome confirm` document that still
carries the old `email` or `subject` keys is refused by name: name the
person with `userId`. Confirm then stores the credentials in your
account, records a confirmed Chrome session for LinkedIn and Hacker News
when you're signed in there, writes the mapping with the same checks as
`blowhorn chrome map`, and links each account it found to the profile in
your account, named for its username. A LinkedIn sign-in with no saved
username is not linked here; the session check can link it later. The profile's
handles come from those accounts. A Chrome profile you mark not in use is recorded
that way and unmapped on this computer; the Blowhorn profile and its
credentials stay, and a run of every profile skips it. A profile you had
already excluded stays excluded. Marking it in use again removes that skip
only when this screen added it. An account you mark not in use is recorded
in `.blowhorn.chrome-not-in-use.json` beside your config, and a run on this
computer skips that account. Marking that account in use later clears the
skip for the Blowhorn profile, including a refusal recorded on another
Chrome profile. The credential stays.
The next time you open Confirm troops, those activities start unchecked.

A row says "Signed in" only while the site's login cookie in that Chrome
profile has not expired, and "Signed in as" only when the session itself
names the account. "Saved login for" is a username saved in that profile,
which may not be the account signed in now. "Couldn't read the sign-in in
Chrome." means Blowhorn could not open that profile's cookie file, so it does
not know whether the profile is signed in; wait a moment and choose
**Discover** again. Nothing about that sign-in is saved to your Blowhorn account
until it can be read. "Couldn't read the saved logins in Chrome." means
Blowhorn could not open that profile's saved logins (Google Chrome holds them
locked while the profile is open), so it does not know whether a username is
saved there. Whether the profile is signed in is read from the cookie file, as
above.

Bluesky and GitHub start off, because Blowhorn can't post there with a
saved login alone. Turn one on and its row asks for an app password
(Bluesky) or a token (GitHub). Paste it and choose **Check**: Blowhorn
signs in with it, stores nothing yet, and the row reads "Signed in as
@handle." once the platform accepts it. If it signs in as a different
account, choose **Use @handle** to keep the account it signs in as, or
try another one. Confirm waits until every account you turned on is
checked; if Bluesky or GitHub can't be reached, choose **Check again**
later, or turn that account off and add it from Profiles afterwards.
When Blowhorn can't make the Bluesky app password for you (see below),
the panel opens with one line saying why: not signed in to bsky.app, signed
in with an app password, a sign-in that needs bsky.app opened once, or
signed in as a different account than the profile's. In setup and in
Profiles, Check refuses an app password made without "Allow access to your
direct messages" turned on, even though Bluesky accepts it; Bluesky's page
calls it that when you add one. An app password you made before Blowhorn
needed direct messages is often one of these: make a new one with the option
on and paste that.
**Cancel** closes the row without changing a token or app password already
saved. In Profiles, the same Check runs before a token or app password is
saved, and one the profile already has for the same account counts with
no retyping.

When you make a Bluesky app password, turn on **Allow access to your
direct messages** before you copy it, so Blowhorn can send direct messages
as well as post.

Where Blowhorn can make the Bluesky app password itself, from your bsky.app
sign-in in that Chrome profile, the row says what turning it on allows
instead of asking for one, and Confirm makes it, named
`Blowhorn <profile>`. If it can't (bsky.app is signed in as another
account, or with an app password, or its sign-in needs a fresh visit), the
row says why and Bluesky is left as it was; paste an app password there,
or turn Bluesky off, and Confirm again. This works the same in setup and in
Profiles.

The survey behind the step is `blowhorn chrome discover`, and the apply is
`blowhorn chrome confirm`, which reads the confirmed assignments as JSON
on stdin - so a GitHub token or Bluesky app password typed on the step
reaches neither the command line nor the log. Discovery reads only the
allowlisted identity fields named in the
[Chrome reference](/docs/reference/chrome/#what-it-reads-and-what-it-never-reads):
never a saved password, never a cookie's value except GitHub's
`dotcom_user`, and never your history. The social links on a person's
Blowhorn account may be shown on the step for recognition; they are never
treated as permission to post.

## Before you start

- Your account is reachable from this computer: `blowhorn store` says so. The
  mapping is kept on this computer for the Blowhorn account you are signed in
  to and the organization you have selected, keyed by this computer's
  hostname, so it is the same on every terminal and in the desktop app on this
  computer, does not follow you to another computer, and is never seen or
  changed by another Blowhorn account signed in here or in your other
  organizations. After `blowhorn auth switch-organization`, map the profiles
  of the organization you switched to.
- The Blowhorn profile is in your account's profiles. `blowhorn chrome
  suggest` lists every profile your account knows; a name missing there cannot
  be mapped.
- Chrome's profile list is readable: `blowhorn chrome profiles` lists it.
  Chrome does not have to be running.

## See what Chrome has

```bash
blowhorn chrome profiles
```

```
chrome profiles (3) in /Users/you/Library/Application Support/Google/Chrome
    directory  name      account                    mapped to (on studio)
    Default    Person 1  -                          -
  * Profile 2  Ada       ada@example.com            -
    Profile 5  Grace     grace@example.com          -
  * last used
```

The **directory** column is the name a mapping records, exactly as printed.
Chrome silently creates a new, empty profile for any directory name it does
not know, so `blowhorn chrome map` refuses a directory that is not in this
list rather than recording it.

A mapping whose directory Chrome no longer lists - after you switch Chrome
data directories, or delete a Chrome profile - is named after the list as a
stale mapping, with the profile and platforms it belongs to and the exact
`blowhorn chrome unmap <profile> "<directory>"` command that removes it.
Nothing is removed silently: a run that would use a stale mapping refuses by
name, names the mappings that still hold, and gives that unmap command, so
clearing one stale mapping never needs `--replace` and never drops the
mappings that still hold.

## Let Blowhorn propose a mapping

```bash
blowhorn chrome suggest
```

```
chrome mapping proposal for studio (3 profiles); nothing is applied
  profile   directory  name   account            note
  ada       Profile 2  Ada    ada@example.com    name match
  grace     Profile 5  Grace  grace@example.com  name match
  personal  -          -      -                  none
to apply a row you agree with:
  blowhorn chrome map 'ada' 'Profile 2'
  blowhorn chrome map 'grace' 'Profile 5'
```

A row is proposed when exactly one Chrome profile's display name matches
the Blowhorn profile's name (case and punctuation ignored). Two matches are
named as ambiguous and nothing is proposed; no match is `none`; a profile
that already has a mapping keeps it and says so. The command applies
nothing. Copy the `blowhorn chrome map` line for each row you agree with.

When you have mapped profiles on another computer, the proposal is followed
by what that computer reported, read-only:

```
signed in on your other computers (read-only; nothing is applied):
  ada  x  @ada_x  signed in  on studio (connected)
to map one on this computer once you have checked it is the same person:
  blowhorn chrome map 'ada' 'Profile 2'
```

The `chrome map` line names a Chrome profile on this computer that has the same
name as the one on the other computer. Check it is the same person's Chrome
profile before you run it: nothing is mapped until you do.

## Map a profile

```bash
blowhorn chrome map ada 'Profile 2'
```

```
mapped profile ada to chrome profile 'Profile 2' 'Ada' (ada@example.com) on studio
```

The command checks three things and refuses with one sentence and exit 1
when any fails: the Blowhorn profile is in your account's profiles (`all` is
every profile, not one, so map each profile by name), Chrome has that
directory, and the directory is not already mapped to another Blowhorn
profile on this computer. Then it records the display name and signed-in
account Chrome shows for the directory and prints what it recorded.

Mapping also pairs the profile. The command opens the Blowhorn extension's
pairing page in that Chrome profile and prints:

```
opened the pairing page in chrome profile 'Profile 2'; once paired it offers the Blowhorn side panel, and then runs for profile ada are checked against that chrome profile
```

Once the profile is paired the page offers to open the Blowhorn side panel in that window. From then on a run for `ada`
refuses before it does anything if Chrome is on another profile. When the page
could not be opened, the command says why and what to run once Chrome is open
on that profile. See [Pairing](/docs/reference/chrome/#pairing).

Quote a directory name that contains a space. Add `--dry-run` to run the
checks and record nothing (and open no pairing page); add `--json` for the
recorded activity and the pairing result as JSON.

The mapping is also sent to your Blowhorn account, so a sign-in on this
computer gets it back if the mapping file is lost, and your other computers
can see it. Only the Chrome profiles you map are sent, with or without a
sign-in in them. When your account cannot be reached, the mapping is still
made, one `Blowhorn:` line says it was not sent, and the next change or
sign-in sends it. See
[Chrome profile mappings in your account](/docs/reference/chrome-profile-mappings/).

A profile can have more than one Chrome profile on a computer, for example
Work and Personal signed in to different accounts. Mapping another directory
adds it; `--replace` makes the new one the profile's only mapping. Mapping a
directory the profile already has refreshes the recorded name and account,
which is how you confirm a profile after Chrome's name or account changed.

With more than one, say which Chrome profile each platform uses:

```bash
blowhorn chrome map ada 'Profile 2'                       # Personal: every platform not named elsewhere
blowhorn chrome map ada 'Profile 7' --for linkedin,slack  # Work: LinkedIn and Slack
```

A run uses the Chrome profile mapped `--for` its platform; else the only one;
else the one mapped with no `--for` (or `--default`). Otherwise it stops and
names the command that chooses one. Naming a platform with `--for` moves it
off the profile's other mappings on that computer, and `--for` replaces
the list: a platform the directory had and the new list leaves out is no longer
chosen for it, which `chrome map` and its `--dry-run` name. A
directory still held by a profile you have since deleted is released the
moment you map another profile to it; the command says so.

## Check the mappings

```bash
blowhorn profile status --chrome
```

```
| Profile | Linkedin | X | ... | Chrome              | Notes |
| ada     | valid    | - | ... | Profile 2           |       |
| grace   | -        | - | ... | Profile 5 (drift)   |       |
| personal    | -        | - | ... | -                   |       |
```

The Chrome column shows the mapped directory and, when its recorded
identity no longer holds, why:

| shown | meaning | what to do |
| --- | --- | --- |
| `Profile 2` | mapped, and the name and account Chrome shows still match the ones recorded | nothing |
| `Profile 5 (drift)` | Chrome now shows a different display name or signed-in account for that directory | check the profile in Chrome, then `blowhorn chrome map grace 'Profile 5'` to confirm the new identity |
| `Profile 5 (missing)` | Chrome no longer has that directory | `blowhorn chrome profiles` names it as a stale mapping with its exact `blowhorn chrome unmap` command; remove it, or map the profile to a directory Chrome still lists |
| `Profile 5 (unknown)` | Chrome's profile list could not be read, so the identity cannot be checked | `blowhorn chrome status`, then fix what it names |
| `-` | no mapping on this computer | `blowhorn chrome map <profile> <directory>` |

`blowhorn chrome profiles` shows the same thing from Chrome's side, in its
`mapped to` column. A profile whose mapping does not hold is refused by
name: `ERROR` and a non-zero exit when you named the profile, one
`WARNING` line and the walk continues when `--profile all` reached it.
Nothing falls back to another profile or to a Blowhorn-owned folder.

## When an account moves to another Chrome profile

It is easy to sign out of a platform in one Chrome profile and sign in again in
another without noticing that Blowhorn is mapped to the first. Before an
activity acts, Blowhorn checks who is signed in on the mapped Chrome profile.
When that is another account, nothing is sent. When nobody is signed in,
Blowhorn first signs in there with the stored sign-in, and the activity goes on
if that works. It does not sign in, and stops, when the account appears to have
moved, or when another profile is signed in to the platform and its saved
sign-ins could not be read, so it may be this account. When it stops, the
message says what your other Chrome profiles show:

| the message says | what it means | what to do |
| --- | --- | --- |
| the account appears to have moved to a profile | that Chrome profile is signed in to the platform, and the only sign-in it has saved for it is this account's | sign in again on the mapped profile, or run the `blowhorn chrome map` command the message gives |
| a sign-in for this account is saved in a profile | it is saved there, but Chrome's files do not show it signed in | check that profile in Chrome |
| the platform is also signed in in a profile | Chrome's files do not say as which account | check that profile in Chrome |
| the platform is signed in in a profile whose saved sign-ins could not be read | Chrome locks them while that profile is open, so Blowhorn cannot tell whether it is this account | check that profile in Chrome, then sign in again on the mapped profile, or close the other one and run again |
| a profile's files could not be read | Blowhorn does not know what is signed in there | check that profile in Chrome |
| your Blowhorn account also records it in a profile | an earlier check or mapping placed the account there | check that profile in Chrome |

Blowhorn never changes a mapping on its own. This check applies when Blowhorn
drives your Chrome through the extension or attaches to it (the `cdp` launch
mode, or `auto` when Chrome is ready). A `persistent` run uses Blowhorn's own
Chrome folders, so it does not look through your profiles.

## Remove a mapping

```bash
blowhorn chrome unmap ada
blowhorn chrome unmap ada 'Profile 7'   # when ada has more than one
```

Only your account's row goes. Nothing under Chrome's directory is touched, and
the Chrome profile keeps its sessions. Your Blowhorn account learns of the
removal too, so a later sign-in does not bring the mapping back.

## Get your mappings back on this computer

Sign in again (`blowhorn auth login`). When the mapping file on this computer
is gone, the sign-in rebuilds this computer's own mappings from your Blowhorn
account and prints one `Blowhorn:` line saying how many. A mapping whose Chrome
profile is gone or renamed on this computer is named and not rebuilt; map it
again. Mappings from your other computers are never copied here.

## The Chrome extension in that profile

A mapping does not install the Chrome extension. Chrome keeps an extension
per Chrome profile, and the Blowhorn extension drives only the profile it
is installed in, so install it in every Chrome profile you post from.
Install it before you map, or map again afterward, so the pairing page has an
extension to land in.

## When your account cannot be reached

`chrome profiles`, `chrome map`, `chrome unmap`, `chrome suggest`,
`chrome discover`, `chrome confirm`, `chrome open-profile` and
`profile status --chrome` each read your account, so each ends with your account's one named sentence and exit 3 when it is unreachable, even when
Chrome's profile list cannot be read either, because your account is asked
first. `chrome status` never opens your account.

## Related

- [Sign a profile in to each platform](/docs/how-to/set-up/platform-accounts/) - after the
  mapping, the sessions and credentials each platform needs.
- [Chrome reference](/docs/reference/chrome/) - every `chrome` command
  and JSON shape.
- [Eligibility](/docs/explanation/eligibility/) - why a mapping alone
  lets a profile post nowhere.
