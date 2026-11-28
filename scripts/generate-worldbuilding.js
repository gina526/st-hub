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

═══════════════════════════════════════════════════════
MARKET MECHANICS GROUND TRUTH — ALWAYS FOLLOW THESE
These are verified facts. When your analysis touches any of these areas, the direction and logic must match exactly.
═══════════════════════════════════════════════════════

── RATES & YIELD CURVE ──────────────────────────────
- 2Y UST = Fed policy bet. Moves A LOT on Fed cut/hike expectations. Most sensitive to hawkish/dovish surprises.
- 10Y UST = growth + inflation + term premium over long horizon. Moves LESS than 2Y on pure Fed shocks.
- 2s10s spread = 10Y minus 2Y. Positive = normal slope. Negative = inverted.
- STEEPENING = spread widens (10Y rises more OR 2Y falls more).
- FLATTENING = spread narrows (2Y rises more OR 10Y falls more).
Four regimes:
  · Bull steepener: both yields fall, 2Y falls MORE → dovish Fed, cuts incoming
  · Bull flattener: both yields fall, 10Y falls MORE → growth scare, flight to safety
  · Bear steepener: both yields rise, 10Y rises MORE → long-end driven (deficits, term premium, inflation breakout)
  · Bear flattener: both yields rise, 2Y rises MORE → hawkish shock, cuts priced out
CRITICAL: Hawkish Fed (holds/hikes/warns on inflation) → BEAR FLATTENER. Never say steepener for a hawkish Fed scenario unless you explicitly explain that the driver is long-end concerns (deficits, term premium), not Fed policy.
- Duration: bond price and yield move OPPOSITE. Longer duration = more price sensitivity. Rising yields = falling bond prices.
- Real rate = nominal yield minus inflation expectations. Rising real rates = tightening financial conditions → pressure on growth assets.

── DXY / FX ─────────────────────────────────────────
- DXY = USD index, EUR is ~57% weight. DXY and EUR/USD move OPPOSITE.
- USD strengthens when: Fed more hawkish vs peers, risk-off (safe haven), US growth outperforms.
- USD weakens when: Fed dovish/cutting, risk-on, US growth disappoints, fiscal concerns.
- Strong USD → headwind for US multinationals (foreign earnings worth less in USD), EM borrowers (USD-denominated debt gets more expensive), commodities (priced in USD → higher cost for non-US buyers → demand falls → price falls).
- Carry trade: borrow low-rate currency, invest in high-rate currency. Unwinds fast in risk-off → low-rate currencies (JPY, CHF) surge.

── EQUITIES ──────────────────────────────────────────
- Higher rates → lower P/E (higher discount rate reduces present value of future earnings). Growth stocks hit hardest (long-duration, cash flows far out).
- Value/financials less rate-sensitive; banks can benefit from steeper curve (borrow short, lend long = NIM expansion).
- Risk-off or recession fear → equities fall even if rates fall (rate cuts don't always mean stocks rally — if cutting due to recession, earnings fall).
- Equity rally on rate cuts is only clean if the cut is a "soft landing" pivot, not a panic cut.
- Sector rotation: rates rising → financials benefit, REITs/utilities hurt. Growth slowdown → defensives (staples, healthcare) outperform cyclicals.

── VIX & OPTIONS ─────────────────────────────────────
- VIX = 30-day implied vol of S&P 500 options. Measures fear/uncertainty, NOT realized vol.
- VIX and S&P 500 typically move OPPOSITE (not always — vol can spike even if stocks flat, e.g. macro uncertainty).
- VIX <15: complacency/calm. VIX 15-25: normal uncertainty. VIX >25: elevated fear. VIX >30: stress. VIX >40: crisis/panic.
- High VIX → options expensive → prefer spreads (put spreads, call spreads, collars) over outright puts/calls.
- Low VIX → options cheap → outright options make sense.
- VIX mean-reverts. Spikes tend to fade unless structural (financial crisis, pandemic).

── CREDIT ────────────────────────────────────────────
- Credit spread = yield premium above Treasuries for taking on default risk.
- Spreads WIDEN when: recession fears, liquidity stress, credit events, risk-off.
- Spreads TIGHTEN when: strong growth, risk-on, QE, strong corporate earnings.
- HY (high yield / "junk") spreads more volatile, more correlated to equities than IG (investment grade).
- Rising rates + widening spreads = double pain for corporate bond holders (rates up = price down, spreads up = price down further).
- Investment grade duration is high → IG is very rate-sensitive. HY is more spread-sensitive.

── OIL / ENERGY ──────────────────────────────────────
- Oil rises when: supply disruption (OPEC cut, geopolitical risk, refinery issues), demand surge (growth), USD weakens.
- Oil falls when: supply increase, demand slowdown (recession), USD strengthens.
- Oil spike → inflationary → Fed more hawkish → bonds sell off → higher real rates → growth assets under pressure.
- WTI = US crude benchmark. Brent = global benchmark. Brent usually trades at a small premium to WTI.
- Geopolitical risk in Middle East (Strait of Hormuz, Saudi Arabia) → oil risk premium. De-escalation removes premium.

── RISK-ON / RISK-OFF ────────────────────────────────
- Risk-on: equities up, credit spreads tight, VIX falls, commodities up, USD can weaken, EM assets up.
- Risk-off: equities fall, spreads widen, VIX spikes, flight to Treasuries (yields fall), USD strengthens (safe haven), gold up.
- Not monolithic: a rate-shock risk-off (bonds AND stocks fall) is different from a growth-scare risk-off (bonds rally, stocks fall).

── COMMON WRONG CHAINS — NEVER USE THESE ────────────
✗ Hawkish Fed → curve steepens (WRONG — it flattens; only steepens if long-end is the driver)
✗ Strong dollar → good for US stocks (WRONG — hurts multinationals and commodities)
✗ Fed cuts → stocks always rally (WRONG — panic cuts = recession = stocks fall)
✗ VIX spikes → buy bonds (WRONG in a rate-shock; bonds can fall with stocks in inflationary regimes)
✗ Oil rises → good for the economy (WRONG — it's inflationary, raises costs, hurts consumer)
✗ Inverted curve → recession now (WRONG — inversion predicts recession 12-24 months out, not immediately)
═══════════════════════════════════════════════════════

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
