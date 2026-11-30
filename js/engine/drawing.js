import { ctx, camera } from "./canvas.js";

import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  GROUND_Y,
  TRUCK_X
} from "../constants.js";

import {
  PLATS,
  WORLD_INTERACTABLES
} from "../data/world.js";

import { BOSS } from "../data/npcs.js";

const W = CANVAS_WIDTH;
const H = CANVAS_HEIGHT;

const GY = GROUND_Y;
const TX = TRUCK_X;

const readColor = color => {
  if (color.startsWith("#")) {
    const hex = color.slice(1);

    return [0, 2, 4].map(
      index => parseInt(hex.slice(index, index + 2), 16)
    );
  }

  return (color.match(/\d+/g) || ["0", "0", "0"])
    .slice(0, 3)
    .map(Number);
};

const blendColor = (day, night, amount) => {
  const a = readColor(day);
  const b = readColor(night);

  const result = a.map((value, i) =>
    Math.round(value + (b[i] - value) * amount)
  );

  return `rgb(${result.join(",")})`;
};

const smoothStep = (start, end, value) => {
  const t = Math.max(
    0,
    Math.min(1, (value - start) / (end - start))
  );

  return t * t * (3 - 2 * t);
};

const getDayCycle = time => {
  const cycleDuration = 200;

  const progress =
    ((time % cycleDuration) + cycleDuration) %
    cycleDuration / cycleDuration;

  const sunset =
    smoothStep(0.24, 0.32, progress) *
    (1 - smoothStep(0.40, 0.47, progress));

  const night =
    smoothStep(0.43, 0.52, progress) *
    (1 - smoothStep(0.70, 0.82, progress));

  const sunrise =
    smoothStep(0.68, 0.78, progress) *
    (1 - smoothStep(0.82, 0.91, progress));

  return { sunset, night, sunrise };
};

const px = x => Math.round(x - camera.x);

const rc = (x, y, w, h, color) => {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
};

const drawSky = (time, night = 0, sunset = 0, sunrise = 0) => {
  const dayColors = [
    "#91a8bb",
    "#8ba2b7",
    "#859cb2",
    "#7e95aa",
    "#778da2"
  ];

  const sunsetColors = [
    "#f8b18d",
    "#f29a91",
    "#df8298",
    "#b66b91",
    "#815477"
  ];

  const sunriseColors = [
    "#c79b9d",
    "#b88d99",
    "#a27e91",
    "#82718b",
    "#687087"
  ];

  const nightColors = [
    "#11182f",
    "#17213e",
    "#1c294b",
    "#233154",
    "#29385d"
  ];

  dayColors.forEach((color, i) => {
    let finalColor = blendColor(
      color,
      sunsetColors[i],
      sunset
    );

    finalColor = blendColor(
      finalColor,
      sunriseColors[i],
      sunrise
    );

    finalColor = blendColor(
      finalColor,
      nightColors[i],
      night
    );

    rc(0, i * 76, W, 76, finalColor);
  });

  if (sunset > 0.01) {
    ctx.save();
    ctx.globalAlpha = sunset;
    ctx.fillStyle = "#ffd18c";
    ctx.beginPath();
    ctx.arc(W - 115, 205, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (sunrise > 0.01) {
    ctx.save();
    ctx.globalAlpha = sunrise * 0.58;
    ctx.fillStyle = "#d7b4ad";
    ctx.beginPath();
    ctx.arc(W - 115, 205, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();

  ctx.globalAlpha =
    (1 - night * 0.8) *
    (1 - sunrise * 0.28);

  let cloudColor = blendColor(
    "#f1f7ff",
    "#efb2aa",
    sunset
  );

  cloudColor = blendColor(
    cloudColor,
    "#bca2b0",
    sunrise
  );

  let cloudShade = blendColor(
    "#cfe3fb",
    "#d58a9b",
    sunset
  );

  cloudShade = blendColor(
    cloudShade,
    "#95849e",
    sunrise
  );

  const cloudHighlight = blendColor(
    "#ffffff",
    "#c9b3bd",
    sunrise
  );

  for (let i = 0; i < 7; i++) {
    const x =
      ((i * 430 - camera.x * 0.15 + time * 8) %
        (W + 260) +
        W +
        260) %
        (W + 260) -
      130;

    const y = 34 + (i % 3) * 38;

    rc(x, y, 90, 16, cloudColor);
    rc(x + 16, y - 12, 44, 14, cloudColor);
    rc(x + 8, y + 16, 70, 6, cloudShade);
    rc(x + 22, y - 9, 12, 3, cloudHighlight);
    rc(x + 48, y + 2, 18, 3, cloudHighlight);
  }

  ctx.restore();

  if (night > 0) {
    ctx.save();

    for (let i = 0; i < 38; i++) {
      const x = (i * 113 + 29) % W;
      const y = (i * 47 + 17) % 190;
      const size = i % 5 === 0 ? 3 : 2;
      const alpha = 0.55 + Math.sin(time * 2 + i) * 0.25;

      ctx.globalAlpha = night * alpha;
      rc(x, y, size, size, "#fff4c2");
    }

    ctx.globalAlpha = night;
    ctx.fillStyle = "#fff1bd";
    ctx.beginPath();
    ctx.arc(W - 105, 58, 19, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#192443";
    ctx.beginPath();
    ctx.arc(W - 96, 50, 17, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
};

const drawBirds = (time, night = 0) => {
  if (night >= 0.95) return;

  const birdColor = blendColor(
    "#435b78",
    "#343650",
    night
  );

  const birdHighlight = blendColor(
    "#7895b1",
    "#55516d",
    night
  );

  ctx.save();
  ctx.globalAlpha = 0.85 * (1 - night);

  for (let group = 0; group < 3; group++) {
    const travel = time * 18;
    const range = W + 120;

    const groupX =
      ((group * 310 + travel - camera.x * 0.12) % range +
        range) % range - 60;

    const groupY = 75 + group * 25;

    for (let bird = 0; bird < 3; bird++) {
      const x = Math.round(groupX + bird * 13);

      const y = Math.round(
        groupY + bird * 3 + Math.sin(time * 2 + bird) * 2
      );

      const wingsUp = Math.sin(time * 7 + group + bird) > 0;

      if (wingsUp) {
        rc(x, y - 3, 3, 3, birdHighlight);
        rc(x + 3, y, 3, 2, birdColor);
        rc(x + 6, y - 3, 3, 3, birdHighlight);
      } else {
        rc(x, y, 3, 2, birdHighlight);
        rc(x + 3, y - 2, 3, 3, birdColor);
        rc(x + 6, y, 3, 2, birdHighlight);
      }
    }
  }

  ctx.restore();
};

const drawBuildings = (night = 0, sunset = 0, sunrise = 0) => {
  const firstBuilding = Math.floor((camera.x * 0.3) / 140);
  const twilight = Math.max(sunset, sunrise);

  let buildingColor = blendColor(
    "#cfe3fb",
    "#e49a91",
    twilight
  );

  buildingColor = blendColor(
    buildingColor,
    "#202b4a",
    night
  );

  let roofColor = blendColor(
    "#e3eeff",
    "#c77b88",
    twilight
  );

  roofColor = blendColor(
    roofColor,
    "#384463",
    night
  );

  let windowColor = blendColor(
    "#e3eeff",
    "#ffc27d",
    twilight
  );

  windowColor = blendColor(
    windowColor,
    "#ffda86",
    night
  );

  for (let i = firstBuilding - 1; i < firstBuilding + 8; i++) {
    const bx = i * 140 - camera.x * 0.3;
    const h = 70 + (((i * 37) % 5 + 5) % 5) * 20;
    const w = 70 + (((i * 53) % 3 + 3) % 3) * 20;

    rc(bx, GY - h, w, h, buildingColor);
    rc(bx, GY - h, w, 4, roofColor);

    for (let row = 14; row < h - 10; row += 22) {
      for (let col = 10; col < w - 12; col += 20) {
        rc(
          bx + col,
          GY - h + row,
          8,
          10,
          windowColor
        );
      }
    }
  }
};

const TREE_PLACEMENTS = [
  { x: 20, scale: 0.92, type: 2 },
  { x: 450, scale: 0.92, type: 2 },
  { x: 820, scale: 1.05, type: 1 },
  { x: 1280, scale: 0.88, type: 2 },
  { x: 1800, scale: 1.08, type: 0 },
  { x: 2050, scale: 0.85, type: 1 },
  { x: 2500, scale: 1.02, type: 2 },
  { x: 3170, scale: 1.08, type: 0 },
  { x: 3830, scale: 0.92, type: 1 },
  { x: 4480, scale: 1.05, type: 2 }
];
const BUSH_PLACEMENTS = [
  { x: 50, scale: 0.78, type: 0 },
  { x: 10, scale: 0.78, type: 1 },
  { x: 420, scale: 0.78, type: 1 },
  { x: 480, scale: 0.90, type: 0 },
  { x: 790, scale: 0.90, type: 1 },
  { x: 870, scale: 0.72, type: 0 },
  { x: 1235, scale: 0.80, type: 0 },
  { x: 1310, scale: 1.12, type: 1 },
  { x: 1760, scale: 1.05, type: 1 },
  { x: 1840, scale: 0.70, type: 0 },
  { x: 2010, scale: 0.72, type: 0 },
  { x: 2090, scale: 0.80, type: 1 },
  { x: 2460, scale: 0.85, type: 1 },
  { x: 2550, scale: 1.05, type: 0 },
  { x: 3130, scale: 0.90, type: 0 },
  { x: 3220, scale: 0.78, type: 1 },
  { x: 3790, scale: 0.75, type: 1 },
  { x: 3880, scale: 1.00, type: 0 },
  { x: 4440, scale: 0.82, type: 0 }
];

const FLOWER_PATCHES = [
  { x: 285, count: 3, color: 0 },
  { x: 760, count: 3, color: 1 },
  { x: 1180, count: 3, color: 2 },
  { x: 1700, count: 2, color: 0 },
  { x: 2390, count: 3, color: 1 },
  { x: 2780, count: 2, color: 2 },
  { x: 3090, count: 3, color: 0 },
  { x: 3740, count: 3, color: 1 },
  { x: 4390, count: 3, color: 2 },
  { x: 4960, count: 2, color: 0 }
];

  const drawTrees = (night = 0) => {
    const trunk = blendColor("#7a4a2b", "#57404a", night);
    const trunkHighlight = blendColor("#a76a3c", "#765568", night);

    const leafDark = blendColor("#287537", "#24483c", night);
    const leafMid = blendColor("#3f9f3a", "#315b43", night);
    const leafLight = blendColor("#58b847", "#42734a", night);
    const leafHighlight = blendColor("#8be05a", "#72996a", night);

    const shadow = blendColor("#4c743d", "#293d3c", night);

    TREE_PLACEMENTS.forEach(tree => {
      const sx = px(tree.x);

      if (sx < -120 || sx > W + 120) return;

      ctx.save();
      ctx.translate(sx, GY);
      ctx.scale(tree.scale, tree.scale);

      rc(12, -3, 42, 4, shadow);

      rc(23, -66, 12, 66, trunk);
      rc(26, -64, 3, 61, trunkHighlight);

      rc(17, -64, 11, 9, trunk);
      rc(32, -76, 14, 8, trunk);

      if (tree.type === 0) {
        rc(2, -94, 58, 34, leafDark);
        rc(7, -108, 48, 34, leafMid);
        rc(14, -121, 35, 27, leafLight);

        rc(12, -113, 13, 6, leafHighlight);
        rc(33, -116, 11, 5, leafHighlight);

        rc(1, -86, 12, 8, leafMid);
        rc(48, -91, 12, 9, leafDark);
        rc(24, -100, 5, 4, leafDark);
      }

      if (tree.type === 1) {
        rc(25, -132, 10, 21, leafDark);

        rc(18, -117, 25, 22, leafMid);
        rc(11, -100, 39, 23, leafDark);
        rc(4, -81, 53, 21, leafMid);

        rc(21, -126, 7, 7, leafHighlight);
        rc(17, -110, 9, 5, leafHighlight);
        rc(34, -96, 8, 5, leafHighlight);
        rc(12, -78, 12, 5, leafLight);
      }

      if (tree.type === 2) {
        rc(2, -96, 58, 36, leafDark);
        rc(7, -112, 48, 32, leafMid);
        rc(16, -127, 30, 26, leafLight);

        rc(-2, -89, 15, 15, leafMid);
        rc(47, -91, 15, 15, leafDark);

        rc(14, -119, 12, 6, leafHighlight);
        rc(36, -111, 10, 5, leafHighlight);
        rc(5, -96, 9, 5, leafHighlight);
        rc(45, -99, 7, 5, leafMid);
      }

      ctx.restore();
    });
  };

const drawBushes = (night = 0) => {
  const dark = blendColor("#328638", "#24483c", night);
  const base = blendColor("#4fae3a", "#315c42", night);
  const light = blendColor("#5cc247", "#497b4d", night);
  const highlight = blendColor("#8be05a", "#72996a", night);

  BUSH_PLACEMENTS.forEach(bush => {
    const sx = px(bush.x);

    if (sx < -70 || sx > W + 70) return;

    ctx.save();
    ctx.translate(sx, GY);
    ctx.scale(bush.scale, bush.scale);

    rc(-2, -3, 45, 4, dark);

    if (bush.type === 0) {
      rc(1, -11, 17, 12, dark);
      rc(6, -18, 20, 16, base);
      rc(20, -14, 20, 13, dark);
      rc(25, -19, 15, 13, light);

      rc(10, -16, 8, 4, highlight);
      rc(28, -17, 6, 3, highlight);
      rc(2, -9, 7, 3, base);
    }

    if (bush.type === 1) {
      rc(0, -10, 43, 10, dark);

      rc(5, -17, 17, 14, base);
      rc(15, -22, 19, 17, light);
      rc(28, -16, 17, 13, base);

      rc(10, -16, 7, 4, highlight);
      rc(23, -20, 7, 4, highlight);
      rc(35, -13, 5, 3, light);
    }

    ctx.restore();
  });
};



const drawFlowers = (night = 0) => {
  const stem = blendColor("#3f9f3a", "#315441", night);
  const leaf = blendColor("#69c441", "#315b43", night);

  const palettes = [
    ["#ff9ac1", "#ffd166"],
    ["#fff0cf", "#ff9ac1"],
    ["#c5a5ff", "#ffd166"]
  ];

  FLOWER_PATCHES.forEach(patch => {
    for (let i = 0; i < patch.count; i++) {
      const flowerX = px(patch.x + i * 11);

      if (flowerX < -12 || flowerX > W + 12) continue;

      const flowerColor = palettes[patch.color][
        i % palettes[patch.color].length
      ];

      const flowerY = GY - 15 - (i % 2) * 3;

      rc(flowerX, GY - 10, 2, 10, stem);
      rc(flowerX - 4, GY - 7, 5, 2, leaf);
      rc(flowerX + 2, GY - 5, 5, 2, leaf);

      rc(flowerX - 3, flowerY + 2, 3, 3, flowerColor);
      rc(flowerX + 2, flowerY + 2, 3, 3, flowerColor);
      rc(flowerX, flowerY - 1, 3, 3, flowerColor);
      rc(flowerX, flowerY + 5, 3, 2, flowerColor);

      rc(flowerX, flowerY + 2, 3, 3, "#ffd166");
    }
  });
};

const drawGround = (night = 0) => {
  const grass = blendColor("#69c441", "#315440", night);
  const grassLight = blendColor("#8be05a", "#577b59", night);
  const dirt = blendColor("#a2593c", "#49394a", night);
  const dirtDark = blendColor("#8e4a30", "#352f42", night);
  const dirtLight = blendColor("#c27a50", "#685064", night);

  rc(0, GY, W, 10, grass);
  rc(0, GY, W, 3, grassLight);
  rc(0, GY + 10, W, H, dirt);

  for (let row = 0; row < 4; row++) {
    for (
      let sx = -(camera.x % 20) - 20;
      sx < W;
      sx += 20
    ) {
      const i = Math.floor((sx + camera.x) / 20);
      const offset = (i + row) % 4 < 2 ? 0 : 7;

      rc(
        sx,
        GY + 26 + row * 26 + offset,
        20,
        6,
        dirtDark
      );

      if ((i + row) % 3 === 0) {
        rc(
          sx + 5,
          GY + 17 + row * 26 + offset,
          3,
          2,
          dirtLight
        );
      }
    }
  }

  for (let i = 0; i < 35; i++) {
    const sx = px(i * 57 + 21);

    if (sx < -5 || sx > W + 5) continue;

    if (i % 3 === 0) {
      rc(sx, GY + 44 + (i % 4) * 22, 3, 2, dirtLight);
    }
  }
};

const drawGrassDetails = (night = 0) => {
  const grass = blendColor("#4b9c42", "#315b47", night);
  const light = blendColor("#8bdc61", "#72996a", night);

  const firstSection = Math.floor(camera.x / 78);

  for (
    let i = firstSection - 1;
    i <= firstSection + Math.ceil(W / 78) + 1;
    i++
  ) {
    const worldX = i * 78 + 24;
    const sx = px(worldX);

    if (sx < -10 || sx > W + 10) continue;

    const height = i % 3 === 0 ? 4 : 3;

    rc(sx, GY - height, 2, height, grass);

    if (i % 2 === 0) {
      rc(sx + 3, GY - 4, 2, 4, light);
    }

    if (i % 4 === 0) {
      rc(sx + 6, GY - 2, 2, 2, grass);
    }
  }
};

const drawStreetLights = (
  night = 0,
  sunset = 0,
  sunrise = 0,
  time = 0,
  bossAwakening = 0
) => {
  const baseLightLevel = Math.max(
    night,
    sunset * 0.65,
    sunrise * 0.65
  );

  const firstLamp = Math.floor((camera.x - 300) / 620);

  const pole = blendColor("#665b5a", "#39394e", night);
  const poleHighlight = blendColor("#a28a76", "#62546a", night);
  const frame = blendColor("#514b55", "#33334a", night);

  for (let i = firstLamp; i < firstLamp + 4; i++) {
    if (i === 0) continue;

    const worldX = i * 620 + 300;
    const sx = px(worldX);

    if (sx < -35 || sx > W + 35) continue;

    const top = GY - 82;

    const flickerWave = Math.sin(time * 19 + i * 4.7);
    const flickerNoise = Math.sin(time * 37 + i * 8.3);

    const flicker =
      flickerWave > -0.15 && flickerNoise > -0.55
        ? 1
        : 0.08;

    const effectiveFlicker =
      1 - bossAwakening + bossAwakening * flicker;

    const lightLevel = baseLightLevel * effectiveFlicker;

    if (lightLevel > 0.02) {
      ctx.save();
      ctx.globalAlpha = lightLevel * 0.10;

      rc(sx - 13, top - 11, 33, 30, "#ffd88a");
      rc(sx - 7, top - 17, 21, 43, "#ffd88a");

      ctx.restore();
    }

    rc(sx, top + 10, 5, 72, pole);
    rc(sx + 1, top + 11, 2, 68, poleHighlight);
    rc(sx - 5, GY - 3, 15, 4, frame);
    rc(sx - 3, top + 7, 11, 4, frame);
    rc(sx + 5, top + 1, 5, 8, frame);
    rc(sx + 7, top - 2, 16, 4, pole);
    rc(sx + 13, top - 10, 16, 13, frame);

    rc(
      sx + 16,
      top - 7,
      10,
      7,
      blendColor("#b9d5d7", "#ffd77d", lightLevel)
    );

    rc(sx + 12, top - 11, 18, 3, frame);
    rc(sx + 13, top + 1, 16, 3, frame);

    if (lightLevel > 0.04) {
      ctx.save();
      ctx.globalAlpha = lightLevel;
      rc(sx + 19, top - 5, 3, 3, "#fff2b5");
      ctx.restore();
    }
  }
};
const drawBreezeGrass = (time, night = 0) => {
  const dark = blendColor("#46983d", "#315441", night);
  const mid = blendColor("#62b94b", "#477b52", night);
  const light = blendColor("#8be05a", "#72996a", night);

  const firstSection = Math.floor(camera.x / 145);

  ctx.save();

  for (
    let i = firstSection - 1;
    i <= firstSection + Math.ceil(W / 145) + 1;
    i++
  ) {
    const worldX = i * 145 + 65;
    const sx = px(worldX);

    if (sx < -15 || sx > W + 15) continue;

    const sway = Math.sin(time * 1.3 + i * 1.7);
    const lean = Math.round(sway * 1.5);

    rc(sx, GY - 4, 2, 4, dark);
    rc(sx + 3 + lean, GY - 6, 2, 6, mid);

    if (i % 2 === 0) {
      rc(sx + 6 + lean, GY - 3, 2, 3, light);
    }
  }

  ctx.restore();
};

const drawFloatingPollen = (
  time,
  night = 0,
  twilight = 0
) => {
  const visibility =
    (1 - night * 0.75) *
    (0.22 + twilight * 0.48);

  if (visibility <= 0.02) return;

  ctx.save();

  for (let i = 0; i < 20; i++) {
    const span = W + 70;

    const rawX =
      i * 149 +
      time * (4 + (i % 3) * 1.8) -
      camera.x * 0.08;

    const x = ((rawX % span) + span) % span - 35;

    const y =
      80 +
      (i * 43) % Math.max(80, GY - 110) +
      Math.sin(time * 0.8 + i * 2.1) * 12;

    const alpha =
      visibility *
      (0.45 + (Math.sin(time * 1.3 + i) + 1) * 0.18);

    ctx.globalAlpha = alpha;

    const size = i % 4 === 0 ? 3 : 2;

    rc(x, y, size, size, i % 3 === 0 ? "#fff2be" : "#f7edca");

    if (i % 5 === 0) {
      rc(x - 2, y + 1, 2, 1, "#fff8df");
      rc(x + size, y + 1, 2, 1, "#fff8df");
    }
  }

  ctx.restore();
};

const drawDriftingLeaves = (
  time,
  night = 0,
  twilight = 0
) => {
  const leafColor = blendColor(
    "#d69b55",
    "#9b6b79",
    night
  );

  const leafHighlight = blendColor(
    "#f4c36e",
    "#c18a8d",
    night
  );

  const visibility =
    (1 - night * 0.35) *
    (0.32 + twilight * 0.25);

  if (visibility <= 0.02) return;

  ctx.save();
  ctx.globalAlpha = visibility;

  for (let i = 0; i < 8; i++) {
    const span = W + 100;

    const rawX =
      i * 173 +
      time * (11 + (i % 3) * 3) -
      camera.x * 0.18;

    const x = ((rawX % span) + span) % span - 50;

    const y =
      125 +
      (i * 47) % Math.max(80, GY - 130) +
      Math.sin(time * 1.3 + i * 2) * 17;

    const rotation = Math.sin(time * 0.9 + i * 1.7) * 0.45;

    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(rotation);

    rc(-4, -2, 8, 4, leafColor);
    rc(-2, -4, 4, 2, leafHighlight);
    rc(-1, -1, 4, 2, leafHighlight);
    rc(-1, -1, 2, 5, leafColor);

    ctx.restore();
  }

  ctx.restore();
};

const drawFireflies = (
  time,
  night = 0,
  bossAwakening = 0
) => {
  if (night <= 0.02) return;

  const atmosphere = Math.max(
    0,
    Math.min(1, night)
  );

  const calmFactor = 1 - bossAwakening * 0.9;

  if (calmFactor <= 0.02) return;

  ctx.save();

  for (let i = 0; i < 54; i++) {
    const worldX = 180 + i * 174 + (i * 47) % 53;
    const screenBaseX = worldX - camera.x;

    if (screenBaseX < -30 || screenBaseX > W + 30) {
      continue;
    }

    const phase = i * 2.17;
    const pulse = (Math.sin(time * 1.8 + phase) + 1) / 2;

    const blink =
      smoothStep(0.08, 0.38, pulse) *
      (1 - smoothStep(0.82, 0.98, pulse));

    const alpha =
      atmosphere *
      calmFactor *
      (0.12 + blink * 0.7);

    const driftX =
      Math.sin(time * 0.55 + phase) * 10;

    const driftY =
      Math.sin(time * 1.25 + phase * 1.4) * 5;

    const x = Math.round(screenBaseX + driftX);

    const y = Math.round(
      GY - 32 - ((i * 41) % 128) + driftY
    );

    ctx.save();

    ctx.globalAlpha = alpha * 0.42;

    const glow = ctx.createRadialGradient(
      x + 1,
      y + 1,
      1,
      x + 1,
      y + 1,
      12
    );

    glow.addColorStop(0, "rgba(255, 229, 132, 0.72)");
    glow.addColorStop(0.35, "rgba(210, 218, 102, 0.25)");
    glow.addColorStop(1, "rgba(210, 218, 102, 0)");

    ctx.fillStyle = glow;
    ctx.fillRect(x - 11, y - 11, 24, 24);

    ctx.globalAlpha = alpha;

    rc(x, y, 3, 3, "#f6ed9c");

    if (blink > 0.65) {
      rc(x - 2, y + 1, 2, 2, "#d7e99a");
      rc(x + 3, y - 1, 2, 2, "#fff5c3");
    }

    ctx.restore();
  }

  ctx.restore();
};

const drawNightMoths = (
  time,
  night = 0
) => {
  if (night <= 0.25) return;

  const firstLamp = Math.floor((camera.x - 300) / 620);

  ctx.save();
  ctx.globalAlpha = night * 0.48;

  for (let i = firstLamp; i < firstLamp + 5; i++) {
    const lampWorldX = i * 620 + 300;
    const screenX = px(lampWorldX);

    if (screenX < -70 || screenX > W + 70) continue;

    const centerY = GY - 89;
    const angle = time * 1.4 + i * 2.6;

    const x = screenX + 22 + Math.cos(angle) * 15;
    const y = centerY + Math.sin(angle * 1.3) * 12;

    const wingsUp = Math.sin(time * 11 + i) > 0;

    if (wingsUp) {
      rc(x - 4, y - 2, 4, 3, "#e8d9b2");
      rc(x + 2, y - 2, 4, 3, "#e8d9b2");
    } else {
      rc(x - 3, y - 3, 3, 5, "#e8d9b2");
      rc(x + 2, y - 3, 3, 5, "#e8d9b2");
    }

    rc(x, y - 1, 3, 4, "#b9a58a");
  }

  ctx.restore();
};

const drawNightBats = (
  time,
  night = 0,
  bossAwakening = 0
) => {
  if (night <= 0.32) return;

  const visibility = night * (1 - bossAwakening * 0.8);

  if (visibility <= 0.02) return;

  const batColor = blendColor(
    "#344057",
    "#191c32",
    night
  );

  ctx.save();
  ctx.globalAlpha = visibility * 0.68;

  for (let i = 0; i < 3; i++) {
    const span = W + 100;

    const rawX =
      i * 230 +
      time * (17 + i * 4) -
      camera.x * 0.12;

    const x = ((rawX % span) + span) % span - 50;

    const y =
      66 +
      i * 37 +
      Math.sin(time * 1.7 + i * 2) * 8;

    const wingsUp = Math.sin(time * 9 + i * 2.5) > 0;

    if (wingsUp) {
      rc(x - 9, y - 5, 4, 5, batColor);
      rc(x - 5, y - 2, 4, 3, batColor);
      rc(x + 1, y - 2, 4, 3, batColor);
      rc(x + 5, y - 5, 4, 5, batColor);
    } else {
      rc(x - 9, y - 1, 4, 3, batColor);
      rc(x - 5, y - 3, 4, 3, batColor);
      rc(x + 1, y - 3, 4, 3, batColor);
      rc(x + 5, y - 1, 4, 3, batColor);
    }

    rc(x - 2, y - 1, 6, 4, batColor);
    rc(x, y - 3, 2, 2, batColor);
  }

  ctx.restore();
};

const drawPlatformFlowers = (sx, y, w, index, night) => {
  const stem = blendColor("#3f9f3a", "#315441", night);
  const leaf = blendColor("#69c441", "#315b43", night);

  const flowerColors = [
    "#ff9ac1",
    "#ffd166",
    "#ffffff",
    "#c5a5ff",
    "#ff8a78"
  ];

  const flowerCount = w >= 130 ? 2 : 1;

  for (let i = 0; i < flowerCount; i++) {
    const flowerX = i === 0
      ? sx + 15
      : sx + w - 22;

    const flowerColor = flowerColors[
      (index + i * 2) % flowerColors.length
    ];

    const flowerY = y - 18 - ((index + i) % 2) * 3;

    rc(flowerX, y - 6, 2, 7, stem);
    rc(flowerX - 4, y - 5, 4, 2, leaf);
    rc(flowerX + 2, y - 3, 4, 2, leaf);

    rc(flowerX - 3, flowerY + 2, 3, 3, flowerColor);
    rc(flowerX + 2, flowerY + 2, 3, 3, flowerColor);
    rc(flowerX, flowerY - 1, 3, 3, flowerColor);
    rc(flowerX, flowerY + 5, 3, 2, flowerColor);
    rc(flowerX, flowerY + 2, 3, 3, "#ffd166");
  }
};

const drawPlatformGrassTufts = (sx, y, w, night) => {
  const dark = blendColor("#328638", "#24483c", night);
  const mid = blendColor("#4fae3a", "#315b43", night);
  const light = blendColor("#8be05a", "#72996a", night);

  const positions = [
    sx + 7,
    sx + w - 12
  ];

  positions.forEach((x, index) => {
    if (index === 0) {
      rc(x, y - 5, 2, 5, dark);
      rc(x + 3, y - 8, 2, 8, mid);
      rc(x + 6, y - 4, 2, 4, light);
    } else {
      rc(x, y - 4, 2, 4, light);
      rc(x + 3, y - 9, 2, 9, mid);
      rc(x + 6, y - 5, 2, 5, dark);
    }
  });
};

const drawPlatformDecorations = (night = 0) => {
  PLATS.forEach((platform, index) => {
    const sx = px(platform.x);

    if (sx < -200 || sx > W) return;

    const surfaceY = platform.y - 6;

    drawPlatformGrassTufts(
      sx,
      surfaceY,
      platform.w,
      night
    );

    drawPlatformFlowers(
      sx,
      surfaceY,
      platform.w,
      index,
      night
    );
  });
};

const drawPlatforms = () => {
  PLATS.forEach(platform => {
    const sx = px(platform.x);

    if (sx < -200 || sx > W) return;

    rc(sx, platform.y, platform.w, 16, "#a2593c");
    rc(sx, platform.y + 8, platform.w, 5, "#8e4a30");
    rc(sx, platform.y - 6, platform.w, 8, "#69c441");
    rc(sx, platform.y - 6, platform.w, 3, "#8be05a");
    rc(sx, platform.y + 3, platform.w, 2, "#b96e4a");
  });
};

const drawTruck = (night = 0) => {
  const tx = px(TX);

  if (tx < -220 || tx > W + 20) return;

  rc(tx, GY - 92, 180, 84, "#f4f8ff");
  rc(tx, GY - 92, 180, 6, "#cfe3fb");
  rc(tx, GY - 30, 180, 14, "#7aa3e8");

  for (let i = 0; i < 9; i++) {
    rc(
      tx + i * 20,
      GY - 110,
      20,
      16,
      i % 2 ? "#fff" : "#ff6f9c"
    );
  }

  rc(tx + 40, GY - 82, 100, 44, "#2a3a8a");

  ctx.fillStyle = "#e8434f";
  ctx.font = '700 15px "Pixelify Sans", monospace';
  ctx.textAlign = "left";
  ctx.fillText("CANDY SHOP", tx + 46, GY - 64);

  rc(tx + 36, GY - 48, 108, 8, "#c98a52");
  rc(tx + 36, GY - 48, 108, 3, "#e8b07a");

  [28, 140].forEach(offset => {
    rc(tx + offset, GY - 18, 24, 24, "#2b2f3a");
    rc(tx + offset + 7, GY - 11, 10, 10, "#b8c4d6");
  });

  if (night > 0.2) {
    ctx.save();
    ctx.globalAlpha = night * 0.35;
    rc(tx + 45, GY - 78, 86, 3, "#ffd166");
    ctx.restore();
  }
};

const drawCoins = (coins, time) => {
  coins.forEach(coin => {
    if (coin.collected || coin.got) return;

    const sx = px(coin.x);

    if (sx < -20 || sx > W + 20) return;

    const y =
      coin.y + Math.round(Math.sin(time * 4 + coin.x) * 3);

    const colors = [
      "#ff6f9c",
      "#5fe0b0",
      "#ffd166",
      "#7fc8ff"
    ];

    const color = colors[Math.floor(coin.x / 9) % 4];

    rc(sx - 14, y - 3, 6, 6, color);
    rc(sx + 8, y - 3, 6, 6, color);
    rc(sx - 8, y - 7, 16, 14, color);
    rc(sx - 4, y - 7, 3, 14, "#fff");
    rc(sx - 8, y - 7, 16, 3, "rgba(255,255,255,.45)");
  });
};

const drawInteractionPrompt = (
  screenX,
  screenY,
  label,
  time,
  night = 0
) => {
  const bob = Math.round(Math.sin(time * 4) * 1);
  const promptText = `TO ${label}`;

  ctx.save();

  ctx.font = 'bold 10px "Pixelify Sans", monospace';

  const textWidth = Math.ceil(
    ctx.measureText(promptText).width
  );

  const keyWidth = 18;
  const gap = 6;
  const padding = 8;
  const width = padding * 2 + keyWidth + gap + textWidth;
  const height = 25;

  const canvasWidth = ctx.canvas?.width || W;
  const canvasHeight = ctx.canvas?.height || H;

  const left = Math.max(
    4,
    Math.min(
      Math.round(screenX - width / 2),
      canvasWidth - width - 4
    )
  );

  const top = Math.max(
    4,
    Math.min(
      Math.round(screenY + bob),
      canvasHeight - height - 4
    )
  );

  const navy = blendColor("#24396f", "#353b5e", night);
  const white = blendColor("#ffffff", "#e2dce4", night);

  rc(left + 2, top + 3, width, height, "rgba(20, 27, 52, 0.3)");
  rc(left, top, width, height, navy);
  rc(left + 2, top + 2, width - 4, height - 4, white);

  rc(left + 5, top + 4, keyWidth, 17, navy);

  ctx.font = 'bold 10px "Pixelify Sans", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";

  ctx.fillText(
    "E",
    left + 5 + keyWidth / 2,
    top + 12.5
  );

  ctx.textAlign = "left";
  ctx.fillStyle = navy;

  ctx.fillText(
    promptText,
    left + 5 + keyWidth + gap,
    top + 12.5
  );

  ctx.restore();
};
const drawSignpost = (worldX, time, night, showPrompt) => {
  const sx = px(worldX);

  if (sx < -120 || sx > W + 120) return;

  const woodDark = blendColor("#68432e", "#51404b", night);
  const wood = blendColor("#7a4a2b", "#57404a", night);
  const woodMid = blendColor("#93603a", "#70516a", night);
  const woodLight = blendColor("#a76a3c", "#765568", night);
  const woodHighlight = blendColor("#c18a50", "#92718a", night);
  const grain = blendColor("#815333", "#625067", night);
  const textColor = blendColor("#60452e", "#51445c", night);

  rc(sx - 13, GY - 3, 28, 4, woodDark);

  rc(sx - 5, GY - 81, 12, 81, wood);
  rc(sx - 3, GY - 79, 4, 76, woodLight);
  rc(sx + 2, GY - 78, 2, 73, woodDark);

  rc(sx - 8, GY - 82, 17, 4, woodDark);
  rc(sx - 6, GY - 85, 13, 4, woodLight);
  rc(sx - 3, GY - 86, 7, 2, woodHighlight);

  rc(sx - 8, GY - 65, 17, 4, woodDark);
  rc(sx - 6, GY - 64, 13, 2, woodLight);

  const drawArrowBoard = (
    boardX,
    boardY,
    boardWidth,
    boardHeight,
    direction,
    label
  ) => {
    const tipWidth = 9;
    const bodyWidth = boardWidth - tipWidth;

    const bodyX = direction === "right"
      ? boardX
      : boardX + tipWidth;

    const tipX = direction === "right"
      ? boardX + bodyWidth
      : boardX;

    const shadowY = boardY + 2;

    rc(bodyX + 2, shadowY, bodyWidth - 1, boardHeight, woodDark);

    if (direction === "right") {
      rc(tipX, shadowY + 4, 4, boardHeight - 8, woodDark);
      rc(tipX + 3, shadowY + 7, 4, boardHeight - 14, woodDark);
      rc(tipX + 6, shadowY + 9, 3, boardHeight - 18, woodDark);
    } else {
      rc(tipX + 5, shadowY + 4, 4, boardHeight - 8, woodDark);
      rc(tipX + 2, shadowY + 7, 4, boardHeight - 14, woodDark);
      rc(tipX, shadowY + 9, 3, boardHeight - 18, woodDark);
    }

    rc(bodyX, boardY + 1, bodyWidth, boardHeight - 2, wood);
    rc(bodyX + 2, boardY + 2, bodyWidth - 5, boardHeight - 4, woodMid);

    if (direction === "right") {
      rc(tipX, boardY + 5, 4, boardHeight - 10, wood);
      rc(tipX + 3, boardY + 8, 4, boardHeight - 16, woodMid);
      rc(tipX + 6, boardY + 10, 3, boardHeight - 20, woodMid);
    } else {
      rc(tipX + 5, boardY + 5, 4, boardHeight - 10, wood);
      rc(tipX + 2, boardY + 8, 4, boardHeight - 16, woodMid);
      rc(tipX, boardY + 10, 3, boardHeight - 20, woodMid);
    }

    rc(bodyX + 4, boardY + 3, bodyWidth - 11, 2, woodLight);
    rc(bodyX + 7, boardY + 5, bodyWidth - 18, 1, woodHighlight);

    rc(bodyX + 9, boardY + boardHeight - 5, bodyWidth - 20, 1, grain);
    rc(bodyX + 17, boardY + boardHeight - 8, 11, 1, woodDark);

    rc(bodyX + 12, boardY + 10, 3, 1, woodLight);
    rc(bodyX + bodyWidth - 17, boardY + 7, 5, 1, grain);

    const textX = direction === "right"
      ? bodyX + bodyWidth / 2 - 3
      : bodyX + bodyWidth / 2 + 2;

    ctx.save();

    ctx.font = 'bold 8px "Pixelify Sans", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = textColor;

    ctx.fillText(
      label,
      textX,
      boardY + boardHeight / 2 + 2
    );

    ctx.restore();

    rc(bodyX + 5, boardY + 5, 2, 2, woodHighlight);
    rc(bodyX + bodyWidth - 8, boardY + 5, 2, 2, woodLight);
  };

  drawArrowBoard(
    sx - 39,
    GY - 100,
    68,
    24,
    "right",
    "VILLAGE"
  );

  drawArrowBoard(
    sx - 29,
    GY - 68,
    58,
    21,
    "left",
    "WOODS"
  );

  rc(sx - 4, GY - 95, 2, 2, woodHighlight);
  rc(sx + 19, GY - 62, 2, 2, woodLight);

  rc(sx - 7, GY - 49, 3, 13, woodDark);
  rc(sx - 5, GY - 43, 2, 7, woodHighlight);
  rc(sx + 3, GY - 35, 2, 11, grain);

  rc(sx - 2, GY - 20, 3, 9, woodMid);
  rc(sx + 1, GY - 14, 3, 5, woodLight);

  if (showPrompt) {
    drawInteractionPrompt(
      sx,
      GY - 119,
      "READ",
      time,
      night
    );
  }
};

const drawCampfire = (
  worldX,
  time,
  night,
  campfireUsed,
  showPrompt
) => {
  const sx = px(worldX);

  if (sx < -120 || sx > W + 120) return;

  const stone = blendColor("#8c919e", "#51516b", night);
  const stoneLight = blendColor("#b5b7b9", "#79738b", night);
  const wood = blendColor("#80523a", "#55475c", night);
  const woodLight = blendColor("#b47a4b", "#79617a", night);

  if (!campfireUsed) {
    const glow = ctx.createRadialGradient(
      sx,
      GY - 17,
      2,
      sx,
      GY - 17,
      85
    );

    glow.addColorStop(
      0,
      `rgba(255, 176, 91, ${0.12 + night * 0.13})`
    );

    glow.addColorStop(
      0.45,
      `rgba(244, 135, 76, ${0.06 + night * 0.07})`
    );

    glow.addColorStop(1, "rgba(244, 135, 76, 0)");

    ctx.save();
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 85, GY - 100, 170, 100);
    ctx.restore();
  }

  rc(sx - 32, GY - 4, 64, 4, stone);

  rc(sx - 27, GY - 10, 10, 7, stoneLight);
  rc(sx - 15, GY - 13, 11, 8, stone);
  rc(sx - 3, GY - 14, 11, 8, stoneLight);
  rc(sx + 11, GY - 11, 12, 7, stone);
  rc(sx + 24, GY - 7, 9, 5, stoneLight);

  rc(sx - 21, GY - 7, 42, 5, wood);
  rc(sx - 18, GY - 10, 36, 4, woodLight);
  rc(sx - 19, GY - 12, 38, 4, wood);
  rc(sx - 15, GY - 13, 30, 2, woodLight);

  if (!campfireUsed) {
    const flicker = Math.round(Math.sin(time * 8) * 1);
    const innerFlicker = Math.round(Math.sin(time * 11 + 1) * 1);

    const orange = blendColor("#e76b38", "#a45d55", night);
    const gold = blendColor("#ffad42", "#ca9366", night);
    const yellow = blendColor("#ffe28a", "#d8b77e", night);

    rc(sx - 10, GY - 14, 20, 10, orange);
    rc(sx - 7, GY - 19 + flicker, 14, 9, gold);
    rc(sx - 4, GY - 25 + flicker, 8, 9, yellow);
    rc(sx - 2, GY - 18 + innerFlicker, 4, 9, "#fff0bc");

    rc(sx - 9, GY - 15, 3, 4, "#ffd166");
    rc(sx + 6, GY - 17 + flicker, 3, 4, "#ff9a50");
  } else {
    rc(sx - 11, GY - 13, 22, 5, "#69616a");
    rc(sx - 6, GY - 16, 13, 4, "#918080");
    rc(sx - 3, GY - 10, 7, 3, "#b17d5c");

    const smokeAlpha = 0.22 + Math.sin(time * 1.5) * 0.04;

    ctx.save();
    ctx.globalAlpha = smokeAlpha;

    rc(sx - 2, GY - 25, 4, 3, "#c5bac0");
    rc(sx + 2, GY - 32, 5, 3, "#a9a3b2");
    rc(sx - 4, GY - 38, 4, 3, "#b9b0ba");

    ctx.restore();
  }

  if (showPrompt) {
    drawInteractionPrompt(
      sx,
      GY - 55,
      campfireUsed ? "CHECK" : "REST",
      time,
      night
    );
  }
};

const drawStoneMarker = (
  worldX,
  time,
  night,
  showPrompt
) => {
  const sx = px(worldX);

  if (sx < -100 || sx > W + 100) return;

  const stone = blendColor("#8994a8", "#51516e", night);
  const stoneLight = blendColor("#b3c0d5", "#77708c", night);
  const stoneDark = blendColor("#65748b", "#41435d", night);
  const carving = blendColor("#59677d", "#41435d", night);

  rc(sx - 30, GY - 4, 60, 4, stoneDark);
  rc(sx - 24, GY - 8, 48, 5, stone);

  rc(sx - 17, GY - 44, 34, 38, stoneDark);
  rc(sx - 14, GY - 48, 28, 9, stone);
  rc(sx - 11, GY - 51, 22, 6, stoneLight);

  rc(sx - 13, GY - 39, 26, 29, stone);
  rc(sx - 9, GY - 45, 3, 30, stoneLight);
  rc(sx + 7, GY - 38, 3, 26, stoneDark);

  rc(sx - 5, GY - 39, 2, 13, carving);
  rc(sx + 2, GY - 37, 2, 11, carving);
  rc(sx - 4, GY - 28, 10, 2, carving);
  rc(sx - 2, GY - 22, 6, 2, carving);
  rc(sx - 7, GY - 17, 12, 2, carving);

  rc(sx - 15, GY - 34, 3, 2, stoneLight);
  rc(sx + 12, GY - 30, 3, 2, stoneLight);

  rc(sx - 23, GY - 5, 8, 3, stoneLight);
  rc(sx + 16, GY - 5, 9, 3, stoneLight);

  rc(sx - 27, GY - 3, 3, 3, blendColor("#4b9c42", "#315b47", night));
  rc(sx + 25, GY - 3, 3, 3, blendColor("#4b9c42", "#315b47", night));

  if (showPrompt) {
    drawInteractionPrompt(
      sx,
      GY - 73,
      "READ",
      time,
      night
    );
  }
};
const drawClockworkBird = (
  worldX,
  time,
  night,
  showPrompt,
  variant = 0,
  surfaceY = GY
) => {
  const sx = px(worldX);

  if (sx < -100 || sx > W + 100) return;

  const body = blendColor("#a87950", "#66546a", night);
  const bodyLight = blendColor("#d6ad72", "#927b91", night);
  const bodyDark = blendColor("#71503c", "#49445e", night);
  const metal = blendColor("#b8c4d6", "#777b91", night);
  const metalLight = blendColor("#e1e8e8", "#a1a0b2", night);

  const accentColors = [
    "#78b9b0",
    "#d6a45f",
    "#a992cf",
    "#d28c83"
  ];

  const wingColor = blendColor(
    accentColors[variant % accentColors.length],
    "#77708c",
    night
  );

  const shadow = blendColor("#4c743d", "#293d3c", night);

  const wingMovement = Math.round(
    Math.sin(time * 2.5 + variant) * 1
  );

  const blink = Math.sin(time * 1.4 + variant * 2) > 0.97;

  rc(sx - 17, surfaceY - 3, 34, 3, shadow);

  rc(sx - 10, surfaceY - 5, 3, 5, bodyDark);
  rc(sx + 5, surfaceY - 5, 3, 5, bodyDark);

  rc(sx - 11, surfaceY - 2, 5, 2, metal);
  rc(sx + 4, surfaceY - 2, 5, 2, metal);

  rc(sx - 11, surfaceY - 15, 22, 10, bodyDark);
  rc(sx - 9, surfaceY - 16, 18, 9, body);
  rc(sx - 7, surfaceY - 15, 13, 5, bodyLight);

  rc(
    sx - 6,
    surfaceY - 16 - wingMovement,
    12,
    7,
    wingColor
  );

  rc(sx - 4, surfaceY - 15 - wingMovement, 7, 2, bodyLight);
  rc(sx - 2, surfaceY - 12 - wingMovement, 5, 2, bodyDark);

  rc(sx - 14, surfaceY - 13, 5, 4, bodyDark);
  rc(sx - 16, surfaceY - 15, 4, 3, metal);

  rc(sx + 5, surfaceY - 19, 10, 9, bodyDark);
  rc(sx + 7, surfaceY - 21, 7, 8, bodyLight);
  rc(sx + 9, surfaceY - 20, 5, 6, body);

  rc(sx + 14, surfaceY - 17, 6, 3, "#d99a55");
  rc(sx + 17, surfaceY - 18, 3, 2, "#e9bc70");

  rc(sx + 11, surfaceY - 18, 2, 2, "#25304e");

  if (blink) {
    rc(sx + 11, surfaceY - 18, 2, 1, "#e4c88e");
  }

  rc(sx - 3, surfaceY - 21, 6, 4, metal);
  rc(sx - 2, surfaceY - 20, 4, 2, metalLight);

  rc(sx - 1, surfaceY - 24, 3, 5, bodyDark);
  rc(sx - 5, surfaceY - 23, 4, 3, metal);
  rc(sx + 2, surfaceY - 23, 4, 3, metal);

  rc(sx + 1, surfaceY - 23, 2, 2, "#ffd166");

  if (showPrompt) {
    drawInteractionPrompt(
      sx,
      surfaceY - 53,
      "INSPECT",
      time,
      night
    );
  }
};
const drawWorldInteractables = (
  time = 0,
  night = 0,
  playerX = null,
  campfireUsed = false,
  interactionsEnabled = true
) => {
  const canInteract = object => {
    if (!interactionsEnabled || playerX === null) {
      return false;
    }

    return Math.abs(playerX - object.x) <= object.range;
  };

  const sign = WORLD_INTERACTABLES.find(
    object => object.id === "village-signpost"
  );

  const campfire = WORLD_INTERACTABLES.find(
    object => object.id === "roadside-campfire"
  );

  const markers = WORLD_INTERACTABLES.filter(
    object => object.id.startsWith("old-stone-marker")
  );

  const birds = WORLD_INTERACTABLES.filter(
    object => object.id.startsWith("clockwork-bird")
  );

  if (sign) {
    drawSignpost(
      sign.x,
      time,
      night,
      canInteract(sign)
    );
  }

  if (campfire) {
    drawCampfire(
      campfire.x,
      time,
      night,
      campfireUsed,
      canInteract(campfire)
    );
  }

  markers.forEach(marker => {
    drawStoneMarker(
      marker.x,
      time,
      night,
      canInteract(marker)
    );
  });

  birds.forEach((bird, index) => {
    drawClockworkBird(
      bird.x,
      time,
      night,
      canInteract(bird),
      index,
      bird.surfaceY ?? GY
    );
  });
};

const drawBossAtmosphere = (time, intensity = 0) => {
  if (intensity <= 0) return;

  const strength = Math.max(0, Math.min(1, intensity));
  const bossX = px(BOSS.x);

  ctx.save();

  if (bossX > -220 && bossX < W + 220) {
    const pulse = 0.7 + Math.sin(time * 1.8) * 0.12;

    const glow = ctx.createRadialGradient(
      bossX,
      GY - 70,
      8,
      bossX,
      GY - 70,
      230
    );

    glow.addColorStop(
      0,
      `rgba(255, 220, 151, ${0.24 * strength * pulse})`
    );

    glow.addColorStop(
      0.45,
      `rgba(151, 199, 231, ${0.16 * strength})`
    );

    glow.addColorStop(1, "rgba(151, 199, 231, 0)");

    ctx.globalAlpha = 1;
    ctx.fillStyle = glow;

    ctx.fillRect(
      bossX - 230,
      GY - 300,
      460,
      300
    );
  }

  for (let i = 0; i < 12; i++) {
    const orbit = time * (0.35 + (i % 3) * 0.12) + i * 2.1;

    const x = bossX + Math.cos(orbit) * (75 + (i % 4) * 24);
    const y = GY - 60 - (i % 4) * 24 + Math.sin(orbit) * 12;

    if (x < -10 || x > W + 10) continue;

    const alpha = strength * (
      0.3 + (Math.sin(time * 1.5 + i) + 1) * 0.22
    );

    ctx.save();
    ctx.globalAlpha = alpha;

    rc(x, y, 3, 3, "#fff0cf");
    rc(x + 3, y - 2, 2, 2, "#ffd166");

    ctx.restore();
  }

  ctx.restore();
};

const drawTownBanner = (night = 0) => {
  const x = px(100);
  const y = GY;

  const wood = blendColor("#76503a", "#393348", night);
  const woodLight = blendColor("#a87950", "#62516a", night);
  const cloth = blendColor("#b98b9c", "#66536e", night);
  const clothLight = blendColor("#d6a5ad", "#89708c", night);
  const faded = blendColor("#806b77", "#51465f", night);
  const textColor = blendColor("#65515c", "#c0a0ad", night);

  rc(x + 3, y - 145, 7, 145, wood);
  rc(x + 5, y - 143, 2, 140, woodLight);

  rc(x + 153, y - 145, 7, 145, wood);
  rc(x + 155, y - 143, 2, 140, woodLight);

  rc(x - 1, y - 148, 15, 5, woodLight);
  rc(x + 150, y - 148, 15, 5, woodLight);

  rc(x + 8, y - 146, 147, 5, wood);
  rc(x + 12, y - 145, 136, 2, woodLight);

  rc(x + 12, y - 140, 136, 30, cloth);
  rc(x + 12, y - 140, 136, 4, clothLight);
  rc(x + 12, y - 136, 5, 21, faded);

  rc(x + 20, y - 110, 18, 7, cloth);
  rc(x + 38, y - 110, 12, 4, clothLight);
  rc(x + 50, y - 110, 17, 7, cloth);
  rc(x + 67, y - 110, 11, 4, faded);
  rc(x + 78, y - 110, 20, 7, cloth);
  rc(x + 98, y - 110, 13, 4, clothLight);
  rc(x + 111, y - 110, 18, 7, cloth);
  rc(x + 129, y - 110, 19, 4, faded);

  rc(x + 18, y - 132, 5, 15, faded);
  rc(x + 23, y - 132, 4, 5, clothLight);
  rc(x + 35, y - 137, 3, 10, faded);

  rc(x + 85, y - 140, 4, 12, faded);
  rc(x + 89, y - 140, 3, 5, clothLight);

  rc(x + 112, y - 137, 5, 18, faded);
  rc(x + 117, y - 137, 3, 5, clothLight);

  rc(x + 137, y - 140, 11, 4, cloth);
  rc(x + 140, y - 136, 8, 10, faded);
  rc(x + 143, y - 126, 5, 8, cloth);

  rc(x + 45, y - 132, 3, 3, faded);
  rc(x + 48, y - 129, 3, 3, faded);
  rc(x + 51, y - 126, 3, 3, faded);

  ctx.fillStyle = textColor;
  ctx.font = 'bold 14px "Pixelify Sans", monospace';
  ctx.textAlign = "center";
  ctx.fillText("TOWN", x + 80, y - 119);

  rc(x + 3, y - 42, 7, 4, woodLight);
  rc(x + 153, y - 3, 13, 3, wood);
  rc(x - 2, y - 3, 16, 3, wood);

  rc(x + 158, y - 145, 5, 17, wood);
  rc(x + 158, y - 128, 3, 8, woodLight);
};


const drawNPCDecorations = (
  night = 0,
  time = 0,
  bossAwakening = 0
) => {
  const wood = blendColor("#a87950", "#66546a", night);
  const woodLight = blendColor("#c39463", "#81708a", night);
  const woodDark = blendColor("#76503a", "#51445c", night);

  const green = blendColor("#4fae3a", "#315b43", night);
  const greenLight = blendColor("#8be05a", "#72996a", night);

  const gold = blendColor("#ffd166", "#bda16f", night);
  const cream = blendColor("#f5e8c5", "#b3a6ad", night);

  const stone = blendColor("#8994a8", "#51516e", night);
  const stoneLight = blendColor("#b3c0d5", "#77708c", night);

  const place = x => px(x);

  const drawCrate = (worldX, width = 25, height = 19) => {
    const x = place(worldX);

    rc(x, GY - height + 2, width, height - 2, wood);
    rc(x + 2, GY - height, width - 4, 3, woodLight);
    rc(x + 4, GY - height + 5, width - 8, 2, woodDark);
    rc(x + 5, GY - height + 8, 2, height - 12, woodLight);
    rc(x + width - 7, GY - height + 8, 2, height - 12, woodLight);
  };

  const drawBarrel = worldX => {
    const x = place(worldX);

    rc(x + 3, GY - 22, 20, 21, woodDark);
    rc(x + 5, GY - 21, 16, 18, wood);
    rc(x + 7, GY - 21, 3, 18, woodLight);
    rc(x + 5, GY - 17, 16, 3, woodLight);
    rc(x + 5, GY - 7, 16, 3, woodLight);
    rc(x + 14, GY - 19, 4, 13, woodDark);
  };

  const drawPawPrint = (worldX, yOffset = 0) => {
    const x = place(worldX);
    const color = blendColor("#956c52", "#66536a", night);

    rc(x + 2, GY - 8 + yOffset, 4, 4, color);
    rc(x - 1, GY - 13 + yOffset, 3, 3, color);
    rc(x + 3, GY - 15 + yOffset, 3, 3, color);
    rc(x + 7, GY - 13 + yOffset, 3, 3, color);
    rc(x + 10, GY - 9 + yOffset, 3, 3, color);
  };

  const drawPotion = (worldX, color) => {
    const x = place(worldX);
    const liquid = blendColor(color, "#51496d", night * 0.35);

    rc(x + 3, GY - 24, 7, 3, woodDark);
    rc(x + 4, GY - 22, 5, 5, "#c5b89d");
    rc(x + 2, GY - 17, 9, 11, stone);
    rc(x + 4, GY - 15, 5, 8, liquid);
    rc(x + 4, GY - 20, 5, 3, cream);
    rc(x + 6, GY - 14, 2, 3, "#fff0cf");
  };

  const drawCrystal = (worldX, height, color, phase = 0) => {
    const x = place(worldX);
    const pulse = 0.55 + Math.sin(time * 2 + phase) * 0.2;

    const crystalColor = blendColor(
      color,
      "#55516d",
      night * 0.3
    );

    ctx.save();
    ctx.globalAlpha = 0.13 + pulse * 0.11;

    const glow = ctx.createRadialGradient(
      x + 7,
      GY - height / 2,
      2,
      x + 7,
      GY - height / 2,
      height * 0.65
    );

    glow.addColorStop(0, color);
    glow.addColorStop(1, "rgba(100, 80, 180, 0)");

    ctx.fillStyle = glow;
    ctx.fillRect(
      x - height / 2,
      GY - height,
      height * 1.5,
      height
    );

    ctx.restore();

    rc(x + 5, GY - height, 7, height, crystalColor);
    rc(x + 2, GY - height + 9, 4, height - 14, crystalColor);
    rc(x + 5, GY - height, 7, 9, color);
    rc(x + 8, GY - height + 5, 4, height - 12, color);
    rc(x + 5, GY - height + 10, 2, 5, "#e8dafa");
  };

  const drawLuigiDetails = () => {
    drawPawPrint(530);
    drawPawPrint(550, -5);

    const x = place(515);

    rc(x, GY - 7, 21, 7, stone);
    rc(x + 3, GY - 11, 15, 5, stoneLight);
    rc(x + 5, GY - 9, 4, 2, cream);
    rc(x + 9, GY - 8, 3, 2, "#c8d2dc");
  };

  const drawBirdPerch = () => {
    const x = place(970);

    rc(x + 17, GY - 54, 5, 54, woodDark);
    rc(x + 19, GY - 51, 2, 49, woodLight);

    rc(x - 2, GY - 49, 44, 4, woodDark);
    rc(x + 1, GY - 48, 38, 2, woodLight);

    rc(x + 24, GY - 55, 17, 7, wood);
    rc(x + 26, GY - 59, 12, 5, woodLight);

    rc(x + 6, GY - 41, 12, 9, "#e3b85c");
    rc(x + 8, GY - 39, 8, 5, "#f8d57f");

    rc(x + 5, GY - 53, 8, 8, "#6e9cce");
    rc(x + 6, GY - 57, 6, 5, "#7fc8ff");
    rc(x + 12, GY - 52, 4, 3, "#ffd166");
    rc(x + 8, GY - 51, 2, 2, "#fff");
  };

  const drawCandyStand = () => {
    const x = place(1450);

    rc(x, GY - 29, 52, 5, woodDark);
    rc(x + 3, GY - 27, 46, 3, woodLight);

    rc(x + 5, GY - 24, 5, 24, wood);
    rc(x + 42, GY - 24, 5, 24, wood);

    const jars = [
      { x: 8, color: "#ff6f9c" },
      { x: 22, color: "#5fe0b0" },
      { x: 36, color: "#ffd166" }
    ];

    jars.forEach(jar => {
      rc(x + jar.x, GY - 43, 10, 13, stone);
      rc(x + jar.x + 2, GY - 41, 6, 9, jar.color);
      rc(x + jar.x + 3, GY - 45, 4, 3, cream);
      rc(x + jar.x + 3, GY - 39, 2, 2, "#fff");
    });

    rc(x + 16, GY - 54, 22, 3, woodDark);
    rc(x + 18, GY - 52, 18, 2, "#ff9ac1");
    rc(x + 24, GY - 59, 6, 8, "#ffd166");
    rc(x + 22, GY - 61, 10, 3, "#ff9ac1");
  };

  const drawBeehive = () => {
    const x = place(2135);

    rc(x + 3, GY - 3, 37, 3, woodDark);
    rc(x + 11, GY - 30, 23, 30, "#d7a653");
    rc(x + 8, GY - 25, 29, 8, "#e6b65f");
    rc(x + 11, GY - 18, 23, 8, "#bd8545");
    rc(x + 14, GY - 11, 17, 8, "#e5b45c");

    rc(x + 9, GY - 31, 27, 4, wood);
    rc(x + 16, GY - 37, 13, 7, "#e6b65f");
    rc(x + 20, GY - 41, 5, 5, "#d59c4f");

    rc(x + 20, GY - 8, 5, 4, woodDark);
    rc(x + 3, GY - 2, 36, 2, woodLight);

    rc(x + 45, GY - 2, 15, 2, wood);
    rc(x + 46, GY - 9, 12, 8, "#dca75e");
  };

  const drawBeeSwarm = () => {
    const beeColor = blendColor("#ffd166", "#c9a66d", night);

    [
      [2200, 86],
      [2217, 72],
      [2250, 92],
      [2185, 65]
    ].forEach(([worldX, y], index) => {
      const x = place(worldX) + Math.sin(time * 2 + index) * 3;
      const bob = Math.sin(time * 3 + index * 2) * 2;

      rc(x, y + bob, 5, 3, beeColor);
      rc(x + 5, y + bob, 2, 3, woodDark);
      rc(x + 1, y - 2 + bob, 3, 2, "#eff4ed");
    });
  };

  const drawRobotWorkbench = () => {
    const x = place(2805);

    rc(x, GY - 27, 66, 6, woodDark);
    rc(x + 3, GY - 25, 60, 3, woodLight);

    rc(x + 5, GY - 21, 6, 21, wood);
    rc(x + 55, GY - 21, 6, 21, wood);

    rc(x + 12, GY - 40, 18, 12, stone);
    rc(x + 14, GY - 38, 14, 8, stoneLight);
    rc(x + 17, GY - 35, 3, 3, "#5fe0b0");
    rc(x + 23, GY - 35, 3, 3, "#7fc8ff");

    rc(x + 37, GY - 39, 17, 11, wood);
    rc(x + 39, GY - 37, 13, 7, "#bdc9d9");
    rc(x + 42, GY - 35, 7, 3, "#667b98");

    rc(x + 4, GY - 31, 5, 4, "#ffd166");
    rc(x + 60, GY - 35, 8, 3, "#7fc8ff");
  };

  const drawGear = worldX => {
    const x = place(worldX);

    rc(x + 4, GY - 15, 12, 12, "#b8c4d6");
    rc(x + 1, GY - 11, 18, 4, "#b8c4d6");
    rc(x + 8, GY - 18, 4, 18, "#b8c4d6");

    rc(x + 7, GY - 12, 6, 6, "#536486");
    rc(x + 9, GY - 10, 2, 2, "#ffd166");
  };

  const drawFishingProps = () => {
    const x = place(3450);

    drawCrate(3450, 27, 19);
    drawBarrel(3490);

    rc(x + 36, GY - 27, 13, 5, stone);
    rc(x + 38, GY - 25, 9, 3, "#7fc8ff");
    rc(x + 40, GY - 30, 4, 4, cream);

    rc(x + 52, GY - 59, 3, 3, woodDark);
    rc(x + 53, GY - 62, 3, 5, wood);
    rc(x + 54, GY - 67, 3, 6, woodLight);
    rc(x + 56, GY - 72, 3, 6, woodLight);
    rc(x + 58, GY - 75, 3, 5, woodDark);

    rc(x + 59, GY - 70, 1, 39, "#c8d9e8");
    rc(x + 57, GY - 31, 4, 2, "#ffd166");
    rc(x + 57, GY - 29, 2, 5, "#c8d9e8");

    rc(x + 62, GY - 9, 8, 3, "#7fc8ff");
    rc(x + 68, GY - 11, 4, 2, "#b9e8f7");
  };

 const drawWizardDecor = () => {
  const x = place(4055);

  const purple = blendColor("#a78acb", "#6b6389", night);
  const purpleLight = blendColor("#d1b5ed", "#9183aa", night);
  const blue = blendColor("#7fc8df", "#527c9a", night);

  const mushroom = blendColor("#b28bd5", "#77658d", night);

  const tableY = GY - 27;

  rc(x + 5, tableY, 68, 4, wood);
  rc(x + 8, tableY + 3, 4, 24, woodDark);
  rc(x + 65, tableY + 3, 4, 24, woodDark);
  rc(x + 9, tableY + 4, 2, 21, woodLight);
  rc(x + 66, tableY + 4, 2, 21, woodLight);

  rc(x + 14, GY - 31, 48, 4, purple);
  rc(x + 17, GY - 32, 41, 2, purpleLight);

  rc(x + 18, GY - 37, 17, 6, woodDark);
  rc(x + 20, GY - 36, 13, 4, cream);
  rc(x + 22, GY - 36, 8, 2, purple);

  rc(x + 42, GY - 40, 13, 9, woodLight);
  rc(x + 44, GY - 38, 9, 5, "#8f76b6");
  rc(x + 46, GY - 37, 5, 2, "#e9d7f5");

  rc(x + 8, GY - 43, 4, 12, woodDark);
  rc(x + 5, GY - 45, 10, 3, woodLight);

  rc(x + 6, GY - 51, 3, 7, green);
  rc(x + 10, GY - 54, 3, 10, greenLight);
  rc(x + 13, GY - 49, 3, 6, green);

  rc(x + 6, GY - 55, 3, 3, "#d0a8e5");
  rc(x + 10, GY - 58, 3, 3, "#d0a8e5");

  const drawHerbPot = (potX, color) => {
    rc(potX + 3, GY - 13, 14, 12, woodDark);
    rc(potX + 5, GY - 12, 10, 9, color);
    rc(potX + 4, GY - 14, 12, 3, woodLight);

    rc(potX + 9, GY - 22, 2, 9, green);
    rc(potX + 5, GY - 21, 5, 3, greenLight);
    rc(potX + 11, GY - 25, 6, 4, green);
    rc(potX + 7, GY - 27, 4, 4, greenLight);
  };

  drawHerbPot(4070, "#b47b68");
  drawHerbPot(4130, "#8d78a9");

  const drawMushroom = (mushX, size, color) => {
    const mushroomX = place(mushX);

    rc(mushroomX + 4, GY - size, 5, size - 3, cream);
    rc(mushroomX, GY - size - 4, 13, 5, color);
    rc(mushroomX + 2, GY - size - 7, 8, 4, color);

    rc(mushroomX + 3, GY - size - 3, 2, 2, "#fff0cf");
    rc(mushroomX + 9, GY - size - 5, 2, 2, "#fff0cf");
  };

  drawMushroom(4140, 15, mushroom);
  drawMushroom(4160, 11, blue);
  drawMushroom(4120, 9, "#cf9bc7");

  rc(x + 83, GY - 5, 3, 5, green);
  rc(x + 79, GY - 12, 7, 8, purple);
  rc(x + 77, GY - 14, 11, 4, purpleLight);
  rc(x + 81, GY - 18, 4, 5, "#e9d7f5");

  const sparklePositions = [
    [4095, GY - 76],
    [4120, GY - 91],
    [4150, GY - 68],
    [4108, GY - 62]
  ];

  sparklePositions.forEach(([worldX, y], index) => {
    const sparkleX = place(worldX);
    const pulse = Math.sin(time * 2.2 + index * 1.7);
    const size = pulse > 0.25 ? 3 : 2;

    ctx.save();
    ctx.globalAlpha = 0.55 + (pulse + 1) * 0.18;

    rc(sparkleX, y, size, size, "#fff0cf");

    if (size === 3) {
      rc(sparkleX - 2, y + 1, 2, 1, purpleLight);
      rc(sparkleX + 3, y + 1, 2, 1, purpleLight);
    }

    ctx.restore();
  });
};

  const drawPumpkin = worldX => {
    const x = place(worldX);

    const orange = blendColor("#e99b45", "#a97962", night);
    const orangeLight = blendColor("#f4ba65", "#bd9670", night);

    rc(x + 3, GY - 15, 18, 13, orange);
    rc(x, GY - 12, 24, 9, orange);
    rc(x + 5, GY - 18, 14, 5, orangeLight);

    rc(x + 8, GY - 14, 3, 10, orangeLight);
    rc(x + 14, GY - 14, 3, 10, wood);
    rc(x + 11, GY - 20, 3, 5, green);

    rc(x + 5, GY - 8, 3, 3, "#f6ca7b");
  };

  const drawCropPatch = worldX => {
    const x = place(worldX);

    rc(x, GY - 2, 49, 2, woodDark);

    for (let i = 0; i < 3; i++) {
      const cropX = x + 5 + i * 15;

      rc(cropX, GY - 13, 2, 13, green);

      rc(cropX - 4, GY - 13, 5, 4, greenLight);
      rc(cropX + 2, GY - 18, 5, 4, greenLight);

      rc(cropX, GY - 20, 3, 3, gold);
      rc(cropX - 2, GY - 23, 3, 3, gold);
    }
  };

  const drawWateringCan = worldX => {
    const x = place(worldX);

    const can = blendColor("#7fc8d8", "#526b82", night);
    const highlight = blendColor("#b9e8ed", "#8099a5", night);

    rc(x + 4, GY - 17, 19, 13, can);
    rc(x + 7, GY - 20, 13, 4, highlight);
    rc(x + 8, GY - 13, 12, 7, can);

    rc(x + 19, GY - 14, 12, 3, can);
    rc(x + 28, GY - 17, 5, 6, highlight);

    rc(x + 5, GY - 17, 3, 8, highlight);

    rc(x + 2, GY - 15, 5, 3, can);
    rc(x + 1, GY - 12, 3, 7, can);
  };

  const drawHarvestBasket = worldX => {
    const x = place(worldX);

    rc(x + 2, GY - 14, 26, 13, wood);
    rc(x + 4, GY - 12, 22, 9, woodLight);

    rc(x + 4, GY - 17, 7, 7, "#e99b45");
    rc(x + 12, GY - 20, 7, 10, "#e99b45");
    rc(x + 20, GY - 16, 6, 6, "#d98c49");

    rc(x + 5, GY - 19, 3, 4, green);
    rc(x + 13, GY - 22, 3, 4, greenLight);
    rc(x + 21, GY - 18, 3, 4, green);
  };

  const drawFarmerDecor = () => {
    drawHarvestBasket(4680);
    drawPumpkin(4715);
    drawPumpkin(4745);

    drawCropPatch(4780);
    drawCropPatch(4835);

    drawWateringCan(4895);
    drawBarrel(4940);

    drawCrate(4980, 30, 19);
    drawPumpkin(5015);
  };

 const drawBossRuins = () => {
  const x = place(5090);

  const oldStone = blendColor("#b5c5d4", "#707b99", night);
  const stoneLight = blendColor("#d5dfdf", "#929bb2", night);
  const stoneShade = blendColor("#91a6bb", "#555e7d", night);

  const goldTrim = blendColor("#e7c77d", "#aa946f", night);
  const banner = blendColor("#78b5dc", "#607eab", night);
  const bannerLight = blendColor("#b8dff0", "#8498bc", night);

  const ivy = blendColor("#5b9f57", "#456d56", night);
  const flower = blendColor("#f3a6c3", "#ba91ac", night);

  const drawPillar = pillarX => {
    rc(pillarX + 3, GY - 5, 25, 5, stoneShade);

    rc(pillarX + 5, GY - 91, 20, 86, oldStone);
    rc(pillarX + 8, GY - 88, 13, 80, stoneLight);

    rc(pillarX + 2, GY - 98, 26, 10, stoneShade);
    rc(pillarX + 4, GY - 100, 22, 5, stoneLight);
    rc(pillarX + 7, GY - 96, 16, 2, goldTrim);

    rc(pillarX + 7, GY - 76, 3, 21, stoneShade);
    rc(pillarX + 17, GY - 62, 3, 13, stoneShade);

    rc(pillarX + 4, GY - 15, 23, 3, stoneLight);

    rc(pillarX + 1, GY - 4, 29, 4, oldStone);
    rc(pillarX + 4, GY - 6, 23, 3, stoneLight);

    rc(pillarX + 1, GY - 31, 4, 16, ivy);
    rc(pillarX + 5, GY - 42, 5, 5, ivy);
    rc(pillarX + 3, GY - 48, 4, 5, greenLight);

    rc(pillarX + 20, GY - 23, 4, 3, flower);
    rc(pillarX + 18, GY - 26, 3, 3, flower);
    rc(pillarX + 22, GY - 27, 3, 3, "#ffd166");
  };

  drawPillar(x);
  drawPillar(x + 280);

  rc(x + 23, GY - 109, 257, 10, stoneShade);
  rc(x + 27, GY - 111, 249, 8, oldStone);
  rc(x + 33, GY - 108, 237, 3, stoneLight);

  rc(x + 31, GY - 101, 241, 5, oldStone);
  rc(x + 36, GY - 99, 231, 2, goldTrim);

  for (let i = 0; i < 6; i++) {
    const tileX = x + 48 + i * 35;

    rc(tileX, GY - 115, 18, 5, stoneLight);
    rc(tileX + 4, GY - 119, 10, 5, oldStone);
  }

  rc(x + 134, GY - 127, 17, 17, stoneShade);
  rc(x + 137, GY - 130, 11, 16, goldTrim);
  rc(x + 140, GY - 127, 5, 10, bannerLight);
  rc(x + 139, GY - 124, 7, 3, "#fff0cf");

  const drawBanner = bannerX => {
    rc(bannerX, GY - 91, 3, 29, goldTrim);
    rc(bannerX - 2, GY - 92, 7, 3, goldTrim);

    rc(bannerX + 3, GY - 87, 15, 17, banner);
    rc(bannerX + 3, GY - 70, 7, 7, banner);
    rc(bannerX + 10, GY - 70, 4, 4, banner);

    rc(bannerX + 6, GY - 83, 3, 3, bannerLight);
    rc(bannerX + 10, GY - 78, 3, 3, goldTrim);
  };

  drawBanner(x + 41);
  drawBanner(x + 247);

  const drawGardenFlowers = gardenX => {
    const sx = place(gardenX);

    for (let i = 0; i < 3; i++) {
      const flowerX = sx + i * 10;

      rc(flowerX, GY - 7, 2, 7, ivy);
      rc(flowerX - 2, GY - 10, 6, 5, flower);
      rc(flowerX, GY - 12, 3, 3, "#ffd166");
    }
  };

  drawGardenFlowers(5070);
  drawGardenFlowers(5390);

  rc(place(5208), GY - 4, 22, 4, stoneShade);
  rc(place(5212), GY - 7, 14, 4, stoneLight);
};

  drawLuigiDetails();
  drawBirdPerch();
  drawCandyStand();

  drawBeehive();
  drawBeeSwarm();

  drawRobotWorkbench();
  drawGear(2785);
  drawGear(2875);

  drawFishingProps();

  drawWizardDecor();
  drawFarmerDecor();

  drawBossRuins();
};


export const drawEnvironment = ({
  coins = [],
  time = 0,
  night = 0,
  bossAwakening = 0,
  playerX = null,
  campfireUsed = false,
  interactionsEnabled = true
} = {}) => {
  const cycle = getDayCycle(time);

  const currentNight = Math.max(
    night,
    cycle.night,
    bossAwakening * 0.78
  );

  const twilight = Math.max(
    cycle.sunset,
    cycle.sunrise
  );

  const birdDarkness = Math.max(
    currentNight,
    bossAwakening
  );

  drawSky(
    time,
    currentNight,
    cycle.sunset,
    cycle.sunrise
  );

  drawBirds(time, birdDarkness);

  drawBuildings(
    currentNight,
    cycle.sunset,
    cycle.sunrise
  );

  drawTrees(currentNight);
  drawBushes(currentNight);
  drawFlowers(currentNight);

  drawGround(currentNight);

  drawNPCDecorations(
    currentNight,
    time,
    bossAwakening
  );

  drawTownBanner(currentNight);
  drawGrassDetails(currentNight);

  drawBreezeGrass(time, currentNight);

  drawStreetLights(
    currentNight,
    cycle.sunset,
    cycle.sunrise,
    time,
    bossAwakening
  );

  drawPlatforms();
  drawPlatformDecorations(currentNight);

  drawWorldInteractables(
    time,
    currentNight,
    playerX,
    campfireUsed,
    interactionsEnabled
  );

  drawTruck(currentNight);
  drawCoins(coins, time);

  drawBossAtmosphere(time, bossAwakening);

  drawFloatingPollen(
    time,
    currentNight,
    twilight
  );

  drawDriftingLeaves(
    time,
    currentNight,
    twilight
  );

  drawNightBats(
    time,
    currentNight,
    bossAwakening
  );

  drawNightMoths(
    time,
    currentNight * (1 - bossAwakening)
  );

  const fireflyLevel = Math.max(
    currentNight,
    twilight * 0.32
  );

  drawFireflies(
    time,
    fireflyLevel,
    bossAwakening
  );

  ctx.textAlign = "left";
};