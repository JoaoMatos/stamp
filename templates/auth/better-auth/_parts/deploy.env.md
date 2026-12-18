Sign-in also needs:

| Variable | Value |
|---|---|
| `BETTER_AUTH_SECRET` | At least 32 random characters, for example from `openssl rand -base64 32`. Changing it signs everyone out |
| `BETTER_AUTH_URL` | The public address of the app, such as `https://app.example.com`. Without it, sign-in only answers requests sent to localhost |
