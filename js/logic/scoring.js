//pretty obvious mechanic when it multiplies score on tries left for best score mechanics
export const getStreakBonus = streak => {
  if (streak >= 7) return 100;
  if (streak >= 5) return 50;
  if (streak >= 3) return 25;

  return 0;
};

export const calculateQuestScore = (triesLeft, wordStreak = 0) => {
  const basePoints = 100 + 25 * Math.max(0, triesLeft);
  const streakBonus = getStreakBonus(wordStreak);

  return basePoints + streakBonus;
};

export const awardQuest = (game, triesLeft, wordStreak = 0) => {
  const basePoints = 100 + 25 * Math.max(0, triesLeft);
  const streakBonus = getStreakBonus(wordStreak);
  const points = basePoints + streakBonus;

  game.total += points;
  game.keys++;
  game.q++;
  game.coins += 5;

  return {
    points,
    basePoints,
    streak: wordStreak,
    streakBonus,
    coins: 5,
    keys: 1
  };
};