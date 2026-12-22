# Security

## Report a vulnerability
Please don't open a public issue. Use [private vulnerability reporting](https://github.com/Punosie/DhanMantri/security/advisories/new) and include:

- what an attacker could do
- the steps to reproduce it
- the affected URL, file or version

Only the latest version on `main`, which is the deployed one, receives fixes.

## How the app handles data
- Everything works without an account. The watchlist and practice portfolio then stay in the browser.
- After signing in with Google, the server stores only the watchlist and practice trades, under the Firebase user ID. **Delete my data** in the account menu removes them.
- Every request for user data needs a Firebase ID token, which the API verifies against Google's public keys.
- The Firebase web config is public by design. The database URL and the news key exist only in server settings.
