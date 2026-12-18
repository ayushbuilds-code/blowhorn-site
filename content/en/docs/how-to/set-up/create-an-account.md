---
title: "Create a Blowhorn account"
description: "Create your Blowhorn account, or sign in, from the desktop app's setup."
weight: 34
---


Your Blowhorn account lives in [Blowhorn](https://cloud.blowhorn.ai). The app's welcome has one
button for it, **Continue in your browser**, whether or not you have an
account yet. It opens Blowhorn's sign-in page in your browser:

- **If you have an account:** sign in there.
- **If you are new:** choose **Sign up** on that page, beside **Login**, and
  create your account.

Either way, the browser comes straight back to the app. There is no
separate page asking you to allow the sign-in. The browser tab says
Blowhorn received the answer: close it and return to the app, where the
step has ticked off. The app never sees your password.

If you signed in on this computer before and your sign-in ended, the button
says **Sign in** instead. It opens the same page.

## How creating an account works

- **You sign up in your browser,** on Blowhorn's own page, never in the app.
- **Google and GitHub work too:** they always run in your browser.
- **Nothing to copy or paste:** when sign-up finishes, the page hands you
  back to the app and the step ticks off.
- **Signing up with an email address adds a step:** Blowhorn sends you a
  verification email. After you follow its link, the browser goes straight
  back to the app and the step ticks off by itself. You do not need to
  switch back to the app or press anything there.
  The app waits ten minutes for the browser, the same for a sign-up as for
  a sign-in. If the wait runs out anyway, your account is kept: verify your
  email, then sign in. You do not need to create the account again.

From the command line, `blowhorn auth login --sign-up` does the same thing
and opens the sign-up page directly.


## Create an account from the command line

Agents, and anyone creating an account with no browser, use
`blowhorn auth sign-up` or `blowhorn-axi auth sign-up`. The MCP tool
`auth_sign_up` is not exposed, because account creation is
consequential. The steps are in
[Create an account as an agent](/docs/how-to/set-up/create-an-account-as-an-agent/).
The browser path remains `blowhorn auth login --sign-up`.
