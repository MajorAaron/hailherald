// HailHerald — subscribe.js
// Email capture into the shared Turso `subscribers` table, with `idea_slug='hailherald'`.

const TURSO_DB_URL = process.env.TURSO_DB_URL;
const TURSO_DB_TOKEN = process.env.TURSO_DB_TOKEN;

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
  const requests = [{ type: "execute", stmt: { sql, args: args || [] } }, { type: "close" }];
  const res = await fetch(TURSO_DB_URL.replace("libsql://", "https://") + "/v2/pipeline", {
    method: "POST",
    headers: { Authorization: "Bearer " + TURSO_DB_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify({ requests }),
  });
  const data = await res.json();
  if (!res.ok || (data.results && data.results[0] && data.results[0].type === "error")) {
    const errMsg = data.results && data.results[0] && data.results[0].error ? data.results[0].error.message : ("Turso " + res.status);
    throw new Error(errMsg);
  }
  return data;
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers: corsHeaders(), body: "" };
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed" });

  let email, zip, source;
  try {
    const body = JSON.parse(event.body || "{}");
    email = String(body.email || "").trim().toLowerCase();
    zip = String(body.zip || "").trim();
    source = String(body.source || "landing").trim();
  } catch (_) {
    return json(400, { error: "Invalid JSON body" });
  }
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return json(400, { error: "Enter a valid email address." });
  }

  // Encode zip into source so we can recover it later (e.g. "tool:80303")
  const sourceTagged = zip && /^\d{5}$/.test(zip) ? source + ":" + zip : source;

  try {
    await tursoExec(
      "INSERT OR IGNORE INTO subscribers (idea_slug, email, source, created_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)",
      [
        { type: "text", value: "hailherald" },
        { type: "text", value: email },
        { type: "text", value: sourceTagged },
      ]
    );
  } catch (e) {
    return json(500, { error: "Couldn't save right now. Try again in a minute?" });
  }

  return json(200, { ok: true, email, source: sourceTagged });
};
