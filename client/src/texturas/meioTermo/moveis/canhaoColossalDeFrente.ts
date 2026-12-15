/**
 * CANHÃO COLOSSAL VISTO DE FRENTE (14/12/2026, as peças de torre militar em ruína). O mesmo canhão de
 * `canhaoColossal.ts`, agora apontado para quem olha: sai de uma GOLA de chapa dupla no canto de baixo à direita e sobe
 * em fuga para a esquerda, engrossando, até a BOCA, uma roda inteira de anel grosso e aparafusado, com a alma escura e
 * um aro roxo apagado no fundo. A luz corre comprida pelo lado de cima do cano; a barriga cai no escuro e devolve o
 * vinho da chapa do casco; as quatro cintas abraçam o cano em arcos, mais juntas perto da gola, porque ali ele está
 * longe. Da beira de baixo da gola escorre a BORRA roxa, que é de onde começa o fio pintado na parede.
 *
 * JÁ É DESENHADO EM FUGA: a mesma imagem serve às duas vistas (perfil próprio) e a peça é para usar sempre com giro 0.
 * Girar giraria a luz e a fuga junto, e a boca deixaria de olhar para o leitor. Não faz sombra no chão além do assento
 * da gola: a do cano cai longe, na pintura de baixo.
 *
 * O desenho é feito em 672 x 672 (12 x 12 casas) e escala com o menor lado. Só os pingos da borra passam da pegada, uns
 * 0,4 de casa: eles encontram o fio pintado na parede. Numa parede grande, a moldura maior da fenda é pintada em volta
 * da gola. Materiais: `cano` (o canhão) e `moldura` (a chapa da gola; a cor do tecido entra só como tinta). A
 * borra tem cor própria.
 */
import { hash, limitar01, passoSuave, type Rgb } from '../../ruido'
import { capsula, elipse, type Forma, type Ponto } from './formas'
import { contato, ruido, type Peca } from './motor'
import type { MontarMovel } from './contexto'
import {
  CALOR_DE_ARDOSIA, CALOR_DE_PALHA, ESCURO_DA_FORJA, FERRUGEM, batida, escorrido, luzDeTraves, modulo, naEscala, pincelada, por, sextavado, sujar, tingir, tomSo, tonsDe,
  type EscalaDeTons, type Prancheta,
} from './canhaoColossal'

const LADO = 672

// ---------- a fuga: do centro da boca ao centro da fenda ----------

/** O centro da boca e o da fenda: -3,6 e -3,6 casas; +3,9 e +4,0 casas. */
const BOCA = { x: -201.6, y: -201.6, raio: 123.2, alma: 89.6 } as const
const FENDA = { x: 218.4, y: 224 } as const
const FUGA = modulo(FENDA.x - BOCA.x, FENDA.y - BOCA.y)
/** O rumo do cano, da boca para a fenda, e o de través (para baixo à esquerda, a barriga). */
const AX = (FENDA.x - BOCA.x) / FUGA
const AY = (FENDA.y - BOCA.y) / FUGA
const VX = -AY
const VY = AX
/** O raio do cano nos dois centros: dá 3,7 casas de largura onde ele sai de trás da roda e 2,2 onde entra na gola. */
const RAIO_NA_BOCA = 112.5
const RAIO_NA_FENDA = 58
/** O quanto cada volta do cilindro abre para a fenda (fração do raio): mais aberta perto da boca. */
const ABRE_NA_BOCA = 0.5
const ABRE_NA_FENDA = 0.34

/** Onde o ponto cai no cano: `a` ao comprido, `v` de través, `r` o raio ali, `q` = v/r e `volta` a volta que passa nele. */
const NO_CANO = { a: 0, v: 0, r: 1, q: 0, alto: 0, volta: 0 }
function acharNoCano(x: number, y: number, engrossa: number): void {
  const dx = x - BOCA.x
  const dy = y - BOCA.y
  const a = dx * AX + dy * AY
  const v = dx * VX + dy * VY
  const t = limitar01(a / FUGA)
  const r = RAIO_NA_BOCA + (RAIO_NA_FENDA - RAIO_NA_BOCA) * t + engrossa * (1.2 - 0.4 * t)
  const bruto = v / r
  const q = bruto < -1 ? -1 : bruto > 1 ? 1 : bruto
  const alto = Math.sqrt(1 - q * q)
  NO_CANO.a = a
  NO_CANO.v = v
  NO_CANO.r = r
  NO_CANO.q = q
  NO_CANO.alto = alto
  NO_CANO.volta = a - (ABRE_NA_BOCA + (ABRE_NA_FENDA - ABRE_NA_BOCA) * t) * r * alto
}

/** O ponto da volta `volta` no ângulo `q` (de -1 a 1): onde fica o rebite. Duas voltas da conta bastam. */
function pontoDaVolta(volta: number, q: number, engrossa: number): { x: number; y: number; r: number; alto: number } {
  const alto = Math.sqrt(1 - q * q)
  let a = volta
  let r = RAIO_NA_BOCA
  for (let i = 0; i < 4; i += 1) {
    const t = limitar01(a / FUGA)
    r = RAIO_NA_BOCA + (RAIO_NA_FENDA - RAIO_NA_BOCA) * t + engrossa * (1.2 - 0.4 * t)
    a = volta + (ABRE_NA_BOCA + (ABRE_NA_FENDA - ABRE_NA_BOCA) * t) * r * alto
  }
  return { x: BOCA.x + a * AX + q * r * VX, y: BOCA.y + a * AY + q * r * VY, r, alto }
}

/** Um trecho do cano entre as voltas `de` e `ate`, `engrossa` px mais largo: as pontas são arcos que abrem para a fenda. */
function trechoEmFuga(de: number, ate: number, engrossa: number): Forma {
  const raio = RAIO_NA_BOCA + engrossa * 1.2
  const fim = ate + ABRE_NA_BOCA * raio
  const cantos: readonly Ponto[] = [[de, -raio], [de, raio], [fim, -raio], [fim, raio]]
  const xs = cantos.map(([a, v]) => BOCA.x + a * AX + v * VX)
  const ys = cantos.map(([a, v]) => BOCA.y + a * AY + v * VY)
  return {
    b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    d(x, y) {
      // Longe do cano basta a distância de través: a caixa dele é um quadrado e o cano, uma faixa na diagonal.
      const longe = Math.abs((x - BOCA.x) * VX + (y - BOCA.y) * VY) - raio
      if (longe > 6) return longe
      acharNoCano(x, y, engrossa)
      const { a, v, r, q, alto, volta } = NO_CANO
      // A cinta sobe do cano numa rampa curta: reta, a ponta dela virava um espinho na silhueta.
      const deTraves = (v < 0 ? -v : v) - r + (engrossa === 0 ? 0 : engrossa * 1.2 * passoSuave(de + 21, de + 11, a))
      const inclina = (0.42 * (q < 0 ? -q : q)) / (alto + 0.12)
      const g = Math.sqrt(1 + inclina * inclina)
      const antes = (de - volta) / g
      const depois = (volta - ate) / g
      const ponta = antes > depois ? antes : depois
      return deTraves > ponta ? deTraves : ponta
    },
  }
}

/**
 * A luz de través, do lado de cima (-1) para a barriga (1): a faixa comprida no terço de cima, a queda para o escuro e,
 * na beira de baixo, o fio de luz que o casco devolve.
 */
const LUZ_EM_FUGA = luzDeTraves([
  [-1, 0.05], [-0.965, 0.14], [-0.9, 0.26], [-0.81, 0.46], [-0.71, 0.88], [-0.62, 1], [-0.53, 0.8], [-0.41, 0.46],
  [-0.24, 0.28], [-0.02, 0.17], [0.2, 0.08], [0.44, 0.01], [0.68, 0], [0.84, 0.05], [0.915, 0.2], [0.95, 0.28], [0.98, 0.11], [1, 0],
])

/** O vinho do casco na barriga do cano. */
const VINHO_DO_CASCO: Rgb = [0x74, 0x3c, 0x44]

function devolverOVinho(s: Float32Array, q: number, volta: number, p: Peca): void {
  if (q < 0.36) return
  sujar(s, VINHO_DO_CASCO, 0.58 * passoSuave(0.36, 0.74, q) * (0.72 + ruido(volta * 0.03 + p.su, q * 4) * 0.9))
}

// ---------- o cano e as cintas ----------

/** As cintas: a volta, a largura e quanto saem do cano. Mais juntas e mais finas perto da fenda. */
interface Cinta {
  readonly volta: number
  readonly largura: number
  readonly sai: number
  readonly rebites: number
}
const CINTAS: readonly Cinta[] = [
  { volta: 505, largura: 16, sai: 3.8, rebites: 9 },
  { volta: 435, largura: 19, sai: 4.2, rebites: 9 },
  { volta: 331, largura: 22, sai: 4.6, rebites: 10 },
  { volta: 184, largura: 26, sai: 5, rebites: 11 },
]
/** As emendas do tubo (a volta de cada uma) e as mossas de estilhaço (a volta, a altura em `q` e o raio). */
const EMENDAS: readonly number[] = [262, 392]
const MOSSAS: readonly { readonly onde: number; readonly alto: number; readonly raio: number }[] = [{ onde: 232, alto: -0.16, raio: 8 }, { onde: 252, alto: -0.02, raio: 4.6 }, { onde: 372, alto: 0.1, raio: 5 }]

/** A espessura da roda da boca que aparece por trás dela, no rumo do cano. */
const COSTAS = 30

/** Onde o cano acaba, já no escuro: a ponta redonda dele quase encosta na beira de baixo da abertura da gola. */
const FIM_DO_CANO = FUGA - 9

/** Quanto da luz ainda chega à volta `volta` quando o cano entra na gola: some em arco, como o cano. */
function naBocaDaFenda(volta: number): number {
  return passoSuave(FIM_DO_CANO - 1, FIM_DO_CANO - 34, volta)
}

/**
 * A sombra que a roda da boca faz no cano (0 a 1). Vai no tom, e não como sombra projetada do motor: multiplicada em
 * cima da luz rosada ela ficava esverdeada; no tom, cai no arroxeado da escala.
 */
function sombraDaRoda(x: number, y: number): number {
  const f = modulo(x - BOCA.x - COSTAS * AX - 15, y - BOCA.y - COSTAS * AY - 12) - BOCA.raio
  return passoSuave(13, -7, f)
}

function pinturaDoCano(tons: EscalaDeTons): (x: number, y: number, s: Float32Array, p: Peca) => void {
  return (x, y, s, p) => {
    acharNoCano(x, y, 0)
    const { a, q, volta } = NO_CANO
    const onda = ruido(volta * 0.02 + p.su, q * 1.4) * 0.09
    const luz = LUZ_EM_FUGA(q + onda * (1 - q * q))
    const entra = naBocaDaFenda(volta)
    let t = luz * (1.04 - 0.26 * limitar01(a / FUGA)) + pincelada(volta * 0.9, q * 92, p) * (0.45 + luz * 0.75)
    const fio = Math.abs(q + 0.63 + onda * 0.5)
    if (fio < 0.05) t += 0.26 * (1 - fio / 0.05) * passoSuave(-0.16, 0.14, ruido(volta * 0.026 + p.sv, 7.7)) * (1 - 0.6 * limitar01(a / FUGA))
    for (let i = 0; i < EMENDAS.length; i += 1) {
      const d = volta - EMENDAS[i]
      if (d > -2 && d < 5) t += d < 1.6 ? -0.18 * (1 - Math.abs(d + 0.2) / 1.8) : 0.1 * (1 - (d - 1.6) / 3.4)
    }
    for (let i = 0; i < MOSSAS.length; i += 1) {
      const { onde, alto, raio } = MOSSAS[i]
      const dx = (volta - onde) / raio
      const dy = (q - alto) * 92 / raio - dx * 0.3
      if (dx < -3 || dx > 3 || dy < -1.2 || dy > 1.2) continue
      const d = modulo(dx * 0.5, dy * 1.4) + ruido(volta * 0.3 + p.su, y * 0.3) * 0.5
      if (d < 1.2) t += (dy - dx * 0.1) * 0.3 * passoSuave(1.2, 0.8, d) - 0.12 * passoSuave(0.9, 0.2, d)
    }
    // Logo atrás de cada cinta: a sombra dela (no tom, como a da roda) e a ferrugem, que escorre para baixo NA TELA.
    let fonte = 0
    for (let i = 0; i < CINTAS.length; i += 1) {
      const d = volta - CINTAS[i].volta - CINTAS[i].largura
      if (d <= -3 || d >= 40) continue
      if (d < 15) t *= 1 - 0.72 * passoSuave(15, 2, d)
      fonte = d < 0 ? 1 : 1 - d / 40
    }
    t *= volta < 150 ? entra * (1 - 0.8 * sombraDaRoda(x, y)) : entra
    tingir(s, tons, t)
    devolverOVinho(s, q, volta, p)
    if (entra < 0.5) sujar(s, ESCURO_DA_FORJA, 1 - entra * 2)
    if (fonte > 0 && q > -0.6) sujar(s, FERRUGEM, 0.6 * entra * escorrido(x, y, fonte * passoSuave(-0.6, 0.1, q), p))
  }
}

function montarCintas(m: Prancheta, tons: EscalaDeTons): void {
  CINTAS.forEach((cinta, i) => {
    const { volta: onde, largura, sai, rebites } = cinta
    const semente = 62100 + i * 30
    por(
      m,
      trechoEmFuga(onde, onde + largura, sai),
      (x, y, s, p) => {
        acharNoCano(x, y, sai)
        const { a, q, volta } = NO_CANO
        const u = (volta - onde) / largura
        const entra = naBocaDaFenda(volta)
        let t = LUZ_EM_FUGA(q) * (1.08 - 0.26 * limitar01(a / FUGA)) + 0.035 + pincelada(q * 80, volta, p) * 0.8
        // A quina do lado da boca pega a luz; a do lado da fenda cai no escuro.
        if (u < 0.13) t += 0.2 * passoSuave(0.13, 0.02, u) * (0.3 + 0.7 * passoSuave(0.7, -0.4, q))
        if (u > 0.86) t -= 0.2 * passoSuave(0.86, 0.98, u)
        tingir(s, tons, t * (0.3 + 0.7 * entra))
        devolverOVinho(s, q, volta, p)
        sujar(s, FERRUGEM, 0.5 * entra * escorrido(x * 1.2, y, 0.56 + 0.2 * q, p))
      },
      { contorno: 0.3, semente },
    )
    for (let j = 0; j < rebites; j += 1) {
      const q = Math.sin(((j + 0.5) / rebites - 0.5) * Math.PI * 0.94)
      const { x, y, alto } = pontoDaVolta(onde + largura * 0.5, q, sai)
      const raio = 2.5 + largura * 0.045
      const entra = 0.3 + 0.7 * naBocaDaFenda(onde)
      // Perto das beiras o rebite é visto de lado: achatado no rumo de través.
      const achata = Math.max(0.36, alto)
      por(
        m,
        girada(elipse(0, 0, raio, raio * achata), x, y, Math.atan2(AY, AX)),
        tomSo(tons, (LUZ_EM_FUGA(q) * 0.9 + 0.17) * entra),
        { bisel: raio * 0.9, contorno: 0.2, semente: semente + 1 + j, projeta: { dist: 1.8, forca: 0.36, suave: 0.9 } },
      )
    }
  })
}

/** A forma `f` (em volta da origem) girada de `ang` e posta em (cx, cy). */
function girada(f: Forma, cx: number, cy: number, ang: number): Forma {
  const c = Math.cos(ang)
  const n = Math.sin(ang)
  const alcance = Math.max(...f.b.map(Math.abs)) * Math.SQRT2
  return {
    b: [cx - alcance, cy - alcance, cx + alcance, cy + alcance],
    d: (x, y) => f.d((x - cx) * c + (y - cy) * n, (y - cy) * c - (x - cx) * n),
  }
}

// ---------- a gola da fenda ----------

/** A gola: 3,2 x 1,7 casas, inclinada 45 graus, o comprido de baixo à esquerda para cima à direita, de cantos cortados. */
const MEIO_COMPRIDO = 89.6
const MEIO_CURTO = 47.6
const CORTE_DO_CANTO = 13
const CHAPA_DE_CIMA = { comprido: 75, curto: 33.5, corte: 7 } as const
const ABERTURA = { comprido: 65, curto: 23.5, corte: 3 } as const
/** A espessura da chapa que aparece dentro da abertura, na beira de baixo. */
const ESPESSURA = 4.5

/** Onde o ponto cai na moldura: `p` ao comprido (para cima à direita) e `c` no curto (para baixo à direita). */
const NA_MOLDURA = { p: 0, c: 0 }
function acharNaMoldura(x: number, y: number): void {
  const dx = (x - FENDA.x) * Math.SQRT1_2
  const dy = (y - FENDA.y) * Math.SQRT1_2
  NA_MOLDURA.p = dx - dy
  NA_MOLDURA.c = dx + dy
}

function placa(comprido: number, curto: number, corte: number): Forma {
  const alcance = (comprido + curto - corte * 0.5) * Math.SQRT1_2
  return {
    b: [FENDA.x - alcance, FENDA.y - alcance, FENDA.x + alcance, FENDA.y + alcance],
    d(x, y) {
      acharNaMoldura(x, y)
      const qp = Math.abs(NA_MOLDURA.p) - comprido
      const qc = Math.abs(NA_MOLDURA.c) - curto
      const canto = (qp + qc + corte) * Math.SQRT1_2
      const reto = qp > qc ? qp : qc
      return canto > reto ? canto : reto
    },
  }
}

function pontoDaMoldura(p: number, c: number): Ponto {
  return [FENDA.x + (p + c) * Math.SQRT1_2, FENDA.y + (c - p) * Math.SQRT1_2]
}

/** Os 10 rebites grandes: quatro em cada lado comprido e um em cada curto. O cano cobre os do meio do lado de cima. */
const REBITES_DA_MOLDURA: readonly Ponto[] = [
  ...[-68, -24, 24, 68].flatMap((p): Ponto[] => [[p, -40.4], [p, 40.4]]),
  [-82.2, 0], [82.2, 0],
]

const REBITES_NA_TELA: readonly Ponto[] = REBITES_DA_MOLDURA.map(([p, c]) => pontoDaMoldura(p, c))

function montarFenda(m: Prancheta, vinho: EscalaDeTons): void {
  const chapa = (claro: number) => (x: number, y: number, s: Float32Array, p: Peca): void => {
    acharNaMoldura(x, y)
    const alto = -(x - FENDA.x + (y - FENDA.y)) / 150
    tingir(s, vinho, claro + 0.14 * alto + batida(x, y, p) * 0.75)
    let fonte = 0
    for (let i = 0; i < REBITES_NA_TELA.length; i += 1) {
      const d = y - REBITES_NA_TELA[i][1] - 4
      if (d > 0 && d < 24 && Math.abs(x - REBITES_NA_TELA[i][0]) < 6) fonte = Math.max(fonte, 1 - d / 24)
    }
    if (fonte > 0) sujar(s, FERRUGEM, 0.42 * escorrido(x, y, fonte, p))
  }
  por(m, placa(MEIO_COMPRIDO, MEIO_CURTO, CORTE_DO_CANTO), chapa(0.12), { bisel: 2.8, contorno: 0.34, semente: 62300 })
  por(m, placa(CHAPA_DE_CIMA.comprido, CHAPA_DE_CIMA.curto, CHAPA_DE_CIMA.corte), chapa(0.28), { bisel: 2.8, contorno: 0.32, semente: 62301, projeta: { dist: 3, forca: 0.42, suave: 1.6 } })
  // A abertura: o escuro de dentro e, na beira de baixo, a espessura da chapa pegando a luz.
  por(
    m,
    placa(ABERTURA.comprido, ABERTURA.curto, ABERTURA.corte),
    (x, y, s, p) => {
      acharNaMoldura(x, y)
      const daBeira = Math.min(ABERTURA.curto - NA_MOLDURA.c, NA_MOLDURA.p + ABERTURA.comprido)
      if (daBeira < ESPESSURA) {
        tingir(s, vinho, 0.3 - 0.14 * (daBeira / ESPESSURA))
        return
      }
      // O escuro de dentro, com um resto da luz que bate na beira de baixo e volta para o fundo.
      const volta = passoSuave(ABERTURA.curto - 20, ABERTURA.curto - ESPESSURA, NA_MOLDURA.c)
      tingir(s, vinho, 0.02 + 0.06 * volta + batida(x, y, p) * 0.15)
      sujar(s, ESCURO_DA_FORJA, 0.85 - 0.5 * volta)
    },
    { contorno: 0.3, semente: 62302 },
  )
  REBITES_NA_TELA.forEach(([x, y], i) => {
    por(m, elipse(x, y, 5, 5), tomSo(vinho, 0.06), { contorno: 0.2, semente: 62310 + i * 2 })
    por(m, elipse(x - 0.4, y - 0.4, 3.9, 3.9), tomSo(vinho, 0.3), { bisel: 1.9, contorno: 0.28, semente: 62311 + i * 2, projeta: { dist: 1.8, forca: 0.38, suave: 0.9 } })
  })
}

// ---------- a borra roxa ----------

const ROXO: Rgb = [0x5f, 0x47, 0x74]
/** A massa que transborda da abertura e assenta na chapa: [x, y, raio de lado, raio de pé]. */
const MASSA: readonly (readonly [number, number, number, number])[] = [[199, 288, 10.5, 7.5], [214, 277, 18, 11], [232, 260, 14.5, 9.5], [244, 247, 9, 7]]
/** Os pingos: de onde caem, até onde, a grossura do fio e a da gota. Desiguais, o do meio mais comprido. */
const PINGOS: readonly (readonly [number, number, number, number, number])[] = [
  [198, 288, 328, 3.2, 5.2], [215, 283, 357, 5, 7.6], [229.5, 268, 312, 2.5, 4], [242, 250, 339, 3.6, 6],
]
/** Quanto as partes da borra se fundem (px): o que faz gosma no lugar de canudos encostados. */
const FUNDE = 7

function fundir(a: number, b: number): number {
  const h = Math.max(FUNDE - Math.abs(a - b), 0) / FUNDE
  return Math.min(a, b) - (h * h * FUNDE) / 4
}

function formaDaBorra(): Forma {
  const partes: Forma[] = MASSA.map(([x, y, rx, ry]) => elipse(x, y, rx, ry))
  for (const [x, de, ate, fio, gota] of PINGOS) partes.push(capsula(x, de, x, ate - gota, fio), elipse(x, ate - gota, gota, gota * 1.35))
  return {
    b: [182, 234, 260, 366],
    d(x, y) {
      let d = partes[0].d(x, y)
      for (let i = 1; i < partes.length; i += 1) d = fundir(d, partes[i].d(x, y))
      return d + ruido(x * 0.11, y * 0.07 + 40) * 2.4
    },
  }
}

function montarBorra(m: Prancheta): void {
  const roxo = tonsDe(ROXO, [1, 1, 1], 0.3)
  const borra = formaDaBorra()
  // A mancha que a borra deixou na chapa, em volta dela.
  por(m, elipse(220, 273, 33, 25), (_x, _y, s) => tingir(s, roxo, 0), { contorno: 0, alfa: 0.4, suave: 10, semente: 62399 })
  por(
    m,
    borra,
    (x, y, s, p) => {
      // Molhada: o corpo escuro, veios largos que descem, a beira gorda virada para a luz e o brilho comprido dos pingos.
      const beira = passoSuave(-6.5, -0.5, borra.d(x, y))
      const vira = beira > 0 ? Math.max(-1, Math.min(1, (borra.d(x - 1.6, y - 1.3) - borra.d(x + 1.6, y + 1.3)) / 3.6)) : 0
      let t = 0.15 + ruido(x * 0.09 + p.su, y * 0.026 + p.sv) * 0.26 + beira * (vira > 0 ? 0.3 : 0.13) * vira
      for (const [px, de, ate, fio, gota] of PINGOS) {
        const naGota = passoSuave(ate - gota * 3.4, ate - gota * 1.4, y)
        const u = (x - px) / (fio + (gota - fio) * naGota)
        if (u > -1 && u < 1 && y > de - 6 && y < ate) t += 0.42 * passoSuave(0.26, 0.04, Math.abs(u + 0.3)) * passoSuave(de - 6, de + 10, y) * passoSuave(ate - gota * 0.5, ate - gota * 1.5, y) * (0.4 + ruido(y * 0.07 + p.su, px) * 1.3)
      }
      tingir(s, roxo, t)
    },
    { contorno: 0.3, semente: 62400, projeta: { dist: 4, forca: 0.46, suave: 2.4 } },
  )
}

// ---------- a boca ----------

/** Quanto a direção do ponto olha para a luz (1 = de frente para ela, -1 = de costas). */
function paraALuz(dx: number, dy: number, r: number): number {
  return (dx * -0.79 + dy * -0.61) / (r < 1 ? 1 : r)
}

/**
 * A volta da roda (0 a pi, a partir do rumo do cano): contínua dos dois lados. Com o ângulo de -pi a pi a pincelada tinha
 * uma emenda à esquerda; o desvio pelo ruído tira o espelho.
 */
function aoRedor(dx: number, dy: number, r: number): number {
  const c = (dx * AX + dy * AY) / (r < 1 ? 1 : r)
  return Math.acos(c < -1 ? -1 : c > 1 ? 1 : c) + ruido(dx * 0.013 + 9, dy * 0.013 + 4) * 0.8
}

/** O perfil da roda da boca, do lábio para a alma: o lábio boleado, o sulco, a face dos parafusos, o sulco, o chanfro. */
const LABIO = 113
const FACE = 96.5
const SULCO = 2
const PARAFUSOS = 16
const RAIO_DOS_PARAFUSOS = 104.6
/** O fundo da alma: para onde ele foge, o raio dele e o do aro roxo. */
const FUNDO = { x: 22, y: 22.5, raio: 50 } as const
const ROXO_DO_FUNDO: Rgb = [0x50, 0x41, 0x5c]
const RAIAS = 14

/** A profundidade (0 na beira, 1 no fundo, mais que 1 = o fundo) do ponto da alma a (dx, dy) do centro da boca. */
function fundura(dx: number, dy: number): number {
  // |p - w D| = R + w (Rf - R): equação do segundo grau em w, a raiz menor não negativa.
  const queda = FUNDO.raio - BOCA.alma
  const a = FUNDO.x * FUNDO.x + FUNDO.y * FUNDO.y - queda * queda
  const b = -2 * (dx * FUNDO.x + dy * FUNDO.y + BOCA.alma * queda)
  const c = dx * dx + dy * dy - BOCA.alma * BOCA.alma
  const raiz = Math.sqrt(Math.max(0, b * b - 4 * a * c))
  // `a` é negativo (o fundo cabe dentro da beira): a raiz que vale 0 na beira e cresce para dentro é esta.
  return (raiz - b) / (2 * a)
}

function montarBoca(m: Prancheta, tons: EscalaDeTons): void {
  // As costas da roda: a espessura do anel, que aparece do lado da fenda.
  por(
    m,
    capsula(BOCA.x, BOCA.y, BOCA.x + COSTAS * AX, BOCA.y + COSTAS * AY, BOCA.raio - 3),
    (x, y, s, p) => {
      const dx = x - BOCA.x
      const dy = y - BOCA.y
      const q = Math.max(-1, Math.min(1, (dx * VX + dy * VY) / (BOCA.raio - 3)))
      const fora = modulo(dx, dy) - BOCA.raio
      let t = LUZ_EM_FUGA(q) * 0.9 + 0.03 + pincelada(q * 100, fora, p) * 0.9
      // O degrau do meio da espessura, e a sombra encostada na roda.
      if (Math.abs(fora - 12) < 1.6) t -= 0.16
      else if (fora > 13 && fora < 16) t += 0.07
      t -= 0.16 * passoSuave(7, 0, fora)
      tingir(s, tons, t)
      devolverOVinho(s, q, fora * 3, p)
    },
    { bisel: 2, contorno: 0.32, semente: 62500 },
  )
  por(
    m,
    elipse(BOCA.x, BOCA.y, BOCA.raio, BOCA.raio),
    (x, y, s, p) => {
      const dx = x - BOCA.x
      const dy = y - BOCA.y
      const r = Math.sqrt(dx * dx + dy * dy)
      const luz = paraALuz(dx, dy, r)
      const angulo = aoRedor(dx, dy, r)
      const pincel = pincelada(angulo * 100, r * 1.2, p)
      let t: number
      if (r > LABIO) {
        // O lábio boleado: a luz de cima à esquerda no alto dele, o escuro do outro lado e um fio devolvido na beira.
        const u = (r - LABIO) / (BOCA.raio - LABIO)
        const dobra = Math.sin(u * Math.PI * 0.5)
        t = 0.36 + 0.56 * luz * (0.35 + 0.65 * dobra) + 0.1 * (1 - dobra) + pincel
        if (luz < -0.2 && u > 0.6) t += 0.22 * passoSuave(0.6, 0.85, u) * passoSuave(1, 0.9, u)
      } else if (r > FACE) {
        t = 0.29 + 0.21 * luz + pincel * 0.9
      } else {
        // O chanfro da alma olha para dentro: claro do lado de longe da luz, escuro do lado dela.
        t = 0.3 - 0.4 * luz + pincel * 0.6
      }
      if (Math.abs(r - LABIO) < SULCO) t -= 0.24 * (1 - Math.abs(r - LABIO) / SULCO)
      if (Math.abs(r - FACE) < SULCO) t -= 0.2 * (1 - Math.abs(r - FACE) / SULCO)
      // A fuligem do tiro sai da alma em raios desiguais.
      const sopro = ruido(angulo * 7 + p.su, 3.1) * 14 + ruido(angulo * 19 + p.sv, r * 0.04) * 8
      t -= 0.2 * passoSuave(FACE + 12 + sopro, FACE - 5 + sopro, r) * (0.4 + t)
      tingir(s, tons, t)
      const calor = ruido(angulo * 2.4 + p.sv, r * 0.05 + p.su)
      sujar(s, CALOR_DE_PALHA, 0.34 * passoSuave(FACE + 1, FACE - 4, r) * passoSuave(-0.3, 0.1, calor))
      sujar(s, CALOR_DE_ARDOSIA, 0.3 * passoSuave(0.02, 0.2, calor) * passoSuave(LABIO + 2, FACE + 6, r))
      sujar(s, FERRUGEM, 0.5 * escorrido(x, y, 0.42 + 0.22 * (dy / BOCA.raio), p))
    },
    { bisel: 2.2, contorno: 0.34, semente: 62510 },
  )
  for (let i = 0; i < PARAFUSOS; i += 1) {
    const a = ((i + 0.5) / PARAFUSOS) * Math.PI * 2
    const x = BOCA.x + Math.cos(a) * RAIO_DOS_PARAFUSOS
    const y = BOCA.y + Math.sin(a) * RAIO_DOS_PARAFUSOS
    const luz = paraALuz(Math.cos(a), Math.sin(a), 1)
    const giro = hash(i, 7, 62) * 1.05
    por(m, elipse(x, y, 7, 7), tomSo(tons, 0.14 + 0.08 * luz), { contorno: 0.2, semente: 62520 + i * 3 })
    por(m, sextavado(x, y, 5.7, giro), tomSo(tons, 0.54 + 0.16 * luz), { bisel: 2, contorno: 0.28, semente: 62521 + i * 3, projeta: { dist: 2.4, forca: 0.4, suave: 1.1 } })
  }
  por(
    m,
    elipse(BOCA.x, BOCA.y, BOCA.alma, BOCA.alma),
    (x, y, s, p) => {
      const dx = x - BOCA.x
      const dy = y - BOCA.y
      const w = fundura(dx, dy)
      if (w >= 1) {
        tingir(s, tons, 0)
        return
      }
      // A parede de dentro: as raias em espiral, a luz que entra do lado de baixo e o aro roxo apagado lá no fundo.
      const cx = dx - w * FUNDO.x
      const cy = dy - w * FUNDO.y
      const r = modulo(cx, cy)
      const luz = paraALuz(cx, cy, r)
      const raia = Math.cos(Math.atan2(cy, cx) * RAIAS + w * 7)
      const beira = passoSuave(0.5, 0, w)
      tingir(s, tons, (0.07 - 0.2 * Math.min(0, luz)) * beira + raia * 0.05 * passoSuave(0.8, 0.1, w) + batida(x, y, p) * 0.15)
      sujar(s, ROXO_DO_FUNDO, 0.95 * passoSuave(0.8, 0.87, w) * passoSuave(1, 0.965, w))
    },
    { contorno: 0.2, semente: 62580 },
  )
}

// ---------- a montagem ----------

/** O vinho da chapa: a tinta velha do casco, sem o vermelho do tecido. */
const TINTA_DA_CHAPA: Rgb = [0.84, 0.84, 0.95]

export const montarCanhaoColossalDeFrente: MontarMovel = (c, cena) => {
  const k = Math.min(c.w, c.h) / LADO
  const m: Prancheta = { c, cena, k }
  const ferro = tonsDe(c.m.cano.rgb)
  const vinho = tonsDe(c.m.moldura.rgb, TINTA_DA_CHAPA, 0.15)
  cena.corDoPiso = ESCURO_DA_FORJA
  cena.sombras.push(contato(naEscala(placa(MEIO_COMPRIDO, MEIO_CURTO, CORTE_DO_CANTO), k), 0.3))
  montarFenda(m, vinho)
  montarBorra(m)
  por(m, trechoEmFuga(40, FIM_DO_CANO, 0), pinturaDoCano(ferro), { contorno: 0.32, semente: 62000, projeta: { dist: 8, forca: 0.5, suave: 4 } })
  montarCintas(m, ferro)
  montarBoca(m, ferro)
}
