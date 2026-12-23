/**
 * APOIO DAS CADEIRAS E BANCOS (22/12/2026, família "Cadeiras e bancos" do item 16 do goal): o que a cadeira de encosto
 * curvo, a cadeira nobre, o banco partido e o banco em arco dividem: a FERRADURA do encosto, o PEDAÇO DE RODA do banco
 * curvo, a VOLUTA do espaldar, a ALMOFADA e a linha da QUEBRA.
 *
 * De cima um assento é quase nada: um quadrado. O que diz "cadeira" ou "banco" é a peça que o abraça, e ela é curva. Por
 * isso as curvas daqui são formas por conta (raio e ângulo), e não polígonos de muitos pontos: a beira sai lisa em
 * qualquer zoom, o veio corre pela curva (`veioNoArco`) e a peça custa menos para assar.
 */
import { misturar, type Rgb } from '../../ruido'
import { capsula, elipse, elipseGirada, poligono, type Caixa, type Forma, type Ponto } from './formas'
import { ruido, texturaDaClasse, type Arco, type MaterialDaPeca, type OpcoesDaPeca, type Textura } from './motor'
import { QUARTO } from './contexto'
import type { Lugar, Por } from './apoioDosCaixotes'
import { claridade, noLugar, traco } from './apoioDosLivrosEPapeis'
import { lascas } from './apoioDosMoveisGastos'
import { semEstourar } from './apoioDosFardosSacosEVasos'

// ---------- as cores ----------

/** A nogueira escura de taverna e de castelo: a madeira escolhida puxada para ela continua mudando com o material. */
const ESCURA: Rgb = [0x4d, 0x3c, 0x30]

/** A madeira escolhida, escurecida na força `t` (0 a 1). */
export function madeiraEscura(m: MaterialDaPeca, t: number): MaterialDaPeca {
  return { ...m, rgb: misturar(m.rgb, ESCURA, t) }
}

/** Uma cor lisa clara ou escura tirada de um material: o vivo da almofada, o fundo do sulco. */
export function tomDe(m: MaterialDaPeca, para: Rgb, t: number): MaterialDaPeca {
  return { ...m, rgb: misturar(m.rgb, para, t) }
}

// ---------- as formas curvas ----------

/** Um pedaço de roda: o centro, de que raio a que raio, para onde olha o meio dele e quanto abre de cada lado (rad). */
export interface PedacoDeRoda {
  readonly cx: number
  readonly cy: number
  readonly de: number
  readonly ate: number
  readonly meio: number
  readonly abre: number
}

const VOLTA = Math.PI * 2
/** A diferença entre dois rumos, pelo lado curto. */
const voltaCurta = (a: number): number => a - Math.round(a / VOLTA) * VOLTA

function caixaDaRoda({ cx, cy, de, ate, meio, abre }: PedacoDeRoda): Caixa {
  const pontas = [meio - abre, meio + abre]
  const cantos: Ponto[] = pontas.flatMap((a): Ponto[] => [[cx + de * Math.cos(a), cy + de * Math.sin(a)], [cx + ate * Math.cos(a), cy + ate * Math.sin(a)]])
  for (let k = 0; k < 4; k += 1) {
    if (Math.abs(voltaCurta(k * QUARTO - meio)) < abre) cantos.push([cx + ate * Math.cos(k * QUARTO), cy + ate * Math.sin(k * QUARTO)])
  }
  return [Math.min(...cantos.map((p) => p[0])), Math.min(...cantos.map((p) => p[1])), Math.max(...cantos.map((p) => p[0])), Math.max(...cantos.map((p) => p[1]))]
}

/** A tábua curva: as duas beiras em arco, as pontas no rumo do centro e os quatro cantos arredondados por `canto`. */
export function pedacoDeRoda(roda: PedacoDeRoda, canto = 0): Forma {
  const { cx, cy, de, ate, meio, abre } = roda
  const [cm, sm, ca, sa] = [Math.cos(meio), Math.sin(meio), Math.cos(abre), Math.sin(abre)]
  const raio = (de + ate) / 2
  const meiaFaixa = (ate - de) / 2 - canto
  return {
    b: caixaDaRoda(roda),
    d(x, y) {
      const dx = x - cx
      const dy = y - cy
      const ao = dx * cm + dy * sm
      let de0 = dy * cm - dx * sm
      if (de0 < 0) de0 = -de0
      const r = Math.sqrt(dx * dx + dy * dy)
      const naFaixa = (r > raio ? r - raio : raio - r) - meiaFaixa
      const naPonta = de0 * ca - ao * sa + canto
      const ox = naFaixa > 0 ? naFaixa : 0
      const oy = naPonta > 0 ? naPonta : 0
      const dentro = naFaixa > naPonta ? naFaixa : naPonta
      return Math.sqrt(ox * ox + oy * oy) + (dentro < 0 ? dentro : 0) - canto
    },
  }
}

/** O veio que corre pela roda. */
export function veioNoArco({ cx, cy, de, ate, meio, abre }: PedacoDeRoda): Arco {
  return { cx, cy, r: (de + ate) / 2, a0: meio - abre }
}

/** O ponto da imagem nas medidas da roda (px): quanto ele anda pela linha do meio dela e a que distância do centro está. */
export function aoLongoDaRoda({ cx, cy, de, ate, meio }: PedacoDeRoda): (x: number, y: number) => Ponto {
  const raio = (de + ate) / 2
  return (x, y) => [voltaCurta(Math.atan2(y - cy, x - cx) - meio) * raio, Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy))]
}

/**
 * A FERRADURA do encosto: meia volta atrás e dois braços retos para a frente (o lado de baixo). `meia` diz a meia
 * largura em cada ponto, de 0 (o meio das costas) a 1 (a ponta do braço): é ela que deixa o arco grosso no meio.
 */
export interface Ferradura {
  readonly cx: number
  readonly cy: number
  /** O raio da linha do meio e o quanto os braços avançam (px). */
  readonly r: number
  readonly braco: number
  readonly meia: (t: number) => number
  /** Quanto os braços se fecham (+) ou se abrem (-) na ponta (px). */
  readonly fecha?: number
}

export function ferradura({ cx, cy, r, braco, meia, fecha = 0 }: Ferradura): Forma {
  const arco = r * QUARTO
  const total = arco + braco
  const larga = Math.max(...Array.from({ length: 21 }, (_, i) => meia(i / 20)))
  const ponta = meia(1)
  return {
    b: [cx - r - larga, cy - r - larga, cx + r + larga, cy + braco + ponta],
    d(x, y) {
      const px = x < cx ? cx - x : x - cx
      const py = y - cy
      if (py <= 0) {
        const t = (Math.atan2(px, -py) * r) / total
        const longe = Math.sqrt(px * px + py * py) - r
        return (longe < 0 ? -longe : longe) - meia(t)
      }
      if (py >= braco) return Math.hypot(px - r + fecha, py - braco) - ponta
      const longe = px - r + (fecha * py * py) / (braco * braco)
      return (longe < 0 ? -longe : longe) - meia((arco + py) / total)
    },
  }
}

/** Uma forma maior (+) ou menor (-) que a outra por igual em toda a volta (px): a borda de madeira do estofado, o vivo da almofada. */
export function comFolga(f: Forma, folga: number): Forma {
  const [x0, y0, x1, y1] = f.b
  return { b: [x0 - folga, y0 - folga, x1 + folga, y1 + folga], d: (x, y) => f.d(x, y) - folga }
}

/**
 * O lado que FICA de uma peça partida, para cruzar (`dentroDe`) com a peça inteira: meio plano que acaba em dentes na
 * linha da quebra. `rumo` = para onde a peça ia; `meia` = a meia largura dela ali. É meio plano, e não uma faixa, porque
 * a peça curva sai da faixa logo adiante.
 */
export function ateAQuebra([x, y]: Ponto, rumo: number, meia: number, alto: number, dentes: number, sem: number): Forma {
  const [ux, uy] = [Math.cos(rumo), Math.sin(rumo)]
  const em = (ao: number, atraves: number): Ponto => [x + ux * ao - uy * atraves, y + uy * ao + ux * atraves]
  return poligono([...lascas(em(0, -meia), em(0, meia), [ux, uy], alto, dentes, sem), em(0, LONGE), em(-LONGE, LONGE), em(-LONGE, -LONGE), em(0, -LONGE)])
}

/** Bem mais que qualquer móvel da família (px): onde acaba o meio plano da quebra. */
const LONGE = 200

// ---------- a voluta ----------

/** O sulco da espiral: a meia largura (px), a força e em quantas voltas ela se enrola do olho à beira. */
const MEIO_SULCO = 0.42
const FORCA_DO_SULCO = 0.44
const VOLTAS_DA_ESPIRAL = 1.6

/** A espiral cavada na ponta enrolada do espaldar. `sentido` = 1 enrola com o relógio, -1 ao contrário. */
export function texDaVoluta(cx: number, cy: number, r: number, sentido: 1 | -1, veio: Textura | null = texturaDaClasse('madeira')): Textura {
  const passo = r / VOLTAS_DA_ESPIRAL
  return (u, v, x, y, p, s, escala) => {
    if (veio !== null) veio(u, v, x, y, p, s, escala)
    const dx = x - cx
    const dy = y - cy
    const longe = Math.sqrt(dx * dx + dy * dy)
    const t = longe / passo - (sentido * Math.atan2(dy, dx)) / VOLTA
    const sulco = (t - Math.round(t)) * passo
    // Perto da beira o sulco some: ele encontra o corpo do espaldar, não corta a silhueta.
    const some = Math.min(1, Math.max(0, (r - longe) / 1.1))
    s[3] += some * (0.1 * traco(sulco + 0.75, 0.4, escala) - FORCA_DO_SULCO * traco(sulco, MEIO_SULCO, escala))
  }
}

// ---------- a almofada ----------

export interface Recheio {
  /** Os meios lados (px) e o quanto ela estufa no meio. */
  readonly a: number
  readonly b: number
  readonly alto: number
  /** Os botões que a prendem: cada um afunda o pano em volta e puxa quatro vincos. */
  readonly botoes?: readonly Ponto[]
  readonly vinco?: number
  /** O claro macio do meio do assento, puxado para o lado da luz (0 = nenhum). */
  readonly clarao?: number
}

/** Quanto o botão afunda (px) e em que raio. */
const FUNDO_DO_BOTAO = 1.5
const RAIO_DO_FUNDO = 2.5
/** A força da luz do recheio: metade da conta do motor, senão a almofada vira bola. */
const LUZ_DO_RECHEIO = 0.6

/** O pano recheado: a luz sai da altura do recheio, então o claro fica do lado da luz em qualquer giro. */
export function texDaAlmofada(lugar: Lugar, luz: Ponto, { a, b, alto, botoes = [], vinco = 3.6, clarao = 0 }: Recheio, pano: Textura | null): Textura {
  const l = Math.hypot(luz[0], luz[1]) || 1
  const [mx, my] = [(-luz[0] / l) * a * 0.22, (-luz[1] / l) * b * 0.22]
  const recheio = noLugar(lugar, (px, py, s, escala) => {
    const [u, v] = [Math.min(1, Math.abs(px / a)), Math.min(1, Math.abs(py / b))]
    const [u3, v3] = [u * u * u, v * v * v]
    let gx = ((-4 * alto * u3) / a) * (1 - v3 * v) * Math.sign(px)
    let gy = ((-4 * alto * v3) / b) * (1 - u3 * u) * Math.sign(py)
    let risca = 0
    for (const [bx, by] of botoes) {
      const dx = px - bx
      const dy = py - by
      const dd = dx * dx + dy * dy
      if (dd > vinco * vinco * 2.4) continue
      const fundo = (2 * FUNDO_DO_BOTAO * Math.exp(-dd / (RAIO_DO_FUNDO * RAIO_DO_FUNDO))) / (RAIO_DO_FUNDO * RAIO_DO_FUNDO)
      gx += fundo * dx
      gy += fundo * dy
      const longe = Math.sqrt(dd)
      const diagonal = Math.abs(Math.abs(dx) - Math.abs(dy)) * Math.SQRT1_2
      risca = Math.max(risca, (1 - longe / (vinco * 1.5)) * traco(diagonal, 0.36, escala))
    }
    s[3] += LUZ_DO_RECHEIO * claridade(luz, gx, gy) - 0.16 * Math.max(0, risca)
    if (clarao > 0) s[3] += clarao * (Math.exp(-(((px - mx) / a) ** 2 + ((py - my) / b) ** 2) * 2.6) - 0.4)
  })
  return (u, v, x, y, p, s, escala) => {
    if (pano !== null) pano(u, v, x, y, p, s, escala)
    recheio(u, v, x, y, p, s, escala)
    semEstourar(s)
  }
}

/** Duas texturas numa peça só: a de baixo e o risco por cima. */
export function porCima(baixo: Textura | null, cima: Textura): Textura {
  return (u, v, x, y, p, s, escala) => {
    if (baixo !== null) baixo(u, v, x, y, p, s, escala)
    cima(u, v, x, y, p, s, escala)
  }
}

/** O laço que amarra a almofada no encosto: duas voltas de fita e o nó. */
export function laco(por: Por, x: number, y: number, ang: number, fita: MaterialDaPeca, o: OpcoesDaPeca = {}): void {
  for (const lado of [-1, 1]) {
    const a = ang + lado * 0.62
    const [cx, cy] = [x + Math.cos(a) * 2.1 * lado, y + Math.sin(a) * 2.1 * lado]
    por(elipseGirada(cx, cy, 2.1, 1.15, a), fita, { bisel: 0.9, contorno: 0.16, projeta: { dist: 0.8, forca: 0.34, suave: 0.5 }, ...o })
  }
  por(elipse(x, y, 1, 1), fita, { bisel: 0.8, contorno: 0.14, ...o, tom: (o.tom ?? 1) * 1.14 })
}

// ---------- o que caiu no assento ----------

const FOLHA_SECA: Rgb = [0xb2, 0x7a, 0x44]
/** Meio comprimento e meia largura da folha (px). */
const FOLHA_L = 4.4
const FOLHA_M = 2

/** Uma folha seca caída: a lâmina torta, clara de um lado do risco do meio, e o cabinho. */
export function folhaSeca(por: Por, x: number, y: number, ang: number, k = 1, cor: Rgb = FOLHA_SECA): void {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const em = (a: number, b: number): Ponto => [x + (a * co - b * si) * k, y + (a * si + b * co) * k]
  const L = FOLHA_L
  const M = FOLHA_M
  const lamina = poligono([em(-L, 0), em(-L * 0.55, -M * 0.8), em(0, -M), em(L * 0.55, -M * 0.62), em(L, 0.3), em(L * 0.45, M * 0.7), em(-L * 0.1, M * 0.92), em(-L * 0.62, M * 0.6)])
  const risco: Textura = (_u, _v, px, py, _p, s, escala) => {
    const [dx, dy] = [(px - x) / k, (py - y) / k]
    const [ao, atraves] = [dx * co + dy * si, dy * co - dx * si]
    s[3] += (atraves < 0 ? 0.07 : -0.09) + 0.1 * ruido(ao * 0.9, atraves * 1.4) - 0.3 * traco(atraves - ao * 0.03, 0.26, escala)
  }
  por(capsula(...em(-L * 0.9, 0), ...em(-L * 1.55, 0.7), 0.42 * k), { classe: 'liso', rgb: cor }, { bisel: 0.2, contorno: 0, tom: 0.7 })
  por(lamina, { classe: 'liso', rgb: cor }, { bisel: 0.5, contorno: 0.16, textura: risco, projeta: { dist: 0.8, forca: 0.32, suave: 0.5 } })
}
