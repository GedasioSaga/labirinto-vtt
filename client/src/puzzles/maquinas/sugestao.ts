/**
 * O VISUAL QUE COMBINA COM O LUGAR (24/12/2026): o puzzle novo posto num objeto, ou no chão de uma sala, já nasce com a
 * cara do que está ali: o quadro de disjuntores no gerador, a comporta na comporta, a porta de pedra na cripta.
 *
 * Só vale na primeira vez que o desafio ganha um lugar e com o puzzle ainda como nasceu. O que o mestre já mexeu, ou já
 * estava no mapa, nunca é trocado.
 *
 * Puro: sem React, sem store.
 */
import type { TipoMobilia } from '../../lib/mobilia/tipos'
import type { Desafio, LugarDoDesafio, MapData } from '../../types/map'
import { isPointInPolygon } from '../../lib/selectionHitTest'
import { puzzleDoModelo } from '../padroes'
import type { IdDaPecaDesenhada, ModeloDoPuzzle, Puzzle } from '../tipos'

const MODELO_DO_OBJETO: Readonly<Partial<Record<TipoMobilia, ModeloDoPuzzle>>> = {
  engrenagem: 'engrenagens', sucataEngrenagens: 'engrenagens', mostradorDeRelogio: 'engrenagens',
  bancadaDeFerramentas: 'oficina', bigorna: 'oficina', fornalha: 'oficina', pedraDeAmolar: 'oficina', mesaDeFerro: 'oficina', mesaDeCalibragem: 'oficina',
  caldeiraAVapor: 'caldeiras', caldeiraColossal: 'caldeiras', bombaDePistao: 'caldeiras', painelDeValvulas: 'caldeiras', feixeDeCanos: 'caldeiras',
  manivelaDeValvula: 'caldeiras', cano: 'caldeiras', prateleiraDeCanos: 'caldeiras', tanqueDeCombustivel: 'caldeiras',
  quadroDeDisjuntores: 'disjuntores', gerador: 'disjuntores', painelDeAlavancas: 'disjuntores',
  portaoDeJaula: 'portaDeAco', armarioDeFerro: 'portaDeAco',
  comporta: 'comporta', ponteLevadica: 'comporta', portaoComGradeLevadica: 'comporta',
  relogioDePe: 'relojoeiro', relogioEmblema: 'relojoeiro', posteComRelogio: 'relojoeiro', mesaDeInstrumentos: 'relojoeiro', escrivaninha: 'relojoeiro',
  tumuloDePedra: 'portaDePedra', portalMagico: 'portaDePedra', arcoDoPortao: 'portaDePedra', estatuaEncapuzada: 'portaDePedra',
  farol: 'farol',
  esferaArmilar: 'planetario', telescopio: 'planetario', globoTerrestre: 'planetario',
  elevadorAntigo: 'elevador',
  timao: 'navio', bussolaDePedestal: 'navio', bussolaDeEsfera: 'navio', ancora: 'navio',
  rodaDagua: 'moinho', moDePedra: 'moinho', sacosDeGrao: 'moinho',
  radioDeCampanha: 'centralTelefonica',
  relogioDeSol: 'temploDoSol', obelisco: 'temploDoSol',
  altar: 'altar', altarRedondo: 'altar', cofre: 'cofre', fonteDeParede: 'fonte',
}

/** O nome que o mestre deu à sala, sem acento e em minúsculas. A primeira linha que casar vale. */
const MODELO_DA_SALA: readonly (readonly [RegExp, ModeloDoPuzzle])[] = [
  [/relojo/, 'relojoeiro'],
  [/\bfarol\b/, 'farol'],
  [/observatorio|planetario|astronom|astrolog/, 'planetario'],
  [/capela|catedral|igreja|coro\b|orgao/, 'orgao'],
  [/elevador/, 'elevador'],
  [/navio|barco|timao|conves|ponte de comando|passadico/, 'navio'],
  [/moinho|moenda/, 'moinho'],
  [/telefon|telegraf|central de radio|comunicacoes/, 'centralTelefonica'],
  [/templo do sol|solar\b|piramide/, 'temploDoSol'],
  [/oficina|ferraria|forja|marcenaria/, 'oficina'],
  [/disjuntor|gerador|eletric|energia/, 'disjuntores'],
  [/comporta|represa|eclusa|canal/, 'comporta'],
  [/caldeira|casa de maquinas|bombas?\b|esgoto|encanamento/, 'caldeiras'],
  [/engrenage|fabrica|torre do relogio/, 'engrenagens'],
  [/bunker|prisao|carceragem|blindad|laboratorio/, 'portaDeAco'],
  [/cripta|tumba|tumulo|catacumba|ruina|templo|mausoleu/, 'portaDePedra'],
]

const semAcento = (texto: string): string => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Até quantas casas do ponto marcado um objeto ainda conta como "ao lado dele". */
const CASAS_AO_LADO = 2

export type MapaDaSugestao = Pick<MapData, 'props' | 'regions' | 'grid'>

/** O modelo que combina com o lugar; `null` = nada ali diz qual (fica a Fonte de sempre). */
export function modeloDoLugar(map: MapaDaSugestao, lugar: LugarDoDesafio, piso = 0): ModeloDoPuzzle | null {
  const doObjeto = (mobilia: string | undefined): ModeloDoPuzzle | null => (mobilia === undefined ? null : ((MODELO_DO_OBJETO as Readonly<Record<string, ModeloDoPuzzle | undefined>>)[mobilia] ?? null))
  if (lugar.tipo === 'nenhum') return null
  if (lugar.tipo === 'objeto') return doObjeto(map.props.find((prop) => prop.id === lugar.propId)?.mobilia)
  let perto: { modelo: ModeloDoPuzzle; longe: number } | null = null
  for (const prop of map.props) {
    const modelo = doObjeto(prop.mobilia)
    if (modelo === null || (prop.piso ?? 0) !== piso) continue
    // Da beira do objeto, e não do meio dele: o ponto encostado numa caldeira grande ainda está ao lado dela.
    const longe = Math.hypot(Math.max(0, Math.abs(prop.x - lugar.x) - prop.width / 2), Math.max(0, Math.abs(prop.y - lugar.y) - prop.height / 2))
    if (longe <= CASAS_AO_LADO * map.grid && (perto === null || longe < perto.longe)) perto = { modelo, longe }
  }
  if (perto !== null) return perto.modelo
  for (const sala of map.regions) {
    const nome = sala.room?.name
    if (nome === undefined || (sala.piso ?? 0) !== piso || !isPointInPolygon(lugar, sala.points)) continue
    const achado = MODELO_DA_SALA.find(([padrao]) => padrao.test(semAcento(nome)))
    if (achado !== undefined) return achado[1]
  }
  return null
}

/** O puzzle ainda é o que o app fez sozinho, sem um toque do mestre. */
function comoNasceu(puzzle: Puzzle): boolean {
  return JSON.stringify(puzzle) === JSON.stringify(puzzleDoModelo('fonte'))
}

/**
 * O desafio com o visual do lugar novo, ou `null` se não há o que mudar. `pecas` liga as peças desenhadas aos itens que
 * já estão no acervo, como o "Começar de um modelo" do editor. O que veio de "Meus puzzles" (`modeloId`) fica como o
 * mestre guardou, mesmo que seja a Fonte de fábrica: ele escolheu aquele.
 */
export function minigameDoLugar(desafio: Desafio, map: MapaDaSugestao, lugar: LugarDoDesafio, piso: number | undefined, pecas: Partial<Record<IdDaPecaDesenhada, string>>): Desafio['minigame'] | null {
  if (desafio.lugar.tipo !== 'nenhum' || desafio.minigame.jogo !== 'puzzle' || desafio.minigame.modeloId !== null || !comoNasceu(desafio.minigame.puzzle)) return null
  const modelo = modeloDoLugar(map, lugar, piso)
  return modelo === null || modelo === 'fonte' ? null : { ...desafio.minigame, puzzle: puzzleDoModelo(modelo, pecas) }
}
