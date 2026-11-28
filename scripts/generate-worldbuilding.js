#!/usr/bin/env node
// World building generator — runs after daily brief, writes public/worldbuilding.json
// Uses Node 20 built-in fetch (no npm install needed)

const fs = require('fs');

const ANTHROPIC = process.env.ANTHROPIC_KEY || '';

async function main() {
  const today = new Date().toISOString().split('T')[0];
  console.log(`Generating world building for ${today}…`);

  // ── Read today's brief ─────────────────────────────────────────────────────
  let brief;
  try {
    brief = JSON.parse(fs.readFileSync('public/brief.json', 'utf8'));
  } catch (e) {
    console.error('Could not read public/brief.json:', e.message);
    process.exit(1);
  }

  if (brief.date !== today) {
    console.log(`Brief date is ${brief.date}, today is ${today} — brief not yet updated, skipping.`);
    process.exit(0);
  }

  // ── Check if today's entry already exists ─────────────────────────────────
  let existing = [];
  try {
    existing = JSON.parse(fs.readFileSync('public/worldbuilding.json', 'utf8'));
  } catch (e) {
    // file doesn't exist yet — fine
  }

  if (existing.some(e => e.date === today)) {
    console.log(`Entry for ${today} already exists — skipping.`);
    process.exit(0);
  }

  // ── Build prompt ───────────────────────────────────────────────────────────
  const briefText = JSON.stringify(brief, null, 2);

  const prompt = `You are generating a WORLD BUILDING study set for Gina, a UChicago sophomore targeting US S&T sales (Summer 2028).

Today's market brief:
${briefText}

Return ONLY a valid JSON object — no markdown, no text before or after. Structure:
{
  "date": "${today}",
  "blocks": [
    {
      "term": "Name of the concept or instrument",
      "category": "rates|equities|fx|macro|credit|volatility|energy|fundamental",
      "bullets": ["bullet 1", "bullet 2", "bullet 3", "bullet 4", "bullet 5"],
      "so_what": "One sentence on how a trader/salesperson on an S&T desk actually uses this"
    }
  ],
  "narrative": "2-3 sentences connecting today's themes — what is the macro story, what is the market betting on? Include specific numbers."
}

REQUIREMENTS — non-negotiable:

Block count: 7-10 blocks total.

What to cover:
- Every market instrument in the brief WITH today's actual numbers: S&P 500, 10Y UST, 2Y UST, DXY/EUR/USD, VIX. Not generic definitions — incorporate today's specific values and moves.
- Key terms from the stories that require background knowledge: if the brief mentions a geopolitical event, institution, financial product, or mechanism, explain the MECHANISM, not just the name.
- 2-3 fundamental concepts needed to fully understand today's brief.

Bullet format rules:
- Note-form, not full sentences. Dense with facts and numbers from today's brief.
- Each bullet adds NEW information — never repeat the same point reworded.
- Include actual numbers (e.g. "10Y at 4.32% today, down 4bps" not "Treasury yields fell").
- 5-7 bullets per block.

"so_what" rules:
- S&T desk specific — how a trader or salesperson actually uses this knowledge day-to-day.
- Not generic ("markets move") — give the specific desk application.

Depth target: a smart person with no finance background should understand the MECHANISM after reading, not just the definition.

Category guide:
- rates: Treasury yields, Fed, duration, bonds
- equities: stocks, sectors, earnings, ETFs, equity derivatives
- fx: currencies, DXY, carry, exchange rates
- macro: economic data, geopolitics, economic cycle, policy
- credit: corporate bonds, spreads, HY/IG, CDS
- volatility: VIX, options, implied vol, hedging
- energy: oil, gas, commodities
- fundamental: basic market mechanics a non-finance person needs (bps, risk-on/off, price/yield relationship)

RATES MECHANICS — MUST GET THESE RIGHT (these are facts, not opinions):

Yield curve direction rules:
- 2Y UST is primarily driven by Fed policy expectations (where the market thinks rates will be over ~2 years). It moves A LOT when Fed cut/hike expectations shift.
- 10Y UST reflects a much longer horizon — it moves on growth, inflation, and term premium. It moves LESS than 2Y on pure Fed policy shocks.
- 2s10s spread = 10Y minus 2Y. Positive = normal (upward-sloping). Negative = inverted.
- STEEPENING = 2s10s spread widens (10Y rises more than 2Y, OR 2Y falls more than 10Y).
- FLATTENING = 2s10s spread narrows (2Y rises more than 10Y, OR 10Y falls more than 2Y).

The four curve regimes:
- Bull steepener: both yields fall, 2Y falls MORE → dovish pivot, Fed cutting → spread widens
- Bull flattener: both yields fall, 10Y falls MORE → growth fears, flight to safety → spread narrows
- Bear steepener: both yields rise, 10Y rises MORE → term premium spike, deficit fears, inflation expectations at long end → spread widens
- Bear flattener: both yields rise, 2Y rises MORE → hawkish shock, cuts priced out → spread narrows

CRITICAL: Hawkish Fed (holds, hikes, or cautions on sticky inflation) → 2Y jumps (cuts priced out) → 2Y rises MORE than 10Y → BEAR FLATTENER, spread NARROWS. Do NOT say steepener here.
EXCEPTION: If you are describing a scenario where long-end concerns (debt/deficits, term premium, inflation expectations breaking out) are driving the 10Y up MORE than the 2Y, that is a BEAR STEEPENER — but you must explicitly state that the driver is the long end, not Fed policy.

Options cost rules:
- VIX above ~25-30: options are expensive. Prefer spreads (put spreads, call spreads, collars) over outright puts/calls to reduce premium paid.
- VIX below ~15: options are cheap. Outright options make more sense.

Output only the JSON object, nothing else.`;

  // ── Call Anthropic (with retry on transient errors) ────────────────────────
  console.log('Calling Anthropic API…');
  let entry;
  try {
    let r, lastErr;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        r = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': ANTHROPIC,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model: 'claude-haiku-4-5-20251001',
            max_tokens: 8000,
            messages: [{ role: 'user', content: prompt }],
          }),
          signal: AbortSignal.timeout(60000),
        });
        if (r.ok) break;
        lastErr = `HTTP ${r.status}: ${await r.text()}`;
        console.warn(`Attempt ${attempt} failed: ${lastErr}`);
        if (attempt < 3) await new Promise(res => setTimeout(res, 30000));
      } catch (fetchErr) {
        lastErr = fetchErr.message;
        console.warn(`Attempt ${attempt} error: ${lastErr}`);
        if (attempt < 3) await new Promise(res => setTimeout(res, 30000));
      }
    }
    if (!r?.ok) throw new Error(lastErr || 'All retries failed');
    const result = await r.json();
    const text = result.content.filter(b => b.type === 'text').map(b => b.text).join('');

    const start = text.indexOf('{');
    const end   = text.lastIndexOf('}');
    if (start === -1 || end === -1) throw new Error('No JSON object found in response');

    entry = JSON.parse(text.slice(start, end + 1));
    if (!entry.blocks || !Array.isArray(entry.blocks)) throw new Error('Missing blocks array');
    console.log(`World building generated: ${entry.blocks.length} blocks.`);
  } catch (e) {
    console.error('Generation failed:', e.message);
    process.exit(1);
  }

  // ── Write updated worldbuilding.json ──────────────────────────────────────
  const updated = [entry, ...existing];
  fs.mkdirSync('public', { recursive: true });
  fs.writeFileSync('public/worldbuilding.json', JSON.stringify(updated, null, 2));
  console.log(`Written to public/worldbuilding.json (${updated.length} total entries).`);
}

main().catch(e => { console.error('Fatal:', e.message); process.exit(1); });
