/**
 * A PEDRA DE BEIRA vista de cima (22/12/2026; não é carimbo): a peça das três pedras que encostam em alguma coisa, na
 * parede (`pedrasNoPeDaParede.ts`), na água (`pedraDeMargem.ts`) e debaixo dela (`pedraSubmersa.ts`).
 *
 * A silhueta é a de `_rocha.ts`, com os lados escritos à mão. O que muda é a quina: ali ela tem sempre a mesma largura, e
 * toda pedra sai lascada. Aqui `macio` diz quanto um plano escorrega no outro: baixo é a pedra de facetas, alto é o seixo
 * rolado. O tom sai da mesma luz dos móveis, de cima à esquerda, e não gira.
 */
import { hash, misturar, rgb, type Rgb } from '../../texturas/ruido'
import { cadeia, dentroDe, type Caixa, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, texturaDaClasse, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, VOLTA } from './_folha'
import { formaDaRocha, type LadoDaRocha, type Rocha, type TonsDaRocha } from './_rocha'
import type { ContextoDoCarimbo } from './pintura'

/** As três cores da família, da sombra ao tampo: a pedra cinza, a de ardósia e a de terra. */
export const GRANITO: TonsDaRocha = [rgb('#6e6a62'), rgb('#9a968b'), rgb('#c3c0b2')]
export const ARDOSIA: TonsDaRocha = [rgb('#4a5357'), rgb('#6b767a'), rgb('#97a2a4')]
export const TERRA: TonsDaRocha = [rgb('#5c4a3a'), rgb('#8a7056'), rgb('#b59a78')]

/** A cor do vão entre pedras encostadas: a sombra da pedra, quase fechada. */
export function corDoVao(tons: TonsDaRocha): Rgb {
  return misturar(tons[0], [0x2c, 0x2a, 0x28], 0.55)
}

/** A beira reta em que a pedra some (a parede por cima dela): dentro é onde `x * nx + y * ny >= c`. */
export interface Corte {
  readonly nx: number
  readonly ny: number
  readonly c: number
}

/** A caixa do pedaço de `b` que sobra dentro do corte: sem isto a pedra cortada pinta (e mede) o que ninguém vê. */
function caixaNoCorte(b: Caixa, k: Corte): Caixa {
  const cantos: readonly (readonly [number, number])[] = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  const por = (x: number, y: number): void => {
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
  }
  cantos.forEach(([ax, ay], i) => {
    const [bx, by] = cantos[(i + 1) % 4]
    const da = ax * k.nx + ay * k.ny - k.c
    const db = bx * k.nx + by * k.ny - k.c
    if (da >= 0) por(ax, ay)
    if (da * db < 0) por(ax + ((bx - ax) * da) / (da - db), ay + ((by - ay) * da) / (da - db))
  })
  return x0 > x1 ? [b[0], b[1], b[0], b[1]] : [x0, y0, x1, y1]
}

/** A forma com a beira reta de verdade: para a sombra e para o fundo, que não têm chanfro. */
export function cortada(f: Forma, k: Corte): Forma {
  return { b: caixaNoCorte(f.b, k), d: (x, y) => Math.max(f.d(x, y), k.c - x * k.nx - y * k.ny) }
}

/** A forma da pedra que some no corte: a distância continua a da pedra inteira, senão a beira reta ganharia chanfro. */
export function atravessada(f: Forma, k: Corte): Forma {
  return { b: caixaNoCorte(f.b, k), d: f.d }
}

/** O quanto o ponto está dentro do corte, de 0 a 1, com um pixel de passagem. */
function dentroDoCorte(k: Corte, x: number, y: number, escala: number): number {
  const d = (x * k.nx + y * k.ny - k.c) * escala + 0.5
  return d <= 0 ? 0 : d >= 1 ? 1 : d
}

const GRAU = Math.PI / 180
/** Para onde fica a sombra: as costas da luz. */
const LADO_DA_SOMBRA = Math.atan2(-LUZ_Y, -LUZ_X)

/** A luz dos móveis (`motor.ts`) para o tom de um plano inclinado, com os números de `_rocha.ts`. */
const LUZ_ALTA = 0.62
const LUZ_NO_CHAO = 0.784
const FORCA_DA_LUZ = 1.65
/** De costas para a luz a faceta vai mais fundo que a conta: a pedra é pequena, e a 64 px por casa a faceta sumia. */
const FORCA_DA_SOMBRA = 2.6
const TOM_DO_TAMPO = 0.8
/** Acima de 1 o lado de frente para a luz passa do tom do tampo, até este tanto. */
const TOM_MAIOR = 1.4
/** Quanto o sorteio muda o tom de uma encosta. */
const SORTEIO_DA_FACETA = 0.5
const SORTEIO_DO_SEIXO = 0.2
/** O fio de luz na quina que olha para cima à esquerda, e o nada de sombra nas outras. */
const FIO_DE_LUZ = 0.11
const FIO_DE_SOMBRA = 0.03
/** A partir deste `macio` a quina não tem mais fio: o seixo é redondo. */
const MACIO_SEM_FIO = 2.4
/** Depois de tantos `macio` de diferença o plano já não pesa na mistura. */
const LONGE_DEMAIS = 5

export interface JeitoDaPedra {
  /** Px de altura em que um plano escorrega no outro (`MACIO`): pouco = quina viva, muito = seixo. */
  readonly macio: number
  /** Quanto do grão da pedra dos móveis fica (0 a 1). */
  readonly grao: number
  readonly corte?: Corte
  /** O que vem depois da cor da pedra (a neve, o molhado): `alto` é a altura do ponto e `s` a cor já pronta. */
  readonly acabar?: (x: number, y: number, alto: number, s: Float32Array) => void
}

/** De -1 (de costas para a luz) a `TOM_MAIOR` (de frente), para um plano que sobe `gx`, `gy` px por px. */
function tomDoPlano(gx: number, gy: number): number {
  const paraALuz = -(gx * LUZ_X + gy * LUZ_Y) * LUZ_NO_CHAO
  const aMais = (paraALuz + LUZ_ALTA) / Math.sqrt(gx * gx + gy * gy + 1) - LUZ_ALTA
  return Math.max(-1, Math.min(TOM_MAIOR, aMais * (aMais < 0 ? FORCA_DA_SOMBRA : FORCA_DA_LUZ) + TOM_DO_TAMPO))
}

/** O que se lê do relevo num ponto. */
export interface PontoDoRelevo {
  /** A altura, em px. */
  alto: number
  /** O tom da faceta, já com a quina misturada. */
  tom: number
  /** Quanto o ponto está numa quina, de 0 a 1, e o tom do plano mais claro dela. */
  quina: number
  claro: number
}

/**
 * O sólido de planos da pedra, com as quinas tão macias quanto se queira. Cada encosta tem um tanto de sorteio no tom:
 * só pela conta da luz, dois lados vizinhos saíam iguais e a pedra perdia a faceta.
 */
export function relevoDaPedra(r: Rocha, macio: number, sorteio = SORTEIO_DA_FACETA): (x: number, y: number, saida: PontoDoRelevo) => void {
  const lados = [...r.lados, ...r.lascas]
  const n = lados.length + 1
  const c = new Float64Array(n)
  const gx = new Float64Array(n)
  const gy = new Float64Array(n)
  const tom = new Float64Array(n)
  c[0] = r.alto
  gx[0] = r.pende[0]
  gy[0] = r.pende[1]
  tom[0] = tomDoPlano(gx[0], gy[0])
  lados.forEach((l, i) => {
    c[i + 1] = l.beira * l.queda
    gx[i + 1] = -Math.cos(l.rumo) * l.queda
    gy[i + 1] = -Math.sin(l.rumo) * l.queda
    tom[i + 1] = tomDoPlano(gx[i + 1], gy[i + 1]) + (hash(Math.round(l.beira * 97), Math.round(l.rumo * 89), 31) - 0.5) * sorteio
  })
  const z = new Float64Array(n)
  return (px, py, saida) => {
    let menor = Infinity
    for (let i = 0; i < n; i += 1) {
      z[i] = c[i] + gx[i] * px + gy[i] * py
      if (z[i] < menor) menor = z[i]
    }
    let soma = 0
    let maior = 0
    let cor = 0
    let claro = -1
    for (let i = 0; i < n; i += 1) {
      const longe = (z[i] - menor) / macio
      if (longe > LONGE_DEMAIS) continue
      const w = Math.exp(-longe)
      soma += w
      cor += w * tom[i]
      if (w > maior) maior = w
      if (w > 0.35) claro = Math.max(claro, tom[i])
    }
    saida.alto = menor - macio * Math.log(soma)
    saida.tom = cor / soma
    saida.quina = Math.min(1, (1 - maior / soma) * 2)
    saida.claro = claro
  }
}

/** A cor de um tom, na escada de três da pedra; acima do tampo ela clareia mais um pouco. */
function corDoTom(tons: TonsDaRocha, tom: number): Rgb {
  if (tom < 0) return misturar(tons[1], tons[0], Math.min(1, -tom))
  return tom <= 1 ? misturar(tons[1], tons[2], tom) : misturar(tons[2], [238, 236, 228], (tom - 1) * 0.5)
}

/** A pintura da pedra: os planos pela luz, a quina, uma mancha larga e fraca e o grão. */
export function texturaDaPedra(r: Rocha, tons: TonsDaRocha, jeito: JeitoDaPedra): Textura {
  const relevo = relevoDaPedra(r, jeito.macio, jeito.macio > MACIO_SEM_FIO * 0.5 ? SORTEIO_DO_SEIXO : SORTEIO_DA_FACETA)
  const grao = texturaDaClasse('pedra')
  const ponto: PontoDoRelevo = { alto: 0, tom: 0, quina: 0, claro: 0 }
  let tamanho = 0
  for (const l of r.lados) tamanho += l.beira / r.lados.length
  // A quina treme com o tamanho da pedra: o tanto da pedra grande desmanchava a miúda.
  const treme = Math.min(3, tamanho * 0.13)
  const fio = Math.max(0, 1 - jeito.macio / MACIO_SEM_FIO)
  const { corte, acabar } = jeito
  return (u, v, x, y, p, s, escala) => {
    if (corte !== undefined) {
      const dentro = dentroDoCorte(corte, x, y, escala)
      s[5] = dentro
      if (dentro <= 0) return
    }
    const px = x - r.x + (ruido(x * 0.1 + p.su, y * 0.1 + p.sv) + ruido(x * 0.31, y * 0.31 + p.su) * 0.36) * treme
    const py = y - r.y + (ruido(x * 0.1 + 50 + p.sv, y * 0.1 + p.su) + ruido(x * 0.31 + 20, y * 0.31 + p.sv) * 0.36) * treme
    relevo(px, py, ponto)
    const mancha = ruido(x * 0.07 + p.sv, y * 0.07 + p.su) * 0.26
    const cor = corDoTom(tons, ponto.tom + mancha)
    if (grao !== null) grao(u, v, x, y, p, s, escala)
    s[3] *= jeito.grao
    s[6] *= jeito.grao * 0.7
    s[0] = cor[0]
    s[1] = cor[1]
    s[2] = cor[2]
    if (fio > 0) s[3] += ponto.quina * ponto.quina * fio * (ponto.claro > TOM_DO_TAMPO - 0.1 ? FIO_DE_LUZ : -FIO_DE_SOMBRA)
    acabar?.(x, y, ponto.alto, s)
  }
}

/** O lado que olha para a luz cai a prumo e o de costas para ela se espalha: o tampo pende para a luz e a sombra aparece. */
function quedaDoLado(rumo: number): number {
  return 1.42 + 0.72 * (Math.cos(rumo) * LUZ_X + Math.sin(rumo) * LUZ_Y)
}

/**
 * Os lados de uma pedra oval de meios eixos `a` e `b`, virada `vira` radianos: a beira de cada um encosta na oval, e
 * `torta` (0 a 1) é o quanto o sorteio a tira dela, no rumo e na distância. `sorte` vai de 0 a 1.
 */
export function ladosDaOval(a: number, b: number, vira: number, quantos: number, torta: number, sorte: (i: number, k: number) => number): LadoDaRocha[] {
  return Array.from({ length: quantos }, (_, i) => {
    const t = ((i + (sorte(i, 1) - 0.5) * 1.3 * torta) / quantos) * VOLTA
    const rumo = t + vira
    return { rumo, beira: Math.hypot(a * Math.cos(t), b * Math.sin(t)) * (1 + 0.42 * torta * (sorte(i, 2) - 0.62)), queda: quedaDoLado(rumo) }
  })
}

/** O jeito da pedra: 'quina' = de facetas, 'seixo' = rolada. */
export type Jeito = 'quina' | 'seixo'

/** Quanto um plano escorrega no outro em cada jeito. */
export const MACIO: Readonly<Record<Jeito, number>> = { quina: 0.3, seixo: 1.5 }

/**
 * Uma pedra escrita à mão, em px e no quadro sem giro: ao longo da beira, para fora dela, a meia largura e a meia fundura,
 * quanto ela vira (graus), a altura do tampo e o jeito.
 */
export type PedraEscrita = readonly [ao: number, fora: number, a: number, b: number, vira: number, alto: number, jeito: Jeito]

/** Quanto os lados do seixo se misturam, em relação ao tamanho dele. */
const MOLE_DO_SEIXO = 0.12
/** A esta distância da pedra (px) ninguém olha mais a beira dela: basta a conta curta. */
const LONGE_DA_PEDRA = 16
/** Quanto cai o ombro do seixo grande. */
const OMBRO_DO_SEIXO = 0.4
/** Quanto o segundo plano do tampo cai. */
const QUEBRA_DO_TAMPO = 0.2

/** O lugar sem giro no quadro girado: a beira gira com a peça, a luz não. */
export function noGiro(giro: number, ao: number, fora: number): Ponto {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  return [ao * co - fora * si, ao * si + fora * co]
}

/**
 * A pedra escrita vira rocha. `reto` corta o lado de cima dela (o da terra) numa linha, a tantos px do meio. A lasca é a
 * faceta a mais do lado da sombra: fica sempre embaixo à direita, porque a luz não gira.
 */
export function rochaEscrita(pedra: PedraEscrita, giro: number, sorte: (i: number, k: number) => number, reto?: number): Rocha {
  const [ao, fora, a, b, vira, alto, jeito] = pedra
  const [x, y] = noGiro(giro, ao, fora)
  const tamanho = a + b
  const redonda = jeito === 'seixo'
  const quantos = tamanho > 38 ? 8 : tamanho > 24 ? 7 : tamanho > 14 ? 6 : 5
  const lados = ladosDaOval(a, b, vira * GRAU + giro, quantos, redonda ? 0.4 : 0.5, sorte)
  // Dois lados quase no mesmo rumo, e não um só: a linha perfeita parecia caixa serrada.
  if (reto !== undefined) lados.push({ rumo: giro - Math.PI / 2 - 0.16, beira: reto, queda: 2.6 }, { rumo: giro - Math.PI / 2 + 0.2, beira: reto * 1.03, queda: 2.3 })
  const lascas: LadoDaRocha[] = [{ rumo: LADO_DA_SOMBRA + (sorte(1, 5) - 0.5) * 1.3, beira: (alto * (0.86 + 0.2 * sorte(2, 5))) / 0.62, queda: 0.62 }]
  // O ombro do seixo grande: a costa larga que cai para a sombra. Sem ela a pedra redonda era um pão de forno.
  if (redonda && tamanho > 26) lascas.push({ rumo: LADO_DA_SOMBRA + (sorte(3, 5) - 0.4) * 0.9, beira: alto / OMBRO_DO_SEIXO + Math.min(a, b) * 0.12, queda: OMBRO_DO_SEIXO })
  // O tampo da pedra grande de facetas tem dois planos: um só, do tamanho dela, virava tampa de panela.
  if (!redonda && tamanho > 20) lascas.push({ rumo: sorte(3, 5) * VOLTA, beira: alto / QUEBRA_DO_TAMPO + (sorte(4, 5) - 0.2) * Math.min(a, b) * 0.4, queda: QUEBRA_DO_TAMPO })
  return {
    x,
    y,
    lados: lados.map((l) => ({ ...l, rumo: ((l.rumo % VOLTA) + VOLTA) % VOLTA })),
    lascas,
    alto,
    pende: [0.03, 0.03],
    canto: redonda ? Math.min(a, b) * 0.8 : Math.min(2.4, a * 0.2),
    beiraGasta: Math.min(redonda ? 0.7 : 1.3, a * 0.08),
  }
}

/**
 * A silhueta da pedra. A de facetas é a de `_rocha.ts`. A do seixo mistura todos os lados de uma vez: o canto de
 * `_rocha.ts` só mistura dois, e a pedra redonda grande ficava com bico.
 */
export function formaDaPedra(r: Rocha, jeito: Jeito): Forma {
  const lascada = formaDaRocha(r)
  if (jeito === 'quina') return lascada
  const { b } = lascada
  const n = r.lados.length
  const cx = Float64Array.from(r.lados, (l) => Math.cos(l.rumo))
  const cy = Float64Array.from(r.lados, (l) => Math.sin(l.rumo))
  const beira = Float64Array.from(r.lados, (l) => l.beira)
  const longeDaBeira = new Float64Array(n)
  const mole = Math.min(...beira) * MOLE_DO_SEIXO
  // A mistura come a pedra inteira por igual; a sobra devolve a medida escrita.
  const sobra = mole * 0.8
  return {
    b: [b[0] - sobra, b[1] - sobra, b[2] + sobra, b[3] + sobra],
    d(x, y) {
      const px = x - r.x
      const py = y - r.y
      let maior = -Infinity
      for (let i = 0; i < n; i += 1) {
        const d = px * cx[i] + py * cy[i] - beira[i]
        longeDaBeira[i] = d
        if (d > maior) maior = d
      }
      if (maior > LONGE_DA_PEDRA) return maior
      let soma = 0
      for (let i = 0; i < n; i += 1) {
        const longe = (maior - longeDaBeira[i]) / mole
        if (longe < LONGE_DEMAIS) soma += Math.exp(-longe)
      }
      return maior + mole * Math.log(soma) - sobra + ruido(x * 0.11 + beira[0], y * 0.11) * 0.9
    },
  }
}

/** A que distância o ponto está da caixa: nunca passa da distância até a forma, e custa quase nada. */
function longeDaCaixa(b: Caixa, x: number, y: number): number {
  return Math.max(b[0] - x, x - b[2], b[1] - y, y - b[3])
}

/** A pedra mais perto do ponto: `saida` = [distância, qual]. Pula quem a caixa já diz que está mais longe. */
export function pedraMaisPerto(formas: readonly Forma[], x: number, y: number, saida: [number, number]): void {
  saida[0] = Infinity
  for (let i = 0; i < formas.length; i += 1) {
    if (longeDaCaixa(formas[i].b, x, y) >= saida[0]) continue
    const d = formas[i].d(x, y)
    if (d >= saida[0]) continue
    saida[0] = d
    saida[1] = i
  }
}

/** O escuro cheio entre pedras encostadas: a união delas, que engrossa onde duas se tocam e some onde há uma só. */
export function vaosEntre(formas: readonly Forma[], engrossa: number, folga: number): Forma {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const { b } of formas) {
    x0 = Math.min(x0, b[0])
    y0 = Math.min(y0, b[1])
    x1 = Math.max(x1, b[2])
    y1 = Math.max(y1, b[3])
  }
  return {
    b: [x0, y0, x1, y1],
    d(x, y) {
      let soma = 0
      let menor = Infinity
      for (const f of formas) {
        const pelaCaixa = longeDaCaixa(f.b, x, y)
        if (pelaCaixa > engrossa * LONGE_DEMAIS) {
          menor = Math.min(menor, pelaCaixa)
          continue
        }
        const d = f.d(x, y)
        if (d < menor) menor = d
        if (d < engrossa * LONGE_DEMAIS) soma += Math.exp(-d / engrossa)
      }
      return (soma > 0 ? -engrossa * Math.log(soma) : menor) + folga
    },
  }
}

/** Guarda a última conta: o motor mede a distância do pixel e a textura pergunta a mesma logo em seguida. */
export function comMemoria(f: Forma): Forma {
  let x0 = NaN
  let y0 = NaN
  let ultima = 0
  return {
    b: f.b,
    d(x, y) {
      if (x === x0 && y === y0) return ultima
      x0 = x
      y0 = y
      ultima = f.d(x, y)
      return ultima
    },
  }
}

/** A janela de pintura `px` maior que a forma, para a textura que desenha a própria beira e passa um pouco dela. */
export function comFolga(f: Forma, px: number): Forma {
  return { b: [f.b[0] - px, f.b[1] - px, f.b[2] + px, f.b[3] + px], d: (x, y) => f.d(x, y) - px }
}

/** A trinca no tampo: o risco fundo e, do lado de baixo dele, a beira que pega luz. Pontos no quadro, já girados. */
export function porTrinca(c: ContextoDoCarimbo, cena: Cena, pontos: readonly Ponto[], tons: TonsDaRocha, semente: number): void {
  cena.partes.push(c.peca(cadeia(pontos.map(([x, y]): Ponto => [x + 0.6, y + 0.5]), 0.42), { classe: 'liso', rgb: tons[2] }, { bisel: 0, contorno: 0, tom: 1.08, alfa: 0.5, suave: 0.8, semente }))
  cena.partes.push(c.peca(cadeia(pontos, 0.42), { classe: 'liso', rgb: tons[0] }, { bisel: 0, contorno: 0, tom: 0.78, alfa: 0.78, suave: 0.6, semente: semente + 1 }))
}

/** Uma curva que passa pelos pontos (Catmull-Rom): com o traço reto de ponto a ponto o veio saía dobrado feito arame. */
function curva(pontos: readonly Ponto[], passos: number): Ponto[] {
  const saida: Ponto[] = []
  for (let i = 0; i + 1 < pontos.length; i += 1) {
    const [a, b, c, d] = [pontos[Math.max(0, i - 1)], pontos[i], pontos[i + 1], pontos[Math.min(pontos.length - 1, i + 2)]]
    for (let k = 0; k < passos; k += 1) {
      const u = k / passos
      const em = (q: 0 | 1): number => b[q] + 0.5 * u * (c[q] - a[q] + u * (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q] + u * (3 * (b[q] - c[q]) + d[q] - a[q])))
      saida.push([em(0), em(1)])
    }
  }
  saida.push(pontos[pontos.length - 1])
  return saida
}

/** O veio claro que atravessa o seixo: um fio grosso e um fino ao lado, que param antes da beira da pedra. */
export function porVeio(c: ContextoDoCarimbo, cena: Cena, pontos: readonly Ponto[], pedra: Forma, tons: TonsDaRocha, semente: number): void {
  const claro: Rgb = misturar(tons[2], [238, 236, 228], 0.36)
  const dentro: Forma = { b: pedra.b, d: (x, y) => pedra.d(x, y) + 1.4 }
  const linha = curva(pontos, 4)
  const fio = (desvio: number, raio: number, alfa: number, k: number): void => {
    // O fino vai se afastando do grosso: em paralelo os dois viravam trilho.
    const ao = linha.map(([x, y], i): Ponto => [x + desvio * (0.6 + (0.9 * i) / linha.length), y + desvio * 0.3])
    cena.partes.push(c.peca(dentroDe(cadeia(ao, raio), dentro), { classe: 'liso', rgb: claro }, { bisel: 0, contorno: 0, alfa, suave: 1, semente: semente + k }))
  }
  fio(0, 0.8, 0.5, 0)
  fio(3.4, 0.3, 0.4, 1)
}
