# Telesis uptime embed

Show the most recent HTTP status, duration and UTC check time for a small set of public pages. A visitor can switch from Telesis Quick Check to a HEAD request from their own browser. The two views measure different requests from different locations. Each result is a point-in-time observation. Use a scheduled monitor for an uptime percentage or alerting.

## Install

Copy this directory into a React project with TypeScript and CSS Modules. The files use standard Fetch APIs. Keep the adapter on your server so you can restrict destinations and cache the response. No account token is required.

Create a Cloudflare Pages Function at `functions/api/uptime.ts`.

```ts
import { createUptimeHandler } from '../../integrations/uptime-embed/quick-check'

export const onRequestGet = createUptimeHandler('https://example.org', ['/', '/docs/'])
```

Replace the origin with your HTTPS production origin. Choose public paths without query strings or fragments. Use the same paths for the component, defined outside the render function.

```tsx
import { UptimeChecks } from './integrations/uptime-embed/uptime-checks'

const pages = [
  { label: 'Home', path: '/' },
  { label: 'Docs', path: '/docs/' },
]

export function SiteStatus() {
  return <UptimeChecks siteName="example.org" endpoint="/api/uptime" pages={pages} />
}
```

Serve the page and API on the same origin. Preview them together with Pages Functions enabled. A static HTML export alone cannot run the adapter. You can provide an optional `snapshot` array of dated `Reading` objects from the adapter. The widget labels those results as recorded if the endpoint cannot be reached. A provider error or an exhausted quota returns “No result” for that page.

## Reading the status bar

The badge and status codes describe the latest batch. Set the optional `logoSrc` to a local Telesis mark for the header. Each endpoint has 24 separate UTC clock hours, oldest on the left. The rightmost bar represents the current hour, or the final hour of a recorded snapshot. Hover, tap or use the arrow keys on a bar to inspect the hour.

- Green means every observed check that hour passed. Red means at least one failed or timed out. Grey means there was no measurement. A recovered endpoint can show a successful latest result and a red hour together.
- The Telesis adapter returns the latest batch in configured path order, followed by earlier measured hours. An unavailable latest result stays unavailable. The edge retains observations for up to 24 hours on a best-effort basis. Requests trigger checks, so quiet hours and cache eviction can leave gaps. Use scheduled monitoring for continuous coverage.
- **This browser** rechecks each minute while visible. It keeps at most one representative reading per endpoint per hour in local storage for the rolling day, preferring the latest failure within a mixed hour. If storage is disabled, the widget keeps its history in memory. The browser, provider and snapshot histories stay separate.

## Standalone HTML

For a downloadable page, replace `endpoint` with a fixed HTTPS origin and supply the recorded results.

```tsx
<UptimeChecks standaloneOrigin="https://example.org" pages={pages} snapshot={snapshot} />
```

The download starts with the recorded Telesis readings. Choosing **This browser** sends credential-free HEAD requests to the configured site. The site must allow cross-origin reads for its public pages. If a browser blocks a request, the result is “No result”. Returning to the Telesis view stops polling.

## Operational details

- Quick Check accepts up to five free checks per IP per hour. Each path uses one check on a cache miss. The adapter reuses a batch for an hour per Cloudflare edge location, including unavailable results. Separate locations can still exhaust the quota. On other hosts, configure a shared cache or a scheduled refresh before serving traffic.
- Refreshing the Telesis view reads the cached batch. The browser view checks the current origin every minute while the tab is visible, with credentials omitted. A server that rejects HEAD can return a different status from a GET.
- The adapter accepts no visitor-supplied destinations. The response contains only paths, status, HTTP codes, durations and timestamps. Only include paths you intend to make public.
- Run `npx vitest run integrations/uptime-embed` from a host project with Vitest. The tests use mocked requests and do not consume the public quota.
