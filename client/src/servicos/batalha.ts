/**
 * FACHADA DA BATALHA (Fase 3 da arrumação, muro tela-sem-rede da guarda). Hoje
 * só o `components/batalha/contratoDoCombate.testkit.ts` usa: o contrato do
 * combate monta o host de verdade e lê o resultado como o jogador lê. As telas
 * da batalha só usam tipos, que vêm de `tipos/rede.ts`.
 */

export { criarBatalhaNoHost } from '../net/batalhaNoHost'
export { parseBatalhaResultado } from '../net/protocoloDaBatalha'
