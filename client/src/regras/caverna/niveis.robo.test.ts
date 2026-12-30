import { describe, expect, it } from 'vitest'
import { moveCrossesWall } from '../../lib/collision'
import { hasLineOfSight } from '../../lib/linhaDeVisao'
import { createEmptyMap, setTokenPosition } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { visionSegments } from '../../lib/visibility'
import type { MapData, RegionPoint, Token, Wall } from '../../types/map'
import type { TipoDeLigacao } from '../../types/mapa/caverna'
import { sorte, type Ponto } from '../cidade/contas'
import { paredesDoChaoParaAFicha } from '../movimento/paredes'
import { alturaDaFichaNoMapa, oQueHaNoPasso, ponteDepoisDoPasso } from '../relevo/altura'
import { chaoNoPonto, relevoDoAndar, relevosDoMapa } from '../relevo/dePe'
import { LIGACOES } from './apoio'
import { cavar, encher, encherOResto, porSalao, porTunel, tirar, type CenaDaCaverna, type GestoFeito } from './gestos'
import { ligacoesDoPiso, porLigacao, semApoio } from './ligacoes'
import { ABISMO, ALTO, CHAO, FUNDO_DA_CAVERNA, MAIS_ALTO, ROCHA } from './malha'
import { porNivel } from './niveis'
import { aparenciaNova, celulaDoMapa, cenaDaCaverna, gestoNoMapa } from './noMapa'
import { rochaNoPonto } from './paredes'

/** O robô dos níveis: salões com alto, fundo e abismo, pontes e escadas entre eles, e as contas que a mesa usa. */
const SEMENTES = 40
const GRID = 64
const [LARGURA, ALTURA] = [52, 40]
const JEITO = { casca: 3, irregular: 1 }
const vazio = (): MapData => createEmptyMap('niveis', 'Níveis', LARGURA, ALTURA, GRID)
const px = ([x, y]: Ponto): RegionPoint => ({ x: x * GRID, y: y * GRID })
const ficha = (id: string, p: Ponto): Token => ({ id, characterId: null, name: id, ...px(p), size: 1, image: null })
const fazer = (map: MapData, gesto: (cena: CenaDaCaverna) => GestoFeito): MapData => gestoNoMapa(map, 0, gesto(cenaDaCaverna(map, 0, JEITO)), { grao: 7, aparencia: aparenciaNova() }).map
const bola = (x: number, y: number, r: number): Ponto[] => Array.from({ length: 24 }, (_, i): Ponto => [x + Math.cos((i / 24) * Math.PI * 2) * r, y + Math.sin((i / 24) * Math.PI * 2) * r])
const ligar = (map: MapData, que: TipoDeLigacao, a: Ponto, b: Ponto): MapData => {
  const r = porLigacao(map, 0, { que, largura: LIGACOES[que].largura }, a, b)
  return 'map' in r ? r.map : map
}

function daSemente(semente: number, comLigacoes: boolean): MapData {
  const s = (n: number): number => sorte(semente, n)
  let map = [
    encherOResto,
    (c: CenaDaCaverna) => porSalao(c, bola(16, 19, 11 + s(1) * 3), semente % 2 === 0 ? 'poucas' : 'nenhuma', semente),
    (c: CenaDaCaverna) => porSalao(c, bola(41, 27, 8), 'nenhuma', semente),
    (c: CenaDaCaverna) => porTunel(c, [[16, 19], [28, 17 + s(2) * 6], [41, 27]], 2.5),
    (c: CenaDaCaverna) => porNivel(c, [[6 + s(3) * 5, 9], [14 + s(4) * 8, 13]], 5, ALTO, false),
    (c: CenaDaCaverna) => porNivel(c, [[8 + s(5) * 6, 10]], 3.5, MAIS_ALTO, false),
    (c: CenaDaCaverna) => porNivel(c, [[8, 24 + s(6) * 4], [14, 29]], 4, FUNDO_DA_CAVERNA, false),
    (c: CenaDaCaverna) => porNivel(c, [[18 + s(7) * 4, 8], [20 + s(8) * 3, 20], [17, 34]], 2.5 + s(9) * 2, ABISMO, false),
    (c: CenaDaCaverna) => porNivel(c, [[44, 20], [38 + s(10) * 4, 34]], 3, semente % 3 === 0 ? ABISMO : ALTO, true),
  ].reduce(fazer, vazio())
  if (!comLigacoes) return map
  const tipos: readonly TipoDeLigacao[] = ['tabua', 'madeira', 'pedra', 'corda', 'escada', 'rampa']
  for (let n = 0; n < 40; n += 1) {
    const [x, y, rumo, longe] = [6 + sorte(semente, n, 1) * 42, 6 + sorte(semente, n, 2) * 28, sorte(semente, n, 3) * Math.PI * 2, 2 + sorte(semente, n, 4) * 8]
    map = ligar(map, tipos[n % 6], [x, y], [x + Math.cos(rumo) * longe, y + Math.sin(rumo) * longe])
  }
  return map
}

const vizinhas = new WeakMap<readonly Wall[], Map<string, Wall[]>>()
function perto(paredes: readonly Wall[], [x, y]: Ponto): readonly Wall[] {
  let porLugar = vizinhas.get(paredes)
  if (porLugar === undefined) {
    vizinhas.set(paredes, (porLugar = new Map()))
    for (const w of paredes) {
      for (let j = Math.floor(Math.min(w.y1, w.y2) / GRID) - 1; j <= Math.floor(Math.max(w.y1, w.y2) / GRID) + 1; j += 1) {
        for (let i = Math.floor(Math.min(w.x1, w.x2) / GRID) - 1; i <= Math.floor(Math.max(w.x1, w.x2) / GRID) + 1; i += 1) {
          const lista = porLugar.get(`${i},${j}`)
          if (lista === undefined) porLugar.set(`${i},${j}`, [w])
          else lista.push(w)
        }
      }
    }
  }
  return porLugar.get(`${Math.floor(x)},${Math.floor(y)}`) ?? []
}

/** Tudo o que se alcança a pé, de meio em meio de quadrado, por cima e por baixo das pontes. */
function andarATeOFim(map: MapData, de: Ponto): { readonly niveis: ReadonlySet<number>; readonly erros: string[]; readonly passos: number } {
  const r = relevoDoAndar(map, 0)
  const naPassagem = ({ x, y }: RegionPoint): boolean => r !== undefined && [-1, 0, 1].some((j) => [-1, 0, 1].some((i) => r.malha.pass[chaoNoPonto(r, { x: x + (i * GRID) / 2, y: y + (j * GRID) / 2 })] > 0))
  const niveis = new Set<number>()
  const erros: string[] = []
  const vistos = new Set([`${de.join()}|`])
  const fila: { readonly p: Ponto; readonly naPonte?: string }[] = [{ p: de }]
  for (let k = 0; k < fila.length; k += 1) {
    const { p, naPonte } = fila[k]
    const eu = { ...ficha('a', p), ...(naPonte === undefined ? {} : { naPonte }) }
    const paredes = perto(paredesDoChaoParaAFicha(map.walls, map, eu), p)
    const altura = alturaDaFichaNoMapa(map, eu)
    // Rente à parede a célula já é de rocha: quem diz que ele está fora dela é a linha.
    if (naPonte === undefined && celulaDoMapa(map, 0, eu) !== ROCHA) niveis.add(celulaDoMapa(map, 0, eu))
    for (const [dx, dy] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5], [0.5, 0.5], [-0.5, -0.5]]) {
      const v: Ponto = [p[0] + dx, p[1] + dy]
      if (paredes.some((w) => moveCrossesWall(eu, px(v), w))) continue
      const ponte = ponteDepoisDoPasso(map, eu, px(v))
      const chave = `${v.join()}|${ponte ?? ''}`
      if (vistos.has(chave)) continue
      vistos.add(chave)
      const la = { ...ficha('a', v), ...(ponte === undefined ? {} : { naPonte: ponte }) }
      const sobe = Math.abs(alturaDaFichaNoMapa(map, la) - altura)
      const dePonte = ponte !== undefined || naPonte !== undefined
      if (sobe > 2.6 || (sobe > 0.7 && !dePonte && !naPassagem(eu) && !naPassagem(la))) erros.push(`${p.join()} a ${v.join()}: ${sobe.toFixed(1)}`)
      if (ponte === undefined && celulaDoMapa(map, 0, la) === ABISMO) erros.push(`caiu no abismo em ${v.join()}`)
      if (rochaNoPonto(map, la)) erros.push(`entrou na rocha em ${v.join()}`)
      fila.push({ p: v, ...(ponte === undefined ? {} : { naPonte: ponte }) })
    }
  }
  return { niveis, erros, passos: fila.length }
}

/** Um lugar de chão plano, longe de tudo, onde a ficha começa. */
function chaoParaComecar(map: MapData): Ponto {
  for (let y = 8; y < 34; y += 1) for (let x = 6; x < 46; x += 1) if ([-1, 0, 1].every((v) => [-1, 0, 1].every((u) => celulaDoMapa(map, 0, px([x + 0.25 + u, y + 0.25 + v])) === CHAO))) return [x + 0.25, y + 0.25]
  throw new Error('a semente não deixou chão')
}

describe(`os níveis da caverna em ${SEMENTES} sementes`, () => {
  it('ninguém muda de nível fora de escada, rampa e ponte, nem entra no abismo; e o arquivo volta igual', () => {
    const subiu = { semente: 0, com: 0 }
    for (let semente = 1; semente <= SEMENTES; semente += 1) {
      const liso = daSemente(semente, false)
      const de = chaoParaComecar(liso)
      const sem = andarATeOFim(liso, de)
      expect(sem.erros, `semente ${semente}, sem ponte`).toEqual([])
      expect([...sem.niveis], `semente ${semente}, sem ponte`).toEqual([CHAO])
      expect(sem.passos).toBeGreaterThan(20)
      const map = daSemente(semente, true)
      expect(semApoio(map, 0), `semente ${semente}`).toEqual([])
      const com = andarATeOFim(map, de)
      expect(com.erros, `semente ${semente}, com ${ligacoesDoPiso(map, 0).length} ligações`).toEqual([])
      subiu.semente += 1
      if (com.niveis.size > 1) subiu.com += 1
      if (semente % 10 === 0) expect(deserializeMap(serializeMap(map)).cavernas).toEqual(map.cavernas)
    }
    // As pontes sorteadas levam mesmo a outro nível, e não só enfeitam.
    expect(subiu.com).toBeGreaterThan(SEMENTES / 2)
  }, 240_000)

  it('por cima e por baixo da ponte não se encontram, a beira derruba, nenhuma ponte fica com a ponta no ar, e a caverna sem nível é a de sempre', () => {
    const salao = [encherOResto, (c: CenaDaCaverna) => porSalao({ ...c, irregular: 0 }, [[6, 6], [46, 6], [46, 34], [6, 34]], 'nenhuma', 1)].reduce(fazer, vazio())
    expect(relevosDoMapa(salao), 'sem nível não há altura nenhuma').toEqual([])
    const reto = (pontos: readonly Ponto[], largura: number, alvo: number) => (c: CenaDaCaverna): GestoFeito => porNivel({ ...c, irregular: 0 }, pontos, largura, alvo, false)
    // Um vale fundo de cima a baixo, uma ponte por cima dele e um abismo ao lado.
    const vale = ligar([reto([[20, 6], [20, 34]], 8, FUNDO_DA_CAVERNA), reto([[36, 6], [36, 34]], 6, ABISMO)].reduce(fazer, salao), 'madeira', [14, 20], [26, 20])
    const [ponte] = ligacoesDoPiso(vale, 0)
    expect(ponte?.que).toBe('madeira')
    const comEles: MapData = { ...vale, tokens: [ficha('alto', [ponte.a[0] - 0.5, 20.25]), ficha('baixo', [20.25, 26.25])] }
    const encontro = px([20.25, 20.25])
    const andou = setTokenPosition(setTokenPosition(comEles, 'alto', encontro.x, encontro.y), 'baixo', encontro.x, encontro.y)
    const [alto, baixo] = andou.tokens
    expect([alto.naPonte, baixo.naPonte, alturaDaFichaNoMapa(andou, alto), alturaDaFichaNoMapa(andou, baixo)]).toEqual([ponte.id, undefined, 0, -2])
    const livre = (t: Token, para: Ponto): boolean => !paredesDoChaoParaAFicha(andou.walls, andou, t).some((w) => moveCrossesWall(t, px(para), w))
    expect([livre(alto, [ponte.b[0] + 1, 20.25]), livre(alto, [20.25, 24.25]), livre(baixo, [ponte.b[0] + 1, 20.25]), livre(baixo, [20.25, 14.25])]).toEqual([true, false, false, true])
    // Do alto se vê o baixo; de baixo, a parede. Empurrado para o abismo, cai 5; do fundo dele se sai por qualquer beira.
    const obstaculos = visionSegments(vale)
    expect([hasLineOfSight(px([12.25, 12.25]), px([20.25, 12.25]), obstaculos), hasLineOfSight(px([20.25, 12.25]), px([12.25, 12.25]), obstaculos)]).toEqual([true, false])
    expect(oQueHaNoPasso(vale, ficha('b', [32.5, 20.5]), px([33.5, 20.5]))).toMatchObject({ cai: 5 })
    const caiu = ficha('c', [36.5, 20.5])
    expect(paredesDoChaoParaAFicha(vale.walls, vale, caiu).some((w) => moveCrossesWall(caiu, px([42.5, 20.5]), w))).toBe(false)

    for (let semente = 1; semente <= SEMENTES; semente += 1) {
      const inteiro = daSemente(semente, true)
      let map: MapData = { ...inteiro, tokens: ligacoesDoPiso(inteiro, 0).slice(0, 6).map((l, i) => ({ ...ficha(`f${i}`, [(l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2]), ...(l.que === 'escada' || l.que === 'rampa' ? {} : { naPonte: l.id }) })) }
      for (let n = 0; n < 20; n += 1) {
        const [x, y, u, v] = [5, 6, 7, 8].map((k) => 5 + sorte(semente, n, k) * (k % 2 === 1 ? 42 : 30))
        const traco: Ponto[] = [[x, y], [(x + u) / 2, (y + v) / 2]]
        map = fazer(map, (c) => (n % 5 === 0 ? encher(c, traco, 2.5) : n % 5 === 1 ? cavar(c, traco, 3) : n % 5 === 2 ? tirar(c, traco, 2) : porNivel(c, traco, 3, [ABISMO, FUNDO_DA_CAVERNA, ALTO, CHAO][n % 4], n % 2 === 0)))
        expect(semApoio(map, 0), `semente ${semente}, gesto ${n}`).toEqual([])
        for (const t of map.tokens) if (t.naPonte === undefined) expect([celulaDoMapa(map, 0, t) === ABISMO, celulaDoMapa(map, 0, t) === ROCHA && rochaNoPonto(map, t)], `semente ${semente}, gesto ${n}, ${t.id}`).toEqual([false, false])
      }
    }
  }, 240_000)
})
