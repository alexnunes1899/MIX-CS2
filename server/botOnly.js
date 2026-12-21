/**
 * CS2 Mix Hub • Standalone Discord Bot Runner (Bot-Only Mode)
 * Ideal for lightweight 24/7 hosts (e.g., Google Cloud e2-micro VM) while the
 * web hub stays hosted separately (e.g., Render).
 *
 * - Sets IPv4-first DNS to avoid IPv6 stalls with Discord Gateway.
 * - Loads active Discord mixes from DATA_DIR via mixPersistence.
 * - Syncs live Valve GSI state from PUBLIC_URL / CLOUD_GSI_URL so /aovivo works.
 * - Respects DiscordBotManager single-flight lock, timeout, backoff & retry-after.
 * - Optional local loopback health endpoint only when BOT_HEALTH_PORT is set.
 */

import dns from 'dns';
import http from 'http';
import path from 'path';
import { pathToFileURL } from 'url';

try {
  dns.setDefaultResultOrder?.('ipv4first');
} catch {}

import { DEFAULT_PUBLIC_URL } from '../shared/appConfig.js';
import { discordBotManager } from './discordBot.js';
import { setGsiState } from './gsi.js';
import { loadSavedGrenades, syncGrenadesPtBr } from './grenadeSync.js';
import { fetchLiveOfficialRotation } from './mapSync.js';
import {
  setPersistenceRefs,
  loadActiveMixState,
  saveActiveMixStateNow,
  scheduleSave,
} from './mixPersistence.js';

export function startBotOnlyService({
  cloudBaseUrl = process.env.PUBLIC_URL || DEFAULT_PUBLIC_URL,
  cloudGsiUrl = process.env.CLOUD_GSI_URL || '',
  healthPort = process.env.BOT_HEALTH_PORT ? Number(process.env.BOT_HEALTH_PORT) : 0,
} = {}) {
  const safeBaseUrl = String(cloudBaseUrl || DEFAULT_PUBLIC_URL).replace(/\/+$/, '');
  const gsiUrl = cloudGsiUrl || `${safeBaseUrl}/api/gsi/status/MIX-PRO`;
  discordBotManager.config.publicWebUrl = safeBaseUrl;

  const intervals = [];
  const emptyRooms = new Map();
  const persistedMixState = loadActiveMixState();
  setPersistenceRefs(emptyRooms, discordBotManager);

  if (persistedMixState && Array.isArray(persistedMixState.discordMixes)) {
    for (const item of persistedMixState.discordMixes) {
      if (item?.channelId && item.mix && item.mix.phase !== 'finished' && item.mix.phase !== 'cancelled') {
        discordBotManager.activeMixes.set(item.channelId, item.mix);
        if (item.mix.id) discordBotManager.activeMixes.set(item.mix.id, item.mix);
      }
    }
  }
  discordBotManager.setWebRoomsReference(emptyRooms);
  discordBotManager.onRoomUpdated = () => scheduleSave();

  loadSavedGrenades();
  syncGrenadesPtBr().catch((err) => console.warn('[BOT-ONLY] Aviso sync granadas PT-BR:', err.message));
  intervals.push(setInterval(() => syncGrenadesPtBr().catch(() => {}), 6 * 60 * 60 * 1000));

  fetchLiveOfficialRotation().catch((err) => console.warn('[BOT-ONLY] Aviso rotação oficial:', err.message));
  intervals.push(setInterval(() => fetchLiveOfficialRotation().catch(() => {}), 12 * 60 * 60 * 1000));

  let lastCloudGsiSync = 0;
  let isSyncingGsi = false;
  const gsiSyncInterval = setInterval(async () => {
    if (isSyncingGsi) return;
    isSyncingGsi = true;
    try {
      const res = await fetch(gsiUrl, { signal: AbortSignal.timeout(2500) });
      if (res.ok) {
        const data = await res.json();
        const localLast = discordBotManager.lastGsiState?.lastUpdate || 0;
        if (data?.connected && data.lastUpdate && data.lastUpdate > lastCloudGsiSync && data.lastUpdate > localLast) {
          lastCloudGsiSync = data.lastUpdate;
          const liveState = { ...data, roomId: 'MIX-PRO', receivedAt: Date.now() };
          setGsiState('MIX-PRO', liveState);
          discordBotManager.handleGsiEvent('MIX-PRO', liveState);
        }
      }
    } catch {} finally {
      isSyncingGsi = false;
    }
  }, 2500);
  intervals.push(gsiSyncInterval);

  let isEnsuring = false;
  const ensureOnline = async () => {
    if (isEnsuring) return;
    if (!discordBotManager.getCleanToken()) {
      console.error('❌ [BOT-ONLY] DISCORD_BOT_TOKEN não configurado.');
      return;
    }
    if (discordBotManager.getStatus().running || discordBotManager.isStarting) return;
    isEnsuring = true;
    try {
      await discordBotManager.start().catch(() => {});
    } finally {
      isEnsuring = false;
    }
  };
  ensureOnline();
  intervals.push(setInterval(ensureOnline, 20000));

  let healthServer = null;
  if (healthPort > 0 && healthPort <= 65535) {
    healthServer = http.createServer((req, res) => {
      if (req.url === '/health' || req.url === '/api/health') {
        const status = discordBotManager.getStatus();
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
          status: 'ok',
          mode: 'bot-only',
          uptime: Math.floor(process.uptime()),
          discordBot: status.running,
          starting: status.starting,
          lastError: status.lastError,
          nextRetryAt: status.nextRetryAt,
          gatewayCheck: status.gatewayCheck,
          guildCount: status.guildCount,
          ping: status.ping,
        }));
        return;
      }
      res.writeHead(404);
      res.end('Not Found');
    });
    healthServer.listen(healthPort, '127.0.0.1', () => {
      console.log(`🩺 [BOT-ONLY] Healthcheck local em http://127.0.0.1:${healthPort}/health`);
    });
  }

  async function stop() {
    for (const timer of intervals) clearInterval(timer);
    try {
      saveActiveMixStateNow();
    } catch {}
    await discordBotManager.stop().catch(() => {});
    if (healthServer) {
      await new Promise((resolve) => healthServer.close(() => resolve()));
    }
  }

  return { stop, bot: discordBotManager };
}

const isMainModule = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainModule) {
  process.on('unhandledRejection', (reason) => {
    console.warn('[BOT-ONLY WARN] Unhandled Rejection intercepted:', reason);
  });
  process.on('uncaughtException', (err) => {
    console.error('[BOT-ONLY ERROR] Uncaught Exception intercepted:', err);
  });

  console.log('🤖 [BOT-ONLY] Iniciando CS2 Mix Hub Bot em modo dedicado...');
  const service = startBotOnlyService();

  const shutdown = (signal) => {
    console.log(`🛑 [BOT-ONLY] Recebido ${signal}, salvando mixes e encerrando...`);
    service.stop().then(() => process.exit(0));
    setTimeout(() => process.exit(0), 4000);
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
