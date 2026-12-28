import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Isolate all filesystem reads/writes made by server modules into a temp directory
const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cs2mix-bot-test-'));
process.env.DATA_DIR = tmpDataDir;

const {
  DiscordBotManager,
  resolveGrenadeMapKey,
  extractHostAndPort,
  resolveSlashRegistrationTargets,
  computePlayerAchievements,
} = await import('../server/discordBot.js');
const {
  buildTreinoCfg,
  buildTreinoLeiaMeMd,
  buildTreinoRconCommands,
  resolveTreinoMapKey,
} = await import('../shared/treinoCfg.js');
const {
  detectNaturalIntent,
  buildCoachContext,
  buildDeterministicCoachReply,
  recordCoachTurn,
  getCoachConversationHistory,
  clearCoachConversationHistory,
  buildPostMatchCoachInsight,
} = await import('../server/discordAiRouter.js');
const { BagreVoteService } = await import('../server/bagreVote.js');
const {
  HardwareDealsManager,
  getBrtDateParts,
  isBlackFridaySeason,
} = await import('../server/hardwareDeals.js');
import { PermissionsBitField } from 'discord.js';
import { DISCORD_BOT_PERMISSIONS } from '../shared/appConfig.js';
import { OFFICIAL_MAPS } from '../server/discord/constants.js';
import { freeGamesRadar, resolveEpicStoreUrl } from '../server/freeGamesRadar.js';
import { ProMatchesAgendaService } from '../server/proMatchesAgenda.js';

after(() => {
  fs.rmSync(tmpDataDir, { recursive: true, force: true });
});

function createBot(t) {
  const bot = new DiscordBotManager();
  bot.config.publicWebUrl = 'https://mix-cs2.onrender.com';
  bot.client = {
    user: { id: '999999999999999999', username: 'MixHubBot' },
    users: { cache: new Map() },
    channels: { cache: new Map() },
    guilds: { cache: new Map() },
  };
  t.after(() => {
    if (bot.liveTrackersSyncInterval) clearInterval(bot.liveTrackersSyncInterval);
    if (bot.dealsMonitorInterval) clearInterval(bot.dealsMonitorInterval);
    if (bot.cs2UpdateRadarInterval) clearInterval(bot.cs2UpdateRadarInterval);
    if (bot._initialDealsTimeout) clearTimeout(bot._initialDealsTimeout);
    if (bot._initialUpdatesTimeout) clearTimeout(bot._initialUpdatesTimeout);
    for (const mix of bot.activeMixes?.values?.() || []) {
      if (mix?.readyCheck?.timer) clearTimeout(mix.readyCheck.timer);
    }
  });
  return bot;
}

function makePlayers(count = 10, startLvl = 11) {
  return Array.from({ length: count }, (_, idx) => {
    const id = String(100000000000000001n + BigInt(idx));
    return {
      id,
      username: `Player${idx + 1}`,
      displayName: `Player${idx + 1}`,
      avatar: '',
      level: ((startLvl + idx - 1) % 21) + 1,
      ready: true,
    };
  });
}

test('resolveGrenadeMapKey supports all 10 maps, aliases and rejects unknown maps', () => {
  const expectedMaps = [
    ['mirage', 'mirage'],
    ['de_mirage', 'mirage'],
    ['mir', 'mirage'],
    ['inferno', 'inferno'],
    ['nuke', 'nuke'],
    ['d2', 'dust2'],
    ['dust2', 'dust2'],
    ['ancient', 'ancient'],
    ['anubis', 'anubis'],
    ['ovp', 'overpass'],
    ['de_overpass', 'overpass'],
    ['trn', 'train'],
    ['train', 'train'],
    ['cac', 'cache'],
    ['cache', 'cache'],
    ['vrg', 'vertigo'],
    ['vertigo', 'vertigo'],
  ];
  for (const [input, expected] of expectedMaps) {
    assert.equal(resolveGrenadeMapKey(input), expected, `Failed for ${input}`);
  }
  assert.equal(resolveGrenadeMapKey(''), 'mirage');
  assert.equal(resolveGrenadeMapKey('de_aztec'), null);
});

test('extractHostAndPort extracts host, port, password and normalized string', () => {
  const parsed = extractHostAndPort('connect 189.1.168.20:27020; password mixpass');
  assert.equal(parsed.host, '189.1.168.20');
  assert.equal(parsed.port, 27020);
  assert.equal(parsed.hostPort, '189.1.168.20:27020');
  assert.equal(parsed.password, 'mixpass');
  assert.equal(parsed.normalized, '189.1.168.20:27020; password mixpass');
});

test('BagreVoteService deduplicates candidates, rejects none, counts live votes, and reuses role', async () => {
  const service = new BagreVoteService();
  const emptyMix = { id: 'MIX-EMPTY', name: 'Vazio', players: [] };
  const emptyMenus = service.buildVoteMenu(emptyMix);
  assert.equal(emptyMenus.length, 2);
  assert.equal(emptyMenus[0].components[0].toJSON().disabled, true);
  assert.equal(emptyMenus[1].components[0].toJSON().disabled, true);
  const invalidVote = service.castVote('MIX-EMPTY', '100000000000000001', 'none');
  assert.equal(invalidVote.success, false);

  const p1 = { id: '100000000000000001', username: 'Fallen', displayName: 'FalleN' };
  const p2 = { id: '100000000000000002', username: 'Kscerato', displayName: 'KSCERATO' };
  const mix = {
    id: 'MIX-BAGRE-1',
    name: 'Mix Bagre',
    players: [p1, p1, p2],
    teamA: { players: [p1] },
    teamB: { players: [p2] },
  };

  const session = service.startOrGetVote(mix);
  assert.equal(session.candidates.length, 2);

  const okVote = service.castVote(mix.id, '100000000000000009', p2.id);
  assert.equal(okVote.success, true);
  assert.equal(okVote.totalVotes, 1);

  const embedJson = service.buildVoteEmbed(mix).toJSON();
  assert.match(embedJson.description, /Votos computados até agora.*1/);
  assert.match(embedJson.description, /1 voto/);

  // Mock guild with existing Bagre do Mix role currently held by p1
  let removedFromP1 = false;
  let addedToP2 = false;
  let createRoleCalled = false;
  const existingRole = { id: 'role-bagre', name: 'Bagre do Mix 🐟' };
  const memberP1 = {
    id: p1.id,
    roles: {
      cache: new Map([[existingRole.id, existingRole]]),
      remove: async (r) => {
        if (r.id === existingRole.id) removedFromP1 = true;
      },
    },
  };
  const memberP2 = {
    id: p2.id,
    roles: {
      cache: new Map(),
      add: async (r) => {
        if (r.id === existingRole.id) addedToP2 = true;
      },
    },
  };
  const guild = {
    roles: {
      cache: [existingRole],
      create: async () => {
        createRoleCalled = true;
        return existingRole;
      },
    },
    members: {
      cache: new Map([[p1.id, memberP1], [p2.id, memberP2]]),
      fetch: async (id) => (id === p2.id ? memberP2 : id === p1.id ? memberP1 : null),
    },
  };
  guild.roles.cache.find = (fn) => [existingRole].find(fn);
  guild.members.cache.filter = (fn) => {
    const out = new Map();
    for (const [k, v] of [[p1.id, memberP1], [p2.id, memberP2]]) {
      if (fn(v)) out.set(k, v);
    }
    return out;
  };

  const profiles = {};
  let saved = false;
  const sentEmbeds = [];
  const finishEmbed = await service.finishVote(
    mix,
    { send: async (payload) => sentEmbeds.push(payload) },
    guild,
    profiles,
    () => { saved = true; }
  );

  assert.ok(finishEmbed);
  assert.equal(createRoleCalled, false);
  assert.equal(removedFromP1, true);
  assert.equal(addedToP2, true);
  assert.equal(saved, true);
  assert.equal(profiles[p2.id].bagres, 1);
  assert.equal(sentEmbeds.length, 1);
});

test('recoverMixFromMessage rejects unrelated embeds and finished mixes', (t) => {
  const bot = createBot(t);

  const nonMixInteraction = {
    channelId: 'ch-recover',
    user: { id: '100000000000000001', username: 'Alex' },
    message: { embeds: [{ title: 'Resultado qualquer', fields: [] }] },
  };
  assert.equal(bot.recoverMixFromMessage(nonMixInteraction, 'MIX-FAKE'), null);

  bot.lastFinishedMixes.set('MIX-DONE', { id: 'MIX-DONE', phase: 'finished' });
  const finishedInteraction = {
    channelId: 'ch-recover',
    user: { id: '100000000000000001', username: 'Alex' },
    message: { embeds: [{ title: '🎮 CS2 MIX HUB • MIX TESTE', fields: [] }] },
  };
  assert.equal(bot.recoverMixFromMessage(finishedInteraction, 'MIX-DONE'), null);

  const validInteraction = {
    channelId: 'ch-recover',
    user: { id: '100000000000000001', username: 'Alex', displayAvatarURL: () => '' },
    message: {
      embeds: [
        {
          title: '🎮 CS2 MIX HUB • MIX DE SEXTA',
          fields: [
            {
              name: '👥 Jogadores Conectados (2/10)',
              value: '**1.** 👑🎮 <@100000000000000001> `[Discord • Lvl 18 GC 🏆]`\n**2.** 🎮 <@100000000000000002> `[Discord • Lvl 15 GC 🥇]`',
            },
          ],
        },
      ],
    },
  };
  const recovered = bot.recoverMixFromMessage(validInteraction, 'MIX-REC1');
  assert.ok(recovered);
  assert.equal(recovered.id, 'MIX-REC1');
  assert.equal(recovered.name, 'MIX DE SEXTA');
  assert.equal(recovered.players.length, 2);
  assert.equal(recovered.players[0].level, 18);
  assert.equal(recovered.players[1].level, 15);
});

test('Channel and narration isolation across multiple channels and Web rooms', (t) => {
  const bot = createBot(t);
  const webRooms = new Map();
  webRooms.set('OTHER-ROOM', { id: 'OTHER-ROOM', phase: 'lobby', players: [], name: 'Outras Salas' });
  bot.setWebRoomsReference(webRooms);

  const mixA = bot.getOrCreateMix('ch-A', { id: '100000000000000001', username: 'Alice' }, { id: 'MIX-A', name: 'Mix A' });
  const mixB = bot.getOrCreateMix('ch-B', { id: '100000000000000002', username: 'Bob' }, { id: 'MIX-B', name: 'Mix B' });

  // Unrelated WebRoom stays untouched when updating mixA
  assert.equal(webRooms.get('OTHER-ROOM').players.length, 0);
  assert.equal(bot.resolveActiveMixForChannel('ch-A')?.id, 'MIX-A');
  assert.equal(bot.resolveActiveMixForChannel('ch-B')?.id, 'MIX-B');

  // Interaction in ch-B with customId referencing MIX-A must NOT return MIX-A
  assert.equal(
    bot.resolveMixFromInteraction({ channelId: 'ch-B', customId: 'mix_join:MIX-A' }),
    null
  );
  assert.equal(
    bot.resolveMixFromInteraction({ channelId: 'ch-A', customId: 'mix_join:MIX-A' })?.id,
    'MIX-A'
  );

  // Build Live Match embed with null mix should NOT fall back to mixA
  bot.lastGsiState = { receivedAt: Date.now(), player: { name: 'FalleN', team: 'CT' } };
  mixA.phase = 'live';
  mixA.teamA.players = makePlayers(5);
  mixA.teamB.players = makePlayers(5, 6);
  const genericEmbed = bot.buildLiveMatchEmbed('Spectator', null, true, null).toJSON();
  assert.equal(
    (genericEmbed.fields || []).some((f) => f.name?.includes('TIME A (')),
    false
  );

  // Narration toggle stays scoped to ch-A
  const stateA = bot.toggleNarration(mixA, 'ch-A');
  assert.equal(stateA, true);
  assert.equal(bot.isNarrationActive(mixA, 'ch-A'), true);
  assert.equal(bot.isNarrationActive(mixB, 'ch-B'), false);
  assert.equal(bot.isNarrationActive(null, 'ch-C'), false);

  const btnsB = bot.buildLiveMatchButtons(true, false, 'MIX-B', mixB, 'ch-B')[0].components.map((b) => b.toJSON());
  assert.equal(btnsB.find((b) => b.custom_id === 'live_toggle_narration')?.label, 'Narração: OFF');
});

test('syncToWebRoom synchronizes all Discord phases and veto/map telemetry', (t) => {
  const bot = createBot(t);
  const webRooms = new Map();
  let broadcastCount = 0;
  bot.setWebRoomsReference(webRooms);
  bot.onRoomUpdated = () => { broadcastCount++; };

  const mix = bot.getOrCreateMix(
    'ch-sync',
    { id: '100000000000000001', username: 'Creator' },
    { id: 'MIX-SYNC', name: 'Mix Sync' }
  );
  mix.players = makePlayers(10);
  mix.waitlist = [{ id: '100000000000000099', username: 'Sub1', displayName: 'Sub1', level: 15 }];
  bot.balanceTeams(mix);

  let room = webRooms.get('MIX-SYNC');
  assert.equal(room.phase, 'teams');
  assert.equal(room.waitlist.length, 1);
  assert.equal(room.metrics.balancePercentage, mix.balancePct);

  bot.startCaptainDraft1v1(mix);
  room = webRooms.get('MIX-SYNC');
  assert.equal(room.phase, 'captains_draft');
  assert.equal(room.unassignedPlayers.length, 8);
  assert.equal(room.captainTurn, 'captainA');

  mix.phase = 'side_pick';
  mix.veto.bannedMaps = [{ map: { id: 'de_mirage', name: 'Mirage' }, by: mix.teamA.captain.id, team: 'teamA' }];
  mix.veto.deciderMap = { id: 'de_nuke', name: 'Nuke', image: 'img' };
  mix.finalMap = { id: 'de_nuke', name: 'Nuke', file: 'de_nuke', image: 'img' };
  bot.syncToWebRoom(mix);
  room = webRooms.get('MIX-SYNC');
  assert.equal(room.phase, 'side_pick');
  assert.equal(room.bannedMaps.length, 1);
  assert.equal(room.finalMap.id, 'de_nuke');
  assert.ok(broadcastCount > 0);
});

test('Draft mode toggle, waitlist 3/3 promotion, and 2-step interactive substitute picker work end-to-end', async (t) => {
  const bot = createBot(t);
  const players = makePlayers(10);
  const subPlayer = { id: '100000000000000099', username: 'ReserveOne', displayName: 'ReserveOne', avatar: '', level: 19, ready: true };
  for (const p of [...players, subPlayer]) {
    bot.setPlayerProfile(p.id, { level: p.level, username: p.username });
  }

  const mix = bot.getOrCreateMix('ch-sub', players[0], { id: 'MIX-SUB1', name: 'Mix Substituto' });
  mix.players = [...players];
  mix.readyCheck = { active: true, confirmed: new Set([players[0].id]), timer: null, deadline: Date.now() + 60000 };

  // Toggle mode button (balanced <-> captains)
  let toggleUpdatePayload = null;
  await bot.handleButtonInteraction({
    customId: 'mix_toggle_mode:MIX-SUB1',
    channelId: 'ch-sub',
    user: players[0],
    member: null,
    guild: null,
    update: async (p) => { toggleUpdatePayload = p; },
  });
  assert.equal(mix.balanceMode, 'captains');
  assert.ok(toggleUpdatePayload);

  // Join #11 enters waitlist
  let joinWaitReply = null;
  await bot.handleButtonInteraction({
    customId: 'mix_join:MIX-SUB1',
    channelId: 'ch-sub',
    user: { id: subPlayer.id, username: subPlayer.username, displayAvatarURL: () => '' },
    member: { displayName: subPlayer.displayName },
    guild: null,
    update: async () => {},
    followUp: async (p) => { joinWaitReply = p; },
  });
  assert.equal(mix.waitlist.length, 1);
  assert.match(joinWaitReply.content, /Suplente #1\/3/);

  // Balance teams and open mix_sub picker
  bot.balanceTeams(mix);
  let subOutPayload = null;
  await bot.handleButtonInteraction({
    customId: 'mix_sub:MIX-SUB1',
    channelId: 'ch-sub',
    user: players[0],
    update: async () => {},
    reply: async (p) => { subOutPayload = p; },
  });
  assert.equal(subOutPayload.ephemeral, true);
  assert.match(subOutPayload.components[0].components[0].toJSON().custom_id, /^sub_pick_out:MIX-SUB1/);

  // Step 1: Select player to remove -> replies with UserSelectMenuBuilder
  let userSelectPayload = null;
  const outgoing = mix.teamA.players[0];
  await bot.handleSelectMenuInteraction({
    customId: 'sub_pick_out:MIX-SUB1',
    channelId: 'ch-sub',
    values: [outgoing.id],
    user: players[0],
    update: async (p) => { userSelectPayload = p; },
  });
  assert.equal(userSelectPayload.components[0].components[0].toJSON().custom_id, `sub_pick_in:MIX-SUB1:${outgoing.id}`);

  // Step 2: Select incoming sub via handleUserSelectMenuInteraction -> substitutes, removes from waitlist, clears readyCheck, recomputes avg
  const subMember = {
    id: subPlayer.id,
    displayName: subPlayer.displayName,
    user: { username: subPlayer.username, displayAvatarURL: () => '' },
  };
  let subConfirmUpdate = null;
  let subChannelNotice = null;
  await bot.handleUserSelectMenuInteraction({
    customId: `sub_pick_in:MIX-SUB1:${outgoing.id}`,
    channelId: 'ch-sub',
    values: [subPlayer.id],
    guild: {
      id: 'guild-1',
      members: { fetch: async (id) => (id === subPlayer.id ? subMember : null), cache: new Map() },
    },
    channel: { send: async (msg) => { subChannelNotice = msg; } },
    update: async (p) => { subConfirmUpdate = p; },
  });
  assert.match(subConfirmUpdate.content, /Substituição realizada/i);
  assert.match(subChannelNotice, /SUBSTITUIÇÃO EFETUADA/);
  assert.equal(mix.players.some((p) => p.id === subPlayer.id), true);
  assert.equal(mix.players.some((p) => p.id === outgoing.id), false);
  assert.equal(mix.waitlist.length, 0);
  assert.equal(mix.readyCheck.confirmed.has(outgoing.id), false);
});

test('recordMatchResult stays honest without GSI, caches lastFinishedMixes, and guards Rematch GSI reuse', async (t) => {
  const bot = createBot(t);
  const players = makePlayers(10);
  const mix = bot.getOrCreateMix('ch-hist', players[0], { id: 'MIX-HIST1', name: 'Mix Honest' });
  mix.players = [...players];
  bot.balanceTeams(mix);
  mix.teamA.side = 'CT';
  mix.teamB.side = 'TR';
  mix.teamA.startingSide = 'CT';
  mix.teamB.startingSide = 'TR';
  mix.matchMap = 'Mirage';

  // Ensure NO GSI data -> must NOT fabricate K/D, MVP, or Bagre
  bot.lastGsiState = null;
  bot.lastBestGsiState = null;
  const res = await bot.recordMatchResult(mix, 'A', '13-7', players[0], { id: 'ch-hist', name: 'mix' });
  assert.equal(res.success, true);
  assert.equal(mix.phase, 'finished');
  assert.equal(bot.lastFinishedMixes.has('MIX-HIST1'), true);
  assert.equal(bot.lastFinishedMixes.has('ch:ch-hist'), true);

  const fields = res.embeds[0].toJSON().fields || [];
  assert.equal(fields.some((f) => f.name.includes('Destaque MVP')), false);
  assert.equal(fields.some((f) => f.name.includes('Bagre Coroado')), false);
  assert.ok(fields.some((f) => f.value.includes('Valve GSI não estava ativo')));

  const btnIds = res.components[0].components.map((b) => b.toJSON().custom_id);
  assert.ok(btnIds.includes('bagre_open:MIX-HIST1'));
  assert.ok(btnIds.includes('mix_rematch:MIX-HIST1'));

  // Clicking bagre_open after match finished finds cached mix
  let bagreReply = null;
  await bot.handleButtonInteraction({
    customId: 'bagre_open:MIX-HIST1',
    channelId: 'ch-hist',
    user: players[0],
    reply: async (p) => { bagreReply = p; },
  });
  assert.ok(bagreReply?.embeds?.[0]);
  assert.match(bagreReply.embeds[0].toJSON().title, /BAGRE DA PARTIDA/);

  // Rematch inverts starting sides and stamps _minGsiTimestamp preventing stale GSI reuse
  const staleSnap = {
    receivedAt: Date.now() - 1000,
    roomId: 'MIX-HIST1',
    scoreCT: 13,
    scoreTR: 7,
    allPlayersStats: [{ name: 'Player1', kills: 20, deaths: 10 }],
  };
  bot.lastBestGsiState = staleSnap;

  let rematchReply = null;
  await bot.handleButtonInteraction({
    customId: 'mix_rematch:MIX-HIST1',
    channelId: 'ch-hist',
    user: players[0],
    reply: async (p) => { rematchReply = p; },
  });
  assert.ok(rematchReply);
  assert.equal(mix.phase, 'veto');
  assert.equal(mix.teamA.startingSide, 'TR');
  assert.equal(mix.teamB.startingSide, 'CT');
  assert.equal(mix.rematchCount, 1);
  assert.equal(bot.resolveGsiSnapshotForMix(mix), null);
});

test('Prefix "!ao vivo" and unconfigured "!status-server" behave safely', async (t) => {
  const bot = createBot(t);
  bot.config.serverConnect = '';
  let statusReply = null;
  await bot.handlePrefixCommand({
    author: { id: '100000000000000001', username: 'Alex', bot: false },
    channelId: 'ch-cmd',
    content: '!status-server',
    mentions: { users: new Map(), channels: new Map() },
    reply: async (p) => { statusReply = p; },
  });
  assert.match(statusReply, /Nenhum servidor configurado/);

  bot.toggleNarration(null, 'ch-cmd');
  assert.equal(bot.isNarrationActive(null, 'ch-cmd'), true);
  let stopReply = null;
  await bot.handlePrefixCommand({
    author: { id: '100000000000000001', username: 'Alex', bot: false },
    channelId: 'ch-cmd',
    content: '!ao vivo parar',
    mentions: { users: new Map(), channels: new Map() },
    reply: async (p) => { stopReply = p; },
  });
  assert.match(stopReply, /Monitoramento de partida desativado/);
  assert.equal(bot.isNarrationActive(null, 'ch-cmd'), false);
});

test('ProMatchesAgendaService parses Liquipedia matches in BRT and shows honest empty state when unavailable', () => {
  const svc = new ProMatchesAgendaService();
  const futureEpoch = Math.floor((Date.now() + 3600 * 1000) / 1000);
  const sampleHtml = `
    <table class="infobox_matches_content">
      <tr>
        <td class="team-left"><a title="FURIA">FURIA</a></td>
        <td class="versus">Bo3</td>
        <td class="team-right"><a title="NAVI">NAVI</a></td>
      </tr>
      <tr>
        <td class="match-filler"><span data-timestamp="${futureEpoch}"></span>IEM Katowice</td>
      </tr>
    </table>
  `;
  const parsed = svc.parseLiquipediaMatchesHtml(sampleHtml);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].teamA.name, 'FURIA');
  assert.equal(parsed[0].isBrMatch, true);
  assert.match(parsed[0].timeBRT, /\d{2}:\d{2} BRT/);

  const emptyEmbed = svc.buildEmbed([], { source: 'unavailable', error: 'HTTP 429' });
  const desc = emptyEmbed.embeds[0].toJSON().description;
  assert.match(desc, /HTTP 429/);
  assert.doesNotMatch(desc, /2 x 0|13 x 9/);

  // New Liquipedia match-ticker-card markup (with MediaWiki &#95; escaping)
  const cardHtml = `
    <div class="match-ticker-card" data-match-timestamp="${futureEpoch}">
      <div class="match-ticker-card&#95;&#95;header">
        <div class="match-ticker-card&#95;&#95;header-info">Playoffs - Bo5</div>
      </div>
      <div class="match-ticker-card&#95;&#95;opponents">
        <div class="match-ticker-card&#95;&#95;opponent">
          <div class="block-team"><div class="team-name">paiN Gaming</div></div>
          <div class="match-ticker-card&#95;&#95;opponent-score">1</div>
        </div>
        <div class="match-ticker-card&#95;&#95;opponent">
          <div class="block-team"><div class="team-name">Team Liquid</div></div>
          <div class="match-ticker-card&#95;&#95;opponent-score">0</div>
        </div>
      </div>
      <div class="match-ticker-card-tournament"><a title="BLAST_Open/2026#Playoffs">BLAST</a></div>
    </div>
  `;
  const parsedCards = svc.parseLiquipediaMatchesHtml(cardHtml);
  assert.equal(parsedCards.length, 1);
  assert.equal(parsedCards[0].teamA.name, 'paiN Gaming');
  assert.equal(parsedCards[0].teamB.name, 'Team Liquid');
  assert.equal(parsedCards[0].format, 'MD5');
  assert.equal(parsedCards[0].isBrMatch, true);
  assert.equal(parsedCards[0].tournament, 'BLAST_Open 2026');
  assert.match(parsedCards[0].timeBRT, /\d{2}:\d{2} BRT/);
});

test('resolveEpicStoreUrl rejects placeholder "[]" productSlug and picks valid slug or fallback', () => {
  assert.equal(
    resolveEpicStoreUrl({
      productSlug: '[]',
      urlSlug: 'holidaysale-mysterygame7-2026',
      offerMappings: [],
      catalogNs: { mappings: [] },
    }),
    'https://store.epicgames.com/pt-BR/p/holidaysale-mysterygame7-2026'
  );
  assert.equal(
    resolveEpicStoreUrl({ productSlug: '[]', urlSlug: '[]' }),
    'https://store.epicgames.com/pt-BR/free-games'
  );
  assert.equal(
    resolveEpicStoreUrl({
      productSlug: 'old-slug',
      offerMappings: [{ pageSlug: 'real-game-slug' }],
    }),
    'https://store.epicgames.com/pt-BR/p/real-game-slug'
  );
});

test('handlePrefixCommand routes @Bot natural-language mentions without ReferenceError', async (t) => {
  const bot = createBot(t);
  bot.client = {
    user: { id: '999999999999999999', username: 'CS2MixBot' },
    guilds: { cache: new Map() },
  };

  let mirageReply = null;
  await bot.handlePrefixCommand({
    author: { id: '100000000000000001', username: 'Alex', bot: false },
    member: { displayName: 'Alex' },
    channelId: 'ch-mention',
    channel: { name: 'geral', sendTyping: async () => {} },
    content: '<@999999999999999999> qual smoke do CT da Mirage?',
    mentions: {
      users: new Map([['999999999999999999', bot.client.user]]),
      roles: new Map(),
      channels: new Map(),
    },
    reply: async (p) => { mirageReply = p; },
  });
  assert.ok(mirageReply?.embeds?.[0]);
  assert.match(mirageReply.embeds[0].toJSON().title, /MIRAGE/i);

  let levelReply = null;
  await bot.handlePrefixCommand({
    author: { id: '100000000000000001', username: 'Alex', bot: false },
    member: { displayName: 'Alex' },
    channelId: 'ch-mention',
    channel: { name: 'geral', sendTyping: async () => {} },
    content: 'ei <@!999999999999999999> bota meu level 18',
    mentions: {
      users: new Map([['999999999999999999', bot.client.user]]),
      roles: new Map(),
      channels: new Map(),
    },
    reply: async (p) => { levelReply = p; },
  });
  assert.match(String(levelReply), /Lvl 18/);

  let roleCoachReply = null;
  await bot.handlePrefixCommand({
    author: { id: '100000000000000001', username: 'Alex', bot: false },
    member: { displayName: 'Alex' },
    channelId: 'ch-mention',
    channel: { name: 'geral', sendTyping: async () => {} },
    content: '<@&888888888888888888> como segurar meio na Ancient de CT?',
    mentions: {
      users: new Map(),
      roles: new Map([['888888888888888888', { id: '888888888888888888', managed: true, tags: { botId: '999999999999999999' } }]]),
      channels: new Map(),
    },
    reply: async (p) => { roleCoachReply = p; },
  });
  assert.ok(roleCoachReply?.embeds?.[0]);
  assert.match(roleCoachReply.embeds[0].toJSON().title, /ANCIENT/i);
});

test('resolveSlashRegistrationTargets evita comandos duplicados no menu / do Discord', () => {
  const withGuilds = resolveSlashRegistrationTargets(['g1', 'g2', 'g1']);
  assert.equal(withGuilds.registerGlobal, false);
  assert.equal(withGuilds.clearGlobal, true);
  assert.deepEqual(withGuilds.guildIds, ['g1', 'g2']);

  const withoutGuilds = resolveSlashRegistrationTargets([]);
  assert.equal(withoutGuilds.registerGlobal, true);
  assert.equal(withoutGuilds.clearGlobal, false);
  assert.deepEqual(withoutGuilds.guildIds, []);
});

test('discordAiRouter: memória de conversa, novas intenções naturais e insight pós-jogo', () => {
  clearCoachConversationHistory({ channelId: 'c1', authorId: 'u1' });
  recordCoachTurn({ channelId: 'c1', authorId: 'u1', query: 'como segurar meio na Mirage?', replyBody: 'Jogue janela/conector', mapKey: 'mirage' });
  const hist = getCoachConversationHistory({ channelId: 'c1', authorId: 'u1' });
  assert.equal(hist.length, 1);

  const followCtx = buildCoachContext({
    query: 'e se eu atacar de TR?',
    conversationHistory: hist,
  });
  assert.equal(followCtx.mapKey, 'mirage');

  const followReply = buildDeterministicCoachReply('e se eu atacar de TR?', followCtx);
  assert.match(followReply.title, /MIRAGE/i);
  assert.match(followReply.body, /Plano TR na MIRAGE/i);

  assert.equal(detectNaturalIntent('mostra meu perfil').intent, 'stats');
  assert.equal(detectNaturalIntent('quem falta na call?').intent, 'calls_check');
  assert.equal(detectNaturalIntent('volta todo mundo pro geral').intent, 'calls_return');
  assert.equal(detectNaturalIntent('move os times pra call').intent, 'calls_move');
  assert.deepEqual(
    {
      intent: detectNaturalIntent('deu vitoria do Time B 13x11 na inferno').intent,
      winner: detectNaturalIntent('deu vitoria do Time B 13x11 na inferno').winner,
      score: detectNaturalIntent('deu vitoria do Time B 13x11 na inferno').score,
      mapQuery: detectNaturalIntent('deu vitoria do Time B 13x11 na inferno').mapQuery,
    },
    { intent: 'match_result', winner: 'B', score: '13-11', mapQuery: 'inferno' }
  );
  assert.equal(detectNaturalIntent('checa a steam 76561198000000001').steamTarget, '76561198000000001');
  assert.equal(detectNaturalIntent('substitui o @a pelo @b', { mentionsCount: 2 }).intent, 'sub');

  const insight = buildPostMatchCoachInsight({
    matchRecord: {
      map: 'Mirage',
      winner: 'Time A',
      score: '13-11',
      scoreWinner: 13,
      scoreLoser: 11,
      winnerPlayers: [{ id: '100000000000000001', nick: 'Alex' }],
      hasRealGsiStats: false,
    },
    profiles: { '100000000000000001': { streak: 3 } },
    matchHistory: [{ map: 'Mirage' }, { map: 'Mirage' }],
  });
  assert.match(insight, /Confronto equilibrado/i);
  assert.match(insight, /2º jogo/i);
  assert.match(insight, /\*\*Alex\*\* \(3x 🔥\)/);
});

test('Voice check, voiceStateUpdate auto-announce, achievements no !stats e botão Mudar Mapa RCON', async (t) => {
  const bot = createBot(t);
  const players = makePlayers(4);
  const mix = bot.getOrCreateMix('ch-vc', players[0], { id: 'MIX-VC1', name: 'Mix Call' });
  mix.players = [...players];
  bot.balanceTeams(mix);
  mix.phase = 'live';

  const readyRows = bot.buildMatchReadyButtons(mix);
  const rconCustomIds = readyRows[2].components.map((c) => c.toJSON().custom_id);
  assert.ok(rconCustomIds.includes(`rcon_changemap:${mix.id}`));

  const voiceMap = new Map([
    [players[0].id, { voice: { channelId: 'vc-1' } }],
    [players[1].id, { voice: { channelId: 'vc-1' } }],
    [players[2].id, { voice: { channelId: null } }],
    [players[3].id, { voice: { channelId: null } }],
  ]);

  let sentNotice = null;
  const mockGuild = {
    id: 'g-vc',
    members: {
      cache: voiceMap,
      fetch: async (id) => voiceMap.get(id) || null,
    },
  };
  bot.client.channels.cache.set('ch-vc', {
    send: async (msg) => { sentNotice = msg; },
  });

  let checkReply = null;
  await bot.prefixVoiceCheck({
    guild: mockGuild,
    channelId: 'ch-vc',
    reply: async (msg) => { checkReply = msg; },
  });
  assert.match(checkReply, /2\/4 em call/);
  assert.match(checkReply, new RegExp(players[2].id));

  voiceMap.set(players[2].id, { voice: { channelId: 'vc-1' } });
  voiceMap.set(players[3].id, { voice: { channelId: 'vc-1' } });
  await bot.handleVoiceStateUpdate(
    { channelId: null },
    { id: players[3].id, channelId: 'vc-1', guild: mockGuild }
  );
  assert.match(String(sentNotice), /Chamada completa!.*4\/4/);

  const badges = computePlayerAchievements(
    { wins: 12, losses: 4, mvps: 6, streak: 5 },
    [
      { map: 'Mirage', winnerPlayers: [{ id: '100000000000000001' }] },
      { map: 'Mirage', winnerPlayers: [{ id: '100000000000000001' }] },
      { map: 'Mirage', winnerPlayers: [{ id: '100000000000000001' }] },
    ],
    '100000000000000001'
  );
  assert.ok(badges.some((b) => b.includes('Imparável')));
  assert.ok(badges.some((b) => b.includes('Veterano')));
  assert.ok(badges.some((b) => b.includes('Colecionador de MVPs')));
  assert.ok(badges.some((b) => b.includes('Especialista Mirage')));

  bot.setPlayerProfile(players[0].id, { level: 18, username: players[0].username, wins: 12, losses: 4, mvps: 6, streak: 5 });
  const statsEmbed = bot.buildUserStatsEmbed({
    id: players[0].id,
    username: players[0].username,
    displayName: players[0].displayName,
    displayAvatarURL: () => '',
  }).toJSON();
  assert.ok(statsEmbed.fields.some((f) => f.name.includes('Conquistas Desbloqueadas') && f.value.includes('Imparável')));
});

test('Pack Treino Completo LXN: shared/treinoCfg, AI Q&A e anexos do Discord (!treino)', async (t) => {
  const defaultCfg = buildTreinoCfg();
  assert.match(defaultCfg, /bind "p" "sv_rethrow_last_grenade"/);
  assert.match(defaultCfg, /alias "mirage_s10" "setpos 1296\.00 -352\.00 -168\.00; setang 0\.00 -155\.00 0\.00"/);
  assert.match(defaultCfg, /alias "mirage" ".*unbind KP_DEL; unbind KP_ENTER; unbind KP_PLUS; unbind KP_MINUS; unbind KP_MULTIPLY;/);
  assert.match(defaultCfg, /alias "cache_s1" "setpos 3019\.30 225\.40 1616\.00; setang 0\.00 -176\.30 0\.00"/);
  assert.match(defaultCfg, /alias "cache" ".*unbind KP_6;.*unbind KP_DEL; unbind KP_ENTER;/);
  assert.match(defaultCfg, /alias "anubis_s11" "setpos -416\.00 -1696\.00 2\.00; setang 0\.00 95\.00 0\.00"/);
  assert.match(defaultCfg, /bind KP_DEL anubis_s11/);
  assert.match(defaultCfg, /alias "dust2_s15" "setpos -332\.00 -754\.00 78\.90; setang 0\.00 85\.00 0\.00"/);
  assert.match(defaultCfg, /bind KP_PLUS dust2_s13; bind KP_MINUS dust2_s14; bind KP_MULTIPLY dust2_s15/);
  assert.match(defaultCfg, /alias "train_s1" "setpos -1955\.00 1326\.00 -172\.13; setang 0\.00 -15\.00 0\.00"/);
  assert.match(defaultCfg, /alias "overpass_s11" "setpos -1271\.00 -3262\.00 266\.20; setang 0\.00 75\.00 0\.00"/);
  assert.match(defaultCfg, /alias "office" ".*unbind KP_6; unbind KP_7; unbind KP_8; unbind KP_9; unbind KP_0; unbind KP_DEL; unbind KP_ENTER;/);
  assert.match(defaultCfg, /alias "italy_s5"/);
  assert.match(defaultCfg, /alias "reset" "unbind KP_1;.*unbind KP_DEL; unbind KP_ENTER; unbind KP_PLUS; unbind KP_MINUS; unbind KP_MULTIPLY; exec autoexec;/);

  const customCfg = buildTreinoCfg({
    rethrow: 'alt"; quit',
    noclip: 'v',
    autoexecName: 'minha_cfg; drop',
  });
  assert.match(customCfg, /bind "altquit" "sv_rethrow_last_grenade"/);
  assert.match(customCfg, /bind "v" "noclip"/);
  assert.match(customCfg, /exec minha_cfgdrop;/);
  const guiaMd = buildTreinoLeiaMeMd({ rethrow: 'alt' });
  assert.equal(guiaMd.includes('**ALT**'), true);
  assert.equal(guiaMd.includes('instalar-treino.bat'), true);
  assert.equal(guiaMd.includes('**15 spawns TR** (Numpad `1–0, Del, Enter, + - *`)'), true);
  assert.equal(guiaMd.includes('**10 spawns TR** (Numpad `1–0`)'), true);
  assert.match(buildTreinoRconCommands(), /sv_cheats 1/);
  assert.equal(resolveTreinoMapKey('d2'), 'dust2');
  assert.equal(resolveTreinoMapKey('ovp'), 'overpass');
  assert.equal(resolveTreinoMapKey('office'), 'office');
  assert.equal(resolveTreinoMapKey('italy'), 'italy');

  const coachKeyReply = buildDeterministicCoachReply('qual tecla repete a smoke no treino?', {});
  assert.match(coachKeyReply.body, /Repetir última granada/);
  assert.equal(detectNaturalIntent('quero arquivo de treino na ancient').intent, 'treino');
  assert.equal(detectNaturalIntent('quero arquivo de treino na ancient').mapQuery, 'ancient');

  const bot = createBot(t);
  const sentSequence = [];
  await bot.prefixTreino(
    {
      reply: async (p) => { sentSequence.push({ kind: 'reply', payload: p }); return p; },
      channel: {
        send: async (p) => { sentSequence.push({ kind: 'channel', payload: p }); return p; },
      },
    },
    'ancient'
  );
  assert.equal(sentSequence.length, 2);
  // 1ª mensagem: Guia de instalação em texto puro (sem anexos acima)
  assert.equal(sentSequence[0].kind, 'reply');
  assert.equal(sentSequence[0].payload.files, undefined);
  assert.match(sentSequence[0].payload.content, /Instalação/);
  assert.match(sentSequence[0].payload.content, /exec treino; ancient/);
  // 2ª mensagem (última, abaixo do guia): arquivos .cfg + .txt e botões
  assert.equal(sentSequence[1].kind, 'channel');
  assert.equal(sentSequence[1].payload.files.length, 2);
  assert.equal(sentSequence[1].payload.files[0].name, 'treino.cfg');
  assert.equal(sentSequence[1].payload.files[1].name, 'LEIA-ME-Treino.txt');
  const buttons = sentSequence[1].payload.components[0].components.map((c) => c.toJSON());
  assert.ok(buttons.some((b) => String(b.url || '').includes('/?treino=1')));
  assert.ok(buttons.some((b) => b.custom_id === 'treino_rcon_apply'));

  const panelPayload = bot.buildOfficialPanelPayload();
  assert.equal(panelPayload.components[0].components.length, 4);
  assert.equal(panelPayload.components[1].components.length, 4);
  const helpPayload = bot.buildHelpPayload();
  assert.equal(helpPayload.embeds[0].toJSON().fields.length, 6);

  // Botão de treino no menu principal do !mix (buildLobbyButtons + handleButtonInteraction)
  const emptyMix = { id: 'MIX-TESTE-TREINO', channelId: 'ch-treino', players: [], waitlist: [], balanceMode: 'balanced' };
  const lobbyRows = bot.buildLobbyButtons(emptyMix);
  const row3Buttons = lobbyRows[2].components.map((c) => c.toJSON());
  const treinoBtn = row3Buttons.find((b) => b.custom_id === 'mix_treino:MIX-TESTE-TREINO');
  assert.ok(treinoBtn, 'Menu principal do !mix deve incluir botão Treino LXN');
  assert.equal(Boolean(treinoBtn.disabled), false);

  const btnCalls = [];
  await bot.handleButtonInteraction({
    customId: 'mix_treino:MIX-TESTE-TREINO',
    channelId: 'ch-treino',
    user: { id: 'u-1', username: 'Alex' },
    reply: async (p) => { btnCalls.push({ kind: 'reply', payload: p }); return p; },
    followUp: async (p) => { btnCalls.push({ kind: 'followUp', payload: p }); return p; },
  });
  assert.equal(btnCalls.length, 2);
  assert.equal(btnCalls[0].kind, 'reply');
  assert.equal(btnCalls[0].payload.ephemeral, true);
  assert.equal(btnCalls[0].payload.files, undefined);
  assert.equal(btnCalls[1].kind, 'followUp');
  assert.equal(btnCalls[1].payload.ephemeral, true);
  assert.equal(btnCalls[1].payload.files.length, 2);
  assert.equal(btnCalls[1].payload.files[0].name, 'treino.cfg');
  assert.equal(btnCalls[1].payload.files[1].name, 'LEIA-ME-Treino.txt');
});

test('CS2NewsRadar: detecta ingles disfarcado, conserva termos do CS2 e inclui botao para pagina no site', async () => {
  const { CS2NewsRadarService } = await import('../server/cs2NewsRadar.js');
  const radar = new CS2NewsRadarService();

  // Nunca considerar ingles misto com poucas palavras PT como traduzido
  const mixedPartial =
    'Corrigido a bug where players could drop weapons outside Bombsite A on Mirage.\n' +
    'Adicionado various fixes for Smoke and Flashbang when clipping.';
  assert.equal(radar.isAlreadyPortuguese(mixedPartial), false);

  const realPtBr =
    'Corrigido um problema onde os jogadores podiam ver através da Smoke na Mirage.\n' +
    'Adicionado suporte para gravação de demos no modo Premier.';
  assert.equal(radar.isAlreadyPortuguese(realPtBr), true);

  // Proteção e restauração de termos do jogo
  const rawEn = 'Fixed Sub-tick timing on Mirage when throwing Smoke or Flashbang with AK-47.';
  const masked = radar.protectCs2Terms(rawEn);
  assert.equal(masked.includes('Mirage'), false);
  assert.equal(masked.includes('Sub-tick'), false);
  assert.equal(masked.includes('AK-47'), false);
  assert.equal(radar.restoreCs2Terms(masked), rawEn);

  // Tradução via Gemini (mock fetch) preservando termos técnicos + geração de embed com link do site
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('generativelanguage.googleapis.com')) {
      return {
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      title: 'Notas de Atualização do CS2 (18/11/2026)',
                      lines: [
                        'Corrigido um problema de colisão com Smoke no Bombsite A da Mirage.',
                        'Melhorado o registro de tiros com AK-47 no sistema Sub-tick em partidas Premier.',
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
      };
    }
    throw new Error(`Unexpected fetch in test: ${url}`);
  };

  try {
    radar.setGeminiApiKeyProvider(() => 'fake-test-gemini-key');
    const translated = await radar.formatAndTranslatePatch(
      'gid-test-gemini-999',
      'Release Notes for 11/18/2026',
      '[ GAMEPLAY ]\n[*]Fixed Smoke collision at Mirage Bombsite A.[/*]\n[*]Improved AK-47 hit registration on Sub-tick Premier servers.[/*]'
    );

    assert.equal(translated.translationSource, 'gemini');
    assert.match(translated.translatedTitle, /Notas de Atualização do CS2/);
    assert.match(translated.formattedNotes, /JOGABILIDADE/);
    assert.match(translated.formattedNotes, /Mirage/);
    assert.match(translated.formattedNotes, /Smoke/);
    assert.match(translated.formattedNotes, /AK-47/);
    assert.match(translated.formattedNotes, /Sub-tick/);
    assert.match(translated.formattedNotes, /Premier/);
    assert.equal(translated.sections.length, 1);
    assert.equal(translated.sections[0].items.length, 2);

    const { embeds, components } = radar.buildEmbed(
      {
        gid: 'gid-test-gemini-999',
        title: translated.translatedTitle,
        url: 'https://store.steampowered.com/news/app/730',
        date: 1763480000,
        formattedDate: '18/11/2026, 11:00',
        formattedNotes: translated.formattedNotes,
        translationSource: 'gemini',
      },
      'https://cs2mixhub.example/?view=updates'
    );
    assert.equal(embeds.length, 1);
    const embedButtons = components[0].components.map((c) => c.toJSON());
    assert.ok(embedButtons.some((b) => String(b.url || '').includes('?view=updates')));
    assert.ok(embedButtons.some((b) => b.label === 'Ler no Site (PT-BR)'));

    // Fonte primária: Steam Comunidade PT-BR (ajaxgetpartnereventspageable lang=22)
    globalThis.fetch = async (url) => {
      if (String(url).includes('ajaxgetpartnereventspageable')) {
        return {
          ok: true,
          json: async () => ({
            success: 1,
            events: [
              {
                gid: 'gid-test-steam-ptbr-777',
                event_type: 12,
                announcement_body: {
                  gid: 'gid-test-steam-ptbr-778',
                  language: 22,
                  posttime: 1794958807,
                  headline: 'Detalhes da atualização de 17/11/2026',
                  body: '[video poster="https://cdn.example/poster.png" autoplay="true"][/video]\n[b][Mundial Singapura 2026][/b][list]\n[*] Central disponível.[/list]\n[b][Mapas][/b][list]\n[*] Adição do mapa Cobblestone aos servidores oficiais.[/list]\n[b][Diversos][/b][list]\n[*] Correção de problema de navegação dos bots.[/list]',
                },
              },
            ],
          }),
        };
      }
      throw new Error(`Unexpected fetch: ${url}`);
    };
    const officialSteam = await radar.fetchRecentUpdates({ limit: 2, forceRefresh: true });
    assert.equal(officialSteam.updates.length, 1);
    const ev = officialSteam.updates[0];
    assert.equal(ev.translationSource, 'valve-ptbr');
    assert.equal(ev.title, 'Detalhes da atualização de 17/11/2026');
    assert.equal(ev.bannerImage, 'https://cdn.example/poster.png');
    assert.match(ev.url, /store\.steampowered\.com\/news\/app\/730\/view\/gid-test-steam-ptbr-777/);
    assert.match(ev.formattedNotes, /Cobblestone/);
    assert.equal(ev.formattedNotes.includes('[video'), false);
    assert.equal(ev.formattedNotes.includes('[LIST]'), false);
    assert.equal(ev.sections.length, 3);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Auditoria Bot Prioridade 1-3: permissoes, pull voice, isolamento multi-guild, MD3 veto, Rei do Servidor, historico e freeGames', async (t) => {
  // 1. DISCORD_BOT_PERMISSIONS includes ManageChannels (16)
  assert.equal(DISCORD_BOT_PERMISSIONS, '285477904');
  assert.equal((BigInt(DISCORD_BOT_PERMISSIONS) & PermissionsBitField.Flags.ManageChannels) === PermissionsBitField.Flags.ManageChannels, true);

  const bot = createBot(t);

  // 2. executePullFromVoiceChannel works with member voice channel and configured lobbyVoiceId, and resolveVoiceChannelsForGuild preserves lobbyVoiceId
  const mixPull = bot.getOrCreateMix('ch-pull-fix', { id: '100000000000000001', username: 'Creator' }, { id: 'MIX-PULLFIX', guildId: 'g-pull' });
  mixPull.players = [];
  const vcMembers = new Map([
    ['100000000000000001', { id: '100000000000000001', displayName: 'Creator', user: { id: '100000000000000001', username: 'Creator' } }],
    ['100000000000000002', { id: '100000000000000002', displayName: 'Friend', user: { id: '100000000000000002', username: 'Friend' } }],
  ]);
  bot.config.guildVoiceChannels = {
    'g-pull': { lobbyVoiceId: 'vc-lobby', teamAVoiceId: 'vc-a', teamBVoiceId: 'vc-b' },
  };
  const pullGuild = {
    id: 'g-pull',
    name: 'Guild Pull',
    members: { fetchMe: async () => ({ permissions: new PermissionsBitField([PermissionsBitField.Flags.ManageChannels]) }) },
    channels: {
      cache: new Map([
        ['vc-lobby', { id: 'vc-lobby', name: 'Lobby Geral', members: vcMembers }],
        ['vc-a', { id: 'vc-a', name: 'Time A', parentId: 'cat-1' }],
        ['vc-b', { id: 'vc-b', name: 'Time B', parentId: 'cat-1' }],
      ]),
      fetch: async (id) => pullGuild.channels.cache.get(id) || null,
    },
  };
  const resolvedVc = await bot.resolveVoiceChannelsForGuild(pullGuild);
  assert.equal(resolvedVc.lobbyVoiceId, 'vc-lobby');
  assert.equal(bot.config.guildVoiceChannels['g-pull'].lobbyVoiceId, 'vc-lobby');

  const pullRes = await bot.executePullFromVoiceChannel(mixPull, pullGuild, { voice: { channel: null } }, { id: 'ch-pull-fix' });
  assert.equal(pullRes.success, true);
  assert.equal(mixPull.players.length, 2);

  // 3. Permission guards & multi-guild isolation
  const randomUser = { id: '777777777777777771', username: 'Random' };
  const adminMember = { id: '888888888888888881', permissions: new PermissionsBitField([PermissionsBitField.Flags.Administrator]) };
  const plainMember = { id: randomUser.id, permissions: new PermissionsBitField([]) };

  let callsDenied = null;
  await bot.cmdCalls({
    guild: { id: 'g-perm' },
    guildId: 'g-perm',
    user: randomUser,
    member: plainMember,
    options: { getChannel: (n) => (n === 'lobby' ? { id: 'vc-x' } : null) },
    reply: async (p) => { callsDenied = p; },
  });
  assert.match(callsDenied.content, /Apenas administradores/);

  let ipDenied = null;
  await bot.handleButtonInteraction({
    customId: 'mix_set_ip:MIX-PULLFIX',
    channelId: 'ch-pull-fix',
    guild: { id: 'g-pull' },
    user: randomUser,
    member: plainMember,
    reply: async (p) => { ipDenied = p; },
  });
  assert.match(ipDenied.content, /Apenas administradores/);

  let panelDenied = null;
  await bot.cmdSendPermanentPanel({
    guild: { id: 'g-perm' },
    user: randomUser,
    member: plainMember,
    reply: async (p) => { panelDenied = p; },
  });
  assert.match(panelDenied.content, /Apenas administradores/);

  let winDenied = null;
  await bot.cmdMatchResult({
    channelId: 'ch-pull-fix',
    guild: { id: 'g-pull' },
    user: randomUser,
    member: plainMember,
    options: { getString: () => 'A' },
    reply: async (p) => { winDenied = p; },
  });
  assert.match(winDenied.content, /Apenas administradores/);

  // Guild serverConnect isolation & deals never falling back to #geral
  bot.config.serverConnect = '';
  bot.setGuildServerConnect('g-A', '10.0.0.1:27015');
  bot.setGuildServerConnect('g-B', '10.0.0.2:27016');
  assert.equal(bot.getGuildServerConnect('g-A'), '10.0.0.1:27015');
  assert.equal(bot.getGuildServerConnect('g-B'), '10.0.0.2:27016');

  const noDealsCache = new Map([['ch-gen', { id: 'ch-gen', name: 'geral', isTextBased: () => true }]]);
  noDealsCache.find = (fn) => {
    for (const v of noDealsCache.values()) {
      if (fn(v)) return v;
    }
    return undefined;
  };
  const noDealsChannel = await bot.getOrCreateDealsChannel({
    id: 'g-nodeals',
    name: 'No Deals',
    members: { fetchMe: async () => ({ permissions: new PermissionsBitField([]) }) },
    channels: { cache: noDealsCache },
  });
  assert.equal(noDealsChannel, null);

  // 4. Full MD3 Pick & Ban flow in Discord
  const md3Mix = bot.getOrCreateMix('ch-md3', { id: '100000000000000001', username: 'CapA' }, { id: 'MIX-MD3TEST', format: 'MD3', guildId: 'g-pull' });
  md3Mix.players = Array.from({ length: 10 }, (_, idx) => ({
    id: `10000000000000000${idx + 1}`.slice(0, 18),
    username: `P${idx + 1}`,
    displayName: `P${idx + 1}`,
    level: 20 - idx,
  }));
  bot.balanceTeams(md3Mix);
  md3Mix.phase = 'veto';
  md3Mix.veto.remainingMaps = [...OFFICIAL_MAPS.slice(0, 7)];

  const clickVeto = async (actorUser, mapId) => {
    let out = null;
    await bot.handleButtonInteraction({
      customId: `veto_ban:MIX-MD3TEST:${mapId}`,
      channelId: 'ch-md3',
      guild: { id: 'g-pull' },
      user: actorUser,
      member: { id: actorUser.id, permissions: new PermissionsBitField([]) },
      update: async (p) => { out = p; },
      reply: async (p) => { out = p; },
    });
    return out;
  };
  const capAUser = { id: md3Mix.teamA.captain.id, username: md3Mix.teamA.captain.username };
  const capBUser = { id: md3Mix.teamB.captain.id, username: md3Mix.teamB.captain.username };
  const poolIds = md3Mix.veto.remainingMaps.map((m) => m.id);

  await clickVeto(capAUser, poolIds[0]); // Ban 1 (A)
  await clickVeto(capBUser, poolIds[1]); // Ban 2 (B)
  // Step 3 is Pick 1 -> buildVetoButtons should show green Success "Escolher ..."
  const pickButtons = bot.buildVetoButtons(md3Mix)[0].components.map((c) => c.toJSON());
  assert.match(pickButtons[0].label, /^Escolher /);
  await clickVeto(capAUser, poolIds[2]); // Pick 1 (A)
  await clickVeto(capBUser, poolIds[3]); // Pick 2 (B)
  await clickVeto(capAUser, poolIds[4]); // Ban 3 (A)
  await clickVeto(capBUser, poolIds[5]); // Ban 4 (B) -> leaves poolIds[6] as Decider (Mapa 3)!

  assert.equal(md3Mix.phase, 'side_pick');
  assert.equal(md3Mix.veto.pickedMaps.length, 2);
  assert.equal(md3Mix.veto.deciderMap.id, poolIds[6]);
  assert.equal(md3Mix.veto.seriesMaps.length, 3);
  assert.equal(md3Mix.finalMap.id, poolIds[2]);

  // 5. Rei do Servidor exclusive by userId (removes role from previous king)
  const makeRoleMember = (id, initialRoles = []) => {
    const roleSet = new Set(initialRoles);
    return {
      id,
      roles: {
        cache: { has: (rid) => roleSet.has(rid) },
        add: async (role) => roleSet.add(role.id),
        remove: async (role) => roleSet.delete(role.id),
      },
    };
  };
  const kingRole = { id: 'role-king', name: 'Rei do Servidor' };
  const oldKingId = '100000000000000011';
  const newKingId = '100000000000000012';
  const oldKingMember = makeRoleMember(oldKingId, ['role-king']);
  const newKingMember = makeRoleMember(newKingId, []);
  const kingGuild = {
    members: {
      me: adminMember,
      cache: new Map([[oldKingId, oldKingMember], [newKingId, newKingMember]]),
      fetch: async (id) => kingGuild.members.cache.get(id) || null,
    },
    roles: {
      cache: [kingRole],
      create: async ({ name }) => ({ id: `role-${name}`, name }),
    },
  };
  // Note Map.prototype needs .filter for cache; wrap Map with filter helper like Discord Collection
  kingGuild.members.cache.filter = (fn) => {
    const out = [];
    for (const [k, v] of kingGuild.members.cache.entries()) {
      if (fn(v, k)) out.push([k, v]);
    }
    return out;
  };
  await bot.checkAndAwardTierRoles(
    kingGuild,
    [{ id: newKingId, username: 'SameName' }, { id: oldKingId, username: 'SameName' }],
    {
      [oldKingId]: { username: 'SameName', wins: 12, mvps: 1 },
      [newKingId]: { username: 'SameName', wins: 18, mvps: 2 },
    }
  );
  assert.equal(newKingMember.roles.cache.has('role-king'), true);
  assert.equal(oldKingMember.roles.cache.has('role-king'), false);

  // 6. buildMatchHistoryEmbed includes matches with >= 2 players (e.g. 2v2) consistently with /ranking
  const sampleHistory = [
    {
      id: 'HIST-2V2',
      timestamp: Date.now(),
      map: 'Mirage',
      score: '13-8',
      winner: 'Time A',
      winnerPlayers: [{ id: '1', nick: 'A1' }, { id: '2', nick: 'A2' }],
      loserPlayers: [{ id: '3', nick: 'B1' }, { id: '4', nick: 'B2' }],
      declaredBy: 'CapA',
    },
  ];
  const origLoad = bot.loadMatchHistory;
  bot.loadMatchHistory = () => sampleHistory;
  const histEmbed = bot.buildMatchHistoryEmbed(6).toJSON();
  bot.loadMatchHistory = origLoad;
  assert.equal(histEmbed.fields.length, 1);
  assert.match(histEmbed.fields[0].name, /2v2/);

  // 7. freeGamesRadar.buildEmbed shows honest unavailable message with no fake games
  const unavailEmbed = freeGamesRadar.buildEmbed({ activeFree: [], upcomingFree: [], unavailable: true }).embeds[0].toJSON();
  assert.match(unavailEmbed.title, /EPIC GAMES STORE/);
  assert.equal(unavailEmbed.title.includes('STEAM'), false);
  assert.equal(unavailEmbed.fields.some((f) => f.name.includes('Idle Champions')), false);
  assert.equal(unavailEmbed.fields.some((f) => f.name.includes('indisponível')), true);
});

test('HardwareDealsManager deduplicates, detects price drops/Black Friday and enforces daily BRT caps', async (t) => {
  const manager = new HardwareDealsManager({
    stateFile: path.join(tmpDataDir, 'hardwareDealsState.isolated.json'),
  });

  const baseLiveDeals = [
    {
      id: 'kabum-rtx-4060',
      title: 'Placa de Vídeo RTX 4060 8GB',
      store: 'kabum',
      storeBadge: '🟠 KaBuM!',
      oldPrice: 2399,
      price: 2000,
      discountPct: 17,
      link: 'https://www.kabum.com.br/produto/1001/rtx-4060',
      isLive: true,
      inStock: true,
    },
    {
      id: 'kabum-mouse-gpx',
      title: 'Mouse Logitech G Pro X Superlight',
      store: 'kabum',
      storeBadge: '🟠 KaBuM!',
      oldPrice: 799,
      price: 650,
      discountPct: 19,
      link: 'https://www.kabum.com.br/produto/1002/gpx',
      isLive: true,
      inStock: true,
    },
  ];

  // November timestamps in BRT (UTC-3): 12:10 BRT = 15:10Z, 15:00 BRT = 18:00Z, 19:15 BRT = 22:15Z
  const t1210 = Date.parse('2026-11-20T15:10:00Z');
  const t1240 = Date.parse('2026-11-20T15:40:00Z');
  const t1500 = Date.parse('2026-11-20T18:00:00Z');
  const t1915 = Date.parse('2026-11-20T22:15:00Z');
  const t2230 = Date.parse('2026-11-21T01:30:00Z');

  assert.equal(getBrtDateParts(t1210).hour, 12);
  assert.equal(isBlackFridaySeason(t1210), true);

  // 1. First regular window (12h BRT) returns fresh deals
  const gate1 = manager.canSendDropToGuild('g-deals', { kind: 'regular', now: t1210 });
  assert.equal(gate1.allowed, true);
  assert.equal(gate1.slot, '12h');
  assert.equal(gate1.isBlackFriday, true);

  const first = manager.filterFreshAndPriceDropDeals('g-deals', baseLiveDeals, { now: t1210 });
  assert.equal(first.length, 2);
  assert.equal(first.every((d) => d.isNew), true);
  manager.recordPostedDeals('g-deals', first, { kind: 'regular', slot: gate1.slot, now: t1210 });

  // 2. Identical deals/prices later the same day are suppressed (0 repeats)
  const gateSameSlot = manager.canSendDropToGuild('g-deals', { kind: 'regular', now: t1240 });
  assert.equal(gateSameSlot.allowed, false);
  assert.equal(gateSameSlot.reason, 'slot_already_sent');

  const gateOutside = manager.canSendDropToGuild('g-deals', { kind: 'regular', now: t1500 });
  assert.equal(gateOutside.allowed, false);
  assert.equal(gateOutside.reason, 'outside_window');

  const repeated = manager.filterFreshAndPriceDropDeals('g-deals', baseLiveDeals, { now: t1915 });
  assert.equal(repeated.length, 0);

  // Tiny insignificant price noise (R$ 2000 -> R$ 1990 = -0.5%, -R$ 10) must NOT re-trigger
  const minorDip = [
    { ...baseLiveDeals[0], price: 1990 },
    baseLiveDeals[1],
  ];
  assert.equal(manager.filterFreshAndPriceDropDeals('g-deals', minorDip, { now: t1915 }).length, 0);

  // 3. Real price drop (R$ 2000 -> R$ 1799, -R$ 201 / -10%) triggers CAIU MAIS alert
  const droppedDeals = [
    { ...baseLiveDeals[0], price: 1799 },
    baseLiveDeals[1],
  ];
  const dropResult = manager.filterFreshAndPriceDropDeals('g-deals', droppedDeals, { now: t1915, priceDropOnly: true });
  assert.equal(dropResult.length, 1);
  assert.equal(dropResult[0].id, 'kabum-rtx-4060');
  assert.equal(dropResult[0].isPriceDrop, true);
  assert.equal(dropResult[0].previousPrice, 2000);
  assert.equal(dropResult[0].dropBrl, 201);
  assert.equal(dropResult[0].dropPct, 10);
  assert.equal(dropResult[0].isNewLowest, true);

  const dropEmbedJson = manager.buildDealsEmbed(dropResult, { color: 0xf97316 }).toJSON();
  assert.match(dropEmbedJson.fields[0].value, /CAIU MAIS!/);
  assert.match(dropEmbedJson.fields[0].value, /Menor preço registrado/);

  // 4. After recording R$ 1799, polling R$ 1799 again stays silent until it drops even more
  const priceDropGate1 = manager.canSendDropToGuild('g-deals', { kind: 'price_drop', now: t1915 });
  assert.equal(priceDropGate1.allowed, true);
  manager.recordPostedDeals('g-deals', dropResult, { kind: 'price_drop', now: t1915 });
  assert.equal(manager.filterFreshAndPriceDropDeals('g-deals', droppedDeals, { now: t2230 }).length, 0);

  // 5. Black Friday (November) allows flash >= 30% OFF new deal on price_drop check, ignores 15% OFF
  const bfCandidates = [
    {
      id: 'kabum-flash-bf',
      title: 'Monitor 240Hz Black Friday',
      store: 'kabum',
      oldPrice: 2000,
      price: 1300,
      discountPct: 35,
      link: 'https://www.kabum.com.br/produto/1003/monitor-bf',
      isLive: true,
      inStock: true,
    },
    {
      id: 'kabum-normal-15',
      title: 'Teclado Comum 15% OFF',
      store: 'kabum',
      oldPrice: 200,
      price: 170,
      discountPct: 15,
      link: 'https://www.kabum.com.br/produto/1004/teclado',
      isLive: true,
      inStock: true,
    },
  ];
  const bfFlash = manager.filterFreshAndPriceDropDeals('g-deals', bfCandidates, { now: t2230, priceDropOnly: true });
  assert.equal(bfFlash.length, 1);
  assert.equal(bfFlash[0].id, 'kabum-flash-bf');
  assert.equal(bfFlash[0].isFlashDeal, true);

  // November allows 2nd price_drop after 3h, then blocks 3rd on the same day
  const priceDropGate2 = manager.canSendDropToGuild('g-deals', { kind: 'price_drop', now: t2230 });
  assert.equal(priceDropGate2.allowed, true);
  manager.recordPostedDeals('g-deals', bfFlash, { kind: 'price_drop', now: t2230 });

  const priceDropGate3 = manager.canSendDropToGuild('g-deals', { kind: 'price_drop', now: t2230 + 1 * 3600000 });
  assert.equal(priceDropGate3.allowed, false);
  assert.equal(priceDropGate3.reason, 'daily_price_drop_cap');

  // Next BRT calendar day (02:30 BRT) resets daily counters cleanly
  const nextDayReset = manager.canSendDropToGuild('g-deals', { kind: 'price_drop', now: t2230 + 4 * 3600000 });
  assert.equal(nextDayReset.allowed, true);

  // Outside November (October): price_drop caps at 1/day and 19h regular slot caps at 2/day
  const octMorning = Date.parse('2026-10-15T15:10:00Z'); // 12:10 BRT
  const octAfternoon = Date.parse('2026-10-15T18:40:00Z'); // 15:40 BRT
  const octEvening = Date.parse('2026-10-15T22:15:00Z'); // 19:15 BRT
  assert.equal(isBlackFridaySeason(octMorning), false);

  manager.recordPostedDeals('g-oct', [baseLiveDeals[0]], { kind: 'price_drop', now: octMorning });
  const octSecondDrop = manager.canSendDropToGuild('g-oct', { kind: 'price_drop', now: octEvening });
  assert.equal(octSecondDrop.allowed, false);
  assert.equal(octSecondDrop.reason, 'daily_price_drop_cap');

  const reg1 = manager.canSendDropToGuild('g-oct', { kind: 'regular', now: octMorning });
  assert.equal(reg1.allowed, true);
  assert.equal(reg1.slot, '12h');
  manager.recordPostedDeals('g-oct', [baseLiveDeals[0]], { kind: 'regular', slot: '12h', now: octMorning });

  const reg2 = manager.canSendDropToGuild('g-oct', { kind: 'regular', now: octEvening });
  assert.equal(reg2.allowed, true);
  assert.equal(reg2.slot, '19h');
  manager.recordPostedDeals('g-oct', [baseLiveDeals[1]], { kind: 'regular', slot: '19h', now: octEvening });

  // Attempt extra regular drop later same window -> capped at 2/day
  const reg3 = manager.canSendDropToGuild('g-oct', { kind: 'regular', now: octEvening + 20 * 60000, regularSlots: [12, 19, 20] });
  assert.equal(reg3.allowed, false);
  assert.equal(reg3.reason, 'daily_regular_cap');
  assert.equal(manager.canSendDropToGuild('g-oct', { kind: 'regular', now: octAfternoon }).reason, 'outside_window');

  // 6. Integration with DiscordBotManager: zero boot timeout spam & silent skip when nothing is new
  const bot = createBot(t);
  bot.client.isReady = () => true;
  const sentPayloads = [];
  const dealsChannel = {
    id: 'ch-ofertas-test',
    name: 'ofertas-gamer',
    isTextBased: () => true,
    send: async (payload) => {
      sentPayloads.push(payload);
      return { id: `msg-${sentPayloads.length}` };
    },
  };
  const testGuild = {
    id: 'g-bot-deals',
    name: 'Guild Ofertas',
    channels: {
      cache: {
        get: (id) => (id === 'ch-ofertas-test' ? dealsChannel : null),
        find: (fn) => (fn(dealsChannel) ? dealsChannel : undefined),
      },
      fetch: async (id) => (id === 'ch-ofertas-test' ? dealsChannel : null),
    },
  };
  bot.client.guilds.cache.set('g-bot-deals', testGuild);
  bot.config.dealsChannels = { 'g-bot-deals': 'ch-ofertas-test' };
  bot.config.dealsEnabledGuilds = { 'g-bot-deals': true };

  // startScheduledDealsMonitor must NOT create _initialDealsTimeout (zero restart spam)
  bot.startScheduledDealsMonitor();
  assert.equal(bot._initialDealsTimeout, null);

  // Regular window 12h posts once
  const botCandidates = [
    {
      id: 'kabum-bot-ssd',
      title: 'SSD NVMe 1TB Teste',
      store: 'kabum',
      storeBadge: '🟠 KaBuM!',
      oldPrice: 600,
      price: 450,
      discountPct: 25,
      link: 'https://www.kabum.com.br/produto/9001/ssd',
      isLive: true,
      inStock: true,
    },
  ];
  const r1 = await bot.dispatchAutomaticDealsDrop('all', { now: t1210, candidateDeals: botCandidates });
  assert.equal(r1.sentGuilds, 1);
  assert.equal(sentPayloads.length, 1);

  // Next regular window 19h with identical deal/price stays silent (0 new messages)
  const r2 = await bot.dispatchAutomaticDealsDrop('all', { now: t1915, candidateDeals: botCandidates });
  assert.equal(r2.sentGuilds, 0);
  assert.equal(sentPayloads.length, 1);

  // Price drop (R$ 450 -> R$ 379, -16%) triggers extra price_drop alert!
  const botDroppedCandidates = [{ ...botCandidates[0], price: 379, discountPct: 37 }];
  const r3 = await bot.dispatchAutomaticDealsDrop('all', {
    mode: 'price_drop',
    now: t1915,
    candidateDeals: botDroppedCandidates,
  });
  assert.equal(r3.sentGuilds, 1);
  assert.equal(sentPayloads.length, 2);
  assert.match(sentPayloads[1].embeds[0].toJSON().title, /QUEDA DE PREÇO|BLACK FRIDAY/);

  // 7. Strict link/store/stock trust validation (blocks search links, untrusted domains & sold-out items)
  assert.equal(manager.isValidTrustedDeal({
    id: 'fake-search-pichau',
    price: 1899,
    inStock: true,
    link: 'https://www.pichau.com.br/search?q=rtx-4060',
  }), false);
  assert.equal(manager.isValidTrustedDeal({
    id: 'fake-search-terabyte',
    price: 399,
    inStock: true,
    link: 'https://www.terabyteshop.com.br/busca?busca=ssd',
  }), false);
  assert.equal(manager.isValidTrustedDeal({
    id: 'untrusted-host',
    price: 500,
    inStock: true,
    link: 'https://loja-suspeita.xyz/produto/123',
  }), false);
  assert.equal(manager.isValidTrustedDeal({
    id: 'sold-out-kabum',
    price: 719.9,
    inStock: false,
    stock: 0,
    link: 'https://www.kabum.com.br/produto/470024/cadeira-esgotada',
  }), false);
  assert.equal(manager.isValidTrustedDeal({
    id: 'kabum-zero-stock',
    price: 719.9,
    inStock: true,
    stock: 0,
    link: 'https://www.kabum.com.br/produto/470024/cadeira-esgotada',
  }), false);

  const rejectedByFilter = manager.filterFreshAndPriceDropDeals('g-trust-check', [
    { id: 's1', title: 'Busca Pichau', price: 1899, inStock: true, isLive: true, link: 'https://www.pichau.com.br/search?q=rtx' },
    { id: 's2', title: 'Esgotado', price: 999, inStock: false, stock: 0, isLive: true, link: 'https://www.kabum.com.br/produto/470024/x' },
    { id: 's3', title: 'Fake site', price: 999, inStock: true, isLive: true, link: 'https://loja-suspeita.xyz/produto/123' },
  ], { now: t1210 });
  assert.equal(rejectedByFilter.length, 0);

  // parseKabumProductItem validates stock/flags, builds direct URL and extracts real stamp coupon
  assert.equal(manager.parseKabumProductItem({ id: 1, attributes: { available: false, stock: 5, price: 100, title: 'Off' } }), null);
  assert.equal(manager.parseKabumProductItem({ id: 2, attributes: { available: true, stock: 0, price: 100, title: 'Zero' } }), null);
  assert.equal(manager.parseKabumProductItem({ id: 3, attributes: { available: true, stock: 5, is_openbox: true, price: 100, title: 'OB' } }), null);
  assert.equal(manager.parseKabumProductItem({ id: 4, attributes: { available: true, stock: 5, is_pre_order: true, price: 100, title: 'PO' } }), null);

  const parsedReal = manager.parseKabumProductItem({
    id: 475651,
    attributes: {
      title: 'Placa de Vídeo RTX 3060',
      available: true,
      stock: 18,
      is_marketplace: false,
      price: 3529.4,
      price_with_discount: 2999.99,
      discount_percentage: 15,
      product_link: 'placa-de-video-rtx-3060',
      stamps: { title: 'CUPOM ZAFADINHO13', description: 'Use o cupom ZAFADINHO13' },
    },
  });
  assert.ok(parsedReal);
  assert.equal(parsedReal.coupon, 'ZAFADINHO13');
  assert.equal(parsedReal.stock, 18);
  assert.equal(parsedReal.isOfficialSeller, true);
  assert.equal(parsedReal.link, 'https://www.kabum.com.br/produto/475651/placa-de-video-rtx-3060');

  // Curated catalog file must contain ONLY verified direct /produto/ links & active stock (0 search URLs)
  const seededJson = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'server', 'data', 'hardwareDeals.json'), 'utf8')
  );
  assert.ok(Array.isArray(seededJson.deals) && seededJson.deals.length >= 9);
  for (const deal of seededJson.deals) {
    assert.equal(deal.link.includes('/search?'), false, `Search link forbidden: ${deal.link}`);
    assert.equal(deal.link.includes('/busca?'), false, `Search link forbidden: ${deal.link}`);
    assert.equal(manager.isValidTrustedDeal(deal), true, `Untrusted/invalid deal in hardwareDeals.json: ${deal.id}`);
  }
});

test('DiscordBotManager lifecycle: single-flight start, backoff/force, timeout, stop cancel, gateway error listeners and slash dedupe', async (t) => {
  const { Events, REST } = await import('discord.js');
  const { checkCloudBotOnline } = await import('../server/index.js');

  function makeFakeClient({ loginImpl } = {}) {
    const handlers = new Map();
    let destroyed = 0;
    let ready = false;
    const client = {
      user: { id: '111222333444555666', tag: 'MixBot#0001', setActivity() {} },
      guilds: { cache: new Map([['999888777666555444', {}]]) },
      ws: { ping: 42 },
      isReady: () => ready,
      on(event, fn) {
        if (!handlers.has(event)) handlers.set(event, []);
        handlers.get(event).push(fn);
      },
      emit(event, ...args) {
        for (const fn of handlers.get(event) || []) fn(...args);
      },
      destroy() {
        destroyed += 1;
        ready = false;
      },
      async login(token) {
        if (loginImpl) return loginImpl(token, { markReady: () => { ready = true; } });
        ready = true;
        return token;
      },
      get destroyedCount() {
        return destroyed;
      },
      get registeredEvents() {
        return [...handlers.keys()];
      },
    };
    return client;
  }

  // 1. Single-flight lock: concurrent start() calls share the same promise and never destroy the active client
  const bot = createBot(t);
  bot.client = null;
  bot.config.token = 'fake-test-token';
  let createdCount = 0;
  let releaseLogin;
  let firstClient;
  let slashRegCalls = 0;
  bot.registerSlashCommands = async () => { slashRegCalls += 1; };
  bot.startScheduledDealsMonitor = () => {};
  bot.startCs2UpdateRadarMonitor = () => {};
  bot._clientFactory = () => {
    createdCount += 1;
    const c = makeFakeClient({
      loginImpl: async (_token, { markReady }) => {
        await new Promise((resolve) => { releaseLogin = resolve; });
        markReady();
      },
    });
    firstClient = c;
    return c;
  };

  const p1 = bot.start();
  const activeStartPromise = bot._startPromise;
  const p2 = bot.start();
  assert.ok(activeStartPromise, '_startPromise must be set while login is in flight');
  assert.equal(bot._startPromise, activeStartPromise, 'Concurrent start() calls must reuse the same in-flight promise');
  assert.equal(bot.isStarting, true);
  assert.equal(bot.getStatus().starting, true);
  assert.equal(createdCount, 1);
  assert.equal(firstClient.destroyedCount, 0);

  releaseLogin();
  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(r1.success, true);
  assert.deepEqual(r2, r1);
  assert.equal(bot.isStarting, false);
  assert.equal(slashRegCalls, 0, 'start() must not duplicate registerSlashCommands() before clientReady');

  // Emitting clientReady registers slash commands once and attaches error/shardError listeners
  const readyEvent = Events.ClientReady || 'clientReady';
  assert.ok(firstClient.registeredEvents.includes('error'));
  assert.ok(firstClient.registeredEvents.includes('shardError'));
  assert.ok(firstClient.registeredEvents.includes('shardDisconnect'));
  assert.ok(firstClient.registeredEvents.includes('shardResume'));

  firstClient.emit(readyEvent);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(slashRegCalls, 1);

  // Gateway errors update lastError; shardDisconnect marks running=false; shardResume clears error
  firstClient.emit('error', new Error('WebSocket glitch'));
  assert.equal(bot.getStatus().lastError, 'WebSocket glitch');
  firstClient.emit('shardError', new Error('Socket timeout'), 0);
  assert.equal(bot.getStatus().lastError, 'Shard 0: Socket timeout');
  firstClient.emit('shardDisconnect', { code: 4004, reason: 'auth failed' }, 0);
  assert.equal(bot.status.running, false);
  assert.match(bot.getStatus().lastError, /4004/);
  firstClient.emit('shardResume');
  assert.equal(bot.status.running, true);
  assert.equal(bot.getStatus().lastError, null);
  await bot.stop();

  // 2. Timeout destroys hung client, records lastError, applies backoff, and force: true bypasses backoff
  const bot2 = createBot(t);
  bot2.client = null;
  bot2.config.token = 'fake-test-token';
  bot2._loginTimeoutMs = 40;
  let attempts = 0;
  const clients2 = [];
  bot2._clientFactory = () => {
    attempts += 1;
    const c = makeFakeClient({
      loginImpl: () => new Promise(() => {}), // hangs forever
    });
    clients2.push(c);
    return c;
  };
  const failRes = await bot2.start();
  assert.equal(failRes.success, false);
  assert.match(bot2.getStatus().lastError, /Timeout/);
  assert.equal(clients2[0].destroyedCount, 1);
  assert.ok(bot2.getStatus().nextRetryAt);

  // Non-forced retry during backoff is deferred without creating a new client
  const deferredRes = await bot2.start();
  assert.equal(deferredRes.deferred, true);
  assert.equal(attempts, 1);

  // Forced retry bypasses backoff (used by admin /api/discord/bot/start)
  bot2._clientFactory = () => {
    attempts += 1;
    return makeFakeClient();
  };
  const forcedRes = await bot2.start({ force: true });
  assert.equal(forcedRes.success, true);
  assert.equal(attempts, 2);
  await bot2.stop();

  // 3. stop() during an in-flight start() cancels it so the stale login cannot resurrect the bot
  const bot3 = createBot(t);
  bot3.client = null;
  bot3.config.token = 'fake-test-token';
  let finishStaleLogin;
  let staleClient;
  bot3._clientFactory = () => {
    staleClient = makeFakeClient({
      loginImpl: async (_token, { markReady }) => {
        await new Promise((resolve) => { finishStaleLogin = resolve; });
        markReady();
      },
    });
    return staleClient;
  };
  const staleStart = bot3.start();
  await bot3.stop();
  finishStaleLogin();
  const staleResult = await staleStart;
  assert.equal(staleResult.cancelled, true);
  assert.equal(bot3.client, null);
  assert.equal(bot3.getStatus().running, false);
  assert.ok(staleClient.destroyedCount >= 1);

  // 4. registerSlashCommands() deduplicates concurrent calls and respects cooldown
  const bot4 = createBot(t);
  bot4.client = makeFakeClient();
  bot4.config.token = 'fake-test-token';
  const origPut = REST.prototype.put;
  let putCalls = 0;
  REST.prototype.put = async () => {
    putCalls += 1;
    await new Promise((r) => setTimeout(r, 20));
    return [];
  };
  t.after(() => {
    REST.prototype.put = origPut;
  });
  await Promise.all([bot4.registerSlashCommands(), bot4.registerSlashCommands()]);
  assert.equal(putCalls, 2, 'Concurrent calls must share one REST cycle (1 global clear + 1 guild put)');
  await bot4.registerSlashCommands();
  assert.equal(putCalls, 2, 'Immediate repeat within cooldown must be skipped');

  // 5. checkCloudBotOnline distinguishes server-up/bot-offline from server-up/bot-online
  const offlineBotHealth = await checkCloudBotOnline('https://example.test', async () => ({
    ok: true,
    json: async () => ({ status: 'ok', discordBot: false }),
  }));
  assert.deepEqual(offlineBotHealth, { serverUp: true, botOnline: false, reason: 'cloud_bot_offline' });

  const onlineBotHealth = await checkCloudBotOnline('https://example.test', async () => ({
    ok: true,
    json: async () => ({ status: 'ok', discordBot: true }),
  }));
  assert.deepEqual(onlineBotHealth, { serverUp: true, botOnline: true, reason: 'ok' });

  const httpErrHealth = await checkCloudBotOnline('https://example.test', async () => ({
    ok: false,
    status: 503,
  }));
  assert.deepEqual(httpErrHealth, { serverUp: false, botOnline: false, reason: 'HTTP 503' });
});

test('DiscordBotManager probeDiscordGateway and getCleanToken detect Cloudflare 429, 401, exhausted sessions and sanitize debug stages', async (t) => {
  const bot = createBot(t);
  bot.client = null;
  bot.config.token = '  "Bot abc.def.ghi"  ';
  assert.equal(bot.getCleanToken(), 'abc.def.ghi');

  // Cloudflare HTML 429 response
  bot._gatewayFetch = async () => ({
    ok: false,
    status: 429,
    headers: new Map([
      ['content-type', 'text/html; charset=UTF-8'],
      ['cf-ray', 'abc123-GRU'],
      ['retry-after', '180'],
    ]),
    text: async () => '<html><title>Attention Required | Cloudflare Error 1015</title></html>',
  });
  const cf429 = await bot.start({ force: true });
  assert.equal(cf429.success, false);
  assert.equal(bot.getStatus().gatewayCheck.httpStatus, 429);
  assert.equal(bot.getStatus().gatewayCheck.cfBlocked, true);
  assert.equal(bot.getStatus().gatewayCheck.cfRay, 'abc123-GRU');
  assert.match(bot.getStatus().lastError, /Cloudflare/);
  assert.ok(cf429.retryAfterMs >= 180000);

  // HTTP 401 invalid token
  bot._gatewayFetch = async () => ({
    ok: false,
    status: 401,
    headers: new Map([['content-type', 'application/json']]),
    text: async () => '{"message":"401: Unauthorized","code":0}',
  });
  const inv401 = await bot.start({ force: true });
  assert.equal(inv401.success, false);
  assert.equal(bot.getStatus().gatewayCheck.httpStatus, 401);
  assert.match(bot.getStatus().lastError, /401/);

  // HTTP 200 with session_start_limit.remaining === 0
  bot._gatewayFetch = async () => ({
    ok: true,
    status: 200,
    headers: new Map([['content-type', 'application/json']]),
    json: async () => ({ session_start_limit: { total: 1000, remaining: 0, reset_after: 3600000 } }),
  });
  const exhausted = await bot.probeDiscordGateway('abc.def.ghi');
  assert.equal(exhausted.ok, false);
  assert.equal(exhausted.remainingSessions, 0);
  assert.match(exhausted.detail, /0\/1000/);

  // HTTP 200 OK proceeds to client login and ignores secret debug lines
  bot._gatewayFetch = async () => ({
    ok: true,
    status: 200,
    headers: new Map([['content-type', 'application/json']]),
    json: async () => ({ session_start_limit: { total: 1000, remaining: 995, reset_after: 500000 } }),
  });
  const handlers = new Map();
  bot._clientFactory = () => ({
    user: { id: '123', tag: 'Bot#1', setActivity() {} },
    guilds: { cache: new Map() },
    ws: { ping: 25 },
    isReady: () => true,
    on(ev, fn) {
      handlers.set(ev, fn);
    },
    destroy() {},
    async login() {},
  });
  const okRes = await bot.start({ force: true });
  assert.equal(okRes.success, true);
  assert.equal(bot.getStatus().gatewayCheck.ok, true);
  assert.equal(bot.getStatus().gatewayCheck.remainingSessions, 995);

  bot._lastGatewayStage = 'initial';
  handlers.get('debug')('Provided token: SECRET_TOKEN_SHOULD_NOT_APPEAR');
  assert.equal(bot._lastGatewayStage, 'initial');
  handlers.get('debug')('[WS => Shard 0] Connecting to wss://gateway.discord.gg');
  assert.match(bot._lastGatewayStage, /Connecting to wss:\/\/gateway\.discord\.gg/);
  await bot.stop();
});
