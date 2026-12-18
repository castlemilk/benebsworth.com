/**
 * Production-only, env-gated analytics. Two cookieless/GA providers:
 *
 *   NEXT_PUBLIC_GA_MEASUREMENT_ID   GA4. Queues pageviews immediately into
 *                                   window.dataLayer and loads gtag/js on first
 *                                   user interaction (pointer, key, scroll, touch)
 *                                   or 5s after window load so third-party JS
 *                                   never contends with LCP or preloads ahead of
 *                                   above-the-fold assets.
 *   NEXT_PUBLIC_CF_BEACON_TOKEN     Cloudflare Web Analytics beacon. OPTIONAL —
 *                                   leave UNSET when CF Web Analytics is set to
 *                                   "automatic" injection at the edge (the
 *                                   default in this project's Terraform), so the
 *                                   beacon isn't injected twice.
 *
 * Both only render in production builds, so dev/preview ship no third-party JS.
 */
const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID
const CF_TOKEN = process.env.NEXT_PUBLIC_CF_BEACON_TOKEN
const IS_PROD = process.env.NODE_ENV === 'production'

function buildGaScript(gaId: string): string {
  const safeId = JSON.stringify(gaId).replace(/</g, '\\u003c')
  const safeSrc = JSON.stringify(
    `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`,
  ).replace(/</g, '\\u003c')
  return `(function(){var w=window,d=document,l=w.dataLayer=w.dataLayer||[];function g(){l.push(arguments)}w.gtag=w.gtag||g;g('js',new Date());g('config',${safeId});var loaded=0,timer=0,ev=['pointerdown','keydown','scroll','touchstart'];function off(){for(var i=0;i<ev.length;i++)w.removeEventListener(ev[i],load);w.removeEventListener('load',sched);if(timer)clearTimeout(timer)}function load(){if(loaded)return;loaded=1;off();if(d.querySelector('script[src*="googletagmanager.com/gtag/js"]'))return;var s=d.createElement('script');s.async=true;s.src=${safeSrc};d.head.appendChild(s)}function sched(){if(!loaded)timer=setTimeout(load,5000)}for(var i=0;i<ev.length;i++)w.addEventListener(ev[i],load,{passive:true,once:true});if(d.readyState==='complete')sched();else w.addEventListener('load',sched,{once:true})})();`
}

export function Analytics() {
  return (
    <>
      {IS_PROD && GA_ID ? (
        <script id="ga4-deferred" dangerouslySetInnerHTML={{ __html: buildGaScript(GA_ID) }} />
      ) : null}
      {IS_PROD && CF_TOKEN ? (
        <script
          defer
          src="https://static.cloudflareinsights.com/beacon.min.js"
          data-cf-beacon={JSON.stringify({ token: CF_TOKEN })}
        />
      ) : null}
    </>
  )
}
