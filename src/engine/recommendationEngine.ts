import type {
  DraftRecommendation,
  FearlessMode,
  GameDraftState,
  Role,
  TeamMacroProfile,
} from '../types/esports';
import { CHAMPIONS, CHAMPION_MAP } from '../data/champions';
import {
  evaluateComposition,
  getNextTurnSpec,
  getOpenRolesForSide,
  isChampionAvailableForTurn,
} from './fearlessEngine';

/**
 * Multi-factor deterministic tactical recommendation engine.
 * Works instantaneously with zero external API keys, evaluating:
 * 1. Opponent Player Comfort & Signature Threat (for BANs)
 * 2. Ally Player Comfort & Pool Depth (for PICKs)
 * 3. Direct Counter-Matchups into revealed enemy picks
 * 4. Pairwise Teamfight Synergy + Damage Balance (AP/AD/Frontline gaps)
 * 5. Fearless Series Preservation Value (Game 1-2 vs Game 3-5)
 */
export function computeDraftRecommendations(
  games: GameDraftState[],
  activeGameNumber: number,
  mode: FearlessMode,
  blueTeam: TeamMacroProfile,
  redTeam: TeamMacroProfile,
  limit = 4
): DraftRecommendation[] {
  const currentGame = games.find((g) => g.gameNumber === activeGameNumber);
  if (!currentGame) return [];

  const nextTurn = getNextTurnSpec(currentGame.actions);
  if (!nextTurn) return [];

  const actingSide = nextTurn.side;
  const enemySide = actingSide === 'BLUE' ? 'RED' : 'BLUE';
  const actingTeam = actingSide === 'BLUE' ? blueTeam : redTeam;
  const enemyTeam = actingSide === 'BLUE' ? redTeam : blueTeam;

  const allyPicks = currentGame.actions.filter(
    (a) => a.type === 'PICK' && a.side === actingSide
  );
  const enemyPicks = currentGame.actions.filter(
    (a) => a.type === 'PICK' && a.side === enemySide
  );
  const allyPickIds = new Set(allyPicks.map((a) => a.championId));
  const enemyPickIds = new Set(enemyPicks.map((a) => a.championId));

  const openAllyRoles = new Set(getOpenRolesForSide(allyPicks));
  const openEnemyRoles = new Set(getOpenRolesForSide(enemyPicks));
  const allyMetrics = evaluateComposition(allyPicks);

  const scored: DraftRecommendation[] = [];

  for (const champ of CHAMPIONS) {
    const availability = isChampionAvailableForTurn(
      champ.id,
      games,
      activeGameNumber,
      mode,
      actingSide,
      nextTurn.type
    );
    if (!availability.available) continue;

    let score = 45 + champ.presence * 0.25 + (champ.tier === 'S' ? 8 : champ.tier === 'A' ? 3 : 0);
    const reasons: string[] = [];
    let tag: DraftRecommendation['tag'] = 'META_PRIORITY';
    let bestRole: Role = champ.roles[0];

    if (nextTurn.type === 'BAN') {
      // Score how threatening this champion is in the opponent's open roles
      const matchingRoles = champ.roles.filter((r) => openEnemyRoles.has(r));
      if (matchingRoles.length === 0) continue;
      bestRole = matchingRoles[0];

      // Check opponent signature pool
      for (const player of enemyTeam.roster) {
        if (!openEnemyRoles.has(player.role)) continue;
        const poolEntry = player.pool.find((p) => p.championId === champ.id);
        if (poolEntry) {
          bestRole = player.role;
          const comfortBonus =
            poolEntry.comfort === 'SIGNATURE'
              ? 22
              : poolEntry.comfort === 'COMFORT'
              ? 13
              : 6;
          score += comfortBonus + (poolEntry.winRate - 50) * 0.3;
          reasons.push(
            `Denies ${enemyTeam.tag} ${player.handle}'s ${poolEntry.comfort.toLowerCase()} pick (${poolEntry.winRate}% WR, ${poolEntry.gd14 >= 0 ? '+' : ''}${poolEntry.gd14} GD@14)`
          );
          tag = 'DENY_COMFORT';

          // Extra pinch value if player has weaker Fearless depth in Games 3-5
          if (activeGameNumber >= 3 && player.fearlessDepthScore < 82) {
            score += 9;
            reasons.push(
              `Fearless Pinch: ${player.handle}'s pool resilience (${player.fearlessDepthScore}/100) collapses in Game ${activeGameNumber}`
            );
          }
        }
      }

      // Check if champion counters our already locked picks
      const countersAlly = champ.counters.filter((c) => allyPickIds.has(c));
      if (countersAlly.length > 0) {
        score += countersAlly.length * 14;
        const names = countersAlly
          .map((id) => CHAMPION_MAP.get(id)?.name ?? id)
          .join(', ');
        reasons.push(`Protects ${actingTeam.tag} draft — hard counters ${names}`);
        if (tag === 'META_PRIORITY') tag = 'COUNTER';
      }

      // Check synergy with enemy already picked champs
      const enemySyn = champ.synergies.filter((s) => enemyPickIds.has(s));
      if (enemySyn.length > 0) {
        score += enemySyn.length * 9;
        const names = enemySyn.map((id) => CHAMPION_MAP.get(id)?.name ?? id).join(', ');
        reasons.push(`Breaks ${enemyTeam.tag} combo with ${names}`);
      }

      if (reasons.length === 0) {
        reasons.push(
          `High pro presence (${champ.presence}%) with ${champ.flexValue > 1 ? 'multi-role flex pressure' : 'blind-pick safety'}`
        );
      }
    } else {
      // PICK recommendation
      const matchingRoles = champ.roles.filter((r) => openAllyRoles.has(r));
      if (matchingRoles.length === 0) continue;
      bestRole = matchingRoles[0];

      // Ally player mastery
      for (const player of actingTeam.roster) {
        if (!openAllyRoles.has(player.role)) continue;
        const poolEntry = player.pool.find((p) => p.championId === champ.id);
        if (poolEntry) {
          bestRole = player.role;
          const comfortBonus =
            poolEntry.comfort === 'SIGNATURE'
              ? 18
              : poolEntry.comfort === 'COMFORT'
              ? 11
              : 5;
          score += comfortBonus + (poolEntry.winRate - 50) * 0.25;
          reasons.push(
            `${actingTeam.tag} ${player.handle} ${poolEntry.comfort.toLowerCase()} (${poolEntry.winRate}% WR, ${poolEntry.kda} KDA)`
          );
        }
      }

      // Counter-pick into enemy revealed champs
      const counteredEnemies = champ.counters.filter((id) => enemyPickIds.has(id));
      if (counteredEnemies.length > 0) {
        score += counteredEnemies.length * 16;
        const names = counteredEnemies
          .map((id) => CHAMPION_MAP.get(id)?.name ?? id)
          .join(', ');
        reasons.push(`Direct matchup counter into ${names}`);
        tag = 'COUNTER';
      }

      // Synergy with ally picks
      const allySyn = champ.synergies.filter((id) => allyPickIds.has(id));
      if (allySyn.length > 0) {
        score += allySyn.length * 12;
        const names = allySyn.map((id) => CHAMPION_MAP.get(id)?.name ?? id).join(', ');
        reasons.push(`Strong wombo / skirmish synergy with ${names}`);
        if (tag === 'META_PRIORITY') tag = 'SYNERGY';
      }

      // Composition hole filling (AP/AD balance & engage)
      if (allyPicks.length >= 2) {
        if (allyMetrics.magicPct < 25 && champ.damageType === 'AP') {
          score += 11;
          reasons.push('Balances AP threat profile to punish armor stacking');
        } else if (allyMetrics.physicalPct < 25 && champ.damageType === 'AD') {
          score += 10;
          reasons.push('Adds sustained AD DPS to round out damage split');
        }
        if (allyMetrics.engage < 55 && champ.engage >= 8) {
          score += 10;
          reasons.push('Supplies missing primary engage for objective fights');
        }
      }

      // Flex value on early picks (B1 / R1 / R2)
      if (allyPicks.length <= 1 && champ.flexValue >= 2) {
        score += 9;
        reasons.push(`Flex pick (${champ.roles.join(' / ')}) conceals lane assignment`);
      }

      if (reasons.length === 0) {
        reasons.push(`Tier ${champ.tier} pro staple (${champ.proWinRate}% WR) fitting open ${bestRole} slot`);
      }
    }

    const clampedScore = Math.min(99, Math.max(52, Math.round(score)));

    const fearlessImpact =
      mode === 'HARD_FEARLESS'
        ? nextTurn.type === 'PICK'
          ? activeGameNumber <= 2
            ? `Locks ${champ.name} out for Games ${activeGameNumber + 1}–5 (both teams).`
            : `High-leverage Game ${activeGameNumber} spend while ${bestRole} pool thins.`
          : `Keeps ${champ.name} open for later Fearless games while blocking this map.`
        : 'Standard series availability.';

    scored.push({
      championId: champ.id,
      role: bestRole,
      score: clampedScore,
      tag,
      headline:
        nextTurn.type === 'BAN'
          ? `Ban ${champ.name} (${bestRole})`
          : `Lock ${champ.name} (${bestRole})`,
      reasons: reasons.slice(0, 2),
      fearlessImpact,
    });
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}

/**
 * Optional Live Gemini AI Coach Analysis (client-side call using user-provided key).
 * Never required — deterministic engine handles all real-time recommendations offline.
 */
export async function fetchGeminiCoachBrief(
  apiKey: string,
  contextPrompt: string
): Promise<string> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
    apiKey.trim()
  )}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `You are an LCS/Worlds League of Legends Head Coach assistant for Cloud9. Give a crisp, tactical 3-bullet Fearless Draft & 0-14m Macro recommendation (max 110 words, no fluff, concrete champion names & objective timers):\n\n${contextPrompt}`,
            },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini API returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Empty response from Gemini API');
  return text.trim();
}
