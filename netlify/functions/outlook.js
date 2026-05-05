// HailHerald — outlook.js
// Pull NWS Storm Prediction Center Day-1 categorical hail outlook for a Colorado zip
// and translate it into a plain-English brief via Gemini.
// Stores the result in Turso for the recent outlooks list.

const TURSO_DB_URL = process.env.TURSO_DB_URL;
const TURSO_DB_TOKEN = process.env.TURSO_DB_TOKEN;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const TABLE = "hailherald_outlooks";

// Static centroids for the Front Range zip codes we care about.
// Avoids runtime geocoding round-trips and broken APIs.
const ZIP_CENTROIDS = {
  // Boulder
  "80301": [40.0444, -105.2241, "Boulder"],
  "80302": [40.0150, -105.2792, "Boulder"],
  "80303": [39.9886, -105.2326, "Boulder (South)"],
  "80304": [40.0337, -105.2753, "Boulder (North)"],
  "80305": [39.9783, -105.2536, "Boulder (Table Mesa)"],
  // Longmont
  "80501": [40.1672, -105.1019, "Longmont"],
  "80503": [40.1607, -105.1781, "Longmont"],
  "80504": [40.1411, -104.9719, "Longmont (East)"],
  // Loveland / Fort Collins
  "80525": [40.5421, -105.0631, "Fort Collins"],
  "80526": [40.5491, -105.1077, "Fort Collins"],
  "80524": [40.6038, -105.0672, "Fort Collins"],
  "80538": [40.4156, -105.1019, "Loveland"],
  "80537": [40.3902, -105.0539, "Loveland"],
  // Greeley
  "80631": [40.4233, -104.7106, "Greeley"],
  "80634": [40.4098, -104.7711, "Greeley"],
  // Denver metro
  "80014": [39.6800, -104.8200, "Aurora"],
  "80022": [39.8364, -104.8769, "Commerce City"],
  "80031": [39.8689, -105.0319, "Westminster"],
  "80033": [39.7630, -105.0866, "Wheat Ridge"],
  "80123": [39.6133, -105.0822, "Littleton"],
  "80202": [39.7508, -104.9967, "Denver"],
  "80203": [39.7320, -104.9817, "Denver"],
  "80204": [39.7392, -105.0222, "Denver"],
  "80205": [39.7644, -104.9608, "Denver"],
  "80206": [39.7367, -104.9536, "Denver"],
  "80207": [39.7625, -104.9233, "Denver"],
  "80209": [39.7058, -104.9617, "Denver"],
  "80210": [39.6739, -104.9603, "Denver"],
  "80211": [39.7700, -105.0250, "Denver"],
  "80212": [39.7747, -105.0431, "Denver"],
  "80214": [39.7430, -105.0700, "Denver"],
  "80218": [39.7392, -104.9728, "Denver"],
  "80219": [39.7008, -105.0314, "Denver"],
  "80220": [39.7414, -104.9242, "Denver"],
  "80221": [39.8211, -105.0233, "Denver"],
  "80222": [39.6675, -104.9264, "Denver"],
  "80223": [39.7028, -105.0017, "Denver"],
  "80224": [39.6850, -104.9211, "Denver"],
  "80226": [39.7167, -105.0867, "Lakewood"],
  "80227": [39.6589, -105.0875, "Lakewood"],
  "80228": [39.6789, -105.1383, "Lakewood"],
  "80229": [39.8483, -104.9614, "Thornton"],
  "80231": [39.6717, -104.8969, "Denver"],
  "80232": [39.6911, -105.0867, "Lakewood"],
  "80233": [39.8889, -104.9519, "Thornton"],
  "80234": [39.8967, -105.0167, "Thornton"],
  "80246": [39.7044, -104.9347, "Denver"],
  "80247": [39.7008, -104.8761, "Denver"],
  "80249": [39.7811, -104.6783, "Denver"],
  "80260": [39.8758, -105.0008, "Northglenn"],
  // Castle Rock / Parker / Highlands Ranch
  "80104": [39.3722, -104.8561, "Castle Rock"],
  "80108": [39.4111, -104.8583, "Castle Rock"],
  "80109": [39.3814, -104.8794, "Castle Rock"],
  "80112": [39.5972, -104.8631, "Centennial"],
  "80113": [39.6406, -104.9722, "Englewood"],
  "80120": [39.6086, -104.9961, "Littleton"],
  "80121": [39.6133, -104.9528, "Littleton"],
  "80122": [39.5797, -104.9486, "Centennial"],
  "80124": [39.5400, -104.8881, "Lone Tree"],
  "80125": [39.4625, -104.9956, "Littleton"],
  "80126": [39.5447, -104.9789, "Highlands Ranch"],
  "80127": [39.5708, -105.1289, "Littleton"],
  "80128": [39.5536, -105.0533, "Littleton"],
  "80129": [39.5408, -104.9986, "Highlands Ranch"],
  "80130": [39.5225, -104.9586, "Highlands Ranch"],
  "80134": [39.5228, -104.7619, "Parker"],
  "80138": [39.5350, -104.6611, "Parker"],
  // Colorado Springs
  "80906": [38.7864, -104.8125, "Colorado Springs"],
  "80907": [38.8744, -104.8197, "Colorado Springs"],
  "80909": [38.8497, -104.7689, "Colorado Springs"],
  "80910": [38.8147, -104.7775, "Colorado Springs"],
  "80911": [38.7444, -104.7100, "Colorado Springs"],
  "80915": [38.8486, -104.7319, "Colorado Springs"],
  "80917": [38.8717, -104.7517, "Colorado Springs"],
  "80918": [38.8911, -104.7678, "Colorado Springs"],
  "80919": [38.9072, -104.8553, "Colorado Springs"],
  "80920": [38.9456, -104.7639, "Colorado Springs"],
  "80921": [39.0394, -104.8242, "Monument"],
  "80922": [38.8919, -104.7019, "Colorado Springs"],
  "80923": [38.9000, -104.7325, "Colorado Springs"],
  "80924": [38.9714, -104.7308, "Colorado Springs"],
  "80925": [38.7536, -104.6972, "Colorado Springs"],
  // Pueblo
  "81001": [38.2942, -104.5800, "Pueblo"],
  "81003": [38.2839, -104.6333, "Pueblo"],
  "81004": [38.2306, -104.6486, "Pueblo"],
  "81005": [38.2589, -104.6878, "Pueblo"],
  "81006": [38.2747, -104.5147, "Pueblo"],
  "81007": [38.3094, -104.7378, "Pueblo West"],
  "81008": [38.3286, -104.6253, "Pueblo"],
};

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json",
  };
}

function json(status, body) {
  return { statusCode: status, headers: corsHeaders(), body: JSON.stringify(body) };
}

async function tursoExec(sql, args) {
  const requests = [
    { type: "execute", stmt: { sql, args: args || [] } },
    { type: "close" },
  ];
  const res = await fetch(TURSO_DB_URL.replace("libsql://", "https://") + "/v2/pipeline", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + TURSO_DB_TOKEN,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ requests }),
  });
  const data = await res.json();
  if (!res.ok || (data.results && data.results[0] && data.results[0].type === "error")) {
    const errMsg = data.results && data.results[0] && data.results[0].error ? data.results[0].error.message : ("Turso " + res.status);
    throw new Error(errMsg);
  }
  return data;
}

async function ensureTable() {
  await tursoExec(
    "CREATE TABLE IF NOT EXISTS " + TABLE + " (" +
    "id INTEGER PRIMARY KEY AUTOINCREMENT, " +
    "zip TEXT NOT NULL, " +
    "location TEXT, " +
    "risk_level TEXT, " +
    "spc_category TEXT, " +
    "hail_probability INTEGER, " +
    "wind_probability INTEGER, " +
    "tornado_probability INTEGER, " +
    "brief TEXT, " +
    "actions TEXT, " +
    "valid_through TEXT, " +
    "created_at TEXT DEFAULT CURRENT_TIMESTAMP)"
  );
}

// --- NWS SPC categorical outlook ---
// SPC publishes a Day-1 categorical outlook as a feature collection.
// Categories (lowest -> highest): TSTM, MRGL, SLGT, ENH, MDT, HIGH
// We do a simple point-in-polygon test against each feature's geometry.

function pointInRing(point, ring) {
  // Ray casting algorithm
  let inside = false;
  const x = point[0], y = point[1];
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    const intersect = ((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInPolygon(point, polygon) {
  if (!polygon || !polygon.length) return false;
  if (!pointInRing(point, polygon[0])) return false;
  for (let i = 1; i < polygon.length; i++) if (pointInRing(point, polygon[i])) return false;
  return true;
}

function pointInGeometry(point, geom) {
  if (!geom) return false;
  if (geom.type === "Polygon") return pointInPolygon(point, geom.coordinates);
  if (geom.type === "MultiPolygon") {
    for (const poly of geom.coordinates) if (pointInPolygon(point, poly)) return true;
    return false;
  }
  return false;
}

const CATEGORY_RANK = { TSTM: 1, MRGL: 2, SLGT: 3, ENH: 4, MDT: 5, HIGH: 6 };

async function fetchSpcOutlook(point) {
  // Try the categorical outlook first; fall back to "no signal" if anything fails.
  try {
    const url = "https://www.spc.noaa.gov/products/outlook/day1otlk_cat.lyr.geojson";
    const res = await fetch(url);
    if (!res.ok) throw new Error("SPC " + res.status);
    const data = await res.json();
    let best = null;
    for (const feat of data.features || []) {
      if (pointInGeometry(point, feat.geometry)) {
        const label = (feat.properties && (feat.properties.LABEL || feat.properties.DN)) || "TSTM";
        const rank = CATEGORY_RANK[label] || 0;
        if (!best || rank > best.rank) best = { label, rank, properties: feat.properties || {} };
      }
    }
    if (!best) return { category: "NONE", rank: 0, source: "SPC Day-1 Convective Outlook" };
    return { category: best.label, rank: best.rank, source: "SPC Day-1 Convective Outlook" };
  } catch (e) {
    return { category: "UNAVAILABLE", rank: 0, source: "SPC unavailable", error: e.message };
  }
}

async function fetchSpcHailProb(point) {
  try {
    const url = "https://www.spc.noaa.gov/products/outlook/day1probotlk_hail.lyr.geojson";
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    let best = null;
    for (const feat of data.features || []) {
      if (pointInGeometry(point, feat.geometry)) {
        const label = (feat.properties && (feat.properties.LABEL || feat.properties.DN)) || "0";
        const num = parseInt(String(label).replace(/[^0-9]/g, ""), 10);
        if (!isNaN(num) && (best == null || num > best)) best = num;
      }
    }
    return best;
  } catch (_) { return null; }
}

async function fetchSpcWindProb(point) {
  try {
    const url = "https://www.spc.noaa.gov/products/outlook/day1probotlk_wind.lyr.geojson";
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    let best = null;
    for (const feat of data.features || []) {
      if (pointInGeometry(point, feat.geometry)) {
        const label = (feat.properties && (feat.properties.LABEL || feat.properties.DN)) || "0";
        const num = parseInt(String(label).replace(/[^0-9]/g, ""), 10);
        if (!isNaN(num) && (best == null || num > best)) best = num;
      }
    }
    return best;
  } catch (_) { return null; }
}

async function fetchSpcTornadoProb(point) {
  try {
    const url = "https://www.spc.noaa.gov/products/outlook/day1probotlk_torn.lyr.geojson";
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    let best = null;
    for (const feat of data.features || []) {
      if (pointInGeometry(point, feat.geometry)) {
        const label = (feat.properties && (feat.properties.LABEL || feat.properties.DN)) || "0";
        const num = parseInt(String(label).replace(/[^0-9]/g, ""), 10);
        if (!isNaN(num) && (best == null || num > best)) best = num;
      }
    }
    return best;
  } catch (_) { return null; }
}

function deriveRiskLevel(category, hailProb) {
  // Risk pill maps SPC category + hail probability into low/medium/high
  const cat = (category || "").toUpperCase();
  if (cat === "MDT" || cat === "HIGH") return "high";
  if (cat === "ENH") return "high";
  if (cat === "SLGT") return "medium";
  if (cat === "MRGL") return hailProb >= 15 ? "medium" : "low";
  if (hailProb >= 30) return "high";
  if (hailProb >= 15) return "medium";
  return "low";
}

function fallbackBrief(zip, location, category, hailProb, windProb, tornadoProb, riskLevel) {
  // Used if Gemini fails — generates a deterministic plain-English brief.
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  const risk = riskLevel === "high" ? "elevated"
            : riskLevel === "medium" ? "noteworthy"
            : "routine";
  let brief = "Outlook for " + (location || "Zip " + zip) + " — " + today + ".\n\n";

  if (category === "UNAVAILABLE") {
    brief += "We couldn't reach the Storm Prediction Center just now, but here's the framework: check the SPC Day-1 outlook before sending crews to outdoor sites today, and watch the radar mid-afternoon when Front Range storms typically fire.";
    return brief;
  }
  if (category === "NONE" || category === "TSTM" || (!hailProb && !windProb && !tornadoProb)) {
    brief += "No severe-weather risk on the SPC Day-1 outlook for this area. Routine summer-thunderstorm potential at most. Plan today's work normally and keep an eye on radar in the afternoon — Front Range storms can pop up fast even on quiet days.";
  } else {
    brief += "SPC has placed your area in a " + (category || "general thunderstorm") + " risk for severe weather today. ";
    if (hailProb) brief += "Hail probability is around " + hailProb + "% within 25 miles of your zip. ";
    if (windProb) brief += "Damaging-wind probability is " + windProb + "%. ";
    if (tornadoProb) brief += "Tornado probability is " + tornadoProb + "%. ";
    brief += "Treat this as a " + risk + " day for outdoor work — finish exposed jobs early, stage tarps, and decide by lunch whether to pull off-site.";
  }
  return brief;
}

function deriveActions(category, hailProb, windProb, tornadoProb, riskLevel) {
  if (category === "UNAVAILABLE") {
    return [
      "Open spc.noaa.gov manually before crews leave the yard.",
      "Watch radar around 1–4pm — Front Range cells fire fastest then.",
      "Try this tool again in 30 minutes.",
    ];
  }
  if (riskLevel === "high") {
    return [
      "Pull crews off open-deck roofing by noon.",
      "Move company trucks under cover at the shop or a covered lot.",
      "Pre-stage tarps and ground crews for after-storm canvass — affected neighborhoods will need roofers within 24h.",
      "Brief foremen on the SPC " + (category || "elevated") + " category and hail probability above.",
    ];
  }
  if (riskLevel === "medium") {
    return [
      "Plan exposed work for the morning; afternoon outdoor jobs are a flex.",
      "Top off tarp inventory and check truck cover in case the cell pops.",
      "Watch the convective outlook update at 12:30pm MT for an upgrade.",
    ];
  }
  return [
    "Run today's schedule normally.",
    "Glance at radar before lunch in case an isolated cell fires.",
    "Save your prep budget for the next outlook day.",
  ];
}

async function geminiBrief({ zip, location, category, hailProb, windProb, tornadoProb, riskLevel }) {
  if (!GEMINI_API_KEY) return null;
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  const sys = "You write short, business-focused weather briefings for Colorado Front Range outdoor business owners (roofers, landscapers, auto detailers, ranchers). You translate official NWS Storm Prediction Center data into plain English with a calm, decisive tone. You never overpredict. You never use emojis. You never use the word 'utilize'. Two paragraphs max, total 100-160 words.";
  const user = "Zip: " + zip + " (" + (location || "Colorado") + ")\n" +
               "Date: " + today + "\n" +
               "SPC categorical outlook: " + (category || "NONE") + "\n" +
               "Hail probability (within 25mi): " + (hailProb != null ? hailProb + "%" : "not flagged") + "\n" +
               "Damaging wind probability: " + (windProb != null ? windProb + "%" : "not flagged") + "\n" +
               "Tornado probability: " + (tornadoProb != null ? tornadoProb + "%" : "not flagged") + "\n" +
               "Risk level: " + riskLevel + "\n\n" +
               "Write a two-paragraph brief. Paragraph 1: what the SPC says today and what it likely means for outdoor work in this specific Front Range location. Paragraph 2: the concrete decision a roofing/landscaping/detailing crew owner should make today. Use Front Range place names where natural. Do not invent numbers. Do not start with 'today'. Do not say 'as an AI'.";

  try {
    const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=" + GEMINI_API_KEY;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: user }] }],
        systemInstruction: { parts: [{ text: sys }] },
        generationConfig: { temperature: 0.5, maxOutputTokens: 500 },
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text;
    return text || null;
  } catch (_) {
    return null;
  }
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers: corsHeaders(), body: "" };
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed" });

  let zip;
  try {
    const body = JSON.parse(event.body || "{}");
    zip = String(body.zip || "").trim();
  } catch (_) {
    return json(400, { error: "Invalid JSON body" });
  }
  if (!/^\d{5}$/.test(zip)) return json(400, { error: "Enter a 5-digit zip code." });

  const centroid = ZIP_CENTROIDS[zip];
  if (!centroid) {
    return json(400, {
      error: "HailHerald is in private beta for the Front Range right now. Try a Colorado zip starting with 80 or 81 (we cover Denver, Boulder, Fort Collins, Greeley, Castle Rock, Colorado Springs, and Pueblo).",
    });
  }
  const [lat, lon, location] = centroid;
  const point = [lon, lat];

  // Fan out the SPC reads in parallel
  const [outlook, hailProb, windProb, tornadoProb] = await Promise.all([
    fetchSpcOutlook(point),
    fetchSpcHailProb(point),
    fetchSpcWindProb(point),
    fetchSpcTornadoProb(point),
  ]);

  const category = outlook.category;
  const riskLevel = deriveRiskLevel(category, hailProb || 0);

  const aiBrief = await geminiBrief({
    zip,
    location,
    category,
    hailProb,
    windProb,
    tornadoProb,
    riskLevel,
  });

  const brief = aiBrief || fallbackBrief(zip, location, category, hailProb, windProb, tornadoProb, riskLevel);
  const actions = deriveActions(category, hailProb, windProb, tornadoProb, riskLevel);

  const validThroughDate = new Date();
  validThroughDate.setHours(validThroughDate.getHours() + 24);
  const valid_through = validThroughDate.toISOString().slice(0, 16).replace("T", " ") + " UTC";

  // Persist the outlook (best-effort — the user gets their answer even if Turso hiccups)
  try {
    if (TURSO_DB_URL && TURSO_DB_TOKEN) {
      await ensureTable();
      await tursoExec(
        "INSERT INTO " + TABLE + " (zip, location, risk_level, spc_category, hail_probability, wind_probability, tornado_probability, brief, actions, valid_through) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
          { type: "text", value: zip },
          { type: "text", value: location || "Colorado" },
          { type: "text", value: riskLevel },
          { type: "text", value: category || "NONE" },
          hailProb != null ? { type: "integer", value: String(hailProb) } : { type: "null", value: null },
          windProb != null ? { type: "integer", value: String(windProb) } : { type: "null", value: null },
          tornadoProb != null ? { type: "integer", value: String(tornadoProb) } : { type: "null", value: null },
          { type: "text", value: brief },
          { type: "text", value: JSON.stringify(actions) },
          { type: "text", value: valid_through },
        ]
      );
    }
  } catch (e) {
    console.error("turso write failed", e.message);
  }

  return json(200, {
    zip,
    location,
    risk_level: riskLevel,
    spc_category: category,
    hail_probability: hailProb,
    wind_probability: windProb,
    tornado_probability: tornadoProb,
    brief: brief.trim(),
    actions,
    valid_through,
    data_source: outlook.source || "NOAA Storm Prediction Center",
    generated_at: new Date().toISOString(),
  });
};
