/**
 * CS2 Mix Hub • Gerador Oficial do Pacote de Treino Fácil CS2 (instalar-treino.bat + treino.cfg)
 * Spawns competitivos TR conferidos em 28/12/2026 (NadesDB + guias Steam).
 * Compartilhado entre Bot do Discord, Endpoints HTTP e Interface Web.
 */

export const TREINO_DEFAULT_BINDS = Object.freeze({
  rethrow: 'p',
  noclip: 'n',
  giveKit: 'o',
  slowMo: 'k',
  normalSpeed: 'i',
  restart: 'u',
  xray: 'l',
  autoexecName: 'autoexec',
});

export const TREINO_BIND_META = Object.freeze([
  { key: 'rethrow', label: 'Repetir Última Granada', cmd: 'sv_rethrow_last_grenade', hint: 'Refaz exatamente a última smoke/flash/molotov lançada' },
  { key: 'noclip', label: 'Noclip (Voar)', cmd: 'noclip', hint: 'Ativa/desativa voo livre (velocidade 1000)' },
  { key: 'giveKit', label: 'Kit AWP + Colete + Granadas', cmd: 'give weapon_awp; ...', hint: 'Entrega AWP, colete com capacete e kit completo' },
  { key: 'slowMo', label: 'Câmera Lenta (0.3x)', cmd: 'host_timescale 0.3', hint: 'Desacelera o tempo para acompanhar trajetórias' },
  { key: 'normalSpeed', label: 'Velocidade Normal (1.0x)', cmd: 'host_timescale 1', hint: 'Retorna o tempo do servidor ao normal' },
  { key: 'restart', label: 'Reiniciar Round', cmd: 'mp_restartgame 1', hint: 'Reinicia a rodada e limpa utilitários em 1 segundo' },
  { key: 'xray', label: 'Raio-X de Modelos', cmd: 'toggle r_drawothermodels 2 1', hint: 'Alterna visualização de modelos através das paredes' },
]);

export const SPAWN_NUMPAD_KEYS = Object.freeze([
  'KP_1',
  'KP_2',
  'KP_3',
  'KP_4',
  'KP_5',
  'KP_6',
  'KP_7',
  'KP_8',
  'KP_9',
  'KP_0',
  'KP_DEL',
  'KP_ENTER',
  'KP_PLUS',
  'KP_MINUS',
  'KP_MULTIPLY',
]);

export const TREINO_SPAWN_DESCRIPTIONS = Object.freeze([
  { slot: 1, kp: 'KP_1', label: 'Numpad 1', role: 'Spawn TR 1' },
  { slot: 2, kp: 'KP_2', label: 'Numpad 2', role: 'Spawn TR 2' },
  { slot: 3, kp: 'KP_3', label: 'Numpad 3', role: 'Spawn TR 3' },
  { slot: 4, kp: 'KP_4', label: 'Numpad 4', role: 'Spawn TR 4' },
  { slot: 5, kp: 'KP_5', label: 'Numpad 5', role: 'Spawn TR 5' },
  { slot: 6, kp: 'KP_6', label: 'Numpad 6', role: 'Spawn TR 6' },
  { slot: 7, kp: 'KP_7', label: 'Numpad 7', role: 'Spawn TR 7' },
  { slot: 8, kp: 'KP_8', label: 'Numpad 8', role: 'Spawn TR 8' },
  { slot: 9, kp: 'KP_9', label: 'Numpad 9', role: 'Spawn TR 9' },
  { slot: 10, kp: 'KP_0', label: 'Numpad 0', role: 'Spawn TR 10' },
  { slot: 11, kp: 'KP_DEL', label: 'Numpad Del', role: 'Spawn TR 11' },
  { slot: 12, kp: 'KP_ENTER', label: 'Numpad Enter', role: 'Spawn TR 12' },
  { slot: 13, kp: 'KP_PLUS', label: 'Numpad +', role: 'Spawn TR 13' },
  { slot: 14, kp: 'KP_MINUS', label: 'Numpad -', role: 'Spawn TR 14' },
  { slot: 15, kp: 'KP_MULTIPLY', label: 'Numpad *', role: 'Spawn TR 15' },
]);

export const TREINO_MAPS = Object.freeze([
  {
    id: 'mirage',
    name: 'Mirage',
    emoji: '🏜️',
    aliases: ['de_mirage', 'mirage', 'mrg'],
    keyRange: '1–0',
    customHeader: '10 spawns competitivos reais - Numpad 1-0',
    customEcho: '[SPAWNS MIRAGE TR REAIS 1-10 CARREGADOS NO NUMPAD 1-0]',
    spawns: [
      'setpos 1136.00 32.00 -164.80; setang 0.00 -175.00 0.00',
      'setpos 1296.00 32.00 -168.00; setang 0.00 -175.00 0.00',
      'setpos 1136.00 -64.00 -164.50; setang 0.00 -170.00 0.00',
      'setpos 1216.00 -115.00 -164.00; setang 0.00 -170.00 0.00',
      'setpos 1216.00 -16.00 -164.00; setang 0.00 -175.00 0.00',
      'setpos 1136.00 -256.00 -164.80; setang 0.00 -165.00 0.00',
      'setpos 1136.00 -160.00 -164.40; setang 0.00 -170.00 0.00',
      'setpos 1216.00 -211.00 -164.00; setang 0.00 -165.00 0.00',
      'setpos 1216.00 -307.00 -164.80; setang 0.00 -160.00 0.00',
      'setpos 1296.00 -352.00 -168.00; setang 0.00 -155.00 0.00',
    ],
  },
  {
    id: 'cache',
    name: 'Cache',
    emoji: '☢️',
    aliases: ['de_cache', 'cache', 'cac'],
    keyRange: '1–5',
    customHeader: '5 spawns competitivos reais - Numpad 1-5',
    customEcho: '[SPAWNS CACHE TR REAIS 1-5 CARREGADOS NO NUMPAD 1-5]',
    spawns: [
      'setpos 3019.30 225.40 1616.00; setang 0.00 -176.30 0.00',
      'setpos 3077.80 135.90 1616.00; setang 0.00 -177.70 0.00',
      'setpos 2916.80 69.40 1608.00; setang 0.00 -178.70 0.00',
      'setpos 3041.80 -21.10 1608.00; setang 0.00 180.00 0.00',
      'setpos 3094.30 -152.60 1608.00; setang 0.00 177.00 0.00',
    ],
  },
  {
    id: 'anubis',
    name: 'Anubis',
    emoji: '🐍',
    aliases: ['de_anubis', 'anubis', 'anb'],
    keyRange: '1–0 + Del',
    customHeader: '11 spawns competitivos reais - Numpad 1-0 + Del',
    customEcho: '[SPAWNS ANUBIS TR REAIS 1-11 CARREGADOS NO NUMPAD 1-0 + DEL]',
    spawns: [
      'setpos -384.00 -1552.00 -12.00; setang 0.00 90.00 0.00',
      'setpos -328.00 -1528.00 -12.00; setang 0.00 85.00 0.00',
      'setpos -234.00 -1503.10 -12.00; setang 0.00 80.00 0.00',
      'setpos -154.00 -1503.10 -12.00; setang 0.00 80.00 0.00',
      'setpos -416.00 -1608.00 2.00; setang 0.00 95.00 0.00',
      'setpos -304.00 -1608.00 -12.00; setang 0.00 90.00 0.00',
      'setpos -264.00 -1560.00 -12.00; setang 0.00 85.00 0.00',
      'setpos -192.00 -1608.00 -12.00; setang 0.00 85.00 0.00',
      'setpos -144.00 -1568.00 -12.00; setang 0.00 80.00 0.00',
      'setpos -128.00 -1632.00 -1.00; setang 0.00 80.00 0.00',
      'setpos -416.00 -1696.00 2.00; setang 0.00 95.00 0.00',
    ],
  },
  {
    id: 'inferno',
    name: 'Inferno',
    emoji: '🔥',
    aliases: ['de_inferno', 'inferno', 'inf'],
    keyRange: '1–5',
    customHeader: '5 spawns competitivos reais - Numpad 1-5',
    customEcho: '[SPAWNS INFERNO TR REAIS 1-5 CARREGADOS NO NUMPAD 1-5]',
    spawns: [
      'setpos -1586.50 440.80 -64.00; setang 0.00 20.00 0.00',
      'setpos -1520.10 430.90 -64.00; setang 0.00 15.00 0.00',
      'setpos -1675.60 351.70 -64.00; setang 0.00 15.00 0.00',
      'setpos -1657.20 419.60 -64.00; setang 0.00 20.00 0.00',
      'setpos -1662.20 288.80 -64.00; setang 0.00 10.00 0.00',
    ],
  },
  {
    id: 'dust2',
    name: 'Dust 2',
    emoji: '☀️',
    aliases: ['de_dust2', 'dust2', 'dust 2', 'd2'],
    keyRange: '1–0, Del, Enter, + - *',
    customHeader: '15 spawns reais - Numpad 1-0, Del, Enter, +, -, *',
    customEcho: '[SPAWNS DUST2 TR REAIS 1-15 CARREGADOS: NUMPAD 1-0 DEL ENTER + - *]',
    spawns: [
      'setpos -857.50 -738.40 122.10; setang 0.00 90.00 0.00',
      'setpos -1181.00 -754.00 120.20; setang 0.00 95.00 0.00',
      'setpos -1141.00 -808.00 116.70; setang 0.00 95.00 0.00',
      'setpos -1076.00 -843.00 116.80; setang 0.00 95.00 0.00',
      'setpos -1015.00 -808.00 116.10; setang 0.00 90.00 0.00',
      'setpos -980.00 -754.00 120.20; setang 0.00 90.00 0.00',
      'setpos -822.40 -795.60 117.30; setang 0.00 90.00 0.00',
      'setpos -760.70 -836.20 117.10; setang 0.00 90.00 0.00',
      'setpos -696.80 -806.60 116.70; setang 0.00 85.00 0.00',
      'setpos -657.30 -755.90 119.90; setang 0.00 85.00 0.00',
      'setpos -533.00 -754.00 113.80; setang 0.00 85.00 0.00',
      'setpos -493.00 -808.00 108.60; setang 0.00 85.00 0.00',
      'setpos -428.00 -843.00 95.30; setang 0.00 85.00 0.00',
      'setpos -367.00 -808.00 83.70; setang 0.00 85.00 0.00',
      'setpos -332.00 -754.00 78.90; setang 0.00 85.00 0.00',
    ],
  },
  {
    id: 'ancient',
    name: 'Ancient',
    emoji: '🗿',
    aliases: ['de_ancient', 'ancient', 'anc'],
    keyRange: '1–5',
    customHeader: '5 spawns competitivos reais - Numpad 1-5',
    customEcho: '[SPAWNS ANCIENT TR REAIS 1-5 CARREGADOS NO NUMPAD 1-5]',
    spawns: [
      'setpos -520.00 -2224.00 -163.30; setang 0.00 90.00 0.00',
      'setpos -392.00 -2224.00 -163.30; setang 0.00 90.00 0.00',
      'setpos -584.00 -2288.00 -162.40; setang 0.00 95.00 0.00',
      'setpos -456.00 -2288.00 -163.30; setang 0.00 90.00 0.00',
      'setpos -328.00 -2288.00 -163.30; setang 0.00 85.00 0.00',
    ],
  },
  {
    id: 'nuke',
    name: 'Nuke',
    emoji: '⚡',
    aliases: ['de_nuke', 'nuke', 'nuk'],
    keyRange: '1–6',
    customHeader: '6 spawns competitivos reais - Numpad 1-6',
    customEcho: '[SPAWNS NUKE TR REAIS 1-6 CARREGADOS NO NUMPAD 1-6]',
    spawns: [
      'setpos -1947.00 -965.10 -416.00; setang 0.00 15.00 0.00',
      'setpos -1808.00 -1025.00 -416.00; setang 0.00 15.00 0.00',
      'setpos -1947.00 -1102.10 -416.00; setang 0.00 15.00 0.00',
      'setpos -1874.00 -1076.00 -416.00; setang 0.00 15.00 0.00',
      'setpos -1832.00 -1160.00 -416.00; setang 0.00 15.00 0.00',
      'setpos -1808.00 -1089.00 -416.00; setang 0.00 15.00 0.00',
    ],
  },
  {
    id: 'overpass',
    name: 'Overpass',
    emoji: '🌉',
    aliases: ['de_overpass', 'overpass', 'ovp'],
    keyRange: '1–0 + Del',
    customHeader: '11 spawns competitivos reais - Numpad 1-0 + Del',
    customEcho: '[SPAWNS OVERPASS TR REAIS 1-11 CARREGADOS NO NUMPAD 1-0 + DEL]',
    spawns: [
      'setpos -1510.40 -3053.90 281.10; setang 0.00 75.00 0.00',
      'setpos -1499.00 -3126.00 276.90; setang 0.00 75.00 0.00',
      'setpos -1463.00 -3190.00 280.10; setang 0.00 75.00 0.00',
      'setpos -1448.00 -3076.00 265.20; setang 0.00 75.00 0.00',
      'setpos -1422.40 -3129.70 268.40; setang 0.00 75.00 0.00',
      'setpos -1395.00 -3190.00 272.20; setang 0.00 75.00 0.00',
      'setpos -1363.00 -3122.00 260.60; setang 0.00 75.00 0.00',
      'setpos -1331.00 -3190.00 264.80; setang 0.00 75.00 0.00',
      'setpos -1391.00 -3262.00 280.10; setang 0.00 75.00 0.00',
      'setpos -1327.00 -3262.00 272.70; setang 0.00 75.00 0.00',
      'setpos -1271.00 -3262.00 266.20; setang 0.00 75.00 0.00',
    ],
  },
  {
    id: 'vertigo',
    name: 'Vertigo',
    emoji: '🏗️',
    aliases: ['de_vertigo', 'vertigo', 'vrg'],
    keyRange: '1–5',
    customHeader: '5 spawns competitivos reais - Numpad 1-5',
    customEcho: '[SPAWNS VERTIGO TR REAIS 1-5 CARREGADOS NO NUMPAD 1-5]',
    spawns: [
      'setpos -1468.80 -1194.40 11488.00; setang 0.00 55.00 0.00',
      'setpos -1411.30 -1130.30 11488.00; setang 0.00 60.00 0.00',
      'setpos -1439.80 -1322.00 11488.00; setang 0.00 55.00 0.00',
      'setpos -1439.60 -1251.70 11488.00; setang 0.00 60.00 0.00',
      'setpos -1502.60 -1360.80 11488.00; setang 0.00 55.00 0.00',
    ],
  },
  {
    id: 'train',
    name: 'Train',
    emoji: '🚂',
    aliases: ['de_train', 'train', 'trn'],
    keyRange: '1–6',
    customHeader: '6 spawns competitivos reais - Numpad 1-6',
    extraComment: '// Coordenadas documentadas com Z de olhos -108.13; Z de chao -172.13 derivado.',
    customEcho: '[SPAWNS TRAIN TR REAIS 1-6 CARREGADOS NO NUMPAD 1-6]',
    spawns: [
      'setpos -1955.00 1326.00 -172.13; setang 0.00 -15.00 0.00',
      'setpos -2033.00 1362.20 -172.13; setang 0.00 -15.00 0.00',
      'setpos -1925.00 1394.00 -172.13; setang 0.00 -10.00 0.00',
      'setpos -2000.00 1434.20 -172.13; setang 0.00 -15.00 0.00',
      'setpos -1850.00 1256.00 -172.13; setang 0.00 -20.00 0.00',
      'setpos -1916.00 1456.20 -172.13; setang 0.00 -15.00 0.00',
    ],
  },
  {
    id: 'office',
    name: 'Office',
    emoji: '🏢',
    aliases: ['cs_office', 'office', 'ofc'],
    keyRange: '1–5',
    unverifiedCoords: true,
    customHeader: '5 spawns - SEM FONTE publica de coordenadas, mantidos do original',
    customEcho: '[SPAWNS OFFICE 1-5 CARREGADOS - COORDENADAS SEM FONTE PUBLICA]',
    spawns: [
      'setpos 1216.00 768.00 -159.97; setang 0.00 180.00 0.00',
      'setpos 1216.00 896.00 -159.97; setang 0.00 -170.00 0.00',
      'setpos 1312.00 832.00 -159.97; setang 0.00 180.00 0.00',
      'setpos 1280.00 704.00 -159.97; setang 0.00 175.00 0.00',
      'setpos 1408.00 832.00 -159.97; setang 0.00 180.00 0.00',
    ],
  },
  {
    id: 'italy',
    name: 'Italy',
    emoji: '🏘️',
    aliases: ['cs_italy', 'italy', 'itl'],
    keyRange: '1–5',
    unverifiedCoords: true,
    customHeader: '5 spawns - SEM FONTE publica de coordenadas, mantidos do original',
    customEcho: '[SPAWNS ITALY 1-5 CARREGADOS - COORDENADAS SEM FONTE PUBLICA]',
    spawns: [
      'setpos -128.00 1824.00 160.03; setang 0.00 -90.00 0.00',
      'setpos -224.00 1856.00 160.03; setang 0.00 -80.00 0.00',
      'setpos -160.00 1920.00 160.03; setang 0.00 -90.00 0.00',
      'setpos -64.00 1888.00 160.03; setang 0.00 -100.00 0.00',
      'setpos -160.00 2016.00 160.03; setang 0.00 -90.00 0.00',
    ],
  },
]);

export function sanitizeCfgBindKey(raw, fallback) {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 16);
  return cleaned || fallback;
}

export function sanitizeAutoexecName(raw, fallback = 'autoexec') {
  const cleaned = String(raw || '')
    .trim()
    .replace(/\.cfg$/i, '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 32);
  return cleaned || fallback;
}

export function resolveTreinoMapKey(query) {
  const norm = String(query || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (!norm) return null;
  for (const map of TREINO_MAPS) {
    if (map.aliases.some((alias) => norm === alias || norm.includes(alias))) {
      return map.id;
    }
  }
  return null;
}

export function resolveTreinoBinds(options = {}) {
  return {
    rethrow: sanitizeCfgBindKey(options.rethrow, TREINO_DEFAULT_BINDS.rethrow),
    noclip: sanitizeCfgBindKey(options.noclip, TREINO_DEFAULT_BINDS.noclip),
    giveKit: sanitizeCfgBindKey(options.giveKit, TREINO_DEFAULT_BINDS.giveKit),
    slowMo: sanitizeCfgBindKey(options.slowMo, TREINO_DEFAULT_BINDS.slowMo),
    normalSpeed: sanitizeCfgBindKey(options.normalSpeed, TREINO_DEFAULT_BINDS.normalSpeed),
    restart: sanitizeCfgBindKey(options.restart, TREINO_DEFAULT_BINDS.restart),
    xray: sanitizeCfgBindKey(options.xray, TREINO_DEFAULT_BINDS.xray),
    autoexecName: sanitizeAutoexecName(options.autoexecName, TREINO_DEFAULT_BINDS.autoexecName),
  };
}

export function buildTreinoCfg(options = {}) {
  const b = resolveTreinoBinds(options);

  const mapBlocks = TREINO_MAPS.map((map, mapIdx) => {
    const count = map.spawns.length;
    const headerSuffix = map.customHeader || `${count} spawns TR - Numpad ${map.keyRange}`;
    const spawnAliases = map.spawns
      .map((coords, idx) => `alias "${map.id}_s${idx + 1}" "${coords}"`)
      .join('\n');
    const kpBindings = map.spawns
      .map((_, idx) => `bind ${SPAWN_NUMPAD_KEYS[idx]} ${map.id}_s${idx + 1}`)
      .join('; ');
    const unusedUnbinds = count < SPAWN_NUMPAD_KEYS.length
      ? `; ${SPAWN_NUMPAD_KEYS.slice(count).map((kp) => `unbind ${kp}`).join('; ')}`
      : '';
    const echoMsg = map.customEcho || `[SPAWNS ${map.name.toUpperCase()} TR REAIS 1-${count} CARREGADOS]`;
    const extraLine = map.extraComment ? `${map.extraComment}\n` : '';

    return (
      `// ${mapIdx + 1}. ${map.name} (${headerSuffix})\n` +
      extraLine +
      `${spawnAliases}\n` +
      `alias "${map.id}" "${kpBindings}${unusedUnbinds}; echo ${echoMsg}"`
    );
  }).join('\n\n');

  const unbindAllNumpad = SPAWN_NUMPAD_KEYS.map((kp) => `unbind ${kp}`).join('; ');

  return [
    '// ====== TREINO COMPLETO LXN (ARQUIVO UNICO - SPAWNS TR REAIS CS2) ======',
    '// Spawns competitivos TR conferidos em 28/12/2026 (NadesDB + guias Steam).',
    '// Mirage 10 | Cache 5 | Anubis 11 | Inferno 5 | Dust2 15 | Ancient 5',
    '// Nuke 6 | Overpass 11 | Vertigo 5 | Train 6 | Office 5* | Italy 5*',
    '// * Office/Italy: sem fonte publica de coordenadas, mantidos os do arquivo original.',
    '// Angulo de mira aproximado na direcao geral do mapa (nao e o yaw exato de spawn).',
    '',
    '// Ativar cheats',
    'sv_cheats 1',
    '',
    '// Tempo infinito',
    'mp_roundtime 60',
    'mp_roundtime_defuse 60',
    'mp_roundtime_hostage 60',
    'mp_freezetime 0',
    '',
    '// Remover aquecimento',
    'mp_warmup_end',
    'mp_warmuptime 0',
    'mp_warmup_pausetimer 0',
    '',
    '// Dinheiro infinito',
    'mp_maxmoney 65535',
    'mp_startmoney 65535',
    'mp_afterroundmoney 65535',
    'mp_buy_anywhere 1',
    'mp_buytime 99999',
    '',
    '// Granadas infinitas',
    'sv_infinite_ammo 2',
    'ammo_grenade_limit_total 5',
    '',
    '// Treino de granadas',
    'sv_grenade_trajectory 1',
    'sv_grenade_trajectory_time 10',
    'cl_sim_grenade_trajectory 1',
    'sv_grenade_trajectory_dash 1',
    'sv_grenade_trajectory_prac_pipreview true',
    'sv_grenade_trajectory_prac_trailtime 15',
    'sv_grenade_trajectory_time_spectator 15',
    `bind "${b.rethrow}" "sv_rethrow_last_grenade"`,
    '',
    '// Respawn instantaneo',
    'mp_respawn_on_death_ct 1',
    'mp_respawn_on_death_t 1',
    '',
    '// Movimentacao',
    'sv_noclipspeed 1000',
    `bind "${b.noclip}" "noclip"`,
    '',
    '// Binds para pegar itens',
    `bind "${b.giveKit}" "give weapon_awp; give weapon_flashbang; give weapon_smokegrenade; give weapon_molotov; give weapon_hegrenade; give item_assaultsuit"`,
    '',
    '// Comandos uteis',
    `bind "${b.slowMo}" "host_timescale 0.3"`,
    `bind "${b.normalSpeed}" "host_timescale 1"`,
    `bind "${b.restart}" "mp_restartgame 1"`,
    `bind "${b.xray}" "toggle r_drawothermodels 2 1"`,
    '',
    '// ====== SPAWNS TR REAIS POR MAPA ======',
    '',
    mapBlocks,
    '',
    '// Comando rapido para limpar todas as teclas do Numpad depois do treino',
    `alias "reset" "${unbindAllNumpad}; exec ${b.autoexecName}; echo [TREINO RESETADO E AUTOEXEC RECARREGADA]"`,
    '',
    '// Reiniciar o round e limpar console',
    'mp_restartgame 1',
    'clear',
    '',
    '// Mensagem de boas-vindas',
    'echo "========================================================================="',
    'echo "TREINE MUITO BRACO DURO - BOM TREINO!"',
    'echo "Spawns TR reais conferidos em 28/12/2026:"',
    'echo "mirage 10 | cache 5 | anubis 11 (1-0 + Del) | inferno 5"',
    'echo "dust2 15 (1-0 Del Enter + - *) | ancient 5 | nuke 6"',
    'echo "overpass 11 (1-0 + Del) | vertigo 5 | train 6"',
    'echo "office e italy 5 (coordenadas sem fonte publica, mantidas)"',
    'echo "Para voltar ao normal depois do treino: digite reset"',
    'echo "========================================================================="',
  ].join('\n');
}

export function buildTreinoInstallerBat() {
  return [
    '@echo off',
    'chcp 65001 >nul',
    'title Instalar treino.cfg - CS2',
    'echo ============================================',
    'echo  Instalando a cfg de treino do Counter-Strike 2',
    'echo ============================================',
    'echo.',
    '',
    'set "ORIGEM=%~dp0treino.cfg"',
    'if not exist "%ORIGEM%" (',
    '  echo ERRO: nao achei o arquivo treino.cfg na mesma pasta deste instalador.',
    '  echo Deixe os dois arquivos juntos e tente de novo.',
    '  pause',
    '  exit /b 1',
    ')',
    '',
    'set "DESTINO="',
    'for %%D in (',
    '  "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Counter-Strike Global Offensive\\game\\csgo\\cfg"',
    '  "C:\\Program Files\\Steam\\steamapps\\common\\Counter-Strike Global Offensive\\game\\csgo\\cfg"',
    '  "D:\\Steam\\steamapps\\common\\Counter-Strike Global Offensive\\game\\csgo\\cfg"',
    '  "D:\\SteamLibrary\\steamapps\\common\\Counter-Strike Global Offensive\\game\\csgo\\cfg"',
    '  "E:\\Steam\\steamapps\\common\\Counter-Strike Global Offensive\\game\\csgo\\cfg"',
    '  "E:\\SteamLibrary\\steamapps\\common\\Counter-Strike Global Offensive\\game\\csgo\\cfg"',
    '  "F:\\SteamLibrary\\steamapps\\common\\Counter-Strike Global Offensive\\game\\csgo\\cfg"',
    ') do (',
    '  if not defined DESTINO if exist "%%~D" set "DESTINO=%%~D"',
    ')',
    '',
    'if not defined DESTINO (',
    '  echo Nao achei a pasta do CS2 nos lugares mais comuns.',
    '  echo.',
    '  echo Abra a Steam, clique com o botao direito no Counter-Strike 2,',
    '  echo va em Gerenciar ^> Explorar arquivos locais, abra a pasta',
    '  echo game\\csgo\\cfg e copie o treino.cfg para la na mao.',
    '  pause',
    '  exit /b 1',
    ')',
    '',
    'echo Pasta do CS2 encontrada:',
    'echo %DESTINO%',
    'echo.',
    '',
    'if exist "%DESTINO%\\treino.cfg" (',
    '  copy /y "%DESTINO%\\treino.cfg" "%DESTINO%\\treino-backup.cfg" >nul',
    '  echo Ja existia um treino.cfg, guardei uma copia como treino-backup.cfg',
    ')',
    '',
    'copy /y "%ORIGEM%" "%DESTINO%\\treino.cfg" >nul',
    'if errorlevel 1 (',
    '  echo ERRO ao copiar. Tente clicar com o botao direito neste arquivo',
    '  echo e escolher "Executar como administrador".',
    '  pause',
    '  exit /b 1',
    ')',
    '',
    'echo.',
    'echo Pronto! treino.cfg instalado com sucesso.',
    'echo.',
    'echo Como usar dentro do CS2:',
    'echo 1. Abra o jogo e entre num mapa de treino com bots ou sozinho.',
    'echo 2. Abra o console (tecla \' ou ^) e digite: exec treino',
    'echo 3. Digite o nome do mapa, por exemplo: mirage',
    'echo 4. Use as teclas do teclado numerico para ir para cada spawn.',
    'echo 5. Para voltar ao normal depois: digite reset',
    'echo.',
    'pause',
    '',
  ].join('\r\n');
}

export function buildTreinoLeiaMeMd(options = {}) {
  const b = resolveTreinoBinds(options);
  const mapRows = TREINO_MAPS.map((m) => {
    const suffix = m.unverifiedCoords ? ' *(mantidas do original)*' : '';
    return `| **${m.name}** | \`${m.id}\` | **${m.spawns.length} spawns TR** (Numpad \`${m.keyRange}\`)${suffix} |`;
  }).join('\n');

  return `# Guia de Uso — Configuração de Treino CS2 Fácil (CS2 Mix Hub)

Este pacote traz o instalador automático **\`instalar-treino.bat\`** e o arquivo **\`treino.cfg\`** atualizado com **spawns competitivos TR reais conferidos em 28/12/2026** (NadesDB + guias Steam) para **12 mapas do CS2**.

> *Nota: Office e Italy não possuem fonte pública de coordenadas e mantêm os 5 spawns do arquivo original. O ângulo de mira é aproximado na direção geral do mapa (não é o yaw exato de spawn).*

---

## 1. Instalação Fácil (Recomendado — 2 Cliques)

1. Baixe o arquivo **\`treino-cs2-para-amigos.zip\`** pelo site.
2. **Extraia os dois arquivos** (\`treino.cfg\` e \`instalar-treino.bat\`) para a mesma pasta (ex.: Área de Trabalho ou Downloads).
3. Dê **2 cliques em \`instalar-treino.bat\`**.
   - Ele encontra automaticamente a pasta do CS2 nos caminhos mais comuns (\`C:\`, \`D:\`, \`E:\`, \`F:\`).
   - Se já existir um \`treino.cfg\`, cria backup automático como **\`treino-backup.cfg\`**.
   - Se der erro de permissão, clique com o botão direito no \`.bat\` e escolha **"Executar como administrador"**.

### Instalação manual (se o CS2 estiver em outro disco/pasta)
1. Abra a **Steam**, clique com o botão direito no **Counter-Strike 2** → **Gerenciar → Explorar arquivos locais**.
2. Abra a pasta \`game\\csgo\\cfg\\\`.
3. Copie o arquivo **\`treino.cfg\`** para lá.

---

## 2. Passo a Passo de Como Usar no Jogo

1. Abra o **Counter-Strike 2** e entre em uma partida local no modo **Treino** (sozinho ou com bots).
2. Abra o **console** (tecla \`'\` ou \`~\`). *(Ative em Configurações → Jogo → Ativar Console de Desenvolvedor → Sim.)*
3. Digite:
   \`\`\`text
   exec treino
   \`\`\`
4. Digite o **nome do mapa** em que você está (ex.: \`mirage\`, \`dust2\`, \`anubis\`, \`inferno\`...).
   - **Dica rápida:** você pode ativar tudo em uma linha só com ponto e vírgula (\`;\`):
     \`\`\`text
     exec treino; mirage
     \`\`\`
5. Use o **teclado numérico (Numpad)** para teleportar para cada spawn TR real.
6. Quando terminar o treino, digite **\`reset\`** no console para limpar todas as teclas do Numpad e recarregar sua \`${b.autoexecName}.cfg\`.

---

## 3. Mapas e Spawns TR Disponíveis

| Mapa | Comando no Console | Spawns Disponíveis |
| :--- | :--- | :--- |
${mapRows}

---

## 4. Atalhos de Treino e Granadas

| Tecla | Comando | Função |
| :--- | :--- | :--- |
| **${b.rethrow.toUpperCase()}** | \`sv_rethrow_last_grenade\` | Repete exatamente a última granada lançada |
| **${b.noclip.toUpperCase()}** | \`noclip\` | Ativa/desativa voo livre pelo mapa |
| **${b.giveKit.toUpperCase()}** | \`give ...\` | Entrega AWP, colete com capacete e kit completo de granadas |
| **${b.slowMo.toUpperCase()}** | \`host_timescale 0.3\` | Deixa o jogo em câmera lenta (ideal para acompanhar trajetórias) |
| **${b.normalSpeed.toUpperCase()}** | \`host_timescale 1\` | Retorna a velocidade do jogo ao normal |
| **${b.restart.toUpperCase()}** | \`mp_restartgame 1\` | Reinicia a rodada imediatamente |
| **${b.xray.toUpperCase()}** | \`toggle r_drawothermodels 2 1\` | Ativa/desativa visualização de modelos através das paredes |

---

## 5. Como Voltar ao Normal Após o Treino

- **Se fechar o CS2:** as configurações ficam só na sessão atual; ao abrir novamente, sua \`${b.autoexecName}.cfg\` volta normal.
- **Se for jogar Competitivo, Premier ou Mix sem fechar o jogo:** abra o console (\`'\`) e digite:
  \`\`\`text
  reset
  \`\`\`
  Esse comando limpa todas as teclas do Numpad (\`KP_1\`–\`KP_0\`, \`KP_DEL\`, \`KP_ENTER\`, \`KP_PLUS\`, \`KP_MINUS\`, \`KP_MULTIPLY\`) e recarrega sua \`${b.autoexecName}.cfg\`.
`;
}

/**
 * Comandos server-side seguros para aplicar modo treino em servidor dedicado CS2 via RCON.
 */
export function buildTreinoRconCommands() {
  return [
    'sv_cheats 1',
    'mp_warmup_end',
    'mp_roundtime 60',
    'mp_roundtime_defuse 60',
    'mp_freezetime 0',
    'mp_maxmoney 65535',
    'mp_startmoney 65535',
    'mp_buy_anywhere 1',
    'mp_buytime 99999',
    'sv_infinite_ammo 2',
    'ammo_grenade_limit_total 5',
    'sv_grenade_trajectory_prac_pipreview 1',
    'sv_grenade_trajectory_prac_trailtime 15',
    'mp_respawn_on_death_ct 1',
    'mp_respawn_on_death_t 1',
    'sv_noclipspeed 1000',
    'mp_restartgame 1',
    'say ">>> [CS2 MIX HUB] Modo Treino ativado via RCON!"',
  ].join('; ');
}
