import * as mapFactory from '../lib/mapFactory'
import { guardarDataUrl } from '../lib/midiaNoDisco'
import { personagensAtivos, useAdventureStore } from '../stores/adventureStore'
import { chaoNaTelaDela } from '../stores/chaoNaTelaDela'
import { emFundo } from '../stores/mudancaDeFundo'
import { trocaComAFicha } from '../stores/trocasAbertas'
import { useMapStore } from '../stores/mapStore'
import type { MapData, MarcaNoLugar, Token } from '../types/map'
import { openPinLock } from '../lib/pinLock'
import { comNivelDaAgua } from '../lib/lever'
import { comPassagemNoMapa } from '../regras/abreEFecha/trocar'
import { comUsoDoAviso } from '../regras/avisoDeUso'
import { comPassagensReveladas } from '../regras/passagemQueAbre'
import { adicionarMarca, apagarMarca } from '../lib/marcas'
import { mapaComAuraLigada } from '../lib/auras'
import { mapaComJeito } from '../regras/movimento/jeito'
import { camadaNoFimDoCaminho } from '../regras/relevo/altura'
import { pointInRing } from '../lib/floorContour'
import { activeConcealZones } from '../lib/nevoa/salaSecreta'
import { comFichaNoPiso, mapaDoPiso, pisoDe } from '../lib/pisos'
import { comEmpurraoRemoto, comMovimentoRemoto } from '../lib/movimentoRemoto'
import { aBordoNoVolante, boardVehicle, comMotorista, leaveVehicle, passengerIdsOf, vehicleCarrying } from '../lib/vehicle'
import { hopVehicleSeated } from '../lib/vehicleHop'
import { comACondicaoDaQueda, comQuemElaLeva } from '../lib/veiculo/descerDoVeiculo'
import { comCargaSolta, comObjetoNoGuindaste } from '../regras/veiculo/guindaste'
import { comNivel } from '../regras/veiculo/noAr'
import { comAMarcaDaCarga } from '../lib/nevoa/largadoNaZona'
import type { SeatHold } from '../lib/gatherParty'
import type { Personagem } from '../lib/personagem'
import type { AppliedLock, AppliedMark, AppliedMove, AppliedPersonagem, AppliedPiso, AppliedTokenEdit, AppliedVehicle } from './hostSession'
import { comAutor, problemaNaMesa } from './nuvem/emissor'
import { mapaComObjetoAberto, type AppliedObjetoAberto } from './objetoNoHost'
import { mapaComPuzzle, type AppliedPuzzle } from './puzzleNoHost'
import { porNoBarco } from '../puzzles/barco/noMapa'
import { mapaComDocumento, type AppliedDocumento } from './documentoNoHost'

/**
 * O que o JOGADOR muda no mapa do mestre (movimento, porta, nome/foto da
 * própria ficha), já validado pela sessão, entra por aqui — e nunca pelas
 * actions de edição do mestre (`setTokenPosition`, `setWallDoor`,
 * `renameToken`, `setTokenImage`), que passam por `withHistory` e virariam
 * passo do Ctrl+Z do mestre.
 *
 * Cada mudança é uma transformação pura e reaplicável: ela entra no mapa E em
 * todo passo do desfazer da cena (`applyPlayerChange` na cena aberta,
 * `applyPlayerChangeToBackgroundScene` numa de fundo). Devolve o próprio mapa
 * quando não muda nada — num passo antigo a ficha ou a porta pode nem existir.
 */

export type MapTransform = (map: MapData) => MapData

/**
 * `setTokenPosition` devolve o mesmo mapa quando a ficha já está lá, ou não existe mais. `caminho`: por onde o veículo andou, que diz
 * se ele acabou por cima ou por baixo de uma ponte do relevo.
 */
function moveToken(tokenId: string, x: number, y: number, rumo?: number, caminho?: AppliedMove['caminho']): MapTransform {
  return (map) => {
    const quem = caminho === undefined ? undefined : map.tokens.find((t) => t.id === tokenId)
    const camada = quem === undefined || caminho === undefined ? undefined : camadaNoFimDoCaminho(map, quem, caminho)
    return mapFactory.setTokenPosition(map, tokenId, x, y, rumo, camada)
  }
}

/**
 * A porta que a jogadora mexeu: com a mão, pela alavanca ou pelo minigame. A secreta ela não abre com a mão (a sessão
 * recusa): se abriu, foi um mecanismo, e a passagem é revelada.
 */
export function comPortaDoJogador(map: MapData, wallId: string, open: boolean): MapData {
  const wall = map.walls.find((w) => w.id === wallId)
  // Trancada só o mestre abre: recusa defensiva se o mapa mudou entre a validação e aqui.
  if (!wall?.door || wall.door.open === open || (open && wall.door.locked)) return map
  return comPassagensReveladas(map, mapFactory.setWallDoor(map, wallId, { ...wall.door, open }))
}

/**
 * `image` chega como referência embutida: ela vira a cópia que viaja, e o
 * caminho do disco do mestre (se havia um) deixa de valer para este token.
 */
function editToken({ tokenId, name, image, auraLigada, movimento }: AppliedTokenEdit): MapTransform {
  return (map) => {
    const token = map.tokens.find((t) => t.id === tokenId)
    if (token === undefined) return map
    const renamed = name === undefined || token.name === name ? map : mapFactory.renameToken(map, tokenId, name)
    const sameImage = token.image === null && (token.imageData ?? null) === image
    const comFoto = image === undefined || sameImage ? renamed : mapFactory.setTokenImage(renamed, tokenId, null, image)
    // AURA DA FICHA: só o interruptor; num passo antigo do desfazer a ficha pode nem ter aura (`mapaComAuraLigada` devolve o mesmo mapa).
    const comAura = auraLigada === undefined ? comFoto : mapaComAuraLigada(comFoto, tokenId, auraLigada)
    return movimento === undefined ? comAura : mapaComJeito(comAura, tokenId, movimento)
  }
}

/** FECHADURA COM SEGREDO: o jogador acertou — abre o pino e destranca a porta ligada (`openPinLock`). */
function openLock(pinId: string): MapTransform {
  return (map) => openPinLock(map, pinId)
}

/**
 * BILHETE NO LUGAR: a marca entra (ou sai, pelo "Apagar" do aviso) fora do
 * Ctrl+Z do mestre, como o resto do que vem do jogador — desfazer um passo do
 * mestre não pode sumir com o bilhete que um jogador deixou depois.
 */
function placeMark(marca: MarcaNoLugar): MapTransform {
  return (map) => adicionarMarca(map, marca)
}

function removeMark(markId: string): MapTransform {
  return (map) => apagarMarca(map, markId)
}

/** PISOS NA MESMA CENA: a ficha sobe ou desce pela escada, no mesmo ponto. Térreo tira o campo. */
function setTokenPiso(tokenId: string, piso: number): MapTransform {
  return (map) => comFichaNoPiso(map, tokenId, piso)
}

/** A jogadora desceu de `veiculo`: numa zona oculta, ele e quem ficou a bordo levam a marca de onde ela os deixou (`Token.largadaNaZona`). */
function largarNaZona(map: MapData, veiculo: Token | null): MapData {
  if (veiculo === null || !activeConcealZones(mapaDoPiso(map, pisoDe(veiculo))).some((zona) => pointInRing(veiculo, zona.points))) return map
  const ficaram = new Set([veiculo.id, ...passengerIdsOf(map, veiculo.id)])
  return { ...map, tokens: map.tokens.map((t) => (ficaram.has(t.id) ? { ...t, largadaNaZona: { x: t.x, y: t.y } } : t)) }
}

/**
 * VEÍCULO: o jogador subiu (`boardVehicle`, que recusa de novo se o mapa
 * mudou entre a validação e aqui — encheu, ela se afastou) ou desceu: sai da
 * lista ANTES de andar até o ponto que a sessão escolheu — `setTokenPosition`
 * leva então só ela (com a tocha e quem ela leva), e o veículo fica. Do ar, quem ela leva assenta ao lado dela (`comQuemElaLeva`).
 */
function applyVehicleChange(change: AppliedVehicle): MapTransform {
  return (map) => {
    if (change.op === 'board') {
      const result = boardVehicle(map, change.vehicleId, change.tokenId)
      return result.ok ? result.map : map
    }
    if (change.op === 'leme') return change.tokenId === null ? comMotorista(map, change.vehicleId, null) : aBordoNoVolante(map, change.vehicleId, change.tokenId, change.veioDe)
    if (change.op === 'altura') return comNivel(map, change.vehicleId, change.nivel)
    if (change.op === 'guindaste') return change.propId === null ? comCargaSolta(map, change.vehicleId, comAMarcaDaCarga) : comObjetoNoGuindaste(map, change.vehicleId, change.propId, true)
    const saiu = largarNaZona(leaveVehicle(map, change.tokenId), vehicleCarrying(map, change.tokenId))
    const off = change.cair === undefined ? saiu : comACondicaoDaQueda(saiu, change.tokenId)
    const token = off.tokens.find((t) => t.id === change.tokenId)
    if (token === undefined) return off
    return comQuemElaLeva(map, mapFactory.setTokenPosition(off, change.tokenId, change.x, change.y), change.tokenId, change.cair !== undefined, chaoNaTelaDela)
  }
}

/**
 * FICHA DE PERSONAGEM: a ficha (token) que o jogador escolheu no "Criar minha
 * ficha" passa a apontar para o personagem novo. Fora do Ctrl+Z, como o resto
 * do que vem do jogador: desfazer um passo do mestre não desliga a ficha.
 */
function ligarAoPersonagem(tokenId: string, personagemId: string): MapTransform {
  return (map) => {
    const token = map.tokens.find((t) => t.id === tokenId)
    if (token === undefined || token.characterId === personagemId) return map
    return { ...map, tokens: map.tokens.map((t) => (t.id === tokenId ? { ...t, characterId: personagemId } : t)) }
  }
}

/** `sceneId` ausente = a cena aberta no editor; presente = uma cena de fundo. */
function applyToScene(sceneId: string | undefined, transform: MapTransform): void {
  if (sceneId === undefined) useMapStore.getState().applyPlayerChange(transform)
  else useAdventureStore.getState().applyPlayerChangeToBackgroundScene(sceneId, transform)
}

/**
 * A FOTO SEGUE A FICHA, no jogo de verdade: a foto nova do jogador entra no
 * retrato da ficha ligada (`AppliedTokenEdit.fichaComAFoto`). Pasta fora do
 * Lobby: a embutida entra já, e o observador da mídia a troca pela referência
 * depois (`stores/midiaDosPersonagens.ts`). Pasta publicada: o Lobby só aceita
 * retrato `midia:` (`problemaNaMesa`), e a embutida seria recusada com o
 * retrato velho vencendo a foto; então ela vai ANTES ao disco de mídia, e o
 * retrato troca pela referência só se ninguém o trocou nesse meio-tempo.
 */
function salvarRetratoDaFoto(fichaComAFoto: Personagem): void {
  const foto = fichaComAFoto.retrato
  const antes = personagensAtivos(useAdventureStore.getState())?.find((personagem) => personagem.id === fichaComAFoto.id)
  if (foto === null || antes === undefined) return
  if (problemaNaMesa(antes, fichaComAFoto, undefined) === null) {
    useAdventureStore.getState().salvarPersonagem(fichaComAFoto)
    return
  }
  guardarDataUrl(foto).then(
    (ref) => {
      const agora = personagensAtivos(useAdventureStore.getState())?.find((personagem) => personagem.id === fichaComAFoto.id)
      if (ref === null || agora === undefined || agora.retrato !== antes.retrato) return
      useAdventureStore.getState().salvarPersonagem({ ...agora, retrato: ref })
    },
    () => {
      // Disco recusou: o retrato fica como estava (o mesmo de quando o disco falha no observador da mídia).
    },
  )
}

const temMarca = (map: MapData, markId: string): boolean => (map.marcas ?? []).some((m) => m.id === markId)

/**
 * Onde a marca `markId` está AGORA, no formato de `applyToScene`: `undefined`
 * na cena aberta, o id da cena de fundo, ou `null` se não está em cena
 * nenhuma. Buscar na hora (e não guardar a cena de quando a marca chegou) é o
 * que deixa o mestre trocar de cena entre o aviso e o "Apagar": a cena aberta
 * vira de fundo, e a de fundo aberta sai do cache.
 */
function cenaComMarca(markId: string): string | undefined | null {
  if (temMarca(useMapStore.getState().map, markId)) return undefined
  const { activeSceneId, cache } = useAdventureStore.getState()
  for (const [sceneId, slot] of Object.entries(cache)) {
    // A cena aberta vive no editor; uma cópia dela no cache não é onde apagar.
    if (sceneId !== activeSceneId && slot.status === 'ok' && temMarca(slot.map, markId)) return sceneId
  }
  return null
}

/**
 * Para onde vão as mudanças do jogador: as stores do editor (o jogo de
 * verdade, `hostPlayerChanges`) ou a camada da VISÃO DE JOGADOR, que guarda o
 * que o teste mudou sem tocar no mapa do mestre (`net/visaoDeTeste/camadaDeTeste.ts`).
 */
export interface DestinoDasMudancas {
  /**
   * Aplica `transform` na cena `sceneId` (ausente = a aberta no editor).
   * `passoDe`: a mudança é só o passo da ficha com esse id — quem guarda as
   * mudanças em lista pode trocar o passo anterior dela por este.
   */
  aplicar(sceneId: string | undefined, transform: MapTransform, passoDe?: string): void
  /** PUZZLE DO BARCO: a melhoria no barco do mapa, como um passo do Ctrl+Z do mestre. Ausente = `aplicar`. */
  melhorarOBarco?: (sceneId: string | undefined, transform: MapTransform) => void
  /** Onde a marca `markId` está AGORA, no formato de `aplicar`; `null` = em cena nenhuma. */
  cenaComMarca(markId: string): string | undefined | null
  /** Em volta do passo do jogador (o editor marca a ficha para deslizar, e o veículo pelo `caminho`). Ausente = só aplica. */
  emVoltaDoPasso?: (tokenId: string, aplicar: () => void, caminho?: AppliedMove['caminho']) => void
  /** Em volta do empurrão de uma estátua no mapa (o editor marca a estátua e a ficha para deslizar). Ausente = só aplica. */
  emVoltaDoEmpurrao?: (propId: string, tokenId: string, aplicar: () => void) => void
  /** Em volta do que muda a ficha E a cena (o baú, o puzzle, o papel): na campanha do Lobby os dois lados vão juntos ao disco. Ausente = só aplica. */
  emVoltaDaTroca?: <T>(sceneId: string | undefined, aplicar: () => T) => T
  /** FICHA DE PERSONAGEM: grava o personagem inteiro (troca o de mesmo id, ou entra no fim). */
  salvarPersonagem(personagem: Personagem): void
  /** As fichas de um gesto que também muda o mapa, numa gravação só: entram todas ou nenhuma. `false` = recusada (o mestre já leu por quê), e o mapa não muda. Lista vazia = `true`. */
  salvarPersonagens(personagens: readonly Personagem[]): boolean
  /** A FOTO SEGUE A FICHA: grava a ficha com a foto nova do jogador no retrato. Ausente = `salvarPersonagem`. */
  salvarRetratoDaFoto?: (fichaComAFoto: Personagem) => void
}

/** Os retornos da ponte do host (`createHostBridge`) para as mudanças do jogador, gravados em `destino`. */
export function createPlayerChanges(destino: DestinoDasMudancas) {
  const emVoltaDoPasso = destino.emVoltaDoPasso ?? ((_tokenId: string, aplicar: () => void) => aplicar())
  const emVoltaDoEmpurrao = destino.emVoltaDoEmpurrao ?? ((_propId: string, _tokenId: string, aplicar: () => void) => aplicar())
  const emVoltaDaTroca = destino.emVoltaDaTroca ?? (<T>(_sceneId: string | undefined, aplicar: () => T): T => aplicar())
  return {
    applyMove: (tokenId: string, x: number, y: number, sceneId?: string, rumo?: number, caminho?: AppliedMove['caminho']): void =>
      emVoltaDoPasso(tokenId, () => destino.aplicar(sceneId, moveToken(tokenId, x, y, rumo, caminho), tokenId), caminho),
    // VEÍCULO no ATALHO NA MESMA CENA: salta com todos a bordo, sem deslizar — é
    // passagem, não passo —, e cada um assenta numa casa livre (`hopVehicleSeated`).
    applyVehicleHop: (vehicleId: string, x: number, y: number, sceneId?: string, hold?: SeatHold): void =>
      destino.aplicar(sceneId, (map) => hopVehicleSeated(map, vehicleId, x, y, hold)),
    applyDoor: (wallId: string, open: boolean, sceneId?: string): void => destino.aplicar(sceneId, (map) => comPortaDoJogador(map, wallId, open)),
    // ALAVANCA LIGADA A UMA ÁGUA (08/12/2026): o nível que a sessão validou, fora do Ctrl+Z do mestre, como a porta.
    applyNivelDaAgua: (aguaId: string, nivel: 'alta' | 'baixa', sceneId?: string): void => destino.aplicar(sceneId, (map) => comNivelDaAgua(map, aguaId, nivel)),
    // A GRADE, A JAULA E O PORTÃO (26/12/2026): a troca e o empurrão, fora do Ctrl+Z do mestre, como a porta.
    applyPassagem: (propId: string, abrir: boolean, destranca: boolean, sceneId?: string): void => destino.aplicar(sceneId, (map) => comPassagemNoMapa(map, propId, abrir, destranca)),
    // O QUADRO E O EXTINTOR (29/12/2026): o bilhete preso e o fogo apagado, fora do Ctrl+Z do mestre, como a porta.
    applyNaPeca: (mudar: MapTransform, sceneId?: string): void => destino.aplicar(sceneId, mudar),
    applyUsoDoAviso: (pinId: string, sceneId?: string): void => destino.aplicar(sceneId, (map) => comUsoDoAviso(map, { tipo: 'pino', id: pinId }, true)),
    // A FOTO SEGUE A FICHA: a foto nova no token e, quando o retrato da ficha ligada venceria, no retrato dela também.
    applyTokenEdit: (edit: AppliedTokenEdit): void => {
      destino.aplicar(edit.sceneId, editToken(edit))
      if (edit.fichaComAFoto !== undefined) (destino.salvarRetratoDaFoto ?? destino.salvarPersonagem)(edit.fichaComAFoto)
    },
    applyLock: (lock: AppliedLock): void => destino.aplicar(lock.sceneId, openLock(lock.pinId)),
    applyMark: (mark: AppliedMark): void => destino.aplicar(mark.sceneId, placeMark(mark.marca)),
    /** Tira a marca da cena que a tem hoje. `false` quando ela já não estava em cena nenhuma. */
    removeMark: (markId: string): boolean => {
      const sceneId = destino.cenaComMarca(markId)
      if (sceneId === null) return false
      destino.aplicar(sceneId, removeMark(markId))
      return true
    },
    applyPiso: ({ tokenId, piso, sceneId }: AppliedPiso): void => destino.aplicar(sceneId, setTokenPiso(tokenId, piso)),
    applyVehicle: (change: AppliedVehicle): void => destino.aplicar(change.sceneId, applyVehicleChange(change)),
    // O personagem ANTES da ligação: a ficha nunca aponta para um personagem que ainda não existe.
    // LOBBY: em nome do jogador da sala e com a base que ele viu (`comAutor`); sem autoria, do mestre.
    applyPersonagem: ({ personagem, ligarTokenId, sceneId, autoria }: AppliedPersonagem): void => {
      comAutor(autoria, () => destino.salvarPersonagem(personagem))
      if (ligarTokenId !== undefined) destino.aplicar(sceneId, ligarAoPersonagem(ligarTokenId, personagem.id))
    },
    // BAÚ, CAIXA E BARRIL: a ficha de personagem (itens, moedas, a picada) antes; o objeto aberto e a pastilha no mapa.
    // Este e os dois de baixo devolvem `false` quando o Lobby recusa a ficha: aí o mapa também não muda.
    applyObjetoAberto: (aberto: AppliedObjetoAberto): boolean =>
      emVoltaDaTroca(aberto.sceneId, () => {
        if (!destino.salvarPersonagens(aberto.personagem === null ? [] : [aberto.personagem])) return false
        destino.aplicar(aberto.sceneId, (map) => mapaComObjetoAberto(map, aberto))
        return true
      }),
    // PUZZLES: as fichas que mudaram (a peça que saiu ou voltou, o desfecho, o PV do castigo) antes;
    // o progresso, a porta ligada e a mochila dos bonecos sem ficha no mapa, numa transformação só.
    applyPuzzle: (aplicado: AppliedPuzzle): boolean =>
      emVoltaDaTroca(aplicado.sceneId, () => {
        if (!destino.salvarPersonagens(aplicado.personagens)) return false
        // ESTÁTUAS NO MAPA: o empurrão da jogadora desliza no editor (a estátua e a ficha), como o passo dela.
        const { empurrao } = aplicado
        if (empurrao === undefined) destino.aplicar(aplicado.sceneId, (map) => mapaComPuzzle(map, aplicado))
        else emVoltaDoEmpurrao(empurrao.estatua.propId, empurrao.ficha.tokenId, () => destino.aplicar(aplicado.sceneId, (map) => mapaComPuzzle(map, aplicado)))
        const { melhorou } = aplicado
        if (melhorou !== undefined) (destino.melhorarOBarco ?? destino.aplicar)(aplicado.sceneId, (map) => porNoBarco(map, aplicado.desafioId, melhorou))
        return true
      }),
    // DOCUMENTOS: as fichas cuja lista mudou (a linha nova, o "novo" que saiu) antes; o papel pego no mapa,
    // só quando há (a releitura e o "lido" não tocam no mapa nem no desfazer da cena).
    applyDocumento: (aplicado: AppliedDocumento): boolean =>
      emVoltaDaTroca(aplicado.sceneId, () => {
        if (!destino.salvarPersonagens(aplicado.personagens)) return false
        if (aplicado.pego !== undefined) destino.aplicar(aplicado.sceneId, (map) => mapaComDocumento(map, aplicado))
        return true
      }),
  }
}

/** As fichas de um gesto só: ou todas entram, ou nenhuma. `false` = o Lobby recusou alguma, e nada mudou. */
export function salvarFichasJuntas(personagens: readonly Personagem[]): boolean {
  if (personagens.length === 0) return true
  const novas = new Map(personagens.map((personagem) => [personagem.id, personagem]))
  return useAdventureStore.getState().ajustarPersonagens([...novas.keys()], (atual) => novas.get(atual.id) ?? atual)
}

/** As mudanças do jogador no jogo de verdade: no mapa do mestre, fora do Ctrl+Z dele. */
export const hostPlayerChanges = createPlayerChanges({
  aplicar: applyToScene,
  cenaComMarca,
  // Mapa solto não tem onde guardar personagem; a sessão nem oferece a ficha sem aventura (`HostWorld.rpg`).
  salvarPersonagem: (personagem) => {
    useAdventureStore.getState().salvarPersonagem(personagem)
  },
  salvarPersonagens: salvarFichasJuntas,
  salvarRetratoDaFoto,
  // A cena de fundo não tem desfazer: lá a melhoria entra como a mudança do jogador, e o "Tirar do barco" da ficha a devolve.
  melhorarOBarco: (sceneId, transform) => (sceneId === undefined ? useMapStore.getState().mudarBarcoDoPuzzle(transform) : applyToScene(sceneId, transform)),
  // A marca vem ANTES de aplicar: o redraw das fichas roda dentro do `set` da
  // store, e é nele que o editor decide que esta ficha desliza (lib/movimentoRemoto.ts).
  // De fundo (B31): o mapa do mestre recebe o passo na hora, e só os painéis se repartem entre os quadros. Num bloco só, o
  // telhado que abre com o passo perdia os primeiros quadros dele.
  emVoltaDoPasso: (tokenId, aplicar, caminho) => emFundo(() => comMovimentoRemoto(tokenId, aplicar, caminho)),
  emVoltaDoEmpurrao: comEmpurraoRemoto,
  emVoltaDaTroca: (sceneId, aplicar) => trocaComAFicha(useAdventureStore.getState, sceneId, aplicar),
})
