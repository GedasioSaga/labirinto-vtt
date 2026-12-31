import { direcaoDaRotacao } from '../lib/batalha/area'
import { fotoDoCartao } from '../lib/batalha/fotoDoCartao'
import { mapaDoAlcance } from '../lib/batalha/alcance/segmentos'
import { moveCrossesWall } from '../lib/collision'
import { danoQueCaiNaFicha } from '../regras/danoDoCeu'
import { lavaNaFicha } from '../regras/lavaQueFere'
import { dentroDoMapa } from '../regras/bordaDoMapa'
import { fichaNaLuz } from '../lib/luzNaFicha'
import { casasDeMetal as casasDosObjetosMetalicos } from '../lib/metalDoMapa'
import { withPlayerVisibleTokens } from '../lib/pinTravel'
import { mapaDoPiso, pisoDe } from '../lib/pisos'
import { temporariosDaCena } from '../lib/batalha/invocacao'
import type { Casa } from '../lib/batalha/area'
import type { MapaDoAlcance } from '../lib/batalha/alcance/quemEntra'
import type { FrascoQueEstourou, MesaDaBatalha, PedidoDeDeslocamento, PontoNoMapa } from '../lib/batalha/mesa'
import { casaDoToken, pegadaNoRelevo } from '../lib/batalha/movimentoEmBatalha'
import * as mapFactory from '../lib/mapFactory'
import { mudarFichaNoMapa } from '../lib/prazoDaCondicao'
import { tamanhoPadraoDaCena } from '../lib/tamanhoAoEntrar'
import type { MapData, Token } from '../types/map'
import { applyItemsInScene, equipesAtivas, mochilaMoraNaFicha, periodoDaSessao, personagensAtivos, sistemaAtivo, useAdventureStore } from './adventureStore'
import { chaoNaTelaDela } from './chaoNaTelaDela'
import { useMapStore } from './mapStore'
import { useCondicoesPropriasStore } from './condicoesPropriasStore'
import { casaCobreOPonto, comAsCasasDeParede } from '../regras/cidade/paredes'
import { pedraNoPonto } from '../regras/relevo/paredes'
import { caminhoDoDeslocamento, ehQueda, mesmoFim, passoComAMuralha, passosNoRelevo, type CaminhoDoDeslocamento, type PassoDoDeslocamento } from '../lib/batalha/deslocamento'
import { hasLineOfSight } from '../lib/linhaDeVisao'
import { comoElaConhece } from '../lib/nevoa/escondidoDela'
import { findOccupant } from '../lib/movementRules'
import { sistemaPorId, useRpgStore } from './rpgStore'

/**
 * A MESA DE VERDADE da batalha (fase 0 de
 * docs/planos/batalha-arena-de-testes-plano.md, seção 4.2): as fichas da
 * aventura aberta (ou da pasta, quando o mapa herda) e o sistema em uso.
 * Exatamente o que a `batalhaStore` lia e gravava direto antes da fábrica:
 * `personagensAtivos`, `equipesAtivas`, `sistemaAtivo` e os ajustes pela
 * aventura (o histórico da ficha cresce e a mudança chega ao jogador pelo
 * `syncPersonagens` de sempre).
 *
 * INVOCAÇÃO (docs/planos/batalha-invocacao-plano.md): o personagem
 * temporário do invocado entra pela aventura (como as fichas do "Quem entra
 * na batalha?") e o token pelo mapa da cena: o aberto pelo `useMapStore`
 * (passo do desfazer do mapa, como o "Ligar token"), o de fundo pelo
 * `updateBackgroundScene`. A SAÍDA do token fica fora do desfazer do mapa
 * (`tirarToken`).
 *
 * Cada leitura pega o estado de AGORA; nada fica guardado aqui.
 */

/** A cena da batalha é a aberta no editor (a chave é a de `App.tsx`: a cena da aventura, ou o mapa solto). */
function cenaAberta(sceneKey: string): boolean {
  return (useAdventureStore.getState().activeSceneId ?? useMapStore.getState().map.id) === sceneKey
}

/** Os tokens da cena: a aberta, ou a de fundo já carregada; cena que não está à mão = nenhum. */
function tokensDaCena(sceneKey: string): readonly Token[] {
  if (cenaAberta(sceneKey)) return useMapStore.getState().map.tokens
  const slot = useAdventureStore.getState().cache[sceneKey]
  return slot !== undefined && slot.status === 'ok' ? slot.map.tokens : []
}

/**
 * O invocado como nasce na cena: no "Tamanho da ficha ao entrar" dela, quando
 * a cena tem (`lib/tamanhoAoEntrar.ts`), como toda ficha nova; senão como veio.
 */
function invocadoNoTamanhoDaCena(sceneKey: string, token: Token): Token {
  const slot = useAdventureStore.getState().cache[sceneKey]
  const mapa = cenaAberta(sceneKey) ? useMapStore.getState().map : slot !== undefined && slot.status === 'ok' ? slot.map : null
  const padrao = mapa === null ? null : tamanhoPadraoDaCena(mapa)
  return padrao === null || token.size === padrao ? token : { ...token, size: padrao }
}

/** O mapa inteiro da cena (a aberta ou a de fundo à mão); `null` = cena fora de alcance. */
function mapaDaCena(sceneKey: string): MapData | null {
  if (cenaAberta(sceneKey)) return useMapStore.getState().map
  const slot = useAdventureStore.getState().cache[sceneKey]
  return slot !== undefined && slot.status === 'ok' ? slot.map : null
}

const chaveDaCasa = (casa: { col: number; row: number }): string => `${casa.col},${casa.row}`

/** L2: quantas casas de vão o invocado "colado" pode ficar do dono quando as de encosto estão ocupadas. */
const VAO_DO_COLADO_MAX = 2

/** O canto de cima à esquerda da área do token (centro em px do mundo, lado em casas), na grade. */
function cantoDoToken(token: Pick<Token, 'x' | 'y' | 'size'>, grid: number): { col: number; row: number; lado: number } {
  const lado = Math.max(1, Math.round(token.size ?? 1))
  return { col: Math.round(token.x / grid - lado / 2), row: Math.round(token.y / grid - lado / 2), lado }
}

/** Onde nasce quem aparece ao lado do dono: as fichas do piso que ocupam casa, e se o ponto serve. */
interface VoltaDoDono {
  ocupam: readonly Token[]
  serve: (ponto: { x: number; y: number }) => boolean
}

/**
 * A volta do dono, para o invocado colado e o companion: sempre dentro do mapa. A ficha de uma jogadora usa o mapa que a tela dela tem
 * (`chaoNaTelaDela`): a ficha e a parede que ela vê desviam, e a ficha que ela não vê não desvia, porque a casa pulada contaria que há
 * algo ali. Sem dona, ou sem sala, vale o mapa inteiro, sem as paredes.
 */
function voltaDoDono(mapa: MapData, dono: Token): VoltaDoDono {
  const piso = pisoDe(dono)
  const chao = chaoNaTelaDela(dono.id, mapa, { x: dono.x, y: dono.y, piso: dono.piso })
  if (chao === null) {
    // A parede do mapa não conta aqui, como sempre; a casa do bairro, a pedra e a beira do relevo, sim (31/12/2026).
    const andar = mapaDoPiso(mapa, piso)
    const pedra = comAsCasasDeParede([], andar, piso, dono)
    return {
      ocupam: mapa.tokens.filter((token) => pisoDe(token) === piso),
      serve: (ponto) => dentroDoMapa(mapa, ponto) && !casaCobreOPonto(andar, ponto, piso) && !pedra.some((parede) => moveCrossesWall(dono, ponto, parede)),
    }
  }
  const dela = withPlayerVisibleTokens(mapaDoPiso(chao.mapa, piso))
  // A casa do bairro, a pedra do relevo e a rocha da caverna que a dona conhece: a invocação não nasce dentro delas nem do outro lado.
  const paredes = comAsCasasDeParede(dela.walls, dela, piso, dono)
  return {
    ocupam: [...dela.tokens, dono],
    serve: (ponto) => dentroDoMapa(mapa, ponto) && !chao.cortada(dono, ponto) && !casaCobreOPonto(dela, ponto, piso) && !paredes.some((parede) => moveCrossesWall(dono, ponto, parede)),
  }
}

/**
 * L2 (laboratório §3.3, "nasce colado no dono"): o centro (px do mundo) da área `lado` x `lado` livre mais perto do
 * dono, no piso dele: primeiro encostada (vão 0), depois com 1 e 2 casas de vão; no mesmo vão, de cima para baixo e da
 * esquerda para a direita. Livre = nenhuma casa sob outro token do piso, e todas servindo (`voltaDoDono`). `null` = nenhuma área livre em volta.
 */
function casaColadaNoMapa(mapa: MapData, dono: Token, lado: number): { x: number; y: number } | null {
  const { grid } = mapa
  const { ocupam, serve } = voltaDoDono(mapa, dono)
  const ocupadas = new Set<string>()
  for (const token of ocupam) {
    const canto = cantoDoToken(token, grid)
    for (let dc = 0; dc < canto.lado; dc += 1) for (let dr = 0; dr < canto.lado; dr += 1) ocupadas.add(chaveDaCasa({ col: canto.col + dc, row: canto.row + dr }))
  }
  const livre = (col: number, row: number): boolean => {
    for (let dc = 0; dc < lado; dc += 1) for (let dr = 0; dr < lado; dr += 1) if (ocupadas.has(chaveDaCasa({ col: col + dc, row: row + dr })) || !serve({ x: (col + dc + 0.5) * grid, y: (row + dr + 0.5) * grid })) return false
    return true
  }
  const base = cantoDoToken(dono, grid)
  for (let vao = 0; vao <= VAO_DO_COLADO_MAX; vao += 1) {
    for (let row = base.row - lado - vao; row <= base.row + base.lado + vao; row += 1) {
      for (let col = base.col - lado - vao; col <= base.col + base.lado + vao; col += 1) {
        // O vão entre as duas áreas (0 = encostadas); só as deste anel, e nunca em cima do dono (a casa dele está ocupada).
        const vaoX = Math.max(0, base.col - (col + lado), col - (base.col + base.lado))
        const vaoY = Math.max(0, base.row - (row + lado), row - (base.row + base.lado))
        if (Math.max(vaoX, vaoY) !== vao || !livre(col, row)) continue
        return { x: (col + lado / 2) * grid, y: (row + lado / 2) * grid }
      }
    }
  }
  return null
}

/** As 8 casas em volta (primeiro as dos lados, depois as diagonais) e o anel de fora: onde os companions nascem. */
function casasEmVolta(centro: { col: number; row: number }): { col: number; row: number }[] {
  const anel1 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]
  const anel2: number[][] = []
  for (let dc = -2; dc <= 2; dc += 1) for (let dr = -2; dr <= 2; dr += 1) if (Math.max(Math.abs(dc), Math.abs(dr)) === 2) anel2.push([dc, dr])
  return [...anel1, ...anel2].flatMap(([dc, dr]) => (dc === undefined || dr === undefined ? [] : [{ col: centro.col + dc, row: centro.row + dr }])).filter((casa) => casa.col >= 0 && casa.row >= 0)
}

/** Muda o mapa da cena: a aberta por `naAberta`, a de fundo por `mudar`. `false` = cena que não está à mão. */
function mudarACena(sceneKey: string, naAberta: () => void, mudar: (map: MapData) => MapData): boolean {
  if (cenaAberta(sceneKey)) {
    naAberta()
    return true
  }
  const aventura = useAdventureStore.getState()
  if (aventura.cache[sceneKey]?.status !== 'ok') return false
  aventura.updateBackgroundScene(sceneKey, mudar)
  return true
}

/** Muda o mapa da cena (a aberta, ou a de fundo) pelo caminho do jogador: o Ctrl+Z do mestre não desfaz nem traz de volta. */
function mudarForaDoDesfazer(sceneKey: string, transformar: (map: MapData) => MapData): void {
  if (cenaAberta(sceneKey)) useMapStore.getState().applyPlayerChange(transformar)
  else useAdventureStore.getState().applyPlayerChangeToBackgroundScene(sceneKey, transformar)
}

/**
 * O token do invocado sai FORA do desfazer do mapa, como a mudança de um
 * jogador (`applyPlayerChange`): sai também de cada passo guardado. Pelo
 * `removeToken` ele entraria no Ctrl+Z, e o Ctrl+Z traria de volta um token
 * ligado a um personagem temporário já apagado, que nada mais limpa e fica
 * salvo. Quem traz o invocado de volta é o Desfazer da batalha (`criarInvocado`).
 */
function tirarToken(sceneKey: string, tokenId: string): void {
  // Invocação que é um veículo com mapa de dentro: quem está lá sai antes, e a porta não fica solta.
  useAdventureStore.getState().guardarAPortaDoVeiculo(tokenId, cenaAberta(sceneKey) ? undefined : sceneKey)
  mudarForaDoDesfazer(sceneKey, (map) => (map.tokens.some((token) => token.id === tokenId) ? mapFactory.removeToken(map, tokenId) : map))
}

/** Muda um token da cena (a aberta pelo caminho do jogador, a de fundo pela aventura), como o Ctrl+Z do mestre espera. */
function mudarFichaNaCena(sceneKey: string, tokenId: string, mudar: (token: Token) => Token): void {
  mudarForaDoDesfazer(sceneKey, (map) => mudarFichaNoMapa(map, tokenId, mudar))
}

type PintorDaNuvem = (mapa: MapData, estouro: FrascoQueEstourou, mudar: (transformar: (map: MapData) => MapData) => void) => void

/**
 * Quem desenha a nuvem do frasco de gás (`stores/nuvemDoFrasco.ts`). O app do mestre o liga ao abrir: esta mesa também vai no pacote
 * da página do jogador, que não pode levar a tabela das misturas (`regras/alquimia/livre/segredo.test.ts`).
 */
let pintarANuvem: PintorDaNuvem | null = null
export function ligarNuvemDoFrasco(pintar: PintorDaNuvem): void {
  pintarANuvem = pintar
}

/** O caminho, e em que lado da ponte ele acaba (`setTokenPosition`); `undefined` = sem relevo, ou quem salta, e a altura de onde ela veio decide. */
interface CaminhoNoMapa extends CaminhoDoDeslocamento {
  camada?: 'cima' | 'baixo'
}

/**
 * A conta do deslocamento da ficha `tokenId` (`MesaDaBatalha.deslocarToken`): `caminho` a anda com as paredes e o relevo do `alcance` e as
 * `fichas` que lhe derem. `null` = ela, a referência ou a cena fora de alcance.
 */
function contaDoDeslocamento(sceneKey: string, tokenId: string, pedido: PedidoDeDeslocamento) {
  const map = mapaDaCena(sceneKey)
  const movido = map?.tokens.find((candidato) => candidato.id === tokenId)
  if (map === null || movido === undefined || !(map.grid > 0)) return null
  const { grid } = map
  const { de: daReferencia } = pedido
  const referencia = typeof daReferencia === 'string' ? map.tokens.find((candidato) => candidato.id === daReferencia) : undefined
  const casaDaReferencia = typeof daReferencia !== 'string' ? daReferencia : referencia === undefined ? null : casaDoToken(referencia, referencia.size, grid)
  if (casaDaReferencia === null) return null
  const piso = pisoDe(movido)
  const casaDoMovido = casaDoToken(movido, movido.size, grid)
  const pontoDa = (casa: Casa) => ({ x: movido.x + (casa.col - casaDoMovido.col) * grid, y: movido.y + (casa.row - casaDoMovido.row) * grid })
  const salta = pedido.rumo === 'salto'
  // O relevo é o do mapa de cada conta, como as paredes: lido sempre do mapa do mestre, o escondido nunca contaria como segredo.
  const caminho = ({ segmentos, relevo }: MapaDoAlcance, fichas: readonly Token[]): CaminhoNoMapa => {
    const passos = relevo === undefined || salta ? undefined : passosNoRelevo(relevo, movido, grid, (de, p) => hasLineOfSight(de, p, segmentos) && findOccupant(fichas, tokenId, p, grid) === undefined)
    /** Quem salta ou troca de lugar só não chega dentro da pedra. */
    const relevoNoPasso = (de: PontoNoMapa, para: PontoNoMapa, casa: Casa): PassoDoDeslocamento => {
      if (relevo !== undefined && salta) return pedraNoPonto(relevo, para, piso) ? 'parede' : 'livre'
      return passos?.passo(de, para, casa) ?? 'livre'
    }
    const passo = (de: Casa, para: Casa): PassoDoDeslocamento => {
      if (para.col < 0 || para.row < 0 || para.col >= Math.ceil(map.width) || para.row >= Math.ceil(map.height)) return 'borda'
      const ponto = pontoDa(para)
      if (!hasLineOfSight(pontoDa(de), ponto, segmentos)) return 'parede'
      const noRelevo = relevoNoPasso(pontoDa(de), ponto, para)
      if (noRelevo !== 'livre') return noRelevo
      const ocupante = findOccupant(fichas, tokenId, ponto, grid)
      if (ocupante === undefined) return 'livre'
      // A ficha grande de quem puxa ocupa mais de uma casa: chegar nela é ficar colado, não bater.
      return ocupante.id === referencia?.id ? 'colado' : { ficha: ocupante.id }
    }
    const feito = caminhoDoDeslocamento(casaDaReferencia, casaDoMovido, pedido.casas, pedido.rumo, passoComAMuralha(passo, pedido.muralha))
    return passos === undefined ? feito : { ...feito, camada: passos.camada(pontoDa(feito.casas[feito.casas.length - 1] ?? casaDoMovido)) }
  }
  return { map, movido, piso, doPiso: map.tokens.filter((token) => pisoDe(token) === piso), pontoDa, caminho }
}

export const mesaDaAventura: MesaDaBatalha = {
  personagens: () => personagensAtivos(useAdventureStore.getState()),
  sistema: () => sistemaPorId(useRpgStore.getState().biblioteca, sistemaAtivo(useAdventureStore.getState())) ?? null,
  equipes: () => equipesAtivas(useAdventureStore.getState()),
  ajustarPersonagem: (personagemId, ajustar) => useAdventureStore.getState().ajustarPersonagem(personagemId, ajustar),
  trocarEquipe: (personagemId, equipeId) => useAdventureStore.getState().trocarEquipe(personagemId, equipeId),
  salvarEquipes: (equipes) => useAdventureStore.getState().salvarEquipes(equipes),

  criarInvocado: (sceneKey, personagem, token) => {
    const aventura = useAdventureStore.getState()
    const novoPersonagem = personagem !== null && !personagensAtivos(aventura).some((candidato) => candidato.id === personagem.id)
    if (novoPersonagem && !aventura.adicionarPersonagens([personagem])) return false
    if (token === null || tokensDaCena(sceneKey).some((candidato) => candidato.id === token.id)) return true
    const nasce = invocadoNoTamanhoDaCena(sceneKey, token)
    if (mudarACena(sceneKey, () => useMapStore.getState().addToken(nasce), (map) => mapFactory.addToken(map, nasce))) {
      aventura.devolverAPortaDoVeiculo(nasce.id, cenaAberta(sceneKey) ? undefined : sceneKey)
      return true
    }
    // Sem cena onde pôr o token: o personagem que acabou de entrar sai (nada fica pela metade).
    if (novoPersonagem) useAdventureStore.getState().apagarPersonagem(personagem.id)
    return false
  },

  tirarInvocado: (sceneKey, personagemId, tokenId) => {
    const personagem = personagensAtivos(useAdventureStore.getState()).find((candidato) => candidato.id === personagemId) ?? null
    const token = tokensDaCena(sceneKey).find((candidato) => candidato.id === tokenId) ?? null
    if (token !== null) tirarToken(sceneKey, tokenId)
    if (personagem !== null) useAdventureStore.getState().apagarPersonagem(personagemId)
    return { personagem, token }
  },

  limparInvocados: (sceneKey) => {
    const temporarios = temporariosDaCena(personagensAtivos(useAdventureStore.getState()), sceneKey)
    if (temporarios.length === 0) return
    const ids = new Set(temporarios.map((personagem) => personagem.id))
    for (const token of tokensDaCena(sceneKey)) if (token.characterId !== null && ids.has(token.characterId)) tirarToken(sceneKey, token.id)
    for (const personagem of temporarios) useAdventureStore.getState().apagarPersonagem(personagem.id)
  },

  porCompanionsAoLado: (sceneKey, donoTokenId, quem) => {
    const mapa = mapaDaCena(sceneKey)
    const dono = mapa?.tokens.find((token) => token.id === donoTokenId)
    if (mapa === null || dono === undefined || !(mapa.grid > 0)) return null
    const postos: { personagemId: string; tokenId: string; criado: boolean }[] = []
    const novos: Token[] = []
    const { ocupam, serve } = voltaDoDono(mapa, dono)
    const ocupadas = new Set(ocupam.map((token) => chaveDaCasa(casaDoToken(token, token.size, mapa.grid))))
    const doDono = casaDoToken(dono, dono.size, mapa.grid)
    const naCasa = (casa: { col: number; row: number }) => ({ x: dono.x + (casa.col - doDono.col) * mapa.grid, y: dono.y + (casa.row - doDono.row) * mapa.grid })
    const casas = casasEmVolta(doDono).filter((casa) => serve(naCasa(casa)))
    for (const { personagemId, nome } of quem) {
      const ja = mapa.tokens.find((token) => token.characterId === personagemId)
      if (ja !== undefined) {
        postos.push({ personagemId, tokenId: ja.id, criado: false })
        continue
      }
      // A casa livre mais perto do dono; sem nenhuma em volta, em cima do dono (o mestre arrasta).
      const casa = casas.find((candidata) => !ocupadas.has(chaveDaCasa(candidata)))
      if (casa !== undefined) ocupadas.add(chaveDaCasa(casa))
      const token: Token = invocadoNoTamanhoDaCena(sceneKey, { id: crypto.randomUUID(), characterId: personagemId, name: nome, ...naCasa(casa ?? doDono), size: 1, image: null })
      if (dono.piso !== undefined) token.piso = dono.piso
      novos.push(token)
      postos.push({ personagemId, tokenId: token.id, criado: true })
    }
    if (novos.length === 0) return postos
    // Um passo só no mapa: todos os tokens entram juntos (a cena aberta pelo mapStore, a de fundo pela aventura).
    const comTodos = (map: MapData): MapData => novos.reduce((acumulado, token) => mapFactory.addToken(acumulado, token), map)
    const entrou = mudarACena(sceneKey, () => useMapStore.getState().applyPlayerChange(comTodos), comTodos)
    return entrou ? postos : null
  },

  casaAoLadoDoDono: (sceneKey, donoTokenId, lado) => {
    const mapa = mapaDaCena(sceneKey)
    const dono = mapa?.tokens.find((token) => token.id === donoTokenId)
    if (mapa === null || dono === undefined || !(mapa.grid > 0)) return null
    const casa = casaColadaNoMapa(mapa, dono, Math.max(1, Math.round(lado)))
    if (casa === null) return null
    const piso = pisoDe(dono)
    return piso === 0 ? casa : { ...casa, piso }
  },

  tirarTokensDosCompanions: (sceneKey, tokenIds) => {
    for (const tokenId of tokenIds) tirarToken(sceneKey, tokenId)
  },

  fichaDaCena: (sceneKey, tokenId) => tokensDaCena(sceneKey).find((candidato) => candidato.id === tokenId) ?? null,

  fichasDaCena: (sceneKey) => tokensDaCena(sceneKey),

  mudarFichaDaCena: mudarFichaNaCena,

  fotoDoInvocado: (sceneKey, tokenId, imagem) => {
    // A foto chega depois do Colocar; o token que saiu nesse meio tempo fica de fora (`mudarFichaNoMapa` só muda o que existe).
    fotoDoCartao(imagem)
      .then((foto) => {
        if (foto !== null) mudarFichaNaCena(sceneKey, tokenId, (token) => ({ ...token, imageData: foto }))
      })
      .catch(() => undefined)
  },

  mochilaDoBoneco: (sceneKey, tokenId) => {
    if (mochilaMoraNaFicha(useAdventureStore.getState())) return null
    const token = tokensDaCena(sceneKey).find((candidato) => candidato.id === tokenId)
    return token === undefined ? null : (token.mochila ?? [])
  },

  // O caminho dos itens do mapa (`applyItemsInScene`): o Ctrl+Z do mestre não traz de volta a bala gasta, e a cena de fundo marca o Salvar.
  gravarMochilaDoBoneco: (sceneKey, tokenId, mochila) => applyItemsInScene({ mochilas: [{ tokenId, mochila }], ...(cenaAberta(sceneKey) ? {} : { sceneId: sceneKey }) }),

  posicaoDoToken: (sceneKey, tokenId) => {
    const map = mapaDaCena(sceneKey)
    const token = map?.tokens.find((candidato) => candidato.id === tokenId)
    if (map === null || token === undefined || !(map.grid > 0)) return null
    return { casa: casaDoToken(token, token.size, map.grid), direcao: direcaoDaRotacao(token.rotation), pegada: pegadaNoRelevo(token, map.grid, map) }
  },

  // Fase C do alcance: o mestre (e o NPC) mede com o mapa inteiro, no piso da ficha que usa.
  mapaDoAlcance: (sceneKey, tokenId) => {
    const map = mapaDaCena(sceneKey)
    const token = map?.tokens.find((candidato) => candidato.id === tokenId)
    return map === null || token === undefined || !(map.grid > 0) ? null : mapaDoAlcance(map, pisoDe(token))
  },

  // L7h (fila nº 14e (a)): o "há metal ali?" do Passo de Tração lê os objetos Metálicos do mapa, no piso de quem usa.
  casasDeMetal: (sceneKey, tokenId) => {
    const map = mapaDaCena(sceneKey)
    const token = map?.tokens.find((candidato) => candidato.id === tokenId)
    if (map === null || token === undefined) return []
    const piso = pisoDe(token)
    return casasDosObjetosMetalicos({ grid: map.grid, props: map.props.filter((prop) => pisoDe(prop) === piso) })
  },

  // ITENS REFEITOS, E6c: a mesa da aventura guarda as condições na ficha (o catálogo das criadas é o do mestre).
  condicoesCriadas: () => useCondicoesPropriasStore.getState().catalogo,

  // E6c (A5): o empurrão anda casa por casa para longe de quem bateu, sem sair do mapa, sem cair em cima de outra
  // ficha do mesmo piso e sem atravessar parede (a mesma parede da visão e do alcance). Fora do Ctrl+Z do mestre.
  // Kit magnético (D6): o empurrão é o "longe" do deslocamento geral (o mesmo caminho, as mesmas paradas).
  empurrarToken: (sceneKey, tokenId, deQuemTokenId, casas) => {
    const feito = mesaDaAventura.deslocarToken?.(sceneKey, tokenId, { de: deQuemTokenId, rumo: 'longe', casas }) ?? null
    if (feito === null) return null
    const { parou: _parou, ...empurrao } = feito
    return empurrao
  },

  // Kit magnético (E3): casa por casa para longe da referência (um token ou uma casa) ou na direção dela, sem sair do mapa,
  // sem cair em cima de outra ficha do mesmo piso e sem atravessar parede (a mesma da visão e do alcance). Fora do Ctrl+Z.
  deslocarToken: (sceneKey, tokenId, pedido) => {
    const conta = contaDoDeslocamento(sceneKey, tokenId, pedido)
    if (conta === null) return null
    const { map, movido, piso, doPiso, pontoDa } = conta
    const caminhoNo = (mapa: MapData): CaminhoNoMapa => conta.caminho(mapaDoAlcance(mapa, piso), doPiso)
    const caminho = caminhoNo(map)
    // A parede e a queda valem: a ficha para nelas. Se com o mapa que as jogadoras conhecem o caminho seria outro, são segredo.
    const semSegredo = caminho.parou === 'parede' || ehQueda(caminho.parou) ? caminhoNo(comoElaConhece(map, piso)) : caminho
    const escondida = mesmoFim(semSegredo, caminho) ? {} : ({ paredeEscondida: true } as const)
    const daPonte = movido.naPonte === undefined ? {} : ({ daPonte: true } as const)
    const ultima = caminho.casas[caminho.casas.length - 1]
    const de = { x: movido.x, y: movido.y }
    if (ultima === undefined) return { de, para: de, casas: 0, parou: caminho.parou, ...escondida }
    const para = pontoDa(ultima)
    const mover = (mapa: MapData): MapData => mapFactory.setTokenPosition(mapa, tokenId, para.x, para.y, undefined, caminho.camada)
    const andou = mudarACena(sceneKey, () => useMapStore.getState().applyPlayerChange(mover), mover)
    return andou ? { de, para, casas: caminho.casas.length, parou: caminho.parou, ...escondida, ...daPonte } : null
  },

  soNaTelaDela: (sceneKey, tokenId, pedido, tela, saiAntes) => {
    const conta = contaDoDeslocamento(sceneKey, tokenId, pedido)
    const dela = tela.mapaDoAlcance(tokenId)
    if (conta === null || dela === null) return false
    const doPiso = conta.doPiso.filter((token) => token.id !== saiAntes)
    if (conta.caminho(mapaDoAlcance(conta.map, conta.piso), doPiso).casas.length > 0) return false
    return conta.caminho(dela, doPiso.filter((token) => tela.fichas?.has(token.id) !== false)).casas.length > 0
  },

  nuvemDoFrasco: (sceneKey, estouro) => {
    const mapa = mapaDaCena(sceneKey)
    if (mapa !== null) pintarANuvem?.(mapa, estouro, (transformar) => mudarForaDoDesfazer(sceneKey, transformar))
  },

  voltarEmpurrao: (sceneKey, tokenId, empurrao) => {
    const token = tokensDaCena(sceneKey).find((candidato) => candidato.id === tokenId)
    if (token === undefined || token.x !== empurrao.para.x || token.y !== empurrao.para.y) return false
    const voltar = (mapa: MapData): MapData => mapFactory.setTokenPosition(mapa, tokenId, empurrao.de.x, empurrao.de.y, undefined, empurrao.daPonte === true ? 'cima' : 'baixo')
    return mudarACena(sceneKey, () => useMapStore.getState().applyPlayerChange(voltar), voltar)
  },

  // REQUISITOS E5: a luz pelo mapa inteiro da cena e o período da sessão (o mestre vê toda luz).
  naLuz: (sceneKey, tokenId) => {
    const map = mapaDaCena(sceneKey)
    return map === null ? null : fichaNaLuz(map, tokenId, periodoDaSessao(useAdventureStore.getState()))
  },

  // A chuva de fogo (mecânica 7) e as pedras do vulcão: o "Dano a céu aberto" da cena, para quem começa a vez fora de abrigo.
  danoDoCeu: (sceneKey, tokenId) => {
    const map = mapaDaCena(sceneKey)
    const token = map?.tokens.find((candidato) => candidato.id === tokenId)
    return map === null || token === undefined ? { dano: 0, de: '' } : danoQueCaiNaFicha(map, token)
  },
  danoDaLava: (sceneKey, tokenId) => {
    const map = mapaDaCena(sceneKey)
    const token = map?.tokens.find((candidato) => candidato.id === tokenId)
    return map === null || token === undefined ? 0 : (lavaNaFicha(map, token)?.quanto ?? 0)
  },
}
