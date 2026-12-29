# Turnierfinder

A personal overview of upcoming table tennis tournaments in the German federations WTTV and TTVN:
andro WTTV-Cup, TTVN-Race and open club tournaments. They can be filtered by region, weekday,
tournament type, free spots and the user's own Q-TTR rating. Filters are stored in the browser.

Site (in German): <https://kerueter.github.io/mytt-tournament-crawler/>

## How it works

click-TT offers no API. GitHub Actions therefore parses the public tournament calendars about every
three hours during the day, writes `tournaments.json` and publishes it together with the site on
GitHub Pages. Filtering happens in the browser.

| Folder | Content |
|---|---|
| `src/crawl` | Fetching and parsing click-TT |
| `src/shared` | Data types and filter rules |
| `src/site` | User interface |
| `test` | Tests, which only use saved pages |

## Development

Requires Node.js 22.18 or later.

```sh
npm ci
npm test
npm run typecheck
npm run build                      # site to dist/
npm run crawl                      # real tournaments to dist/, takes about a minute
npx esbuild --servedir=dist        # view the site locally
```

## One-time setup

Under **Settings → Pages → Build and deployment**, choose **GitHub Actions** as the source. Then start
the workflow once by hand under **Actions → Publish site**.

## Troubleshooting

If a crawl fails, the last good version stays online, and after 24 hours the site warns about outdated
data. The reason is shown under **Actions → Publish site**:

- **"Tournament table not found" or "Missing columns"**: click-TT has changed its layout, adjust `src/crawl`.
- **"Status 404" for a series**: the series has an unexpected name, see `src/crawl/sources.ts`.
- **"Request failed"**: click-TT was unreachable, the next run tries again.
- **No more runs**: GitHub has disabled the schedule, enable it again there.
