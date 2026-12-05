/**
 * hamish payments - one dependency-free Cloudflare Worker.
 *
 *   POST /checkout      { plan: "monthly" | "yearly" }  -> { url }
 *   GET  /entitlement?session=cs_...                    -> { plan, expires }
 *   POST /webhook                                       -> 200 (optional, for logging)
 *   GET  /health                                        -> { ok: true }
 *
 * Environment (wrangler secret put ...):
 *   STRIPE_SECRET_KEY     sk_live_... or sk_test_...
 *   STRIPE_PRICE_MONTHLY  price_... (a recurring price)
 *   STRIPE_PRICE_YEARLY   price_... (a recurring price)
 *   APP_URL               https://pino-the-bird.github.io/petworld
 *   STRIPE_WEBHOOK_SECRET whsec_... (only needed for /webhook)
 *
 * Why this shape: the browser never sees a secret key, and nothing is
 * trusted from the client. The unlock is derived by asking Stripe whether
 * the checkout session was paid, so there is no database to run or lose.
 */

const STRIPE = "https://api.stripe.com/v1";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400"
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: Object.assign({ "Content-Type": "application/json", "Cache-Control": "no-store" }, CORS)
  });
}

function form(params) {
  const out = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) out.append(k, String(v));
  return out;
}

async function stripe(env, path, init = {}) {
  const res = await fetch(STRIPE + path, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(init.headers || {})
    }
  });
  const data = await res.json();
  if (!res.ok) {
    const message = (data && data.error && data.error.message) || "stripe request failed";
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }
  return data;
}

function priceFor(env, plan) {
  if (plan === "monthly") return env.STRIPE_PRICE_MONTHLY;
  if (plan === "yearly") return env.STRIPE_PRICE_YEARLY;
  return null;
}

async function checkout(request, env) {
  let body = {};
  try { body = await request.json(); } catch (err) { return json({ error: "expected json" }, 400); }
  const plan = body.plan === "yearly" ? "yearly" : body.plan === "monthly" ? "monthly" : null;
  if (!plan) return json({ error: "plan must be monthly or yearly" }, 400);
  const price = priceFor(env, plan);
  if (!price) return json({ error: "that plan is not configured on the server" }, 500);

  const app = String(env.APP_URL || "").replace(/\/$/, "");
  if (!app) return json({ error: "APP_URL is not set" }, 500);

  const ref = "hamish_" + plan + "_" + crypto.randomUUID();
  try {
    const session = await stripe(env, "/checkout/sessions", {
      method: "POST",
      body: form({
        mode: "subscription",
        "line_items[0][price]": price,
        "line_items[0][quantity]": 1,
        success_url: app + "/world.html?session_id={CHECKOUT_SESSION_ID}",
        cancel_url: app + "/adopt.html?checkout=cancelled",
        allow_promotion_codes: "true",
        client_reference_id: ref,
        "metadata[plan]": plan,
        "subscription_data[metadata][plan]": plan
      })
    });
    return json({ url: session.url, id: session.id });
  } catch (err) {
    return json({ error: err.message }, 502);
  }
}

function periodEnd(subscription) {
  if (!subscription || typeof subscription !== "object") return null;
  if (subscription.current_period_end) return subscription.current_period_end;
  const items = subscription.items && subscription.items.data;
  if (items && items.length && items[0].current_period_end) return items[0].current_period_end;
  return null;
}

async function entitlement(url, env) {
  const sessionId = url.searchParams.get("session");
  if (!sessionId || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return json({ error: "bad session" }, 400);
  try {
    const session = await stripe(env, "/checkout/sessions/" + encodeURIComponent(sessionId) + "?expand[]=subscription");
    const paid = session.payment_status === "paid" || session.status === "complete";
    if (!paid) return json({ plan: null, reason: "unpaid" }, 200);
    const sub = session.subscription && typeof session.subscription === "object" ? session.subscription : null;
    if (sub && sub.status && ["active", "trialing", "past_due"].indexOf(sub.status) === -1) {
      return json({ plan: null, reason: "subscription " + sub.status }, 200);
    }
    const plan = (session.metadata && session.metadata.plan) ||
      (sub && sub.metadata && sub.metadata.plan) || "companion";
    return json({ plan, expires: periodEnd(sub), reference: session.client_reference_id || null }, 200);
  } catch (err) {
    return json({ error: err.message }, err.status || 502);
}
}

async function verifyWebhook(request, env) {
  const signature = request.headers.get("stripe-signature");
  if (!signature || !env.STRIPE_WEBHOOK_SECRET) return false;
  const raw = await request.text();
  const parts = {};
  signature.split(",").forEach((piece) => {
    const [k, v] = piece.split("=");
    parts[k] = v;
  });
  if (!parts.t || !parts.v1) return false;
  const age = Math.abs(Date.now() / 1000 - Number(parts.t));
  if (age > 300) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env.STRIPE_WEBHOOK_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(parts.t + "." + raw));
  const hex = Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
  if (hex.length !== parts.v1.length) return false;
  let diff = 0;
  for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ parts.v1.charCodeAt(i);
  return diff === 0;
}

async function webhook(request, env) {
  const ok = await verifyWebhook(request, env);
  if (!ok) return json({ error: "bad signature" }, 400);
  return json({ received: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "");

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (path === "" || path === "/health") return json({ ok: true, service: "hamish payments" });
    if (path === "/checkout" && request.method === "POST") return checkout(request, env);
    if (path === "/entitlement" && request.method === "GET") return entitlement(url, env);
    if (path === "/webhook" && request.method === "POST") return webhook(request, env);
    return json({ error: "not found" }, 404);
  }
};