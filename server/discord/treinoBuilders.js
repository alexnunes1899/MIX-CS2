import { ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } from 'discord.js';
import {
  buildTreinoCfg,
  buildTreinoLeiaMeMd,
  resolveTreinoMapKey,
  TREINO_MAPS,
} from '../../shared/treinoCfg.js';

/**
 * Builds message 1: text-only CS2 practice guide without attachments.
 */
export function buildTreinoGuidePayload(mapQuery = '') {
  const mapKey = resolveTreinoMapKey(mapQuery);
  const mapObj = TREINO_MAPS.find((m) => m.id === mapKey) || null;
  const activationCmd = mapObj ? `exec treino; ${mapObj.id}` : 'exec treino; mirage';
  const titleSuffix = mapObj ? ` (${mapObj.emoji} ${mapObj.name})` : '';

  const guideText = [
    `## 🎯 TREINO FÁCIL CS2 • SPAWNS TR REAIS${titleSuffix}`,
    '',
    '**1️⃣ Instalação Fácil**',
    '• Baixe o **`treino.cfg`** abaixo e salve na pasta `cfg` do CS2:',
    '`C:\\Program Files (x86)\\Steam\\steamapps\\common\\Counter-Strike Global Offensive\\game\\csgo\\cfg\\treino.cfg`',
    '*(Ou baixe o pacote `.zip` com o instalador **`instalar-treino.bat`** no botão abaixo — basta extrair e dar 2 cliques!)*',
    '',
    '**2️⃣ Como Ativar no Jogo**',
    "• Abra um mapa no modo **Treino**, abra o console (`'` ou `~`) e digite:",
    '```cfg',
    activationCmd,
    '```',
    '• **Dust 2 (`15`):** `1–0, Del, Enter, +, -, *` • **Anubis / Overpass (`11`):** `1–0 + Del`',
    '• **Mirage (`10`):** `1–0` • **Nuke / Train (`6`):** `1–6`',
    '• **Cache / Inferno / Ancient / Vertigo (`5`):** `1–5` • **Office / Italy (`5*`):** `1–5` *(sem fonte pública)*',
    '',
    '**3️⃣ Atalhos do Treino**',
    '• **`P`** Repetir granada • **`N`** Voar (`noclip`) • **`O`** Kit AWP + Granadas',
    '• **`K`** / **`I`** Câmera lenta `0.3x` / Normal • **`U`** Reiniciar • **`L`** Raio-X modelos',
    '• **`reset`** Limpa o Numpad (`KP_1–KP_0, Del, Enter, +, -, *`) e recarrega sua `autoexec`',
  ].join('\n');

  return { content: guideText };
}

/**
 * Builds message 2: downloadable treino.cfg + LEIA-ME-Treino.txt and quick action buttons.
 */
export function buildTreinoDownloadPayload(treinoWebUrl) {
  const cfgBuffer = Buffer.from(buildTreinoCfg(), 'utf-8');
  const leiaMeBuffer = Buffer.from(buildTreinoLeiaMeMd(), 'utf-8');

  const cfgAttachment = new AttachmentBuilder(cfgBuffer, { name: 'treino.cfg' });
  const guideTxtAttachment = new AttachmentBuilder(leiaMeBuffer, { name: 'LEIA-ME-Treino.txt' });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel('Baixar .zip Fácil / Personalizar')
      .setEmoji('📦')
      .setStyle(ButtonStyle.Link)
      .setURL(treinoWebUrl),
    new ButtonBuilder()
      .setCustomId('treino_rcon_apply')
      .setLabel('Aplicar via RCON')
      .setEmoji('⚡')
      .setStyle(ButtonStyle.Secondary)
  );

  return {
    content: '📥 **Arquivos para download abaixo** *(salve o `treino.cfg` na pasta `cfg` do CS2)*:',
    files: [cfgAttachment, guideTxtAttachment],
    components: [row],
  };
}
