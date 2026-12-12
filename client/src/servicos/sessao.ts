/**
 * FACHADA DA SESSÃO PARA AS TELAS (Fase 3 da arrumação, muro tela-sem-rede da
 * guarda): os tetos do protocolo que os campos respeitam e as contas da sessão
 * que o painel da sala mostra. Só reexporta; a regra continua em `net/`.
 * Os tipos ficam em `tipos/rede.ts`.
 */

// Tetos do protocolo: o campo da tela corta no mesmo tamanho que o host aceita.
export { ALARM_MAX_LENGTH, NOTE_MAX_LENGTH, SECRET_CHECK_LABEL_MAX_LENGTH } from '../net/protocol'
export { PERSONAGEM_NOME_MAX } from '../net/protocoloDoPersonagem'

// Visão e memória de cada jogador no painel da sala.
export { MAX_SCENE_MEMORIES_PER_PLAYER, ownTokenIdsOf, VISION_RADIUS_MAX, VISION_RADIUS_MIN, VISION_RADIUS_STEP } from '../net/hostSession'
