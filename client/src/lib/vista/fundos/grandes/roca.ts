/**
 * AS ROÇAS AO LONGO DE UMA ESTRADA: talhões de tamanhos e plantas diferentes, em até duas fileiras, que acompanham a curva dela. Cada
 * um tem beira torta, sulco no sentido dele e, de perto, o que está plantado. `lotear` decide onde fica cada um; `pintarTalhao`, como é.
 */
import { alfa, bola, forma, linha, mancha, mistura, rgb, sorteio, tons, type Ctx, type Ponto } from '../pincel'
import type { Caminho } from './caminho'
import { PERTO } from './mato'
import { ruido, sorte, type Caixa } from './plano'

const { abs, ceil, max, min, sin } = Math

export type Planta = 'arada' | 'trigo' | 'restolho' | 'horta' | 'milho' | 'alfafa' | 'lavanda'

interface FichaDaPlanta {
  readonly chao: string
  readonly risco: string
  readonly claro: string
  /** De quanto em quanto vem um sulco, em casas, e a largura do risco. */
  readonly passo: number
  readonly larg: number
}
const FICHA: Readonly<Record<Planta, FichaDaPlanta>> = {
  arada: { chao: '#bf9468', risco: '#a2774e', claro: '#d1a97d', passo: 0.85, larg: 0.3 },
  trigo: { chao: '#d6bd76', risco: '#c4a55f', claro: '#e6d191', passo: 0.8, larg: 0.26 },
  restolho: { chao: '#d9c78f', risco: '#cdb87b', claro: '#e4d6a4', passo: 2.4, larg: 1.2 },
  horta: { chao: '#b08d62', risco: '#78ab61', claro: '#98c67f', passo: 1.25, larg: 0.62 },
  milho: { chao: '#9aa361', risco: '#719a50', claro: '#93b767', passo: 1, larg: 0.52 },
  alfafa: { chao: '#93bd72', risco: '#84b065', claro: '#a4cb83', passo: 2.6, larg: 1.3 },
  lavanda: { chao: '#a9a183', risco: '#9c8dba', claro: '#b9abcf', passo: 1.25, larg: 0.66 },
}
/** A sorte de cada planta: a lavanda é rara. */
const SORTE_DA_PLANTA: readonly (readonly [Planta, number])[] = [['trigo', 0.2], ['arada', 0.38], ['horta', 0.55], ['alfafa', 0.72], ['restolho', 0.86], ['milho', 0.96], ['lavanda', 1]]

export interface Talhao {
  readonly s0: number
  readonly s1: number
  /** Do lado da estrada para fora; o sinal é o lado. */
  readonly d0: number
  readonly d1: number
  readonly planta: Planta
  readonly atravessado: boolean
  readonly semente: number
  readonly beira: readonly Ponto[]
  readonly meio: Ponto
  readonly raio: number
}

/** A beira torta: o retângulo em (s, d), com uma ondinha, passado para o mapa pela curva da estrada. */
function contornar(c: Caminho, s0: number, s1: number, d0: number, d1: number, semente: number): Ponto[] {
  const treme = (k: number, i: number): number => (ruido(k * 0.23, semente * 1.31 + i * 7, 130) - 0.5) * 1.5
  const pts: Ponto[] = []
  const lado = (de: Ponto, ate: Ponto, i: number): void => {
    const n = max(2, ceil((abs(ate[0] - de[0]) + abs(ate[1] - de[1])) / 2.4))
    for (let k = 0; k < n; k += 1) {
      const f = k / n
      pts.push(c.aoLado(de[0] + (ate[0] - de[0]) * f + (i % 2 === 0 ? 0 : treme(k, i)), de[1] + (ate[1] - de[1]) * f + (i % 2 === 0 ? treme(k, i) : 0)))
    }
  }
  const quina = (s: number, d: number, i: number): Ponto => [s + (sorte(semente, i, 131) - 0.5) * 1.6, d + (sorte(semente, i, 132) - 0.5) * 1.4]
  const [a, b, e, f] = [quina(s0, d0, 0), quina(s1, d0, 1), quina(s1, d1, 2), quina(s0, d1, 3)]
  lado(a, b, 0)
  lado(b, e, 1)
  lado(e, f, 2)
  lado(f, a, 3)
  return pts
}

export interface PedidoDeRocas {
  /** De que distância da estrada a primeira fileira começa. */
  readonly comeca: number
  /** Quanto de roça há em cada trecho: 0 = nenhuma, 1 = uma emendada na outra. */
  readonly quanto: (s: number, lado: 1 | -1) => number
  /** Pode plantar aqui? (longe do riacho, da casa, da outra estrada) */
  readonly livre: (a: number, b: number) => boolean
}

/** Reparte a beira da estrada em talhões, do meio do mapa para fora: mapa maior ganha mais roça, e as do meio não mudam. */
export function lotear(c: Caminho, { comeca, quanto, livre }: PedidoDeRocas): readonly Talhao[] {
  const saida: Talhao[] = []
  const tentar = (s0: number, s1: number, d0: number, d1: number, semente: number): boolean => {
    const dobra = max(c.em(s0).dobra * d1, c.em(s1).dobra * d1, c.em((s0 + s1) / 2).dobra * d1)
    if (dobra > 0.62) return false
    for (let i = 0; i <= 4; i += 1) for (let j = 0; j <= 3; j += 1) if (!livre(...c.aoLado(s0 + ((s1 - s0) * i) / 4, d0 + ((d1 - d0) * j) / 3))) return false
    const beira = contornar(c, s0, s1, d0, d1, semente)
    const meio = c.aoLado((s0 + s1) / 2, (d0 + d1) / 2)
    const planta = SORTE_DA_PLANTA.find(([, ate]) => sorte(semente, 1, 133) <= ate)?.[0] ?? 'trigo'
    saida.push({ s0, s1, d0, d1, planta, atravessado: sorte(semente, 2, 134) > 0.55, semente, beira, meio, raio: max(...beira.map(([a, b]) => Math.hypot(a - meio[0], b - meio[1]))) })
    return true
  }
  for (const lado of [1, -1] as const) for (const sentido of [1, -1] as const) {
    let s = sentido * 1.5
    for (let i = 0; i < 90 && s > c.de + 20 && s < c.ate - 20; i += 1) {
      const n = i * 4 + (lado > 0 ? 0 : 1) + (sentido > 0 ? 0 : 2)
      if (sorte(n, 3, 135) > quanto(s, lado)) { s += sentido * 7; continue }
      const comp = 11 + sorte(n, 4, 136) * 19
      const fundo = 9 + sorte(n, 5, 137) * 10
      const [de, ate] = sentido > 0 ? [s, s + comp] : [s - comp, s]
      const [d0, d1] = [comeca * lado, (comeca + fundo) * lado]
      if (tentar(de, ate, d0, d1, 1000 + n)) {
        if (sorte(n, 6, 138) > 0.42) {
          const longe = comeca + fundo + 1.5
          const mais = 8 + sorte(n, 7, 139) * 12
          if (comp > 20 && sorte(n, 8, 140) > 0.4) {
            const parte = de + comp * (0.38 + sorte(n, 9, 141) * 0.24)
            tentar(de, parte - 0.7, longe * lado, (longe + mais) * lado, 2000 + n)
            tentar(parte + 0.7, ate, longe * lado, (longe + mais * 0.82) * lado, 3000 + n)
          } else tentar(de + 1, ate - 1, longe * lado, (longe + mais) * lado, 4000 + n)
        }
        s += sentido * (comp + (sorte(n, 10, 142) > 0.72 ? 5 : 1.5))
      } else s += sentido * 5
    }
  }
  return saida
}

/** Está dentro de um talhão, com `folga` em volta? `s` e `d` são os da estrada dele. */
export const noTalhao = (t: Talhao, s: number, d: number, folga: number): boolean =>
  s > t.s0 - folga && s < t.s1 + folga && d > min(t.d0, t.d1) - folga && d < max(t.d0, t.d1) + folga

export const talhaoNaCaixa = (t: Talhao, z: Caixa): boolean => t.meio[0] + t.raio + 2 > z.x && t.meio[0] - t.raio - 2 < z.x + z.w && t.meio[1] + t.raio + 2 > z.y && t.meio[1] - t.raio - 2 < z.y + z.h

function plantado(x: Ctx, t: Talhao, ponto: (u: number, v: number) => [number, number], z: Caixa, comp: number, fundo: number, passo: number): void {
  const r = sorteio(t.semente)
  const f = FICHA[t.planta]
  const deQuanto = t.planta === 'horta' ? 0.72 : t.planta === 'lavanda' ? 0.42 : t.planta === 'milho' ? 0.5 : 0.34
  for (let v = passo / 2; v < fundo; v += passo) for (let u = 0.3; u < comp; u += deQuanto) {
    const [k, q, l] = [r(), r(), r()]
    const [a, b] = ponto(u + (k - 0.5) * 0.2, v + (q - 0.5) * 0.16)
    if (a < z.x - 1 || a > z.x + z.w + 1 || b < z.y - 1 || b > z.y + z.h + 1) continue
    if (t.planta === 'horta') {
      mancha(x, a + 0.08, b + 0.1, 0.34, 0.3, '#3d3020', 0.4)
      bola(x, a, b, 0.2 + l * 0.09)
      x.fillStyle = mistura(f.risco, '#456f3a', 0.45)
      x.fill()
      bola(x, a - 0.03, b - 0.04, 0.15 + l * 0.07)
      x.fillStyle = k > 0.5 ? f.risco : f.claro
      x.fill()
      bola(x, a - 0.05, b - 0.06, 0.06)
      x.fillStyle = tons(f.claro).luz
      x.fill()
    } else if (t.planta === 'arada') {
      if (k > 0.5) continue
      x.fillStyle = alfa(l > 0.5 ? f.claro : tons(f.risco).som, 0.7)
      x.beginPath()
      x.ellipse(a, b, 0.05 + l * 0.05, 0.04, q * 3, 0, 6.3)
      x.fill()
    } else {
      x.strokeStyle = alfa(l > 0.6 ? tons(f.claro).luz : l > 0.25 ? f.claro : mistura(f.risco, '#3f4a2a', 0.35), 0.85)
      x.lineWidth = t.planta === 'milho' ? 0.06 : 0.04
      x.lineCap = 'round'
      x.beginPath()
      const alto = t.planta === 'milho' ? 0.3 : 0.2
      for (const e of [-1, 0, 1]) { x.moveTo(a + e * 0.04, b + 0.05); x.lineTo(a + e * (0.1 + k * 0.05), b - alto * (0.6 + q * 0.6)) }
      x.stroke()
    }
  }
}

export function pintarTalhao(x: Ctx, res: number, z: Caixa, c: Caminho, t: Talhao, grama: string): void {
  const f = FICHA[t.planta]
  const perto = res > PERTO
  const chao = mistura(f.chao, grama, 0.1)
  const contorno = tons(mistura(chao, grama, 0.4)).traco
  x.save()
  forma(x, t.beira)
  // A beira de mato pisado que separa o talhão da grama.
  x.strokeStyle = alfa(mistura(grama, '#8d8a4e', 0.45), 0.55)
  x.lineWidth = 0.9
  x.stroke()
  x.fillStyle = chao
  x.fill()
  x.save()
  x.clip()
  const [comp, fundo] = [abs(t.s1 - t.s0) + 3, abs(t.d1 - t.d0) + 3]
  const sinal = t.d1 > t.d0 ? 1 : -1
  const [s0, d0] = [min(t.s0, t.s1) - 1.5, t.d0 - 1.5 * sinal]
  // (u, v): u ao longo do sulco, v de um sulco para o outro.
  const [longo, curto] = t.atravessado ? [fundo, comp] : [comp, fundo]
  const ponto = (u: number, v: number): [number, number] => (t.atravessado ? c.aoLado(s0 + v, d0 + u * sinal) : c.aoLado(s0 + u, d0 + v * sinal))
  for (let v = f.passo / 2, i = 0; v < curto; v += f.passo, i += 1) {
    const n = t.atravessado ? 4 : max(3, ceil(longo / 2.5))
    const linhaEm = (o: number): Ponto[] => Array.from({ length: n + 1 }, (_, k): Ponto => ponto((longo * k) / n, v + o + sin(k * 1.7 + i) * 0.03))
    linha(x, linhaEm(0), alfa(f.risco, 0.55 + 0.35 * sorte(i, t.semente, 143)), f.larg, 'butt')
    if (f.larg < 1) linha(x, linhaEm(f.larg * 0.62), alfa(f.claro, 0.6), f.larg * 0.42, 'butt')
  }
  // Manchas largas: a terra nunca tem um tom só.
  const r = sorteio(t.semente + 5)
  for (let i = 0; i < 7; i += 1) {
    const [a, b] = ponto(r() * longo, r() * curto)
    mancha(x, a, b, 2.5 + r() * 4, 2 + r() * 3, r() > 0.5 ? tons(chao).luz : tons(chao).som, 0.16 + r() * 0.14)
  }
  if (perto) plantado(x, t, ponto, z, longo, curto, f.passo)
  if (t.planta === 'restolho') fardos(x, t, ponto, longo, curto)
  x.restore()
  forma(x, t.beira)
  x.strokeStyle = alfa(contorno, 0.42)
  x.lineWidth = 0.14
  x.stroke()
  x.restore()
}

/** Os fardos redondos que ficam no campo depois da colheita. */
function fardos(x: Ctx, t: Talhao, ponto: (u: number, v: number) => [number, number], comp: number, fundo: number): void {
  const palha = '#d2b160'
  for (let v = 3; v < fundo - 2; v += 4.8) for (let u = 3; u < comp - 2; u += 5.6) {
    if (sorte(ceil(u), ceil(v) + t.semente, 144) < 0.3) continue
    const [a, b] = ponto(u + (sorte(ceil(v), ceil(u), 145) - 0.5) * 2, v + (sorte(ceil(u), ceil(v), 146) - 0.5) * 1.2)
    mancha(x, a + 0.3, b + 0.38, 0.95, 0.85, '#4d4020', 0.5)
    bola(x, a, b, 0.62)
    x.fillStyle = palha
    x.fill()
    x.strokeStyle = tons(palha).traco
    x.lineWidth = 0.07
    x.stroke()
    bola(x, a - 0.1, b - 0.12, 0.4)
    x.fillStyle = alfa(tons(palha).luz, 0.75)
    x.fill()
    x.strokeStyle = alfa(tons(palha).traco, 0.4)
    x.lineWidth = 0.04
    for (const q of [0.45, 0.28, 0.12]) { bola(x, a, b, q); x.stroke() }
  }
}

/** A cor média do talhão, para quem só quer saber o tom (o chão embaixo dele). */
export const tomDoTalhao = (t: Talhao): readonly number[] => rgb(FICHA[t.planta].chao)
