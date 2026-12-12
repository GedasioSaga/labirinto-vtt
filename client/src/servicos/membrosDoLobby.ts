/**
 * FACHADA DA LISTA DE JOGADORES DO LOBBY (Fase 3 da arrumação, muro
 * tela-sem-rede da guarda): o nome do mestre e quem entra no site. Os textos do
 * Lobby (`components/nuvem/textosDoLobby.ts`) também entram na página do
 * jogador, então esta fachada só reexporta `net/nuvem/membrosPendentes.ts`, o
 * mesmo módulo que ela já carregava. Os tipos ficam em `tipos/rede.ts`.
 */

export { corpoDosMembros, membrosDasContas, NOME_DO_MESTRE } from '../net/nuvem/membrosPendentes'
