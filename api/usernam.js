// api/usernam.js  →  GET /api/usernam?key=PNBHAI&q=@username

const https = require("https");
const http  = require("http");

const ADMIN_KEY    = process.env.ADMIN_SECRET || "PNBHAI";
const UPSTREAM_KEY = process.env.UPSTREAM_KEY || "rootxsuryansh";
const UPSTREAM_URL = process.env.UPSTREAM_URL || "https://tg-to-num-six.vercel.app/";

function cors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function fetchJSON(url, ms = 12000) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith("https") ? https : http;
    const timer  = setTimeout(() => reject(new Error("TIMEOUT")), ms);
    const req = client.get(url, res => {
      let raw = "";
      res.on("data", c => raw += c);
      res.on("end", () => {
        clearTimeout(timer);
        try { resolve({ status: res.statusCode, body: JSON.parse(raw) }); }
        catch { resolve({ status: res.statusCode, body: { raw } }); }
      });
    });
    req.on("error", e => { clearTimeout(timer); reject(e); });
  });
}

module.exports = async function handler(req, res) {
  cors(res);
  res.setHeader("Content-Type", "application/json");
  if (req.method === "OPTIONS") { res.status(200).end(); return; }
  if (req.method !== "GET")     { res.status(405).json({ error: "Method not allowed" }); return; }

  const { key, q } = req.query;

  // 1. Key check
  if (!key) {
    return res.status(401).json({
      error: "Missing key",
      hint: "/api/usernam?key=PNBHAI&q=@username"
    });
  }
  if (key !== ADMIN_KEY) {
    return res.status(401).json({ error: "Invalid key" });
  }

  // 2. Query check
  if (!q || q.trim() === "") {
    return res.status(400).json({
      error: "Missing query",
      hint: "/api/usernam?key=PNBHAI&q=@username"
    });
  }

  // Auto-add @ if missing
  let cleanQ = q.trim();
  if (!cleanQ.startsWith("@")) cleanQ = "@" + cleanQ;

  // 3. Upstream call
  const url = `${UPSTREAM_URL}?key=${UPSTREAM_KEY}&q=${encodeURIComponent(cleanQ)}`;

  try {
    const { status, body } = await fetchJSON(url, 12000);
    if (status !== 200) {
      return res.status(502).json({ error: `Upstream failed (${status})` });
    }

    // Strip upstream branding
    const { credit, owner, admin, help_group, your_usage, note, ...clean } = body;

    return res.status(200).json({
      ...clean,
      credit: "@ONLY1_PN"
    });

  } catch (err) {
    if (err.message === "TIMEOUT") {
      return res.status(504).json({ error: "Timeout — try again" });
    }
    console.error("[API]", err.message);
    return res.status(500).json({ error: "Lookup failed — try again" });
  }
};