/**
 * A LEMBRANÇA CONTINUA DEPOIS DE FECHAR O PROGRAMA: o piso de cima em que ela andou, o que ela viu dali do piso de baixo e a última
 * vista da sacada voltam com a mesa guardada, como o térreo já voltava. A mesa de antes, sem estes campos, abre igual.
 */
import { describe, expect, it } from 'vitest'
import { decodeExploration, isPointExplored } from '../lib/exploration'
import { createEmptyMap } from '../lib/mapFactory'
import { parseSavedExploration, type SavedSeat, type SavedSeatExploration } from '../lib/savedTable'
import type { AberturaParaBaixo, FloorPiece, MapData, Prop, Region, Token, Wall } from '../types/map'
import { createHostSession, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'

const CODIGO = 'GRAVA1'
const PERTO = 240
const LONGE = 1000
/** No térreo, a céu aberto e perto da passarela. */
const VISTO = { x: 220, y: 300 }
/** Na passarela, perto de onde ela começou. */
const NA_PASSARELA = { x: 240, y: 200 }

const ficha = (x: number, y: number, piso?: number): Token => ({ id: 'guarda', characterId: null, name: 'Guarda', x, y, size: 1, image: null, ...(piso === undefined ? {} : { piso }) })
const parede = (id: string, x1: number, y1: number, x2: number, y2: number, door: Wall['door'] = null): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door })
const chao = (id: string, x0: number, y0: number, x1: number, y1: number, piso?: number): FloorPiece => ({
  id, shape: { kind: 'rect', cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 }, op: 'add', modifiers: {}, ...(piso === undefined ? {} : { piso }),
})

/** A passarela do 1º andar por cima do pátio. `mudado`: o mestre abriu a porta e pôs outro muro. */
function patio(x: number, mudado = false): HostWorld {
  const map: MapData = {
    ...createEmptyMap('patio', 'Pátio', 30, 30, 40),
    externa: true,
    floor: [chao('praca', 0, 0, 1200, 1200), chao('passarela', 0, 160, 1200, 240, 1)],
    walls: [
      parede('muro', 160, 320, 240, 320),
      parede('porta', 280, 320, 320, 320, { open: mudado, locked: false, kind: 'normal' }),
      ...(mudado ? [parede('muro-novo', 160, 350, 240, 350)] : []),
    ],
    tokens: [ficha(x, 200, 1)],
    props: [caixote],
  }
  return { open: { sceneId: null, name: 'Pátio', map }, background: [] }
}

const caixote: Prop = { id: 'caixote', src: '', x: 220, y: 290, width: 40, height: 40, linkedMapPath: null, mobilia: 'mesa' }

const quadro = (x0: number, y0: number, x1: number, y1: number) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
/** A torre: da beira da sacada se vê a sala do andar de baixo, desta cor. */
function torre(x: number, cor: string): HostWorld {
  const sacada: AberturaParaBaixo = { id: 'sacada', tipo: 'sacada', fundo: 'andar', mostrar: 'aoVivo', deOnde: 'beira', altura: 'media', cenaDeBaixo: 's-baixo', pontos: quadro(300, 100, 500, 300) }
  const sala: Region = { id: 'adega', tag: 'sala', fillColor: cor, fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Adega' }, points: quadro(250, 50, 600, 350) }
  const cena = (id: string, rotulo: string, extra: Partial<MapData>) => ({ sceneId: id, name: id, map: { ...createEmptyMap(`m-${id}`, id, 30, 10, 50), andar: { predio: 'Torre', rotulo }, ...extra } })
  return { open: cena('s-alto', 'N08', { tokens: [ficha(x, 200)], aberturas: [sacada] }), background: [cena('s-baixo', 'N07', { regions: [sala] })] }
}

interface MesaGuardada {
  restoreSeats: readonly SavedSeat[]
  restoreExploration: readonly SavedSeatExploration[]
}

/** A Bia entra (a dona do guarda, se a mesa é nova) e recebe a tela de cada mundo, na ordem. */
function jogar(mundos: readonly HostWorld[], guardada?: MesaGuardada) {
  let n = 0
  const s = createHostSession({ code: CODIGO, visionRadius: 320, now: () => 0, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 1e9, ...guardada })
  // A mesa que volta já entrega a tela na entrada.
  const entrada = s.handleMessage('bia', { type: 'join', code: CODIGO, name: 'Bia' }, mundos[0]).outbound.map((o) => o.msg)
  const welcome = entrada.find((m) => m.type === 'welcome')
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  if (guardada === undefined) s.assignToken(welcome.playerId, 'guarda')
  const falas = mundos.map((mundo, i): HostMessage[] => [...(i === 0 ? entrada : []), ...s.broadcast(mundo).outbound.map((o) => o.msg)])
  return { s, falas }
}

/** O que o arquivo do mestre devolve ao reabrir. `deAntes`: gravado por uma versão sem os campos novos. */
function reabrir({ s }: ReturnType<typeof jogar>, deAntes = false): MesaGuardada {
  const texto = JSON.stringify({ version: 1, seats: s.savedExploration() }, (chave, valor: unknown) => (deAntes && ['pisosDeCima', 'deCima', 'aberturas'].includes(chave) ? undefined : valor))
  return { restoreSeats: s.savedSeats(), restoreExploration: parseSavedExploration(JSON.parse(texto))?.seats ?? [] }
}

/** A última tela que ela recebeu até aqui: a que não mudou nem é mandada de novo. */
function telaDoPatio(falas: readonly HostMessage[]) {
  const tela = falas.filter((m) => m.type === 'snapshot').at(-1)
  if (tela?.type !== 'snapshot') throw new Error('esperava a tela')
  const conhece = (fio: typeof tela.explored, p: { x: number; y: number }): boolean => {
    const exp = fio === undefined || fio === null ? null : decodeExploration(fio)
    return exp !== null && isPointExplored(exp, p)
  }
  const abaixo = tela.alto?.abaixo
  return {
    passarela: conhece(tela.explored, NA_PASSARELA),
    embaixo: conhece(abaixo?.explored, VISTO),
    paredes: (abaixo?.map.walls ?? []).map((w) => w.id).sort(),
    porta: abaixo?.map.walls.find((w) => w.id === 'porta')?.door?.open,
    // O que ela vê agora e o que lembra vão em listas separadas.
    moveis: [...(abaixo?.map.props ?? []), ...(abaixo?.map.moveisLembrados ?? [])].map((p) => p.id),
  }
}

describe('a lembrança continua depois de fechar e abrir o programa', () => {
  it('o piso de cima e o que ela viu dali do piso de baixo', () => {
    const ontem = jogar([patio(PERTO), patio(LONGE)])
    const lembra = { passarela: true, embaixo: true, paredes: ['muro', 'porta'], porta: false, moveis: ['caixote'] }
    expect(telaDoPatio(ontem.falas.flat())).toEqual(lembra)
    // Reaberta, a tela de longe é a de ontem, e o que o mestre mexe depois só chega quando ela volta.
    const hoje = jogar([patio(LONGE), patio(LONGE, true), patio(PERTO, true)], reabrir(ontem))
    expect(hoje.falas.map((_, i) => telaDoPatio(hoje.falas.slice(0, i + 1).flat()))).toEqual([lembra, lembra, { passarela: true, embaixo: true, paredes: ['muro', 'muro-novo', 'porta'], porta: true, moveis: ['caixote'] }])
    // Gravada de novo antes de ela voltar, continua com tudo.
    expect(telaDoPatio(jogar([patio(LONGE)], reabrir(jogar([patio(LONGE)], reabrir(ontem)))).falas[0])).toEqual(lembra)
    // A mesa de antes abre igual: o que ela não gravava começa por ver.
    const nadaVisto = { passarela: false, embaixo: false, paredes: [], porta: undefined, moveis: [] }
    expect(telaDoPatio(jogar([patio(LONGE)], reabrir(ontem, true)).falas[0])).toEqual(nadaVisto)
    // "Reiniciar a névoa" antes de ela voltar vale para o que está guardado, nos dois alcances.
    for (const escopo of ['cena', 'tudo'] as const) {
      const semEla = createHostSession({ code: CODIGO, visionRadius: 320, now: () => 0, randomId: () => 'id', ...reabrir(ontem) })
      expect(semEla.reiniciarNevoa('todos', escopo, patio(LONGE))).toEqual({ jogadores: 1, plantaConhecida: false })
      const guardada = { ...reabrir(ontem), restoreExploration: semEla.savedExploration() }
      expect(telaDoPatio(jogar([patio(LONGE)], guardada).falas[0]), escopo).toEqual(nadaVisto)
    }
  })

  it('a última vista da sacada, como ela viu', () => {
    const [ANTES, DEPOIS] = ['#553322', '#118844']
    const cores = (falas: readonly HostMessage[]) => falas.flatMap((m) => (m.type === 'vista.predio' ? (m.baixo ?? []).map((b) => [b.salas?.[0]?.cor, b.lembrada === true]) : []))
    const ontem = jogar([torre(275, ANTES), torre(650, ANTES)])
    expect(ontem.falas.map(cores)).toEqual([[[ANTES, false]], [[ANTES, true]]])
    const hoje = jogar([torre(650, DEPOIS), torre(275, DEPOIS)], reabrir(ontem))
    expect(hoje.falas.map(cores)).toEqual([[[ANTES, true]], [[DEPOIS, false]]])
  })
})
