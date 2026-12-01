// important function are startQuest, completeQuest, renderQuest, closeQuest and such for initialization
// some funtions are helper for other funtions
import { setInputMode } from "./systems/input.js";
import {
  submitLeaderboardScore,
  fetchLeaderboard,
  downloadLeaderboard
} from "./systems/leaderboard.js";

import {
  GROUND_Y,
  INITIAL_HEARTS,
  INITIAL_SCORE,
  CANVAS_WIDTH,
   WORLD_WIDTH
} from "./constants.js";

import { NPCS, BOSS } from "./data/npcs.js";
import {
  PLATS,
  WORLD_INTERACTABLES
} from "./data/world.js";

import { Round } from "./logic/round.js";
import { calculateQuestScore } from "./logic/scoring.js";

import {
  initializeProgression,
  completeNPCQuest,
  failNPCQuest,
  areAllQuestsComplete,
  getQuestProgress,
  advanceNPCChallenge,
  getRequiredRounds
} from "./logic/progression.js";

import {
  updatePlayer,
  createPlayer
} from "./systems/physics.js";

import {
  inputState,
  initializeInput
} from "./systems/input.js";

import {
  initializeCanvas,
  updateCamera,
  camera
} from "./engine/canvas.js";

import { drawEnvironment } from "./engine/drawing.js";

import {
  drawPlayer,
  drawNPCs,
  hankSVG,
  bossSVG,
  poseHank,
   drawPlayerPreview,
  setPlayerAppearance,
  getPlayerAppearance,
  MOOD
} from "./engine/characters.js";

import { drawCaptives } from "./engine/captives.js";
import {
  updateFX,
  drawFX,
  burst
} from "./engine/effects.js";

import {
  loadSettings,
  loadBestScore,
  saveBestScore,
  saveSettings
} from "./systems/storage.js";
import {
  unlockAudio,
  setSoundEnabled,
  playCorrectSound,
  playWrongSound,
  playCoinSound,
  playQuestCompleteSound,
  playGameOverSound,
  playBossEntranceSound,
  playBossLandSound,
  playBossDialogueSound,
  playBossHintSound,
  playHankAttackSound,
  playBossDamageSound,
  playBossAttackSound,
  playBossDefeatSound,
  playDialogueBlip,
  startBossMusic,
  stopBossMusic,
  startGameMusic,
  resumeGameMusic,
  stopGameMusic,
  startMenuMusic,
  startQuestMusic,
  playQuestComplete
} from "./systems/audio.js";



import { QUEST_ITEMS } from "./data/items.js";

export const game = {
  mode: "menu",
  player: null,
  playerName: "",
  coinPickups: [],
  inventory: [],
  score: INITIAL_SCORE,
  candies: 0,
  keys: 0,
  hearts: INITIAL_HEARTS,
  completed: 0,
  elapsedTime: 0,
  bestScore: 0,
  settings: {},
  activeNPC: null,
 boss: {
  unlocked: false,
  hp: BOSS.maxHP,
  maxHP: BOSS.maxHP,
  round: null,
  timeLeft: BOSS.timeLimit,
  timer: null,
  active: false,
  defeated: false,
  revealed: false,
  revealStartedAt: null,
  revealCutsceneActive: false,
  landingSoundPlayed: false,
cameraPanFrom: null,
cameraPanTarget: null
}
};



let studioLaunchInProgress = false;

const launchStudio = async () => {
  const studioOverlay = document.getElementById("studioIntroOverlay");
  const presentationOverlay = document.getElementById("studioPresentationOverlay");

  if (
    !studioOverlay ||
    !presentationOverlay ||
    studioLaunchInProgress ||
    studioOverlay.dataset.launching === "true"
  ) {
    return;
  }

  studioLaunchInProgress = true;
  studioOverlay.dataset.launching = "true";

  const delay = duration => {
    return new Promise(resolve => {
      window.setTimeout(resolve, duration);
    });
  };

  const waitForAnimation = (
    element,
    animationName,
    fallbackDuration = 1000
  ) => {
    return new Promise(resolve => {
      let completed = false;

      const finish = () => {
        if (completed) return;

        completed = true;

        element.removeEventListener(
          "animationend",
          handleAnimationEnd
        );

        window.clearTimeout(timeoutId);
        resolve();
      };

      const handleAnimationEnd = event => {
        if (
          event.target === element &&
          event.animationName === animationName
        ) {
          finish();
        }
      };

      element.addEventListener(
        "animationend",
        handleAnimationEnd
      );

      const timeoutId = window.setTimeout(
        finish,
        fallbackDuration
      );
    });
  };

  try {
    if (
      !document.fullscreenElement &&
      document.documentElement.requestFullscreen
    ) {
      const fullscreenRequest =
        document.documentElement.requestFullscreen({
          navigationUI: "hide"
        });

      fullscreenRequest.catch(() => {});
    }

    await delay(2000);

    presentationOverlay.hidden = false;
    presentationOverlay.setAttribute("aria-hidden", "false");

    presentationOverlay.classList.remove("is-closing");
    presentationOverlay.classList.remove("is-entering");

    void presentationOverlay.offsetWidth;

    const presentationEntering = waitForAnimation(
      presentationOverlay,
      "studio-presentation-fade-in"
    );

    presentationOverlay.classList.add("is-entering");

    await presentationEntering;

    const studioClosing = waitForAnimation(
      studioOverlay,
      "studio-intro-fade-out"
    );

    studioOverlay.classList.add("is-closing");

    await studioClosing;

    studioOverlay.hidden = true;
    studioOverlay.classList.remove("is-closing");

    await delay(3500);

    presentationOverlay.classList.remove("is-entering");

    void presentationOverlay.offsetWidth;

    const presentationClosing = waitForAnimation(
      presentationOverlay,
      "studio-presentation-fade-out"
    );

    presentationOverlay.classList.add("is-closing");

    await presentationClosing;

    presentationOverlay.hidden = true;
    presentationOverlay.setAttribute("aria-hidden", "true");
    presentationOverlay.classList.remove("is-closing");

  } finally {
    studioLaunchInProgress = false;
    studioOverlay.dataset.launching = "false";
  }
};
const bindStudioIntro = () => {
  const overlay = getElement("studioIntroOverlay");

  if (!overlay || overlay.dataset.clickBound === "true") return;

  overlay.dataset.clickBound = "true";

  overlay.addEventListener("click", () => {
    launchStudio();
  });
};

const showMenu = () => {
  closeDialogue(true);

  game.mode = "menu";
  game.activeNPC = null;

  showScreen("menu");

  setVisible("hud", false);
  setVisible("hud2", false);
  setVisible("pauseBtn", false);

  const bestText = getElement("bestTxt");

  if (bestText) {
    bestText.textContent = pad(game.bestScore, 6);
  }
  startMenuMusic();
};

const completedNPCNames = new Set();
const npcIntroSeen = new Set();



const postQuestRemarks = {
  Luigi: "Well, that was strange... I couldn't even ask him what I wanted to.",
  Zara: "Huh... That's a little odd.",
  "Farmer Joe": "Never mind. Maybe I'm just overthinking it.",
  Zed: "I really need to get better at starting conversations.",
  Jasmine: "Why do I keep forgetting what I wanted to ask?",
  Finn: "Something feels off around here...",
  Erickson: "I don't know. This place gives me a weird feeling.",
  Gino: "Well, I should probably keep moving."
};
let pendingQuestRewardReveal = null;
let activeItemAcquiredToast = null;
let itemAcquiredHideTimer = null;
let itemAcquiredRemoveTimer = null;
// let itemAcquiredToastRemoveTimer = null;

const FIXED_NPC_NAMES = new Set(["Zed", "Finn"]);
let originalNPCPositions = null;

const shuffleArray = array => {
  const result = [...array];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
};

const createNonIdentityShuffle = entries => {
  if (entries.length < 2) return [...entries];

  let shuffled = shuffleArray(entries);
  let attempts = 0;

  while (
    attempts < 100 &&
    shuffled.some(
      (entry, index) => entry.ownerName === entries[index].ownerName
    )
  ) {
    shuffled = shuffleArray(entries);
    attempts++;
  }

  if (
    shuffled.some(
      (entry, index) => entry.ownerName === entries[index].ownerName
    )
  ) {
    shuffled = entries.slice(1).concat(entries[0]);
  }

  return shuffled;
};

const randomizeNPCPositions = () => {
  if (!Array.isArray(NPCS) || NPCS.length < 2) return;

  // Capture the original Java-loaded positions once.
  if (!originalNPCPositions) {
    originalNPCPositions = new Map(
      NPCS.map(npc => [npc.name, npc.x])
    );
  }

  const movableNPCs = NPCS.filter(
    npc => !FIXED_NPC_NAMES.has(npc.name)
  );

  if (movableNPCs.length < 2) return;

  const originalPositions = movableNPCs.map(npc => ({
    ownerName: npc.name,
    x: originalNPCPositions.get(npc.name)
  }));

  const shuffledPositions =
    createNonIdentityShuffle(originalPositions);

  movableNPCs.forEach((npc, index) => {
    npc.x = shuffledPositions[index].x;
  });

  console.table(
    NPCS.map(npc => ({
      NPC: npc.name,
      Position: npc.x,
      Fixed: FIXED_NPC_NAMES.has(npc.name)
    }))
  );
};

let inventoryExpanded = false;
let inventoryModalKeyHandler = null;
let campfireUsed = false;

const hasQuestItem = npc => {
  const requirements = npc.requiresItems || [];

  return requirements.every(item =>
    game.inventory.includes(item)
  );
};

const grantQuestItem = itemId => {
  const item = QUEST_ITEMS[itemId];

  if (!item || game.inventory.includes(itemId)) {
    return null;
  }

  game.inventory.push(itemId);

  return item;
};



const getQuestDialogue = (npc, hasSeenIntro = false) => {
  if (npc.state === 2 || completedNPCNames.has(npc.name)) {
    return [npc.done || "Thank you for helping me!"];
  }

  if (npc.failed) {
    return ["You could always try again! Try a fresh word?"];
  }

  if (npc.round) {
    return ["Ready to get back to solving?"];
  }

  if (!npc.requiresItems?.length) {
    return [npc.intro];
  }

  if (!hasQuestItem(npc)) {
    return hasSeenIntro
      ? [npc.lockedDialogue || "I still need something before we can continue."]
      : [npc.intro, npc.lockedDialogue || "I still need something before we can continue."];
  }

  return hasSeenIntro
    ? [npc.readyDialogue || "Wonderful! Let's get started!"]
    : [npc.intro, npc.readyDialogue || "Wonderful! Let's get started!"];
};

const splitDialoguePages = (dialogueElement, messages, maxLines = 2) => {
  const textElement =
    dialogueElement.querySelector(".txt") || dialogueElement;

  const textStyle = window.getComputedStyle(textElement);
  const boxRect = dialogueElement.getBoundingClientRect();
  const boxStyle = window.getComputedStyle(dialogueElement);

  let width = boxRect.width -
    parseFloat(boxStyle.paddingLeft) -
    parseFloat(boxStyle.paddingRight);

  let parent = textElement.parentElement;

  while (parent && dialogueElement.contains(parent)) {
    const rect = parent.getBoundingClientRect();
    const style = window.getComputedStyle(parent);

    if (
      rect.width > 100 &&
      ["block", "flex", "grid"].includes(style.display)
    ) {
      width = Math.min(width, rect.width -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight));
      break;
    }

    if (parent === dialogueElement) break;
    parent = parent.parentElement;
  }

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  ctx.font = textStyle.font || 
    `${textStyle.fontWeight} ${textStyle.fontSize} ${textStyle.fontFamily}`;

  const letterSpacing =
    textStyle.letterSpacing === "normal"
      ? 0
      : parseFloat(textStyle.letterSpacing) || 0;

  const measure = text =>
    ctx.measureText(text).width +
    Math.max(0, text.length - 1) * letterSpacing;

  const pages = [];
  let currentLines = [];

  const addLine = line => {
    currentLines.push(line);

    if (currentLines.length === maxLines) {
      pages.push(currentLines.join("\n"));
      currentLines = [];
    }
  };

  for (const message of messages) {
    if (!message) continue;

    const paragraphs = String(message).split("\n");

    for (const paragraph of paragraphs) {
      const words = paragraph.trim().split(/\s+/).filter(Boolean);
      let currentLine = "";

      for (const word of words) {
        const candidate = currentLine
          ? `${currentLine} ${word}`
          : word;

        if (measure(candidate) <= width) {
          currentLine = candidate;
          continue;
        }

        if (currentLine) {
          addLine(currentLine);
          currentLine = "";
        }

        if (measure(word) <= width) {
          currentLine = word;
          continue;
        }

        let part = "";

        for (const char of word) {
          if (measure(part + char) > width && part) {
            addLine(part);
            part = char;
          } else {
            part += char;
          }
        }

        currentLine = part;
      }

      if (currentLine) addLine(currentLine);
    }
  }

  if (currentLines.length) {
    pages.push(currentLines.join("\n"));
  }

  return pages.length ? pages : [""];
};
const renderInventoryHUD = () => {
  const hud = getElement("inventoryHUD");

  if (!hud) return;

  const gameScreen = hud.closest(".game-screen");

  gameScreen?.querySelector(".bag-modal-overlay")?.remove();

  if (inventoryModalKeyHandler) {
    document.removeEventListener("keydown", inventoryModalKeyHandler, true);
    inventoryModalKeyHandler = null;
  }

  hud.replaceChildren();

  const inventory = game.inventory || [];

  const starterGear = {
    name: "Broken Map",
    icon: "🗺️",
    description: "A worn out map."
  };

  hud.hidden = game.mode !== "play";

  if (hud.hidden) {
    inventoryExpanded = false;
    return;
  }

  const items = inventory
    .map(itemId => ({
      id: itemId,
      item: QUEST_ITEMS[itemId]
    }))
    .filter(entry => entry.item);

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "inventory-toggle";
  toggle.setAttribute("aria-expanded", String(inventoryExpanded));
  toggle.setAttribute("aria-haspopup", "dialog");
  toggle.title = "Open item bag";

  const icon = document.createElement("span");
  icon.textContent = "🎒";

  const label = document.createElement("span");
  label.textContent = "MY BAG";

  const count = document.createElement("span");
  count.className = "inventory-count";
  count.textContent = items.length;

  toggle.append(icon, label, count);
  hud.appendChild(toggle);

  toggle.addEventListener("click", () => {
    inventoryExpanded = !inventoryExpanded;
    renderInventoryHUD();
  });

  if (!inventoryExpanded) return;

  const overlay = document.createElement("div");
  overlay.className = "bag-modal-overlay";

  const modal = document.createElement("div");
  modal.className = "bag-modal";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("aria-labelledby", "bagModalTitle");

  const header = document.createElement("div");
  header.className = "bag-modal-header";

  const heading = document.createElement("div");
  heading.className = "bag-modal-heading";

  const bagIcon = document.createElement("span");
  bagIcon.className = "bag-modal-icon";
  bagIcon.textContent = "🎒";

  const titleGroup = document.createElement("div");

  const title = document.createElement("h2");
  title.id = "bagModalTitle";
  title.textContent = "ITEM BAG";

  const subtitle = document.createElement("span");
  subtitle.textContent = "TRAVEL SUPPLIES & COLLECTED ITEMS";

  titleGroup.append(title, subtitle);
  heading.append(bagIcon, titleGroup);

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "bag-modal-close";
  closeButton.textContent = "×";
  closeButton.setAttribute("aria-label", "Close inventory");

  header.append(heading, closeButton);

  const divider = document.createElement("div");
  divider.className = "bag-modal-divider";

  const gearLabel = document.createElement("div");
  gearLabel.className = "bag-modal-section-label";
  gearLabel.textContent = "MY GEAR";

  const gearGrid = document.createElement("div");
  gearGrid.className = "bag-modal-grid bag-modal-starter-gear";

  const gearSlot = document.createElement("div");
  gearSlot.className = "bag-modal-slot is-filled is-starter-gear";
  gearSlot.title = starterGear.description;

  const gearIcon = document.createElement("span");
  gearIcon.className = "bag-modal-slot-icon";
  gearIcon.textContent = starterGear.icon;

  const gearName = document.createElement("span");
  gearName.className = "bag-modal-slot-name";
  gearName.textContent = starterGear.name;

  gearSlot.append(gearIcon, gearName);
  gearGrid.appendChild(gearSlot);

  const sectionLabel = document.createElement("div");
  sectionLabel.className = "bag-modal-section-label";
  sectionLabel.textContent = "KEY ITEMS";

  const grid = document.createElement("div");
  grid.className = "bag-modal-grid";

  const slotCount = Math.max(
    12,
    Math.ceil(items.length / 4) * 4
  );

  for (let i = 0; i < slotCount; i++) {
    const entry = items[i];

    const slot = document.createElement("div");
    slot.className = `bag-modal-slot ${entry ? "is-filled" : "is-empty"}`;

    if (entry) {
      const itemIcon = document.createElement("span");
      itemIcon.className = "bag-modal-slot-icon";
      itemIcon.textContent = entry.item.icon;

      const itemName = document.createElement("span");
      itemName.className = "bag-modal-slot-name";
      itemName.textContent = entry.item.name;

      slot.title = entry.item.name;
      slot.append(itemIcon, itemName);
    } else {
      const emptyMark = document.createElement("span");
      emptyMark.className = "bag-modal-empty-mark";
      emptyMark.textContent = "·";

      slot.appendChild(emptyMark);
    }

    grid.appendChild(slot);
  }

  const footer = document.createElement("div");
  footer.className = "bag-modal-footer";

  const itemCount = document.createElement("span");
  itemCount.textContent = items.length === 0
    ? "NO KEY ITEMS COLLECTED"
    : `${items.length} KEY ITEMS COLLECTED`;

  const closeHint = document.createElement("span");
  closeHint.textContent = "ESC TO CLOSE";

  footer.append(itemCount, closeHint);

  modal.append(
    header,
    divider,
    gearLabel,
    gearGrid,
    sectionLabel,
    grid,
    footer
  );

  overlay.appendChild(modal);

  const closeBag = () => {
    inventoryExpanded = false;

    if (inventoryModalKeyHandler) {
      document.removeEventListener("keydown", inventoryModalKeyHandler, true);
      inventoryModalKeyHandler = null;
    }

    overlay.remove();

    toggle.setAttribute("aria-expanded", "false");
    toggle.focus();
  };

  closeButton.addEventListener("click", closeBag);

  overlay.addEventListener("click", event => {
    if (event.target === overlay) {
      closeBag();
    }
  });

  inventoryModalKeyHandler = event => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeBag();
    }
  };

  document.addEventListener("keydown", inventoryModalKeyHandler, true);

  (gameScreen || document.body).appendChild(overlay);

  closeButton.focus();
};

const showLeaderboard = async () => {
  closeDialogue(true);

  game.mode = "leaderboard";
  showScreen("leaderboard");

  const podium = getElement("leaderboardPodium");
  const list = getElement("leaderboardList");

  if (!podium || !list) return;

  podium.textContent = "LOADING RECORDS...";
  list.replaceChildren();

  try {
    const entries = await fetchLeaderboard();

    podium.replaceChildren();
    list.replaceChildren();

    if (!entries.length) {
      podium.textContent = "NO RECORDS YET. BE THE FIRST HERO!";
      return;
    }

    const podiumOrder = [
      { index: 1, medal: "🥈" },
      { index: 0, medal: "🥇" },
      { index: 2, medal: "🥉" }
    ];

    podiumOrder.forEach(({ index, medal }) => {
      const entry = entries[index];

      if (!entry) return;

      const rank = index + 1;

      const place = document.createElement("div");
      place.className = `podium-place rank-${rank}`;

      const medalElement = document.createElement("div");
      medalElement.className = "podium-medal";
      medalElement.textContent = medal;

      const name = document.createElement("div");
      name.className = "podium-name";
      name.textContent = entry.name;

      const score = document.createElement("div");
      score.className = "podium-score";
      score.textContent = Number(entry.score).toLocaleString();

      const bar = document.createElement("div");
      bar.className = "podium-bar";
      bar.textContent = rank;

      place.append(medalElement, name, score, bar);
      podium.appendChild(place);
    });

    entries.slice(3).forEach((entry, index) => {
      const row = document.createElement("div");
      row.className = "leaderboard-row";

      const rank = document.createElement("span");
      rank.className = "leaderboard-rank";
      rank.textContent = `#${index + 4}`;

      const name = document.createElement("span");
      name.className = "leaderboard-name";
      name.textContent = entry.name;

      const score = document.createElement("strong");
      score.className = "leaderboard-score";
      score.textContent = Number(entry.score).toLocaleString();

      row.append(rank, name, score);
      list.appendChild(row);
    });

  } catch (error) {
    console.error("Leaderboard loading failed:", error);

    podium.textContent = "";
    list.textContent = "LEADERBOARD UNAVAILABLE.";
  }
};


const startBossQuest = () => {
  if (
    !game.boss.unlocked ||
    game.boss.defeated ||
    game.boss.active
  ) return;
  clearQuestResult();
  closeDialogue();

  game.boss.active = true;
  game.boss.hp = BOSS.maxHP;

  game.activeNPC = BOSS;
  game.mode = "boss";
  document.body.classList.add("boss-fight-active");
  setInputMode("guess");

  const art = getElement("gameArt");

  if (art) {
    art.innerHTML = hankSVG();
    poseHank(art, 0, MOOD[0]);
  }

  const display = getElement("bossDisplay");

  if (display) {
    display.innerHTML = `
      <div class="boss-side-info">
        <strong>THE HANGMAN KING</strong>

        <div class="boss-health-track">
          <div id="bossHPFill"></div>
        </div>

        <span id="bossHPText">${BOSS.maxHP} / ${BOSS.maxHP} HP</span>
        <span id="bossTimerText">40 SECONDS</span>
      </div>

      <div class="boss-side-art">
        ${bossSVG()}
      </div>
    `;

    display.hidden = false;
  }

  getElement("gameStage")?.classList.add("boss-fight-layout");
  getElement("quest")?.classList.add("boss-mode-quest");

  showScreen("quest");
  closeDialogue(true);
    startBossMusic();
  startBossRound();
};

const startBossRound = () => {
  if (!game.boss.active || game.mode !== "boss") return;

  game.boss.round = Round.make(BOSS);
  game.boss.round.hintsUsed = 0;
  Round.s = game.boss.round;

  startBossTimer();
  renderQuest();
};

const startBossTimer = () => {
  clearInterval(game.boss.timer);

  game.boss.timeLeft = BOSS.timeLimit;

  game.boss.timer = window.setInterval(() => {
    if (game.mode !== "boss" || !game.boss.active) {
      clearInterval(game.boss.timer);
      game.boss.timer = null;
      return;
    }

    game.boss.timeLeft--;

    renderQuest();

    if (game.boss.timeLeft <= 0) {
      bossTimeout();
    }
  }, 1000);
};
const bossRoundWon = () => {
  clearInterval(game.boss.timer);
  game.boss.timer = null;

  clearTimeout(successTimer);
  successTimer = null;

  game.boss.hp--;

  playHankAttackSound();
  playBossDamageSound();

  renderQuest();
  bossDamageAnimation();

  if (game.boss.hp <= 0) {
    defeatBoss();
    return;
  }

  showToast(`BOSS DAMAGED! ${game.boss.hp}/${BOSS.maxHP} HP`);

  window.setTimeout(() => {
    if (game.mode === "boss" && game.boss.active) {
      startBossRound();
    }
  }, 1200);
};

const bossAttackAnimation = () => {
  const bossArt = document.querySelector(
    ".boss-fight-layout .boss-side-art"
  );

  if (!bossArt) return;

  const bossCharacter =
    bossArt.querySelector("#bossCharacter") ||
    bossArt.querySelector(".boss-sprite, svg");

  if (!bossCharacter) return;

  bossArt.querySelector(".boss-attack-effect")?.remove();

  bossCharacter.animate(
    [
      {
        transform: "translateX(0) scale(1) rotate(0deg)",
        filter: "brightness(1)"
      },
      {
        transform: "translateX(8px) scale(.94) rotate(5deg)",
        filter: "brightness(1.25)",
        offset: .17
      },
      {
        transform: "translateX(-32px) scale(1.13) rotate(-9deg)",
        filter: "brightness(1.8) drop-shadow(0 0 14px #ff354f)",
        offset: .43
      },
      {
        transform: "translateX(-25px) scale(1.1) rotate(-6deg)",
        filter: "brightness(1.6) drop-shadow(0 0 12px #ff694a)",
        offset: .58
      },
      {
        transform: "translateX(7px) scale(.96) rotate(4deg)",
        filter: "brightness(1.3)",
        offset: .78
      },
      {
        transform: "translateX(0) scale(1) rotate(0deg)",
        filter: "brightness(1)"
      }
    ],
    {
      duration: 700,
      easing: "cubic-bezier(.2, .8, .3, 1)",
      fill: "none"
    }
  );

  const effect = document.createElement("div");
  effect.className = "boss-attack-effect";

  Object.assign(effect.style, {
    position: "absolute",
    top: "0",
    left: "-105px",
    width: "170px",
    height: "100%",
    zIndex: "8",
    overflow: "visible",
    pointerEvents: "none"
  });

  const slash = document.createElement("div");

  Object.assign(slash.style, {
    position: "absolute",
    top: "43%",
    left: "0",
    width: "155px",
    height: "17px",
    background: "linear-gradient(90deg, transparent, #e8435f 22%, #fff5d6 55%, #ff694a 85%, transparent)",
    clipPath: "polygon(0 50%, 18% 0, 100% 36%, 100% 64%, 18% 100%)",
    filter: "drop-shadow(0 0 5px #ff354f)",
    transformOrigin: "right center",
    opacity: "0"
  });

  const secondSlash = document.createElement("div");

  Object.assign(secondSlash.style, {
    position: "absolute",
    top: "52%",
    left: "15px",
    width: "120px",
    height: "6px",
    background: "linear-gradient(90deg, transparent, #ff8a70, #fff5d6, transparent)",
    clipPath: "polygon(0 50%, 100% 0, 85% 100%)",
    transformOrigin: "right center",
    opacity: "0"
  });

  const burst = document.createElement("div");

  Object.assign(burst.style, {
    position: "absolute",
    top: "45%",
    left: "45px",
    width: "35px",
    height: "35px",
    borderRadius: "50%",
    background: "radial-gradient(circle, #fff5d6 0%, #ff694a 25%, #e8435f 48%, transparent 75%)",
    opacity: "0"
  });

  effect.append(slash, secondSlash, burst);
  bossArt.appendChild(effect);

  slash.animate(
    [
      {
        opacity: 0,
        transform: "translateX(35px) scaleX(.1) rotate(-10deg)"
      },
      {
        opacity: 1,
        transform: "translateX(-12px) scaleX(1.1) rotate(-10deg)",
        offset: .45
      },
      {
        opacity: 0,
        transform: "translateX(-45px) scaleX(.7) rotate(-10deg)"
      }
    ],
    {
      duration: 440,
      easing: "cubic-bezier(.2, .7, .3, 1)",
      fill: "forwards"
    }
  );

  secondSlash.animate(
    [
      {
        opacity: 0,
        transform: "translateX(25px) scaleX(.1) rotate(12deg)"
      },
      {
        opacity: .9,
        transform: "translateX(-20px) scaleX(1) rotate(12deg)",
        offset: .5
      },
      {
        opacity: 0,
        transform: "translateX(-55px) scaleX(.5) rotate(12deg)"
      }
    ],
    {
      duration: 390,
      delay: 65,
      easing: "ease-out",
      fill: "forwards"
    }
  );

  burst.animate(
    [
      {
        opacity: 0,
        transform: "scale(.2)"
      },
      {
        opacity: 1,
        transform: "scale(1.5)",
        offset: .35
      },
      {
        opacity: 0,
        transform: "scale(2.5)"
      }
    ],
    {
      duration: 430,
      easing: "ease-out",
      fill: "forwards"
    }
  );

  window.setTimeout(() => {
    effect.remove();
  }, 650);
};

const bossTimeout = () => {
  clearInterval(game.boss.timer);
  game.boss.timer = null;

  game.hearts = Math.max(0, game.hearts - 1);

  playBossAttackSound();
  bossAttackAnimation();

  showToast("THE HANGMAN KING ATTACKS! -1 HEART");

  updateHUD();

  const art = getElement("gameArt");

  if (game.hearts <= 0) {
    game.boss.active = false;

    if (art) {
      poseHank(art, 6, "dead", "dead");
    }

    window.setTimeout(() => {
      endGame(false);
    }, 1300);

    return;
  }

  if (art) {
    poseHank(art, 6, "panic", "hurt");
  }

  window.setTimeout(() => {
    if (game.mode === "boss" && game.boss.active) {
      startBossRound();
    }
  }, 1000);
};

const defeatBoss = () => {
  clearInterval(game.boss.timer);
  game.boss.timer = null;

  game.boss.hp = 0;
  game.boss.active = false;

  playBossDefeatSound();
  playQuestCompleteSound();

  game.activeNPC = null;
  game.boss.round = null;
  Round.s = null;

  showToast("THE HANGMAN KING HAS FALLEN!");

  endGame(true);
};
let animationFrame = null;
let previousTime = 0;
let questFinishTimer = null;

const dialogue = {
  npc: null,
  typingTimer: null,
  typing: false,
  bossIntroActive: false,
  bossIntroIndex: 0
};


const getElement = id => document.getElementById(id);

const setVisible = (id, visible) => {
  const element = getElement(id);

  if (element) {
    element.hidden = !visible;
  }
};

const PLAYER_APPEARANCE_STORAGE_KEY = "hangmanPlayerAppearance";

const PLAYER_APPEARANCE_CONTROLS = {
  s: "customizeSkin",
  t: "customizeShirt",
  p: "customizePants",
  h: "customizeHead",
  c: "customizeHeadColor",
  a: "customizeAccessory"
};

const renderPlayerPreview = () => {
  const canvas = getElement("customizePreview");

  if (!canvas) return;

  const previewContext = canvas.getContext("2d");

  if (!previewContext) return;

  previewContext.clearRect(
    0,
    0,
    canvas.width,
    canvas.height
  );

  previewContext.imageSmoothingEnabled = false;

  drawPlayerPreview(
    previewContext,
    canvas.width,
    canvas.height
  );
};

const syncPlayerAppearanceControls = appearance => {
  Object.entries(PLAYER_APPEARANCE_CONTROLS).forEach(
    ([key, id]) => {
      const control = getElement(id);

      if (control) {
        control.value = appearance[key];
      }
    }
  );
};

const loadPlayerAppearance = () => {
  let savedAppearance = null;

  try {
    const saved = localStorage.getItem(
      PLAYER_APPEARANCE_STORAGE_KEY
    );

    savedAppearance = saved ? JSON.parse(saved) : null;
  } catch {
    savedAppearance = null;
  }

  const appearance = setPlayerAppearance(savedAppearance);

  syncPlayerAppearanceControls(appearance);
  renderPlayerPreview();

  return appearance;
};

const savePlayerAppearance = () => {
  const selectedAppearance = {};

  Object.entries(PLAYER_APPEARANCE_CONTROLS).forEach(
    ([key, id]) => {
      const control = getElement(id);

      if (control) {
        selectedAppearance[key] = control.value;
      }
    }
  );

  const appearance = setPlayerAppearance(selectedAppearance);

  try {
    localStorage.setItem(
      PLAYER_APPEARANCE_STORAGE_KEY,
      JSON.stringify(appearance)
    );
  } catch {
    console.warn("Unable to save player appearance.");
  }

  syncPlayerAppearanceControls(appearance);
  renderPlayerPreview();

  return appearance;
};

const openCustomize = () => {
  loadPlayerAppearance();

  game.mode = "customize";
  showScreen("customize");

  getElement("customizeDoneButton")?.focus();
};

const closeCustomize = () => {
  savePlayerAppearance();

  game.mode = "menu";
  showScreen("menu");

  getElement("menuCustomizeButton")?.focus();
};
const showScreen = screenId => {
  [
    "menu",
    "name",
    "tut",
    "set",
    "pause",
    "quest",
    "leaderboard",
    "end",
    "credits",
    "customize"
  ].forEach(id => {
    const element = getElement(id);

    if (!element) return;

    element.classList.toggle("active", id === screenId);
    element.hidden = id !== screenId;
  });
};

const createCoins = () => {
  const coins = [];

  for (let i = 0; i < 38; i++) {
    coins.push({
      x: 260 + i * 128 + (i % 3) * 14,
      y: GROUND_Y - 26 - (i % 5 === 0 ? 44 : 0),
      collected: false
    });
  }

  PLATS.forEach(platform => {
    for (let i = 0; i < 3; i++) {
      coins.push({
        x: platform.x + platform.w / 2 + (i - 1) * 34,
        y: platform.y - 28,
        collected: false
      });
    }
  });

  return coins;
};

const pad = (number, length = 2) => {
  return String(Math.max(0, Math.round(number))).padStart(length, "0");
};


const updateHUD = () => {
  const progress = getQuestProgress();
  const seconds = Math.floor(game.elapsedTime);

  const values = {
    hC: pad(game.candies, 2),
    hK: game.keys,
    hT: `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`,
    hS: pad(game.score + game.candies * 10, 6),
    hH: game.hearts
  };

  Object.entries(values).forEach(([id, value]) => {
    const element = getElement(id);

    if (element) {
      element.textContent = value;
    }
  });

  const trackerTitle = getElement("questTrackerTitle");
  const trackerObjective = getElement("questTrackerObjective");
  const trackerCount = getElement("questTrackerCount");
  const bar = getElement("bar");

  if (game.boss.unlocked) {
    if (trackerTitle) {
      trackerTitle.textContent = "DEFEAT THE HANGMAN KING";
    }

    if (trackerObjective) {
      trackerObjective.textContent = game.mode === "boss"
        ? "Solve the King's words before time runs out."
        : game.boss.defeated
          ? "The village is safe. Your adventure is complete."
          : "All villagers are free. Reach the end of the map.";
    }
  } else {
    if (trackerTitle) {
      trackerTitle.textContent = "FREE THE VILLAGERS";
    }

    if (trackerObjective) {
      trackerObjective.textContent =
        "Help the villagers and restore the town.";
    }
  }

  if (trackerCount) {
    trackerCount.textContent =
      `${progress.completed}/${progress.total}`;
  }

  if (bar) {
    bar.replaceChildren();

    bar.setAttribute(
      "aria-label",
      `${progress.completed} of ${progress.total} villagers helped`
    );

    for (let i = 0; i < progress.total; i++) {
      const segment = document.createElement("i");

      if (i < progress.completed) {
        segment.classList.add("on");
      }

      bar.appendChild(segment);
    }
  }

  const questLog = getElement("questLog");

  if (questLog) {
    const completedSignature = NPCS
      .map(npc => completedNPCNames.has(npc.name) ? "1" : "0")
      .join("");

    const activeName = game.activeNPC?.name || "";

    const bossStatus = game.boss.defeated
      ? "complete"
      : game.boss.unlocked
        ? game.mode === "boss" ? "active" : "pending"
        : "hidden";

    const signature = [
      completedSignature,
      activeName,
      bossStatus
    ].join("|");

    if (questLog.dataset.signature !== signature) {
      const heading = document.createElement("div");
      heading.className = "quest-log-heading";

      const headingTitle = document.createElement("span");
      headingTitle.className = "quest-log-heading-title";
      headingTitle.textContent = "QUEST LOG";

      const headingCount = document.createElement("span");
      headingCount.className = "quest-log-heading-count";
      headingCount.textContent =
        `${progress.completed}/${progress.total}`;

      heading.append(headingTitle, headingCount);

      const list = document.createElement("div");
      list.className = "quest-log-list";

      NPCS.forEach(npc => {
        const completed = completedNPCNames.has(npc.name);
        const active = !completed && activeName === npc.name;

        const entry = document.createElement("div");
        entry.className = "quest-log-entry";

        if (completed) {
          entry.classList.add("is-complete");
        } else if (active) {
          entry.classList.add("is-active");
        }

        const icon = document.createElement("span");
        icon.className = "quest-log-icon";
        icon.textContent = completed ? "✓" : active ? "●" : "○";

        const info = document.createElement("div");
        info.className = "quest-log-info";

        const name = document.createElement("span");
        name.className = "quest-log-name";
        name.textContent = npc.name.toUpperCase();

        const goal = document.createElement("span");
        goal.className = "quest-log-goal";
        goal.textContent = npc.goal;

        const status = document.createElement("span");
        status.className = "quest-log-status";
        status.textContent = completed
          ? "DONE"
          : active
            ? "ACTIVE"
            : "OPEN";

        info.append(name, goal);
        entry.append(icon, info, status);
        list.appendChild(entry);
      });

      if (game.boss.unlocked) {
        const entry = document.createElement("div");
        entry.className = "quest-log-entry";

        const completed = game.boss.defeated;
        const active = !completed && game.mode === "boss";

        if (completed) {
          entry.classList.add("is-complete");
        } else if (active) {
          entry.classList.add("is-active");
        }

        const icon = document.createElement("span");
        icon.className = "quest-log-icon";
        icon.textContent = completed ? "✓" : active ? "●" : "○";

        const info = document.createElement("div");
        info.className = "quest-log-info";

        const name = document.createElement("span");
        name.className = "quest-log-name";
        name.textContent = "THE HANGMAN KING";

        const goal = document.createElement("span");
        goal.className = "quest-log-goal";
        goal.textContent = "Defeat the Hangman King";

        const status = document.createElement("span");
        status.className = "quest-log-status";
        status.textContent = completed
          ? "DONE"
          : active
            ? "ACTIVE"
            : "OPEN";

        info.append(name, goal);
        entry.append(icon, info, status);
        list.appendChild(entry);
      }

      questLog.replaceChildren(heading, list);
      questLog.dataset.signature = signature;
    }
  }
}

const showToast = message => {
  const toast = getElement("toast");

  if (!toast) return;

  toast.textContent = message;
  toast.hidden = false;
  toast.style.display = "block";

  window.clearTimeout(showToast.timeout);

  showToast.timeout = window.setTimeout(() => {
    toast.hidden = true;
    toast.style.display = "none";
  }, 2200);
};

const clearItemAcquiredToast = () => {
  clearTimeout(itemAcquiredHideTimer);
  clearTimeout(itemAcquiredRemoveTimer);

  itemAcquiredHideTimer = null;
  itemAcquiredRemoveTimer = null;

  if (activeItemAcquiredToast) {
    activeItemAcquiredToast.remove();
    activeItemAcquiredToast = null;
  }

  document.querySelectorAll(".item-reveal-toast").forEach(toast => {
    toast.remove();
  });
};

const showItemAcquiredToast = item => {
  if (!item) return;

  clearItemAcquiredToast();

  const toast = document.createElement("div");
  toast.className = "location-reveal-toast item-reveal-toast";
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");

  const eyebrow = document.createElement("span");
  eyebrow.className = "location-reveal-eyebrow";
  eyebrow.textContent = "ITEM ACQUIRED";

  const icon = document.createElement("div");
  icon.className = "item-reveal-icon";
  icon.textContent = item.icon || "✦";

  const title = document.createElement("div");
  title.className = "location-reveal-title";
  title.textContent = item.name;

  toast.append(eyebrow, icon, title);
  document.body.appendChild(toast);

  activeItemAcquiredToast = toast;

  requestAnimationFrame(() => {
    toast.classList.add("is-visible");
  });

  itemAcquiredHideTimer = window.setTimeout(() => {
    toast.classList.remove("is-visible");
    toast.classList.add("is-leaving");

    itemAcquiredRemoveTimer = window.setTimeout(() => {
      toast.remove();

      if (activeItemAcquiredToast === toast) {
        activeItemAcquiredToast = null;
      }

      itemAcquiredHideTimer = null;
      itemAcquiredRemoveTimer = null;
    }, 500);
  }, 2400);
};

let itemAcquiredToastTimer = null;
let itemAcquiredToastRemoveTimer = null;


let machineGlitchTimer = null;

const playMachineGlitch = (textElement, message) => {
  window.clearInterval(machineGlitchTimer);

  const words = [...message.matchAll(/\b[a-z]{4,}\b/gi)];

  if (!words.length) {
    textElement.textContent = message;
    return;
  }

  const shuffledWords = [...words].sort(() => Math.random() - 0.5);
  const glitchCount = Math.min(
    words.length,
    Math.max(2, Math.ceil(words.length * 0.3)),
    3
  );

  const selectedWords = new Set(
    shuffledWords.slice(0, glitchCount).map(word => word.index)
  );

  const symbols = ["#", "%", "/", "=", "+", "░", "∆", "§", "▓"];

  const glitchElements = [];
  const fragment = document.createDocumentFragment();

  let lastIndex = 0;

  words.forEach(word => {
    const start = word.index;
    const end = start + word[0].length;

    if (!selectedWords.has(start)) return;

    fragment.appendChild(
      document.createTextNode(message.slice(lastIndex, start))
    );

    const glitchWord = document.createElement("span");
    glitchWord.className = "npc-machine-glitch-word";
    glitchWord.textContent = word[0];

    glitchElements.push({
      element: glitchWord,
      original: word[0]
    });

    fragment.appendChild(glitchWord);
    lastIndex = end;
  });

  fragment.appendChild(
    document.createTextNode(message.slice(lastIndex))
  );

  textElement.replaceChildren(fragment);

  let frame = 0;
  const totalFrames = 9;

  const applyGlitch = () => {
    glitchElements.forEach(({ element, original }) => {
      const characters = [...original];

      const changedCount = Math.random() > 0.6 ? 2 : 1;
      const positions = new Set();

      while (positions.size < changedCount) {
        positions.add(
          Math.floor(Math.random() * characters.length)
        );
      }

      positions.forEach(position => {
        characters[position] =
          symbols[Math.floor(Math.random() * symbols.length)];
      });

      element.textContent = characters.join("");
      element.classList.add("is-active");
    });
  };

  applyGlitch();

  machineGlitchTimer = window.setInterval(() => {
    frame++;

    if (frame >= totalFrames) {
      window.clearInterval(machineGlitchTimer);
      machineGlitchTimer = null;

      glitchElements.forEach(({ element, original }) => {
        element.textContent = original;
        element.classList.remove("is-active");
      });

      textElement.textContent = message;
      return;
    }

    if (frame % 3 === 0) {
      glitchElements.forEach(({ element, original }) => {
        element.textContent = original;
        element.classList.remove("is-active");
      });
    } else {
      applyGlitch();
    }
  }, 85);
};
/* ---------- DIALOGUE ---------- */
const say = (element, message) => {
  if (!element) return;

  window.clearInterval(dialogue.typingTimer);
  window.clearInterval(machineGlitchTimer);

  machineGlitchTimer = null;

  window.clearTimeout(dialogue.victoryResultTimer);

  dialogue.victoryResultAnimation?.cancel();
  dialogue.victoryResultAnimation = null;

  const textElement = element.querySelector(".txt");
  if (!textElement) return;

  let index = 0;
  let soundCounter = 0;

  const isBoss = dialogue.npc === BOSS;
  const isVictoryDialogue =
    dialogue.afterSequence === "bossVictoryResult";

  const isFinalVictoryLine =
    isVictoryDialogue &&
    dialogue.messageIndex === dialogue.messages.length - 1;

  const isMachineDialogue =
    Boolean(dialogue.isDoneDialogue) && !isBoss;

  if (isVictoryDialogue) {
    document.body.dataset.bossVictoryTyping = "true";

    if (isFinalVictoryLine) {
      document.body.dataset.bossVictoryFinalLine = "true";
    } else {
      delete document.body.dataset.bossVictoryFinalLine;
    }
  }

  dialogue.typing = true;
  textElement.classList.remove("npc-machine-glitch");
  textElement.textContent = "";

  const updateInstruction = () => {
    const instruction = element.querySelector("i");
    if (!instruction) return;

    if (dialogue.bossIntroActive) {
      const lastLine =
        dialogue.bossIntroIndex >= BOSS.introLines.length - 1;

      instruction.textContent = dialogue.typing
        ? "THE CREATOR IS SPEAKING..."
        : lastLine
          ? "E · BEGIN THE BATTLE"
          : "E · CONTINUE";

      return;
    }

    instruction.textContent = dialogue.typing
      ? isVictoryDialogue
        ? "THE CREATOR IS SPEAKING..."
        : "SPEAKING..."
      : isFinalVictoryLine
        ? "THE CREATOR HAS FINISHED SPEAKING..."
        : dialogue.afterSequence === "startQuest"
          ? "E · TAKE THE QUEST"
          : isVictoryDialogue
            ? "E · CONTINUE"
            : dialogue.messageIndex >= dialogue.messages.length - 1
              ? "E · CLOSE"
              : "E · CONTINUE";
  };

  const finishTyping = () => {
    window.clearInterval(dialogue.typingTimer);

    dialogue.typingTimer = null;
    dialogue.typing = false;

    textElement.textContent = message;

    if (isVictoryDialogue) {
      document.body.dataset.bossVictoryTyping = "false";
    }

    if (isMachineDialogue) {
      playMachineGlitch(textElement, message);
    }

    updateInstruction();

    if (isFinalVictoryLine) {
      dialogue.victoryResultTimer = window.setTimeout(() => {
        dialogue.victoryResultTimer = null;

        if (
          dialogue.afterSequence === "bossVictoryResult" &&
          document.body.dataset.bossVictoryDialogue === "true"
        ) {
          endGame(true, true);
        }
      }, 1800);
    }
  };

  if (!message.length) {
    finishTyping();
    return;
  }

  dialogue.typingTimer = window.setInterval(() => {
    const character = message[index];

    textElement.textContent = message.slice(0, ++index);

    if (/[a-z0-9]/i.test(character)) {
      soundCounter++;

      const interval = isBoss ? 3 : 2;

      if (soundCounter % interval === 0) {
        playDialogueBlip(isBoss, character);
      }
    }

    if (index >= message.length) {
      finishTyping();
    }
  }, 35);

  updateInstruction();
};

const openDialogue = (npc, messages, afterSequence = "close") => {
  const element = getElement("dlg");
  if (!element) return;

  element.style.display = "block";
  element.hidden = false;

  dialogue.npc = npc;

  const dialogueLines = Array.isArray(messages) ? messages : [messages];

  dialogue.isDoneDialogue =
    npc !== BOSS &&
    dialogueLines.some(line =>
      line === npc.done ||
      line === npc.lockedDialogue
    );

  dialogue.messages = splitDialoguePages(
    element,
    dialogueLines,
    2
  );

  dialogue.messageIndex = 0;
  dialogue.afterSequence = afterSequence;

  const name = element.querySelector("b");

  if (name) {
    name.textContent = npc.name;
  }

  say(element, dialogue.messages[0]);
};

const advanceNPCDialogue = () => {
  if (!dialogue.npc || dialogue.npc === BOSS) return;

  if (dialogue.typing) return;

  if (dialogue.messageIndex < dialogue.messages.length - 1) {
    dialogue.messageIndex++;

    say(
      getElement("dlg"),
      dialogue.messages[dialogue.messageIndex]
    );

    return;
  }

  const npc = dialogue.npc;
  const action = dialogue.afterSequence;

  closeDialogue(true);

  if (action === "startQuest") {
    startQuest(npc);
    return;
  }

  if (action === "postQuestRemark") {
    const remark = postQuestRemarks[npc.name];

    if (remark) {
      openDialogue(
        { name: "HANK" },
        remark,
        "hankPostQuestRemark"
      );
    }

    return;
  }

  if (action === "hankPostQuestRemark") {
    const rewardItem = pendingQuestRewardReveal;

    pendingQuestRewardReveal = null;

    if (rewardItem) {
      showItemAcquiredToast(rewardItem);
    }
  }
};

const closeDialogue = (force = false) => {
  if (
    !force &&
    (
      dialogue.bossIntroActive ||
      dialogue.afterSequence === "bossVictoryResult" ||
      (dialogue.npc && dialogue.typing)
    )
  ) return;

  if (dialogue.afterSequence === "hankPostQuestRemark") {
    clearItemAcquiredToast();
  }

  window.clearInterval(dialogue.typingTimer);

  dialogue.typingTimer = null;
  dialogue.typing = false;
  dialogue.npc = null;
  dialogue.bossIntroActive = false;
  dialogue.bossIntroIndex = 0;
  dialogue.messages = [];
  dialogue.messageIndex = 0;
  dialogue.afterSequence = "close";

  const element = getElement("dlg");

  if (element) {
    element.style.display = "none";
    element.hidden = true;
  }
};

const openBossIntro = () => {
  dialogue.bossIntroActive = true;
  dialogue.bossIntroIndex = 0;
playBossDialogueSound();
  openDialogue(BOSS, BOSS.introLines[0]);

  const element = getElement("dlg");
  const instruction = element?.querySelector("i");

  if (instruction) {
    instruction.textContent = "THE KING IS SPEAKING...";
  }
};

const advanceBossIntro = () => {
  if (!dialogue.bossIntroActive || dialogue.typing) return;

  const lastLine =
    dialogue.bossIntroIndex >= BOSS.introLines.length - 1;

  if (!lastLine) {
    dialogue.bossIntroIndex++;
  playBossDialogueSound();
    const element = getElement("dlg");

    say(
      element,
      BOSS.introLines[dialogue.bossIntroIndex]
    );

    return;
  }

  dialogue.bossIntroActive = false;
  closeDialogue(true);
  startBossQuest();
};

const getNearestWorldInteractable = () => {
  if (!game.player) return null;

  const playerCenter =
    game.player.x + game.player.width / 2;

  let nearest = null;
  let nearestDistance = Infinity;

  WORLD_INTERACTABLES.forEach(object => {
    const distance = Math.abs(playerCenter - object.x);

    if (
      distance <= object.range &&
      distance < nearestDistance
    ) {
      nearest = object;
      nearestDistance = distance;
    }
  });

  return nearest;
};

const openWorldInteractableDialogue = object => {
  let messages = object.dialogue;

  if (object.id === "roadside-campfire") {
    if (campfireUsed) {
      messages = object.usedDialogue;
    } else if (game.hearts < INITIAL_HEARTS) {
      game.hearts = Math.min(
        INITIAL_HEARTS,
        game.hearts + 1
      );

      campfireUsed = true;
      messages = object.restDialogue;

      showToast("CAMPFIRE REST · +1 HEART");
      updateHUD();
    } else {
      messages = object.fullHealthDialogue;
    }
  }

  openDialogue(
    {
      name: "HANK",
      x: object.x,
      isWorldInteractable: true
    },
    messages,
    "close"
  );
};

const getNearestNPC = () => {
  if (!game.player) return null;

  const playerCenter =
    game.player.x + game.player.width / 2;

  let nearest = null;
  let nearestDistance = 80;

  NPCS.forEach(npc => {
    const distance = Math.abs(playerCenter - npc.x);

    if (distance < nearestDistance) {
      nearest = npc;
      nearestDistance = distance;
    }
  });

  if (game.boss.unlocked && !game.boss.defeated) {
    const distance = Math.abs(playerCenter - BOSS.x);

    if (distance < 115 && distance < nearestDistance) {
      nearest = BOSS;
    }
  }

  return nearest;
};
const interact = () => {
  if (game.mode !== "play") return;

  if (dialogue.bossIntroActive) {
    advanceBossIntro();
    return;
  }

  if (dialogue.npc?.isWorldInteractable) {
    advanceNPCDialogue();
    return;
  }

  if (dialogue.npc?.name === "HANK") {
    advanceNPCDialogue();
    return;
  }

  const npc = getNearestNPC();
  const interactable = getNearestWorldInteractable();

  const playerCenter = game.player
    ? game.player.x + game.player.width / 2
    : 0;

  const npcDistance = npc
    ? Math.abs(playerCenter - npc.x)
    : Infinity;

  const objectDistance = interactable
    ? Math.abs(playerCenter - interactable.x)
    : Infinity;

  const useWorldObject =
    interactable && objectDistance < npcDistance;

  if (npc && dialogue.npc === npc && !useWorldObject) {
    advanceNPCDialogue();
    return;
  }

  if (dialogue.npc) {
    closeDialogue(true);
  }

  if (useWorldObject) {
    openWorldInteractableDialogue(interactable);
    return;
  }

  if (!npc) {
    closeDialogue();
    showToast("There is nobody nearby.");
    return;
  }

  if (npc === BOSS) {
    openBossIntro();
    return;
  }

  const isCompleted =
    npc.state === 2 ||
    completedNPCNames.has(npc.name);

  let action = "close";

  if (
    !isCompleted &&
    (npc.failed || npc.round || hasQuestItem(npc))
  ) {
    action = "startQuest";
  }

  const hasSeenIntro = npcIntroSeen.has(npc.name);
  const messages = getQuestDialogue(npc, hasSeenIntro);

  npcIntroSeen.add(npc.name);

  openDialogue(npc, messages, action);
};

const updateDialogueDistance = () => {
  if (!dialogue.npc || !game.player) return;

  if (dialogue.typing || dialogue.bossIntroActive) return;

  const playerCenter =
    game.player.x + game.player.width / 2;

  if (Math.abs(dialogue.npc.x - playerCenter) > 130) {
    closeDialogue();
  }
};

let feedbackRoundId = "";
let feedbackGuessCount = 0;
let resultRoundId = "";
let resultTimer = null;
let successTimer = null;
let resultOverlay = null;
const renderQuest = () => {
  const npc = game.activeNPC;

  if (!npc || !Round.s) return;

  const who = getElement("qWho");
  const category = getElement("qCategory");
  const clue = getElement("qClue");
  const word = getElement("word");
  const keys = getElement("keys");
  const candy = getElement("qCandy");
  const hintButton = getElement("hintBtn");

  const roundId = `${npc.name}:${Round.s.word}`;
  const guessedLetters = Round.s.guessed || [];

  if (
    roundId !== feedbackRoundId ||
    guessedLetters.length < feedbackGuessCount
  ) {
    clearTimeout(resultTimer);
    resultTimer = null;

    resultOverlay?.remove();
    resultOverlay = null;

    feedbackRoundId = roundId;
    feedbackGuessCount = 0;
    resultRoundId = "";
  }

  const isBoss = npc === BOSS;

  if (who) {
    who.textContent = isBoss
      ? `${BOSS.name} · ${game.boss.hp}/${BOSS.maxHP} HP`
      : npc.goal || npc.name;
  }

  if (category) {
    category.textContent = Round.s.category || npc.cat || "UNKNOWN";
  }

  if (clue) {
    clue.textContent = Round.s.clue || "No clue available.";
  }

  if (isBoss) {
    const hpFill = getElement("bossHPFill");
    const hpText = getElement("bossHPText");
    const timerText = getElement("bossTimerText");

    if (hpFill) {
      hpFill.style.width =
        `${(game.boss.hp / BOSS.maxHP) * 100}%`;
    }

    if (hpText) {
      hpText.textContent =
        `${game.boss.hp} / ${BOSS.maxHP} HP`;
    }

    if (timerText) {
      timerText.textContent =
        `${Math.max(0, game.boss.timeLeft)} SECONDS`;
    }
  }

  if (candy) {
    candy.textContent = game.candies;
  }

  const won = Round.won();
  const lost = Round.lost();

  if (guessedLetters.length > feedbackGuessCount) {
    const letter = guessedLetters[guessedLetters.length - 1];

    const correct = Round.s.word
      .toLowerCase()
      .includes(letter.toLowerCase());

    const correctLines = [
      "Nice one!",
      "Okay, okay, I see you.",
      "Correct! I'm almost impressed.",
      "Yes! Keep going!"
    ];

    const wrongLines = [
      "Wrong! But hey, I got a head.",
      "Nope! That's another piece!",
      "An arm?! Anyone going to help me?",
      "Two arms. I can still wave goodbye!",
      "A leg! This is getting ridiculous."
    ];

    let feedback;

    if (lost) {
      feedback = "Tell my mom I wasn't scared. I was very scared.";
    } else if (correct) {
      feedback = correctLines[
        (guessedLetters.length - 1) % correctLines.length
      ];
    } else {
      feedback = wrongLines[
        Math.min(Round.s.misses - 1, wrongLines.length - 1)
      ];
    }

    const bubble = getElement("bubble");
    const bubbleText = bubble?.querySelector(".txt");

    if (bubble && bubbleText) {
      bubbleText.textContent = feedback;
      bubble.style.display = "block";
    }

    feedbackGuessCount = guessedLetters.length;
  }

  if (word) {
    word.innerHTML = "";

    [...Round.s.word].forEach(letter => {
      const slot = document.createElement("span");
      const guessed = guessedLetters.includes(letter);

      const revealedByBoss =
        isBoss &&
        guessed &&
        Round.s.revealedLetter === letter;

      slot.className =
        `letter-slot${lost && !guessed ? " lost" : ""}`;

      if (revealedByBoss) {
        slot.classList.add("hint-revealed");
      }

      slot.textContent =
        guessed || lost ? letter.toUpperCase() : "";

      word.appendChild(slot);
    });
  }

  if (keys) {
    keys.innerHTML = "";

    ["qwertyuiop", "asdfghjkl", "zxcvbnm"].forEach(row => {
      const rowElement = document.createElement("div");
      rowElement.className = "keyboard-row";

      [...row].forEach(letter => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "keyboard-key";
        button.dataset.letter = letter;
        button.textContent = letter;

        const guessed = guessedLetters.includes(letter);

        button.disabled = guessed || Round.over();

        if (guessed) {
          button.classList.add(
            Round.s.word.includes(letter) ? "hit" : "miss"
          );
        }

        rowElement.appendChild(button);
      });

      keys.appendChild(rowElement);
    });
  }

  if (hintButton) {
    if (isBoss) {
      const hintAvailable = (Round.s.hintsUsed || 0) < 1;

      hintButton.textContent = hintAvailable
        ? "REVEAL ONE LETTER · FREE"
        : "HINT ALREADY USED";

      hintButton.disabled =
        Round.over() ||
        Round.hidden().length <= 1 ||
        !hintAvailable;
    } else {
      const canPay = game.candies >= 5;

      hintButton.textContent = canPay
        ? "Free hint (-15 candies)"
        : "Cheat code (costs 1 try)";

      hintButton.disabled =
        Round.over() ||
        Round.hidden().length <= 1 ||
        (!canPay && Round.triesLeft() <= 1);
    }
  }

  const art = getElement("gameArt");

  const hankState = isBoss
    ? won
      ? "attack"
      : lost
        ? "dead"
        : ""
    : won
      ? "free"
      : lost
        ? "dead"
        : "";

  poseHank(
    art,
    won ? 6 : Round.s.misses,
    won ? "happy" : MOOD[Round.s.misses],
    hankState
  );

  if (lost && game.mode === "quest" && resultRoundId !== roundId) {
    resultRoundId = roundId;

    resultTimer = setTimeout(() => {
      if (
        game.mode !== "quest" ||
        game.activeNPC !== npc
      ) return;

      const quest = getElement("quest");

      if (!quest) return;

      if (game.hearts <= 0) {
        endGame(false);
        return;
      }

      if (resultOverlay) return;

      const overlay = document.createElement("div");
      overlay.className = "hangman-result-overlay";

      const panel = document.createElement("div");
      panel.className = "hangman-result";

      const title = document.createElement("h2");
      title.textContent = won ? "HANK IS FREE!" : "GAME OVER";

      const message = document.createElement("p");
      message.textContent = won
        ? (npc.free || "You successfully freed Hank!")
        : "Oh no! Hank ran out of luck. Better luck next time!";

      const actions = document.createElement("div");
      actions.className = "hangman-result-actions";

      if (game.hearts <= 0) {
        const retryButton = document.createElement("button");

        retryButton.type = "button";
        retryButton.textContent = "Retry Game";

        retryButton.addEventListener("click", () => {
          clearQuestResult();
          startNewGame();
        });

        actions.appendChild(retryButton);
      } else {
        const townButton = document.createElement("button");

        townButton.type = "button";
        townButton.textContent = "Return to Town";

        townButton.addEventListener("click", () => {
          closeQuest();
        });

        actions.appendChild(townButton);
      }

      panel.append(title, message, actions);
      overlay.appendChild(panel);
      quest.appendChild(overlay);

      resultOverlay = overlay;
    }, 1300);
  }
};
const completeQuest = () => {
  const npc = game.activeNPC;

  if (!npc || !Round.s) return;

  const points = calculateQuestScore(
    Round.triesLeft(),
    Round.wordStreak
  );

  const requiredRounds = getRequiredRounds(npc);

  const npcQuestComplete = advanceNPCChallenge(npc);

  console.log(
    `[QUEST PROGRESS] ${npc.name}: ${npc.roundsCompleted}/${requiredRounds}`,
    "Complete:",
    npcQuestComplete,
    "Word streak:",
    Round.wordStreak
  );

  game.score += points;

  clearTimeout(successTimer);
  successTimer = null;

  if (!npcQuestComplete) {
    npc.failed = false;
    npc.round = null;

    clearQuestResult();

    npc.round = Round.make(npc);
    Round.s = npc.round;

    game.activeNPC = npc;
    game.mode = "quest";

    setInputMode("guess");

    showToast(
      `${npc.name}: Challenge ${npc.roundsCompleted}/${requiredRounds} complete! Get ready for the next one!`
    );

    renderQuest();
    updateHUD();

    return;
  }

  npc.ft = performance.now() / 1000;

  completeNPCQuest(npc);
  playQuestComplete();
  completedNPCNames.add(npc.name);

  const rewardItem = grantQuestItem(npc.rewardItem);

  pendingQuestRewardReveal = rewardItem;

  const allQuestsDone = areAllQuestsComplete();

  if (allQuestsDone) {
    game.boss.unlocked = true;
  }

  game.keys++;
  game.completed++;
  game.candies += 5;

  playQuestCompleteSound();

  burst(
    npc.x + (npc.bx || 40),
    npc.by || GROUND_Y - 35,
    "#ff6f9c",
    24
  );

  npc.round = null;
  npc.failed = false;

  clearQuestResult();

  Round.s = null;
  game.activeNPC = null;
  game.mode = "play";

  setInputMode("world");

  resumeGameMusic();

  renderInventoryHUD();

  showScreen(null);
  updateHUD();

  window.setTimeout(() => {
    if (game.mode === "play") {
      openDialogue(
        npc,
        npc.done || "Thank you for helping me!",
        "postQuestRemark"
      );
    }
  }, 300);

  if (allQuestsDone) {
    window.setTimeout(() => {
      if (!game.boss.unlocked || game.boss.defeated) return;

      showBossUnlockedToast();

      window.setTimeout(() => {
        const showBossDialogue = () => {
          if (!game.boss.unlocked || game.boss.defeated) return;

          if (game.mode !== "play" || dialogue.npc) {
            window.setTimeout(showBossDialogue, 500);
            return;
          }

          openDialogue(
            BOSS,
            [
              "Hmm...? Someone's been busy...",
              "I can feel your presence, little adventurer."
            ],
            "postQuestRemark"
          );

          const showPlayerReaction = () => {
            if (!game.boss.unlocked || game.boss.defeated) return;

            if (game.mode !== "play" || dialogue.npc) {
              window.setTimeout(showPlayerReaction, 500);
              return;
            }

            openDialogue(
              game.player,
              [
                "What was that...?",
                "That sounded like it came from somewhere beyond the town..."
              ],
              "postQuestRemark"
            );
          };

          window.setTimeout(showPlayerReaction, 500);
        };

        showBossDialogue();
      }, 6000);
    }, 2300);
  }
};
const clearQuestResult = () => {
  if (resultTimer !== null) {
    clearTimeout(resultTimer);
    resultTimer = null;
  }

  if (successTimer !== null) {
    clearTimeout(successTimer);
    successTimer = null;
  }

  resultOverlay?.remove();
  resultOverlay = null;

  feedbackRoundId = "";
  feedbackGuessCount = 0;
  resultRoundId = "";

  const bubble = getElement("bubble");

  if (bubble) {
    bubble.style.display = "none";

    const text = bubble.querySelector(".txt");
    if (text) text.textContent = "";
  }
};

const startQuest = (npc, fresh = false) => {
  if (
    completedNPCNames.has(npc.name) ||
    !hasQuestItem(npc)
  ) {
    return;
  }
  if (npc.state === 2) {
    openDialogue(npc, npc.done);
    return;
  }

  clearQuestResult();
  closeDialogue();

  if (fresh || !npc.round) {
    npc.round = Round.make(npc);
  }

  game.activeNPC = npc;
  Round.s = npc.round;
  npc.failed = false;
  game.mode = "quest";

  setInputMode("guess");
  startQuestMusic();


  const art = getElement("gameArt");

  if (art) {
const bossDisplay = getElement("bossDisplay");

if (bossDisplay) {
  bossDisplay.hidden = true;
  bossDisplay.innerHTML = "";
}

getElement("gameStage")?.classList.remove("boss-fight-layout");
getElement("quest")?.classList.remove("boss-mode-quest");
art.innerHTML = hankSVG();
    poseHank(
      art,
      0,
      MOOD[0]
    );
  }

  showScreen("quest");
  renderQuest();
};

const closeQuest = () => {
  if (game.mode !== "quest") return;

  const npc = game.activeNPC;

  if (npc && Round.s && Round.lost()) {
    npc.round = null;
  }

  clearQuestResult();

  game.mode = "play";
  setInputMode("world");

  game.activeNPC = null;
  Round.s = null;

  resumeGameMusic();

  showScreen(null);
  updateHUD();

  if (game.hearts <= 0) {
    endGame(false);
  }
};


const failQuest = () => {
  const npc = game.activeNPC;

  if (!npc || npc.failed) return;

  npc.failed = true;

  game.hearts = Math.max(0, game.hearts - 1);

  failNPCQuest(npc);
  playGameOverSound();

  showToast(npc.fail || "You ran out of tries!");

  updateHUD();
};


let streakDisplayTimer = null;

const renderStreakHUD = streak => {
  const hud = getElement("streakHUD");
  const bonusDisplay = getElement("streakBonus");

  if (!hud || !bonusDisplay) return;

  clearTimeout(streakDisplayTimer);

  const bonus =
    streak >= 8 ? 100 :
    streak >= 5 ? 50 :
    streak >= 3 ? 25 : 0;

  if (bonus <= 0) {
    hud.hidden = true;
    hud.classList.remove(
      "is-bonus",
      "is-pop",
      "is-milestone"
    );
    return;
  }

  bonusDisplay.textContent = `+${bonus} BONUS`;

  hud.hidden = false;

  hud.classList.remove(
    "is-bonus",
    "is-pop",
    "is-milestone"
  );

  void hud.offsetWidth;

  hud.classList.add("is-bonus", "is-pop");

  if ([3, 5, 8].includes(streak)) {
    hud.classList.add("is-milestone");
  }

  streakDisplayTimer = window.setTimeout(() => {
    hud.hidden = true;
    hud.classList.remove(
      "is-pop",
      "is-milestone"
    );
  }, 1800);
};

const handleGuess = letter => {
  unlockAudio();

  const isBoss = game.mode === "boss";

  if (
    (game.mode !== "quest" && !isBoss) ||
    !Round.s ||
    Round.over()
  ) return;

  if (!/^[a-z]$/i.test(letter)) return;

  const result = Round.guess(letter.toLowerCase());

  if (result === "repeat") return;

  if (result === "hit") {
    playCorrectSound();
  } else {
    playWrongSound();
  }

  if (Round.won()) {
    renderQuest();

    if (!isBoss) {
      const wordStreak = Round.recordWordComplete();
      renderStreakHUD(wordStreak);
    }

    clearTimeout(successTimer);

    const winningRound = Round.s;
    const winningNPC = game.activeNPC;

    successTimer = window.setTimeout(() => {
      successTimer = null;

      if (
        Round.s !== winningRound ||
        !Round.won()
      ) return;

      if (
        isBoss &&
        game.mode === "boss" &&
        game.boss.active
      ) {
        bossRoundWon();
        return;
      }

      if (
        game.mode === "quest" &&
        game.activeNPC === winningNPC &&
        winningNPC
      ) {
        completeQuest();
      }
    }, isBoss ? 1200 : 2500);

    return;
  }

  if (Round.lost()) {
    renderQuest();

    if (isBoss) {
      bossTimeout();
    } else {
      Round.resetWordStreak();
      renderStreakHUD(0);
      failQuest();
    }

    return;
  }

  renderQuest();
};

const useHint = () => {
  const isBoss = game.mode === "boss";

  if (
    (game.mode !== "quest" && !isBoss) ||
    !Round.s
  ) return;

  if (isBoss) {
  if ((Round.s.hintsUsed || 0) >= 1) {
       showToast("You already used your free hint!");
       playBossHintSound();
      return;
    }

    const letter = Round.hint(true);

    if (!letter) return;
      Round.s.hintsUsed++;
      Round.s.revealedLetter = letter;


  showToast("THE HANGMAN KING REVEALED A LETTER!");

    renderQuest();

    if (Round.won()) {
      bossRoundWon();
    } else if (game.boss.timeLeft <= 0) {
      bossTimeout();
    }

    return;
  }

  const canPay = game.candies >= 15;
  const letter = Round.hint(canPay);

  if (!letter) {
    showToast("No hint available!");
    return;
  }

  if (canPay) {
    game.candies -= 15;
  } else {
    playWrongSound();
  }

  renderQuest();
  updateHUD();

  if (Round.won()) {
    completeQuest();
  } else if (Round.lost()) {
    failQuest();
  }
};


/* ---------- GAME FLOW ---------- */
const showNameEntry = () => {
  closeDialogue(true);

  game.mode = "name";
  game.playerName = "";

  const input = getElement("playerNameInput");
  const error = getElement("nameError");

  if (input) input.value = "";
  if (error) error.textContent = "";

  showScreen("name");

  window.setTimeout(() => input?.focus(), 100);
};
const confirmPlayerName = () => {
  const input = getElement("playerNameInput");
  const error = getElement("nameError");

  const name = input?.value
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .slice(0, 16);

  if (!name) {
    if (error) error.textContent = "PLEASE ENTER YOUR NAME!";
    return;
  }

  game.playerName = name;

  localStorage.setItem("hangmanPlayerName", name);

  startTutorial();
};

function setTutorialPage(page) {
    const pages = document.querySelectorAll(
        "#tut [data-tutorial-page]"
    );

    pages.forEach((element, index) => {
        element.hidden = index !== page;
    });
}

function setupTutorialNavigation() {
    const tutorial = getElement("tut");

    if (!tutorial || tutorial.dataset.navigationReady) return;

    tutorial.dataset.navigationReady = "true";

    tutorial.addEventListener("click", event => {
        const button = event.target.closest("[data-tutorial-nav]");

        if (!button) return;

        if (button.dataset.tutorialNav === "next") {
            setTutorialPage(1);
        }

        if (button.dataset.tutorialNav === "previous") {
            setTutorialPage(0);
        }
    });
}

const startTutorial = () => {
    game.mode = "tutorial";

    setupTutorialNavigation();
    setTutorialPage(0);

    showScreen("tut");
};

let openingTransitionTimers = [];
let openingTransitionOverlay = null;
let openingLocationToast = null;

const clearOpeningTransition = () => {
  openingTransitionTimers.forEach(timer => {
    window.clearTimeout(timer);
  });

  openingTransitionTimers = [];

  if (openingTransitionOverlay) {
    openingTransitionOverlay.remove();
    openingTransitionOverlay = null;
  }

  if (openingLocationToast) {
    openingLocationToast.remove();
    openingLocationToast = null;
  }

  const canvas = document.querySelector("canvas");

  if (canvas) {
    canvas.classList.remove("opening-screen-shake");
  }

  delete document.body.dataset.introDialogue;
  delete document.body.dataset.introDialogueReady;
};

const showLocationToast = locationName => {
  const toast = document.createElement("div");

  toast.className = "location-reveal-toast";
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");

  const eyebrow = document.createElement("span");
  eyebrow.className = "location-reveal-eyebrow";
  eyebrow.textContent = "NEW LOCATION";

  const title = document.createElement("strong");
  title.className = "location-reveal-title";
  title.textContent = locationName;

  const line = document.createElement("span");
  line.className = "location-reveal-line";

  toast.append(eyebrow, title, line);
  document.body.appendChild(toast);

  openingLocationToast = toast;

  window.requestAnimationFrame(() => {
    if (openingLocationToast === toast) {
      toast.classList.add("is-visible");
    }
  });

  openingTransitionTimers.push(
    window.setTimeout(() => {
      toast.classList.remove("is-visible");
      toast.classList.add("is-leaving");
    }, 1450)
  );

  openingTransitionTimers.push(
    window.setTimeout(() => {
      if (openingLocationToast === toast) {
        toast.remove();
        openingLocationToast = null;
      }
    }, 1950)
  );
};

const startOpeningSequence = () => {
  clearOpeningTransition();

  const canvas = document.querySelector("canvas");

  const overlay = document.createElement("div");
  overlay.className = "opening-transition";

  document.body.appendChild(overlay);

  openingTransitionOverlay = overlay;

  document.body.dataset.introDialogue = "true";

  openingTransitionTimers.push(
    window.setTimeout(() => {
      overlay.classList.add("is-flashing");

      if (canvas) {
        canvas.classList.remove("opening-screen-shake");
        canvas.classList.add("opening-screen-shake");
      }
    }, 260)
  );

  openingTransitionTimers.push(
    window.setTimeout(() => {
      overlay.classList.add("is-revealing");
    }, 490)
  );

  openingTransitionTimers.push(
    window.setTimeout(() => {
      if (openingTransitionOverlay === overlay) {
        overlay.remove();
        openingTransitionOverlay = null;
      }

      if (canvas) {
        canvas.classList.remove("opening-screen-shake");
      }

      openingTransitionTimers = [];

      openDialogue(
        { name: "HANK" },
        [
          "Huh...? Where am I? This isn't the path I was following...",
          "I was walking through the woods when I spotted a faint light.",
          "I followed it... and somehow ended up here.",
          "I don't remember seeing a town anywhere around here.",
          "Strange. I've heard stories about places that appear out of nowhere, but I never believed them.",
          "Well, I'm lost now. Guess I'd better find someone who can point me in the right direction."
        ],
        "showLocation"
      );

      document.body.dataset.introDialogueReady = "true";
    }, 2400)
  );
};

const startNewGame = () => {
  clearOpeningTransition();
  window.clearTimeout(questFinishTimer);

  document.body.classList.remove("boss-fight-active");

  // Randomize NPC positions before starting the new game.
  // randomizeNPCPositions();

  initializeProgression();

  game.player = createPlayer();
  game.player.vx = 0;
  game.player.vy = 0;

  game.coinPickups = createCoins();

  game.score = INITIAL_SCORE;
  game.candies = 0;
  game.keys = 0;
  game.hearts = INITIAL_HEARTS;
  game.completed = 0;
  game.elapsedTime = 0;
  game.activeNPC = null;
  game.inventory = [];

  clearInterval(game.boss.timer);

  game.boss.unlocked = false;
  game.boss.hp = BOSS.maxHP;
  game.boss.round = null;
  game.boss.timeLeft = BOSS.timeLimit;
  game.boss.timer = null;
  game.boss.active = false;
  game.boss.defeated = false;
  game.boss.revealed = false;
  game.boss.revealStartedAt = null;
  game.boss.revealCutsceneActive = false;
  game.boss.cameraPanFrom = null;
  game.boss.landingSoundPlayed = false;
  game.boss.cameraPanTarget = null;

  stopBossMusic();
  startGameMusic();

  npcIntroSeen.clear();
  completedNPCNames.clear();
  pendingQuestRewardReveal = null;
clearItemAcquiredToast();
Round.resetWordStreak();
clearTimeout(streakDisplayTimer);
renderStreakHUD(0);

  game.mode = "play";

  renderInventoryHUD();
  setInputMode("world");

  Round.s = null;

  closeDialogue();
  showScreen(null);

  setVisible("hud", true);
  setVisible("hud2", true);
  setVisible("pauseBtn", true);

  updateCamera(game.player);
  updateHUD();

  startOpeningSequence();
  
};

const pauseGame = () => {
  if (game.mode === "play") {
    closeDialogue();
    game.mode = "pause";
    showScreen("pause");
  } else if (game.mode === "pause") {
    game.mode = "play";
    showScreen(null);
  }
};
const endGame = (victory, showResultAfterDialogue = false) => {
  if (game.mode === "end" || game.mode === "credits") return;

  if (victory && !showResultAfterDialogue) {
    if (game.boss.victorySequenceStarted) return;

    game.boss.victorySequenceStarted = true;
    document.body.dataset.bossVictoryDialogue = "true";

    game.boss.victoryElapsedTime = game.elapsedTime;

    document.body.classList.remove("boss-fight-active");

    clearInterval(game.boss.timer);
    game.boss.timer = null;
    game.boss.active = false;

    stopBossMusic();

    game.mode = "play";

    const showVictoryDialogue = () => {
      showScreen("game");

      openDialogue(
        BOSS,
      [
  "You're a good kid, Hank. Don't ever lose that.",
  "Keep helping others, even when it's not easy.",
  "But don't forget about yourself along the way.",
  "You don't always have to be the one saving everyone.",
  "It's okay to rest, ask for help, and take care of yourself too.",
  "After all, you matter just as much as the people you help."
],
        "bossVictoryResult"
      );
    };

    const questPanel = getElement("quest");

    if (
      questPanel &&
      questPanel.getClientRects().length > 0 &&
      typeof questPanel.animate === "function"
    ) {
      const panelTransition = questPanel.animate(
        [
          {
            opacity: 1,
            transform: "translateY(0) scale(1)",
            filter: "blur(0px)"
          },
          {
            opacity: 0.9,
            transform: "translateY(3px) scale(0.995)",
            filter: "blur(0px)",
            offset: 0.35
          },
          {
            opacity: 0,
            transform: "translateY(12px) scale(0.975)",
            filter: "blur(2px)"
          }
        ],
        {
          duration: 1500,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "forwards"
        }
      );

      panelTransition.onfinish = () => {
        panelTransition.cancel();
        showVictoryDialogue();
      };
    } else {
      showVictoryDialogue();
    }

    return;
  }

  document.body.classList.remove("boss-fight-active");

  game.mode = "end";

  delete document.body.dataset.bossVictoryDialogue;

  clearInterval(game.boss.timer);
  game.boss.timer = null;
  game.boss.active = false;

  if (victory) {
    game.boss.defeated = true;
  }

  stopBossMusic();

  closeDialogue(true);

  if (victory && Number.isFinite(game.boss.victoryElapsedTime)) {
    game.elapsedTime = game.boss.victoryElapsedTime;
  }

  const levelScore = game.score + game.candies * 10;

  const timeBonus = Math.max(
    0,
    Math.round((900 - game.elapsedTime * 3) / 5) * 5
  );

  const stars = victory
    ? game.hearts >= 3 ? 3
      : game.hearts === 2 ? 2 : 1
    : 0;

  const starBonus = stars * 140;

  const total = victory
    ? levelScore + timeBonus + starBonus
    : levelScore;

  game.score = total;

  submitLeaderboardScore(
    game.playerName || "Player",
    total
  ).catch(error => {
    console.error("Leaderboard save failed:", error);
  });

  if (total > game.bestScore) {
    saveBestScore(total);
    game.bestScore = total;
  }

  const seconds = Math.floor(game.elapsedTime);

  const formattedTime =
    `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;

  const end = getElement("end");

  if (!end) return;

  const starHTML = [0, 1, 2].map(index => `
    <span class="result-star ${index < stars ? "on" : ""}">★</span>
  `).join("");

  end.innerHTML = `
    <div class="result-card">

      <div class="result-ribbon">
        <span>${victory ? "★ TOWN SAVED ★" : "GAME OVER"}</span>
        <span>${victory ? "VICTORY!" : "TRY AGAIN"}</span>
      </div>

      <h2>${victory ? "YOU SAVED THE TOWN!" : "HANK'S LAST STAND"}</h2>

      <div class="result-star-container">
        ${starHTML}
      </div>

      <div class="result-stats">

        <div>
          <span>FINAL SCORE</span>
          <b id="resultScore">${pad(total, 6)}</b>
        </div>

        <div>
          <span>CANDIES COLLECTED</span>
          <b id="resultCoins">${game.candies}</b>
        </div>

        <div>
          <span>TIME</span>
          <b id="resultTime">${formattedTime}</b>
        </div>

        <div>
          <span>QUESTS COMPLETED</span>
          <b>${game.completed}/8</b>
        </div>

        <div>
          <span>HEARTS REMAINING</span>
          <b>${game.hearts}</b>
        </div>

        ${victory ? `
          <div>
            <span>TIME BONUS</span>
            <b>+${timeBonus}</b>
          </div>

          <div>
            <span>STAR BONUS</span>
            <b>+${starBonus}</b>
          </div>
        ` : ""}

      </div>

      <div class="result-buttons">
        ${victory ? `
          <button
            class="result-button"
            type="button"
            id="resultContinue"
          >
            CONTINUE →
          </button>
        ` : `
          <button
            class="result-button"
            type="button"
            id="resultRetry"
          >
            TRY AGAIN
          </button>

          <button
            class="result-button result-menu-button"
            type="button"
            id="resultMenu"
          >
            MAIN MENU
          </button>
        `}
      </div>

    </div>
  `;

  if (victory) {
    getElement("resultContinue").addEventListener(
      "click",
      startCredits
    );
  } else {
    getElement("resultRetry").addEventListener(
      "click",
      startNewGame
    );

    getElement("resultMenu").addEventListener(
      "click",
      showMenu
    );
  }

  showScreen("end");

  if (victory) {
    playQuestComplete();
  } else {
    playGameOverSound();
  }

  stopGameMusic();
  stopBossMusic();
};
const returnToCreditsMenu = () => {
  if (game.mode !== "credits") return;

  if (creditsWatchFrame !== null) {
    cancelAnimationFrame(creditsWatchFrame);
    creditsWatchFrame = null;
  }

  closeDialogue(true);

  game.mode = "menu";
  game.activeNPC = null;
  Round.s = null;

  showScreen("menu");

  setVisible("hud", false);
  setVisible("hud2", false);
  setVisible("pauseBtn", false);

  const bestText = getElement("bestTxt");

  if (bestText) {
    bestText.textContent = pad(game.bestScore, 6);
  }
};

let creditsWatchFrame = null;
const startCredits = () => {
  if (game.mode !== "end" || !game.boss.defeated) return;
  startGameMusic();

  const roll = getElement("creditsRoll");
  const finale = getElement("creditsFinale");
  const skipButton = getElement("creditsSkip");
  const menuButton = getElement("creditsMenu");

  if (!roll || !finale || !skipButton || !menuButton) {
    console.error("Credits screen elements are missing.");
    return;
  }

  if (creditsWatchFrame !== null) {
    cancelAnimationFrame(creditsWatchFrame);
    creditsWatchFrame = null;
  }

  closeDialogue(true);

  game.mode = "credits";

  stopBossMusic();

  setVisible("hud", false);
  setVisible("hud2", false);
  setVisible("pauseBtn", false);

  showScreen("credits");

  roll.hidden = false;
  finale.hidden = true;
  skipButton.hidden = false;

  skipButton.onclick = finishCredits;

  menuButton.onclick = () => {
    if (game.mode !== "credits") return;
    showMenu();
  };

  roll.onanimationend = event => {
    if (
      event.target === roll &&
      event.animationName === "credits-scroll"
    ) {
      finishCredits();
    }
  };

  roll.style.animation = "none";
  void roll.offsetHeight;
  roll.style.animation = "";

  const checkCreditsEnd = () => {
    if (game.mode !== "credits" || roll.hidden) {
      creditsWatchFrame = null;
      return;
    }

    const lastSection = roll.querySelector(".credits-ending");

    if (
      lastSection &&
      lastSection.getBoundingClientRect().bottom <= 0
    ) {
      finishCredits();
      return;
    }

    creditsWatchFrame = requestAnimationFrame(checkCreditsEnd);
  };

  creditsWatchFrame = requestAnimationFrame(checkCreditsEnd);
};
const finishCredits = () => {
  if (game.mode !== "credits") return;
  stopGameMusic();

  if (creditsWatchFrame !== null) {
    cancelAnimationFrame(creditsWatchFrame);
    creditsWatchFrame = null;
  }

  const roll = getElement("creditsRoll");
  const finale = getElement("creditsFinale");
  const skipButton = getElement("creditsSkip");

  if (roll) {
    roll.hidden = true;
    roll.onanimationend = null;
  }

  if (skipButton) {
    skipButton.hidden = true;
  }

  if (finale) {
    finale.hidden = false;
  }
};

const isBossVictoryDialogueActive = () => {
  return document.body.dataset.bossVictoryDialogue === "true";
};
const isIntroDialogueActive = () => {
  return document.body.dataset.introDialogue === "true";
};

const finishIntroDialogue = () => {
  closeDialogue(true);

  delete document.body.dataset.introDialogue;
  delete document.body.dataset.introDialogueReady;

  setVisible("pauseBtn", true);

  showLocationToast("UNKNOWN TOWN");
};

const advanceIntroDialogue = () => {
  if (!isIntroDialogueActive()) return;

  if (document.body.dataset.introDialogueReady !== "true") {
    return;
  }

  const element = getElement("dlg");

  if (!element || element.hidden) {
    finishIntroDialogue();
    return;
  }

  if (dialogue.typing) {
    return;
  }

  if (dialogue.messageIndex < dialogue.messages.length - 1) {
    dialogue.messageIndex++;

    say(
      element,
      dialogue.messages[dialogue.messageIndex]
    );

    return;
  }

  finishIntroDialogue();
};
const handleAction = action => {
  if (document.body.dataset.bossVictoryDialogue === "true") {
    if (action !== "interact") return;

    if (dialogue.typing) return;

    if (
      document.body.dataset.bossVictoryFinalLine === "true"
    ) {
      return;
    }

    const element = getElement("dlg");

    if (!element || element.hidden) return;

    if (dialogue.messageIndex < dialogue.messages.length - 1) {
      dialogue.messageIndex++;

      say(
        element,
        dialogue.messages[dialogue.messageIndex]
      );
    }

    return;
  }

  if (game.mode === "credits") {
    if (action === "skipCredits") {
      finishCredits();
    }

    if (action === "creditsMenu") {
      returnToCreditsMenu();
    }

    return;
  }

  if (
    action === "escape" &&
    (
      game.mode === "boss" ||
      game.boss.active ||
      game.activeNPC === BOSS
    )
  ) {
    return;
  }

  unlockAudio();

  if (isIntroDialogueActive()) {
    if (action === "interact") {
      advanceIntroDialogue();
    }

    return;
  }

  if (action === "interact") {
    const element = getElement("dlg");

    if (
      element &&
      !element.hidden &&
      Array.isArray(dialogue.messages) &&
      dialogue.messages.length > 0
    ) {
      if (dialogue.bossIntroActive) {
        advanceBossIntro();
        return;
      }

      if (dialogue.npc === BOSS) {
        if (dialogue.typing) return;

        if (dialogue.messageIndex < dialogue.messages.length - 1) {
          dialogue.messageIndex++;

          say(
            element,
            dialogue.messages[dialogue.messageIndex]
          );
        } else {
          closeDialogue(true);
        }

        return;
      }

      advanceNPCDialogue();
      return;
    }
  }

  switch (action) {
    case "start":
      showNameEntry();
      break;

    case "nameContinue":
      confirmPlayerName();
      break;

    case "nameBack":
      showMenu();
      break;

    case "go":
    case "retry":
      startNewGame();
      break;

    case "interact":
      interact();
      break;

    case "leaderboard":
      showLeaderboard();
      break;

    case "leaderboardBack":
      showMenu();
      break;

    case "leaderboardExport":
      downloadLeaderboard();
      break;

    case "skipCredits":
      finishCredits();
      break;

    case "creditsMenu":
      showMenu();
      break;

    case "later":
      if (game.mode === "quest" && Round.s && !Round.over()) {
        closeQuest();
      } else {
        closeDialogue();
      }
      break;

    case "pause":
      pauseGame();
      break;

    case "resume":
      if (game.mode === "pause") {
        game.mode = "play";
        showScreen(null);
      }
      break;

    case "escape":
      if (dialogue.npc) {
        closeDialogue();
      } else if (game.mode === "quest") {
        closeQuest();
      } else if (
        game.mode === "pause" ||
        game.mode === "play"
      ) {
        return;
      } else {
        showMenu();
      }
      break;

    case "back":
    case "quit":
      showMenu();
      break;

    case "settings":
      game.mode = "settings";
      showScreen("set");
      break;

    case "tsound":
      setSoundEnabled(true);
      showToast("SOUND IS ALWAYS ON!");
      break;

    case "tscan":
      game.settings.scan = !game.settings.scan;

      document.body.classList.toggle(
        "noscan",
        !game.settings.scan
      );

      saveSettings(game.settings);
      break;

    case "tcalm":
      game.settings.calm = !game.settings.calm;

      document.body.classList.toggle(
        "calm",
        game.settings.calm
      );

      saveSettings(game.settings);
      break;

    case "hint":
      useHint();
      break;

    case "next":
      startNewGame();
      break;
  }
};
/* ---------- UPDATE AND DRAW ---------- */
const updateGame = deltaTime => {
  const activeGameplay =
    game.mode === "play" ||
    game.mode === "quest" ||
    game.mode === "boss";

  if (!activeGameplay || !game.player) return;

  const isRoundTransition =
    (game.mode === "quest" || game.mode === "boss") &&
    Round.s &&
    Round.over();

  if (
    dialogue.npc ||
    dialogue.bossIntroActive ||
    isIntroDialogueActive() ||
    game.boss.revealCutsceneActive ||
    isRoundTransition ||
    resultOverlay
  ) {
    updateFX(deltaTime);
    return;
  }

  game.elapsedTime += deltaTime / 1000;

  if (game.mode === "play") {
    updatePlayer(
      game.player,
      inputState,
      deltaTime,
      game.coinPickups,
      () => {
        game.candies++;
        playCoinSound();
        updateHUD();
      }
    );

    updateCamera(game.player);
    updateDialogueDistance();
  }

  updateFX(deltaTime);
  updateHUD();
};
const renderGame = time => {
  const initialBossScreenX = BOSS.x - camera.x;

  const bossVisible =
    game.boss.unlocked &&
    !game.boss.defeated &&
    initialBossScreenX > 80 &&
    initialBossScreenX < CANVAS_WIDTH - 80;

  if (bossVisible && !game.boss.revealed) {
    game.boss.revealed = true;
    game.boss.revealStartedAt = time;
    game.boss.revealCutsceneActive = true;
    game.boss.landingSoundPlayed = false;

    playBossEntranceSound();

    game.boss.cameraPanFrom = camera.x;

    const maxCameraX = Math.max(
      0,
      WORLD_WIDTH - CANVAS_WIDTH
    );

    game.boss.cameraPanTarget = Math.max(
      0,
      Math.min(
        maxCameraX,
        BOSS.x - CANVAS_WIDTH * 0.62
      )
    );
  }

  const revealElapsed =
    game.boss.revealStartedAt === null
      ? 0
      : Math.max(0, time - game.boss.revealStartedAt);

  if (
    game.boss.revealed &&
    game.boss.cameraPanFrom !== null &&
    revealElapsed < 2800 &&
    !game.boss.landingSoundPlayed
  ) {
    const progress = Math.min(1, revealElapsed / 1300);
    const eased = progress * progress * (3 - 2 * progress);

    game.boss.landingSoundPlayed = true;
    playBossLandSound();

    camera.x =
      game.boss.cameraPanFrom +
      (game.boss.cameraPanTarget - game.boss.cameraPanFrom) * eased;
  }

  if (game.boss.revealed && revealElapsed >= 2800) {
    game.boss.revealCutsceneActive = false;
  }

  const bossEntryProgress = game.boss.revealed
    ? Math.min(1, revealElapsed / 1500)
    : 0;

  const bossAwakening =
    game.boss.revealed && !game.boss.defeated
      ? Math.min(1, revealElapsed / 1800)
      : 0;

  drawEnvironment({
    coins: game.coinPickups,
    time: time / 1000,
    bossAwakening,
    playerX: game.player
      ? game.player.x + game.player.width / 2
      : null,
    campfireUsed,
    interactionsEnabled:
      game.mode === "play" && !dialogue.npc
  });

  drawCaptives(time / 1000);

  drawNPCs(
    game.player,
    game.mode,
    Boolean(dialogue.npc),
    game.boss.unlocked,
    game.boss.defeated,
    bossEntryProgress,
    dialogue.npc === BOSS && dialogue.typing
  );

  if (game.player) {
    drawPlayer(
      game.player,
      dialogue.typing && dialogue.npc?.name === "HANK"
    );
  }

  drawFX();
};
const gameLoop = time => {
  animationFrame = requestAnimationFrame(gameLoop);

  const deltaTime = previousTime
    ? Math.min(time - previousTime, 50)
    : 16;

  previousTime = time;

  if (game.mode !== "pause") {
    updateGame(deltaTime);
  }

  renderGame(time);
};


const connectCustomizationEvents = () => {
  document.addEventListener("click", event => {
    const openButton = event.target.closest(
      "#menuCustomizeButton"
    );

    if (openButton) {
      event.preventDefault();
      openCustomize();
      return;
    }

    const doneButton = event.target.closest(
      "#customizeDoneButton"
    );

    if (doneButton) {
      event.preventDefault();
      closeCustomize();
    }
  });

  document.addEventListener("change", event => {
    if (
      event.target.matches("[data-player-appearance]")
    ) {
      savePlayerAppearance();
    }
  });
};
/* ---------- EVENT CONNECTION ---------- */
const connectEvents = () => {
  let controlsReturnFocus = null;

  const closeControlsModal = () => {
    const modal = getElement("pauseControlsModal");

    if (!modal || modal.hidden) return;

    modal.hidden = true;

    getElement("pauseControlsToggle")?.setAttribute(
      "aria-expanded",
      "false"
    );

    getElement("menuControlsButton")?.setAttribute(
      "aria-expanded",
      "false"
    );

    const returnFocus = controlsReturnFocus;
    controlsReturnFocus = null;

    if (returnFocus?.isConnected) {
      returnFocus.focus();
    }
  };

  const openControlsModal = trigger => {
    const modal = getElement("pauseControlsModal");

    if (!modal || !modal.hidden) return;

    controlsReturnFocus = trigger || document.activeElement;

    modal.hidden = false;

    trigger?.setAttribute("aria-expanded", "true");

    getElement("pauseControlsClose")?.focus();
  };

  window.addEventListener("keydown", event => {
    const modal = getElement("pauseControlsModal");

    if (
      event.key === "Escape" &&
      modal &&
      !modal.hidden
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();
      closeControlsModal();
    }
  }, true);

  document.addEventListener("gameaction", event => {
    handleAction(event.detail.action);
  });

  document.addEventListener("gameletter", event => {
    handleGuess(event.detail.letter);
  });

  document.addEventListener("keydown", event => {
    if (
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      event.defaultPrevented
    ) return;

    const target = event.target;

    if (
      target?.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName)
    ) return;

    const controlsModal = getElement("pauseControlsModal");

    if (controlsModal && !controlsModal.hidden) return;

    if (event.code === "KeyP" && !event.repeat) {
      if (
        dialogue.npc ||
        dialogue.bossIntroActive ||
        isIntroDialogueActive()
      ) return;

      if (game.mode === "play") {
        event.preventDefault();
        event.stopImmediatePropagation();
        handleAction("pause");
        return;
      }

      if (game.mode === "pause") {
        event.preventDefault();
        event.stopImmediatePropagation();
        handleAction("resume");
        return;
      }
    }

    if (event.code === "KeyB" && !event.repeat) {
      if (
        game.mode !== "play" ||
        dialogue.npc ||
        dialogue.bossIntroActive ||
        isIntroDialogueActive()
      ) return;

      event.preventDefault();
      event.stopImmediatePropagation();

      inventoryExpanded = !inventoryExpanded;
      renderInventoryHUD();
      return;
    }
  }, true);

  document.addEventListener("click", event => {
    const menuControlsButton = event.target.closest(
      "#menuControlsButton"
    );

    if (menuControlsButton) {
      event.preventDefault();
      event.stopImmediatePropagation();
      openControlsModal(menuControlsButton);
      return;
    }

    const pauseControlsButton = event.target.closest(
      "#pauseControlsToggle"
    );

    if (pauseControlsButton) {
      event.preventDefault();
      openControlsModal(pauseControlsButton);
      return;
    }

    const closeButton = event.target.closest(
      "#pauseControlsClose"
    );

    if (closeButton) {
      event.preventDefault();
      closeControlsModal();
      return;
    }

    const controlsModal = getElement("pauseControlsModal");

    if (
      controlsModal &&
      event.target === controlsModal
    ) {
      closeControlsModal();
      return;
    }

    const studioButton = event.target.closest(
      "#studioIntroOverlay .studio-intro-launch"
    );

    if (studioButton) {
      event.preventDefault();
      handleAction("launchStudio");
      return;
    }

    const key = event.target.closest(".key, .keyboard-key");

    if (key && key.dataset.letter) {
      handleGuess(key.dataset.letter);
    }
  });

  const hintButton = getElement("hintBtn");

  if (hintButton && !hintButton.hasAttribute("data-act")) {
    hintButton.addEventListener("click", useHint);
  }
  connectCustomizationEvents();
};

export const initializeGame = () => {
  game.boss.hp = BOSS.maxHP;
  game.boss.maxHP = BOSS.maxHP;
  game.boss.timeLeft = BOSS.timeLimit;

  setSoundEnabled(true);
  initializeCanvas();
  initializeProgression();
  initializeInput();
  loadPlayerAppearance();

  const menuArt = getElement("menuArt");

  if (menuArt) {
    menuArt.innerHTML = hankSVG();
    poseHank(menuArt, 6, "cool");
  }

  game.settings = loadSettings() || {};
  game.bestScore = loadBestScore();

  document.body.classList.toggle(
    "noscan",
    !game.settings.scan
  );

  document.body.classList.toggle(
    "calm",
    game.settings.calm
  );

  connectEvents();
  bindStudioIntro();

  const bestText = getElement("bestTxt");

  if (bestText) {
    bestText.textContent = pad(game.bestScore, 6);
  }

  setVisible("hud", false);
  setVisible("hud2", false);
  setVisible("pauseBtn", false);

  game.mode = "menu";
  showScreen("menu");

  const overlay = getElement("studioIntroOverlay");

  if (overlay) {
    overlay.hidden = false;
    overlay.classList.remove("is-closing");
  }

  if (animationFrame) {
    cancelAnimationFrame(animationFrame);
  }

  previousTime = 0;
  animationFrame = requestAnimationFrame(gameLoop);

  console.log("Game controller initialized.");
};

const bossDamageAnimation = () => {
  const bossArt =
    getElement("bossDisplay")?.querySelector(".boss-side-art") ||
    document.querySelector(".boss-side-art");

  if (!bossArt) {
    console.warn("Boss damage effect: .boss-side-art not found.");
    return;
  }

  const bossCharacter =
    bossArt.querySelector("#bossCharacter") ||
    bossArt.querySelector("svg");

  if (!bossCharacter) {
    console.warn("Boss damage effect: boss SVG not found.");
    return;
  }

  bossCharacter.id = "bossCharacter";

  bossCharacter.classList.remove("boss-hit");
  bossArt.classList.remove("boss-hit-flash");
  bossArt.querySelector(".boss-impact")?.remove();

  void bossCharacter.offsetWidth;

  bossCharacter.classList.add("boss-hit");
  bossArt.classList.add("boss-hit-flash");

  const impact = document.createElement("div");
  impact.className = "boss-impact";

  const directions = [
    [-26, -22],
    [0, -34],
    [26, -22],
    [36, 0],
    [26, 24],
    [0, 34],
    [-26, 24],
    [-36, 0]
  ];

  impact.innerHTML = directions
    .map(
      ([x, y]) =>
        `<i style="--hit-x:${x}px;--hit-y:${y}px"></i>`
    )
    .join("");

  bossArt.appendChild(impact);

  window.setTimeout(() => {
    bossCharacter.classList.remove("boss-hit");
    bossArt.classList.remove("boss-hit-flash");
    impact.remove();
  }, 550);

  connectCustomizationEvents();
};

const showBossUnlockedToast = () => {
  clearItemAcquiredToast();

  const toast = document.createElement("div");
  toast.className = "location-reveal-toast item-reveal-toast";
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");

  const eyebrow = document.createElement("span");
  eyebrow.className = "location-reveal-eyebrow";
  eyebrow.textContent = "NEW OBJECTIVE";

  const icon = document.createElement("div");
  icon.className = "item-reveal-icon";
  icon.textContent = "?";

  const title = document.createElement("div");
  title.className = "location-reveal-title";
  title.textContent = "A FIGURE APPEARED";

  toast.append(eyebrow, icon, title);
  document.body.appendChild(toast);

  activeItemAcquiredToast = toast;

  requestAnimationFrame(() => {
    toast.classList.add("is-visible");
  });

  itemAcquiredHideTimer = window.setTimeout(() => {
    toast.classList.remove("is-visible");
    toast.classList.add("is-leaving");

    itemAcquiredRemoveTimer = window.setTimeout(() => {
      toast.remove();

      if (activeItemAcquiredToast === toast) {
        activeItemAcquiredToast = null;
      }

      itemAcquiredHideTimer = null;
      itemAcquiredRemoveTimer = null;
    }, 500);
  }, 3000);
};
// this is for testing the game i did not go for other file 
//since this is the main js file that is getting fetched hassle 

export function testStartBossFight() {
  const npcNames = [
    "Luigi",
    "Jasmine",
    "Zed",
    "Erickson",
    "Gino",
    "Finn",
    "Zara",
    "Farmer Joe"
  ];

  completedNPCNames.clear();

  npcNames.forEach(name => {
    completedNPCNames.add(name);
  });

  game.completed = npcNames.length;

  if (game.boss.timer) {
    clearInterval(game.boss.timer);
  }

  game.boss.unlocked = true;
  game.boss.defeated = false;
  game.boss.active = false;
  game.boss.hp = game.boss.maxHP;
  game.boss.round = null;
  game.boss.timer = null;
  game.boss.revealed = false;
  game.boss.revealCutsceneActive = false;
  game.boss.roundTransitioning = false;

  startBossQuest();
}

window.testBossFight = testStartBossFight;


export function testCompleteAllQuests() {
  if (!game.player) {
    console.warn("Start a new game before running this test.");
    return;
  }

  closeDialogue(true);
  clearQuestResult();
  clearItemAcquiredToast();

  pendingQuestRewardReveal = null;

  clearInterval(game.boss.timer);
  game.boss.timer = null;

  NPCS.forEach(npc => {
    completeNPCQuest(npc);
    completedNPCNames.add(npc.name);

    if (npc.rewardItem) {
      grantQuestItem(npc.rewardItem);
    }
  });

  game.completed = NPCS.length;
  game.keys = NPCS.length;

  game.activeNPC = null;
  game.mode = "play";
  Round.s = null;
  Round.resetNPCStreak();

  game.boss.unlocked = areAllQuestsComplete();
  game.boss.defeated = false;
  game.boss.active = false;
  game.boss.hp = BOSS.maxHP;
  game.boss.round = null;
  game.boss.revealed = false;
  game.boss.revealStartedAt = null;
  game.boss.revealCutsceneActive = false;
  game.boss.landingSoundPlayed = false;
  game.boss.cameraPanFrom = null;
  game.boss.cameraPanTarget = null;

  setInputMode("world");
  resumeGameMusic();

  renderInventoryHUD();
  showScreen(null);
  updateHUD();

  if (game.boss.unlocked) {
    showBossUnlockedToast();

    window.setTimeout(() => {
      const showBossDialogue = () => {
        if (!game.boss.unlocked || game.boss.defeated) return;

        if (game.mode !== "play" || dialogue.npc) {
          window.setTimeout(showBossDialogue, 500);
          return;
        }

        openDialogue(
          BOSS,
          [
            "Hmm...? Someone's been busy...",
            "I can feel your presence, little adventurer."
          ],
          "postQuestRemark"
        );

        const showPlayerReaction = () => {
          if (!game.boss.unlocked || game.boss.defeated) return;

          if (game.mode !== "play" || dialogue.npc) {
            window.setTimeout(showPlayerReaction, 500);
            return;
          }

          openDialogue(
            { name: "HANK" },
            [
              "What was that...?",
              "That sounded like it came from somewhere beyond the town..."
            ],
            "postQuestRemark"
          );
        };

        window.setTimeout(showPlayerReaction, 500);
      };

      showBossDialogue();
    }, 6000);
  }

  console.log("Quest test completed:", getQuestProgress());
}

window.testCompleteAllQuests = testCompleteAllQuests;

export function testVictoryEnding() {
  clearInterval(game.boss.timer);
  game.boss.timer = null;

  clearTimeout(questFinishTimer);
  clearQuestResult();
  closeDialogue(true);

  game.mode = "play";
  game.activeNPC = null;
  game.completed = NPCS.length;
  game.hearts = 3;
  game.candies = 35;
  game.score = 2500;
  game.elapsedTime = 125;

  game.boss.unlocked = true;
  game.boss.defeated = true;
  game.boss.active = false;
  game.boss.hp = 0;
  game.boss.round = null;
  game.boss.revealed = false;
  game.boss.revealCutsceneActive = false;
  game.boss.revealStartedAt = null;
  game.boss.landingSoundPlayed = false;
  game.boss.cameraPanFrom = null;
  game.boss.cameraPanTarget = null;

  Round.s = null;

  setInputMode("world");

  const previousName = game.playerName;
  game.playerName = "VICTORY TEST";

  endGame(true);

  game.playerName = previousName;

  console.log("Victory ending test started.");
}

window.testVictoryEnding = testVictoryEnding;
