// Stylized Loom mascots, exported as transparent 304px photo overlays.
const groups = [
  {
    "id": "pia",
    "label": "Pia",
    "stickers": [
      {
        "id": "pia-heart-shades",
        "label": "Heart shades",
        "src": "assets/partner-memory-stickers/pia-heart-shades.webp"
      },
      {
        "id": "pia-big-heart",
        "label": "Big heart",
        "src": "assets/partner-memory-stickers/pia-big-heart.webp"
      },
      {
        "id": "pia-coffee-first",
        "label": "Coffee first",
        "src": "assets/partner-memory-stickers/pia-coffee-first.webp"
      },
      {
        "id": "pia-on-repeat",
        "label": "On repeat",
        "src": "assets/partner-memory-stickers/pia-on-repeat.webp"
      },
      {
        "id": "pia-berry-treat",
        "label": "Berry treat",
        "src": "assets/partner-memory-stickers/pia-berry-treat.webp"
      },
      {
        "id": "pia-caught-on-camera",
        "label": "Caught on camera",
        "src": "assets/partner-memory-stickers/pia-caught-on-camera.webp"
      },
      {
        "id": "pia-cheering-you-on",
        "label": "Cheering you on",
        "src": "assets/partner-memory-stickers/pia-cheering-you-on.webp"
      },
      {
        "id": "pia-snug-as-a-bud",
        "label": "Snug as a bud",
        "src": "assets/partner-memory-stickers/pia-snug-as-a-bud.webp"
      },
      {
        "id": "pia-mix-tape",
        "label": "Mix tape",
        "src": "assets/partner-memory-stickers/pia-mix-tape.webp"
      }
    ]
  },
  {
    "id": "ember",
    "label": "Ember",
    "stickers": [
      {
        "id": "ember-a-little-flower",
        "label": "A little flower",
        "src": "assets/partner-memory-stickers/ember-a-little-flower.webp"
      },
      {
        "id": "ember-sweet-dreams",
        "label": "Sweet dreams",
        "src": "assets/partner-memory-stickers/ember-sweet-dreams.webp"
      },
      {
        "id": "ember-warm-mug",
        "label": "Warm mug",
        "src": "assets/partner-memory-stickers/ember-warm-mug.webp"
      },
      {
        "id": "ember-scarf-weather",
        "label": "Scarf weather",
        "src": "assets/partner-memory-stickers/ember-scarf-weather.webp"
      },
      {
        "id": "ember-book-break",
        "label": "Book break",
        "src": "assets/partner-memory-stickers/ember-book-break.webp"
      },
      {
        "id": "ember-wish-on-a-star",
        "label": "Wish on a star",
        "src": "assets/partner-memory-stickers/ember-wish-on-a-star.webp"
      },
      {
        "id": "ember-lets-celebrate",
        "label": "Let’s celebrate",
        "src": "assets/partner-memory-stickers/ember-lets-celebrate.webp"
      },
      {
        "id": "ember-air-mail",
        "label": "Air mail",
        "src": "assets/partner-memory-stickers/ember-air-mail.webp"
      },
      {
        "id": "ember-little-hello",
        "label": "Little hello",
        "src": "assets/partner-memory-stickers/ember-little-hello.webp"
      }
    ]
  },
  {
    "id": "together",
    "label": "Together",
    "stickers": [
      {
        "id": "together-blanket-buddies",
        "label": "Blanket buddies",
        "src": "assets/partner-memory-stickers/together-blanket-buddies.webp"
      },
      {
        "id": "together-movie-night",
        "label": "Movie night",
        "src": "assets/partner-memory-stickers/together-movie-night.webp"
      },
      {
        "id": "together-love-note",
        "label": "Love note",
        "src": "assets/partner-memory-stickers/together-love-note.webp"
      },
      {
        "id": "together-cake-for-two",
        "label": "Cake for two",
        "src": "assets/partner-memory-stickers/together-cake-for-two.webp"
      },
      {
        "id": "together-high-five",
        "label": "High five",
        "src": "assets/partner-memory-stickers/together-high-five.webp"
      },
      {
        "id": "together-rainy-day",
        "label": "Rainy day",
        "src": "assets/partner-memory-stickers/together-rainy-day.webp"
      },
      {
        "id": "together-sundae-for-two",
        "label": "Sundae for two",
        "src": "assets/partner-memory-stickers/together-sundae-for-two.webp"
      },
      {
        "id": "together-tied-together",
        "label": "Tied together",
        "src": "assets/partner-memory-stickers/together-tied-together.webp"
      },
      {
        "id": "together-beach-day",
        "label": "Beach day",
        "src": "assets/partner-memory-stickers/together-beach-day.webp"
      }
    ]
  }
];
export const partnerMemoryStickerGroups = Object.freeze(groups.map(({stickers, ...group}) =>
  Object.freeze({...group, stickers: Object.freeze(stickers.map(sticker => Object.freeze(sticker)))})));
