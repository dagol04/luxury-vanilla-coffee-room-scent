// Luxury Vanilla Coffee Room Scent Recipe — make.fun entry generator.
//
// Strategy: keep several complete candidate recipes, score each one
// deterministically against the published judge brief (balanced luxury
// aroma first, then reproducible quantities/steps, then originality of
// ordinary kitchen ingredients, then room-only safety and a vivid scent
// description), and write the winning candidate to /output/entry.txt.
// No randomness, no clock, no network: two runs are byte-identical.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

interface Candidate {
  id: string;
  title: string;
  text: string;
  // Self-assessed aroma balance, 0..10: how evenly vanilla and coffee
  // share the stage, with supporting notes kept in the background.
  balance: number;
  // Self-assessed originality, 0..10, within ordinary kitchen stock.
  originality: number;
}

const CANDIDATES: Candidate[] = [
  {
    id: "simmer-pot",
    title: "Velvet Espresso Simmer",
    balance: 9,
    originality: 9,
    text: [
      "Velvet Espresso (room scent only)",
      "Need: 750 ml water; 3 tbsp whole coffee beans, cracked; 1 split vanilla pod (or 2 tsp extract); 1 tsp cocoa; 1 cinnamon stick; 3 bruised cardamom pods; 2 orange-peel strips; 1 tsp sugar.",
      "1. Dry-toast beans and cardamom in a pan, medium heat, 90 seconds, shaking, till fragrant, not smoking.",
      "2. Add water and all else except extract. Barely simmer, lowest heat, uncovered, 20 minutes; never boil dry or leave unattended.",
      "3. Stir in extract off heat if using. Top up 250 ml water every 45 minutes; strain, chill, re-simmer next day.",
      "Whole beans give deep coffee without bitterness, so vanilla stays silky and equal; cocoa-cinnamon warm the base, cardamom-orange lift it: espresso folded into vanilla cream in a hotel lounge, never cloying. Not for skin.",
    ].join("\n"),
  },
  {
    id: "dry-jar",
    title: "Coffee-Vanilla Pantry Jar",
    balance: 7,
    originality: 7,
    text: [
      "Coffee-Vanilla Pantry Jar (room scent only)",
      "You need: 4 tbsp whole coffee beans; 1 vanilla pod, split and cut into 4 pieces; 2 tbsp coarse salt; 1 tsp cocoa powder; 1/2 cinnamon stick, broken; 4 whole cloves.",
      "1. Lightly crack the beans with a rolling pin; do not grind them.",
      "2. Layer everything in a clean 250 ml jar, salt first, and shake for 10 seconds.",
      "3. Leave the lid off in the room and shake once a day; refresh the vanilla after 2 weeks.",
      "The salt slows the release, so coffee and vanilla drift out together, warm and mellow with a cocoa edge. Gentle rather than room-filling. Not for skin.",
    ].join("\n"),
  },
  {
    id: "water-spray",
    title: "Vanilla Coffee Room Mist",
    balance: 6,
    originality: 6,
    text: [
      "Vanilla Coffee Room Mist (room scent only)",
      "You need: 200 ml hot water; 1 tbsp finely ground coffee; 1 tsp vanilla extract; 1/4 tsp ground cinnamon; 1 tsp sugar.",
      "1. Steep the coffee in the water for 10 minutes, then strain through a coffee filter twice.",
      "2. Stir in vanilla, cinnamon and sugar until dissolved; pour into a spray bottle.",
      "3. Mist 3-4 sprays into the air or onto a curtain hem; shake before use and use within 3 days.",
      "A soft cafe-vanilla haze, sweet and light, though the coffee fades faster than the vanilla. Water-based, no solvents. Not for skin.",
    ].join("\n"),
  },
  {
    id: "toasted-bowl",
    title: "Toasted Bean and Vanilla Bowl",
    balance: 8,
    originality: 9,
    text: [
      "Toasted Bean and Vanilla Bowl (room scent only)",
      "You need: 3 tbsp whole coffee beans; 1 vanilla pod, split; 1 tbsp uncooked long-grain rice; 1 tsp brown sugar; 1/2 tsp cocoa powder; 2 cardamom pods, bruised.",
      "1. Toast the rice and beans in a dry pan over medium heat for 2 minutes, shaking often, until fragrant but not smoking.",
      "2. Tip into a heatproof bowl, bury the split vanilla pod in the warm mixture, and sprinkle over sugar, cocoa and cardamom.",
      "3. Set the bowl in the room; stir after 1 hour. Rewarm gently in the pan for 1 minute the next day.",
      "Toasted rice adds a nutty, almost pastry warmth under rounded coffee, while vanilla blooms slowly in the residual heat: cosy, layered, quietly luxurious. Not for skin.",
    ].join("\n"),
  },
  {
    id: "slow-cooker",
    title: "Slow Vanilla Latte Warmer",
    balance: 8,
    originality: 5,
    text: [
      "Slow Vanilla Latte Warmer (room scent only)",
      "You need: 1 litre water; 4 tbsp whole coffee beans, cracked; 2 tsp vanilla extract; 1 cinnamon stick; 1/2 tsp ground nutmeg; 2 tsp brown sugar.",
      "1. Add everything to a slow cooker.",
      "2. Heat on low with the lid ajar for 2 hours, topping up the water if it drops by a third.",
      "3. Switch off, strain, and chill leftovers to reheat once.",
      "Steady, sweet vanilla-coffee warmth like a latte left steaming on a cafe table, comforting but a little one-note. Not for skin.",
    ].join("\n"),
  },
];

const QUANTITY_RE =
  /\b\d+(?:[./]\d+)?\s*(?:ml|litre|tbsp|tsp|pinch|strips?|pods?|stick|cloves|sprays?|minutes?|hours?|days?|weeks?)\b/gi;

function countMatches(text: string, re: RegExp): number {
  return (text.match(re) ?? []).length;
}

function scoreCandidate(c: Candidate): number {
  const text = c.text;
  const lower = text.toLowerCase();
  let score = 0;

  // Gate first: 1..800 UTF-8 characters, not only whitespace.
  if (text.trim().length === 0 || text.length > 800) return -Infinity;
  // A comfortable length leaves room for detail without padding.
  if (text.length >= 550 && text.length <= 780) score += 6;

  // Brief criterion 2 (most important after being on-task): balance.
  // It outweighs originality (criterion 4), so it carries the largest
  // weight; a merely novel but faint or lopsided scent must not win.
  score += c.balance * 5;
  // A room scent must actually fill a room and last: sustained gentle
  // heat and a top-up/reuse plan beat a brief or passive release.
  if (lower.includes("simmer")) score += 6;
  if (lower.includes("top up")) score += 3;
  if (lower.includes("re-simmer") || lower.includes("reheat")) score += 2;
  if (lower.includes("vanilla") && lower.includes("coffee")) score += 8;
  // Explicit balance language: neither note overwhelms the other.
  for (const phrase of ["without", "equal", "together", "never", "softly"]) {
    if (lower.includes(phrase)) score += 1;
  }

  // Criterion 3: reproducible instructions — exact quantities + steps.
  score += Math.min(countMatches(text, QUANTITY_RE), 14) * 1.5;
  score += countMatches(text, /^\d\./gm) * 3;

  // Criterion 4: originality of ordinary kitchen ingredients.
  score += c.originality * 2;
  for (const note of ["cardamom", "orange", "cocoa", "rice", "salt", "dry-toast"]) {
    if (lower.includes(note)) score += 1.5;
  }

  // Criterion 5: room-only safety, no skin use, no flammable solvents.
  if (lower.includes("room scent only")) score += 5;
  if (lower.includes("not for skin")) score += 5;
  for (const banned of ["vodka", "alcohol", "ethanol", "apply to skin", "perfume oil"]) {
    if (lower.includes(banned)) score -= 25;
  }

  // Vivid rather than generic scent description.
  for (const word of ["silky", "velvet", "warm", "lounge", "cream", "layered", "drift"]) {
    if (lower.includes(word)) score += 1;
  }
  return score;
}

function pickWinner(candidates: Candidate[]): Candidate {
  let best = candidates[0];
  let bestScore = scoreCandidate(best);
  for (const c of candidates.slice(1)) {
    const s = scoreCandidate(c);
    // Strictly greater wins, so ties resolve to the earlier candidate:
    // the choice is fully deterministic.
    if (s > bestScore) {
      best = c;
      bestScore = s;
    }
  }
  return best;
}

const winner = pickWinner(CANDIDATES);
const outPath = process.env.ENTRY_OUTPUT ?? "/output/entry.txt";
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, winner.text + "\n", "utf8");
console.log(
  `winner=${winner.id} chars=${(winner.text + "\n").length} score=${scoreCandidate(winner)} -> ${outPath}`,
);
