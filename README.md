# hamish, a pet that lives

A small painted world and a haggis in it with a mind of his own. No dialogue tree, no script, no server: five wants, a fading memory, a diary, and a day that keeps running without you. There is also a first look at the same hillside in three dimensions.

Hamish is a haggis, the mythical Scottish animal: a round shaggy heap of fur with wee feet, soft ears and a snout. He lives on a hillside with a tree, a pond, a feeder and a cottage he has never gone inside.

This is the static-site build. Open `index.html` in a browser and it works. No build step and no keys. The painted world has no dependencies; the 3D hillside uses a vendored copy of three.js r160 (MIT).

```
index.html      the front door (a painted hillside, in SVG)
world.html      the painted world: canvas, mind, diary, everything inline
world3d.html   the 3d hillside, a first look (three.js, vendored)
vendor/          three.module.js, three.js r160, MIT
adopt.html      the plans and the checkout
api/worker.js   stripe checkout + entitlement, one dependency-free worker
api/wrangler.toml
README.md
```

## the world

A hill, a tree with a nest under it, a pond, a warm rock, a feeder, a cottage with one lit window, and a bit of weather. Time runs at **one game-minute per real second** at 1×, so a day passes in about twenty-four minutes; 8× and 30× are there for watching a week happen.

Things you can put in it: seeds, a ball, a bell. Your hand pets whoever is closest. Nothing is a menu. Hamish decides whether any of it matters.

## the 3d hillside

`world3d.html` is a first look at the hillside as an actual place: a low-poly island, a cottage, a pond, pines, nesting birds, long shadows, and a haggis you can watch from any angle. Drag to look around, scroll to move closer, click the grass to send him somewhere, click him to pet him. Drag the seeds, ball or bell buttons to drop something. 1x and 8x still work.

It is a **separate prototype**, with its own save (`hamish.world3d.v1`). The mind here is the simpler one: food, rest, play, company, a small diary and autonomous choices. The purse, the shop, talking to him and the offline catch-up are still only in the painted world. The plan is to move them across once the look is right.

## the mind

Each animal has:

- **five wants**: food, rest, fun, social, tidy. They fall at different rates, faster at night, and are modified by temperament.
- **five traits**: curiosity, sociability, playfulness, laziness, appetite, rolled when he arrives.
- **fifteen things he knows how to do**: eat, sleep, play, wander, preen, bask, come and see you, sing, draw with a stick, watch the sky, potter about, busk, do odd jobs, sell drawings, and buy himself something.
- **a purse**. It starts empty. See below.
- **a memory** of notable moments. It fades. What remains is used in the diary and when you talk to him.
- **likes** that creep up each time he finishes something. Do the pond twice and the pond becomes more appealing.

The choice is a utility function: how loud is this want × temperament × time of day × learned preference − how far away it is, with a little noise so he is not perfectly rational. A want that gets desperate will interrupt whatever he is doing, the way one does.

**Once a game-day** he writes a diary entry in the first person, from what he actually did, what the weather was, and one thing he keeps thinking about.

**When the tab was closed**, the page works out how long the world was unobserved, simulates up to two days of it in coarse steps (needs, meals, naps, weather, diary), and shows you a "while you were away" note. The animal has been living; you just were not there.

Saves live in `localStorage` under `hamish.pet.v4`. "start over" in the footer is a new animal, not amnesia.

### talking to him

By default the replies come from the small local mind, which knows his mood, wants, weather and memories. You can point it at any OpenAI-compatible `/chat/completions` endpoint in **settings**: endpoint, model, key. The key is stored in `localStorage` and sent straight from the browser, which is fine on your own machine and a bad idea on a public page without a proxy in front. If the model fails, the local mind answers instead.

## his own money

On the first morning he notices that everything in the world wants paying for, and says so. After that he has a purse, shown under "the mind", and he fills it himself: busking by the pond with the bell, doing odd jobs at the cottage step, and selling stick drawings to whoever passes. The amount lands over his head as a small coin and a number.

He also spends it himself, when he can afford the next thing and nothing more urgent is happening: a tin of good seeds, a cushion for the nest, a small lamp (which is lit at night), a tweed hat (which he wears). The jar beside the nest fills as he saves. You cannot give him money or spend it for him; it is his.

None of it is real currency. It is a number in the save file, and the only thing it buys is a slightly nicer life inside the painting.

## the money

The world is free. A second animal (dot the cat) is the paid thing, and it is one line of state: an entitlement in `localStorage` that the world checks on boot.

There are three levels of wiring, in order of effort:

### 1. demo (nothing to do)

With no config, `adopt.html` runs a pretend checkout. Pressing "simulate a paid checkout" writes the same entitlement a real purchase would, for thirty days, and dot moves in. Useful for seeing the whole flow and for testing the world without touching money.

### 2. Stripe Payment Links (ten minutes, no server)

Make two recurring prices in Stripe (monthly, yearly), turn on a payment link for each, then put them at the top of `adopt.html`:

```js
var PETWORLD = {
  apiBase: "",
  checkout: {
    monthly: "https://buy.stripe.com/xxxxxxxx",
    yearly: "https://buy.stripe.com/yyyyyyyy"
  }
};
```

The buttons redirect. This is real money, but there is no verification step: the unlock cannot be granted automatically without a backend, so with this route you would mail a link or use a post-purchase redirect plus a manual check. Fine for a small experiment, not for strangers.

### 3. the worker (the honest version)

`api/worker.js` is a Cloudflare Worker with no dependencies. It does three things:

- `POST /checkout` creates a Stripe Checkout session for the right price and returns its URL. The secret key stays on the server; the browser only sends `{ "plan": "monthly" }`.
- `GET /entitlement?session=cs_...` asks Stripe whether that session is paid and active, then returns `{ plan, expires }`. No database, so nothing to lose and nothing to keep in sync.
- `POST /webhook` verifies the Stripe signature with WebCrypto (optional; use it for logging or a mailing list).

Setup:

```bash
cd api
npx wrangler login
wrangler secret put STRIPE_SECRET_KEY       # sk_live_... or sk_test_...
wrangler secret put STRIPE_PRICE_MONTHLY    # price_... recurring
wrangler secret put STRIPE_PRICE_YEARLY     # price_... recurring
wrangler secret put APP_URL                 # https://pino-the-bird.github.io/petworld
wrangler deploy
```

Then, in both `world.html` and `adopt.html`:

```js
var PETWORLD = {
  apiBase: "https://hamish-payments.your-name.workers.dev",
  checkout: { monthly: "", yearly: "" }
};
```

And in Stripe, add a webhook to `https://<worker>/webhook` for `checkout.session.completed` and the `customer.subscription.*` events if you want the optional handler; set `STRIPE_WEBHOOK_SECRET` with `wrangler secret put`.

Flow:

1. `adopt.html` → `POST /checkout` → redirect to Stripe.
2. Stripe sends the buyer back to `world.html?session_id=cs_...`.
3. `world.html` calls `/entitlement?session=...`. The worker verifies with Stripe, returns the plan and the period end.
4. The page stores `{ plan, expires }` in `localStorage` and the cat moves in.

"forget a demo purchase" on the adopt page clears local state only. Real cancellation happens in the Stripe customer portal, which you can enable in the Stripe dashboard; the entitlement simply expires with the subscription because it is checked against Stripe each time.

**Security notes.** Never put `sk_` keys in the page. Do not trust a `plan` sent from the browser; the worker looks the price up server-side. Entitlement is a browser-side flag by design (there is no account system) — a determined person can fake it, which is the right trade for this kind of toy and the wrong one for a business with meaningful revenue. Add accounts and a signed token if it grows.

## shipping it

Copy this folder into the `pino-the-bird.github.io` repository as `petworld/`, commit, and it is live at `https://pino-the-bird.github.io/petworld/`. GitHub Pages needs nothing else; the worker is deployed separately on Cloudflare's free plan.

## what is actually simulated

Honest list:

- The world is 2D canvas painting, not 3D. There is no physics beyond hops and distance.
- Hamish is drawn from primitives (a fur ball, a snout, whiskers), not a spritesheet or a model.
- The mind is a utility-based behaviour system with memory and drifting preferences, not an LLM. The LLM is optional and only writes speech.
- Two animals do not model each other deeply; they share the world, the weather and the nest.
- "24/7" here means the world catches up when the page reopens, capped at two simulated days. For genuine continuous life, run the simulation in a worker with a scheduled tick and shared storage (Durable Object, D1, or Redis), and have the page read that. The mind in this file is written so it can be moved server-side without changing the actions.

## licence

CC BY-NC-SA 4.0, in the spirit of the rest of the site.
