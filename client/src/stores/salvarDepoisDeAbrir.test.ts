/**
 * SALVAR DEPOIS DE ABRIR UM MAPA ANTIGO (25/12/2026): o que a leitura completou não pede para salvar
 * (`abrirNaoSuja.test.ts`), e isso não pode calar o que o mestre fez. Duas perdas achadas na conferência da 0.6.61:
 * - A1: mudar, salvar e desfazer volta ao mapa como a leitura o deixou. O disco tem a mudança; sair tem de perguntar.
 * - A2: o que a leitura muda na cena aberta vai no próximo Salvar mesmo se o mestre trocar de cena antes.
 *
 * O disco aqui é um dublê que guarda cada arquivo; `lido-` marca as peças que a leitura põe. Dados inventados.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Adventure } from '../lib/adventure'
import type { OpenedMapFile } from '../lib/mapFileIO'
import type { PastaAberta, RpgDaPasta } from '../lib/pastasDeMapas'
import type { MapData, Prop } from '../types/map'

const disco = { cenas: new Map<string, MapData>(), aventura: null as Adventure | null, pasta: null as RpgDaPasta | null, enche: false }

vi.mock('../lib/mapFileIO', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/mapFileIO')>()),
  scenePath: vi.fn(async (dir: string, file: string) => `${dir}/${file}`),
  // Na ordem do de verdade: as cenas uma a uma, a lista por último. Com o disco cheio, a primeira cena ainda entra.
  saveAdventureToDisk: vi.fn(async (_dir: string, aventura: Adventure, writes: { file: string; map: MapData }[]) => {
    for (const { file, map } of writes) {
      disco.cenas.set(file, map)
      if (disco.enche) throw new Error('disco cheio')
    }
    disco.aventura = aventura
  }),
}))
vi.mock('../lib/pastasDeMapas', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/pastasDeMapas')>()),
  gravarRpgDaPasta: vi.fn(async (_pastaId: string, rpg: RpgDaPasta) => void (disco.pasta = rpg)),
}))

const { createEmptyMap } = await import('../lib/mapFactory')
const { novoPersonagem } = await import('../lib/personagem')
const { SISTEMA_ONE_PIECE } = await import('../lib/sistemaOnePiece')
const { SOM_PADRAO } = await import('../lib/brilhoESomDoObjeto')
const { hasUnsavedWork, useAdventureStore } = await import('./adventureStore')
const { comoLeitura } = await import('./comoLeitura')
const { useMapStore } = await import('./mapStore')
const { subscribeToDirtyFlag } = await import('./sessionStore')

const PRACA = 's_praca'
const TORRE = 's_torre'
const aventura = () => useAdventureStore.getState()
const editor = () => useMapStore.getState()

const objeto = (id: string): Prop => ({ id, src: 'mobilia:bau', x: 200, y: 200, width: 50, height: 50, rotation: 0, linkedMapPath: null })
/** O que a leitura completa: uma peça a mais, também nos passos do Ctrl+Z (`applyPlayerChange`). */
const comALeitura = (id: string) => (map: MapData): MapData => ({ ...map, props: [...map.props, objeto(`lido-${id}`)] })

function cenaAntiga(id: string, nome: string): MapData {
  return {
    ...createEmptyMap(id, nome, 12, 10, 50),
    tokens: [{ id: 'guarda', characterId: null, name: 'Guarda', x: 100, y: 100, size: 1, image: null }],
    walls: [{ id: 'muro', x1: 0, y1: 300, x2: 400, y2: 300, blocksLight: true, blocksMove: true, door: null }],
    props: [objeto('bau')],
    pins: [{ id: 'pino', x: 400, y: 100, kind: 'exclamacao', description: 'Placa', image: null }],
  }
}

/** Abre a aventura de duas cenas que a conversão do portal antigo mexeu (nas duas e na lista): o disco tem a de antes. */
async function abrirMapaAntigo(): Promise<void> {
  const cenas = [cenaAntiga('map_praca', 'Praça'), cenaAntiga('map_torre', 'Torre')]
  const lista: Adventure = {
    version: 1,
    id: 'adv_antiga',
    name: 'Vila antiga',
    startSceneId: PRACA,
    scenes: [
      { id: PRACA, name: 'Praça', file: 'map.json' },
      { id: TORRE, name: 'Torre', file: 'scenes/s_torre/map.json' },
    ],
  }
  disco.enche = false
  disco.cenas = new Map(lista.scenes.map((entry, i) => [entry.file, cenas[i]]))
  disco.aventura = lista
  const pasta: PastaAberta = { chave: 'vila', pastaId: 'pasta_antiga', nome: 'Pasta antiga', proprio: false, sistemaDeRpg: SISTEMA_ONE_PIECE.id, personagens: [{ ...novoPersonagem(SISTEMA_ONE_PIECE, 'npc', 'Ferreiro'), id: 'ferreiro' }] }
  disco.pasta = { personagens: pasta.personagens }
  const [praca, torre] = cenas.map(comALeitura('conversao'))
  const aberta: OpenedMapFile = {
    path: 'C:/mapas/vila/map.json',
    map: praca,
    adventure: { ...lista },
    adventureDir: 'C:/mapas/vila',
    activeSceneId: PRACA,
    scenes: [
      { entry: lista.scenes[0], status: 'ok', map: praca },
      { entry: lista.scenes[1], status: 'ok', map: torre },
    ],
    changedSceneIds: [PRACA, TORRE],
    adventureChanged: true,
    legacySources: [],
  }
  await aventura().open(aberta, pasta)
}

/** O Salvar do mestre: as cenas, a lista e a pasta (`doApp/arquivoDoEditor.tsx`). */
async function salvar(): Promise<void> {
  await aventura().flush()
  await aventura().gravarPasta()
}

function naMemoria(sceneId: string): MapData {
  const slot = aventura().cache[sceneId]
  if (sceneId === aventura().activeSceneId) return editor().map
  if (slot?.status !== 'ok') throw new Error(`a cena ${sceneId} não está na memória`)
  return slot.map
}

const conteudo = ({ tokens, walls, lights, props, pins }: MapData, comLidas: boolean) => JSON.stringify({ tokens, walls, lights, pins, props: comLidas ? props : props.filter((prop) => !prop.id.startsWith('lido-')) })
const FALTA = 'não está no disco'

/** O que a memória tem e o disco não: cena, lista ou pasta. `comLidas`: conta também o que só a leitura completou. */
function foraDoDisco(comLidas: boolean): string[] {
  const { adventure, pasta } = aventura()
  const cenas = (adventure?.scenes ?? []).filter(({ id, file }) => {
    const gravada = disco.cenas.get(file)
    return conteudo(naMemoria(id), comLidas) !== (gravada === undefined ? FALTA : conteudo(gravada, comLidas))
  })
  return [
    ...cenas.map(({ id }) => id),
    ...(JSON.stringify(adventure?.scenes) === JSON.stringify(disco.aventura?.scenes) ? [] : ['lista']),
    ...(JSON.stringify(pasta?.personagens) === JSON.stringify(disco.pasta?.personagens) ? [] : ['pasta']),
  ]
}

const outra = () => (aventura().activeSceneId === PRACA ? TORRE : PRACA)
const trocarDeCena = () => void aventura().switchScene(outra())

let desligar: () => void = () => undefined
// Quem diz se o mapa ABERTO mudou é a assinatura que o app liga ao nascer (`App.tsx`).
beforeAll(() => {
  desligar = subscribeToDirtyFlag()
})
afterAll(() => desligar())
beforeEach(abrirMapaAntigo)

/** Cada tipo de mudança do mestre no mapa aberto: um passo do Ctrl+Z. */
const NO_MAPA: Record<string, () => void> = {
  ficha: () => editor().moveToken('guarda', 250, 150),
  parede: () => editor().addWall({ id: 'nova', x1: 0, y1: 50, x2: 200, y2: 50, blocksLight: true, blocksMove: true, door: null }),
  porta: () => editor().addDoorOnWall('muro', { x: 200, y: 300 }, 'normal'),
  luz: () => editor().addLight({ id: 'tocha', x: 100, y: 100, radius: 150, color: '#ffcc88', intensity: 1 }),
  som: () => editor().setPropSom('bau', SOM_PADRAO),
  objeto: () => editor().addProp(objeto('mesa')),
  bau: () => editor().updateProp('bau', { conteudo: { itens: [], moedas: 30, armadilha: null } }),
  'texto do pino': () => editor().updatePin('pino', { description: 'Placa nova' }),
}

/** O que o mestre vê a cada passo: pergunta ao sair? E o que o disco tem é o que está na tela? */
const agora = () => ({ pergunta: hasUnsavedWork(), falta: foraDoDisco(false) })
const LIMPO = { pergunta: false, falta: [] }

describe('A1: a pergunta de sair e o disco, por tipo de mudança', () => {
  for (const onde of ['aberta', 'outra'] as const) {
    it.each(Object.entries(NO_MAPA))(`%s, na cena ${onde}`, async (_tipo, mudar) => {
      const porSalvar = { pergunta: true, falta: [onde === 'outra' ? TORRE : PRACA] }
      if (onde === 'outra') trocarDeCena()
      expect(agora(), 'abriu').toEqual(LIMPO)

      mudar()
      expect(agora(), 'mudou').toEqual(porSalvar)
      editor().undo()
      expect(agora(), 'desfez antes de salvar').toEqual(LIMPO)
      editor().redo()
      expect(agora(), 'refez antes de salvar').toEqual(porSalvar)
      trocarDeCena()
      expect(agora(), 'e trocou de cena').toEqual(porSalvar)

      // De novo, sem nenhuma troca de cena antes do Salvar: é aqui que a mudança se perdia calada.
      await abrirMapaAntigo()
      if (onde === 'outra') trocarDeCena()
      mudar()
      await salvar()
      expect(agora(), 'salvou').toEqual(LIMPO)
      editor().undo()
      expect(agora(), 'desfez depois de salvar').toEqual(porSalvar)
      trocarDeCena()
      expect(agora(), 'e trocou de cena: o disco ainda tem a mudança').toEqual(porSalvar)
      trocarDeCena()
      editor().redo()
      expect(agora().falta, 'refez').toEqual([])
      editor().undo()
      trocarDeCena()

      await salvar()
      expect(agora(), 'salvou o desfeito, com outra cena aberta').toEqual(LIMPO)
      trocarDeCena()
      editor().redo()
      trocarDeCena()
      expect(agora(), 'refez depois de salvar, e trocou de cena').toEqual(porSalvar)
    })
  }

  it('cena nova, cena apagada e a pasta', async () => {
    const nova = aventura().createScene('Cripta', null)
    expect(hasUnsavedWork(), 'cena nova').toBe(true)
    await salvar()
    expect(agora(), 'salva').toEqual(LIMPO)
    expect(aventura().deleteScene(nova)).toBe(true)
    expect(agora(), 'apagada').toEqual({ pergunta: true, falta: ['lista'] })
    expect(aventura().desfazerApagarCena()).toBe(true)
    expect(agora().falta, 'devolvida').toEqual([])
    await salvar()

    aventura().ajustarPersonagens(['ferreiro'], (ficha) => ({ ...ficha, nome: 'Ferreira' }))
    expect(agora(), 'pasta').toEqual({ pergunta: true, falta: ['pasta'] })
    await salvar()
    expect(agora(), 'pasta salva').toEqual(LIMPO)
    aventura().ajustarPersonagens(['ferreiro'], (ficha) => ({ ...ficha, nome: 'Ferreiro' }))
    expect(agora(), 'pasta de volta ao que era').toEqual({ pergunta: true, falta: ['pasta'] })
  })
})

/** Sorteio com semente (mulberry32): a mesma semente dá a mesma partida. */
function sorteio(semente: number): (ate: number) => number {
  let a = semente
  return (ate) => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) % ate
  }
}

it('A2: o que a leitura mudou na cena aberta vai no próximo Salvar, mesmo trocando de cena antes, e não pede nada', async () => {
  await salvar()
  comoLeitura(() => editor().applyPlayerChange(comALeitura('nome')))
  expect(hasUnsavedWork()).toBe(false)
  trocarDeCena()
  expect(hasUnsavedWork(), 'trocar de cena também não pede').toBe(false)
  await salvar()
  expect(foraDoDisco(true), 'e o Salvar levou o que a leitura completou').toEqual([])

  // Ler, passear e salvar, em qualquer ordem, nunca pede para salvar: só o mestre pede.
  await abrirMapaAntigo()
  const sortear = sorteio(7)
  const leituras = [
    () => comoLeitura(() => editor().applyPlayerChange(comALeitura('na-aberta'))),
    () => comoLeitura(() => aventura().applyPlayerChangeToBackgroundScene(outra(), comALeitura('na-outra'))),
    trocarDeCena,
    salvar,
  ]
  const pediu: number[] = []
  for (let i = 0; i < 200; i += 1) {
    await leituras[sortear(leituras.length)]()
    if (hasUnsavedWork()) pediu.push(i)
  }
  expect(pediu).toEqual([])
})

it('em qualquer ordem: não pergunta só quando o disco tem o trabalho do mestre, e o Salvar leva tudo', async () => {
  let peca = 0
  const passos: [string, () => void | Promise<void>][] = [
    ...Object.entries(NO_MAPA),
    ['desfazer', () => editor().undo()],
    ['desfazer', () => editor().undo()],
    ['refazer', () => editor().redo()],
    ['trocar de cena', trocarDeCena],
    ['trocar de cena', trocarDeCena],
    ['salvar', salvar],
    ['salvar', salvar],
    ['salvar mexendo no meio', async () => {
      const salvando = salvar()
      editor().undo()
      await salvando
    }],
    ['salvar com o disco cheio', async () => {
      disco.enche = true
      await salvar().catch(() => undefined)
      disco.enche = false
    }],
    ['leitura na aberta', () => comoLeitura(() => editor().applyPlayerChange(comALeitura(`a${(peca += 1)}`)))],
    ['leitura na outra', () => comoLeitura(() => aventura().applyPlayerChangeToBackgroundScene(outra(), comALeitura(`o${(peca += 1)}`)))],
    ['jogadora na outra', () => aventura().applyPlayerChangeToBackgroundScene(outra(), (map) => ({ ...map, tokens: map.tokens.map((token) => ({ ...token, x: token.x + 50 })) }))],
  ]
  const caladas: string[] = []
  for (let semente = 1; semente <= 150 && caladas.length < 5; semente += 1) {
    await abrirMapaAntigo()
    const sortear = sorteio(semente)
    const feitos: string[] = []
    for (let i = 0; i < 25; i += 1) {
      const [nome, dar] = passos[sortear(passos.length)]
      await dar()
      feitos.push(nome)
      const perdeu = !hasUnsavedWork() && foraDoDisco(false).length > 0
      const deixou = nome === 'salvar' && foraDoDisco(true).length > 0
      if (!perdeu && !deixou) continue
      caladas.push(`${semente}: ${perdeu ? 'perda calada' : 'o Salvar deixou'} ${foraDoDisco(!perdeu).join()} | ${feitos.join(' > ')}`)
      break
    }
  }
  expect(caladas).toEqual([])
})
