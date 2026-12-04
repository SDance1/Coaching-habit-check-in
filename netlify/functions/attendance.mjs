// Leader hub data: returns the check-in form's submissions, only for the right PIN.
// Needs one environment variable in Netlify: NETLIFY_API_TOKEN (a personal access token).
// Optional: LEADER_PIN to change the PIN without editing code (defaults to 1915).
const env = k => (globalThis.Netlify && Netlify.env && Netlify.env.get(k)) || process.env[k];

export default async (req, context) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  let body = {};
  try { body = await req.json(); } catch (_) {}
  const pin = String(env("LEADER_PIN") || "1915");
  if (String(body.pin || "") !== pin) {
    await new Promise(r => setTimeout(r, 800)); // slows down guessing
    return Response.json({ error: "bad_pin" }, { status: 401 });
  }
  const token = env("NETLIFY_API_TOKEN");
  if (!token) return Response.json({ error: "no_token" }, { status: 500 });
  const siteId = (context && context.site && context.site.id) || env("SITE_ID");
  const all = [];
  for (let page = 1; page <= 20; page++) {
    const r = await fetch(`https://api.netlify.com/api/v1/sites/${siteId}/submissions?per_page=100&page=${page}`,
      { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) return Response.json({ error: "api", status: r.status }, { status: 502 });
    const batch = await r.json();
    all.push(...batch);
    if (batch.length < 100) break;
  }
  const rows = all
    .filter(s => (s.form_name || "") === "checkin")
    .map(s => ({ name: (s.data && s.data.name) || "", store: (s.data && s.data.store) || "", call: (s.data && s.data.call) || "", at: s.created_at }));
  return Response.json({ rows }, { headers: { "Cache-Control": "no-store" } });
};
