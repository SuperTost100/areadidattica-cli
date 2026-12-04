# The phone app stays signed in

Logging in with areadidattica doesn't sign you out of the PoliTO Students app on your phone. This was tested on a real account on 2026-10-13, and the phone app stayed signed in after areadidattica logged in.

## Why it doesn't

- areadidattica logs in with its own client id and the device name `areadidattica`, so PoliTO sees a second device, not a replacement for your phone.
- It sends no push token, so push notifications keep going to the phone only.
- It logs in once and keeps the token. Even if PoliTO allowed one session per account, the phone would be signed out at most once, not on every call.

## Check it on your own account

1. Open the PoliTO app on your phone and make sure you're signed in.
2. Run `npm run live-check -- --fresh-login` (see [Live check](server.md#live-check)).
3. Pull to refresh the notifications on your phone. If the app asks you to sign in again, logging in here signed the phone out.
