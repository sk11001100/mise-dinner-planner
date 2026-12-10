# Mise — every dish ready at the same moment

Cooking one recipe is easy. Cooking four at once, so the chicken is rested, the potatoes are crisp and the
beans are still green when everyone sits down, is the hard part. Mise solves that.

Pick your dishes and a serving time. Mise merges the recipes into one schedule for **your** kitchen,
working backwards from serving time, then walks you through it minute by minute.

## What it does

- **Meal planner.** Choose dishes, set when you eat and describe your kitchen (cooks, oven shelves, burners).
  The plan updates instantly as a timeline and as step-by-step instructions with clock times.
- **Kitchen-aware scheduling.** One cook can only do one hands-on job at a time. Dishes share the oven only
  at compatible temperatures. Burners run out. Food that cannot wait (searing, dressing a salad) is done last;
  prep that keeps (chopping, making a dressing) fills the gaps.
- **Cook-along mode.** A large "do this now" screen with countdowns, "up next", a chime when a step is due,
  "running late" buttons, and the screen kept awake.
- **Live sync.** Open a saved meal on a phone and a tablet: ticking a step on one updates the other instantly.
- **Recipe import.** Paste a recipe from anywhere. Mise finds the ingredients, the steps, how long each takes,
  whether it is hands-on, and what needs the oven or hob. Steps where it had to guess are highlighted.
  When writing a recipe by hand, each step's time and equipment are filled in from the text as you type.
- **Recipe photos.** Add a photo to your own recipes. It is resized and re-encoded in the browser
  (a 6 MB phone photo becomes a few hundred kilobytes, and location data is dropped), then checked by the
  API by its actual file content, not its name.
- **Link previews.** Sharing a link in WhatsApp, Telegram, X, LinkedIn or Slack shows a card with a title,
  description and image: the dish photo for a recipe, otherwise a branded card rendered from HTML.
- **Accounts.** Save meals and your own recipes. Planning works without an account.

## Technology

| Layer | Choice |
|---|---|
| Web app | Nuxt 4 (Vue 3, TypeScript), server-side rendering, Tailwind CSS 4 |
| API | NestJS 12, REST and WebSockets (Socket.IO) |
| Database | SQLite through Drizzle ORM, with migrations; uses the SQLite engine built into Node.js, so there is nothing native to install |
| Shared code | One TypeScript package used by both sides: types, Zod validation, the scheduler and the recipe parser |
| Auth | Email and password, scrypt hashing, HTTP-only session cookies, hashed session tokens, sign-in rate limiting |
| Tests | Vitest for the scheduler and parser |

The browser only talks to the web app's origin; `/api` is proxied to NestJS, so the session cookie stays first-party.

### How the scheduler works

All times are minutes relative to serving time. A plan is built in two passes:

1. The **last-minute part** of each dish (steps whose result cannot wait) is placed as close to serving as the
   kitchen allows.
2. The **prep** before it is fitted into the remaining gaps, within how long each step's result can wait.

Each step is placed as late as possible. If an earlier step cannot be fitted close enough to the one after it,
the later step moves earlier and the search backtracks. Because the order in which dishes are placed changes the
result, every order is tried for up to five dishes (and a spread of orders beyond that), and the plan with the
least waiting wins. The tests check every rule minute by minute: order, waiting limits, cooks, burners, oven
shelves and oven temperatures.

## Running it

Requires Node.js 24.

```bash
npm install
npm run build -w @mise/shared
npm run dev
```

- Web app: http://localhost:3100
- API: http://localhost:3101/api

The database file is created on first start at `apps/api/data/mise.db`, with 12 starter recipes.

```bash
npm test            # scheduler and parser tests
npm run build       # production build of every package
npm run og-image    # re-render the link-preview card (apps/web/public/og-image.png)
npm run images      # make compressed WebP copies of new photos in images/
```

Uploaded recipe photos are stored in `apps/api/data/uploads/`, next to the database.

## Photos

Photos live in `images/` at the project root. Until they exist, the app shows calm placeholders.
After adding a photo, run `npm run images`: it makes a compressed WebP copy (about a tenth of the size),
which the app serves instead of the original. Only the WebP copies are committed.
The prompts used to generate them are in [docs/image-prompts.md](docs/image-prompts.md).

## Project layout

```
packages/shared   types, validation, scheduler, recipe parser, starter recipes (+ tests)
apps/api          NestJS API: auth, recipes, meals, live cooking gateway, Drizzle schema and migrations
apps/web          Nuxt app: landing page, recipe library and editor, planner, cook mode
images/           photos generated from docs/image-prompts.md
```
