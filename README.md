# YouTube Outlier Video, Viral Velocity & Title Formula Analyzer

Discover breakout **YouTube Outlier Videos (`1.5x – 20x+` niche median daily view velocity)** for any keyword or topic in seconds — **zero YouTube Data API key required**.

## Why Agencies, Creators & AI Content Agents Use This Actor

Raw view counts lie: a 5-year-old video with 200,000 views (`~109 views/day`) is dead, whereas a 4-day-old video with 40,000 views (`10,000 views/day`) is an **active algorithmic outlier**.

This Actor:
1. Extracts live YouTube search contenders for any list of niche queries.
2. Computes **`viewsPerDay` velocity**, the **niche median daily velocity**, and each video's exact **`outlierMultiplier` (`viewsPerDay / nicheMedian`)**.
3. Classifies every result into **`Mega Outlier (5x+)`**, **`Strong Outlier (2.2x+)`**, **`Rising Outlier (1.5x+)`**, or `Baseline`.
4. Deconstructs the psychological **Hook Triggers** (`Dollar/Number Anchor`, `Direct Comparison (VS)`, `First-Person Experiment`, `Loss-Aversion Warning`, `Timeframe Compression`) and outputs a **fill-in-the-blank `reusableTemplate`** ready for your next video script or AI content pipeline.

## MCP Server Ready (Claude Code, Cursor & Autonomous Video Agents)

Call directly via Apify's MCP server (`https://mcp.apify.com`) to feed proven outlier title structures straight into your scriptwriter agent!

## Example Input

```json
{
  "queries": ["ai voiceover youtube automation", "saas landing page conversion"],
  "maxVideosPerQuery": 15,
  "onlyOutliers": false
}
```
