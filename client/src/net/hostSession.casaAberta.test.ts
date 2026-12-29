/**
 * A CASA ABERTA NO FIO (P31): o mestre abriu e encheu 40 casas do bairro; a jogadora passa pela rua, e bate nas portas. Ela
 * recebe o que receberia da mesa em que ninguém abriu casa nenhuma, até a porta abrir.
 */
import { describe, expect, it } from 'vitest'
import { removeRegion } from '../lib/mapFactory'
import { mapaDaMesa } from '../regras/cidade/abertas'
import { casaPorDentro, cantosNoMundo, comACasaAberta } from '../regras/cidade/abrirCasa'
import { comAsCasasSeguidas } from '../regras/cidade/casasSeguidas'
import { comBairro, mapaDeUmBairro } from '../regras/cidade/cidadeGrande.testkit'
import { N, X, Y } from '../regras/cidade/modelos'
import { cenaDoMapa, comACidade, contaDoGesto } from '../regras/cidade/noMapa'
import { casasDoMapa, nomeDoLugar } from '../regras/cidade/paredes'
import type { MapData } from '../types/map'
import type { CasaLeve } from '../types/mapa/cidade'
import { createHostSession, type HostSession, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
const RAIO = 400
type Lugar = readonly [x: number, y: number]

const ficha = (id: string, x: number, y: number): MapData['tokens'][number] => ({ id, characterId: null, name: id, x, y, size: 1, image: null })
const comAna = (map: MapData, [x, y]: Lugar): MapData => ({ ...map, tokens: [...map.tokens, ficha('ana', x * G, y * G)] })

interface Batida {
  readonly alvo: { readonly x: number; readonly y: number }
  readonly casa: string
}

interface ComoOlhar {
  readonly bater?: (passo: number) => Batida | null
  /** Onde ficam as batidas que o mestre ouviu. */
  readonly avisos?: number[]
  /** "Planta conhecida por todos": ela vê o que se põe longe dela. */
  readonly planta?: true
  /** Só telas inteiras, sem remendo. */
  readonly inteiras?: true
}

/** Tudo o que a Ana recebe por estes mapas, um por passo; em alguns ela tenta entrar na casa ao lado e bate na porta. */
function fioDaAna(passos: readonly MapData[], { bater = () => null, avisos = [], planta, inteiras }: ComoOlhar = {}): HostMessage[] {
  const mapas = passos.map((map): HostWorld => ({ open: { sceneId: null, name: map.name, map, ...(planta === undefined ? {} : { planKnownByAll: planta }) }, background: [] }))
  let n = 0
  let agora = 0
  const s: HostSession = createHostSession({ code: 'CD12AB', visionRadius: RAIO, now: () => agora, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0 })
  const entrou = s.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, mapas[0]).outbound.map((o) => o.msg)
  const [welcome] = entrou
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  if (inteiras !== true) s.handleMessage('ana', { type: 'view.patches' }, mapas[0])
  return [...entrou, ...mapas.flatMap((m, passo) => {
    agora = passo * 10_000
    const batida = bater(passo)
    const resposta = batida === null ? [] : s.handleMessage('ana', { type: 'token.move', reqId: `passo-${passo}`, tokenId: 'ana', ...batida.alvo }, m).outbound
    const naPorta = batida === null ? undefined : s.handleMessage('ana', { type: 'casa.bater', casa: batida.casa }, m)
    if (naPorta?.batidaNaCasa !== undefined) avisos.push(naPorta.batidaNaCasa.casa)
    return [...resposta, ...(naPorta?.outbound ?? []), ...s.broadcast(m).outbound].map((o) => o.msg)
  })]
}

let contador = 0
const id = (): string => `nova-${(contador += 1)}`

/** A casa aberta e cheia: móveis da planta e, à mão, luz, pino, papel, desenho, mancha no chão e um NPC. */
function abrirECheia(map: MapData, c: CasaLeve): MapData {
  const aberta = comACasaAberta(map, c, casaPorDentro({ c, grade: G, grid: map.grid, epoca: 'medieval' }, id), id)
  const x = c[X] * G
  const y = c[Y] * G
  return {
    ...aberta,
    lights: [...aberta.lights, { id: id(), x, y, radius: 300, color: '#ffcc66', intensity: 1 }],
    pins: [...aberta.pins, { id: id(), x: x + 10, y, kind: 'exclamacao', description: 'O cofre do dono', image: null }],
    documentos: [...(aberta.documentos ?? []), { id: id(), docId: 'carta', lugar: { tipo: 'ponto', x, y }, depois: 'fica' }],
    drawings: [...aberta.drawings, { id: id(), kind: 'text', x, y, text: 'esconderijo', color: '#000000', fontSize: 12 }],
    pocas: [...(aberta.pocas ?? []), { id: id(), x, y: y + 10, raio: 10, liquido: 'agua' }],
    tokens: [...aberta.tokens, ficha(`npc-${(contador += 1)}`, x, y)],
  }
}

/** A última tela inteira que chegou a ela. */
function ultimaTela(fio: readonly HostMessage[]): MapData {
  const telas = fio.flatMap((m) => (m.type === 'snapshot' ? [m.map] : []))
  return telas[telas.length - 1]
}

/** O que o mestre já tinha posto ali antes de abrir a casa: um caixote com o meio na beira do telhado e a ponta na rua, e um pino no meio dele. */
function comCoisasNoTelhado(map: MapData, c: CasaLeve): MapData {
  const [, , direita, esquerda] = cantosNoMundo(c, G)
  const [frenteX, frenteY] = [(direita.x + esquerda.x) / 2, (direita.y + esquerda.y) / 2]
  const recuo = 4 / Math.hypot(frenteX - c[X] * G, frenteY - c[Y] * G)
  return {
    ...map,
    props: [...map.props, { id: `caixote-${c[N]}`, src: '', x: frenteX + (c[X] * G - frenteX) * recuo, y: frenteY + (c[Y] * G - frenteY) * recuo, width: 40, height: 40, rotation: 0, linkedMapPath: null, mobilia: 'armario' }],
    pins: [...map.pins, { id: `placa-${c[N]}`, x: c[X] * G, y: c[Y] * G, kind: 'exclamacao', description: 'Taverna', image: null }],
  }
}

describe('a casa que só o mestre abriu', () => {
  const pequenas = { aperto: 1, tamanho: 0 }
  const vazio: MapData = comBairro({ ...mapaDeUmBairro(5, pequenas, G), width: 130, offFloor: 'free' }, [[70, 9], [120, 10], [121, 50], [69, 51]], 6, pequenas)
  const casas = vazio.cidade?.casas ?? []
  const rota = Array.from({ length: 60 }, (_, i): Lugar => [4 + i * 0.25, 30 + Math.sin(i / 5)])
  const perto = [...casas].sort((a, b) => Math.hypot(a[X] - 10, a[Y] - 30) - Math.hypot(b[X] - 10, b[Y] - 30)).slice(0, 40)
  const bairro = perto.reduce(comCoisasNoTelhado, vazio)
  const comCasas = perto.reduce(abrirECheia, bairro)

  it('40 casas abertas e cheias: as mensagens de quem anda pela rua e bate nas portas são as da mesa só de telhados', () => {
    expect(comCasas.cidade?.abertas?.length).toBe(40)
    expect(comCasas.props.length).toBeGreaterThan(bairro.props.length + 100)
    // A casa mais perto de onde ela está; de cinco em cinco passos, uma do outro lado do bairro, que não se ouve.
    const lugares = casasDoMapa(bairro)?.casas ?? []
    const bate = (passo: number): Batida => {
      const [x, y] = rota[passo % 5 === 0 ? (passo + 30) % rota.length : passo]
      const c = [...perto].sort((a, b) => Math.hypot(a[X] - x, a[Y] - y) - Math.hypot(b[X] - x, b[Y] - y))[0]
      const casa = lugares.find(({ cantos }) => Math.hypot((cantos[0][0] + cantos[2][0]) / 2 - c[X] * G, (cantos[0][1] + cantos[2][1]) / 2 - c[Y] * G) < 1)
      return { alvo: { x: c[X] * G, y: c[Y] * G }, casa: casa?.lugar ?? '' }
    }
    // O NPC fica: ficha nunca some. Na mesa só de telhados ele está no mesmo lugar, embaixo do telhado.
    const soTelhados: MapData = { ...bairro, tokens: comCasas.tokens }
    const avisos: number[] = []
    const fio = fioDaAna(rota.map((lugar) => comAna(comCasas, lugar)), { bater: bate, avisos })
    expect(fio.length).toBeGreaterThan(60)
    expect(fio).toEqual(fioDaAna(rota.map((lugar) => comAna(soTelhados, lugar)), { bater: bate }))
    // O que ela já via em cima dos telhados continua lá: o caixote na beira da rua e, com a planta conhecida, a placa.
    expect(JSON.stringify(fio)).toContain('"caixote-')
    const naPlanta = (map: MapData): HostMessage[] => fioDaAna(rota.slice(0, 4).map((lugar) => comAna(map, lugar)), { planta: true })
    expect(JSON.stringify(naPlanta(soTelhados))).toContain('"placa-')
    expect(naPlanta(comCasas)).toEqual(naPlanta(soTelhados))
    // O mestre ouviu alguma: sem isso, calar não provaria nada.
    expect(avisos.length).toBeGreaterThan(0)
    expect(JSON.stringify(fio)).not.toMatch(/"(cidade|abertas|sala|mostrada|telhado|room|regionId|planta)":|nova-/)
  })

  it('a porta aberta mostra a casa como sala, e fechá-la depois não a devolve a telhado', () => {
    const [c] = perto
    const aberta = comCasas.cidade?.abertas?.find((a) => a.c[N] === c[N])
    if (aberta === undefined) throw new Error('sem a casa')
    const porta = comCasas.walls.find((w) => w.regionId === aberta.sala && w.door !== null)
    if (porta?.door == null) throw new Error('sem a porta')
    const com = (open: boolean, mostrada: boolean): MapData => ({
      ...comCasas,
      cidade: comCasas.cidade === undefined ? undefined : { ...comCasas.cidade, abertas: comCasas.cidade.abertas?.map((a) => (a === aberta && mostrada ? { ...a, mostrada: true } : a)) },
      walls: comCasas.walls.map((w) => (w === porta && w.door !== null ? { ...w, door: { ...w.door, open, locked: false } } : w)),
    })
    const [, , frenteDireita, frenteEsquerda] = cantosNoMundo(c, G)
    const naRua = (vezes: number): Lugar => {
      const meio = { x: (frenteDireita.x + frenteEsquerda.x) / 2, y: (frenteDireita.y + frenteEsquerda.y) / 2 }
      return [(meio.x + (meio.x - c[X] * G) * vezes) / G, (meio.y + (meio.y - c[Y] * G) * vezes) / G]
    }
    const regioes = (map: MapData): string[] => ultimaTela(fioDaAna([comAna(map, naRua(0.4)), comAna(map, naRua(0.5))])).regions.map((r) => r.id)
    expect(regioes(com(false, false))).toEqual([])
    expect(regioes(com(true, false))).toEqual([aberta.sala])
    expect(regioes(com(false, true))).toEqual([aberta.sala])

    // Ela viu o telhado da rua, e o mestre a põe lá dentro com a porta fechada: o telhado lembrado não tapa os cômodos.
    const telhado = nomeDoLugar(c[X], c[Y])
    const daRua = comAna(bairro, naRua(0.4))
    expect(ultimaTela(fioDaAna([daRua], { inteiras: true })).casasVistas?.map((v) => v.id)).toContain(telhado)
    const la = ultimaTela(fioDaAna([daRua, comAna(com(false, true), [c[X], c[Y]])], { inteiras: true }))
    expect(la.regions.map((r) => r.id)).toContain(aberta.sala)
    expect((la.casasVistas ?? []).map((v) => v.id)).not.toContain(telhado)
  })

  it('apagar a sala de uma casa que a mesa nunca viu não deixa no chão o que o mestre guardou nela', () => {
    const [c] = perto
    const sala = comCasas.cidade?.abertas?.find((a) => a.c[N] === c[N])?.sala ?? ''
    const pelaSala = comAsCasasSeguidas(comCasas, removeRegion(comCasas, sala))
    const peloCartao = comACidade(comCasas, contaDoGesto(cenaDoMapa(comCasas), { tipo: 'apagarCasas', casas: [c[N]] }))
    const oQueSobrou = ({ props, pins, lights, drawings, documentos, pocas, walls, regions }: MapData) => ({ props, pins, lights, drawings, documentos, pocas, walls, regions })
    expect(oQueSobrou(pelaSala)).toEqual(oQueSobrou(peloCartao))
    expect(mapaDaMesa(pelaSala).pins).toEqual(bairro.pins)
  })
})
