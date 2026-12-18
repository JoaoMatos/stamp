## Release

On every release, in this order:

1. Build the image of the new version.
2. Apply the migrations from that image, in a one-off container with the same variables:

   ```bash
   docker run --rm --env DATABASE_URL app pnpm db:migrate
   ```

   It applies only the migrations that have not run yet, so repeating it is safe. If it fails, do not start the new version: fix the cause and run it again. Never reset or drop the database to get past an error.

3. Start the new version. The default command of the image is the production server, listening on `PORT` on every interface:

   ```bash
   docker run --env DATABASE_URL --env PORT=3000 --publish 3000:3000 app
   ```

The migration runs while the previous version may still be serving. Keep each migration compatible with the code before it: add a column before the code uses it, and drop it one release after the code stops using it.

## Check it

| Route | Answers | Use it as |
|---|---|---|
| `GET /api/health` | `200` while the process is up. It never touches the database | Liveness check |
| `GET /api/ready` | `200` when the database answers, `503` when it does not | Readiness check: send traffic only after a `200` |

Neither route shows configuration or error details. The server logs one JSON object per line on standard output, with a request id.
