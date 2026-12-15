/**
 * O MOSTRADOR do relógio de fachada (`../relogioEmblema.ts`), de frente: o aro rebitado, o vidro leitoso e os 12 traços
 * grossos das horas, sem número nenhum. Aceso, o vidro é um disco quente e inteiro com a luz de dentro; apagado, é o
 * mesmo creme sem a luz, um tom abaixo e com poeira. `trincado` põe a pedrada. Não é um objeto.
 */
import { hash, type Rgb } from '../../../ruido'
import { batida, escorrido, FERRUGEM, sujar, tingir as porTom } from '../canhaoColossal'
import { daPedrada } from '../doSobrado/obra'
import { anel, barra, dentroDe, elipse, type Forma, type Ponto } from '../formas'
import { ruido } from '../motor'
import { limitar, suave, tingir } from '../pedraDeMuralha'
import { ARO, GRAUS, LUZ_X, LUZ_Y, menosPerto, VIDRO, type Obra, type Pintar } from './obra'

// ---------- as medidas ----------

const TRACO = { de: 0.885, ate: 1.135, meio: 0.044, meioDoQuarto: 0.07, deDoQuarto: 0.83 } as const
/** As emendas do aro: seis chapas de junção, cada uma com dois rebites. */
const EMENDAS = 6
const PRIMEIRA_EMENDA = 12
/** Onde a pedra acertou o vidro, e o tamanho do buraco. */
export const PEDRADA = { x: 0.66, y: 0.21, r: 0.185 } as const

// ---------- as cores do vidro ----------

/** Aceso: do meio para a beira. */
const ACESO_NO_MEIO: Rgb = [0xec, 0xd9, 0xae]
const ACESO_NA_BEIRA: Rgb = [0xb4, 0x92, 0x68]
/**
 * Apagado (15/12/2026, a terceira crítica: o vidro cinza, em chapas de chumbo, fazia do relógio parado outra peça, de
 * pedra): o mesmo creme do aceso, do meio para a beira, sem a luz de dentro; a poeira por cima. Sem a luz de dentro o
 * vidro já pega a sombra do chanfro e das peças de cima (~8% mais escuro na folha); com mais 3% aqui ele sai ~11% abaixo
 * do aceso, dentro dos 15% pedidos (medido: 0,9 aqui deixava 17%).
 */
const ESCURO_DO_APAGADO = 0.97
const umTomAbaixo = (c: Rgb): Rgb => [c[0] * ESCURO_DO_APAGADO, c[1] * ESCURO_DO_APAGADO, c[2] * ESCURO_DO_APAGADO]
const APAGADO_NO_MEIO = umTomAbaixo(ACESO_NO_MEIO)
const APAGADO_NA_BEIRA = umTomAbaixo(ACESO_NA_BEIRA)
const POEIRA: Rgb = [0x5c, 0x4d, 0x57]
const CHUMBO_CONTRA_A_LUZ: Rgb = [0x6b, 0x53, 0x4a]
/** O fio claro da quina de cada rachadura: mais claro que o creme, para a trinca ler clara na mesa. */
const FIO_DA_TRINCA: Rgb = [0xf6, 0xef, 0xe2]

// ---------- os traços das horas ----------

/** O cosseno e o seno de cada hora (de -6 a 6, a volta do atan2), contados uma vez: os mesmos números da conta por ponto. */
const COS_DA_HORA = Array.from({ length: 13 }, (_, i) => Math.cos((i - 6) * 30 * GRAUS))
const SEN_DA_HORA = Array.from({ length: 13 }, (_, i) => Math.sin((i - 6) * 30 * GRAUS))
/**
 * Dentro do miolo do mostrador, longe de todos os traços, a forma devolve só o quanto falta até o mais curto deles (uma
 * conta por baixo da exata). Com essa folga, de 0,08 casa, nenhuma conta do motor (borda, contorno, sombra projetada) muda.
 */
const FOLGA_DO_MIOLO = 0.08

/**
 * Os 12 traços, como uma forma só: o ponto acha a hora mais perto pelo ângulo. Cada traço abre para fora; o das doze, o
 * das três, o das seis e o das nove são maiores.
 */
export function tracosDasHoras(g: number): Forma {
  const fora = (TRACO.ate + 0.02) * g
  const miolo = (TRACO.deDoQuarto - FOLGA_DO_MIOLO) * g
  return {
    b: [-fora, -fora, fora, fora],
    d(x, y) {
      const r = Math.sqrt(x * x + y * y)
      if (r < miolo) return TRACO.deDoQuarto * g - r
      const hora = Math.round(Math.atan2(y, x) / (30 * GRAUS))
      const [c, s] = [COS_DA_HORA[hora + 6], SEN_DA_HORA[hora + 6]]
      const ao = (x * c + y * s) / g
      const deLado = Math.abs(-x * s + y * c) / g
      const quarto = hora % 3 === 0
      const de = quarto ? TRACO.deDoQuarto : TRACO.de
      const meio = (quarto ? TRACO.meioDoQuarto : TRACO.meio) * (0.8 + (0.3 * (ao - de)) / (TRACO.ate - de))
      return Math.max(deLado - meio, de - ao, ao - TRACO.ate) * g
    },
  }
}

// ---------- o aro ----------

/** A luz no perfil do aro: o bordão de fora, a garganta e o filete de dentro. `deFora` = quanto o lado olha para a luz. */
export function tomDoAro(t: number, deFora: number): number {
  if (t < 0.16) return 0.34 - 0.4 * deFora
  if (t < 0.3) return 0.06
  if (t < 0.42) return 0.2 + 0.1 * deFora
  const v = (t - 0.42) / 0.58
  return 0.3 + (v * 1.5 - 0.45) * deFora * 0.5 + 0.12 * Math.exp(-((v - 0.42) ** 2) / 0.02) * (deFora > 0 ? 1 : 0.2)
}

function aro(o: Obra): void {
  const { g, q, tons } = o
  const [r0, r1] = [VIDRO * g, ARO * g]
  o.por(anel(0, 0, r1, r1, r0, r0), (x, y, s, p) => {
    const r = Math.sqrt(x * x + y * y)
    const deFora = (x * LUZ_X + y * LUZ_Y) / r
    porTom(s, tons.ferragem, tomDoAro((r - r0) / (r1 - r0), deFora) + batida(x / q, y / q, p) * 0.75)
    // O azinhavre na metade de baixo e o encardido na garganta.
    sujar(s, [0x5a, 0x62, 0x60], 0.55 * suave(0.2, 0.9, y / r1) * suave(0.0, 0.3, ruido(x * 0.05 / q, y * 0.06 / q) + 0.1))
  }, { contorno: 0.36, projeta: { dist: 0.12 * g, forca: 0.46, suave: 0.07 * g } })
  // As chapas que emendam os seis pedaços do aro.
  const rebites: Ponto[] = []
  for (let i = 0; i < EMENDAS; i += 1) {
    const a = (PRIMEIRA_EMENDA + (i * 360) / EMENDAS + (hash(i, 3, 211) - 0.5) * 9) * GRAUS
    const [c, sn] = [Math.cos(a), Math.sin(a)]
    const rm = (r0 + r1) / 2 + 0.025 * g
    const meia = 0.1 * g
    const deFora = c * LUZ_X + sn * LUZ_Y
    o.por(barra(c * rm + sn * meia, sn * rm - c * meia, c * rm - sn * meia, sn * rm + c * meia, 0.125 * g), (x, y, s, p) => {
      porTom(s, tons.ferragem, 0.3 + 0.16 * deFora + batida(x / q, y / q, p) * 0.6)
    }, { bisel: 0.018 * g, contorno: 0.36, projeta: { dist: 0.018 * g, forca: 0.36 } })
    for (const lado of [-1, 1]) rebites.push([c * rm + sn * 0.056 * g * lado, sn * rm - c * 0.056 * g * lado])
  }
  const rr = 0.027 * g
  for (const [cx, cy] of rebites) {
    o.por(elipse(cx, cy, rr, rr), (x, y, s) => porTom(s, tons.ferragem, 0.34 + (0.42 * ((x - cx) * LUZ_X + (y - cy) * LUZ_Y)) / rr), { contorno: 0.34, projeta: { dist: 0.012 * g, forca: 0.34 } })
  }
}

// ---------- o vidro ----------

/**
 * O vidro aceso (andando) é um disco INTEIRO, sem chumbos (15/12/2026, a segunda crítica: os seis raios de chumbo do anel
 * ao aro liam, na mesa, como vidro trincado e confundiam o relógio andando com o parado). Os chumbos ficam só no apagado,
 * que é o trincado.
 */
/** O creme leitoso do vidro no ponto (x, y) px, de `noMeio` a `naBeira`: o mesmo no aceso e no apagado. */
function pintarOCreme(o: Obra, x: number, y: number, s: Float32Array, noMeio: Rgb, naBeira: Rgb): void {
  const { g, q } = o
  const r = Math.sqrt(x * x + y * y) / g
  const leite = ruido(x * 0.028 / q + 3, y * 0.05 / q) * 0.5 + ruido(x * 0.13 / q, y * 0.11 / q + 9) * 0.2
  const beira = limitar(0.06 + 0.84 * suave(0.28, 1.24, r) + leite * 0.55, 0, 1)
  tingir(s, noMeio, 1)
  tingir(s, naBeira, beira)
}

function vidroAceso(o: Obra): Pintar {
  const { g, q } = o
  return (x, y, s) => {
    const [cx, cy] = [x / g, y / g]
    const r = Math.sqrt(cx * cx + cy * cy)
    pintarOCreme(o, x, y, s, ACESO_NO_MEIO, ACESO_NA_BEIRA)
    s[4] = 0.84
    // A sombra do aro em cima, à esquerda, e o encardido de baixo.
    tingir(s, CHUMBO_CONTRA_A_LUZ, 0.5 * suave(1.1, 1.24, r + (cx * LUZ_X + cy * LUZ_Y) * 0.05))
    tingir(s, CHUMBO_CONTRA_A_LUZ, 0.3 * suave(0.75, 1.25, cy) * suave(-0.1, 0.25, ruido(x * 0.05 / q, y * 0.07 / q)))
  }
}

/** O vidro apagado: o creme do aceso um tom abaixo, sem chumbos, com a poeira na beira de baixo e em línguas. */
function vidroApagado(o: Obra): Pintar {
  const { g, q } = o
  return (x, y, s, p) => {
    const [cx, cy] = [x / g, y / g]
    const r = Math.sqrt(cx * cx + cy * cy)
    pintarOCreme(o, x, y, s, APAGADO_NO_MEIO, APAGADO_NA_BEIRA)
    // A poeira, sem tapar o creme: mais na beira de baixo, e em línguas que descem.
    tingir(s, POEIRA, limitar(0.3 * suave(0.55, 1.25, cy) + 0.28 * suave(1.04, 1.24, r), 0, 0.45))
    tingir(s, POEIRA, escorrido(x * 0.5 / q, y / q, suave(1.3, -0.3, cy - 0.1), p) * 0.18)
    // A sombra do aro no vidro.
    tingir(s, POEIRA, 0.55 * suave(VIDRO - 0.11, VIDRO - 0.02, Math.hypot(cx + LUZ_X * 0.09, cy + LUZ_Y * 0.09)))
  }
}

/**
 * As rachaduras que saem da pedrada (15/12/2026, a terceira crítica: as três retas escuras de lado a lado e o anel de um
 * terço do raio liam, na mesa, como mira de luneta ou alvo de dardo). Oito rachaduras tortas que nascem na beira do furo
 * e se abrem em leque, duas delas com galho; nenhuma atravessa o mostrador nem passa pelo meio dele. Em casas, a partir
 * do eixo, no lado da frente.
 */
const RACHADURAS: readonly (readonly Ponto[])[] = [
  [[0.62, 0.03], [0.57, -0.17], [0.61, -0.35], [0.53, -0.57]],
  [[0.57, -0.17], [0.71, -0.33], [0.79, -0.49]],
  [[0.8, 0.07], [0.94, -0.07], [1.03, -0.21], [1.12, -0.29]],
  [[0.85, 0.23], [0.99, 0.27], [1.13, 0.23]],
  [[0.79, 0.36], [0.9, 0.51], [0.97, 0.69], [1.01, 0.82]],
  [[0.66, 0.4], [0.62, 0.58], [0.68, 0.77], [0.64, 0.95]],
  [[0.62, 0.58], [0.49, 0.72], [0.43, 0.87]],
  [[0.5, 0.33], [0.37, 0.43], [0.25, 0.41], [0.14, 0.5]],
  [[0.47, 0.19], [0.34, 0.15], [0.24, 0.19]],
  [[0.52, 0.06], [0.41, -0.06], [0.33, -0.2], [0.22, -0.25]],
]

/**
 * Os anéis quebrados em volta do furo, como a teia de um vidro que levou pedra: o raio (casas, a partir do meio da
 * pedrada) e os pedaços de arco (graus, 0 = para a direita, crescendo para baixo), cada um de rachadura a rachadura.
 */
const ANEIS_QUEBRADOS: readonly (readonly [raio: number, pedacos: readonly (readonly [number, number])[]])[] = [
  [0.29, [[-150, -100], [-62, -12], [22, 72], [112, 158], [196, 236]]],
  [0.46, [[-118, -74], [-32, 12], [52, 96], [142, 184]]],
]
/** De quantos em quantos graus o arco quebrado dobra (as quinas dele), e quanto o raio varia de quina a quina. */
const QUINA_DO_ANEL = 16
const TORTO_DO_ANEL = 0.07

/** Os anéis quebrados como fiadas de pontos tortos (em casas, a partir do eixo). */
function aneisQuebrados(): Ponto[][] {
  const fiadas: Ponto[][] = []
  ANEIS_QUEBRADOS.forEach(([raio, pedacos], n) => {
    pedacos.forEach(([de, ate], i) => {
      const quinas = Math.max(2, Math.round((ate - de) / QUINA_DO_ANEL))
      fiadas.push(Array.from({ length: quinas + 1 }, (_, j): Ponto => {
        const a = (de + ((ate - de) * j) / quinas) * GRAUS
        const r = raio * (1 + (hash(n * 31 + i, j, 233) - 0.5) * 2 * TORTO_DO_ANEL)
        return [PEDRADA.x + Math.cos(a) * r, PEDRADA.y + Math.sin(a) * r]
      }))
    })
  })
  return fiadas
}

/** Todas as trincas do vidro da frente: as rachaduras e os anéis quebrados. Em casas, a partir do eixo. */
export const TRINCAS: readonly (readonly Ponto[])[] = [...RACHADURAS, ...aneisQuebrados()]

/** A trinca como uma forma só, com `larg` px de largura, e os pontos passados por `em`. */
export function formaDasTrincas(em: (p: Ponto) => Ponto, larg: number): Forma {
  // Cada pedaço: [x, y, o vetor até a outra ponta, 1 / comprimento ao quadrado, a caixa dele], em fila: uma conta só por
  // pixel, e o pedaço cuja caixa já fica mais longe que o mais perto achado não é medido.
  const riscos: number[] = []
  const b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const trinca of TRINCAS) {
    for (let i = 1; i < trinca.length; i += 1) {
      const [p, n] = [em(trinca[i - 1]), em(trinca[i])]
      const [vx, vy] = [n[0] - p[0], n[1] - p[1]]
      riscos.push(p[0], p[1], vx, vy, 1 / (vx * vx + vy * vy), Math.min(p[0], n[0]), Math.min(p[1], n[1]), Math.max(p[0], n[0]), Math.max(p[1], n[1]))
      for (const [x, y] of [p, n]) {
        b[0] = Math.min(b[0], x - larg)
        b[1] = Math.min(b[1], y - larg)
        b[2] = Math.max(b[2], x + larg)
        b[3] = Math.max(b[3], y + larg)
      }
    }
  }
  return {
    b,
    d(x, y) {
      let menor = Infinity
      for (let i = 0; i < riscos.length; i += 9) {
        const cx = x < riscos[i + 5] ? riscos[i + 5] - x : x > riscos[i + 7] ? x - riscos[i + 7] : 0
        const cy = y < riscos[i + 6] ? riscos[i + 6] - y : y > riscos[i + 8] ? y - riscos[i + 8] : 0
        if (cx * cx + cy * cy >= menor) continue
        const [dx, dy] = [x - riscos[i], y - riscos[i + 1]]
        const t = limitar((dx * riscos[i + 2] + dy * riscos[i + 3]) * riscos[i + 4], 0, 1)
        const [ex, ey] = [dx - riscos[i + 2] * t, dy - riscos[i + 3] * t]
        menor = Math.min(menor, ex * ex + ey * ey)
      }
      return Math.sqrt(menor) - larg / 2
    },
  }
}

/** O buraco da pedrada em volta de (cx, cy) px, com raio `r` px. */
export function formaDaPedrada(cx: number, cy: number, r: number, lado: number): Forma {
  const R = r * 1.4
  return { b: [cx - R, cy - R, cx + R, cy + R], d: (x, y) => daPedrada((x - cx) * lado, y - cy, r, 17) * 0.8 }
}

function pedrada(o: Obra, vidro: Forma): void {
  const { g, q, tons } = o
  const em = ([x, y]: Ponto): Ponto => [x * g, y * g]
  // Cada trinca: o fio claro da quina do vidro e, ao lado dele, o fio de sombra.
  const fio = formaDasTrincas(em, 0.7 * q)
  const sombra: Forma = { b: [fio.b[0], fio.b[1], fio.b[2] + 2 * q, fio.b[3] + 2 * q], d: (x, y) => fio.d(x - 0.9 * q, y - 0.8 * q) }
  // No creme a trinca clara só se recorta com o fio de sombra ao lado, um pouco mais forte que no vidro cinza de antes.
  o.por(dentroDe(sombra, vidro), (_x, _y, s) => tingir(s, POEIRA, 1), { contorno: 0, alfa: 0.72 })
  o.por(dentroDe(fio, vidro), (_x, _y, s) => tingir(s, FIO_DA_TRINCA, 1), { contorno: 0, alfa: 0.85 })
  // O buraco: o escuro de dentro, com a espessura do vidro acesa na beira de baixo.
  const [cx, cy, r] = [PEDRADA.x * g, PEDRADA.y * g, PEDRADA.r * g]
  const buraco = formaDaPedrada(cx, cy, r, 1)
  o.por(buraco, (x, y, s) => {
    const dentro = -buraco.d(x, y)
    const virada = ((x - cx) * -LUZ_X + (y - cy) * -LUZ_Y) / r
    tingir(s, tons.fundo.escuro, 1)
    tingir(s, tons.fundo.meio, 0.5 * suave(0.2, 0.9, virada))
    if (dentro < 1.5 * q) tingir(s, virada > 0 ? [0xb4, 0xac, 0xb2] : [0x62, 0x56, 0x62], 0.85)
  }, { contorno: 0.1 })
}

// ---------- o mostrador ----------

export interface EstadoDoVidro {
  readonly aceso: boolean
  readonly trincado: boolean
}

/** O vidro, os traços e o aro, sem os ponteiros. */
export function mostrador(o: Obra, estado: EstadoDoVidro): void {
  const { g, q, tons } = o
  const vidro = elipse(0, 0, (VIDRO + 0.02) * g, (VIDRO + 0.02) * g)
  o.por(vidro, estado.aceso ? vidroAceso(o) : vidroApagado(o), { contorno: 0.2 })
  if (estado.trincado) pedrada(o, vidro)
  const tracos = tracosDasHoras(g)
  // A pedrada encolhe a conta dela para 0,8: longe dela, o traço é medido sem ela (`menosPerto`).
  o.por(estado.trincado ? menosPerto(tracos, formaDaPedrada(PEDRADA.x * g, PEDRADA.y * g, PEDRADA.r * g, 1), 0.8) : tracos, (x, y, s, p) => {
    porTom(s, tons.ferro, 0.13 + batida(x / q, y / q, p) * 0.5 + 0.3 * suave(1.3 * q, 0.1 * q, -tracos.d(x + LUZ_X * 1.2 * q, y + LUZ_Y * 1.2 * q)))
    sujar(s, FERRUGEM, 0.5 * suave(0.08, 0.34, ruido(x * 0.1 / q, y * 0.1 / q)))
  }, { contorno: 0.34, projeta: { dist: 0.03 * g, forca: 0.34, suave: 0.02 * g } })
  aro(o)
}
