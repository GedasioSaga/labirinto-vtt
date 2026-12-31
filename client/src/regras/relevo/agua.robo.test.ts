import { describe, expect, it } from 'vitest'
import { quedasDosRios } from '../../lib/agua/cachoeiraNoRelevo'
import { CORES_DA_AGUA } from '../../lib/agua/dados'
import { curvaGuardada } from '../../lib/agua/forma'
import { VIVA_DE_FABRICA } from '../../lib/agua/viva'
import { createEmptyMap } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { relevoInteiro } from '../../lib/nevoa/relevoParaJogador'
import type { MapData } from '../../types/map'
import { medidaDaMalha } from '../caverna/malha'
import { sorte, type Ponto } from '../cidade/contas'
import { CENAS_PRONTAS, comACenaPronta } from './cenasProntas'
import { apagarForma, porLago, porMontanha, porPenhasco, porRio, type CenaDoRelevo, type FeitoNoRelevo } from './gestos'
import { malhaDoPiso, type MalhaDoRelevo } from './malha'
import { alturasDoAndar, cenaDoRelevo, comOGestoNoRelevo } from './noMapa'
import { malhaVista } from './vista'

/** O robô da água do relevo: cada semente com montanha, penhasco, um rio de ponta a ponta e um lago. */
const SEMENTES = 40
const GRID = 64
const [LARGURA, ALTURA] = [64, 48]
const cara = { cor: CORES_DA_AGUA[0].cor, corPronta: CORES_DA_AGUA[0].id, ...VIVA_DE_FABRICA }
const fazer = (map: MapData, ...gestos: ((c: CenaDoRelevo) => FeitoNoRelevo)[]): MapData => gestos.reduce((m, g) => comOGestoNoRelevo(m, 0, g(cenaDoRelevo(m, 0))).map, map)
const malhaDe = (map: MapData): MalhaDoRelevo => {
  const { piso, medida } = cenaDoRelevo(map, 0)
  return malhaDoPiso(piso, medida)
}

function terreno(semente: number): MapData {
  const s = (n: number): number => sorte(semente, n)
  return fazer(createEmptyMap('agua', 'Água', LARGURA, ALTURA, GRID),
    (c) => porMontanha(c, { x: 24 + s(1) * 10, y: 20 + s(2) * 8, raio: 9 + s(3) * 9, altura: 2 + Math.floor(s(4) * 14), andares: 1 + Math.floor(s(5) * 4), irregular: s(6), beira: (['rochosa', 'aPique', 'emDegraus'] as const)[semente % 3], escadas: semente % 2 === 0, semente }),
    (c) => porPenhasco(c, [[52 + s(7) * 4, -1], [50, 14], [54, 30], [50 + s(8) * 6, 49]], { lado: -1, fundo: 10, altura: 1 + Math.floor(s(9) * 8) }))
}

/** Nasce no alto da montanha e corta o penhasco. Metade é puxada de baixo para cima: o rio desce do mesmo jeito. */
function comRio(map: MapData, semente: number): MapData {
  const s = (n: number): number => sorte(semente, n)
  const linha: Ponto[] = [[24 + s(1) * 10, 19 + s(2) * 8], [38, 18 + s(14) * 14], [48, 22 + s(12) * 8], [56, 26], [65, 30 + s(15) * 10]]
  return fazer(map, (c) => porRio(c, semente % 2 === 0 ? linha : linha.reverse(), { largura: 1 + Math.floor(s(16) * 4), agua: { id: 'rio-1', cara } }))
}

const doRio = (map: MapData): readonly number[] => {
  const rio = map.aguas?.find((a) => a.id === 'rio-1')
  return rio === undefined ? [] : curvaGuardada(rio, GRID)
}
const celulaPx = (M: MalhaDoRelevo, x: number, y: number): number => {
  const [i, j] = [Math.floor((x * 2) / GRID), Math.floor((y * 2) / GRID)]
  return i < 0 || j < 0 || i >= M.L || j >= M.A ? -1 : j * M.L + i
}

describe('o rio e o lago do relevo', () => {
  it(`${SEMENTES} sorteios: o rio só desce, uma cortina por degrau, nenhuma água encostada num buraco, e a jogadora vê as mesmas quedas`, () => {
    let quedasAoTodo = 0
    for (let semente = 1; semente <= SEMENTES; semente += 1) {
      const seco = terreno(semente)
      const map = comRio(seco, semente)
      const M = malhaDe(map)
      const xy = doRio(map)
      const niveis: number[] = []
      for (let k = 0; k < xy.length; k += 2) {
        const q = celulaPx(M, xy[k], xy[k + 1])
        if (q < 0) continue
        expect(M.agua[q], `semente ${semente}: há água no meio do rio`).toBe(1)
        niveis.push(M.H[q])
      }
      expect(niveis.length).toBeGreaterThan(60)
      expect(niveis.every((n, k) => k === 0 || n <= niveis[k - 1]), `semente ${semente}: o nível nunca sobe`).toBe(true)

      const aguas = map.aguas ?? []
      const quedas = quedasDosRios(M, GRID, GRID, aguas)
      quedasAoTodo += quedas.length
      const degraus = niveis.filter((n, k) => k > 0 && n < niveis[k - 1]).length
      expect(quedas.length, `semente ${semente}: cortinas`).toBeLessThanOrEqual(degraus)
      expect(quedas.length > 0, `semente ${semente}: rio que desce tem cachoeira`).toBe(degraus > 0)

      const naQueda = new Uint8Array(M.H.length)
      for (let q = 0; q < M.H.length; q += 1) {
        if (M.agua[q] === 0 || M.face[q] === 0) continue
        for (let j = -4; j <= 4; j += 1) for (let i = -4; i <= 4; i += 1) naQueda[Math.min(M.H.length - 1, Math.max(0, q + j * M.L + i))] = 1
      }
      const buracos: number[] = []
      for (let q = 0; q < M.H.length; q += 1) {
        if (M.agua[q] === 0 || naQueda[q] === 1) continue
        const i = q % M.L
        for (const v of [i > 0 ? q - 1 : q, i < M.L - 1 ? q + 1 : q, q >= M.L ? q - M.L : q, q + M.L < M.H.length ? q + M.L : q]) if (M.agua[v] === 0 && M.H[v] < M.H[q]) buracos.push(q)
      }
      expect(buracos, `semente ${semente}: água encostada num buraco`).toEqual([])

      const { relevo } = relevoInteiro(map)
      if (relevo === undefined) throw new Error('a jogadora devia conhecer o relevo')
      expect(quedasDosRios(malhaVista(relevo.blocos, relevo.cara, medidaDaMalha(map, GRID)), GRID, GRID, aguas), `semente ${semente}: as quedas dela`).toEqual(quedas)

      const volta = deserializeMap(serializeMap(map))
      expect([volta.alturas, volta.aguas], `semente ${semente}: ida e volta do arquivo`).toEqual([map.alturas, map.aguas])

      // Sem o rio, o relevo é o de antes, célula por célula.
      const formaDoRio = alturasDoAndar(map, 0)?.formas.find((f) => f.tipo === 'rio')
      const semRio = fazer(map, (c) => apagarForma(c, formaDoRio?.id ?? ''))
      expect(semRio.aguas).toBeUndefined()
      const [a, b] = [malhaDe(semRio), malhaDe(seco)]
      expect([a.H, a.Z, a.face, a.agua]).toEqual([b.H, b.Z, b.face, b.agua])
    }
    expect(quedasAoTodo).toBeGreaterThan(SEMENTES)
  }, 40_000)

  it('o lago fica no andar dele, e as cenas prontas saem inteiras', () => {
    const topo = fazer(createEmptyMap('lago', 'Lago', 40, 40, GRID), (c) => porMontanha(c, { x: 20, y: 20, raio: 12, altura: 8, andares: 1, irregular: 0.3, escadas: false, semente: 3 }), (c) => porLago(c, [[20, 20], [34, 20]], { tamanho: 6, agua: { id: 'lago-1', cara } }))
    const M = malhaDe(topo)
    const molhadas = [...M.agua.keys()].filter((q) => M.agua[q] === 1)
    expect(topo.aguas?.map((a) => [a.id, a.tipo, a.reto])).toEqual([['lago-1', 'lago', true]])
    expect(molhadas.length).toBeGreaterThan(60)
    expect(molhadas.every((q) => M.H[q] === 8 && M.face[q] === 0)).toBe(true)

    for (const cena of CENAS_PRONTAS) {
      const { map, avisos } = comACenaPronta(createEmptyMap('cena', 'Cena', 40, 30, GRID), 0, cena)
      expect(avisos.filter((a) => !/^Rio com/.test(a) && a !== cena.recado), cena.nome).toEqual([])
      expect(map.props.length, cena.nome).toBe(cena.objetos?.length ?? 0)
      const formas = alturasDoAndar(map, 0)?.formas ?? []
      const comAgua = formas.filter((f) => f.tipo === 'rio' || f.tipo === 'lago')
      expect(comAgua.length, cena.nome).toBe(map.aguas?.length ?? 0)
      if (cena.id !== 'penhascos') expect(comAgua.length, cena.nome).toBeGreaterThan(0)
    }
    expect(CENAS_PRONTAS.map((c) => c.id)).toEqual(['penhascos', 'desfiladeiro', 'acampamento'])

    // Uma casa só de paredes no meio do topo: nenhum móvel entra nela nem atravessa a parede dela.
    const acampamento = CENAS_PRONTAS[2]
    const [x0, y0, x1, y1] = [51, 32, 60, 36].map((v) => v * GRID)
    const cantos = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
    const comCasa: MapData = { ...createEmptyMap('casa', 'Casa', 94, 74, GRID), walls: cantos.map(([x, y], k) => ({ id: `p${k}`, x1: x, y1: y, x2: cantos[(k + 1) % 4][0], y2: cantos[(k + 1) % 4][1], blocksLight: true, blocksMove: true, door: null })) }
    const { map: comOAcampamento, avisos } = comACenaPronta(comCasa, 0, acampamento)
    const naCasa = comOAcampamento.props.filter((p) => p.x + p.width / 2 > x0 && p.x - p.width / 2 < x1 && p.y + p.height / 2 > y0 && p.y - p.height / 2 < y1)
    expect(naCasa.map((p) => p.mobilia)).toEqual([])
    expect(comOAcampamento.props.length).toBeGreaterThan(2)
    expect(avisos.some((a) => /objetos da cena não acharam lugar livre/.test(a))).toBe(true)
  })
})
