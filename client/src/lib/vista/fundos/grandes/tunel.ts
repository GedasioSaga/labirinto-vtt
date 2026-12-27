/**
 * O TÚNEL DE UM MAPA INTEIRO: um túnel só, em curva larga, com trilho, passagem de serviço, parede de blocos e lampiões; em volta, a
 * rocha maciça, em camadas dobradas, com fendas compridas, veios e um ou outro bolsão. A rocha escurece longe do túnel.
 *
 * O túnel congelado (`tunelCongelado.ts`) é este mesmo esqueleto, com a pedra fria e o gelo por cima.
 */
import { alfa, bola, caixa, COR, limitar, linha, mancha, mistura, noTom, pedra, pintar, poligono, respiro, rgb, suave, tons, type Ctx, type Ponto } from '../pincel'
import { criarCaminho, type Caminho } from './caminho'
import { PERTO, pintarJa, pontoAPonto } from './mato'
import { fbm, folgaDoPlano, naCaixa, sorte, type Caixa, type PlanoPintado } from './plano'
import { BRITA, pintarTrilho } from './trilhoEmCurva'

const { PI, abs, ceil, cos, floor, hypot, max, min, sin, sqrt } = Math

/** Meia largura do vão; a parede começa logo depois. */
export const VAO = 5.2
export const PAREDE = 1.5
const PASSAGEM = 1.5
const LAMPIAO_A_CADA = 8
/** Um bolsão na rocha em cada quadrado deste lado, em casas, quando a sorte deixa. */
const CASAS_POR_BOLSAO = 54
/** O risco mais comprido da rocha, do começo dele à ponta do último galho, em casas: quem pinta um bloco procura começos até aqui. */
const ALCANCE_DO_RISCO = 23

/** Um pedaço do túnel dentro da caixa que se pinta. */
export interface Trecho {
  readonly x: Ctx
  readonly res: number
  readonly z: Caixa
  readonly c: Caminho
  readonly de: number
  readonly ate: number
}

export interface EstiloDoTunel {
  readonly rocha: string
  /** A pedra do chão, da passagem e da parede. */
  readonly obra: string
  readonly leito: string
  readonly brita: readonly string[]
  /** Os veios que cortam a rocha, e o fundo dos bolsões. */
  readonly veio: string
  readonly fundo: string
  /** A escuridão por cima de tudo, e o claro dos lampiões. */
  readonly escuro: string
  readonly claro: string
  readonly bico: string
  readonly cano?: string
  readonly naRocha?: (x: Ctx, res: number, z: Caixa, livre: (a: number, b: number) => boolean) => void
  readonly noChao?: (t: Trecho) => void
  readonly naParede?: (t: Trecho) => void
  readonly porCima?: (t: Trecho) => void
}

interface Bolsao { readonly x: number; readonly y: number; readonly r: number; readonly achata: number; readonly giro: number }

/** Uma fiada de blocos que acompanha a curva: cada um com a largura e o tom dele. */
function fiada({ x, z, c, de, ate }: Trecho, d: number, alto: number, larg: number, cor: string, semente: number): void {
  const [claro, escuro] = [mistura(cor, '#fff4da', 0.34), mistura(cor, '#2b2338', 0.34)]
  const quina = (k: number): number => (k + (sorte(k, 1, semente) - 0.5) * 0.55) * larg
  for (let k = floor(de / larg) - 1; k < ate / larg + 1; k += 1) {
    const [s0, s1] = [quina(k) + 0.03, quina(k + 1) - 0.03]
    if (!naCaixa(...c.aoLado((s0 + s1) / 2, d), 2.4, z)) continue
    const v = sorte(k, 2, semente)
    poligono(x, [c.aoLado(s0, d + 0.03), c.aoLado(s1, d + 0.03), c.aoLado(s1, d + alto - 0.03), c.aoLado(s0, d + alto - 0.03)])
    x.fillStyle = v > 0.5 ? mistura(cor, claro, (v - 0.5) * 1.5) : mistura(cor, escuro, (0.5 - v) * 1.5)
    x.fill()
  }
}

/** Um risco que nasce grosso e termina em ponta, com um fio de luz do lado de baixo. */
function afinar(x: Ctx, pts: readonly Ponto[], larg: number, res: number, cor: string, luz: string): void {
  if (pts.length < 3) return
  const meia = (k: number): number => max(0.22 / res, (larg / 2) * (1 - (k / (pts.length - 1)) ** 1.4))
  const lado = (l: 1 | -1): Ponto[] => pts.map(([a, b], k): Ponto => {
    const [p, q] = [pts[max(0, k - 1)], pts[min(pts.length - 1, k + 1)]]
    const g = Math.atan2(q[1] - p[1], q[0] - p[0])
    return [a - sin(g) * meia(k) * l, b + cos(g) * meia(k) * l]
  })
  const contorno = [...lado(1), ...lado(-1).reverse()]
  poligono(x, contorno.map(([a, b]): Ponto => [a + larg * 0.22, b + larg * 0.26]))
  x.fillStyle = alfa(luz, 0.45)
  x.fill()
  poligono(x, contorno)
  x.fillStyle = cor
  x.fill()
}

export const lampioes = (de: number, ate: number): readonly number[] => {
  const primeiro = ceil((de - LAMPIAO_A_CADA / 2) / LAMPIAO_A_CADA)
  return Array.from({ length: max(0, floor((ate - LAMPIAO_A_CADA / 2) / LAMPIAO_A_CADA) - primeiro + 1) }, (_, i) => (primeiro + i + 0.5) * LAMPIAO_A_CADA)
}

export async function criarTunelCom(lado: number, tamanho: number, estilo: EstiloDoTunel): Promise<PlanoPintado> {
  const folga = folgaDoPlano(lado, tamanho)
  const meio = lado / 2
  const c = await criarCaminho(lado, folga, { semente: 6.6, reto: 14, curvas: [[0.7, 90], [0.25, 28]] })
  const { rocha, obra } = estilo
  const TOM = { fundo: rgb(noTom(rocha, -0.21, -0.02)), meio: rgb(noTom(rocha, -0.1, -0.02)), luz: rgb(noTom(rocha, 0.03, -0.03)), bolsao: rgb(estilo.fundo), piso: rgb(noTom(obra, -0.13)), pisoLuz: rgb(noTom(obra, -0.05)) } as const

  const bolsoes = (z: Caixa): readonly Bolsao[] => {
    const saida: Bolsao[] = []
    const q = CASAS_POR_BOLSAO
    for (let j = floor((z.y - meio) / q) - 1; j <= (z.y + z.h - meio) / q + 1; j += 1) for (let i = floor((z.x - meio) / q) - 1; i <= (z.x + z.w - meio) / q + 1; i += 1) {
      if (sorte(i, j, 500) < 0.42) continue
      const [x, y, r] = [meio + (i + 0.15 + sorte(i, j, 501) * 0.7) * q, meio + (j + 0.15 + sorte(i, j, 502) * 0.7) * q, 2.6 + sorte(i, j, 503) ** 1.6 * 7]
      if (naCaixa(x, y, r * 2 + 4, z) && abs(c.perto(x, y).d) > r * 1.6 + 11) saida.push({ x, y, r, achata: 0.5 + sorte(i, j, 504) * 0.4, giro: sorte(i, j, 505) * PI })
    }
    return saida
  }
  const ateOBolsao = (lista: readonly Bolsao[], a: number, b: number): number => {
    let d = Infinity
    for (const { x, y, r, achata, giro } of lista) {
      const [i, j] = [a - x, b - y]
      if (abs(i) < r * 2 + 4 && abs(j) < r * 2 + 4) d = min(d, hypot(i * cos(giro) + j * sin(giro), (-i * sin(giro) + j * cos(giro)) / achata) - r)
    }
    return d === Infinity ? 9 : d + (fbm(a / 4, b / 4, 3, 506) - 0.5) * 4.6
  }
  const noBloco = { tom: 0, face: 0, fresta: 0 }
  /** O bloco de pedra a que o ponto pertence, em unidades de bloco: o tom dele, a face que pega luz e a fresta em volta. Devolve sempre o mesmo objeto. */
  const bloco = (u: number, v: number): typeof noBloco => {
    const [ui, vi] = [floor(u), floor(v)]
    let [perto, segundo] = [9, 9]
    for (let j = vi - 1; j <= vi + 1; j += 1) for (let i = ui - 1; i <= ui + 1; i += 1) {
      const [p, q] = [u - i - 0.1 - sorte(i, j, 512) * 0.8, v - j - 0.1 - sorte(i, j, 513) * 0.8]
      const e = p * p + q * q
      if (e < perto) { segundo = perto; perto = e; noBloco.tom = sorte(i, j, 514) - 0.5; noBloco.face = -(p * 0.5 + q) } else if (e < segundo) segundo = e
    }
    noBloco.fresta = sqrt(segundo) - sqrt(perto)
    return noBloco
  }
  const chao = (lista: readonly Bolsao[], passo: number) => (a: number, b: number, sai: number[]): void => {
    const d = abs(c.perto(a, b).d)
    if (d < VAO + 0.5) {
      const g = fbm(a / 1.7, b / 1.7, 3, 510)
      for (let i = 0; i < 3; i += 1) sai[i] = TOM.piso[i] + (TOM.pisoLuz[i] - TOM.piso[i]) * g
      return
    }
    const bolsao = ateOBolsao(lista, a, b)
    const buraco = suave(0.7, -0.9, bolsao)
    // As camadas da rocha se dobram, e os blocos quebram no sentido delas.
    const dobra = fbm(a / 38, b / 38, 3, 507)
    const treme = fbm(a / 3.1, b / 3.1, 2, 511) * 0.5
    const camada = (b * 0.9 - a * 0.32) / 4.1 + dobra * 13
    const grande = bloco((a * 0.9 + b * 0.32) / 6.4 + treme + dobra * 3, camada * 0.86 + treme)
    const fresta = suave(0.1, 0.02, grande.fresta)
    // Na fresta o tom e a face se apagam: dois blocos vizinhos se encontram na mesma cor, e a quebra não sai serrilhada.
    const [tomDoBloco, faceDoBloco] = [grande.tom * (1 - fresta), grande.face * (1 - fresta)]
    const miudo = bloco((a * 0.9 + b * 0.32) / 2.3 + treme * 2 + 40, camada * 2.1 + treme * 2 + 17)
    const quina = suave(0.09, 0.02, miudo.fresta)
    const rasga = (i: number, j: number): number => fbm(i / 6.5 + dobra * 4, j / 4, 3, 508)
    const relevo = limitar((rasga(a + passo, b + passo * 1.2) - rasga(a - passo, b - passo * 1.2)) * (0.62 / passo), -0.4, 0.4)
    const k = suave(0.3, 0.72, fbm(a / 24 + 5, b / 24, 3, 509) + tomDoBloco * 0.34)
    const nu = 1 - buraco * 0.8
    // O buraco afunda: a borda de cima e da esquerda joga sombra nele, e a de baixo pega a luz.
    const borda = buraco > 0 && buraco < 1 ? (ateOBolsao(lista, a + 0.5, b + 0.6) - ateOBolsao(lista, a - 0.5, b - 0.6)) * 0.34 : 0
    const brilho = (1 + (faceDoBloco * 0.36 + (miudo.tom * 0.2 + miudo.face * 0.12) * (1 - quina) + relevo) * nu + borda) * (1 - fresta * 0.42 * nu) * (1 - quina * 0.16 * nu) * (1 - 0.4 * suave(VAO + 2, 40, d))
    for (let i = 0; i < 3; i += 1) {
      const pedraNua = k < 0.6 ? TOM.fundo[i] + (TOM.meio[i] - TOM.fundo[i]) * (k / 0.6) : TOM.meio[i] + (TOM.luz[i] - TOM.meio[i]) * ((k - 0.6) / 0.4)
      sai[i] = (pedraNua + (TOM.bolsao[i] - pedraNua) * buraco) * brilho
    }
  }
  const naRochaNua = (a: number, b: number, margem: number): boolean => abs(c.perto(a, b).d) > VAO + PAREDE + margem

  /** Lascas soltas de tom, para a rocha não ler como fumaça. */
  function lascas(x: Ctx, z: Caixa, passo: number, r0: number, r1: number, semente: number, forca: number): void {
    const [luz, som, quina] = [noTom(rocha, -0.03), noTom(rocha, -0.27), noTom(rocha, 0.09)]
    for (let j = floor(z.y / passo) - 1; j <= (z.y + z.h) / passo + 1; j += 1) for (let i = floor(z.x / passo) - 1; i <= (z.x + z.w) / passo + 1; i += 1) {
      const [a, b] = [(i + sorte(i, j, semente)) * passo, (j + sorte(i, j, semente + 1)) * passo]
      const q = r0 + sorte(i, j, semente + 2) ** 1.6 * (r1 - r0)
      if (sorte(i, j, semente + 3) < 0.3 || !naCaixa(a, b, q * 1.4, z) || !naRochaNua(a, b, q)) continue
      const n = 4 + floor(sorte(i, j, semente + 4) * 3)
      const vira = sorte(i, j, semente + 5) * 6
      const pts = Array.from({ length: n }, (_, k): Ponto => { const g = vira + (k / n) * PI * 2; const l = q * (0.6 + sorte(i + k, j, semente + 6) * 0.6); return [a + cos(g) * l * 1.2, b + sin(g) * l * 0.68 - cos(g) * l * 0.36] })
      poligono(x, pts)
      x.fillStyle = alfa(sorte(i, j, semente + 7) > 0.5 ? luz : som, forca * (1 - 0.45 * suave(10, 44, abs(c.perto(a, b).d))))
      x.fill()
      // A quina de cima e da esquerda pega a luz.
      const alta = pts.reduce((m, p, k) => (p[0] + p[1] < pts[m][0] + pts[m][1] ? k : m), 0)
      linha(x, [pts[(alta + n - 1) % n], pts[alta], pts[(alta + 1) % n]], alfa(quina, forca * 0.7), max(0.05, q * 0.05))
    }
  }

  /** Riscos compridos que atravessam a rocha e se abrem em galhos: a fenda escura e o veio claro. */
  function riscos(x: Ctx, res: number, z: Caixa, passo: number, semente: number, cor: string, luz: string, grosso: number, vale: (a: number, b: number) => boolean): void {
    const longe = ALCANCE_DO_RISCO
    for (let j = floor((z.y - longe) / passo); j <= (z.y + z.h + longe) / passo; j += 1) for (let i = floor((z.x - longe) / passo); i <= (z.x + z.w + longe) / passo; i += 1) {
      if (sorte(i, j, semente) < 0.35) continue
      let [a, b] = [(i + sorte(i, j, semente + 1)) * passo, (j + sorte(i, j, semente + 2)) * passo]
      if (!naCaixa(a, b, longe, z)) continue
      let vira = (sorte(i, j, semente + 3) - 0.5) * 1.5 - 0.34 + (sorte(i, j, semente + 4) > 0.5 ? PI : 0)
      const n = 7 + floor(sorte(i, j, semente + 5) * 8)
      const larg = grosso * (0.6 + sorte(i, j, semente + 6))
      const pts: Ponto[] = [[a, b]]
      for (let k = 0; k < n; k += 1) {
        vira += (sorte(i * 17 + k, j, semente + 7) - 0.5) * 0.95
        ;[a, b] = [a + cos(vira) * 1.4, b + sin(vira) * 1.4]
        if (!vale(a, b)) break
        pts.push([a, b])
        if (k < 2 || sorte(i * 13 + k, j, semente + 8) < 0.74) continue
        const abre = vira + (sorte(i * 11 + k, j, semente + 9) > 0.5 ? 0.75 : -0.75)
        afinar(x, [[a, b], [a + cos(abre) * 1.2, b + sin(abre) * 1.2], [a + cos(abre * 0.8 + vira * 0.2) * 2.6, b + sin(abre * 0.8 + vira * 0.2) * 2.6]], larg * 0.55, res, cor, luz)
      }
      afinar(x, pts, larg, res, cor, luz)
    }
  }

  function oTunel(t: Trecho): void {
    const { x, res, z, de, ate } = t
    const perto = res > PERTO
    const faixa = (d0: number, d1: number, cor: string): void => linha(x, c.paralela(de, ate, (d0 + d1) / 2), cor, abs(d1 - d0), 'butt')
    for (const l of [-1, 1]) {
      // A passagem de serviço: duas fiadas de laje.
      faixa(l * (VAO - PASSAGEM - 0.1), l * VAO, noTom(obra, -0.24))
      const d = l < 0 ? -VAO : VAO - PASSAGEM
      fiada(t, d, PASSAGEM / 2, 1.25, noTom(obra, -0.03), 520 + l)
      fiada(t, d + PASSAGEM / 2, PASSAGEM / 2, 1.1, noTom(obra, -0.03), 523 + l)
      // A parede, com um tom mais claro que a rocha.
      faixa(l * (VAO - 0.06), l * (VAO + PAREDE + 0.1), noTom(obra, -0.3))
      const w = l < 0 ? -VAO - PAREDE : VAO
      for (let k = 0; k < 3; k += 1) fiada(t, w + (k * PAREDE) / 3, PAREDE / 3, 1, noTom(obra, 0.05), 526 + k + l * 3)
    }
    // A sombra que a parede de cima joga no chão.
    for (let k = 0; k < 6; k += 1) faixa(-VAO, -VAO + 0.25 + k * 0.2, 'rgba(24,18,28,.09)')
    for (const l of [-1, 1]) {
      linha(x, c.paralela(de, ate, l * (VAO + (l < 0 ? 0.03 : 0.03))), alfa('#fff4da', 0.3), 0.08, 'butt')
      linha(x, c.paralela(de, ate, l * (VAO + PAREDE + 0.05)), alfa('#fff4da', 0.16), 0.08, 'butt')
    }
    pintarTrilho(x, res, z, c, { d: 0, leito: estilo.leito, pedras: estilo.brita, semente: 530 })
    if (!perto) return
    for (let i = floor(de * 1.4); i < ate * 1.4; i += 1) {
      const l = sorte(i, 1, 531) > 0.5 ? 1 : -1
      const [a, b] = c.aoLado((i + sorte(i, 2, 532)) / 1.4, l * (2.35 + sorte(i, 3, 533) * 1.2))
      if (naCaixa(a, b, 0.6, z) && sorte(i, 4, 534) > 0.45) pedra(x, res, a, b, 0.09 + sorte(i, 5, 535) ** 2 * 0.2, noTom(obra, -0.02), 640 + i)
    }
  }

  function canos({ x, res, c: k, de, ate }: Trecho, cor: string): void {
    for (const l of [-1, 1]) {
      const d = l * (VAO - 0.24)
      const t = tons(cor)
      linha(x, k.paralela(de, ate, d + 0.07), 'rgba(24,18,28,.4)', 0.18, 'butt')
      linha(x, k.paralela(de, ate, d), t.som, 0.15, 'butt')
      linha(x, k.paralela(de, ate, d - 0.03), t.luz, 0.05, 'butt')
      if (res > PERTO) for (let s = ceil(de / 2) * 2; s < ate; s += 2) linha(x, [k.aoLado(s, d - 0.13), k.aoLado(s, d + 0.13)], t.traco, 0.15, 'butt')
    }
  }

  function acenderLampioes({ x, res, z, de, ate }: Trecho): void {
    x.save()
    x.globalCompositeOperation = 'lighter'
    for (const s of lampioes(de - 12, ate + 12)) for (const l of [-1, 1]) {
      const [a, b] = c.aoLado(s, l * (VAO - 0.35))
      if (!naCaixa(a, b, 13, z)) continue
      mancha(x, a, b, 12, 10, estilo.claro, 0.1, 0.4)
      mancha(x, a, b, 4.3, 3.4, estilo.claro, 0.4, 0.28)
      mancha(x, a, b, 1.7, 1.35, estilo.claro, 0.4, 0.3)
    }
    x.restore()
    for (const s of lampioes(de - 1, ate + 1)) for (const l of [-1, 1]) {
      const [a, b] = c.aoLado(s, l * (VAO - 0.12))
      if (!naCaixa(a, b, 1, z)) continue
      x.save()
      x.translate(a, b)
      x.rotate(c.em(s).rumo)
      caixa(x, -0.3, -0.13 + l * 0.12, 0.6, 0.26, 0.06)
      pintar(x, res, COR.ferro, { traco: 0.05 })
      bola(x, 0, -l * 0.1, 0.23)
      pintar(x, res, COR.latao, { traco: 0.05 })
      bola(x, 0, -l * 0.1, res > PERTO ? 0.15 : 0.22)
      x.fillStyle = estilo.bico
      x.fill()
      x.restore()
    }
  }

  return {
    folga,
    async pintarRegiao(x, res, z) {
      const perto = res > PERTO
      const lista = bolsoes(z)
      await pontoAPonto(x, z, res > 20 ? 16 : perto ? min(10, res) : res * 0.5, chao(lista, perto ? 0.2 : 0.45))
      // O risco para no bolsão, até num que fica fora daqui: sem ele, o bloco vizinho pararia o mesmo risco noutro ponto.
      const [longe, dobro] = [ALCANCE_DO_RISCO, ALCANCE_DO_RISCO * 2]
      const doRisco = bolsoes({ x: z.x - longe, y: z.y - longe, w: z.w + dobro, h: z.h + dobro })
      const foraDoBolsao = (a: number, b: number): boolean => ateOBolsao(doRisco, a, b) > 0.4 && naRochaNua(a, b, 0.6)
      if (perto) lascas(x, z, 3.1, 0.3, 0.9, 550, 0.3)
      riscos(x, res, z, 27, 560, estilo.veio, noTom(rocha, -0.3), 0.34, foraDoBolsao)
      riscos(x, res, z, 19, 570, noTom(rocha, -0.36), noTom(rocha, 0.05), 0.3, foraDoBolsao)
      await respiro()
      estilo.naRocha?.(x, res, z, foraDoBolsao)
      await respiro()
      const trechos = c.trechos(z, 14).map(([de, ate]): Trecho => ({ x, res, z, c, de: floor(de / 2) * 2, ate: ceil(ate / 2) * 2 }))
      for (const t of trechos) {
        oTunel(t)
        await respiro()
        estilo.noChao?.(t)
        await pintarJa(x)
        if (estilo.cano !== undefined) canos(t, estilo.cano)
        estilo.naParede?.(t)
        await pintarJa(x)
      }
      x.fillStyle = estilo.escuro
      x.fillRect(z.x - 1, z.y - 1, z.w + 2, z.h + 2)
      for (const t of trechos) { acenderLampioes(t); estilo.porCima?.(t); await respiro() }
    },
  }
}

export async function criarTunel(lado: number, cor: string, tamanho: number): Promise<PlanoPintado> {
  return criarTunelCom(lado, tamanho, {
    rocha: cor, obra: cor, leito: mistura('#7d766d', cor, 0.3), brita: BRITA, veio: mistura(noTom(cor, 0.06), '#c9a468', 0.35), fundo: noTom(cor, -0.34),
    escuro: 'rgba(18,17,28,.42)', claro: '#c98a4a', bico: '#ffe9b0', cano: '#7a756e',
    // Poças rasas entre a linha e a passagem.
    noChao({ x, z, c, de, ate }) {
      for (let i = floor(de / 9); i <= ate / 9; i += 1) {
        const s = (i + sorte(i, 1, 580)) * 9
        const [a, b] = c.aoLado(s, (sorte(i, 2, 581) > 0.5 ? 1 : -1) * 2.95)
        if (sorte(i, 3, 582) < 0.45 || !naCaixa(a, b, 2, z)) continue
        const w = 0.6 + sorte(i, 4, 583) * 0.9
        x.beginPath()
        x.ellipse(a, b, w, 0.36, c.em(s).rumo, 0, PI * 2)
        x.fillStyle = '#39505a'
        x.fill()
        mancha(x, a - w * 0.3, b - 0.08, w * 0.5, 0.15, '#b9d4d8', 0.5)
      }
    },
  })
}
