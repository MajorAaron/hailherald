// HailHerald — history.js
// Returns the most recent zip outlooks for the "recent outlooks" list on the tool page.

const TURSO_DB_URL = process.env.TURSO_DB_URL;
const TURSO_DB_TOKEN = process.env.TURSO_DB_TOKEN;
const TABLE = "hailherald_outlooks";

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json",
  };
}
function json(status, body) {
  return { statusCode: status, headers: corsHeaders(), body: JSON.stringify(body) };
}

async function tursoExec(sql, args) {
  const requests = [{ type: "execute", stmt: { sql, args: args || [] } }, { type: "close" }];
  const res = await fetch(TURSO_DB_URL.replace("libsql://", "https://") + "/v2/pipeline", {
    method: "POST",
    headers: { Authorization: "Bearer " + TURSO_DB_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify({ requests }),
  });
  return res.json();
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers: corsHeaders(), body: "" };

  let limit = 6;
  try {
    const q = (event.queryStringParameters || {}).limit;
    const n = parseInt(q, 10);
    if (!isNaN(n) && n > 0 && n <= 50) limit = n;
  } catch (_) {}

  if (!TURSO_DB_URL || !TURSO_DB_TOKEN) return json(200, { outlooks: [] });

  try {
    const data = await tursoExec(
      "SELECT zip, location, risk_level, spc_category, hail_probability, brief, created_at " +
      "FROM " + TABLE + " ORDER BY id DESC LIMIT ?",
      [{ type: "integer", value: String(limit) }]
    );
    const result = data && data.results && data.results[0] && data.results[0].response && data.results[0].response.result;
    if (!result) return json(200, { outlooks: [] });

    const cols = (result.cols || []).map((c) => c.name);
    const rows = (result.rows || []).map((row) => {
      const obj = {};
      row.forEach((cell, i) => {
        const key = cols[i];
        if (cell.type === "null") obj[key] = null;
        else if (cell.type === "integer") obj[key] = parseInt(cell.value, 10);
        else obj[key] = cell.value;
      });
      return obj;
    });
    return json(200, { outlooks: rows });
  } catch (e) {
    return json(200, { outlooks: [], error: e.message });
  }
};
