// this used to know the rendering later on, specially the platformer, its x horonztal, y - vertical / height , w= width of platformer
export const PLATS = [
  { x: 640, y: 250, w: 120 },
  { x: 1050, y: 250, w: 75 },
  { x: 1200, y: 215, w: 65 },
  { x: 1335, y: 180, w: 65 },
  { x: 1650, y: 250, w: 95 },
  { x: 1790, y: 205, w: 65 },
  { x: 1925, y: 165, w: 65 },
  { x: 2070, y: 220, w: 75 },
  { x: 2450, y: 250, w: 140 },
  { x: 2850, y: 250, w: 70 },
  { x: 2985, y: 210, w: 65 },
  { x: 3120, y: 165, w: 65 },
  { x: 3255, y: 210, w: 70 },
  { x: 3650, y: 250, w: 130 },
  { x: 4050, y: 250, w: 70 },
  { x: 4185, y: 205, w: 65 },
  { x: 4320, y: 160, w: 65 },
  { x: 4455, y: 205, w: 70 },
  { x: 4900, y: 250, w: 140 },
  { x: 5150, y: 250, w: 75 }
];
export const WORLD_INTERACTABLES = [
  {
    id: "village-signpost",
    x: 380,
    range: 92,
    dialogue: [
      "A wooden sign. The paint is almost completely worn away.",
      "VILLAGE TO THE RIGHT. WOODS TO THE LEFT.",
      "Well, at least I know which way to go."
    ]
  },
  {
    id: "roadside-campfire",
    x: 3300,
    range: 100,
    dialogue: [
      "Someone made a camp here. The fire is still warm.",
      "I wonder who stayed here before me."
    ],
    restDialogue: [
      "Maybe I should take a moment to catch my breath.",
      "That feels better. I should be ready to keep going."
    ],
    fullHealthDialogue: [
      "The fire is warm, but I don't need to rest right now."
    ],
    usedDialogue: [
      "The fire has burned down. I've already rested here."
    ]
  },
  {
    id: "old-stone-marker",
    x: 2650,
    range: 90,
    dialogue: [
      "There's an old stone marker here.",
      "Some names have been carved into its surface. Others have almost disappeared.",
      "I wonder how long this has been standing here."
    ]
  },
  {
    id: "old-stone-marker-2",
    x: 4600,
    range: 90,
    dialogue: [
      "Another stone marker. This one is cracked down the middle.",
      "There's a date carved into it, but most of it has faded.",
      "Someone wanted this place to be remembered."
    ]
  },
  {
    id: "clockwork-bird-1",
    x: 1250,
    range: 85,
    dialogue: [
      "A little mechanical bird resting in the grass.",
      "Its shape and colors remind me of the birds around the village.",
      "Whoever made this must have spent quite some time watching them."
    ]
  },
  {
    id: "clockwork-bird-2",
    x: 1950,
    range: 85,
    dialogue: [
      "Another mechanical bird. This one has a tiny brass key on its back.",
      "It looks almost exactly like the one I saw earlier.",
      "Even the little markings seem to be in the same places."
    ]
  },
  {
    id: "clockwork-bird-3",
    x: 3950,
    range: 85,
    dialogue: [
      "Its wings are stuck in the middle of a flap.",
      "The shape, the colors, even the tiny details. They're all so familiar.",
      "I wonder if there's a reason they're all made to look the same."
    ]
  },
  {
    id: "clockwork-bird-4",
    x: 5000,
    range: 85,
    dialogue: [
      "Another one. I'm starting to recognize every little detail.",
      "Even the scratches and faded paint look almost identical.",
      "It's strange... almost as if someone had a very particular bird in mind."
    ]
  }
];