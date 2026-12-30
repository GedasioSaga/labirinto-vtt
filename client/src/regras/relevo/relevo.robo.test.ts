import { describe, expect, it } from 'vitest'
import { moveCrossesWall } from '../../lib/collision'
import { createEmptyMap, setTokenPosition } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { hasLineOfSight } from '../../lib/linhaDeVisao'
import { relevoInteiro } from '../../lib/nevoa/relevoParaJogador'
import { visionSegments } from '../../lib/visibility'
import { relevoParaPintar } from '../../texturas/relevo/daMalha'
import { LADO_DO_AZULEJO, ladoEmQuadrados } from '../../texturas/relevo/medidas'
import { criarPintor } from '../../texturas/relevo/pintor'
import type { MapData, Region, RegionPoint, Token, Wall } from '../../types/map'
import { medidaDaMalha } from '../caverna/malha'
import { reservasDoMapa } from '../caverna/reservas'
import { sorte, type Ponto } from '../cidade/contas'
import { paredesDoChaoParaAFicha } from '../movimento/paredes'
import { alturaDaFichaNoMapa, alturaNoPonto, oQueHaNoPasso } from './altura'
import { CENAS_PRONTAS, comACenaPronta } from './cenasProntas'
import { chaoNoPonto, relevoDoAndar } from './dePe'
import { montanhaDe, passarPincel, porMontanha, porPenhasco, type CenaDoRelevo, type FeitoNoRelevo } from './gestos'
import type { MalhaDoRelevo } from './malha'
import { CARA_PADRAO } from './medidas'
import { alturasDoAndar, cenaDoRelevo, comOGestoNoRelevo } from './noMapa'
import { malhaVista } from './vista'

/** O robô do relevo: cada semente com montanha, penhasco e pincelada, e as contas que a mesa usa. */
const SEMENTES = 60
const GRID = 64
const [LARGURA, ALTURA] = [64, 48]
const vazio = (): MapData => createEmptyMap('relevo', 'Relevo', LARGURA, ALTURA, GRID)
const px = ([x, y]: Ponto): RegionPoint => ({ x: x * GRID, y: y * GRID })
const ficha = (id: string, p: Ponto): Token => ({ id, characterId: null, name: id, ...px(p), size: 1, image: null })
const fazer = (map: MapData, ...gestos: ((c: CenaDoRelevo) => FeitoNoRelevo)[]): MapData => gestos.reduce((m, g) => comOGestoNoRelevo(m, 0, g(cenaDoRelevo(m, 0))).map, map)

/** Quantos pontos de rocha, cheia, o pintor põe na caixa (em quadrados), a 32 pontos por quadrado. */
function pedraPintada(map: MapData, malha: MalhaDoRelevo, [x0, y0, x1, y1]: readonly [number, number, number, number]): number {
  const pintor = criarPintor()
  const { sombra, beiraClara, nevoa } = CARA_PADRAO
  pintor.trocarCena(relevoParaPintar(malha, { grade: GRID, base: undefined, cara: { sombra, beiraClara, mato: 0, nevoa }, nevoaDe: 0, reservas: reservasDoMapa(map, 0, GRID, medidaDaMalha(map, GRID)), chaoPintado: () => 1 }), null)
  const lado = ladoEmQuadrados(1)
  let pontos = 0
  for (let j = Math.floor(y0 / lado); j * lado < y1; j += 1) {
    for (let i = Math.floor(x0 / lado); i * lado < x1; i += 1) {
      const { pedra } = pintor.pintarAzulejo(1, i, j)
      for (let o = 0; pedra !== null && o < LADO_DO_AZULEJO ** 2; o += 1) {
        const [x, y] = [i * lado + ((o % LADO_DO_AZULEJO) * lado) / LADO_DO_AZULEJO, j * lado + (Math.floor(o / LADO_DO_AZULEJO) * lado) / LADO_DO_AZULEJO]
        if (x >= x0 && x < x1 && y >= y0 && y < y1 && pedra[o * 4 + 3] > 250) pontos += 1
      }
    }
  }
  return pontos
}

const BEIRAS = ['rochosa', 'aPique', 'emDegraus'] as const

function daSemente(semente: number, escadas: boolean): MapData {
  const s = (n: number): number => sorte(semente, n)
  return fazer(vazio(),
    (c) => porMontanha(c, { x: 26 + s(1) * 6, y: 24 + s(2) * 6, raio: 9 + s(3) * 10, altura: 2 + Math.floor(s(4) * 14), andares: 1 + Math.floor(s(5) * 4), irregular: s(6), beira: BEIRAS[semente % 3], escadas, semente }),
    (c) => porPenhasco(c, [[52 + s(7) * 4, -1], [50, 14], [54, 30], [50 + s(8) * 6, 49]], { lado: -1, fundo: 10, altura: 1 + Math.floor(s(9) * 8), beira: BEIRAS[(semente + 1) % 3] }),
    (c) => passarPincel(c, [[6, 40], [12 + s(10) * 4, 42]], { tamanho: 5, sobe: semente % 2 === 0 ? 2 : -3 }))
}

/** Tudo o que se alcança a pé, de meio em meio de quadrado, com as paredes de quem saiu de `de`. */
function andarATeOFim(map: MapData, de: Ponto): { readonly chegou: Map<string, number>; readonly saltos: string[] } {
  const paredes = paredesDoChaoParaAFicha(map.walls, map, ficha('a', de))
  const porLugar = new Map<string, Wall[]>()
  for (const w of paredes) {
    for (let j = Math.floor(Math.min(w.y1, w.y2) / GRID) - 1; j <= Math.floor(Math.max(w.y1, w.y2) / GRID) + 1; j += 1) {
      for (let i = Math.floor(Math.min(w.x1, w.x2) / GRID) - 1; i <= Math.floor(Math.max(w.x1, w.x2) / GRID) + 1; i += 1) porLugar.set(`${i},${j}`, [...(porLugar.get(`${i},${j}`) ?? []), w])
    }
  }
  const relevo = relevoDoAndar(map, 0)
  // Meio passo cruza a quina de uma escada sem parar nela: conta quem está nela ou encostado.
  const naEscada = ({ x, y }: RegionPoint): boolean => relevo !== undefined && [-1, 0, 1].some((j) => [-1, 0, 1].some((i) => relevo.malha.pass[chaoNoPonto(relevo, { x: x + (i * GRID) / 2, y: y + (j * GRID) / 2 })] > 0))
  const chegou = new Map([[de.join(), alturaNoPonto(map, px(de))]])
  const saltos: string[] = []
  const fila: Ponto[] = [de]
  for (let k = 0; k < fila.length; k += 1) {
    const [x, y] = fila[k]
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const para: Ponto = [x + dx / 2, y + dy / 2]
        if (para[0] < 0 || para[1] < 0 || para[0] >= LARGURA || para[1] >= ALTURA || chegou.has(para.join())) continue
        if ((porLugar.get(`${Math.floor(x)},${Math.floor(y)}`) ?? []).some((w) => moveCrossesWall(px([x, y]), px(para), w))) continue
        const [antes, depois] = [chegou.get([x, y].join()) ?? 0, alturaNoPonto(map, px(para))]
        // Meio passo na diagonal pela escada sobe 0,7, e a quina da célula conta como a vizinha: perto do topo dá para sair dela de lado.
        if (Math.abs(antes - depois) > 2 || (Math.abs(antes - depois) > 0.7 && !naEscada(px([x, y])) && !naEscada(px(para)))) saltos.push(`${x},${y} (${antes}) a ${para.join()} (${depois})`)
        chegou.set(para.join(), depois)
        fila.push(para)
      }
    }
  }
  return { chegou, saltos }
}

/** O chão logo antes do primeiro degrau. */
function aoPeDe({ a, b }: { readonly a: Ponto; readonly b: Ponto }): Ponto {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1])
  return [a[0] - ((b[0] - a[0]) / l) * 0.7, a[1] - ((b[1] - a[1]) / l) * 0.7]
}

describe(`o relevo em ${SEMENTES} sementes`, () => {
  it('ninguém muda de andar fora da escada, e a escada da montanha leva a cada andar que coube', () => {
    for (let semente = 1; semente <= SEMENTES; semente += 1) {
      const liso = andarATeOFim(daSemente(semente, false), [2.5, 2.5])
      expect(liso.saltos, `semente ${semente}, sem escada`).toEqual([])
      expect([...new Set(liso.chegou.values())], `semente ${semente}, sem escada`).toEqual([0])
      const map = daSemente(semente, true)
      const lances = relevoDoAndar(map, 0)?.malha.passagens ?? []
      const { chegou, saltos } = andarATeOFim(map, lances.length === 0 ? [2.5, 2.5] : aoPeDe(lances[0]))
      expect(saltos, `semente ${semente}, com escada`).toEqual([])
      // Cada escada que a montanha achou leva mesmo ao andar dela, pela ordem.
      const andares = new Set(chegou.values())
      let ate = 0
      for (const lance of [...lances].sort((a, b) => a.za - b.za)) if (lance.za === ate) {
        expect(andares.has(lance.zb), `semente ${semente}: o andar ${lance.zb}`).toBe(true)
        ate = lance.zb
      }
      if (semente % 20 === 0) expect(deserializeMap(serializeMap(map)).alturas).toEqual(map.alturas)
    }
  }, 240_000)

  it('a cena pronta cabe inteira; por cima e por baixo da ponte não se encontram; de baixo só se vê a parede, do alto se vê tudo', () => {
    const { map, avisos } = comACenaPronta(createEmptyMap('cena', 'Cena', 40, 30, GRID), 0, CENAS_PRONTAS[0])
    expect(avisos).toEqual([])
    expect([map.width, map.height]).toEqual([72, 54])
    const ponte = relevoDoAndar(map, 0)?.malha.pontes[0]
    if (ponte === undefined) throw new Error('a cena tem uma ponte')
    const [dx, dy] = [ponte.b[0] - ponte.a[0], ponte.b[1] - ponte.a[1]]
    const meio: Ponto = [Math.floor(ponte.a[0] + dx / 2) + 0.5, Math.floor(ponte.a[1] + dy / 2) + 0.5]
    const comEles: MapData = { ...map, tokens: [ficha('alto', [ponte.a[0] - 1, ponte.a[1] + 0.2]), ficha('baixo', [meio[0], meio[1] + 5])] }
    const encontro = px(meio)
    const andou = setTokenPosition(setTokenPosition(comEles, 'alto', encontro.x, encontro.y), 'baixo', encontro.x, encontro.y)
    const [alto, baixo] = andou.tokens
    expect(alto.naPonte).toBe(ponte.id)
    expect(baixo.naPonte).toBeUndefined()
    expect(alturaDaFichaNoMapa(andou, alto)).toBeCloseTo(ponte.za, 0)
    expect(alturaDaFichaNoMapa(andou, baixo)).toBe(0)
    const livre = (t: Token, para: Ponto): boolean => !paredesDoChaoParaAFicha(andou.walls, andou, t).some((w) => moveCrossesWall(t, px(para), w))
    // Quem está em cima só sai pelas pontas; quem está embaixo atravessa de lado e não sobe.
    expect([livre(alto, [ponte.b[0] + 1, ponte.b[1]]), livre(alto, [meio[0], meio[1] + 4])]).toEqual([true, false])
    expect([livre(baixo, [ponte.b[0] + 1, ponte.b[1]]), livre(baixo, [meio[0], meio[1] + 4])]).toEqual([false, true])

    const obstaculos = visionSegments(map)
    const [noVale, noAlto] = [px([37.5, 31.5]), px([18.5, 25.5])]
    expect(hasLineOfSight(noVale, noAlto, obstaculos)).toBe(false)
    expect(hasLineOfSight(noAlto, noVale, obstaculos)).toBe(true)
    // Empurrado da beira, cai no chão do vale; contra a parede, bate.
    const beira = { ...ficha('b', [24.5, 20.5]) }
    const passo = oQueHaNoPasso(map, beira, px([27.5, 20.5]))
    expect(passo).toMatchObject({ cai: 6 })
    // O degrau de 1 segura quem vem de baixo e derruba quem vem de cima, sem escada no meio.
    const degrau = fazer(vazio(), (c) => passarPincel(c, [[10, 10], [20, 10]], { tamanho: 8, sobe: 1 }))
    expect(oQueHaNoPasso(degrau, ficha('c', [15.5, 13.5]), px([15.5, 14.5]))).toMatchObject({ cai: 1 })
    expect(oQueHaNoPasso(degrau, ficha('c', [15.5, 14.5]), px([15.5, 13.5]))).toBe('sobe')
  })

  it('a sala cortada pela beira sobe inteira, a ficha sai da pedra, e o mapa sem relevo fica como era', () => {
    const sala: Region = { id: 'sala', points: ([[20, 20], [28, 20], [28, 26], [20, 26]] satisfies Ponto[]).map(px), tag: 'Sala', fillColor: '#888888', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Sala' } }
    const antes: MapData = { ...vazio(), regions: [sala], tokens: [ficha('a', [24.5, 30.5])] }
    const map = fazer(antes, (c) => porPenhasco(c, [[4, 24], [44, 24]], { lado: 1, fundo: 12, altura: 6 }), (c) => porPenhasco(c, [[4, 31], [44, 31]], { lado: -1, fundo: 8, altura: 4 }))
    const cantos: Ponto[] = [[20.5, 20.5], [27.5, 20.5], [20.5, 25.5], [27.5, 25.5]]
    expect(cantos.map((p) => alturaNoPonto(map, px(p)))).toEqual([6, 6, 6, 6])
    const relevo = relevoDoAndar(map, 0)
    expect(relevo !== undefined && chaoNoPonto(relevo, map.tokens[0]) >= 0).toBe(true)
    expect(alturasDoAndar(map, 0)?.formas).toHaveLength(2)
    // Sem relevo, as paredes são a MESMA lista: o mapa antigo, com Barranco ou sem, não muda em nada.
    expect(visionSegments(antes)).toEqual(visionSegments({ ...antes, alturas: undefined }))
    expect(montanhaDe({ x: 1, y: 1, raio: 90, semente: 1 }).raio).toBe(40)
  })

  it('dentro da Sala o relevo é como no chão; só a Sala que a beira corta sobe, com o recado, e a vizinha fica onde estava', () => {
    const sala = (id: string, name: string, x0: number, y0: number, x1: number, y1: number): Region => ({ id, points: ([[x0, y0], [x1, y0], [x1, y1], [x0, y1]] satisfies Ponto[]).map(px), tag: 'Sala', fillColor: '#888888', fillPattern: 'solid', data: {}, room: { shape: 'rect', name } })
    const alturas = (map: MapData, ...lugares: Ponto[]): number[] => lugares.map((p) => alturaNoPonto(map, px(p)))
    const pico = (map: MapData): number => Math.max(...(relevoDoAndar(map, 0)?.malha.H ?? []))
    for (const [x0, y0, x1, y1] of [[10, 8, 50, 40], [22, 17, 38, 31]]) {
      const gruta: MapData = { ...vazio(), regions: [sala('gruta', 'Gruta', x0, y0, x1, y1)] }
      const { map, avisos } = comOGestoNoRelevo(gruta, 0, porMontanha(cenaDoRelevo(gruta, 0), { x: 30, y: 24, raio: 6, altura: 4, andares: 1, irregular: 0, escadas: false, semente: 3 }))
      expect([pico(map), ...alturas(map, [x0 + 0.5, y0 + 0.5], [x1 - 0.5, y1 - 0.5]), avisos]).toEqual([4, 0, 0, []])
    }

    // Com as paredes que toda Sala tem, e uma delas dividida pelas duas. Só de paredes, sem Sala, o cômodo também sobe sozinho.
    const regions = [sala('cozinha', 'Cozinha', 20, 20, 28, 26), sala('despensa', 'Despensa', 20, 26, 28, 32)]
    const walls = regions.flatMap(({ id, points }): Wall[] => points.map((p, i) => ({ id: `${id}${i}`, x1: p.x, y1: p.y, x2: points[(i + 1) % 4].x, y2: points[(i + 1) % 4].y, blocksLight: true, blocksMove: true, door: null, regionId: id })))
    const comOPenhasco = (casa: MapData): ReturnType<typeof comOGestoNoRelevo> => comOGestoNoRelevo(casa, 0, porPenhasco(cenaDoRelevo(casa, 0), [[4, 24], [44, 24]], { lado: 1, fundo: 12, altura: 6 }))
    const soParedes = comOPenhasco({ ...vazio(), walls: walls.map(({ regionId: _daSala, ...w }) => w) })
    expect([...alturas(soParedes.map, [24, 25], [24, 29]), soParedes.avisos]).toEqual([6, 0, ['Um cômodo subiu inteiro para +6: ponha uma escada na porta.']])
    const cortou = comOPenhasco({ ...vazio(), regions, walls })
    expect(cortou.avisos).toEqual(['A Sala Cozinha subiu inteira para +6: ponha uma escada na porta.'])
    const relevo = relevoDoAndar(cortou.map, 0)
    const naDespensa = Array.from({ length: 12 * 8 }, (_, k): Ponto => [20.5 + (k % 8), 26.5 + Math.floor(k / 8) / 2])
    expect(new Set(alturas(cortou.map, ...naDespensa))).toEqual(new Set([0]))
    expect(relevo !== undefined && naDespensa.every((p) => chaoNoPonto(relevo, px(p)) >= 0)).toBe(true)
    // A pedra desenhada para na parede da Despensa como a regra, na tela do mestre e na da jogadora.
    const { relevo: dela } = relevoInteiro(cortou.map)
    const vista = dela === undefined ? undefined : malhaVista(dela.blocos, dela.cara, medidaDaMalha(cortou.map, dela.cara.grade))
    expect([relevo?.malha, vista].map((malha) => (malha === undefined ? null : pedraPintada(cortou.map, malha, [20.05, 26.05, 27.95, 32])))).toEqual([0, 0])
    // O que ele faz dentro dela sobe do chão dela, sem recado de novo, e volta igual do arquivo.
    const comPalco = comOGestoNoRelevo(cortou.map, 0, passarPincel(cenaDoRelevo(cortou.map, 0), [[23, 23], [25, 23]], { tamanho: 2, sobe: 2 }))
    expect([...alturas(comPalco.map, [24, 23], [20.5, 20.5], [27.5, 25.5], [24, 29]), comPalco.avisos]).toEqual([8, 6, 6, 0, []])
    expect(deserializeMap(serializeMap(comPalco.map)).alturas).toEqual(comPalco.map.alturas)
  })
})
