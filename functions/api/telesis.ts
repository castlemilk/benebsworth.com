import { createUptimeHandler } from '../../integrations/uptime-embed/quick-check'

export const onRequestGet = createUptimeHandler('https://benebsworth.com', ['/', '/blog/', '/knowledge/'])
