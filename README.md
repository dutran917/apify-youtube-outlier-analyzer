# YouTube Outlier & Hook Finder (Viral Velocity API — No YouTube API Key)

> **Actively Maintained • MCP / n8n / Make Ready • Dual-Engine YouTube InnerTube API + EU Consent Bypass**

Find breakout **YouTube Outlier Videos (`1.5x – 80x+` niche median daily view velocity)** and extract **fill-in-the-blank viral title templates** for any list of keywords in seconds — **zero YouTube Data API v3 key or Google Cloud quota required**.

---

## 💰 Transparent Pay-Per-Event Pricing (1,000 Videos Free With Monthly Apify Credit)

No monthly rental fee. With Apify's **$5.00/month free credit**, you can extract up to **1,000 ranked outlier videos every month for $0**:

| Event | Unit Price | 100 Videos (5 Niche Queries) | 1,000 Videos (50 Niche Queries) |
|---|---|---|---|
| `OUTLIER_VIDEO_EXTRACTED` | **$0.005 / video** (`$5.00 / 1k`) | **$0.50** *(free with monthly credit)* | **$5.00** *(covered by $5 credit)* |
| Empty / Zero-Result Queries | **$0.00** | **$0.00** | **$0.00** |

---

## 🚀 Why Raw View Counts Mislead Creators & Agencies

A 5-year-old video with `250,000 views` (`~137 views/day`) is dead weight, while a 4-day-old video with `48,000 views` (`12,000 views/day`) is an **active algorithmic outlier** you should model today.

For every search query, this Actor:
1. **Queries YouTube via Dual-Engine Architecture:** Combines YouTube's InnerTube JSON endpoint (`youtubei/v1/search`) + Chrome TLS HTML fallback + built-in EU GDPR consent bypass (`SOCS`/`CONSENT` cookies) + optional Apify Proxy fallback for **99%+ cloud reliability**.
2. **Calculates Exact `outlierMultiplier`:** Computes `viewsPerDay` for every video, establishes the real-time `nicheMedianViewsPerDay`, and ranks contenders into **`Mega Outlier (5x+)`**, **`Strong Outlier (2.2x+)`**, **`Rising Outlier (1.5x+)`**, or `Baseline`.
3. **Extracts Psychological Hook Triggers & Templates:** Tags triggers (`Specific Number / Dollar Anchor`, `Direct Comparison (VS)`, `First-Person Proof / Experiment`, `Loss-Aversion / Warning Hook`, `Timeframe Compression`) and builds a reusable `[AMOUNT]` / `[TIMEFRAME]` / `[YEAR]` title template for your scriptwriting agent.

---

## 📦 Sample JSON Output

```json
{
  "query": "ai voiceover youtube automation",
  "outlierTier": "Mega Outlier (5x+)",
  "outlierMultiplier": 15.46,
  "nicheMedianViewsPerDay": 412,
  "videoId": "k9xQ2mLp8vA",
  "title": "I Replaced a $300/Week Voice Actor With This 10-Minute AI Workflow (2026)",
  "channelName": "Creator Ops Lab",
  "viewCount": 57340,
  "publishedText": "9 days ago",
  "estimatedAgeDays": 9,
  "viewsPerDay": 6371,
  "durationText": "8:42",
  "durationSeconds": 522,
  "isShort": false,
  "titleLengthChars": 73,
  "hookTriggers": [
    "Specific Number / Dollar Anchor",
    "First-Person Proof / Experiment",
    "Timeframe Compression"
  ],
  "reusableTemplate": "I Replaced a $[AMOUNT]/Week Voice Actor With This [TIMEFRAME] AI Workflow ([YEAR])",
  "thumbnailUrl": "https://i.ytimg.com/vi/k9xQ2mLp8vA/hqdefault.jpg",
  "url": "https://www.youtube.com/watch?v=k9xQ2mLp8vA",
  "analyzedAt": "2026-12-28T02:30:11.904Z"
}
```

---

## 🔌 Connect to Claude / Cursor MCP, n8n & Make in 60 Seconds

### 1. Claude Desktop / Cursor MCP (`mcp.apify.com`)
```json
{
  "mcpServers": {
    "youtube-outliers": {
      "url": "https://mcp.apify.com?actors=dutran917/apify-youtube-outlier-analyzer",
      "headers": {
        "Authorization": "Bearer YOUR_APIFY_API_TOKEN"
      }
    }
  }
}
```

### 2. n8n & Make.com Content Pipelines
- **n8n:** Trigger weekly on Monday → **Apify: Run Actor (`dutran917/apify-youtube-outlier-analyzer`)** with `"onlyOutliers": true` → pass top 5 `Mega Outlier (5x+)` titles and `reusableTemplate`s into OpenAI / Claude / Gemini to draft high-CTR scripts into Notion or Slack.
- **Make.com:** Connect **Apify → Run an Actor** (`Sync = Yes`) directly to Airtable or Google Sheets to maintain an automated competitor viral hook database.

### 3. Direct REST API (`cURL`)
```bash
curl -X POST "https://api.apify.com/v2/acts/dutran917~apify-youtube-outlier-analyzer/run-sync-get-dataset-items?token=YOUR_APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"queries":["shopify dropshipping 2026","b2b cold email"],"maxVideosPerQuery":20,"onlyOutliers":true}'
```

---

## 🛠️ Maintenance & Support SLA
Maintained actively by **Du Trần (`@dutran917`)** — issues reported on the Apify **Issues** tab are resolved within **24 hours**.

## 🔗 Companion B2B Cloud APIs & Free Tools
- **[AI-SEO & llms.txt Auditor](https://apify.com/dutran917/apify-geo-llmstxt-auditor)** (`$15.00 / 1k` pages — GEO readiness score & bulk `/llms.txt` generator)
- **[B2B Email & Ad Pixel Enricher](https://apify.com/dutran917/b2b-website-contact-tech-enricher)** (`$5.00 / 1k` domains — verified emails, socials & missing ad pixels)
- **[Shopify Price & Catalog Scraper](https://apify.com/dutran917/shopify-product-catalog-price-spy)** (`$1.50 / 1k` products — variant pricing, discounts & stock)
- **[Sitemap to Markdown RAG Crawler](https://apify.com/dutran917/sitemap-to-markdown-rag-extractor)** (`$3.00 / 1k` pages — clean token-counted LLM Markdown)
- **[Free YouTube Title CTR & RPM Calculator](https://dutran917.github.io/tools/youtube-roi-calculator/)** • **[Full API Pricing (`/pricing.md`)](https://dutran917.github.io/tools/pricing.md)**
