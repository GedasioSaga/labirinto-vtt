import { describe, expect, it } from 'vitest'
import { moveCrossesWall } from '../../lib/collision'
import { createEmptyMap } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { visionSegments } from '../../lib/visibility'
import type { MapData, RegionPoint, Wall } from '../../types/map'
import type { BlocoDaCaverna } from '../../types/mapa/caverna'
import { caixasSeTocam, sorte, type Caixa, type Ponto } from '../cidade/contas'
import { comAsCasasDeParede } from '../cidade/paredes'
import { cavar, encher, encherOResto, porSalao, porTunel, type CenaDaCaverna, type GestoFeito } from './gestos'
import { CHAO, DESCONHECIDA, LADO_DO_BLOCO, ROCHA, celulaEm, gravarBloco, lerBlocos, lugarDoBloco } from './malha'
import { aparenciaNova, cavernaDoPiso, cenaDaCaverna, comOGesto } from './noMapa'
import { rochaNoPonto, trechosDaRocha } from './paredes'
import { ruido } from './ruido'

/** O robô das cavernas: 200 sementes, cada uma com salão, túnel, pincel e rocha devolvida, e as contas que a mesa usa. */
const SEMENTES = 200
const GRID = 64
const [LARGURA, ALTURA] = [60, 48]
const JEITO = { casca: 3, irregular: 1 }
const vazio = (): MapData => createEmptyMap('caverna', 'Caverna', LARGURA, ALTURA, GRID)
const px = ([x, y]: Ponto): RegionPoint => ({ x: x * GRID, y: y * GRID })
const nascer = (semente: number) => ({ grao: semente, aparencia: aparenciaNova() })

const fazer = (map: MapData, semente: number, gesto: (cena: CenaDaCaverna) => GestoFeito): { map: MapData; feito: GestoFeito } => {
  const feito = gesto(cenaDaCaverna(map, 0, JEITO))
  return { map: comOGesto(map, 0, feito, nascer(semente)), feito }
}

const bola = (x: number, y: number, r: number): Ponto[] => Array.from({ length: 24 }, (_, i): Ponto => [x + Math.cos((i / 24) * Math.PI * 2) * r, y + Math.sin((i / 24) * Math.PI * 2) * r])
const caminhoDoTunel = (semente: number): Ponto[] => [[12, 12], [24 + sorte(semente, 1) * 6, 8 + sorte(semente, 2) * 10], [34, 20 + sorte(semente, 3) * 8], [46, 34]]

/** Dois salões ligados por um túnel de 1,5, e uma pincelada que sai de lado. Metade das sementes enche o mapa de rocha antes. */
function daSemente(semente: number): { map: MapData; gestos: ((cena: CenaDaCaverna) => GestoFeito)[] } {
  const gestos = [
    ...(semente % 2 === 0 ? [encherOResto] : []),
    (c: CenaDaCaverna) => porSalao(c, bola(12, 12, 5 + sorte(semente, 4) * 3), semente % 3 === 0 ? 'nenhuma' : semente % 3 === 1 ? 'poucas' : 'muitas', semente),
    (c: CenaDaCaverna) => porSalao(c, bola(46, 34, 5 + sorte(semente, 5) * 4), 'poucas', semente + 1),
    (c: CenaDaCaverna) => porTunel(c, caminhoDoTunel(semente), 1.5),
    (c: CenaDaCaverna) => cavar(c, [[12, 12], [10 + sorte(semente, 6) * 10, 32]], 1 + Math.floor(sorte(semente, 7) * 5)),
    (c: CenaDaCaverna) => encher(c, [[40, 30], [44, 40]], 1.5),
  ]
  let map = vazio()
  for (const gesto of gestos) map = fazer(map, semente, gesto).map
  return { map, gestos }
}

const blocosDe = (map: MapData): readonly BlocoDaCaverna[] => cavernaDoPiso(map, 0)?.blocos ?? []
const caixaDoBloco = (id: string): Caixa => {
  const [c, l] = lugarDoBloco(id) ?? [0, 0]
  return [c * 16, l * 16, c * 16 + 16, l * 16 + 16]
}
const paredes = (map: MapData, de: RegionPoint | null = null): Wall[] => comAsCasasDeParede(map.walls, map, 0, de)
const passa = (de: RegionPoint, ate: RegionPoint, muros: readonly Wall[]): boolean => !muros.some((w) => moveCrossesWall(de, ate, w))
const coordenadas = (w: Wall): string => [w.x1, w.y1, w.x2, w.y2].map((v) => v.toFixed(3)).join(' ')

describe('a caverna em 200 sementes', () => {
  it('o gesto só troca os blocos da caixa dele, repetir não muda nada, e o arquivo volta igual', () => {
    for (let semente = 1; semente <= SEMENTES; semente += 1) {
      let map = vazio()
      for (const gesto of daSemente(semente).gestos) {
        const antes = new Map(blocosDe(map).map((b) => [b.id, b]))
        const { map: depois, feito } = fazer(map, semente, gesto)
        for (const b of blocosDe(depois)) {
          if (feito.caixa === null || !caixasSeTocam(caixaDoBloco(b.id), feito.caixa)) expect(b, `semente ${semente}, bloco ${b.id}`).toBe(antes.get(b.id))
        }
        map = depois
      }
      const caminho = caminhoDoTunel(semente)
      const cavado = fazer(map, semente, (c) => porTunel(c, caminho, 1.5)).map
      expect(fazer(cavado, semente, (c) => porTunel(c, caminho, 1.5)).map, `semente ${semente}: o mesmo túnel de novo`).toBe(cavado)
      if (semente % 20 === 0) expect(deserializeMap(serializeMap(map)).cavernas).toEqual(map.cavernas)
    }
    // A rocha contorna o que já estava no mapa, e o lugar que sobra em volta tem piso: nunca um buraco sem nada.
    const mesa: MapData = { ...vazio(), props: [{ id: 'mesa', src: '', x: 20 * GRID, y: 20 * GRID, width: GRID, height: GRID, linkedMapPath: null }] }
    const cheio = fazer(mesa, 1, encherOResto).map
    expect(cenaDaCaverna(cheio, 0, JEITO).celulas.every((v) => v === ROCHA || v === CHAO), 'sem buraco no mapa cheio').toBe(true)
    expect(rochaNoPonto(cheio, px([20, 20])), 'a mesa fica no chão').toBe(false)
  }, 240_000)

  it('ninguém atravessa a rocha, e o túnel de 1,5 deixa a ficha passar de ponta a ponta', () => {
    const conta = { passos: 0, atravessou: 0, tuneis: 0, tuneisQuePassam: 0 }
    for (let semente = 1; semente <= SEMENTES; semente += 1) {
      const { map } = daSemente(semente)
      const muros = paredes(map)
      let ficha = px([12.25, 14.25])
      for (let n = 0; n < 100; n += 1) {
        const [rumo, longe] = [sorte(semente, n, 1) * Math.PI * 2, (0.3 + sorte(semente, n, 2) ** 2 * 9) * GRID]
        const ate = { x: ficha.x + Math.cos(rumo) * longe, y: ficha.y + Math.sin(rumo) * longe }
        if (!passa(ficha, ate, rochaNoPonto(map, ficha) ? paredes(map, ficha) : muros)) continue
        const partiuDeFora = !rochaNoPonto(map, ficha)
        for (let t = 0.05; t <= 1 && partiuDeFora; t += 0.05) if (rochaNoPonto(map, { x: ficha.x + (ate.x - ficha.x) * t, y: ficha.y + (ate.y - ficha.y) * t })) conta.atravessou += 1
        ficha = ate
        conta.passos += 1
      }
      if (semente > 40) continue
      // Do meio de um salão ao outro, sem nada devolvido no caminho: a curva que o próprio túnel seguiu.
      let soTunel = fazer(vazio(), semente, encherOResto).map
      soTunel = fazer(soTunel, semente, (c) => porTunel(c, caminhoDoTunel(semente), 1.5)).map
      const cena = cenaDaCaverna(soTunel, 0, JEITO)
      const aberta = (x: number, y: number): boolean => cena.celulas[Math.floor(y * 2) * cena.L + Math.floor(x * 2)] === CHAO
      conta.tuneis += 1
      if (chega(soTunel, [12, 12], [46, 34], aberta)) conta.tuneisQuePassam += 1
    }
    expect(conta.passos).toBeGreaterThan(SEMENTES * 20)
    expect({ atravessou: conta.atravessou, tuneisQuePassam: conta.tuneisQuePassam }).toEqual({ atravessou: 0, tuneisQuePassam: 40 })
  }, 240_000)

  it('a beira que ela monta com o que conhece é a do mestre, e o outro lado da parede fina não muda o lado de cá', () => {
    let comparados = 0
    for (let semente = 1; semente <= SEMENTES; semente += 1) {
      const { map } = daSemente(semente)
      const leitura = lerBlocos(blocosDe(map))
      const [cx, cy, raio] = [12 + sorte(semente, 8) * 30, 12 + sorte(semente, 9) * 20, 7]
      const sabe = (i: number, j: number): boolean => Math.hypot(i / 2 - cx, j / 2 - cy) < raio
      const vista = leitura.lista.map((b) => {
        const [c, l] = lugarDoBloco(b.id) ?? [0, 0]
        const celulas = Uint8Array.from({ length: LADO_DO_BLOCO ** 2 }, (_, q) => {
          const [i, j] = [c * LADO_DO_BLOCO + (q % LADO_DO_BLOCO), l * LADO_DO_BLOCO + Math.floor(q / LADO_DO_BLOCO)]
          return sabe(i, j) ? celulaEm(leitura, i, j) : DESCONHECIDA
        })
        return gravarBloco(b.id, celulas)
      })
      const doMestre = new Map(trechosDaRocha(map).map((w) => [w.id, w]))
      const dela = trechosDaRocha({ cavernaVista: vista, caraDaCaverna: { grade: GRID, grao: 1, aparencia: aparenciaNova() } })
      for (const w of dela) {
        // Os trechos com tudo em volta à vista: na ponta do que ela conhece, a linha para.
        if (Math.hypot(w.x1 / GRID - cx, w.y1 / GRID - cy) > raio - 3.2) continue
        const igual = doMestre.get(w.id)
        comparados += 1
        expect(igual === undefined ? 'não existe no mestre' : coordenadas(igual), `semente ${semente}, ${w.id}`).toBe(coordenadas(w))
      }
      // Um salão secreto a 1 quadrado de rocha do salão dela.
      const lado = fazer(fazer(vazio(), semente, encherOResto).map, semente, (c) => cavar({ ...c, irregular: 0 }, [[8, 24], [30, 24]], 4)).map
      const comSegredo = fazer(lado, semente, (c) => cavar({ ...c, irregular: 0 }, [[8, 29 + ruido(semente, 3) * 0.1], [30, 29]], 4)).map
      const deCa = (m: MapData): string[] => trechosDaRocha(m).filter((w) => Math.max(w.y1, w.y2) < 26.6 * GRID).map((w) => `${w.id} ${coordenadas(w)}`).sort()
      expect(deCa(comSegredo), `semente ${semente}: o lado de cá`).toEqual(deCa(lado))
    }
    expect(comparados).toBeGreaterThan(SEMENTES * 10)
  }, 240_000)

  it('a Sala posta depois fica sem rocha dentro, tirada a Sala a rocha volta, e a rocha tapa o olhar', () => {
    for (let semente = 1; semente <= SEMENTES; semente += 1) {
      const { map } = daSemente(semente)
      const [x, y, w, h] = [8 + Math.floor(sorte(semente, 10) * 36), 6 + Math.floor(sorte(semente, 11) * 26), 4 + Math.floor(sorte(semente, 12) * 5), 4 + Math.floor(sorte(semente, 13) * 5)]
      const pontos = ([[x, y], [x + w, y], [x + w, y + h], [x, y + h]] satisfies Ponto[]).map(px)
      const comSala: MapData = { ...map, regions: [{ id: 'sala', points: pontos, tag: 'Sala', fillColor: '#888888', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Sala' } }] }
      for (let k = 0; k < 12; k += 1) {
        const p = px([x + 0.1 + sorte(semente, k, 14) * (w - 0.2), y + 0.1 + sorte(semente, k, 15) * (h - 0.2)])
        expect(rochaNoPonto(comSala, p), `semente ${semente}`).toBe(false)
      }
      const dentro = (v: number, a: number, b: number): boolean => v > a * GRID + 0.01 && v < b * GRID - 0.01
      expect(trechosDaRocha(comSala).filter((t) => dentro((t.x1 + t.x2) / 2, x, x + w) && dentro((t.y1 + t.y2) / 2, y, y + h)), `semente ${semente}: nenhum trecho dentro`).toEqual([])
      expect(trechosDaRocha({ ...comSala, regions: [] }).map(coordenadas)).toEqual(trechosDaRocha(map).map(coordenadas))
      expect(visionSegments(map).length).toBe(trechosDaRocha(map).length)
    }
    // Nem o gesto escreve debaixo da Sala.
    const comSala: MapData = { ...vazio(), regions: [{ id: 's', points: ([[20, 20], [26, 20], [26, 26], [20, 26]] satisfies Ponto[]).map(px), tag: 'Sala', fillColor: '#888888', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Sala' } }] }
    const cavado = fazer(fazer(comSala, 1, encherOResto).map, 1, (c) => cavar(c, [[10, 23], [36, 23]], 3)).map
    const leitura = lerBlocos(blocosDe(cavado))
    expect([celulaEm(leitura, 46, 46) === CHAO, celulaEm(leitura, 46, 46) === ROCHA, celulaEm(leitura, 30, 46) === CHAO, celulaEm(leitura, 30, 20) === ROCHA]).toEqual([false, false, true, true])
  }, 240_000)
})

/** Dá para ir de um ponto a outro em passos de meio quadrado, sem cruzar a beira? */
function chega(map: MapData, de: Ponto, ate: Ponto, aberta: (x: number, y: number) => boolean): boolean {
  const muros = paredes(map)
  const perto = new Map<string, Wall[]>()
  for (const w of muros) {
    for (let a = Math.floor(Math.min(w.x1, w.x2) / GRID) - 1; a <= Math.max(w.x1, w.x2) / GRID + 1; a += 1) {
      for (let b = Math.floor(Math.min(w.y1, w.y2) / GRID) - 1; b <= Math.max(w.y1, w.y2) / GRID + 1; b += 1) perto.set(`${a},${b}`, [...(perto.get(`${a},${b}`) ?? []), w])
    }
  }
  const vistos = new Set([`${de[0]},${de[1]}`])
  const fila: Ponto[] = [de]
  for (let k = 0; k < fila.length; k += 1) {
    const [x, y] = fila[k]
    if (Math.hypot(x - ate[0], y - ate[1]) < 1) return true
    for (const [dx, dy] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) {
      const v: Ponto = [x + dx, y + dy]
      if (vistos.has(`${v[0]},${v[1]}`) || !aberta(v[0], v[1])) continue
      if (!passa(px([x, y]), px(v), perto.get(`${Math.floor(x)},${Math.floor(y)}`) ?? [])) continue
      vistos.add(`${v[0]},${v[1]}`)
      fila.push(v)
    }
  }
  return false
}
