import type { Category } from "../types";

export interface Tracker {
  vendor: string;
  category: Category;
  /** Hostnames; a request matches when its host equals one or is a subdomain of it. */
  hosts: string[];
  /** Cookie names that start with one of these belong to the vendor. */
  cookiePrefixes: string[];
  /** Other names a privacy policy might use for this vendor. */
  aliases: string[];
}

const t = (
  vendor: string,
  category: Category,
  hosts: string[],
  cookiePrefixes: string[] = [],
  aliases: string[] = [],
): Tracker => ({ vendor, category, hosts, cookiePrefixes, aliases });

/**
 * Hand-built list of common third parties on small-company sites.
 * It is deliberately short and readable: anything not listed is reported
 * as an unknown third party for the founder to identify.
 */
export const TRACKERS: Tracker[] = [
  // Analytics
  t("Google Analytics", "analytics", ["google-analytics.com", "analytics.google.com"], ["_ga", "_gid", "_gat"], ["GA4", "Universal Analytics"]),
  t("Mixpanel", "analytics", ["mixpanel.com", "mxpnl.com"], ["mp_"]),
  t("Segment", "analytics", ["segment.com", "segment.io"], ["ajs_"]),
  t("Amplitude", "analytics", ["amplitude.com"], ["amp_", "AMP_"]),
  t("PostHog", "analytics", ["posthog.com", "i.posthog.com"], ["ph_"]),
  t("Plausible", "analytics", ["plausible.io"]),
  t("Matomo", "analytics", ["matomo.cloud", "matomo.org"], ["_pk_"], ["Piwik"]),
  t("Heap", "analytics", ["heap.io", "heapanalytics.com"], ["_hp2_"]),
  t("Fathom", "analytics", ["usefathom.com"]),
  t("Vercel Analytics", "analytics", ["vitals.vercel-insights.com", "va.vercel-scripts.com"], [], ["Vercel Web Analytics", "Vercel Speed Insights"]),
  t("Cloudflare Web Analytics", "analytics", ["cloudflareinsights.com"], [], ["Cloudflare Insights"]),
  t("Umami", "analytics", ["umami.is"]),
  t("Simple Analytics", "analytics", ["simpleanalyticscdn.com", "simpleanalytics.com"]),
  t("Yandex Metrica", "analytics", ["mc.yandex.ru", "mc.yandex.com"], ["_ym_"], ["Yandex.Metrica"]),
  // Tag managers
  t("Google Tag Manager", "tag-manager", ["googletagmanager.com"], [], ["GTM"]),
  t("Tealium", "tag-manager", ["tiqcdn.com", "tealiumiq.com"]),
  // Advertising
  t("Google Ads", "advertising", ["doubleclick.net", "googleadservices.com", "googlesyndication.com", "adservice.google.com"], ["_gcl_", "IDE", "test_cookie"], ["DoubleClick", "AdWords", "Google AdSense"]),
  t("Meta Pixel", "advertising", ["connect.facebook.net", "facebook.com", "facebook.net"], ["_fbp", "_fbc"], ["Facebook Pixel", "Facebook", "Meta Platforms", "Meta"]),
  t("TikTok Pixel", "advertising", ["analytics.tiktok.com", "tiktok.com"], ["_ttp", "_tt_"], ["TikTok"]),
  t("LinkedIn Insight", "advertising", ["snap.licdn.com", "px.ads.linkedin.com", "ads.linkedin.com"], ["li_", "bcookie", "lidc"], ["LinkedIn"]),
  t("X Ads", "advertising", ["static.ads-twitter.com", "ads-twitter.com", "analytics.twitter.com", "t.co"], ["personalization_id", "muc_ads"], ["Twitter", "X Corp"]),
  t("Microsoft Ads", "advertising", ["bat.bing.com"], ["_uet", "MUID"], ["Bing Ads", "Microsoft Advertising"]),
  t("Pinterest Tag", "advertising", ["ct.pinterest.com", "pinimg.com"], ["_pin_unauth", "_pinterest_"], ["Pinterest"]),
  t("Snap Pixel", "advertising", ["sc-static.net", "tr.snapchat.com"], ["_scid"], ["Snapchat"]),
  t("Reddit Pixel", "advertising", ["redditstatic.com", "alb.reddit.com"], ["_rdt_uuid"], ["Reddit"]),
  t("Criteo", "advertising", ["criteo.com", "criteo.net"], ["cto_"]),
  t("Taboola", "advertising", ["taboola.com"], ["t_gid"]),
  t("Outbrain", "advertising", ["outbrain.com"]),
  t("Amazon Ads", "advertising", ["amazon-adsystem.com"], [], ["Amazon Advertising"]),
  // Session replay
  t("Hotjar", "session-replay", ["hotjar.com", "hotjar.io"], ["_hj"]),
  t("Microsoft Clarity", "session-replay", ["clarity.ms"], ["_clck", "_clsk"], ["Clarity"]),
  t("FullStory", "session-replay", ["fullstory.com"], ["fs_uid"]),
  t("LogRocket", "session-replay", ["logrocket.com", "lr-ingest.io", "lr-in.com"], ["_lr_"]),
  t("Smartlook", "session-replay", ["smartlook.com"], ["SL_C_"]),
  // Marketing / CRM
  t("HubSpot", "analytics", ["hubspot.com", "hs-scripts.com", "hs-analytics.net", "hsforms.com", "hs-banner.com", "hscollectedforms.net"], ["__hs", "hubspotutk"]),
  t("Mailchimp", "advertising", ["chimpstatic.com", "list-manage.com"], [], ["Intuit Mailchimp"]),
  t("Klaviyo", "advertising", ["klaviyo.com"], ["__kla_id"]),
  t("Brevo", "advertising", ["sibautomation.com", "brevo.com", "sendinblue.com"], ["sib_cuid"], ["Sendinblue"]),
  // Social embeds
  t("YouTube", "social", ["youtube.com", "youtube-nocookie.com", "ytimg.com"], ["VISITOR_INFO1_LIVE", "YSC"]),
  t("Vimeo", "social", ["vimeo.com", "vimeocdn.com"], ["vuid"]),
  t("AddThis", "social", ["addthis.com"], ["__atuv"]),
  t("Disqus", "social", ["disqus.com", "disquscdn.com"]),
  // Support chat
  t("Intercom", "support", ["intercom.io", "intercomcdn.com"], ["intercom-"]),
  t("Crisp", "support", ["crisp.chat"], ["crisp-client"]),
  t("Zendesk", "support", ["zendesk.com", "zdassets.com"], ["__zlcmid"]),
  t("Tawk.to", "support", ["tawk.to"], ["twk_", "TawkConnectionTime"], ["Tawk"]),
  t("Drift", "support", ["drift.com", "driftt.com"], ["drift_"]),
  // Payment
  t("Stripe", "payment", ["stripe.com", "stripe.network"], ["__stripe_"]),
  t("PayPal", "payment", ["paypal.com", "paypalobjects.com"]),
  // Fonts and CDNs
  t("Google Fonts", "fonts", ["fonts.googleapis.com", "fonts.gstatic.com"]),
  t("Adobe Fonts", "fonts", ["use.typekit.net", "typekit.net"], [], ["Typekit"]),
  t("jsDelivr", "cdn", ["jsdelivr.net"]),
  t("cdnjs", "cdn", ["cdnjs.cloudflare.com"]),
  t("unpkg", "cdn", ["unpkg.com"]),
  t("Google Hosted Libraries", "cdn", ["ajax.googleapis.com", "gstatic.com"]),
  t("Cloudflare", "cdn", ["cloudflare.com"], ["__cf_bm", "cf_clearance"]),
  t("Google reCAPTCHA", "cdn", ["recaptcha.net"], ["_GRECAPTCHA"], ["reCAPTCHA"]),
];
