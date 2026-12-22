/**
 * CASULO DE TEIA (22/12/2026): uma presa do tamanho de gente, deitada e enrolada em seda, vista de cima. Avisa da aranha
 * antes do encontro. Como lê a 25% de zoom: um fuso branco-azulado, listrado de través, preso ao chão por fios que
 * saem para todo lado.
 *
 * O corpo é um FUSO, com um calombo de cabeça e o ombro logo depois, que afina até um cordão nos pés. Por cima correm
 * uns quinze CORDÕES de seda, em grupos: os da cabeça, os do peito e os das pernas pendem cada um para um lado, e dois
 * compridos cruzam todos. É a mudança de rumo que diz "enrolado"; com as voltas todas iguais o desenho lia como larva.
 *
 * O que o separa do Corpo Amortalhado (pano cru e corda escura): a seda fria, sem faixa de pano, e a teia em volta. Os
 * fios de amarra nascem abertos no corpo, como tenda, e se juntam num só até o chão.
 *
 * O corpo inteiro é UMA peça com textura própria: cada ponto vira (altura no comprimento, través), e dali saem a curva do
 * corpo, os cordões e a luz deles. Sem material no painel. Tudo cresce junto com a pegada.
 */
import { hash, type Rgb } from '../../ruido'
import { emGrade, ESCURO_DA_SEDA, fioFrouxo, formaDaTrama, lanugem, naTelaDoGiro, pingo, SEDA, tecerTrama, texturaDaTrama, type FioDeTeia } from './apoioDasTeias'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import type { Caixa, Forma, Ponto } from './formas'
import { contato, ruido, type Cena, type Textura } from './motor'

/** A altura do lombo, em casas: a sombra cai dela. */
export const ALTURA_DO_CASULO = 0.4
/** A pegada de partida (px do protótipo): as medidas miúdas valem nela e crescem com a peça. */
const PARTIDA_W = 1.6 * 56
const PARTIDA_H = 0.7 * 56

/** Um cordão enrolado, de um flanco ao outro. */
export interface Cordao {
  /** Onde ele cruza o lombo: 0 na cabeça, 1 nos pés. */
  readonly em: number
  /** O quanto anda para os pés a cada px de través. */
  readonly inclina: number
  /** Meia grossura, em px da pegada de partida. */
  readonly meia: number
}

export interface Casulo {
  readonly x: number
  readonly y: number
  /** Da cabeça para os pés, em radianos. */
  readonly rumo: number
  readonly longo: number
  /** A meia largura no ombro (px). */
  readonly largo: number
  /** O quanto o corpo entorta no meio (px). */
  readonly curva: number
  /** [altura, meia largura em frações de `largo`], da cabeça aos pés. */
  readonly perfil: readonly Ponto[]
  /** Do de baixo para o de cima. */
  readonly cordoes: readonly Cordao[]
  /** O tamanho em relação à pegada de partida: multiplica as medidas miúdas. */
  readonly k: number
  readonly semente: number
}

/** O fuso com jeito de gente: o calombo da cabeça, o pescoço quase apagado, o ombro e o corpo afinando. */
const PERFIL_DE_GENTE: readonly Ponto[] = [
  [0, 0.12], [0.035, 0.36], [0.085, 0.58], [0.14, 0.65], [0.215, 0.56], [0.315, 0.95], [0.41, 1], [0.55, 0.93], [0.69, 0.74], [0.81, 0.53], [0.91, 0.34], [1, 0.14],
]
const CORDOES_DE_GENTE: readonly Cordao[] = [
  { em: 0.07, inclina: -0.2, meia: 0.95 }, { em: 0.135, inclina: -0.3, meia: 1.2 }, { em: 0.205, inclina: -0.2, meia: 1 },
  { em: 0.28, inclina: 0.4, meia: 1.3 }, { em: 0.35, inclina: 0.5, meia: 1.05 }, { em: 0.415, inclina: 0.42, meia: 1.35 }, { em: 0.485, inclina: 0.52, meia: 1.1 },
  { em: 0.555, inclina: -0.42, meia: 1.3 }, { em: 0.625, inclina: -0.52, meia: 1.05 }, { em: 0.695, inclina: -0.42, meia: 1.25 }, { em: 0.765, inclina: -0.5, meia: 1 },
  { em: 0.83, inclina: 0.2, meia: 1.1 }, { em: 0.89, inclina: 0.28, meia: 0.95 }, { em: 0.945, inclina: 0.2, meia: 0.85 },
  { em: 0.37, inclina: -1.5, meia: 0.95 }, { em: 0.61, inclina: 1.3, meia: 0.95 },
]

/** De onde vem a luz do programa (os valores de `motor.ts`): do alto, à esquerda. */
const LUZ_X = -0.62
const LUZ_Y = -0.48
const LUZ_Z = 0.62

/** A seda da sombra à luz: o cinza-esverdeado de baixo, o cinza do flanco e o quase branco do alto. */
const RAMPA: readonly (readonly [number, Rgb])[] = [
  [-0.3, [0x66, 0x6d, 0x67]],
  [0.02, [0x86, 0x8d, 0x86]],
  [0.3, [0xa8, 0xaf, 0xa8]],
  [0.54, [0xc6, 0xcc, 0xc6]],
  [0.76, [0xe0, 0xe4, 0xde]],
  [1, [0xee, 0xf0, 0xec]],
]
const DEGRAUS = 96
const TONS: Float64Array = Float64Array.from({ length: (DEGRAUS + 1) * 3 }, (_, i) => {
  const luz = -0.3 + (1.3 * Math.floor(i / 3)) / DEGRAUS
  let n = 1
  while (n < RAMPA.length - 1 && RAMPA[n][0] < luz) n += 1
  const [[a, ca], [b, cb]] = [RAMPA[n - 1], RAMPA[n]]
  return ca[i % 3] + (cb[i % 3] - ca[i % 3]) * Math.min(1, Math.max(0, (luz - a) / (b - a)))
})

/** Em quantos passos o perfil é guardado. */
const PASSOS_DO_PERFIL = 128

/** O perfil já amaciado, com a inclinação de cada lugar. */
export interface CorpoDoCasulo {
  readonly forma: Forma
  /** A altura (px, 0 na cabeça) e o través (px, do eixo) de um ponto da peça. */
  readonly noCorpo: (x: number, y: number) => Ponto
  /** De volta: o ponto da peça na altura `t` (0 a 1) e no través `q` (-1 a 1). */
  readonly ponto: (t: number, q: number) => Ponto
  readonly raio: (a: number) => number
}

function raioNoPerfil(perfil: readonly Ponto[], t: number): number {
  let i = 1
  while (i < perfil.length - 1 && perfil[i][0] < t) i += 1
  const [[a, ra], [b, rb]] = [perfil[i - 1], perfil[i]]
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return ra + (rb - ra) * x
}

export function corpoDoCasulo(z: Casulo): CorpoDoCasulo {
  const co = Math.cos(z.rumo)
  const si = Math.sin(z.rumo)
  // Três leituras do perfil fazem a média que tira a quina dos pontos da tabela.
  const raios = Float64Array.from({ length: PASSOS_DO_PERFIL + 2 }, (_, i) => {
    const t = i / PASSOS_DO_PERFIL
    return ((raioNoPerfil(z.perfil, t - 0.025) + raioNoPerfil(z.perfil, t) * 2 + raioNoPerfil(z.perfil, t + 0.025)) / 4) * z.largo
  })
  const raio = (a: number): number => {
    const i = Math.min(PASSOS_DO_PERFIL - 0.001, Math.max(0, (a / z.longo) * PASSOS_DO_PERFIL))
    const n = Math.floor(i)
    return raios[n] + (raios[n + 1] - raios[n]) * (i - n)
  }
  const eixo = (t: number): number => z.curva * (4 * t * (1 - t) - 0.6)
  const noCorpo = (x: number, y: number): Ponto => {
    const a = (x - z.x) * co + (y - z.y) * si + z.longo / 2
    return [a, -(x - z.x) * si + (y - z.y) * co - eixo(Math.min(1, Math.max(0, a / z.longo)))]
  }
  const ponto = (t: number, q: number): Ponto => {
    const a = t * z.longo
    const b = q * raio(a) + eixo(t)
    return [z.x + (a - z.longo / 2) * co - b * si, z.y + (a - z.longo / 2) * si + b * co]
  }
  const meiaCaixaA = z.longo / 2 + 2
  const meiaCaixaB = z.largo + Math.abs(z.curva) + 1
  const hx = Math.abs(co) * meiaCaixaA + Math.abs(si) * meiaCaixaB
  const hy = Math.abs(si) * meiaCaixaA + Math.abs(co) * meiaCaixaB
  const forma: Forma = {
    b: [z.x - hx, z.y - hy, z.x + hx, z.y + hy],
    d: (x, y) => {
      const [a, b] = noCorpo(x, y)
      const fora = a < 0 ? -a : a > z.longo ? a - z.longo : 0
      return (fora > 0 ? Math.hypot(fora, b) : Math.abs(b)) - raio(a)
    },
  }
  return { forma, noCorpo, ponto, raio }
}

/** O quanto o cordão se arqueia para os pés nos flancos: é o que dá a volta no corpo. */
const BARRIGA_DO_CORDAO = 0.34
/** A linha de um cordão, de um través ao outro, em pontos da peça: a mesma conta da textura. */
export function naVoltaDoCordao(corpo: CorpoDoCasulo, z: Casulo, { em, inclina }: Cordao, de: number, ate: number): Ponto[] {
  const r = corpo.raio(em * z.longo)
  return Array.from({ length: 9 }, (_, i) => {
    const q = de + ((ate - de) * i) / 8
    return corpo.ponto(em + (r * (inclina * q + BARRIGA_DO_CORDAO * (1 - Math.sqrt(1 - q * q)))) / z.longo, q)
  })
}

/** A sombra que o cordão faz no vizinho, do lado de lá da luz e do de cá, e até onde vai (px). */
const SOMBRA_DO_CORDAO = 0.38
const FRESTA_NA_LUZ = 0.14
const LARGURA_DA_SOMBRA = 1.6
/** O cordão é um feixe de fios, e não um arame: os sulcos dele e o quanto um cordão é mais claro que o outro. */
const SULCO = 0.075
const TOM_DE_CADA_CORDAO = 0.16
/** De quantos em quantos px corre um fio fino entre os cordões. */
const PASSO_DO_FIO_FINO = 1.45

/** A seda enrolada: a curva do corpo, os fios finos e, por cima, os cordões do mais alto ao mais baixo. */
export function texturaDoCasulo(z: Casulo, corpo: CorpoDoCasulo, giro: number): Textura {
  const [tx, ty] = naTelaDoGiro(LUZ_X, LUZ_Y, giro)
  // A luz no sistema do corpo: ao longo dele, da cabeça aos pés, e de través.
  const la = tx * Math.cos(z.rumo) + ty * Math.sin(z.rumo)
  const lb = -tx * Math.sin(z.rumo) + ty * Math.cos(z.rumo)
  const cordoes = z.cordoes.map((c, i) => ({ ...c, a: c.em * z.longo, r: corpo.raio(c.em * z.longo), meia: c.meia * z.k, tom: (hash(i, 1, z.semente + 2330) - 0.5) * TOM_DE_CADA_CORDAO })).reverse()
  const largura = LARGURA_DA_SOMBRA * z.k
  // Até onde, no comprimento, um cordão pode aparecer: fora disso a conta dele não entra no ponto.
  const alcance = cordoes.map((c) => c.r * (Math.abs(c.inclina) + BARRIGA_DO_CORDAO) + (c.meia + largura) * (1.4 + Math.abs(c.inclina)))
  // O ponto que está sendo pintado: a curva do corpo nele e o que já foi somado da frente para trás.
  let desce = 0
  let q = 0
  let topo = 1
  let resta = 1
  const cor = [0, 0, 0]
  /** A luz do ponto, com a face do cordão virada (`ea` ao longo do corpo, `eb` de través). */
  const luzCom = (ea: number, eb: number): number => ((ea - desce) * la + (q + eb) * lb + topo * LUZ_Z) / Math.sqrt((ea - desce) * (ea - desce) + (q + eb) * (q + eb) + topo * topo)
  const pinta = (quanto: number, luz: number): void => {
    const i = Math.round((Math.min(1, Math.max(-0.3, luz)) + 0.3) * (DEGRAUS / 1.3)) * 3
    for (let n = 0; n < 3; n += 1) cor[n] += TONS[i + n] * quanto
    resta -= quanto
  }
  return (_u, _v, x, y, p, s, escala) => {
    const [a, b] = corpo.noCorpo(x, y)
    q = Math.min(0.985, Math.max(-0.985, b / Math.max(0.6, corpo.raio(a))))
    topo = Math.sqrt(1 - q * q)
    desce = ((corpo.raio(a + 1) - corpo.raio(a - 1)) / 2) * topo
    resta = 1
    cor.fill(0)
    // De longe os fios finos virariam pontilhado: eles entram só quando cabem na imagem.
    const fino = Math.min(1, Math.max(0, (escala * PASSO_DO_FIO_FINO * z.k - 2) / 1.6))
    let sombra = 0
    // Os fios finos correm paralelos ao cordão mais próximo; longe de todos, de través.
    let menor = Infinity
    let fase = a
    for (let n = 0; n < cordoes.length; n += 1) {
      const c = cordoes[n]
      if (Math.abs(a - c.a) > alcance[n]) continue
      const anda = c.inclina + (BARRIGA_DO_CORDAO * q) / Math.max(0.4, topo)
      const torto = Math.sqrt(1 + anda * anda)
      const longe = (a - c.a - c.r * (c.inclina * q + BARRIGA_DO_CORDAO * (1 - topo))) / torto
      if (Math.abs(longe) < menor) {
        menor = Math.abs(longe)
        fase = longe
      }
      const fora = Math.abs(longe) - c.meia
      if (fora > largura) continue
      const cobre = Math.min(1, Math.max(0, 0.5 - fora * escala)) * resta
      if (cobre > 0) {
        const e = Math.min(1, Math.max(-1, longe / c.meia))
        const sulcos = Math.cos(e * Math.PI * 2.6 + c.a) * SULCO * fino
        pinta(cobre, luzCom((e * 0.62) / torto, (-anda * e * 0.62) / torto) + 0.08 + c.tom + sulcos - sombra)
      }
      if (resta < 0.02) break
      const naLuz = longe * (la - anda * lb) > 0
      sombra = Math.max(sombra, (naLuz ? FRESTA_NA_LUZ : SOMBRA_DO_CORDAO) * (1 - Math.max(0, fora) / largura))
    }
    if (resta > 0.02) {
      const onda = Math.cos((fase / (PASSO_DO_FIO_FINO * z.k)) * Math.PI * 2 + z.semente)
      pinta(resta, luzCom(0, 0) - 0.05 - sombra + onda * 0.075 * fino)
    }
    // O contorno do corpo cai um pouco: sem isso a beira clara some no piso claro.
    const beira = 1 - 0.16 * Math.max(0, (Math.abs(q) - 0.84) / 0.16)
    const gasto = beira * (1 + ruido(x * 0.33 + p.su, y * 0.33) * 0.07 + ruido(x * 0.07 + 3, y * 0.07 + p.sv) * 0.1)
    for (let n = 0; n < 3; n += 1) s[n] = cor[n] * gasto
  }
}

/** Um fio de amarra: a altura do corpo em que nasce, o flanco (-1 ou 1; 0 na ponta) e onde se prende no chão. */
export interface Amarra {
  readonly t: number
  readonly lado: number
  readonly chao: Ponto
}

/** A tenda: quatro fios abertos no corpo que viram um, e o pingo com fiapos onde ele pega no chão. */
export function amarrar(corpo: CorpoDoCasulo, { t, lado, chao }: Amarra, semente: number): FioDeTeia[] {
  const naPonta = lado === 0
  const doCorpo = corpo.ponto(t, lado)
  const altura = 0.36 + 0.3 * hash(1, 1, semente)
  const junta: Ponto = [doCorpo[0] + (chao[0] - doCorpo[0]) * altura, doCorpo[1] + (chao[1] - doCorpo[1]) * altura]
  const rumo = Math.atan2(chao[1] - junta[1], chao[0] - junta[0])
  const fios: FioDeTeia[] = [-1.5, -0.5, 0.5, 1.5].map((i, n) => {
    const onde = t + i * (naPonta ? 0.012 : 0.034) + (hash(n, 2, semente) - 0.5) * 0.02
    const de = corpo.ponto(Math.min(0.99, Math.max(0.01, onde)), naPonta ? i * 0.5 : lado * (0.5 + 0.3 * hash(n, 3, semente)))
    return { pontos: [de, junta], meia: 0.4, forca: (u: number) => 0.4 + 0.44 * u }
  })
  fios.push({ pontos: [junta, chao], meia: (u) => 0.6 - 0.2 * u, forca: (u) => 0.9 - 0.14 * u }, pingo(chao[0], chao[1], 0.66, 0.8))
  for (let i = 0; i < 2; i += 1) {
    const a = rumo + (i === 0 ? -1 : 1) * (0.7 + 0.8 * hash(i, 4, semente))
    const longe = 1.8 + 1.6 * hash(i, 5, semente)
    fios.push({ pontos: [chao, [chao[0] + Math.cos(a) * longe, chao[1] + Math.sin(a) * longe]], meia: 0.26, forca: (u) => 0.66 - 0.4 * u })
  }
  return fios
}

/** A teia rente em volta do corpo: arcos de uma amarra à seguinte, com a barriga para dentro. */
export function rodaDoChao(centro: Ponto, amarras: readonly Amarra[], semente: number): FioDeTeia[] {
  const emVolta = [...amarras].sort((p, q) => Math.atan2(p.chao[1] - centro[1], p.chao[0] - centro[0]) - Math.atan2(q.chao[1] - centro[1], q.chao[0] - centro[0]))
  return emVolta.flatMap((p, i) => {
    const q = emVolta[(i + 1) % emVolta.length]
    return [0.92, 0.8, 0.68].flatMap((altura, v) => {
      if (hash(i, v, semente) < 0.2) return []
      const em = ({ chao }: Amarra): Ponto => [centro[0] + (chao[0] - centro[0]) * altura, centro[1] + (chao[1] - centro[1]) * altura]
      const [a, b] = [em(p), em(q)]
      const meio: Ponto = [(a[0] + b[0]) / 2 - centro[0], (a[1] + b[1]) / 2 - centro[1]]
      return [{ pontos: fioFrouxo(a, b, -meio[0] * 0.12, -meio[1] * 0.2), meia: 0.36, forca: v === 0 ? 0.62 : 0.5 }, pingo(a[0], a[1], 0.6, 0.66)]
    })
  })
}

/** Os fiapos soltos na beira do corpo: a seda não tem o contorno liso de um ovo. */
export function penugem(corpo: CorpoDoCasulo, semente: number): FioDeTeia[] {
  return [-1, 1].flatMap((lado) => lanugem(Array.from({ length: 13 }, (_, i) => corpo.ponto(0.03 + (0.94 * i) / 12, lado * 0.97)), semente + lado, 0.62))
}

/** Põe um casulo pronto: o corpo com a textura dele e as sombras. */
export function porCorpo(c: ContextoDoMovel, cena: Cena, z: Casulo): CorpoDoCasulo {
  const corpo = corpoDoCasulo(z)
  cena.partes.push(c.peca(corpo.forma, SEDA, { bisel: 0, contorno: 0, tabua: 0, textura: texturaDoCasulo(z, corpo, c.giro), semente: z.semente }))
  cena.sombras.push(contato(corpo.forma, 0.42), { forma: corpo.forma, z: ALTURA_DO_CASULO * c.g * (z.largo / (PARTIDA_H * 0.34)) * 0.8, forca: 0.3, suave: 3.4 })
  return corpo
}

/** A teia em volta, por cima do corpo: as amarras começam nele. */
export function porTeiaEmVolta(c: ContextoDoMovel, cena: Cena, fios: readonly FioDeTeia[], veu: (x: number, y: number) => number): void {
  const trama = tecerTrama(fios)
  const limite: Caixa = [-c.hw, -c.hh, c.hw, c.hh]
  const po = emGrade(veu, limite)
  cena.corDoPiso = ESCURO_DA_SEDA
  cena.partes.push(c.peca(formaDaTrama(trama, limite, po), SEDA, { bisel: 0, contorno: 0, tabua: 0, textura: texturaDaTrama({ trama, veu: po, giro: c.giro }), semente: 1 }))
}

/** O quanto a peça cresceu em relação à pegada de partida. */
export function tamanhoDaPeca(c: Pick<ContextoDoMovel, 'w' | 'h'>): number {
  return Math.min(c.w / PARTIDA_W, c.h / PARTIDA_H)
}

/** Onde as amarras pegam no chão, em frações da meia pegada. */
const AMARRAS_DE_GENTE: readonly (readonly [number, number, number, number])[] = [
  [0.02, 0, -0.97, 0.16], [0.09, -1, -0.88, -0.74], [0.27, -1, -0.5, -0.92], [0.4, 1, -0.24, 0.96], [0.17, 1, -0.78, 0.86], [0.46, -1, 0.1, -0.97],
  [0.62, 1, 0.42, 0.82], [0.56, -1, 0.3, -0.84], [0.84, 1, 0.74, 0.92], [0.86, -1, 0.82, -0.62], [0.99, 0, 0.98, 0.22],
]
const FORCA_DO_VEU = 0.3

/** O véu de pó no chão, em volta do corpo: some perto da beira da pegada. */
export function veuEmVolta(c: ContextoDoMovel, corpos: readonly CorpoDoCasulo[]): (x: number, y: number) => number {
  return (x, y) => {
    const r = Math.hypot(x / c.hw, y / c.hh)
    if (r >= 1 || corpos.some((q) => q.forma.d(x, y) < 0)) return 0
    return FORCA_DO_VEU * Math.min(1, (1 - r) * 2.4) * Math.min(1, Math.max(0, 0.6 + ruido(x * 0.11 + 4, y * 0.11 + 9) * 1.7))
  }
}

/** O casulo do tamanho de gente: o mesmo corpo na peça inteira e na rasgada. */
export function casuloDeGente(c: ContextoDoMovel): Casulo {
  const k = tamanhoDaPeca(c)
  return { x: -1.5 * k, y: 0, rumo: 0.035, longo: c.w * 0.8, largo: c.h * 0.33, curva: -2.2 * k, perfil: PERFIL_DE_GENTE, cordoes: CORDOES_DE_GENTE, k, semente: 3 }
}

export const montarCasuloDeTeia: MontarMovel = (c, cena) => {
  const corpo = porCorpo(c, cena, casuloDeGente(c))
  const amarras = AMARRAS_DE_GENTE.map(([t, lado, x, y]): Amarra => ({ t, lado, chao: [x * c.hw, y * c.hh] }))
  const fios = [...amarras.flatMap((a, i) => amarrar(corpo, a, 2300 + i)), ...rodaDoChao([0, 0], amarras, 2320), ...penugem(corpo, 2340)]
  porTeiaEmVolta(c, cena, fios, veuEmVolta(c, [corpo]))
}
