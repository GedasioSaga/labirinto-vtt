/**
 * A RUA VIVA (P31): o robô puxa uma rua por cima do bairro, alarga, move um ponto dela e a apaga, em 200 bairros. Casa
 * nenhuma fica em cima da rua nem de outra, o que está longe do gesto continua o MESMO objeto, e a casa aberta não sai.
 */
import { describe, expect, it } from 'vitest'
import type { MapData } from '../../types/map'
import type { CasaLeve } from '../../types/mapa/cidade'
import { cantosNoMundo } from './abrirCasa'
import { LADO_DO_BLOCO, lugarDoBloco } from './blocoDoQuintal'
import { mapaDeUmBairro } from './cidadeGrande.testkit'
import { conferir } from './conferir.testkit'
import { caixasSeTocam, distanciaDaLinha, sorte, type Ponto } from './contas'
import type { GestoDaCidade } from './gestos'
import { MARCAS, N, X, Y } from './modelos'
import { cenaDoMapa, comACidade, contaDoGesto, type RespostaDaCidade } from './noMapa'

const G = 64
const SEMENTES = 200
/** O alcance do gesto e o tamanho do maior telhado: além disto nada pode mudar. */
const LONGE = 14 + 8

const fazer = (map: MapData, gesto: GestoDaCidade): { map: MapData; r: RespostaDaCidade } => {
  const r = contaDoGesto(cenaDoMapa(map), gesto)
  return { map: comACidade(map, structuredClone(r)), r }
}
const casas = (map: MapData): readonly CasaLeve[] => map.cidade?.casas ?? []

/** A casa `c` já aberta, com a sala vazia: aqui só interessa que ela não saia. */
function comAberta(map: MapData, c: CasaLeve): MapData {
  if (map.cidade === undefined) throw new Error('sem cidade')
  const sala: MapData['regions'][number] = { id: 'sala-aberta', points: cantosNoMundo(c, G), tag: 'region', fillColor: '#000000', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: '' } }
  return { ...map, regions: [sala], cidade: { ...map.cidade, casas: casas(map).filter((outra) => outra !== c), abertas: [{ c, sala: sala.id }] } }
}

function conferirTudo(antes: MapData, depois: MapData, linhas: readonly (readonly Ponto[])[], quem: string): void {
  const cena = cenaDoMapa(depois)
  expect(conferir(cena).sobrepostas, `${quem}: sobrepostas`).toBe(0)
  expect(conferir({ ...cena, casas: cena.casas.filter((c) => c[MARCAS] === 0) }).naRua, `${quem}: na rua`).toBe(0)
  const longe = ([, x, y]: CasaLeve): boolean => linhas.every((linha) => distanciaDaLinha(linha, x, y) > LONGE)
  const agora = new Map(casas(depois).map((c) => [c[N], c]))
  for (const c of casas(antes).filter(longe)) if (agora.get(c[N]) !== c) throw new Error(`${quem}: a casa ${c[N]}, longe da rua, mudou`)
  const deAntes = new Set(casas(antes))
  expect(casas(depois).filter((c) => longe(c) && !deAntes.has(c)).length, `${quem}: casa nova longe`).toBe(0)
}

/** Os blocos do quintal que a caixa do gesto não toca são os mesmos objetos. */
function conferirQuintal(antes: MapData, depois: MapData, { mexida }: RespostaDaCidade, quem: string): number {
  if (mexida === undefined) throw new Error(`${quem}: sem a caixa do gesto`)
  const fora = (id: string): boolean => {
    const [c, l] = lugarDoBloco(id) ?? [0, 0]
    return !caixasSeTocam([c * LADO_DO_BLOCO, l * LADO_DO_BLOCO, (c + 1) * LADO_DO_BLOCO, (l + 1) * LADO_DO_BLOCO], mexida)
  }
  const deFora = (map: MapData) => (map.cidade?.quintal ?? []).filter((b) => fora(b.id))
  expect(deFora(depois).length, `${quem}: blocos de fora`).toBe(deFora(antes).length)
  deFora(depois).forEach((b, i) => expect(b).toBe(deFora(antes)[i]))
  return deFora(depois).length
}

describe('a rua puxada por cima do bairro', () => {
  it(`${SEMENTES} bairros: puxar, alargar, mover e apagar não deixam casa na rua, nem mexem longe dela, e a casa aberta fica`, () => {
    let comAviso = 0
    let sairam = 0
    let nasceram = 0
    let blocosDeFora = 0
    for (let semente = 1; semente <= SEMENTES; semente += 1) {
      const q = (k: number): number => sorte(semente, 77, k)
      // Um bairro sim, um não, espaçado: é onde nascem os pátios, e um que some muda os do outro lado do bairro.
      const bairro = mapaDeUmBairro(semente, semente % 2 === 0 ? { aperto: 0.2, patio: true } : {}, G)
      const traco: Ponto[] = [[10 + q(1) * 5, 11], [12 + q(2) * 6, 28], [10 + q(3) * 5, 49]]
      // Uma casa bem no caminho, já aberta pelo mestre.
      const [noCaminho] = [...casas(bairro)].sort((a, b) => distanciaDaLinha(traco, a[X], a[Y]) - distanciaDaLinha(traco, b[X], b[Y]))
      const antes = comAberta(bairro, noCaminho)

      const puxada = fazer(antes, { tipo: 'puxarRua', id: 'nova', traco, largura: 3, chao: 'paralelepipedo' })
      const linha = (map: MapData): readonly Ponto[] => cenaDoMapa(map).ruas.find((r) => r.id === 'nova')?.linha ?? []
      expect(puxada.map.floor.some((p) => p.id === 'nova'), `${semente}: a rua no chão`).toBe(true)
      conferirTudo(antes, puxada.map, [linha(puxada.map)], `${semente} puxar`)
      blocosDeFora += conferirQuintal(antes, puxada.map, puxada.r, `${semente} puxar`)
      expect(puxada.map.cidade?.abertas).toEqual(antes.cidade?.abertas)
      comAviso += puxada.r.avisos.some((a) => a.startsWith('A rua passa por cima de uma casa aberta, que ficou no lugar.')) ? 1 : 0
      sairam += puxada.r.sairam
      nasceram += puxada.r.nasceram

      const peca = puxada.map.floor.find((p) => p.id === 'nova')
      if (peca?.shape.kind !== 'corridor') throw new Error('sem a rua')
      const larga = fazer(puxada.map, { tipo: 'mudarRua', id: 'nova', peca, largura: 4 })
      conferirTudo(puxada.map, larga.map, [linha(larga.map)], `${semente} alargar`)

      const pontos = peca.shape.points.map((p, i) => (i === 1 ? { ...p, x: p.x + 5 * G } : p))
      const movida: MapData = { ...larga.map, floor: larga.map.floor.map((p) => (p.id === 'nova' ? { ...peca, shape: { ...peca.shape, kind: 'corridor' as const, points: pontos } } : p)) }
      const depois = fazer(movida, { tipo: 'ruasMudaram', antes: [{ linha: linha(larga.map), largura: 4 }], agora: ['nova'] })
      conferirTudo(larga.map, depois.map, [linha(larga.map), linha(movida)], `${semente} mover`)

      const apagada = fazer(depois.map, { tipo: 'apagarRua', id: 'nova' })
      expect(apagada.map.floor.some((p) => p.id === 'nova')).toBe(false)
      conferirTudo(depois.map, apagada.map, [linha(depois.map)], `${semente} apagar`)
      expect(apagada.map.cidade?.abertas).toEqual(antes.cidade?.abertas)
    }
    expect(sairam).toBeGreaterThan(SEMENTES * 3)
    expect(nasceram).toBeGreaterThan(SEMENTES)
    expect(comAviso).toBeGreaterThan(SEMENTES * 0.8)
    expect(blocosDeFora).toBeGreaterThan(SEMENTES)
  }, 180_000)
})
