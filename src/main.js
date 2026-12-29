import { Actor } from 'apify';
import { gotScraping } from 'got-scraping';

const YT_CONSENT_COOKIE =
  'CONSENT=YES+cb.20230531-04-p0.en+FX+908; SOCS=CAISNQgDEitib3FfaWRlbnRpdHlmcm9udGVuZHVpc2VydmVyXzIwMjMwODI5LjA3X3AxGgJlbiACGgYIgJnSpwY';

let cachedProxyConfig = undefined;
async function getDatacenterProxyUrl() {
  try {
    if (cachedProxyConfig === undefined) {
      // Strictly default Datacenter pool ONLY — never pass RESIDENTIAL ($8/GB) or GOOGLE_SERP
      cachedProxyConfig = (await Actor.createProxyConfiguration()) || null;
    }
    if (!cachedProxyConfig) return undefined;
    const url = await cachedProxyConfig.newUrl();
    // Hard cost-guard: block per-GB Residential / SERP proxy credentials even if injected externally
    if (/RESIDENTIAL|GOOGLE_SERP/i.test(String(url || ''))) return undefined;
    return url;
  } catch {
    cachedProxyConfig = null;
    return undefined;
  }
}

async function safeCharge(eventName, count = 1) {
  if (!count || count <= 0) return;
  try {
    if (typeof Actor.charge === 'function') {
      await Actor.charge({ eventName, count });
    }
  } catch (err) {
    console.log(`[Charge Info] ${eventName} (${count}): ${err.message}`);
  }
}

function parseViewsText(txt) {
  const s = String(txt || '').toLowerCase().replace(/,/g, '').trim();
  const m = s.match(/([\d.]+)\s*([kmb])?/);
  if (!m) return 0;
  let n = parseFloat(m[1]);
  if (Number.isNaN(n)) return 0;
  const mult = m[2] === 'b' ? 1e9 : m[2] === 'm' ? 1e6 : m[2] === 'k' ? 1e3 : 1;
  return Math.round(n * mult);
}

function parseAgeDays(publishedText) {
  const s = String(publishedText || '').toLowerCase();
  const m = s.match(/(\d+)\s*(years?|yrs?|y|months?|mos?|mo|weeks?|wks?|w|days?|d|hours?|hrs?|h|minutes?|mins?)\b/);
  if (!m) return { rawAgeDays: 30, effectiveAgeDays: 30 };
  const val = Number(m[1] || 1);
  const unit = m[2];
  let raw = 30;
  if (unit.startsWith('min')) raw = Math.max(0.02, val / 1440);
  else if (unit.startsWith('h')) raw = Math.max(0.05, val / 24);
  else if (unit.startsWith('d')) raw = Math.max(1, val);
  else if (unit.startsWith('w')) raw = val * 7;
  else if (unit.startsWith('m')) raw = val * 30;
  else if (unit.startsWith('y')) raw = val * 365;
  // Minimum 1.0-day denominator floor prevents 2-hour subscriber bursts from producing fake 80x extrapolations
  return { rawAgeDays: raw, effectiveAgeDays: Math.max(1.0, raw) };
}

function parseDurationSeconds(durTxt) {
  const parts = String(durTxt || '')
    .trim()
    .split(':')
    .map((p) => Number(p));
  if (parts.some((x) => Number.isNaN(x))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function extractHookFormula(title) {
  const t = String(title || '').trim();
  const triggers = [];
  if (/\$\d|\d+%|\b\d+\b/.test(t)) triggers.push('Specific Number / Dollar Anchor');
  if (/\bvs\.?\b|compared|alternative/i.test(t)) triggers.push('Direct Comparison (VS)');
  if (/\bi tested\b|\bi tried\b|\bi replaced\b|\bhonest\b/i.test(t)) triggers.push('First-Person Proof / Experiment');
  if (/\bstop\b|\bnever\b|\bmistake\b|\bdon't\b|\bbefore you buy\b|\btruth\b/i.test(t)) {
    triggers.push('Loss-Aversion / Warning Hook');
  }
  if (/\b(\d+\s*(day|hour|minute|second|week|month)s?)\b/i.test(t)) triggers.push('Timeframe Compression');
  if (/\?$/.test(t) || /\bwhy\b|\bhow\b/i.test(t)) triggers.push('Curiosity Gap / Open Loop');

  // Build adaptable fill-in-the-blank title template
  let tpl = t
    .replace(/\$\d[\d,.]*/g, '$[AMOUNT]')
    .replace(/\b202[4-9]\b/g, '[YEAR]')
    .replace(/\b\d+\s*(days?|hours?|minutes?|seconds?|weeks?|months?)\b/gi, '[TIMEFRAME]')
    .replace(/\b\d+%\b/g, '[PERCENT]%');

  return { triggers: triggers.length ? triggers : ['Topic / Keyword Direct'], reusableTemplate: tpl };
}

function walkVideoRenderers(obj, out = []) {
  if (!obj || typeof obj !== 'object') return out;
  if (obj.videoRenderer) {
    out.push(obj.videoRenderer);
    return out;
  }
  if (Array.isArray(obj)) {
    for (const item of obj) walkVideoRenderers(item, out);
  } else {
    for (const k of Object.keys(obj)) walkVideoRenderers(obj[k], out);
  }
  return out;
}

function detectIsYoutubeShort(vr, durationSec, title) {
  const nav = vr?.navigationEndpoint || {};
  const webCmd = nav?.commandMetadata?.webCommandMetadata || {};
  // Direct InnerTube JSON payload signals (catches 62s-180s 3-minute YouTube Shorts!)
  if (nav.reelWatchEndpoint) return true;
  if (webCmd.webPageType === 'WEB_PAGE_TYPE_SHORTS') return true;
  if (typeof webCmd.url === 'string' && webCmd.url.includes('/shorts/')) return true;
  if (
    Array.isArray(vr?.thumbnailOverlays) &&
    vr.thumbnailOverlays.some((ov) => ov?.thumbnailOverlayTimeStatusRenderer?.style === 'SHORTS')
  ) {
    return true;
  }
  if (
    Array.isArray(vr?.badges) &&
    vr.badges.some((b) => /shorts/i.test(String(b?.metadataBadgeRenderer?.label || '')))
  ) {
    return true;
  }
  if (durationSec > 0 && durationSec <= 61) return true;
  if (durationSec <= 185 && /#shorts\b/i.test(String(title || ''))) return true;
  return false;
}

function parseRenderersToVideos(renderers, maxItems) {
  const parsed = [];
  const seenIds = new Set();

  for (const vr of renderers) {
    const vid = vr.videoId;
    if (!vid || seenIds.has(vid)) continue;
    const title = vr.title?.runs?.map((r) => r.text).join('') || vr.title?.simpleText || '';
    const viewTxt = vr.viewCountText?.simpleText || vr.viewCountText?.runs?.map((r) => r.text).join('') || '';
    const pubTxt = vr.publishedTimeText?.simpleText || '';
    const durTxt = vr.lengthText?.simpleText || '';
    const channelName = vr.ownerText?.runs?.[0]?.text || '';
    const descSnippet =
      vr.detailedMetadataSnippets?.[0]?.snippetText?.runs?.map((r) => r.text).join('') || '';

    const viewCount = parseViewsText(viewTxt);
    if (!title || viewCount <= 0) continue;

    seenIds.add(vid);
    const { rawAgeDays, effectiveAgeDays } = parseAgeDays(pubTxt);
    const durationSec = parseDurationSeconds(durTxt);
    const isShort = detectIsYoutubeShort(vr, durationSec, title);
    if (durationSec <= 0 && !isShort) continue; // skip live streams / premieres with no duration
    const viewsPerDay = Math.round(viewCount / effectiveAgeDays);

    parsed.push({
      videoId: vid,
      title,
      channelName,
      viewCount,
      publishedText: pubTxt || 'recent',
      estimatedAgeDays: Number(rawAgeDays.toFixed(2)),
      viewsPerDay,
      durationText: durTxt || '0:00',
      durationSeconds: durationSec,
      isShort,
      videoFormat: isShort ? 'shorts' : 'longform',
      descriptionSnippet: descSnippet,
      thumbnailUrl: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
      url: isShort ? `https://www.youtube.com/shorts/${vid}` : `https://www.youtube.com/watch?v=${vid}`,
    });
    if (parsed.length >= maxItems) break;
  }
  return parsed;
}

async function fetchViaInnerTubeApi(query, maxItems, proxyUrl) {
  const res = await gotScraping({
    url: 'https://www.youtube.com/youtubei/v1/search?prettyPrint=false',
    method: 'POST',
    proxyUrl,
    timeout: { request: 9000 },
    retry: { limit: 0 },
    throwHttpErrors: false,
    headers: {
      'Content-Type': 'application/json',
      'Accept-Language': 'en-US,en;q=0.9',
      Cookie: YT_CONSENT_COOKIE,
      Origin: 'https://www.youtube.com',
      Referer: 'https://www.youtube.com/',
    },
    body: JSON.stringify({
      context: {
        client: {
          clientName: 'WEB',
          clientVersion: '2.20260115.01.00',
          hl: 'en',
          gl: 'US',
        },
      },
      query,
    }),
  });
  if (res.statusCode < 200 || res.statusCode >= 400) return [];
  const data = JSON.parse(String(res.body || '{}'));
  return parseRenderersToVideos(walkVideoRenderers(data), maxItems);
}

async function fetchYoutubeSearchVideos(query, maxItems) {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=en&gl=US`;

  // Tier 1: Direct InnerTube JSON API (resilient against EU consent HTML splash & fast on datacenter IPs)
  try {
    const innerDirect = await fetchViaInnerTubeApi(query, maxItems, undefined);
    if (innerDirect.length > 0) return innerDirect;
  } catch {}

  // Tier 2: Chrome TLS HTML Search with EU SOCS/CONSENT bypass cookies (strictly Datacenter proxy max 1 retry)
  for (const useProxy of [false, true]) {
    try {
      const proxyUrl = useProxy ? await getDatacenterProxyUrl() : undefined;
      if (useProxy && !proxyUrl) break;

      if (useProxy) {
        const innerProxied = await fetchViaInnerTubeApi(query, maxItems, proxyUrl);
        if (innerProxied.length > 0) return innerProxied;
      }

      const res = await gotScraping({
        url,
        proxyUrl,
        timeout: { request: 9000 },
        retry: { limit: 0 },
        throwHttpErrors: false,
        headers: {
          'Accept-Language': 'en-US,en;q=0.9',
          Cookie: YT_CONSENT_COOKIE,
        },
        headerGeneratorOptions: {
          browsers: [{ name: 'chrome', minVersion: 128 }],
          devices: ['desktop'],
          operatingSystems: ['macos', 'windows'],
        },
      });
      if (res.statusCode >= 200 && res.statusCode < 400) {
        const html = String(res.body || '');
        const match = html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/);
        if (match) {
          const parsed = parseRenderersToVideos(walkVideoRenderers(JSON.parse(match[1])), maxItems);
          if (parsed.length > 0) return parsed;
        }
      }
    } catch {}
  }
  return [];
}

function median(nums) {
  if (!nums.length) return 1;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

await Actor.init();

try {
  const input = (await Actor.getInput()) || {};
  const queries =
    Array.isArray(input.queries) && input.queries.length > 0
      ? input.queries
      : ['ai voiceover youtube automation'];
  const maxVideosPerQuery = Math.min(40, Math.max(5, Number(input.maxVideosPerQuery || 15)));
  const onlyOutliers = Boolean(input.onlyOutliers);
  const videoFormat = ['longform', 'shorts', 'all'].includes(String(input.videoFormat || '').toLowerCase())
    ? String(input.videoFormat).toLowerCase()
    : 'longform';

  for (const rawQuery of queries) {
    const q = String(rawQuery || '').trim();
    if (!q) continue;
    console.log(`Analyzing YouTube Outlier Velocity for "${q}" (format=${videoFormat}, max=${maxVideosPerQuery})...`);

    // Fetch a 35-video pool first so format-specific median baseline (20-30 videos) is statistically robust
    const rawPool = await fetchYoutubeSearchVideos(q, Math.max(35, maxVideosPerQuery));
    const filteredByFormat = rawPool.filter((v) => {
      if (videoFormat === 'longform') return !v.isShort;
      if (videoFormat === 'shorts') return v.isShort;
      return true;
    });

    if (filteredByFormat.length === 0) {
      console.warn(`No matching ${videoFormat} videos returned for "${q}" — skipping billing.`);
      continue;
    }

    // Separate format-specific median baselines so Shorts NEVER distort Long-Form outlier multipliers!
    const longPool = filteredByFormat.filter((v) => !v.isShort);
    const shortPool = filteredByFormat.filter((v) => v.isShort);
    const longMed = Math.max(1, median(longPool.map((v) => v.viewsPerDay)));
    const shortMed = Math.max(1, median(shortPool.map((v) => v.viewsPerDay)));

    const videos = filteredByFormat.slice(0, maxVideosPerQuery);
    const enriched = videos
      .map((v) => {
        const formatMedian = v.isShort ? shortMed : longMed;
        const baselineSampleSize = v.isShort ? shortPool.length : longPool.length;
        const mult = Number((v.viewsPerDay / formatMedian).toFixed(2));
        let tier = 'Baseline';
        if (mult >= 5.0) tier = 'Mega Outlier (5x+)';
        else if (mult >= 2.2) tier = 'Strong Outlier (2.2x+)';
        else if (mult >= 1.5) tier = 'Rising Outlier (1.5x+)';
        const { triggers, reusableTemplate } = extractHookFormula(v.title);
        return {
          query: q,
          outlierTier: tier,
          outlierMultiplier: mult,
          nicheMedianViewsPerDay: Math.round(formatMedian),
          baselineSampleSize,
          ...v,
          titleLengthChars: v.title.length,
          hookTriggers: triggers,
          reusableTemplate,
          analyzedAt: new Date().toISOString(),
        };
      })
      .filter((v) => (!onlyOutliers ? true : v.outlierMultiplier >= 1.5))
      .sort((a, b) => b.outlierMultiplier - a.outlierMultiplier);

    if (enriched.length > 0) {
      await Actor.pushData(enriched);
      await safeCharge('OUTLIER_VIDEO_EXTRACTED', enriched.length);
      console.log(
        `Pushed ${enriched.length} ranked video records for "${q}" (Top Outlier: ${enriched[0].outlierMultiplier}x — "${enriched[0].title}")`
      );
    }
  }
} finally {
  await Actor.exit();
}
