/**
 * O CAMPO DE UM MAPA INTEIRO: uma estrada de terra só, em curva larga, com roças de tamanhos e plantas diferentes ao lado dela, cerca,
 * sítios, e um riacho que ela cruza numa ponte de tábuas. Longe da estrada, pasto aberto com capões de mato.
 */
import { alfa, bola, COR, linha, mancha, pedra, respiro, rgb, suave, tabuas, tons, type Ctx, type Ponto, type Rgb } from '../pincel'
import { pisarNaCampina, tonsDaGrama } from './campina'
import { criarCaminho, cruzamento, noRumo } from './caminho'
import { pedirCopas } from './copas'
import { misturar, PERTO, pintarBosque, pintarJa, pintarPedras, pintarRelva, pontoAPonto } from './mato'
import { fbm, folgaDoPlano, naCaixa, ruido, sorte, type Caixa, type PlanoPintado } from './plano'
import { lotear, noTalhao, pintarTalhao, talhaoNaCaixa } from './roca'
import { pintarTelhado } from './telhados'

const { PI, abs, cos, floor, hypot, max, min, sin } = Math

/** Meia largura da estrada e do riacho, em casas. */
const MEIA_ESTRADA = 1.75
const MEIO_RIACHO = 1.5
/** A roça começa a esta distância do meio da estrada; a cerca fica logo antes. */
const COMECA_A_ROCA = 4
const CERCA_EM = 3.1
/** Onde o riacho cruza a estrada, contado do meio do mapa: perto, mas fora do veículo. */
const RIACHO_PASSA_EM = -15

interface Sitio {
  readonly s: number
  /** De que lado da estrada: 1 = embaixo, -1 = em cima. */
  readonly lado: 1 | -1
  readonly semente: number
  readonly grande: boolean
}
/** O do meio aparece em todo tamanho de mapa; os outros, só nos grandes. */
const SITIOS: readonly Sitio[] = [
  { s: 14, lado: -1, semente: 11, grande: true }, { s: -78, lado: 1, semente: 23, grande: false }, { s: 92, lado: 1, semente: 37, grande: true }, { s: -148, lado: -1, semente: 41, grande: true },
]

const TERRA = { base: rgb('#d3aa7a'), luz: rgb('#e4c698'), som: rgb('#b88b5e'), beira: rgb('#a98d5c') } as const
const AGUA = { fundo: rgb('#4c8aa2'), meio: rgb('#64a3b6'), raso: rgb('#93c3c6'), areia: rgb('#d3bb8b'), molhada: rgb('#a48d63') } as const

export async function criarCampo(lado: number, cor: string, tamanho: number): Promise<PlanoPintado> {
  const folga = folgaDoPlano(lado, tamanho)
  const estrada = await criarCaminho(lado, folga, { semente: 3.1, reto: 14, curvas: [[0.95, 78], [0.3, 27]] })
  const riacho = await criarCaminho(lado, folga, { semente: 8.4, passa: [RIACHO_PASSA_EM, 0], rumo: PI * 0.46, reto: 3, curvas: [[1.15, 40], [0.75, 15]] })
  const ponte = cruzamento(estrada, riacho)
  const sitios = SITIOS.filter((t) => t.s > estrada.de + 20 && t.s < estrada.ate - 20).map((t) => {
    const [x, y] = estrada.aoLado(t.s, t.lado * 10.5)
    return { ...t, x, y, giro: noRumo(estrada.em(t.s).rumo) }
  })
  const longeDoSitio = (a: number, b: number): number => sitios.reduce((d, t) => min(d, hypot(a - t.x, b - t.y)), Infinity)
  const talhoes = lotear(estrada, {
    comeca: COMECA_A_ROCA,
    quanto: (s, l) => 0.5 + 0.5 * ruido(s / 42 + 9, l * 3.3, 150),
    livre: (a, b) => abs(riacho.perto(a, b).d) > 5 && abs(estrada.perto(a, b).d) > COMECA_A_ROCA - 0.9 && longeDoSitio(a, b) > 13,
  })
  const copas = await pedirCopas([{ cor: '#5f9c55', claro: '#83bb6a' }, { cor: COR.folhaEscura, claro: COR.folha }], ['redonda', 'moita'])
  const tom = tonsDaGrama(cor)

  /** Os capões de mato, longe da estrada. */
  const mata = (a: number, b: number): number => {
    const v = fbm(a / 44 + 13, b / 44 + 5, 3, 151) * 0.7 + fbm(a / 15, b / 15, 3, 152) * 0.3
    return v < 0.56 ? 0 : suave(0.56, 0.63, v) * suave(9, 24, abs(estrada.perto(a, b).d))
  }
  const seco = (a: number, b: number): number => suave(0.46, 0.72, fbm(a / 36 + 40, b / 36 + 12, 3, 153))
  const flores = (a: number, b: number): number => suave(0.58, 0.7, fbm(a / 14 + 7, b / 14 + 31, 3, 154))
  const grama = pisarNaCampina(tom, { seco, mata })
  const por = (sai: number[], c: Readonly<Rgb>, t: number): void => { for (let i = 0; i < 3; i += 1) sai[i] += (c[i] - sai[i]) * t }

  /** Quanto falta para a beira da estrada: negativo em cima dela. */
  const ateAEstrada = (a: number, b: number): number => {
    const p = estrada.perto(a, b)
    return abs(p.d) - MEIA_ESTRADA - (ruido(p.s / 7, 3, 155) - 0.5) * 0.5 - (fbm(a / 1.3, b / 1.3, 2, 156) - 0.5) * 0.6 - (ruido(a * 3.1, b * 3.1, 179) - 0.5) * 0.22
  }
  const ateOAgua = (a: number, b: number): number => {
    const p = riacho.perto(a, b)
    return abs(p.d) - MEIO_RIACHO * (0.8 + 0.6 * ruido(p.s / 11, 7, 157)) - (fbm(a / 1.9, b / 1.9, 2, 158) - 0.5) * 0.8
  }
  /** O terreiro do sítio e o caminho até a estrada. */
  const ateOTerreiro = (a: number, b: number): number => {
    let d = Infinity
    for (const t of sitios) {
      const [i, j] = [a - t.x, b - t.y]
      if (abs(i) > 16 || abs(j) > 16) continue
      const [c, s] = [cos(t.giro), sin(t.giro)]
      const [u, v] = [i * c + j * s, -i * s + j * c]
      const patio = (hypot(u / (t.grande ? 8 : 6.2), v / 4.6) - 1) * 4.6
      const caminho = v * t.lado < 0 && abs(v) < 11 ? abs(u + sin(v * 0.5) * 0.4) - 0.95 : Infinity
      d = min(d, patio, caminho)
    }
    return d === Infinity ? d : d + (fbm(a / 1.6, b / 1.6, 3, 159) - 0.5) * 1.5 + (ruido(a * 3.1, b * 3.1, 179) - 0.5) * 0.24
  }

  const deTerra = (a: number, b: number, sai: number[]): void => {
    const g = fbm(a / 2.6, b / 2.6, 3, 160)
    misturar(TERRA.base, g > 0.5 ? TERRA.luz : TERRA.som, suave(0, 0.3, abs(g - 0.5)) * 0.8, sai)
  }
  const chao = (a: number, b: number, sai: number[]): void => {
    grama(a, b, sai)
    const terreiro = ateOTerreiro(a, b)
    const terra = [0, 0, 0]
    if (terreiro < 0.5) { deTerra(a, b, terra); por(sai, tom.seca, suave(0.5, 0, terreiro) * 0.4); por(sai, terra as Rgb, suave(0.2, -0.12, terreiro)) }
    const e = ateAEstrada(a, b)
    if (e < 0.8) {
      const verde = suave(-0.02, 0.2, e)
      por(sai, tom.seca, suave(0.8, 0.1, e) * 0.45)
      deTerra(a, b, terra)
      const d = abs(estrada.perto(a, b).d)
      // Os dois sulcos das rodas e a crista do meio, onde o capim teima.
      por(terra, TERRA.som, suave(0.42, 0.05, abs(d - 0.82)) * 0.55)
      if (d < 0.42) por(terra, tom.seca, suave(0.42, 0.1, d) * suave(0.42, 0.6, fbm(a / 1.4, b / 1.4, 2, 161)) * 0.75)
      if (e > -0.34) por(terra, TERRA.beira, suave(-0.34, 0.02, e) * 0.6)
      for (let i = 0; i < 3; i += 1) sai[i] = terra[i] + (sai[i] - terra[i]) * verde
    }
    const agua = ateOAgua(a, b)
    if (agua > 1.5) return
    if (agua < 0) {
      const f = -agua
      if (f < 0.35) misturar(AGUA.raso, AGUA.meio, f / 0.35, sai)
      else misturar(AGUA.meio, AGUA.fundo, suave(0.35, 1.25, f), sai)
      const v = (fbm(a / 3.4, b / 3.4, 2, 162) - 0.5) * 18
      for (let i = 0; i < 3; i += 1) sai[i] += v
      return
    }
    const praia = 0.22 + 0.75 * suave(0.45, 0.75, fbm(a / 3.6, b / 3.6, 2, 163))
    if (agua < praia) misturar(AGUA.molhada, AGUA.areia, suave(0, 0.3, agua), sai)
    else por(sai, tom.sob, suave(1.5, 0, agua - praia) * 0.55)
  }

  /** O cascalho miúdo da estrada, do terreiro e da beira do riacho. */
  function cascalho(x: Ctx, z: Caixa): void {
    const CORES = ['#a98455', '#ecd6ab', '#8f7a5a', '#c9a878'] as const
    for (let j = floor(z.y * 2.6); j < (z.y + z.h) * 2.6; j += 1) for (let i = floor(z.x * 2.6); i < (z.x + z.w) * 2.6; i += 1) {
      if (sorte(i, j, 180) < 0.5) continue
      const [a, b] = [(i + sorte(i, j, 181)) / 2.6, (j + sorte(i, j, 182)) / 2.6]
      const agua = ateOAgua(a, b)
      if (!(ateAEstrada(a, b) < 0.05 || ateOTerreiro(a, b) < 0.05 || (agua > 0.05 && agua < 0.3)) || agua < 0) continue
      x.fillStyle = CORES[floor(sorte(i, j, 183) * 4)] ?? CORES[0]
      x.beginPath()
      x.ellipse(a, b, 0.035 + sorte(i, j, 184) * 0.06, 0.03 + sorte(i, j, 185) * 0.035, sorte(i, j, 186) * 3, 0, PI * 2)
      x.fill()
    }
  }

  function cerca(x: Ctx, z: Caixa, pts: readonly Ponto[], semente: number): void {
    const madeira = '#a8845c'
    const t = tons(madeira)
    const perto = pts.filter(([a, b], i) => i % 6 === 0 && naCaixa(a, b, 8, z)).length > 0
    if (!perto) return
    linha(x, pts.map(([a, b]): Ponto => [a + 0.13, b + 0.2]), 'rgba(50,40,30,.24)', 0.2, 'butt')
    linha(x, pts, t.traco, 0.2, 'butt')
    linha(x, pts.map(([a, b]): Ponto => [a - 0.02, b - 0.03]), t.luz, 0.09, 'butt')
    pts.forEach(([a, b], i) => {
      if (i % 2 !== 0 || !naCaixa(a, b, 1, z)) return
      const q = 0.17 + sorte(i, semente, 164) * 0.04
      bola(x, a + 0.1, b + 0.14, q)
      x.fillStyle = 'rgba(50,40,30,.3)'
      x.fill()
      bola(x, a, b, q)
      x.fillStyle = t.traco
      x.fill()
      bola(x, a - 0.03, b - 0.03, q * 0.62)
      x.fillStyle = t.luz
      x.fill()
    })
  }

  /** A cerca da beira da estrada, só onde há roça, com falhas. */
  function cercas(x: Ctx, z: Caixa): void {
    for (const t of talhoes) {
      const sinal = t.d0 > 0 ? 1 : -1
      if (abs(t.d0) > COMECA_A_ROCA + 1 || sorte(t.semente, 1, 165) < 0.3) continue
      const falha = t.s0 + (t.s1 - t.s0) * (0.3 + 0.4 * sorte(t.semente, 2, 166))
      cerca(x, z, estrada.paralela(t.s0 - 0.5, falha, CERCA_EM * sinal), t.semente)
      cerca(x, z, estrada.paralela(falha + 2.2, t.s1 + 0.5, CERCA_EM * sinal), t.semente + 1)
    }
  }

  /** As sebes: moitas e uma ou outra árvore no fundo e no lado de alguns talhões. */
  function sebes(x: Ctx, res: number, z: Caixa): void {
    for (const t of talhoes) {
      if (sorte(t.semente, 3, 167) < 0.45 || !naCaixa(t.meio[0], t.meio[1], t.raio + 4, z)) continue
      const sinal = t.d1 > 0 ? 1 : -1
      const pes: Ponto[] = []
      for (let s = t.s0; s < t.s1; s += 1.15) pes.push(estrada.aoLado(s, t.d1 + sinal * 0.9))
      if (sorte(t.semente, 4, 168) > 0.5) for (let d = abs(t.d0) + 1; d < abs(t.d1); d += 1.15) pes.push(estrada.aoLado(t.s1 + 0.8, d * sinal))
      pes.forEach(([a0, b0], i) => {
        const k = sorte(i, t.semente, 169)
        if (k < 0.16) return
        const [a, b] = [a0 + (sorte(i, t.semente, 170) - 0.5) * 0.9, b0 + (sorte(i, t.semente, 171) - 0.5) * 0.9]
        if (!naCaixa(a, b, 3.5, z) || ateOAgua(a, b) < 1.2) return
        const arvore = k > 0.86
        copas.por(x, res, k > 0.55 ? 1 : 0, arvore ? 'redonda' : 'moita', sorte(i, t.semente, 172), a, b, arvore ? 1.25 + k * 0.4 : 0.62 + k * 0.45)
      })
    }
  }

  function pinguela(x: Ctx, res: number): void {
    const p = estrada.em(ponte.naPrimeira)
    const vao = 3.9
    x.save()
    x.translate(p.x, p.y)
    x.rotate(p.rumo)
    x.fillStyle = 'rgba(28,46,58,.34)'
    x.fillRect(-vao + 0.3, -1.3, vao * 2, 3.7)
    tabuas(x, -vao, -1.85, vao * 2, 3.7, '#b58d62', 0.42, 77, true)
    x.strokeStyle = tons('#b58d62').traco
    x.lineWidth = 0.1
    x.strokeRect(-vao, -1.85, vao * 2, 3.7)
    for (const l of [-1.85, 1.85]) {
      linha(x, [[-vao - 0.2, l + 0.22], [vao + 0.2, l + 0.22]], 'rgba(40,30,24,.3)', 0.24, 'butt')
      linha(x, [[-vao - 0.2, l], [vao + 0.2, l]], tons(COR.madeiraEscura).traco, 0.3, 'butt')
      linha(x, [[-vao - 0.2, l - 0.03], [vao + 0.2, l - 0.03]], tons(COR.madeiraEscura).luz, 0.16, 'butt')
      for (const u of [-vao, 0, vao]) { bola(x, u, l, 0.26); x.fillStyle = tons(COR.madeiraEscura).traco; x.fill(); bola(x, u - 0.03, l - 0.04, 0.17); x.fillStyle = COR.madeira; x.fill() }
    }
    x.restore()
    for (const [u, v, r] of [[-4.4, 2.6, 0.5], [4.6, -2.5, 0.42], [-4.2, -2.7, 0.36], [4.3, 2.8, 0.55]] as const) {
      const [a, b] = estrada.aoLado(ponte.naPrimeira + u, v)
      pedra(x, res, a, b, r, '#aaa79a', floor(u * 10 + 90))
    }
  }

  /** O sítio: a casa, o paiol, o poço, a lenha e o monte de feno, todos no jeito do terreiro. */
  function sitio(x: Ctx, res: number, t: (typeof sitios)[number]): void {
    const no = (u: number, v: number): [number, number] => [t.x + u * cos(t.giro) - v * sin(t.giro), t.y + u * sin(t.giro) + v * cos(t.giro)]
    const f = -t.lado
    const [px, py] = no(t.grande ? -7.4 : -5.8, 2.4 * f)
    mancha(x, px + 0.6, py + 0.8, 1.9, 1.7, '#4d4020', 0.45)
    for (const [r, c] of [[1.35, '#c9a758'], [1.02, '#d9bb6e'], [0.6, '#e6cf8d']] as const) { bola(x, px - (1.35 - r) * 0.25, py - (1.35 - r) * 0.3, r); x.fillStyle = c; x.fill() }
    bola(x, px, py, 1.35)
    x.strokeStyle = tons('#c9a758').traco
    x.lineWidth = max(0.07, 0.5 / res)
    x.stroke()
    const [cx, cy] = no(t.grande ? 3.4 : 1.6, -2.3 * f)
    pintarTelhado(x, res, { cx, cy, w: 6.2, h: 4.4, giro: t.giro, cor: COR.telhaTerracota, semente: t.semente, jeito: 'quatroAguas', alto: 1.2, chamine: true })
    if (t.grande) {
      const [ax, ay] = no(5.6, 1.6 * f)
      pintarTelhado(x, res, { cx: ax, cy: ay, w: 3, h: 3.4, giro: t.giro, cor: COR.telhaTerracota, semente: t.semente + 4, jeito: 'duasAguas', alto: 0.9 })
      const [gx, gy] = no(-4.3, -2.4 * f)
      pintarTelhado(x, res, { cx: gx, cy: gy, w: 5.6, h: 4, giro: t.giro + 0.05, cor: COR.telhaMadeira, semente: t.semente + 7, jeito: 'duasAguas', alto: 1.5 })
    }
    const [ox, oy] = no(-0.6, 1.5 * f)
    bola(x, ox + 0.3, oy + 0.4, 0.75)
    x.fillStyle = 'rgba(40,30,30,.25)'
    x.fill()
    for (const [r, c] of [[0.72, tons(COR.pedra).traco], [0.64, COR.pedra], [0.42, '#3f5560'], [0.3, '#5d8796']] as const) { bola(x, ox, oy, r); x.fillStyle = c; x.fill() }
    x.save()
    x.translate(...no(t.grande ? 0.1 : -3.4, t.grande ? 3.6 * f : -1.6 * f))
    x.rotate(t.giro)
    for (let i = 0; i < 4; i += 1) { x.fillStyle = tons(COR.lenha).traco; x.fillRect(-0.7, i * 0.27 - 0.55, 1.4, 0.26); x.fillStyle = i % 2 === 0 ? COR.lenha : COR.carvalho; x.fillRect(-0.66, i * 0.27 - 0.52, 1.32, 0.19) }
    x.restore()
    for (const [u, v, r, k] of [[8.6, -3.6, 1.7, 0.2], [-8.2, -4.4, 1.9, 0.6], [0.4, -5.9, 1.5, 0.9], [9.4, 2.2, 0.8, 0.1], [2.6, 5, 0.7, 0.4]] as const) {
      const [a, b] = no(t.grande ? u : u * 0.8, v * f)
      copas.por(x, res, k > 0.5 ? 1 : 0, r > 1 ? 'redonda' : 'moita', k, a, b, r)
    }
  }

  /** O riacho corre: fios claros no sentido dele, e pedras com a água abrindo. */
  function correnteza(x: Ctx, res: number, z: Caixa): void {
    for (const [de, ate] of riacho.trechos(z, 4)) {
      for (let i = floor(de * 1.6); i < ate * 1.6; i += 1) {
        const s = i / 1.6 + sorte(i, 1, 173) * 0.5
        const o = (sorte(i, 2, 174) - 0.5) * 1.5
        const comp = 0.8 + sorte(i, 3, 175) * 2
        const pts = riacho.paralela(s, s + comp, o, 0.5)
        if (pts.some(([a, b]) => ateOAgua(a, b) > -0.3)) continue
        linha(x, pts, alfa('#e3f3f2', 0.16 + sorte(i, 4, 176) * 0.28), res > PERTO ? 0.05 : 0.1)
        if (sorte(i, 5, 177) < 0.94) continue
        const [a, b] = pts[0]
        mancha(x, a + 0.1, b + 0.14, 0.6, 0.5, '#2f5f70', 0.5)
        pedra(x, res, a, b, 0.24 + sorte(i, 6, 178) * 0.24, '#a9a69a', 860 + i)
      }
    }
  }

  const naRoca = (a: number, b: number, folga: number): boolean => {
    const { s, d } = estrada.perto(a, b)
    return abs(d) < 48 && talhoes.some((t) => noTalhao(t, s, d, folga))
  }
  const livre = (a: number, b: number, folga: number): boolean => ateAEstrada(a, b) > folga && ateOAgua(a, b) > folga && ateOTerreiro(a, b) > folga && !naRoca(a, b, folga)

  return {
    folga,
    async pintarRegiao(x, res, z) {
      const perto = res > PERTO
      await pontoAPonto(x, z, min(10, res * 0.55), chao)
      const q = perto ? 2.5 : 8
      for (let j = 0; j < z.h; j += q) for (let i = 0; i < z.w; i += q) {
        const [a, b] = [z.x + i + q / 2, z.y + j + q / 2]
        const r = q * 0.75
        if (abs(ateAEstrada(a, b) + 0.4) < r + 1 || abs(ateOAgua(a, b)) < r + 1) await pontoAPonto(x, { x: z.x + i, y: z.y + j, w: q, h: q }, perto ? min(26, res) : res, chao)
      }
      for (const t of talhoes) if (talhaoNaCaixa(t, z)) { pintarTalhao(x, res, z, estrada, t, cor); await respiro() }
      await pintarJa(x)
      await pintarRelva(x, res, z, flores, (a, b) => livre(a, b, 0.5) && mata(a, b) < 0.7)
      await pintarJa(x)
      if (perto) cascalho(x, z)
      correnteza(x, res, z)
      await respiro()
      pintarPedras(x, res, z, 0.12, '#aaa79a', (a, b) => livre(a, b, 0.6))
      const p = estrada.em(ponte.naPrimeira)
      if (naCaixa(p.x, p.y, 7, z)) pinguela(x, res)
      cercas(x, z)
      await respiro()
      sebes(x, res, z)
      for (const t of sitios) if (naCaixa(t.x, t.y, 14, z)) { sitio(x, res, t); await respiro() }
      await pintarBosque(x, res, z, { mata, cabe: (a, b, r) => livre(a, b, r * 0.8 + 0.5) && longeDoSitio(a, b) > 10 })
    },
    acender(x, z, quanto) {
      x.save()
      x.globalCompositeOperation = 'screen'
      for (const t of sitios) {
        if (!naCaixa(t.x, t.y, 14, z)) continue
        // A porta da casa, aberta para o terreiro.
        const [u, v] = [(t.grande ? 3.4 : 1.6) - 1.4, -0.1 * -t.lado]
        const [a, b] = [t.x + u * cos(t.giro) - v * sin(t.giro), t.y + u * sin(t.giro) + v * cos(t.giro)]
        mancha(x, a, b, 4.6, 4, '#ffb45c', 0.34 * quanto, 0.3)
        mancha(x, a, b, 1.1, 0.8, '#ffe0a0', 0.7 * quanto, 0.4)
      }
      x.restore()
    },
  }
}
