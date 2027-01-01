import { expect, it } from 'vitest'
import { createEmptyMap } from '../../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../../lib/mapFile'
import type { MapData } from '../../../types/map'
import type { ParteDaCaverna } from '../../../types/mapa/caverna'
import { sorte, type Ponto } from '../../cidade/contas'
import { cavar, encher, porSalao, porTunel, tirar, type CenaDaCaverna, type GestoFeito } from '../gestos'
import { ABISMO, ALTO, CELULAS, CHAO, DESCONHECIDA, FUNDO_DA_CAVERNA, MAIS_ALTO, ROCHA, SEM, ehAberta, malhaInteira, medidaDaMalha } from '../malha'
import { porNivel } from '../niveis'
import { aparenciaNova, cavernaDoPiso, cenaDaCaverna, comARocha, gestoNoMapa } from '../noMapa'
import { ESCOLHAS_DE_FABRICA } from '../pronta/escolhas'
import { comAPronta, fazerAPronta } from '../pronta/fazer'
import { distanciaAte } from '../rochaEmVolta'
import { parteNoPonto } from './achar'
import { celulasDe, codigoDaParte, ehEspaco, tem } from './celulas'
import { CADEADO_DO_LADO, andarNaMao, mudarParte, type MudaNaParte } from './editar'

/** O robô das partes: 200 mudanças de semente fixa, com a conta de cada célula conferida por fora. */
const [EDICOES, LADO, JEITO] = [200, 90, { casca: 3, irregular: 1 }]
const nascer = { grao: 7, aparencia: aparenciaNova(), casca: 3 }
const caverna = (map: MapData) => cavernaDoPiso(map, 0)
const roda = (x: number, y: number, r: number): Ponto[] => Array.from({ length: 24 }, (_, k): Ponto => [x + Math.cos((k / 24) * Math.PI * 2) * r, y + Math.sin((k / 24) * Math.PI * 2) * r])
const com = (map: MapData, gesto: (c: CenaDaCaverna) => GestoFeito): MapData => gestoNoMapa(map, 0, gesto(cenaDaCaverna(map, 0, JEITO)), nascer).map

/** A célula sem ajuda do programa: o que há embaixo, o espaço que a abre e o nível de cima. */
function erradas(map: MapData): number {
  const c = caverna(map)
  if (c === undefined) return 0
  const medida = medidaDaMalha(map, c.grade)
  const [malha, embaixo] = [malhaInteira(c.blocos, medida), malhaInteira(c.embaixo, medida, DESCONHECIDA)]
  const partes = (c.partes ?? []).map((p) => ({ celulas: celulasDe(p), espaco: ehEspaco(p), codigo: codigoDaParte(p) }))
  let erros = 0
  malha.forEach((v, q) => {
    const [i, j] = [q % medida.L, Math.floor(q / medida.L)]
    const minhas = partes.filter((p) => tem(p.celulas, i, j))
    const base = embaixo[q] === DESCONHECIDA ? v : embaixo[q]
    const aberto = !ehAberta(base) && minhas.some((p) => p.espaco) ? CHAO : base
    if ((minhas.filter((p) => !p.espaco).at(-1)?.codigo ?? aberto) !== v || (minhas.length === 0 && embaixo[q] !== DESCONHECIDA)) erros += 1
  })
  return erros
}

/** Bloco com o mesmo texto e outro objeto: o desenho o pintaria de novo à toa. */
function refeitosATOA(antes: MapData, depois: MapData): number {
  const velhos = new Map((caverna(antes)?.blocos ?? []).map((b) => [b.id, b]))
  return (caverna(depois)?.blocos ?? []).filter((b) => velhos.get(b.id)?.p === b.p && velhos.get(b.id) !== b).length
}

function umaParte(map: MapData, s: (k: number) => number): ParteDaCaverna | null {
  const c = caverna(map)
  if (c === undefined) return null
  for (let k = 0; k < 40; k += 1) {
    const achada = parteNoPonto(c, [s(100 + k) * LADO, s(200 + k) * LADO])
    if (achada !== null && achada !== 'grande') return achada
  }
  return null
}

const NIVEIS = [FUNDO_DA_CAVERNA, ALTO, MAIS_ALTO, ABISMO, CHAO]
function mudanca(s: (k: number) => number, parte: ParteDaCaverna): MudaNaParte {
  const [dx, dy, giro] = [(s(3) - 0.5) * 24, (s(4) - 0.5) * 24, s(5) * 6]
  const c = celulasDe(parte)
  const area = { tipo: 'pincel', traco: [[(c.i0 + s(6) * c.L) / CELULAS, (c.j0 + s(7) * c.A) / CELULAS]], tamanho: 5 } as const // as const: o tipo da área
  switch (Math.floor(s(8) * 10)) {
    case 0: return { como: 'copiar', dx, dy }
    case 1: return { como: 'apagar' }
    case 2: return { como: 'transformar', leva: ([x, y]) => [LADO / 2 + (x - LADO / 2) * Math.cos(giro) - (y - LADO / 2) * Math.sin(giro), LADO / 2 + (x - LADO / 2) * Math.sin(giro) + (y - LADO / 2) * Math.cos(giro)] }
    case 3: return { como: 'nivel', nivel: NIVEIS[Math.floor(s(9) * NIVEIS.length)] }
    case 4: return { como: 'largura', largura: 1.5 + Math.floor(s(9) * 8) * 0.5 }
    case 5: return { como: s(9) < 0.5 ? 'somar' : 'tirar', area }
    case 6: return { como: 'trancar', trancada: s(9) < 0.3 }
    default: return { como: 'mover', dx, dy }
  }
}

it('200 mudanças: a célula é sempre a conta das partes, o bloco que não mudou é o mesmo, e o arquivo volta igual', () => {
  let map = createEmptyMap('m_partes', 'Caverna', LADO, LADO, 64)
  const passos: { readonly map: MapData; readonly texto: string }[] = []
  const contagem = new Map<string, number>()
  for (let n = 0; n < EDICOES; n += 1) {
    const s = (k: number): number => sorte(41, n, k)
    const [x, y] = [10 + s(1) * (LADO - 20), 10 + s(2) * (LADO - 20)]
    passos.push({ map, texto: JSON.stringify(caverna(map) ?? null) })
    const antes = map
    const qual = n < 6 ? 0 : Math.floor(s(0) * 14)
    if (qual === 0) map = com(map, (c) => porSalao(c, roda(x, y, 4 + s(3) * 5), s(4) < 0.4 ? 'muitas' : 'nenhuma', n))
    else if (qual === 1) map = com(map, (c) => porTunel(c, [[x, y], [s(5) * LADO, s(6) * LADO]], 2.5))
    else if (qual === 2) map = com(map, (c) => porNivel(c, roda(x, y, 4), 3, NIVEIS[Math.floor(s(5) * NIVEIS.length)], true, s(6) < 0.5))
    else if (qual === 3) map = com(map, (c) => (s(5) < 0.4 ? cavar : s(5) < 0.8 ? encher : tirar)(c, [[x, y], [x + 8, y + 3]], 3))
    else if (qual === 4) map = comARocha(map, 0, s(5) < 0.3 ? null : 2 + Math.floor(s(5) * 4), 1).map
    else {
      const [andar, parte] = [andarNaMao(map, 0, JEITO), umaParte(map, s)]
      if (andar === null || parte === null) continue
      const muda = mudanca(s, parte)
      const feita = mudarParte(andar, parte, muda)
      map = feita.map
      if (map !== antes) contagem.set(muda.como, (contagem.get(muda.como) ?? 0) + 1)
    }
    expect([n, erradas(map), refeitosATOA(antes, map)]).toEqual([n, 0, 0])
  }
  // Todo tipo de mudança aconteceu de verdade.
  expect([...contagem.keys()].sort()).toEqual(['apagar', 'copiar', 'largura', 'mover', 'nivel', 'somar', 'tirar', 'trancar', 'transformar'])
  // Desfazer tudo é voltar por estes mapas: nenhum foi mexido por quem veio depois.
  for (const { map: antes, texto } of passos.reverse()) expect(JSON.stringify(caverna(antes) ?? null)).toBe(texto)
  const lido = deserializeMap(serializeMap(map))
  expect(caverna(lido)).toEqual(caverna(map))
  // Duzentas mudanças, cada uma lida e gravada de novo.
}, 40_000)

/** A parte deste lugar, mudada. */
function muda(map: MapData, onde: Ponto, oQue: MudaNaParte): { readonly map: MapData; readonly avisos: readonly string[] } {
  const [c, andar] = [caverna(map), andarNaMao(map, 0, JEITO)]
  const parte = c === undefined ? null : parteNoPonto(c, onde)
  if (andar === null || parte === null || parte === 'grande') throw new Error(`não há parte em ${onde.join()}`)
  return mudarParte(andar, parte, oQue)
}
const quantas = (map: MapData, codigo: number): number => malhaInteira(caverna(map)?.blocos, medidaDaMalha(map, 64)).filter((v) => v === codigo).length

it('a rocha segue a parte que sai: no mapa de rocha fica rocha, a casca vai com ela, e a que o mestre pôs à mão fica; a parte trancada não deixa mexer no que é dela', () => {
  const vazio = createEmptyMap('m_casca', 'Campo', 60, 40, 64)
  const salao = (map: MapData, x: number, y: number): MapData => com(map, (c) => porSalao(c, roda(x, y, 6), 'nenhuma', 1))
  // Ligou a rocha no mapa todo depois: apagar ou levar o salão não deixa buraco. Desligou de novo: não deixa um bloco de pedra.
  const cheio = comARocha(salao(vazio, 20, 20), 0, null, 1).map
  expect([cheio, muda(cheio, [20, 20], { como: 'apagar' }).map, muda(cheio, [20, 20], { como: 'mover', dx: 20, dy: 0 }).map].map((m) => quantas(m, SEM))).toEqual([0, 0, 0])
  const fino = comARocha(comARocha(cheio, 0, 3, 1).map, 0, 3, 1).map
  expect(caverna(muda(fino, [20, 20], { como: 'apagar' }).map)).toBeUndefined()
  // Dois salões encostados, apagados um depois do outro: não sobra lasca.
  const dois = salao(salao(vazio, 20, 20), 31, 20)
  expect(caverna(muda(muda(dois, [20, 20], { como: 'apagar' }).map, [31, 20], { como: 'apagar' }).map)).toBeUndefined()

  // O mestre encheu de pedra e cavou um salão dentro: trancar não muda nada, e apagar devolve a pedra dele.
  const pedra = com(vazio, (c) => encher({ ...c, irregular: 0 }, [[5, 5], [55, 5], [55, 35], [5, 35]], 3, true))
  const dentro = salao(pedra, 30, 20)
  expect(caverna(muda(dentro, [30, 20], { como: 'trancar', trancada: true }).map)?.blocos).toBe(caverna(dentro)?.blocos)
  expect(quantas(muda(dentro, [30, 20], { como: 'apagar' }).map, SEM)).toBe(quantas(pedra, SEM))
  // A gravada antes da largura: vale a rocha que se vê, e não a do cartão.
  const antiga = gestoNoMapa(vazio, 0, porSalao(cenaDaCaverna(vazio, 0, { casca: 6, irregular: 1 }), roda(30, 20, 6), 'nenhuma', 1), { grao: 7, aparencia: aparenciaNova() }).map
  const semLista = { ...antiga, cavernas: antiga.cavernas?.map(({ partes: _partes, embaixo: _embaixo, ...c }) => c) }
  expect(quantas(muda(semLista, [30, 20], { como: 'apagar' }).map, ROCHA)).toBe(0)

  const comNivel = com(muda(dentro, [30, 20], { como: 'trancar', trancada: true }).map, (c) => porNivel({ ...c, reservas: new Uint8Array(c.reservas.length) }, [[30, 20]], 3, ALTO, false))
  for (const oQue of [{ como: 'apagar' }, { como: 'mover', dx: 15, dy: 0 }] as const) { // as const: o tipo de cada mudança
    const foi = muda(comNivel, [30, 20], oQue)
    expect([foi.map === comNivel, foi.avisos]).toEqual([true, [CADEADO_DO_LADO]])
  }
})

it('o salão que cresceu, ou que andou pouco, leva a casca inteira quando sai: não fica resto de rocha, e a do vizinho e a que o mestre encheu ficam', () => {
  const vazio = createEmptyMap('m_resto', 'Campo', 90, 40, 64)
  const salao = (map: MapData, x: number, y: number): MapData => com(map, (c) => porSalao(c, roda(x, y, 6), 'nenhuma', 1))
  /** Células de rocha longe de tudo o que está aberto, e células de nada encostadas no que está aberto. */
  const foraDoLugar = (map: MapData): readonly number[] => {
    const medida = medidaDaMalha(map, 64)
    const malha = malhaInteira(caverna(map)?.blocos, medida)
    const longe = distanciaAte(medida, (q) => ehAberta(malha[q]), [0, 0, medida.L / CELULAS, medida.A / CELULAS])
    return [malha.filter((v, q) => v === ROCHA && longe(q) > JEITO.casca + 1).length, malha.filter((v, q) => v === SEM && longe(q) < JEITO.casca - 1).length]
  }
  const cresceu = (map: MapData, traco: readonly Ponto[]): MapData => muda(map, [20, 20], { como: 'somar', area: { tipo: 'pincel', traco, tamanho: 7 } }).map
  const paraLonge: MudaNaParte = { como: 'mover', dx: 50, dy: 0 }

  const aumentado = cresceu(salao(vazio, 20, 20), [[14, 14], [11, 13]])
  const andouPouco = muda(salao(vazio, 20, 20), [20, 20], { como: 'mover', dx: 3, dy: 2 }).map
  const comVizinho = cresceu(salao(salao(vazio, 20, 20), 37, 20), [[25, 20], [26, 15]])
  expect([muda(aumentado, [20, 20], paraLonge), muda(andouPouco, [20, 20], paraLonge), muda(comVizinho, [20, 20], paraLonge)].map(({ map }) => foraDoLugar(map))).toEqual([[0, 0], [0, 0], [0, 0]])
  expect(caverna(muda(aumentado, [20, 20], { como: 'apagar' }).map)).toBeUndefined()

  const pedra = com(vazio, (c) => encher({ ...c, irregular: 0 }, [[3, 3], [55, 3], [55, 37], [3, 37]], 3, true))
  const naPedra = muda(cresceu(salao(pedra, 20, 20), [[14, 14], [11, 13]]), [20, 20], { como: 'apagar' }).map
  expect([SEM, ROCHA].map((v) => quantas(naPedra, v))).toEqual([SEM, ROCHA].map((v) => quantas(pedra, v)))
})

it('na pronta e na de antes das partes, escolher não muda nada, e o salão movido leva o que tem dentro e deixa rocha no lugar', () => {
  const [escolhas, tamanho] = [{ ...ESCOLHAS_DE_FABRICA, tamanho: 80 }, 80]
  let serie = 0
  const vazio = createEmptyMap('m_pronta', 'Mina', tamanho, tamanho, 64)
  const feita = fazerAPronta(vazio, { tipo: 'mina', semente: 11, escolhas, piso: 0, canto: [0, 0], rocha: 'tudo', caras: { agua: { cor: '#2f6670' }, lava: { cor: '#e2571f', liquido: 'lava' } } }, () => `n${(serie += 1)}`)
  const { map } = comAPronta(vazio, 0, feita)
  const { blocos, partes } = caverna(map) ?? { blocos: [], partes: [] }
  expect(partes).toBeUndefined()
  const vistas = new Map<string, ParteDaCaverna>()
  for (let y = 2; y < tamanho; y += 3) for (let x = 2; x < tamanho; x += 3) {
    const achada = parteNoPonto({ blocos }, [x, y])
    if (achada === null || achada === 'grande') continue
    vistas.set(`${achada.que}${achada.celulas.i},${achada.celulas.j},${achada.celulas.p}`, achada)
    expect(tem(celulasDe(achada), x * CELULAS, y * CELULAS)).toBe(true)
  }
  expect(new Set([...vistas.values()].map((p) => p.que))).toContain('salao')
  expect(new Set([...vistas.values()].map((p) => p.que))).toContain('tunel')
  expect(caverna(map)?.blocos).toBe(blocos)

  const andar = andarNaMao(map, 0, JEITO)
  const salao = [...vistas.values()].filter((p) => p.que === 'salao').sort((a, b) => celulasDe(b).dentro.length - celulasDe(a).dentro.length).at(-1)
  if (andar === null || salao === undefined) throw new Error('a pronta não tem salão')
  const foi = mudarParte(andar, salao, { como: 'mover', dx: 6, dy: 0 })
  expect([foi.parte?.id, erradas(foi.map)]).toEqual(['p1', 0])
  const volta = andarNaMao(foi.map, 0, JEITO)
  if (volta === null || foi.parte === null) throw new Error('o salão sumiu')
  const voltou = mudarParte(volta, foi.parte, { como: 'mover', dx: -6, dy: 0 })
  // Ida e volta: tudo o que estava aberto está aberto de novo, no mesmo nível.
  const [antes, depois] = [malhaInteira(blocos, andar.cena), malhaInteira(caverna(voltou.map)?.blocos, andar.cena)]
  expect(antes.filter((v, q) => ehAberta(v) && v !== depois[q]).length).toBe(0)
})
