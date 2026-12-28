/**
 * Os comandos do mestre nos minijogos: convidar, começar, pausar, retomar e encerrar a
 * dança, o fogo, a bolha, a alavanca, a pesca, os jogos de mesa e o tiro, a leitura de cada
 * painel e o abalo. Cada comando despacha e relê o painel. Saiu do `createHostBridge` (Fase
 * 3).
 */
import type { HostResult, HostSession, HostWorld } from '../hostSession'
import type { HostBridge } from './tiposDaPonte'

/**
 * O que os minijogos do mestre leem da ponte. A sessão (`let` do `createHostBridge`) entra
 * como `lerSessao`.
 */
export interface ContextoDosMinijogosDoMestre {
  lerSessao: () => HostSession | null
  world: () => HostWorld
  comandoDoFogo: <T extends HostResult>(run: (room: HostSession) => T) => T | null
  comandoDaBolha: <T extends HostResult>(run: (room: HostSession) => T) => T | null
  comandoDoTiro: <T extends HostResult>(run: (room: HostSession) => T) => T | null
  comandoDaMesaDeJogo: <T extends HostResult>(run: (room: HostSession) => T) => T | null
  comandoDaPesca: <T extends HostResult>(run: (room: HostSession) => T) => T | null
  comandoDaAlavanca: <T extends HostResult>(run: (room: HostSession) => T) => T | null
  comandoDaDanca: <T extends HostResult>(run: (room: HostSession) => T) => T | null
  dispatch: (result: HostResult) => Promise<void>
}

export function criarMetodosDosMinijogosNaPonte(ctx: ContextoDosMinijogosDoMestre): Pick<HostBridge, 'convidarParaDanca' | 'comecarDanca' | 'pausarDanca' | 'retomarDanca' | 'encerrarDanca' | 'danca' | 'convidarParaFogo' | 'mudarFerramentaNoFogo' | 'convidarParaBolha' | 'comecarBolha' | 'pausarBolha' | 'retomarBolha' | 'encerrarBolha' | 'bolha' | 'convidarParaAlavanca' | 'comecarAlavanca' | 'pausarAlavanca' | 'retomarAlavanca' | 'encerrarAlavanca' | 'alavanca' | 'vivoDaAlavanca' | 'comecarFogo' | 'pausarFogo' | 'retomarFogo' | 'encerrarFogo' | 'fogo' | 'chamarParaOCassino' | 'comandoNoBingo' | 'convidarParaPesca' | 'pausarPesca' | 'retomarPesca' | 'encerrarPesca' | 'pesca' | 'ofertaDaMesa' | 'desafiarNaMesa' | 'responderConviteDeMesa' | 'chamarParaConviteDeMesa' | 'jogarNaMesa' | 'desistirNaMesa' | 'verAsMaosNaMesa' | 'tirarDaPartidaDeMesa' | 'encerrarPartidaDeMesa' | 'jogosDeMesa' | 'convidarParaTiro' | 'pausarTiro' | 'retomarTiro' | 'encerrarTiro' | 'reabrirTiro' | 'tiro' | 'abalo' | 'tiroDeCanhao' | 'quedaDoCanhao' | 'tirarDoCanhao' | 'resultadoDoCanhao' | 'mapaDaBala'> {
  const {
    lerSessao,
    world,
    comandoDoFogo,
    comandoDaBolha,
    comandoDoTiro,
    comandoDaMesaDeJogo,
    comandoDaPesca,
    comandoDaAlavanca,
    comandoDaDanca,
    dispatch,
  } = ctx
  return {
    convidarParaDanca(pinId, playerIds) {
      const result = comandoDaDanca((room) => room.convidarParaDanca(pinId, playerIds, world()))
      return result === null ? null : result.convite
    },

    comecarDanca() {
      return comandoDaDanca((room) => room.comecarDanca())?.comecou === true
    },

    pausarDanca() {
      return comandoDaDanca((room) => room.pausarDanca())?.ok === true
    },

    retomarDanca() {
      return comandoDaDanca((room) => room.retomarDanca())?.ok === true
    },

    encerrarDanca() {
      return comandoDaDanca((room) => room.encerrarDanca())?.ok === true
    },

    danca() {
      const session = lerSessao()
      return session === null ? null : session.danca()
    },

    convidarParaFogo(pinId, convidados, modo) {
      const result = comandoDoFogo((room) => room.convidarParaFogo(pinId, convidados, modo, world()))
      return result === null ? null : result.convite
    },

    mudarFerramentaNoFogo(playerId, ferramenta) {
      return comandoDoFogo((room) => room.mudarFerramentaNoFogo(playerId, ferramenta))?.ok === true
    },

    convidarParaBolha(pinId, playerIds, modo) {
      const result = comandoDaBolha((room) => room.convidarParaBolha(pinId, playerIds, modo, world()))
      return result === null ? null : result.convite
    },

    comecarBolha(dificuldade) {
      return comandoDaBolha((room) => room.comecarBolha(dificuldade))?.comecou === true
    },

    pausarBolha() {
      return comandoDaBolha((room) => room.pausarBolha())?.ok === true
    },

    retomarBolha() {
      return comandoDaBolha((room) => room.retomarBolha())?.ok === true
    },

    encerrarBolha() {
      return comandoDaBolha((room) => room.encerrarBolha())?.ok === true
    },

    bolha() {
      const session = lerSessao()
      return session === null ? null : session.bolha()
    },

    convidarParaAlavanca(pinId, playerIds) {
      const result = comandoDaAlavanca((room) => room.convidarParaAlavanca(pinId, playerIds, world()))
      return result === null ? null : result.convite
    },

    comecarAlavanca() {
      return comandoDaAlavanca((room) => room.comecarAlavanca())?.comecou === true
    },

    pausarAlavanca() {
      return comandoDaAlavanca((room) => room.pausarAlavanca())?.ok === true
    },

    retomarAlavanca() {
      return comandoDaAlavanca((room) => room.retomarAlavanca())?.ok === true
    },

    encerrarAlavanca() {
      return comandoDaAlavanca((room) => room.encerrarAlavanca())?.ok === true
    },

    alavanca() {
      const session = lerSessao()
      return session === null ? null : session.alavanca()
    },

    vivoDaAlavanca() {
      const session = lerSessao()
      return session === null ? null : session.vivoDaAlavanca()
    },

    comecarFogo(dificuldade) {
      return comandoDoFogo((room) => room.comecarFogo(dificuldade))?.comecou === true
    },

    pausarFogo() {
      return comandoDoFogo((room) => room.pausarFogo())?.ok === true
    },

    retomarFogo() {
      return comandoDoFogo((room) => room.retomarFogo())?.ok === true
    },

    encerrarFogo() {
      return comandoDoFogo((room) => room.encerrarFogo())?.ok === true
    },

    fogo() {
      const session = lerSessao()
      return session === null ? null : session.fogo()
    },

    convidarParaPesca(pinId, playerIds) {
      const result = comandoDaPesca((room) => room.convidarParaPesca(pinId, playerIds, world()))
      return result === null ? null : result.convite
    },

    chamarParaOCassino(pinId) {
      const result = comandoDaPesca((room) => room.chamarParaOCassino(pinId, world()))
      return result === null ? null : result.convite
    },

    comandoNoBingo(pinId, comando) {
      comandoDaPesca((room) => room.comandoNoBingo(pinId, comando, world()))
    },

    pausarPesca(pinId) {
      return comandoDaPesca((room) => room.pausarPesca(pinId))?.ok === true
    },

    retomarPesca(pinId) {
      return comandoDaPesca((room) => room.retomarPesca(pinId))?.ok === true
    },

    encerrarPesca(pinId) {
      return comandoDaPesca((room) => room.encerrarPesca(pinId))?.ok === true
    },

    pesca() {
      const session = lerSessao()
      return session === null ? [] : session.pesca()
    },

    ofertaDaMesa(propId) {
      const session = lerSessao()
      return session === null ? null : session.ofertaDaMesa(propId, world())
    },

    desafiarNaMesa(propId, jogo, convidados, opcoes, robos) {
      return comandoDaMesaDeJogo((room) => room.desafiarNaMesa(propId, jogo, convidados, world(), opcoes, robos))?.desafio ?? null
    },

    responderConviteDeMesa(convite, aceito, com) {
      comandoDaMesaDeJogo((room) => room.responderConviteDeMesa(convite, aceito, com))
    },

    chamarParaConviteDeMesa(convite, ref) {
      comandoDaMesaDeJogo((room) => room.chamarParaConviteDeMesa(convite, ref, world()))
    },

    jogarNaMesa(partida, versao, indice) {
      comandoDaMesaDeJogo((room) => room.jogarNaMesa(partida, versao, indice))
    },

    desistirNaMesa(partida) {
      comandoDaMesaDeJogo((room) => room.desistirNaMesa(partida))
    },

    verAsMaosNaMesa(partida, ligado) {
      comandoDaMesaDeJogo((room) => room.verAsMaosNaMesa(partida, ligado))
    },

    tirarDaPartidaDeMesa(partida, lugar) {
      comandoDaMesaDeJogo((room) => room.tirarDaPartidaDeMesa(partida, lugar))
    },

    encerrarPartidaDeMesa(id) {
      return comandoDaMesaDeJogo((room) => room.encerrarPartidaDeMesa(id))?.ok === true
    },

    jogosDeMesa() {
      const session = lerSessao()
      return session === null ? null : session.jogosDeMesa()
    },

    convidarParaTiro(pinId, playerIds) {
      const result = comandoDoTiro((room) => room.convidarParaTiro(pinId, playerIds, world()))
      return result === null ? null : result.convite
    },

    pausarTiro(pinId) {
      return comandoDoTiro((room) => room.pausarTiro(pinId))?.ok === true
    },

    retomarTiro(pinId) {
      return comandoDoTiro((room) => room.retomarTiro(pinId))?.ok === true
    },

    encerrarTiro(pinId) {
      return comandoDoTiro((room) => room.encerrarTiro(pinId))?.ok === true
    },

    reabrirTiro(pinId) {
      return comandoDoTiro((room) => room.reabrirTiro(pinId, world()))?.ok === true
    },

    tiro() {
      const session = lerSessao()
      return session === null ? [] : session.tiro()
    },

    abalo(origem, textos, vizinhas) {
      const session = lerSessao()
      if (session === null) return null
      const result = session.abalo(origem, textos, vizinhas, world())
      void dispatch(result)
      return result.porFaixa
    },

    tiroDeCanhao(tiro) {
      const session = lerSessao()
      if (session === null) return
      void dispatch(session.tiroDeCanhao(tiro, world()))
    },

    quedaDoCanhao(tiroId) {
      const session = lerSessao()
      if (session !== null) void dispatch(session.quedaDoCanhao(tiroId))
    },

    tirarDoCanhao(peca) {
      const session = lerSessao()
      if (session !== null) void dispatch(session.tirarDoCanhao(peca))
    },

    resultadoDoCanhao(tiroId, decisao) {
      const session = lerSessao()
      if (session !== null) void dispatch(session.resultadoDoCanhao(tiroId, decisao))
    },

    mapaDaBala(map, piso) {
      return lerSessao()?.mapaDaBala(map, piso) ?? map
    },
  }
}
