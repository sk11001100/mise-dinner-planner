# Photos for Mise

The app shows a soft placeholder wherever a photo is missing, so it works before any photos exist.
Generate these with ChatGPT and save them in the `images` folder at the root of the project
(`d:\CKS_demos\vue\images\`). PNG, JPG and WebP all work; only the name before the extension matters.

Generate everything in one chat so the style stays consistent. If a face looks artificial, regenerate it rather than editing it.

## Style block

Add this to the end of every prompt:

```
Photorealistic editorial food-magazine photograph, full-frame camera, 50mm lens at f/2.8, soft natural daylight from a window on the left, gentle shadows, true-to-life colours, muted warm palette of cream, oat, soft terracotta and sage. Real-world imperfections: a few crumbs, slight unevenness, visible texture. No text, no logos, no watermark, no border. Not an illustration, not a 3D render, not over-saturated, not glossy or plastic.
```

## Scenes

**`hero-cooking` — landscape 3:2** (home page, top right)

```
A home cook in a bright, tidy modern kitchen, finishing three dishes at once: a roast chicken resting on a wooden board, a pot of rice with the lid just lifted, and a pan of green beans on the hob. The person is seen from the side at waist height, spooning sauce over the chicken, looking at the food and not at the camera. A real-looking person, not a model: natural skin texture with visible pores, natural asymmetry in the face, ordinary features, a relaxed and focused expression with no posed smile, tidy hair, a plain shirt with a clean linen apron, clean hands with short nails. No heavy makeup, no airbrushed skin, no perfectly symmetrical face. Candid documentary moment. Leave calm empty wall space in the upper right for a headline.
```

**`table-ready` — landscape 3:2** (home page, closing banner)

```
A light oak dining table seen from a 45 degree angle, set for four, with a whole meal just served and everything still hot: a roast chicken, a bowl of rice, a dish of green beans and a green salad. Light steam rising from the hot dishes. Matte off-white ceramic plates, natural linen napkins, simple glasses of water. No people, only the table. Home-cooked and generous, not styled to perfection.
```

**`kitchen-prep` — portrait 4:5** (sign-in and sign-up pages)

```
A clean kitchen worktop in a real home, pale stone surface, with ingredients prepared and waiting in small bowls: chopped onion, garlic, herbs, sliced lemon, butter. A wooden chopping board with a knife laid flat, a folded linen towel. Nothing is cooking yet. No people. Calm, orderly, plenty of empty surface on the right side.
```

## Dishes — square 1:1

Use this template and replace `[DISH]` with each line in the table:

```
[DISH], on a light oak table with a natural linen napkin at the edge of the frame. Camera at 45 degrees, the dish centred and filling about 70 percent of the frame, shallow depth of field, background softly out of focus. Home-cooked look: generous, not styled to perfection, a little sauce on the rim where natural. Same table, same light and same plate style as the previous images.
```

| File name | Write in place of `[DISH]` |
|---|---|
| `dish-roast-chicken` | A whole roast chicken with lemon and thyme, golden skin, in a dark roasting tin |
| `dish-rice` | Steamed jasmine rice in a matte off-white bowl, fluffy, with a wooden spoon |
| `dish-green-beans` | Green beans in garlic butter in a small steel pan |
| `dish-roast-potatoes` | Crisp roast potatoes with rosemary on a baking tray |
| `dish-tomato-pasta` | Spaghetti with fresh tomato and basil sauce on a matte off-white plate |
| `dish-salmon` | A pan-seared salmon fillet with crisp skin and a lemon wedge on a matte off-white plate |
| `dish-green-salad` | A mixed green leaf salad with vinaigrette in a wide ceramic bowl |
| `dish-mushroom-risotto` | Creamy mushroom risotto with parsley in a shallow off-white bowl |
| `dish-beef-stew` | Beef stew with carrots in a cast-iron pot, lid beside it |
| `dish-roast-vegetables` | Roasted peppers, courgette and red onion on a baking tray |
| `dish-flatbread` | Warm flatbreads stacked on a wooden board, lightly charred |
| `dish-apple-crumble` | Apple crumble in an oval baking dish, one spoonful taken out |
