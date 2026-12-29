/**
 * A MURALHA (P32): o robô puxa 100 muros, abertos e fechados, por cima de um bairro com duas ruas, leva uma quina para outro
 * lugar, puxa uma rua nova e apaga. O muro é conferido por conta à parte da que o faz: quem anda em malha fina tenta passar.
 */
import { describe, expect, it } from 'vitest'
import { segmentsIntersect } from '../../lib/collision'
import { paredesComVaoDasPortas } from '../vaoDaPorta'
import type { MapData, Wall } from '../../types/map'
import type { MuralhaDoMapa } from '../../types/mapa/cidade'
import { comBairro, mapaDeUmBairro } from './cidadeGrande.testkit'
import { conferir } from './conferir.testkit'
import { comprimento, cruzamentoDosTrechos, distanciaDaLinha, distanciaDoRetangulo, sorte, type Ponto } from './contas'
import type { GestoDaCidade } from './gestos'
import { muralhaEmVoltaDe } from './gestosDaMuralha'
import { MURALHA_PADRAO } from './muralha'
import { PORTAO, TORRE, TRECHO, cantosDaCasa } from './modelos'
import { cenaDoMapa, comACidade, contaDoGesto, type RespostaDaCidade } from './noMapa'
import { comAsCasasDeParede } from './paredes'
import { linhaDaMuralha } from './terreno'

const G = 64
const TRACOS = 100
/** O dobro da casa: fina o bastante para achar uma fresta no muro de 2 casas. */
const PASSO = 0.5

const fazer = (map: MapData, gesto: GestoDaCidade): { map: MapData; r: RespostaDaCidade } => {
  const r = contaDoGesto(cenaDoMapa(map), gesto)
  return { map: comACidade(map, structuredClone(r)), r }
}
const doMapa = (map: MapData): MuralhaDoMapa => {
  const [muralha] = map.cidade?.muralhas ?? []
  if (muralha === undefined) throw new Error('sem muralha')
  return muralha
}
const portas = (map: MapData): Wall[] => map.walls.filter((w) => w.id.startsWith('portao-'))
const comPortoes = (map: MapData, open: boolean): MapData => ({ ...map, walls: map.walls.map((w) => (w.door === null ? w : { ...w, door: { ...w.door, open } })) })

/** Uma volta de quinas em torno do meio, ou um risco de lado a lado. */
function tracoDoRobo(semente: number): { readonly traco: Ponto[]; readonly fechada: boolean } {
  const q = (k: number): number => sorte(semente, 31, k)
  if (semente % 4 === 0) return { traco: Array.from({ length: 4 }, (_, k): Ponto => [6 + k * 17 + q(k) * 3, 18 + q(20 + k) * 22]), fechada: false }
  const n = 5 + Math.floor(q(0) * 6)
  const volta = Array.from({ length: n }, (_, k): Ponto => {
    const a = ((k + (q(k + 1) - 0.5) * 0.5) / n) * Math.PI * 2
    const r = 14 + q(40 + k) * 10
    return [32 + Math.cos(a) * r, 30 + Math.sin(a) * r]
  })
  return { traco: [...volta, volta[0]], fechada: true }
}

/** De `de`, andando de meia em meia casa sem cruzar parede nenhuma, chega-se à beira do mapa? */
function foge(map: MapData, de: Ponto): boolean {
  // Só o muro e os portões: as casas do bairro não entram na conta.
  const semCasas: MapData = map.cidade === undefined ? map : { ...map, cidade: { ...map.cidade, casas: [] } }
  const paredes = comAsCasasDeParede(paredesComVaoDasPortas(semCasas.walls), semCasas, 0, null).filter((w) => w.blocksMove && w.door?.open !== true)
  const blocos = new Map<string, Wall[]>()
  const chaves = (x0: number, y0: number, x1: number, y1: number): string[] => {
    const lista: string[] = []
    for (let i = Math.floor(x0 / G); i <= Math.floor(x1 / G); i += 1) for (let j = Math.floor(y0 / G); j <= Math.floor(y1 / G); j += 1) lista.push(`${i},${j}`)
    return lista
  }
  for (const w of paredes) for (const c of chaves(Math.min(w.x1, w.x2), Math.min(w.y1, w.y2), Math.max(w.x1, w.x2), Math.max(w.y1, w.y2))) blocos.set(c, [...(blocos.get(c) ?? []), w])
  const livre = (a: Ponto, b: Ponto): boolean => {
    const [p, q] = [{ x: a[0] * G, y: a[1] * G }, { x: b[0] * G, y: b[1] * G }]
    return chaves(Math.min(p.x, q.x), Math.min(p.y, q.y), Math.max(p.x, q.x), Math.max(p.y, q.y)).every((c) => (blocos.get(c) ?? []).every((w) => !segmentsIntersect(p, q, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 })))
  }
  const vistos = new Set<string>([de.join()])
  const fila: Ponto[] = [de]
  for (let onde = fila.pop(); onde !== undefined; onde = fila.pop()) {
    const [x, y] = onde
    if (x < 1 || y < 1 || x > map.width - 1 || y > map.height - 1) return true
    for (const [dx, dy] of [[PASSO, 0], [-PASSO, 0], [0, PASSO], [0, -PASSO]]) {
      const la: Ponto = [x + dx, y + dy]
      if (vistos.has(la.join()) || !livre(onde, la)) continue
      vistos.add(la.join())
      fila.push(la)
    }
  }
  return false
}

/** Os cruzamentos das ruas com a linha do muro, contados à parte. */
function cruzamentos(map: MapData, m: MuralhaDoMapa): Ponto[] {
  const linha = linhaDaMuralha(m)
  return cenaDoMapa(map).ruas.filter((r) => !r.beco).flatMap((r) => r.linha.slice(1).flatMap((d, k) => linha.slice(1).flatMap((b, i) => {
    const onde = cruzamentoDosTrechos(linha[i], b, r.linha[k], d)
    return onde === null ? [] : [onde]
  })))
}

/** Quanto o muro vira na quina, em graus; a ponta da muralha aberta vira tudo. */
function virada({ p, fechada }: MuralhaDoMapa, i: number): number {
  if (!fechada && (i === 0 || i === p.length - 1)) return 180
  const [a, b, c] = [p[(i + p.length - 1) % p.length], p[i], p[(i + 1) % p.length]]
  const [u, v] = [[b[0] - a[0], b[1] - a[1]], [c[0] - b[0], c[1] - b[1]]]
  return (Math.acos(Math.min(1, Math.max(-1, (u[0] * v[0] + u[1] * v[1]) / (comprimento(u[0], u[1]) * comprimento(v[0], v[1]))))) * 180) / Math.PI
}

/** Os lados entre as torres de quina que a quina `qual` não alcança: neles nenhuma peça pode mudar. */
function ladosLonge(m: MuralhaDoMapa, qual: number): (readonly [Ponto, Ponto])[] {
  const n = m.p.length
  const lados = m.fechada ? n : n - 1
  const perto = new Set<number>()
  for (const passo of [1, -1]) {
    for (let k = 0; k < n; k += 1) {
      const i = qual + passo * k
      if (!m.fechada && (i < 0 || i > n - 1)) break
      const quina = (i + n * 2) % n
      if (k > 1 && virada(m, quina) > m.quina + 0.01) break
      perto.add((passo === 1 ? quina : quina - 1 + n) % n)
    }
  }
  return Array.from({ length: lados }, (_, i) => i).filter((i) => !perto.has(i)).map((i) => [m.p[i], m.p[(i + 1) % n]] as const) // as const: o lado como par
}

function conferirMuro(map: MapData, quem: string): void {
  const m = doMapa(map)
  const linha = linhaDaMuralha(m)
  const torres = m.pecas.filter(([tipo]) => tipo === TORRE)
  const vaos = m.pecas.filter(([tipo]) => tipo === PORTAO)
  // Portão em todo cruzamento, e nenhum onde não passa rua.
  const passam = cruzamentos(map, m)
  for (const [x, y] of passam) expect(vaos.some(([, vx, vy, , vao]) => comprimento(vx - x, vy - y) <= vao / 2 + 0.6), `${quem}: rua sem portão em ${x.toFixed(1)},${y.toFixed(1)}`).toBe(true)
  for (const [, vx, vy, , vao] of vaos) expect(passam.some(([x, y]) => comprimento(vx - x, vy - y) <= vao / 2 + 0.6), `${quem}: portão sem rua`).toBe(true)
  expect(portas(map).map((w) => w.id).sort(), `${quem}: uma porta por portão`).toEqual(m.portoes.map(([id]) => id).sort())
  expect(m.portoes).toHaveLength(vaos.length)
  // Torre em toda quina forte, ou as duas do portão que está nela.
  m.p.forEach((b, i) => {
    if (virada(m, i) <= m.quina + 0.01) return
    const perto = (folga: number): boolean => torres.some(([, x, y]) => comprimento(x - b[0], y - b[1]) <= folga)
    expect(perto(0.02) || vaos.some(([, x, y, , vao]) => comprimento(x - b[0], y - b[1]) <= vao / 2 + 4.2), `${quem}: a quina ${i} sem torre`).toBe(true)
  })
  // Nada de casa embaixo, nem no muro nem na torre.
  const cena = cenaDoMapa(map)
  for (const casa of cena.casas) {
    const P = cantosDaCasa(casa)
    for (let i = 1; i < linha.length; i += 1) if (distanciaDoRetangulo(P, linha[i - 1], linha[i]) < m.largura / 2 + 0.2) throw new Error(`${quem}: casa ${casa[0]} debaixo do muro`)
    for (const [, x, y, , lado] of torres) if (distanciaDoRetangulo(P, [x, y], [x, y]) < lado / 2) throw new Error(`${quem}: casa ${casa[0]} debaixo da torre`)
  }
  expect(conferir(cena).sobrepostas, `${quem}: sobrepostas`).toBe(0)
}

describe('a muralha da cidade', () => {
  it(`${TRACOS} traços: torre na quina, portão em toda rua, casa nenhuma embaixo, sem fresta com os portões fechados, e tudo se desfaz ao apagar`, () => {
    let fechadas = 0
    let nasceram = 0
    let pecasLonge = 0
    for (let semente = 1; semente <= TRACOS; semente += 1) {
      const q = (k: number): number => sorte(semente, 32, k)
      const { traco, fechada } = tracoDoRobo(semente)
      const antes = mapaDeUmBairro(1 + (semente % 10), {}, G)
      const medidas = { ...MURALHA_PADRAO, largura: 1.5 + Math.floor(q(0) * 6) / 2, quina: 10 + Math.floor(q(1) * 15) * 5 }
      const puxada = fazer(antes, { tipo: 'puxarMuralha', traco, medidas })
      const m = doMapa(puxada.map)
      expect(m.fechada, `${semente}: fechou`).toBe(fechada)
      expect(puxada.r.muralha, `${semente}: o que o recado conta`).toEqual({ id: m.id, torres: m.pecas.filter(([t]) => t === TORRE).length, portoes: m.portoes.length })
      expect(portas(puxada.map).every((w) => w.door?.open === true && w.door.kind === 'gate'), `${semente}: portão nasce aberto`).toBe(true)
      conferirMuro(puxada.map, `${semente} puxada`)

      if (fechada) {
        fechadas += 1
        expect(foge(comPortoes(puxada.map, false), [32, 30]), `${semente}: fresta`).toBe(false)
        if (m.portoes.length > 0) expect(foge(puxada.map, [32, 30]), `${semente}: portão aberto não deixa passar`).toBe(true)
      }

      // Uma quina levada: a porta fechada pelo mestre continua fechada, e a peça longe é a MESMA.
      const mexida = comPortoes(puxada.map, false)
      const qual = Math.floor(q(2) * m.p.length)
      const depois = fazer(mexida, { tipo: 'mudarMuralha', id: m.id, muda: { quinaMovida: [qual, m.p[qual][0] + (q(3) - 0.5) * 6, m.p[qual][1] + (q(4) - 0.5) * 6] } }).map
      conferirMuro(depois, `${semente} quina`)
      const ficaram = m.portoes.filter(([id]) => doMapa(depois).portoes.some(([outro]) => outro === id)).map(([id]) => id)
      expect(depois.walls.filter((w) => ficaram.includes(w.id)).every((w) => w.door?.open === false), `${semente}: o estado da porta`).toBe(true)
      const deAgora = new Set(doMapa(depois).pecas)
      const lados = ladosLonge(m, qual)
      const longe = m.pecas.filter(([tipo, x, y]) => tipo === TRECHO && lados.some((lado) => distanciaDaLinha(lado, x, y) < 0.02))
      pecasLonge += longe.length
      expect(longe.filter((p) => !deAgora.has(p)), `${semente}: peça longe da quina mudou`).toEqual([])

      // A rua puxada depois ganha portão, e a porta que o mestre apagou não renasce.
      const [apagada] = doMapa(depois).portoes
      const semUma = apagada === undefined ? depois : { ...depois, walls: depois.walls.filter((w) => w.id !== apagada[0]) }
      const comRua = fazer(semUma, { tipo: 'puxarRua', id: 'nova', traco: [[3, 6 + q(5) * 8], [32, 30], [61, 44 + q(6) * 10]], largura: 3, chao: 'paralelepipedo' }).map
      nasceram += doMapa(comRua).portoes.length - doMapa(depois).portoes.length
      const andou = apagada !== undefined && doMapa(comRua).portoes.some(([id]) => id === apagada[0])
      if (andou) expect(comRua.walls.some((w) => w.id === apagada[0]), `${semente}: a porta apagada renasceu`).toBe(false)

      const apagadas = fazer(comRua, { tipo: 'apagarMuralha', id: m.id }).map
      expect(apagadas.cidade?.muralhas, `${semente}: apagada`).toBeUndefined()
      expect(portas(apagadas), `${semente}: portão órfão`).toEqual([])
    }
    expect(fechadas).toBeGreaterThan(60)
    expect(nasceram).toBeGreaterThan(60)
    expect(pecasLonge).toBeGreaterThan(300)
  }, 240_000)

  it('em volta do bairro encostado na borda do mapa: o segundo clique não levanta outra igual', () => {
    const map = comBairro({ ...mapaDeUmBairro(4), cidade: undefined }, [[0, 0.5], [40, 0.5], [40, 36], [0, 36]], 5)
    const [bairro] = map.cidade?.bairros ?? []
    const gesto: GestoDaCidade = { tipo: 'muralhaEmVolta', bairro: bairro.id, medidas: MURALHA_PADRAO }
    const uma = fazer(map, gesto).map
    expect(muralhaEmVoltaDe(bairro.contorno, uma.cidade?.muralhas ?? [])).toBe(doMapa(uma))
    const outra = fazer(uma, gesto)
    expect([outra.map.cidade?.muralhas?.length, portas(outra.map).length, outra.r.avisos.length]).toEqual([1, portas(uma).length, 1])
    // O muro que só corta o bairro não é a volta dele.
    const cortado = fazer(map, { tipo: 'puxarMuralha', traco: [[4, 4], [30, 4], [30, 30], [4, 30], [4, 4]], medidas: MURALHA_PADRAO }).map
    expect(doMapa(cortado).fechada).toBe(true)
    expect(muralhaEmVoltaDe(bairro.contorno, cortado.cidade?.muralhas ?? [])).toBeUndefined()
  })
})
