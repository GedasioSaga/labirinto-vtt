/**
 * A CAPITAL E O TERRENO EM VOLTA EM 100 SEMENTES (P57): erguidas como o worker ergue, no mapa em branco, nos três estilos e nos três
 * terrenos. As faltas saem de contas à parte. Nove delas têm as ruas, os muros, o canal, o aqueduto e os monumentos do protótipo aprovado
 * (`__fixtures__/prototipo.json`, tirado dele com a mesma semente e as mesmas escolhas).
 */
import { describe, expect, it } from 'vitest'
import { pontoNaAgua } from '../../../lib/agua/forma'
import { cidadeDoArquivo } from '../../../lib/doMapFile/cidadeDoArquivo'
import { MAP_SIDE_MAX, createEmptyMap } from '../../../lib/mapFactory'
import type { FloorPiece, MapData } from '../../../types/map'
import type { EstiloDoImperio } from '../../../types/mapa/imperio'
import { conferir } from '../conferir.testkit'
import { distanciaAoTrecho } from '../contas'
import { terrenoDeFabrica } from '../emVolta/escolhasDoTerreno'
import { ESCOLHAS_PADRAO, type GestoDaCidade } from '../gestos'
import { COSTEIRA, GRADE, cidadeErguida } from '../mar/mar.testkit'
import { cenaDoMapa, comACidade, contaDoGesto } from '../noMapa'
import { escolhasLidas } from '../pronta/escolhas'
import { casasDaComum, casasNaCidade, plantaDaCidade, terrenoDaPlanta } from '../pronta/planta'
import { quintalDaCidade } from '../quintal'
import { trechosDasRuas } from '../terreno'
import prototipo from './__fixtures__/prototipo.json'
import { avisosDaCapital } from './avisosDaCapital'
import { ESTILOS_DO_IMPERIO, FABRICA_DO_IMPERIO, QUAIS_MONUMENTOS } from './estilos'
import { chaoMolhado, faltasDoImperio } from './imperio.testkit'

const SEMENTES = 100
/** A folha do canal e a poda das ruas do programa mudam poucas casas de lugar. */
const CASAS_DE_DIFERENCA = 0.035
const NO_LUGAR = 0.02
/** A ponta da rua para na beira da outra, e não no meio dela. */
const NA_RUA = 1

type Terreno = 'grama' | 'deserto' | 'ferro'
const TERRENOS: readonly Terreno[] = ['grama', 'deserto', 'ferro']

function capital(semente: number, estilo: EstiloDoImperio, terreno: Terreno, pedidas?: number): MapData {
  const escolhas = escolhasLidas({ tipo: 'imperio', imperio: { ...FABRICA_DO_IMPERIO, estilo }, ...(terreno === 'grama' ? {} : { terreno: terrenoDeFabrica(terreno) }) })
  return cidadeErguida({ ...escolhas, tamanhoDaPronta: casasNaCidade(escolhas, pedidas ?? casasDaComum(escolhas), semente) }, semente)
}

describe('a capital do Império', () => {
  it(`${SEMENTES} sementes nos três estilos e terrenos, e as cheias: nada fora do lugar, e o terreno não mexe em casa nenhuma`, () => {
    const erradas: string[] = []
    const olhar = (nome: string, map: MapData): void => {
      const { casas, ...faltas } = { ...conferir(cenaDoMapa(map)), ...faltasDoImperio(map) }
      const quais = Object.entries(faltas).filter(([, n]) => n !== 0)
      if (casas === 0 || quais.length > 0) erradas.push(`${nome}: ${JSON.stringify(Object.fromEntries(quais))}`)
    }
    for (let s = 1; s <= SEMENTES; s += 1) {
      const { id: estilo } = ESTILOS_DO_IMPERIO[s % 3]
      const terreno = TERRENOS[Math.floor(s / 3) % 3]
      const map = capital(s, estilo, terreno)
      olhar(`${estilo} ${terreno} ${s}`, map)
      if (s % 20 === 2 && terreno !== 'grama') expect(map.cidade?.casas).toEqual(capital(s, estilo, 'grama').cidade?.casas)
    }
    for (const { id: estilo } of ESTILOS_DO_IMPERIO) olhar(`cheia ${estilo}`, capital(7, estilo, 'ferro', 10_000))
    expect(erradas).toEqual([])
  }, 900_000)

  it('as nove do protótipo aprovado: mesma semente, mesmas ruas, muros, canal, aqueduto e monumentos', () => {
    for (const p of prototipo) {
      const estilo = ESTILOS_DO_IMPERIO.find((e) => e.id === p.estilo)?.id
      if (estilo === undefined) throw new Error(p.estilo)
      const map = capital(p.semente, estilo, 'grama')
      const nome = `${p.estilo} ${p.semente}`
      const { casas = [], monumentos = [], aquedutos = [], muralhas = [] } = map.cidade ?? {}
      // O mapa do programa tem lados inteiros: a cidade inteira anda a sobra, a mesma para tudo.
      const [dx, dy] = [monumentos[0].x - Number(p.monumentos[0][1]), monumentos[0].y - Number(p.monumentos[0][2])]
      const longe = monumentos.filter((m, i) => {
        const [tipo, x, y, giro, w, d] = p.monumentos[i] ?? []
        return m.tipo !== tipo || [m.x - dx - Number(x), m.y - dy - Number(y), m.giro - Number(giro), m.w - Number(w), m.d - Number(d)].some((v) => Math.abs(v) > NO_LUGAR)
      })
      expect(longe, nome).toEqual([])
      expect([monumentos.length, aquedutos.length > 0, muralhas.length], nome).toEqual([p.monumentos.length, p.aqueduto.length > 0, p.muros.length])
      // O programa parte a rua em pedaços: cada ponta de rua do protótipo tem de cair em cima de uma daqui, da mesma largura.
      const ruas = trechosDasRuas(cenaDoMapa(map).ruas)
      const semRua = p.ruas.filter(([x0, y0, x1, y1, largura]) => ![[x0, y0], [x1, y1]].every(([x, y]) => ruas.perto([x + dx, y + dy, x + dx, y + dy]).some((s) => Math.abs(s.r * 2 - largura) < NO_LUGAR && distanciaAoTrecho(x + dx, y + dy, s.a[0], s.a[1], s.b[0], s.b[1]) < NA_RUA)))
      expect(semRua, nome).toEqual([])
      expect(Math.abs(casas.length - p.casas) / p.casas, nome).toBeLessThan(CASAS_DE_DIFERENCA)
    }
  }, 120_000)

  it('ao lado de outra coisa: o mar da costeira, o chão que era do mestre, o canal, o maior mapa e o monumento que não coube', () => {
    // A capital sem canal ao lado da costeira: o mar continua mar, com o porto dele. Com canal, a água é o canal.
    const semCanal = escolhasLidas({ tipo: 'imperio', imperio: { ...FABRICA_DO_IMPERIO, canal: false } })
    const costeira = cidadeErguida(COSTEIRA, 3)
    const asDuas = cidadeErguida({ ...semCanal, tamanhoDaPronta: casasDaComum(semCanal) }, 7, costeira)
    const doPorto = (map: MapData): number => quintalDaCidade(cenaDoMapa(map)).pecas.filter((p) => p.tipo === 'objeto' && /barco|guindaste|navio|bote/i.test(p.peca)).length
    const comCanal = capital(7, 'classico', 'grama')
    expect([asDuas, comCanal].map((m) => cenaDoMapa(m).mar?.deCais)).toEqual([undefined, true])
    expect(doPorto(asDuas)).toBe(doPorto(costeira))
    expect(doPorto(costeira)).toBeGreaterThan(0)
    expect([asDuas, comCanal].map((m) => cidadeDoArquivo(JSON.parse(JSON.stringify(m.cidade))).cidade?.mar?.canal)).toEqual([undefined, true])

    // Na cidade feita à mão, a grama volta a ser a que era, e só a do térreo.
    const fazer = (map: MapData, gesto: GestoDaCidade): MapData => comACidade(map, contaDoGesto(cenaDoMapa(map), gesto))
    const chao = (id: string, material: string, piso = 0): FloorPiece => ({ id, op: 'add', modifiers: {}, shape: { kind: 'rect', cx: 30 * GRADE, cy: 30 * GRADE, w: 60 * GRADE, h: 60 * GRADE }, material, ...(piso === 0 ? {} : { piso }) })
    const vazio: MapData = { ...createEmptyMap('mao', 'Mão', 60, 60, GRADE), floor: [chao('seca', 'grama-seca'), chao('de-cima', 'grama-calma', 1)] }
    const feita = fazer(vazio, { tipo: 'contornar', contorno: [[15, 15], [45, 15], [45, 45], [15, 45]], semente: 3, paleta: 'barro', escolhas: ESCOLHAS_PADRAO })
    const chaos = (map: MapData): (string | undefined)[] => ['seca', 'de-cima'].map((id) => map.floor.find((p) => p.id === id)?.material)
    const noFerro = fazer(fazer(feita, { tipo: 'mudarTerreno', terreno: terrenoDeFabrica('deserto') }), { tipo: 'mudarTerreno', terreno: terrenoDeFabrica('ferro') })
    const reaberta: MapData = { ...noFerro, ...cidadeDoArquivo(JSON.parse(JSON.stringify(noFerro.cidade))) }
    expect([noFerro, fazer(reaberta, { tipo: 'mudarTerreno', terreno: null })].map(chaos)).toEqual([['areia-de-ferro', 'grama-calma'], ['grama-seca', 'grama-calma']])

    // Nenhum monumento novo em cima do canal, ainda que os cantos e o meio dele estejam no seco.
    const [agua] = comCanal.aguas ?? []
    const naAgua: [number, number][] = []
    for (let x = 20; x < comCanal.width - 20; x += 9) for (let y = 20; y < comCanal.height - 20; y += 9) if (pontoNaAgua(agua, GRADE, x * GRADE, y * GRADE)) naAgua.push([x, y])
    expect(naAgua.length).toBeGreaterThan(5)
    // Seis lugares espalhados: cada monumento posto refaz as casas em volta dele, e isso custa.
    const postos = naAgua.filter((_, k) => k % Math.ceil(naAgua.length / 6) === 0).flatMap(([x, y]) => [8, -8].flatMap((dx) => fazer(comCanal, { tipo: 'porMonumento', qual: 'jardim', em: [x + dx, y] }).cidade?.monumentos?.slice(comCanal.cidade?.monumentos?.length) ?? []))
    expect([postos.length > 0, postos.filter((m) => chaoMolhado(comCanal, m) > 0)]).toEqual([true, []])

    // No maior mapa cabe a maior de cem em cem, e não uma menor.
    for (const { id: estilo } of ESTILOS_DO_IMPERIO) {
      const semente = 7
      const E = escolhasLidas({ tipo: 'imperio', imperio: { ...FABRICA_DO_IMPERIO, estilo } })
      const [cabem, cabe] = [casasNaCidade(E, 10_000, semente), (casas: number): boolean => Math.max(...terrenoDaPlanta(casas, E, semente)) <= MAP_SIDE_MAX]
      expect([cabe(cabem), Array.from({ length: (10_000 - cabem) / 100 }, (_, k) => cabem + (k + 1) * 100).filter(cabe)], `${estilo} ${semente}`).toEqual([true, []])
    }

    // O monumento que não coube é dito, com o tipo dele.
    const soOCirco = escolhasLidas({ tipo: 'imperio', imperio: { ...FABRICA_DO_IMPERIO, quais: 'circo', monumentos: 10 } })
    expect(plantaDaCidade(casasDaComum(soOCirco), soOCirco, 7).avisos).toEqual([expect.stringMatching(/^(Com estes tipos a cidade tem|Só coube o palácio, sem circo)/)])
    expect(avisosDaCapital(FABRICA_DO_IMPERIO, null, ['palacio', ...QUAIS_MONUMENTOS.filter((m) => m !== 'circo')])).toEqual(['Só couberam 12 monumentos, sem circo. Aumente a cidade para caber mais.'])
  }, 240_000)
})
