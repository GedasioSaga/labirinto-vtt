/**
 * FACHADA DA MOCHILA PENDENTE PARA AS TELAS (Fase 3 da arrumação, muro
 * tela-sem-rede da guarda): o menu de mapas avisa quando um mapa muda de pasta
 * ou quando as fichas entram numa pasta, para a mochila que espera o Lobby
 * seguir junto. Só reexporta; a regra continua em
 * `net/nuvem/mochilaPendenteNoApp.ts`.
 */

export { fichasEntramNaPasta, mapaMudouDePasta, trabalhoDoMapaAberto, trocarSistemaDaPasta } from '../net/nuvem/mochilaPendenteNoApp'
