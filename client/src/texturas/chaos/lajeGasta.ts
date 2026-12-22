/**
 * LAJE GASTA TOMADA PELO MATO (22/12/2026): o piso antigo que o chão está engolindo. Pedra solta de 4 a 6 lados, cada uma
 * de um tamanho, com um vão largo cheio de capim, de terra ou de areia. É o caminho da ruína, o pátio do templo e a praça
 * que ninguém varre; o mestre pinta a inteira no meio do caminho e a meio coberta na beira.
 *
 * COMO LÊ A 25% DE ZOOM: pontos cinzentos soltos num fundo verde (ou pardo), nunca uma malha. É o que separa esta laje da
 * pedra com musgo e do lajeado, que são pedra encostada em pedra com um fio de junta.
 *
 * A PEDRA SOME PEÇA A PEÇA, nunca em degradê: uma inteira, a vizinha já desbotada, a outra só com o risco da junta, a
 * outra faltando. Mancha larga de mato no ladrilho voltaria no mapa a cada 8 casas; peça por peça, ela se perde no meio
 * das outras.
 *
 * As pedras saem de um diagrama de potência no toro: três portes de semente, e cada célula perde cantos até ficar com
 * poucos lados. É o que dá pedra grande ao lado de miúda sem célula igual a célula (a lama rachada que o guia proíbe).
 */
import { fbm, hash, passoSuave, rgb, type Rgb } from '../ruido'
import { sorteador } from '../espalhar'
import { BLOCO, CASAS, chaoVelho, daTabela, fio, formaDaPeca, limitar, LUZ_X, LUZ_Y, MACIO, PERFIS, porPlaca, POR_CASA, puxar, tabelaDeRuido, volta, type CorDoChao, type Lado, type Peca, type Placa } from './_pisosGastos'

type Sorte = () => number
type Ponto = readonly [number, number]

interface Pedra extends Placa {
  readonly tom: Rgb
  /** Para que lado o tampo pende: clareia de um lado e escurece do outro. */
  readonly pende: Ponto
  /** O rumo das pinceladas e de onde ela lê o ruído. */
  readonly rumo: number
  readonly numero: number
  /** A camada que descascou: a reta do degrau e quanto o lado de lá clareia (0 = tampo inteiro). */
  readonly degrau: readonly [nx: number, ny: number, longe: number, luz: number]
  readonly musgo: number
  /** 0 = inteira, 1 = sumida: quanto o chão já cobriu. */
  readonly coberta: number
}

interface Capim {
  readonly pe: Rgb
  readonly ponta: Rgb
}

interface Versao {
  readonly semente: number
  /** Pedras tortas, ou a lajota quadrada de uma casa. */
  readonly quadrada: boolean
  readonly pedras: readonly Rgb[]
  /** O chão do vão: a parte funda, a clara e a mancha que sai por baixo. */
  readonly funda: Rgb
  readonly clara: Rgb
  readonly mancha: Rgb
  readonly sombra: Rgb
  readonly musgo: Rgb
  readonly capins: readonly Capim[]
  /** De cada 100 pedras, quantas ficam inteiras, desbotadas e só no risco da junta; o resto falta. */
  readonly ficam: readonly [inteiras: number, desbotadas: number, riscos: number]
  /** De quanto em quanto nasce um pé de mato, em casas; com que chance ele fica no vão (conforme a folga até a pedra) e por cima da pedra que some. */
  readonly espacoDoMato: number
  readonly noVao: (folga: number) => number
  readonly porCima: number
  /** De quantas lâminas é o pé mais ralo. */
  readonly laminas: number
  /** Quanto o chão do vão tem de grão e de risco de vento. */
  readonly aspereza: number
  readonly vento: number
  readonly pedriscos: number
  readonly vida: Parameters<typeof formaDaPeca>[5]
}

const entre = (sorte: Sorte, a: number, b: number): number => a + (b - a) * sorte()
const vezes = (c: Rgb, f: number): Rgb => [c[0] * f, c[1] * f, c[2] * f]

/** Corta o contorno pela reta: fica o lado de cá. */
function cortar(contorno: readonly Ponto[], nx: number, ny: number, longe: number): Ponto[] {
  const fica: Ponto[] = []
  contorno.forEach((a, i) => {
    const b = contorno[(i + 1) % contorno.length]
    const sa = nx * a[0] + ny * a[1] - longe
    const sb = nx * b[0] + ny * b[1] - longe
    if (sa <= 0) fica.push(a)
    if (sa < 0 === sb < 0) return
    const t = sa / (sa - sb)
    fica.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
  })
  return fica
}

/** Tira os cantos que menos contam até sobrarem `quantos`: o vão alarga onde o canto saiu, como no piso de verdade. */
function comPoucosCantos(contorno: readonly Ponto[], quantos: number): Ponto[] {
  const p = [...contorno]
  while (p.length > 3) {
    let menor = Infinity
    let qual = 0
    p.forEach((b, i) => {
      const a = p[(i + p.length - 1) % p.length]
      const c = p[(i + 1) % p.length]
      const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2
      if (area >= menor) return
      menor = area
      qual = i
    })
    if (p.length <= quantos && menor > 0.006) break
    p.splice(qual, 1)
  }
  return p
}

/** Os três portes de pedra: das grandes para as miúdas, que enchem o que sobrou. */
const PORTES = [
  { raio: [0.44, 0.52], dardos: 45 },
  { raio: [0.31, 0.41], dardos: 420 },
  { raio: [0.19, 0.27], dardos: 5000 },
] as const

interface Posto {
  readonly x: number
  readonly y: number
  readonly r: number
}

/** Se as duas pedras cabem. Pela conta mais curta: são centenas de milhares de pares, e a primeira cor sai na página. */
function folgada(p: Posto, q: Posto): boolean {
  const dx = Math.abs(p.x - q.x)
  const dy = Math.abs(p.y - q.y)
  const x = dx > CASAS / 2 ? CASAS - dx : dx
  const y = dy > CASAS / 2 ? CASAS - dy : dy
  const r = (p.r + q.r) * 0.94
  return x * x + y * y > r * r
}

function postos(semente: number): Posto[] {
  const sorte = sorteador(semente)
  const lugares: Posto[] = []
  for (const { raio, dardos } of PORTES) {
    for (let k = 0; k < dardos; k += 1) {
      const p = { x: sorte() * CASAS, y: sorte() * CASAS, r: entre(sorte, raio[0], raio[1]) }
      if (lugares.every((q) => folgada(p, q))) lugares.push(p)
    }
  }
  return lugares
}

/** Do contorno aos lados que a pintura lê: cada lado recua para abrir o vão, e cada quina perde uma lasca. */
function talhar(contorno: readonly Ponto[], recuo: (nx: number, ny: number, longe: number) => number, sorte: Sorte): Lado[] {
  const lados = contorno.map((a, i): Lado => {
    const b = contorno[(i + 1) % contorno.length]
    const comprimento = Math.hypot(b[0] - a[0], b[1] - a[1])
    const nx = (b[1] - a[1]) / comprimento
    const ny = -(b[0] - a[0]) / comprimento
    const longe = nx * a[0] + ny * a[1]
    return [nx, ny, longe - recuo(nx, ny, longe)]
  })
  const quinas = lados.flatMap(([bx, by, bl], i): Lado[] => {
    const [ax, ay, al] = lados[(i + lados.length - 1) % lados.length]
    const det = ax * by - ay * bx
    const lascada = sorte() < 0.22 ? entre(sorte, 0.08, 0.16) : entre(sorte, 0.012, 0.045)
    const rumo = Math.atan2(ay + by, ax + bx) + entre(sorte, -0.45, 0.45)
    if (Math.abs(det) < 0.2) return []
    const nx = Math.cos(rumo)
    const ny = Math.sin(rumo)
    return [[nx, ny, (nx * (al * by - bl * ay) + ny * (ax * bl - bx * al)) / det - lascada]]
  })
  return [...lados, ...quinas]
}

/** O contorno de cada pedra em volta do próprio meio, antes do recuo. */
function contornos(v: Versao, sorte: Sorte): { x: number; y: number; contorno: Ponto[]; recuo: Parameters<typeof talhar>[1] }[] {
  if (v.quadrada) {
    return Array.from({ length: CASAS * CASAS }, (_, i) => {
      const giro = entre(sorte, -0.035, 0.035)
      const [co, si] = [Math.cos(giro) * 0.5, Math.sin(giro) * 0.5]
      const contorno: Ponto[] = [[-co + si, -si - co], [co + si, si - co], [co - si, si + co], [-co - si, -si + co]]
      return { x: (i % CASAS) + 0.5 + entre(sorte, -0.012, 0.012), y: Math.floor(i / CASAS) + 0.5 + entre(sorte, -0.012, 0.012), contorno, recuo: () => entre(sorte, 0.03, 0.055) }
    })
  }
  const lugares = postos(v.semente)
  return lugares.map((s) => {
    let celula: Ponto[] = [[-1.2, -1.2], [1.2, -1.2], [1.2, 1.2], [-1.2, 1.2]]
    for (const o of lugares) {
      const dx = volta(o.x - s.x)
      const dy = volta(o.y - s.y)
      const longe = Math.hypot(dx, dy)
      if (longe > 0 && longe < 2) celula = cortar(celula, dx / longe, dy / longe, (longe * longe + s.r * s.r - o.r * o.r) / (2 * longe))
    }
    const poucos = comPoucosCantos(celula, 4 + Math.floor(sorte() * 2.6))
    const cx = poucos.reduce((soma, p) => soma + p[0], 0) / poucos.length
    const cy = poucos.reduce((soma, p) => soma + p[1], 0) / poucos.length
    const dentro = (p: Ponto): Ponto => [p[0] - cx, p[1] - cy]
    const cheia = celula.map(dentro)
    // O lado anda para fora até o meio do que o canto tirado deixou: senão a pedra de quatro lados fica sozinha no mato.
    const recuo = (nx: number, ny: number, longe: number): number => entre(sorte, 0.03, 0.072) - (Math.max(...cheia.map((p) => nx * p[0] + ny * p[1])) - longe) * 0.6
    return { x: s.x + cx, y: s.y + cy, contorno: poucos.map(dentro), recuo }
  })
}

/** Quanto o chão já cobriu a pedra: sorteada uma a uma, com um empurrão largo que junta as sumidas de duas em duas. */
function cobertaDe(v: Versao, x: number, y: number, sorte: Sorte): number {
  const conta = 50 + 34 * fbm(x / CASAS, y / CASAS, 6, 2, v.semente + 2) + entre(sorte, -46, 46)
  const [inteiras, desbotadas, riscos] = v.ficam
  if (conta < inteiras) return 0
  if (conta < inteiras + desbotadas) return entre(sorte, 0.3, 0.6)
  return conta < inteiras + desbotadas + riscos ? 1 : 2
}

function assentar(v: Versao): Pedra[] {
  const sorte = sorteador(v.semente + 1)
  return contornos(v, sorte).flatMap(({ x, y, contorno, recuo }, numero): Pedra[] => {
    const lados = talhar(contorno, recuo, sorte)
    const raio = Math.max(...contorno.map((p) => Math.hypot(p[0], p[1])))
    const rumoDoDegrau = sorte() * Math.PI * 2
    const inteira: Pedra = {
      x,
      y,
      raio,
      lados,
      tom: vezes(v.pedras[Math.floor(sorte() * v.pedras.length)], entre(sorte, 0.95, 1.05)),
      pende: [entre(sorte, -0.07, 0.07), entre(sorte, -0.07, 0.07)],
      rumo: sorte() * Math.PI,
      numero,
      degrau: [Math.cos(rumoDoDegrau), Math.sin(rumoDoDegrau), entre(sorte, -0.3, 0.5) * raio, sorte() < 0.5 ? entre(sorte, -0.055, 0.055) : 0],
      musgo: Math.max(0, entre(sorte, -0.6, 0.9)),
      coberta: cobertaDe(v, x, y, sorte),
    }
    // A laje partida: a racha atravessa a pedra, e as duas metades pendem cada uma para um lado.
    const parte = sorte()
    if (raio < 0.4 || parte > (v.quadrada ? 0.2 : 0.24)) return [inteira]
    const rumo = sorte() * Math.PI * 2
    const [nx, ny] = [Math.cos(rumo), Math.sin(rumo)]
    const meio = entre(sorte, -0.18, 0.18) * raio
    const vao = entre(sorte, 0.01, 0.022)
    const metade = (lado: 1 | -1): Pedra => {
      // O meio anda para dentro da metade que ficou, e os lados são medidos dali.
      const [mx, my] = [nx * lado, ny * lado]
      const anda = (meio * lado - raio * 0.8) / 2
      const solta = entre(sorte, 0, 0.012)
      return {
        ...inteira,
        x: x + mx * (anda - solta),
        y: y + my * (anda - solta),
        raio: raio * 1.12,
        lados: [...lados, [mx, my, meio * lado - vao / 2] as const].map(([ax, ay, longe]): Lado => [ax, ay, longe - (ax * mx + ay * my) * anda]),
        tom: vezes(inteira.tom, entre(sorte, 0.95, 1.01)),
        pende: [entre(sorte, -0.09, 0.09), entre(sorte, -0.09, 0.09)],
        numero: numero + (lado === 1 ? 0 : 500),
      }
    }
    return [metade(1), metade(-1)]
  })
}

/** Quanto o canto arredonda, a largura do chanfro e a altura da pedra (o quanto a sombra dela anda), em casas. */
const CANTO = 0.07
const CHANFRO = 0.05
const ALTURA = 0.032
/** Até onde a beira acesa clareia a pedra: a mais clara de todas ainda fica longe do branco. */
const CLARA = 1.17
/** A pedra miúda tem canto, chanfro e sombra do tamanho dela: com os da grande, o pedrisco vira só sombra. */
const porteDe = (p: Pedra): number => Math.min(1, Math.min(...p.lados.map((l) => l[2])) / 0.15)
/** Fora da borda, até onde a pedra ainda pinta alguma coisa (a sombra). */
const FORA = ALTURA + 0.035

/** Os três ruídos que toda pedra lê, cada uma do seu lugar e no seu rumo: a pincelada comprida, a onda da borda e o áspero. */
let prontos: { readonly pincel: Float32Array; readonly onda: Float32Array; readonly aspero: Float32Array } | null = null
const ruidos = (): NonNullable<typeof prontos> => (prontos ??= { pincel: tabelaDeRuido(5, 30, 4101), onda: tabelaDeRuido(8, 8, 4102), aspero: tabelaDeRuido(34, 34, 4103) })

/** A distância com o canto arredondado: perto da quina, onde dois lados mandam quase igual, a borda recua. */
const comCanto = (s1: number, s2: number, canto: number): number => {
  const quina = Math.max(0, canto - (s1 - s2))
  return s1 + (quina * quina) / (4 * canto)
}

function pintarPedra(p: Pedra, v: Versao): Peca {
  const olha = p.lados.map((l) => l[0] * LUZ_X + l[1] * LUZ_Y)
  const { pincel, onda, aspero } = ruidos()
  const co = Math.cos(p.rumo) * POR_CASA
  const si = Math.sin(p.rumo) * POR_CASA
  const deX = hash(p.numero, 1, v.semente) * 256
  const deY = hash(p.numero, 2, v.semente) * 256
  const [gx, gy, gl, gLuz] = p.degrau
  const beiraDoDegrau = gLuz === 0 ? 0 : (gx * LUZ_X + gy * LUZ_Y) * Math.sign(gLuz) * -0.07
  const some = p.coberta
  const deLado = [Math.cos(p.rumo * 2), Math.sin(p.rumo * 2)]
  const porte = porteDe(p)
  const canto = CANTO * porte
  return porPlaca(p, FORA * porte, ALTURA * porte, (tela, q, dx, dy, s1, s2, k1, k2, cai) => {
    const X = dx * POR_CASA + deX
    const Y = dy * POR_CASA + deY
    const treme = daTabela(onda, X, Y)
    const d = comCanto(s1, s2, canto) + treme * 0.034 * porte
    const i = q * 3
    const cobre = limitar(0.5 - d / MACIO, 0, 1)
    if (cobre < 1) {
      const sombra = passoSuave(0.034 * porte, -0.02 * porte, cai + treme * 0.034 * porte) * 0.6 * (1 - some)
      if (sombra > 0) puxar(tela, i, v.sombra[0], v.sombra[1], v.sombra[2], sombra)
      if (cobre <= 0) return
    }
    const a = dx * co + dy * si + deX
    const e = -dx * si + dy * co + deY
    const larga = daTabela(onda, X * 0.4 + 90, Y * 0.4 + 31)
    let luz = 1 + p.pende[0] * dx + p.pende[1] * dy + daTabela(pincel, a, e) * 0.11 + larga * 0.07
    // O áspero: o grão virado para a luz acende, o de costas apaga.
    luz += (daTabela(aspero, X + 1, Y + 1) - daTabela(aspero, X - 1, Y - 1)) * 0.045
    const chanfro = CHANFRO * porte * (1 + larga * 1.5)
    if (d > -chanfro) {
      const dobra = limitar((canto - (s1 - s2)) / canto, 0, 1) / 2
      const lado = olha[k1] * (1 - dobra) + olha[k2] * dobra
      const k = passoSuave(1, 0.5, -d / chanfro)
      luz += k * (lado > 0 ? 0.13 : 0.2) * lado * (1 - some * 0.6)
      if (lado > 0.15) luz += 0.07 * lado * passoSuave(0.024 * porte, 0.01 * porte, -d) * (1 - some)
    }
    if (gLuz !== 0) {
      const aoDegrau = gx * dx + gy * dy - gl + treme * 0.13 + daTabela(aspero, X, Y) * 0.02
      luz += gLuz * passoSuave(-0.006, 0.006, aoDegrau) + beiraDoDegrau * Math.max(0, 1 - Math.abs(aoDegrau) / 0.014)
    }
    luz = Math.min(luz, CLARA)
    const verde = p.musgo * passoSuave(0.17, 0, -d - larga * 0.26) * 0.6
    let r = (p.tom[0] + (v.musgo[0] - p.tom[0]) * verde) * luz
    let g = (p.tom[1] + (v.musgo[1] - p.tom[1]) * verde) * luz
    let b = (p.tom[2] + (v.musgo[2] - p.tom[2]) * verde) * luz
    if (some > 0) {
      // O véu apaga por igual; por cima dele, o chão entra por um lado só, em línguas de beira firme. Pelos quatro, a
      // pedra viraria quadro com moldura.
      const entra = (deLado[0] * dx + deLado[1] * dy) * 0.55 - 0.03 + larga * 0.3 + treme * 0.05
      const veu = limitar(some + treme * 0.2 + passoSuave(0.01, -0.01, -d - entra), 0, 1)
      r += (v.clara[0] - r) * veu
      g += (v.clara[1] - g) * veu
      b += (v.clara[2] - b) * veu
    }
    puxar(tela, i, r, g, b, cobre)
  })
}

/** O que sobra da pedra que o chão cobriu quase toda: o risco da junta, comido aos pedaços. */
function pintarRisco(p: Pedra, v: Versao): Peca {
  const { onda } = ruidos()
  const deX = hash(p.numero, 3, v.semente) * 256
  return porPlaca(p, 0.03, 0, (tela, q, dx, dy, s1, s2) => {
    const X = dx * POR_CASA + deX
    const Y = dy * POR_CASA
    const d = comCanto(s1, s2, CANTO) + daTabela(onda, X, Y) * 0.05
    const fio = Math.max(0, 1 - Math.abs(d) / 0.017) * passoSuave(-0.16, 0.12, daTabela(onda, X * 0.5, Y * 0.5 + 70))
    if (fio > 0) puxar(tela, q * 3, v.sombra[0], v.sombra[1], v.sombra[2], fio * 0.6)
    if (d < 0) puxar(tela, q * 3, p.tom[0], p.tom[1], p.tom[2], 0.16)
  })
}

/** A distância com sinal até a borda da pedra, em linha reta (sem o tremido): serve para plantar. */
const ateABorda = (p: Pedra, dx: number, dy: number): number => p.lados.reduce((d, [nx, ny, longe]) => Math.max(d, nx * dx + ny * dy - longe), -Infinity)

/** A trinca que entra pela borda e morre no meio da pedra: um fio escuro com a beira de baixo acesa. */
function trincas(p: Pedra, v: Versao): Peca[] {
  const s = (q: number): number => hash(p.numero, q, v.semente + 7)
  if (p.coberta > 0.4 || p.raio < 0.28 || s(0) > 0.4) return []
  let rumo = s(1) * Math.PI * 2
  let longe = p.raio
  while (longe > 0 && ateABorda(p, Math.cos(rumo) * longe, Math.sin(rumo) * longe) > -0.008) longe -= 0.02
  let x = p.x + Math.cos(rumo) * longe
  let y = p.y + Math.sin(rumo) * longe
  rumo += Math.PI + (s(2) - 0.5) * 0.8
  const partes = 3
  const escuro = vezes(p.tom, 0.68)
  const claro = vezes(p.tom, 1.13)
  const pecas: Peca[] = []
  for (let k = 0; k < partes; k += 1) {
    const comprimento = (longe * (0.8 + 0.7 * s(4))) / partes
    const comum = { rumo, comprimento: comprimento * 1.1, curva: (s(20 + k) - 0.5) * 0.12, perfil: k === partes - 1 ? PERFIS.lasca : PERFIS.risco, dobra: 0, altura: 0, forca: 0, sombra: v.sombra }
    const meiaLargura = 0.0105 - 0.002 * k
    pecas.push(fio({ ...comum, x: x + 0.01, y: y + 0.009, meiaLargura, pe: claro, ponta: claro, alfa: 0.6 }), fio({ ...comum, x, y, meiaLargura, pe: escuro, ponta: escuro, alfa: 0.85 }))
    x += Math.cos(rumo) * comprimento
    y += Math.sin(rumo) * comprimento
    rumo += (s(5 + k) - 0.5) * 1.5
  }
  return pecas
}

/** As pedras que chegam em cada casa, para achar depressa a mais perto de um ponto. */
function vizinhanca(pedras: readonly Pedra[]): (x: number, y: number) => { perto: number; coberta: number } {
  const casas: Pedra[][] = Array.from({ length: CASAS * CASAS }, () => [])
  for (const p of pedras) {
    const r = p.raio + 0.1
    for (let y = Math.floor(p.y - r); y <= Math.floor(p.y + r); y += 1) for (let x = Math.floor(p.x - r); x <= Math.floor(p.x + r); x += 1) casas[(y & (CASAS - 1)) * CASAS + (x & (CASAS - 1))].push(p)
  }
  return (x, y) => {
    let perto = 0.3
    let coberta = 2
    for (const p of casas[Math.floor(y) * CASAS + Math.floor(x)]) {
      const d = ateABorda(p, volta(x - p.x), volta(y - p.y))
      if (d >= perto) continue
      perto = d
      coberta = p.coberta
    }
    return { perto, coberta }
  }
}

/** As touceiras miúdas: no vão, com as pontas por cima da beira das pedras, e por cima da pedra que já some. */
function plantarMato(v: Versao, onde: ReturnType<typeof vizinhanca>): Peca[] {
  const sorte = sorteador(v.semente + 11)
  const pecas: Peca[] = []
  const porLado = Math.round(CASAS / v.espacoDoMato)
  const passo = CASAS / porLado
  for (let vez = 0; vez < porLado * porLado; vez += 1) {
    // Um pé por quadradinho, solto dentro dele: cobre o vão por igual com menos lâmina do que o sorteio puro.
    const x = (((vez * 7) % porLado) + sorte()) * passo
    const y = (Math.floor(vez / porLado) + sorte()) * passo
    const { perto, coberta } = onde(x % CASAS, y % CASAS)
    // Por cima da pedra desbotada, ralo; por cima da que só tem o risco, cheio, menos em cima do próprio risco.
    const naJunta = coberta === 1 && Math.abs(perto) < 0.028
    if (sorte() > (perto > -0.012 && coberta !== 1 ? v.noVao(perto) : naJunta ? 0 : v.porCima * (coberta === 1 ? 1 : coberta > 0 ? 0.35 : 0))) continue
    const tamanho = (0.13 + 0.11 * limitar(perto / 0.12, 0, 1)) * entre(sorte, 0.75, 1.25)
    // O rumo vem do lugar: as vizinhas pendem juntas, como capim que o vento penteou, e não como confete.
    const rumo = fbm(x / CASAS, y / CASAS, 6, 2, v.semente + 12) * Math.PI * 4 + entre(sorte, -1.1, 1.1)
    const cor = v.capins[Math.floor(sorte() ** 1.4 * v.capins.length)]
    const laminas = v.laminas + Math.floor(sorte() * 3)
    const curva = entre(sorte, -0.35, 0.35)
    for (let k = 0; k < laminas; k += 1) {
      const lado = (k - (laminas - 1) / 2) / laminas
      const luz = entre(sorte, 0.95, 1.05)
      pecas.push(
        fio({
          x: x - Math.sin(rumo) * lado * 0.13 + entre(sorte, -0.02, 0.02),
          y: y + Math.cos(rumo) * lado * 0.13 + entre(sorte, -0.02, 0.02),
          rumo: rumo + lado * 0.9 + entre(sorte, -0.32, 0.32),
          comprimento: tamanho * entre(sorte, 0.7, 1.2),
          meiaLargura: entre(sorte, 0.02, 0.03),
          curva: curva + lado * 0.5,
          perfil: PERFIS.lamina,
          pe: vezes(cor.pe, luz),
          ponta: vezes(cor.ponta, luz),
          alfa: 1,
          dobra: 0.02,
          altura: 0.014,
          forca: 0.18,
          sombra: v.sombra,
        }),
      )
    }
  }
  return pecas
}

/** A lasca de pedra solta no vão. */
function pedriscos(v: Versao, onde: ReturnType<typeof vizinhanca>): Pedra[] {
  const sorte = sorteador(v.semente + 13)
  const miudas: Pedra[] = []
  let ninho: Ponto = [0, 0]
  for (let vez = 0; miudas.length < v.pedriscos && vez < v.pedriscos * 12; vez += 1) {
    // Em ninhos: solto por igual, o pedrisco vira bolinha de estampa.
    if (vez % 7 === 0) ninho = [sorte() * CASAS, sorte() * CASAS]
    const longeDoNinho = 0.42 * sorte() ** 1.5
    const rumoDoNinho = sorte() * Math.PI * 2
    const x = (ninho[0] + Math.cos(rumoDoNinho) * longeDoNinho + CASAS) % CASAS
    const y = (ninho[1] + Math.sin(rumoDoNinho) * longeDoNinho + CASAS) % CASAS
    const raio = 0.026 + 0.05 * sorte() ** 2
    const { perto, coberta } = onde(x, y)
    if (perto < raio * 0.6 && coberta < 1) continue
    const cantos = 4 + Math.floor(sorte() * 2)
    const comeco = sorte() * Math.PI * 2
    const contorno = Array.from({ length: cantos }, (_, i): Ponto => {
      const t = comeco + ((i + entre(sorte, -0.25, 0.25)) / cantos) * Math.PI * 2
      return [Math.cos(t) * raio, Math.sin(t) * raio * 0.8]
    })
    const lados = contorno.map((a, i): Lado => {
      const b = contorno[(i + 1) % cantos]
      const longe = Math.hypot(b[0] - a[0], b[1] - a[1])
      const [nx, ny] = [(b[1] - a[1]) / longe, -(b[0] - a[0]) / longe]
      return [nx, ny, nx * a[0] + ny * a[1]]
    })
    miudas.push({ x, y, raio, lados, tom: vezes(v.pedras[Math.floor(sorte() * v.pedras.length)], entre(sorte, 0.98, 1.08)), pende: [0, 0], rumo: 0, numero: 900 + miudas.length, degrau: [1, 0, 0, 0], musgo: 0, coberta: 0 })
  }
  return miudas
}

function gasta(v: Versao): CorDoChao {
  const s = v.semente
  /** Um canal da cor do chão do vão: da funda para a clara, e daí para a mancha. */
  const daTerra = (canal: 0 | 1 | 2, k: number, m: number): number => {
    const cor = v.funda[canal] + (v.clara[canal] - v.funda[canal]) * k
    return cor + (v.mancha[canal] - cor) * m
  }
  return chaoVelho({
    semente: s,
    grao: 0.03,
    fundo: ({ tela }, x0, y0) => {
      const { pincel, onda, aspero } = ruidos()
      // A mistura das cores é larga: uma conta a cada 2 x 2 texels basta, e o fundo quase todo fica debaixo de alguma peça.
      for (let q = 0; q < (BLOCO * BLOCO) / 4; q += 1) {
        const dx = (q % (BLOCO / 2)) * 2
        const dy = Math.floor(q / (BLOCO / 2)) * 2
        const x = x0 + dx
        const y = y0 + dy
        const k = passoSuave(-0.4, 0.4, daTabela(onda, x * 0.75 + s, y * 0.75) + daTabela(onda, x + 13, y + 57) * 0.35 + daTabela(pincel, x + y, x - y) * 0.3)
        const m = passoSuave(0.02, 0.26, daTabela(onda, x * 0.25 + 120, y * 0.25 + s) + daTabela(onda, x * 0.5 + 40, y * 0.5 + 90) * 0.35) * 0.8
        const r = daTerra(0, k, m)
        const g = daTerra(1, k, m)
        const b = daTerra(2, k, m)
        for (let e = 0; e < 4; e += 1) {
          const tx = x + (e & 1)
          const ty = y + (e >> 1)
          // O relevo do chão nu. Debaixo do mato cerrado ninguém o vê, e ele custa caro.
          const luz = v.aspereza === 0 ? 1 : 1 + (daTabela(aspero, tx + 1, ty + 1) - daTabela(aspero, tx - 1, ty - 1)) * v.aspereza + (daTabela(pincel, tx + 2, ty + 2) - daTabela(pincel, tx - 2, ty - 2)) * v.vento
          const i = ((dy + (e >> 1)) * BLOCO + dx + (e & 1)) * 3
          tela[i] = r * luz
          tela[i + 1] = g * luz
          tela[i + 2] = b * luz
        }
      }
    },
    pecas: () => {
      const pedras = assentar(v)
      const visiveis = pedras.filter((p) => p.coberta < 1)
      const onde = vizinhanca(pedras.filter((p) => p.coberta <= 1))
      return [
        ...pedras.filter((p) => p.coberta === 1).map((p) => pintarRisco(p, v)),
        ...[...pedriscos(v, onde), ...visiveis].map((p) => pintarPedra(p, v)),
        ...visiveis.flatMap((p) => trincas(p, v)),
        ...plantarMato(v, onde),
      ]
    },
  })
}

const capim = (pe: string, ponta: string): Capim => ({ pe: rgb(pe), ponta: rgb(ponta) })
/** Cinza-esverdeadas e bege-acinzentadas, meio a meio. A mais clara fica perto das outras: sozinha, ela se repete no mapa. */
const PEDRAS = ['#939783', '#9a9d89', '#8d917d', '#9f9b84', '#a49e87', '#97957f'].map(rgb)

const NO_MATO: Versao = {
  semente: 11111,
  quadrada: false,
  pedras: PEDRAS,
  funda: rgb('#64904f'),
  clara: rgb('#6f9c59'),
  mancha: rgb('#7d8253'),
  sombra: rgb('#547544'),
  musgo: rgb('#7c935c'),
  capins: [capim('#6c9b57', '#7eab63'), capim('#719f5b', '#85b169'), capim('#679552', '#77a35c'), capim('#7d9e5b', '#94ae6d')],
  ficam: [Infinity, 0, 0],
  espacoDoMato: 0.14,
  noVao: () => 1,
  porCima: 0,
  laminas: 3,
  aspereza: 0,
  vento: 0,
  pedriscos: 40,
  vida: { tom: [4, 2, -4], luz: 0.015, moita: [-8, -5, -7], broto: [6, 6, 3], meio: rgb('#86986f'), ralo: 0.85 },
}
const MEIO_MATO: Versao = { ...NO_MATO, semente: 11121, ficam: [40, 24, 16], porCima: 0.85, pedriscos: 30, vida: { ...NO_MATO.vida, meio: rgb('#7b9963') } }
const MEIA_TERRA: Versao = {
  ...NO_MATO,
  semente: 11531,
  funda: rgb('#83724f'),
  clara: rgb('#927f5f'),
  mancha: rgb('#9c8a69'),
  sombra: rgb('#5f5139'),
  musgo: rgb('#7f7f5c'),
  pedras: ['#959786', '#9d9c8b', '#a29b85', '#a69d88', '#918f7d'].map(rgb),
  capins: [capim('#6f8c52', '#89a665'), capim('#7a8d55', '#97a76c')],
  ficam: [42, 22, 14],
  espacoDoMato: 0.16,
  // Na terra o mato só pega onde a pedra segura a umidade: encostado nela.
  noVao: (folga) => 0.26 * passoSuave(0.16, 0.02, folga),
  porCima: 0,
  laminas: 5,
  aspereza: 0.11,
  vento: 0.03,
  pedriscos: 190,
  vida: { tom: [5, 2, -4], luz: 0.02, moita: [-6, -6, -6], broto: [5, 4, 2], meio: rgb('#8f8569'), ralo: 0.8 },
}
const MEIA_AREIA: Versao = {
  ...NO_MATO,
  semente: 11441,
  funda: rgb('#d2bf90'),
  clara: rgb('#decea1'),
  mancha: rgb('#dfd1a6'),
  sombra: rgb('#a8946a'),
  musgo: rgb('#b5a67f'),
  pedras: ['#b2ab94', '#bbb098', '#c2b397', '#aba48c', '#beb092'].map(rgb),
  capins: [capim('#a39a63', '#bdb27a'), capim('#988f5a', '#b1a56d')],
  ficam: [42, 22, 14],
  espacoDoMato: 0.16,
  noVao: (folga) => 0.07 * passoSuave(0.16, 0.02, folga),
  porCima: 0,
  laminas: 5,
  aspereza: 0.04,
  vento: 0.07,
  pedriscos: 110,
  vida: { tom: [4, 2, -4], luz: 0.02, moita: [-6, -6, -6], broto: [4, 4, 3], meio: rgb('#cbbc96'), ralo: 0.8 },
}
/** Na lajota quadrada a cor que destoa salta: os tons do pátio são os mais próximos entre si. */
const PATIO: Versao = { ...NO_MATO, semente: 11551, quadrada: true, pedras: ['#949884', '#9a9b87', '#90937f', '#9b9883', '#96957f'].map(rgb), espacoDoMato: 0.11, pedriscos: 30, vida: { ...NO_MATO.vida, meio: rgb('#889673') } }

const forma = (id: string, nome: string, v: Versao): ReturnType<typeof formaDaPeca> => formaDaPeca('laje-gasta', 'Laje gasta', id, nome, gasta(v), v.vida)

export const textura = forma('laje-gasta', 'Com mato na junta', NO_MATO)
export const mato = forma('laje-gasta-mato', 'Meio coberta de mato', MEIO_MATO)
export const terra = forma('laje-gasta-terra', 'Meio coberta de terra', MEIA_TERRA)
export const areia = forma('laje-gasta-areia', 'Meio coberta de areia', MEIA_AREIA)
export const patio = forma('laje-gasta-patio', 'Lajota de pátio', PATIO)
