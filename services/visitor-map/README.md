# Anonymous visitor map

This service counts browser sessions by approximate country for AXIOPHYS and PRIME-CAE. The site calls `POST /visit` once per browser session, and `GET /stats` returns rolling day, week, month, three-month, and year totals. No names or raw IP addresses are stored. The Lambda reads the request IP only to look up a country in the bundled DB-IP Country Lite database, then increments an hourly country counter in DynamoDB. Unknown countries are counted as `ZZ`. Counters expire after 400 days.

The service runs in AWS `us-east-1` as CloudFormation stack `axiophys-visitor-map`. Both sites point to the stack's API endpoint via `js/visitor-config.js`. API Gateway allows the four production origins. Browser session storage prevents refreshes and page navigation from counting again in the same session. Country figures are estimates, not unique people.

## Build and update

- `npm ci`
- `npm test`
- `npm run package`
- Upload `dist/visitor-map.zip` to a private S3 bucket.
- Deploy `template.yaml` with `CodeBucket` and `CodeKey` parameters and `CAPABILITY_NAMED_IAM`.

Update `dbip-release.json` and its SHA-1 when refreshing the free country database. The included DB-IP Country Lite data is licensed under CC BY 4.0; both map sections link to DB-IP.com for attribution. The world geometry uses Natural Earth via `world-atlas`; see `assets/visitor-map/LICENSE-world-atlas.txt`.
