/**
 * O RALO QUE SUGA O GÁS (`regras/ralo.ts`; plano `docs/planos/ralo-que-suga/PLANO.md`, teste 1): o ralo ligado esconde
 * o gás pintado em volta dele sem apagar o dado. Só as casas do alcance, no piso dele, até a parede da sala, só do gás
 * escolhido; sem ralo sugando, o mesmo objeto.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Prop, Region, Token } from '../types/map'
import { filterMapForPlayer } from '../lib/fogFilter'
import type { GasDaCena } from '../types/mapa/gas'
import { comPincelada, gasEm, type Casa } from './gas'
import { comRaloSugando, gasSugado, lerRaloDoArquivo, raloPadrao, RALO_ALCANCE } from './ralo'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'

const CASA = 50
const MEDIDA = { casa: CASA, largura: 2000, altura: 1000 }
const VERDE = '#6fa452'
const ROXO = '#8a4fc4'
const centro = (x: number, y: number) => ({ x: x * CASA + CASA / 2, y: y * CASA + CASA / 2 })

function sala(id: string, x0: number, x1: number): Region {
  return {
    id,
    tag: 'region',
    fillColor: '#444444',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: id },
    points: [
      { x: x0, y: 0 },
      { x: x1, y: 0 },
      { x: x1, y: 500 },
      { x: x0, y: 500 },
    ],
  }
}

/** O esgoto (casas 0 a 9) e a vizinha (casas 10 a 19), lado a lado, com a parede na casa 10. */
const SALAS: Region[] = [sala('Esgoto', 0, 500), sala('Vizinha', 500, 1000)]

function pintar(gas: GasDaCena | undefined, casas: Casa[], cor: string, piso = 0): GasDaCena {
  const novo = comPincelada(gas, { casas, modo: 'pincel', cor, piso }, MEDIDA, () => `gas-${cor.slice(1)}-${piso}`)
  if (novo === null || novo === undefined) throw new Error('a pincelada não pintou')
  return novo
}

/** Uma fileira de gás verde (casas 0 a 15 da linha 4) e duas casas roxas perto do ralo. */
function gasDoEsgoto(): GasDaCena {
  const fileira: Casa[] = Array.from({ length: 16 }, (_, x) => [x, 4] as const)
  return pintar(pintar(undefined, fileira, VERDE), [[5, 5], [4, 6]], ROXO)
}

function ralo(ralo: Partial<NonNullable<Prop['ralo']>> = {}, extra: Partial<Prop> = {}): Prop {
  const p = centro(4, 4)
  return { id: 'ralo-1', src: '', x: p.x, y: p.y, width: CASA, height: CASA, linkedMapPath: null, mobilia: 'raloDeMasmorra', ralo: { ...raloPadrao(), sugando: true, ...ralo }, ...extra }
}

const cor = (gas: GasDaCena | undefined, x: number, y: number, piso = 0): string | null => gasEm(gas, centro(x, y), piso)?.cor ?? null

describe('O ralo que suga o gás', () => {
  it('tira só as casas do alcance, para na parede da sala, só no piso dele e só do gás escolhido', () => {
    const gas = gasDoEsgoto()
    // Alcance 3, todos os gases: sai a fileira de 1 a 7 e as duas roxas; o resto fica.
    const curto = gasSugado(gas, [ralo({ alcance: 3 })], SALAS)
    expect(cor(curto, 0, 4)).toBe(VERDE)
    for (let x = 1; x <= 7; x += 1) expect(cor(curto, x, 4)).toBeNull()
    expect(cor(curto, 8, 4)).toBe(VERDE)
    expect(cor(curto, 5, 5)).toBeNull()
    expect(cor(curto, 4, 6)).toBeNull()
    // O dado não muda: o gás de entrada segue inteiro.
    expect(cor(gas, 4, 4)).toBe(VERDE)

    // Alcance 8: chega à casa 12, mas a parede da sala (casa 10) segura.
    const longe = gasSugado(gas, [ralo({ alcance: 8 })], SALAS)
    for (let x = 0; x <= 9; x += 1) expect(cor(longe, x, 4)).toBeNull()
    for (let x = 10; x <= 15; x += 1) expect(cor(longe, x, 4)).toBe(VERDE)
    // Sem "Para na parede": passa a parede até o alcance.
    const semParede = gasSugado(gas, [ralo({ alcance: 8, paraNaParede: false })], SALAS)
    for (let x = 0; x <= 12; x += 1) expect(cor(semParede, x, 4)).toBeNull()
    expect(cor(semParede, 13, 4)).toBe(VERDE)

    // Só o gás escolhido: o roxo fica.
    const idVerde = gas.gases.find((g) => g.cor === VERDE)?.id ?? ''
    const soVerde = gasSugado(gas, [ralo({ alcance: 3, gas: idVerde })], SALAS)
    expect(cor(soVerde, 4, 4)).toBeNull()
    expect(cor(soVerde, 5, 5)).toBe(ROXO)

    // O ralo do 1º piso não toca o gás do térreo, e suga o do piso dele.
    const doisPisos = pintar(gas, [[4, 4]], VERDE, 1)
    const noPiso1 = gasSugado(doisPisos, [ralo({ alcance: 3 }, { piso: 1 })], SALAS)
    expect(cor(noPiso1, 4, 4, 0)).toBe(VERDE)
    expect(cor(noPiso1, 4, 4, 1)).toBeNull()

    // Gás que fica sem casa sai da lista; sem gás nenhum, ausente.
    const tudo = gasSugado(pintar(undefined, [[4, 4], [5, 4]], VERDE), [ralo({ alcance: 3 })], SALAS)
    expect(tudo).toBeUndefined()
  })

  it('sem ralo sugando devolve o mesmo objeto; ligar e parar devolve o mesmo mapa quando nada muda', () => {
    const gas = gasDoEsgoto()
    expect(gasSugado(gas, [], SALAS)).toBe(gas)
    expect(gasSugado(gas, [ralo({ sugando: undefined })], SALAS)).toBe(gas)
    // "Suga gás" desligado: nem a lista o liga.
    expect(gasSugado(gas, [ralo({ ligado: false })], SALAS)).toBe(gas)
    // Outro objeto com o campo não é ralo.
    expect(gasSugado(gas, [ralo({}, { mobilia: 'bueiro' })], SALAS)).toBe(gas)
    // A mesma pergunta duas vezes devolve o mesmo resultado (memória pela referência).
    const props = [ralo({ alcance: 3 })]
    expect(gasSugado(gas, props, SALAS)).toBe(gasSugado(gas, props, SALAS))

    const semCampo: Prop = { ...ralo(), ralo: undefined }
    const mapa: MapData = { ...createEmptyMap('m', 'Esgoto', 40, 20, CASA), props: [semCampo] }
    // Parar o que já está parado: o mesmo mapa, sem criar o campo.
    expect(comRaloSugando(mapa, 'ralo-1', false)).toBe(mapa)
    const ligado = comRaloSugando(mapa, 'ralo-1', true)
    expect(ligado.props[0]?.ralo).toEqual({ ...raloPadrao(), sugando: true })
    expect(comRaloSugando(ligado, 'ralo-1', true)).toBe(ligado)
    expect(comRaloSugando(ligado, 'ralo-1', false).props[0]?.ralo?.sugando).toBeUndefined()
    // Peça que sumiu: o mesmo mapa.
    expect(comRaloSugando(mapa, 'outro', true)).toBe(mapa)
  })

  it('o recorte da jogadora perde as mesmas casas que o mestre, mesmo com o ralo dentro da zona oculta', () => {
    const gas = gasDoEsgoto()
    const props = [ralo({ alcance: 3 })]
    const ana: Token = { id: 'ana', characterId: null, name: 'Ana', x: 125, y: 125, size: 1, image: null }
    // A zona oculta cobre só a casa do ralo: o mapa cortado da jogadora não tem a peça.
    const zona = { id: 'z', name: 'Breu', revealed: false, points: [{ x: 200, y: 200 }, { x: 250, y: 200 }, { x: 250, y: 250 }, { x: 200, y: 250 }] }
    const mapa: MapData = { ...createEmptyMap('m', 'Esgoto', 40, 20, CASA), tokens: [ana], regions: SALAS, props, gas, concealZones: [zona] }
    const doMestre = gasSugado(gas, props, SALAS)
    const recebido = filterMapForPlayer(mapa, 'p1', { p1: ['ana'] }, 300).map.gas
    // Ela vê a fileira e o roxo perto dela: a casa 0 tem gás, as do alcance não, igual ao mestre.
    expect(cor(recebido, 0, 4)).toBe(VERDE)
    for (const [x, y] of [[0, 4], [1, 4], [2, 4], [3, 4], [5, 5]] as const) expect(cor(recebido, x, y), `a casa ${x},${y}`).toBe(cor(doMestre, x, y))
    expect(JSON.stringify(recebido)).not.toContain('ralo')
  })

  it('a leitura do arquivo: o torto sai e os números voltam à faixa', () => {
    expect(lerRaloDoArquivo(ralo()).ralo).toEqual({ ...raloPadrao(), sugando: true })
    const torto = { ...ralo(), ralo: 'sim' } as unknown as Prop // o arquivo pode trazer qualquer coisa
    expect('ralo' in lerRaloDoArquivo(torto)).toBe(false)
    const fora = { ...ralo(), ralo: { ligado: 'x', alcance: 99, gas: 7, paraNaParede: false, sugando: 'sim' } } as unknown as Prop // idem
    expect(lerRaloDoArquivo(fora).ralo).toEqual({ ligado: true, alcance: RALO_ALCANCE.maximo, gas: 'todos', paraNaParede: false })
    // Pelo arquivo de verdade: o ralo grava o formato 7 (o app de antes abre só para leitura) e volta igual.
    const mapa: MapData = { ...createEmptyMap('m', 'Esgoto', 40, 20, CASA), props: [ralo({ alcance: 3, gas: 'gas-6fa452-0' })] }
    const texto = serializeMap(mapa)
    expect(JSON.parse(texto).versaoDoFormato).toBe(7)
    expect(deserializeMap(texto).props[0]?.ralo).toEqual(mapa.props[0]?.ralo)
    // Sem ralo, o mapa de antes byte a byte (sem número).
    expect(JSON.parse(serializeMap({ ...mapa, props: [] })).versaoDoFormato).toBeUndefined()
  })
})
