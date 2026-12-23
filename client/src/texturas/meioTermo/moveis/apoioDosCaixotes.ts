/**
 * APOIO DOS CAIXOTES (22/12/2026, família "Caixas e caixotes" do item 16 do goal): o que a caixa reforçada, a pilha
 * torta, o caixote aberto e o caixote nevado dividem, para os quatro lerem como coisa do mesmo armazém.
 *
 * O CAIXOTE é montado em planos, sempre de baixo para cima: o corpo escuro (é ele que aparece nas frestas e faz a
 * sombra no de baixo), as tábuas da tampa uma a uma, a moldura e a travessa em X por cima. Cada plano tem o tom dele
 * (a tampa afundada mais escura, a moldura mais clara): é esse degrau que diz "madeira pregada", não um contorno.
 *
 * Tudo é desenhado em volta da origem e levado para o LUGAR (meio e giro) na hora de virar peça: um caixote torto é o
 * mesmo caixote, e a luz continua vindo de cima à esquerda da imagem em qualquer giro.
 */
import { hash, type Rgb } from '../../ruido'
import { anel, barra, cadeia, caixa, dentroDe, elipse, poligono, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Projecao, type Textura } from './motor'
import { PREGO, QUARTO, type ContextoDoMovel } from './contexto'

/** O escuro do fundo de caixote e das frestas: o levantamento do preto cai aqui, e não no marrom avermelhado da nogueira. */
export const ESCURO_DO_CAIXOTE: Rgb = [0x4f, 0x40, 0x36]
/** De que lado vem a luz, no chão (a do motor). */
const LUZ: Ponto = [-0.79, -0.61]

// ---------- o lugar ----------

/** Onde uma coisa fica: o meio, em px do protótipo, e o giro (rad). */
export interface Lugar {
  readonly x: number
  readonly y: number
  readonly ang: number
}

/** A forma `f`, desenhada em volta da origem, girada e levada para o lugar. */
export function levada(f: Forma, { x: cx, y: cy, ang }: Lugar): Forma {
  if (cx === 0 && cy === 0 && ang === 0) return f
  const co = Math.cos(ang)
  const si = Math.sin(ang)
  const [x0, y0, x1, y1] = f.b
  const xs = [x0 * co - y0 * si, x1 * co - y0 * si, x1 * co - y1 * si, x0 * co - y1 * si]
  const ys = [x0 * si + y0 * co, x1 * si + y0 * co, x1 * si + y1 * co, x0 * si + y1 * co]
  return {
    b: [cx + Math.min(...xs), cy + Math.min(...ys), cx + Math.max(...xs), cy + Math.max(...ys)],
    d(x, y) {
      const dx = x - cx
      const dy = y - cy
      return f.d(dx * co + dy * si, -dx * si + dy * co)
    },
  }
}

/** Põe na cena uma peça desenhada em volta da origem do lugar; o veio gira junto. */
export type Por = (forma: Forma, mat: MaterialDaPeca, o?: OpcoesDaPeca) => void

export function porNoLugar(c: ContextoDoMovel, cena: Cena, lugar: Lugar): Por {
  return (forma, mat, o = {}) => {
    cena.partes.push(c.peca(levada(forma, lugar), mat, { ...o, eixo: (o.eixo ?? 0) + lugar.ang }))
  }
}

// ---------- a sombra ----------

/**
 * Quanto a sombra de uma coisa anda no tampo da de baixo, por px de degrau: o passo da sombra no chão, um pouco
 * esticado. É ela que diz que um caixote está em cima do outro.
 */
const ALCANCE_DA_SOMBRA = Math.hypot(SOMBRA_X, SOMBRA_Y) * 1.25
const FORCA_NO_DE_BAIXO = 0.44
/** A sombra no chão do que está no alto da pilha, mais firme que a padrão da altura dele. */
const FORCA_NO_CHAO_DO_ALTO = 0.3

/** A sombra no chão de uma forma de altura `topo` (px): com o contato no pé, se ela encosta no chão. */
export function sombraNoChao(cena: Cena, forma: Forma, topo: number, encosta: boolean): void {
  if (encosta) cena.sombras.push(contato(forma), { forma, z: topo })
  else cena.sombras.push({ forma, z: topo, forca: FORCA_NO_CHAO_DO_ALTO })
}

/** A sombra que uma coisa faz na de baixo, `degrau` px mais abaixo. */
export function sombraNoDeBaixo(degrau: number): Projecao {
  return { dist: degrau * ALCANCE_DA_SOMBRA, forca: FORCA_NO_DE_BAIXO, suave: 1.3 }
}

// ---------- a madeira pregada ----------

/** A luz de uma tábua de caixote e o quanto, no máximo, a ficha da madeira clareia até ela. */
const LUZ_DA_TABUA = 150
const CLAREIA_NO_MAXIMO = 1.25
/** O quanto a tábua crua desbota: clareada só na luz, a ripa ao sol passava do teto de cor do estilo. */
const DESBOTA = 0.14

/**
 * A madeira de caixote: crua, serrada e sem cera, mais clara que a dos móveis da mesma ficha (o carvalho cai no pardo
 * quente `#b9895f` da paleta). O pinho, que já nasce claro, fica como é.
 */
export function madeiraCrua(m: MaterialDaPeca): MaterialDaPeca {
  const [r, g, b] = m.rgb
  const luz = 0.3 * r + 0.59 * g + 0.11 * b
  const k = Math.min(CLAREIA_NO_MAXIMO, Math.max(1, LUZ_DA_TABUA / luz))
  const crua = (canal: number): number => (canal + (luz - canal) * DESBOTA) * k
  return { ...m, rgb: [crua(r), crua(g), crua(b)] }
}

/** A fresta entre duas tábuas (px do protótipo): por ela aparece o corpo escuro. */
const FRESTA = 0.7
/** Uma tábua em cada tantas tem um nó. */
const PARTE_COM_NO = 0.4
const NO_DA_MADEIRA: MaterialDaPeca = { classe: 'liso', rgb: [0x5c, 0x42, 0x2c] }

/**
 * As tábuas de uma tampa ou de um fundo, uma peça por tábua: a fresta fica onde foi desenhada (a listra da textura cai
 * onde a semente manda) e cada tábua tem o tom dela. De pé, ou deitadas.
 */
export function tabuas(por: Por, [x0, y0, x1, y1]: Caixa, n: number, mad: MaterialDaPeca, tom: number, sem: number, deitadas = false): void {
  const [c0, c1] = deitadas ? [y0, y1] : [x0, x1]
  const larg = (c1 - c0) / n
  // Os cortes de dentro saem um pouco do lugar: tábua de caixote não tem a mesma largura.
  const corte = (i: number): number => c0 + i * larg + (i === 0 || i === n ? 0 : (hash(i, sem, 901) - 0.5) * larg * 0.24)
  for (let i = 0; i < n; i += 1) {
    const de = corte(i) + (i === 0 ? 0 : FRESTA / 2)
    const ate = corte(i + 1) - (i === n - 1 ? 0 : FRESTA / 2)
    const forma = deitadas ? caixa(x0, de, x1, ate, 0.4) : caixa(de, y0, ate, y1, 0.4)
    por(forma, mad, { eixo: deitadas ? 0 : QUARTO, tabua: 0, bisel: 0.8, contorno: 0.18, tom: tom * (0.93 + 0.14 * hash(i, sem, 902)), semente: sem + i })
    if (hash(i, sem, 903) > PARTE_COM_NO) continue
    const ao = 0.18 + 0.64 * hash(i, sem, 904)
    const meio = (de + ate) / 2 + (hash(i, sem, 905) - 0.5) * larg * 0.3
    const no = deitadas ? elipse(x0 + (x1 - x0) * ao, meio, 1.2, 0.55) : elipse(meio, y0 + (y1 - y0) * ao, 0.55, 1.2)
    por(no, NO_DA_MADEIRA, { bisel: 0, contorno: 0, alfa: 0.5, suave: 0.4 })
  }
}

/** Uma cabeça de prego: um ponto de ferro. */
export function prego(por: Por, x: number, y: number, r = 0.62): void {
  por(elipse(x, y, r, r), PREGO, { bisel: r, contorno: 0, metal: 0.2 })
}

/** A sombra da ripa pregada nas tábuas de baixo. */
const SOMBRA_DA_RIPA: Projecao = { dist: 1.4, forca: 0.36, suave: 0.8 }

/**
 * A moldura de quatro ripas em volta de uma tampa de meios lados (a, b), em cata-vento: cada ripa cobre a ponta da
 * vizinha, com dois pregos na emenda.
 */
export function moldura(por: Por, a: number, b: number, m: number, mad: MaterialDaPeca, tom: number, sem: number): void {
  const ripa = (x0: number, y0: number, x1: number, y1: number, dePe: boolean, k: number): void => {
    por(caixa(x0, y0, x1, y1, 0.6), mad, { eixo: dePe ? QUARTO : 0, tabua: 0, bisel: 1, contorno: 0.2, tom: tom * (0.96 + 0.08 * hash(k, sem, 911)), semente: sem + k, projeta: SOMBRA_DA_RIPA })
  }
  ripa(-a, -b, a - m, -b + m, false, 1)
  ripa(a - m, -b, a, b - m, true, 2)
  ripa(-a + m, b - m, a, b, false, 3)
  ripa(-a, -b + m, -a + m, b, true, 4)
  const k = m * 0.3
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    prego(por, sx * (a - m / 2 - k * 0.6), sy * (b - m / 2 + k * 0.6))
    prego(por, sx * (a - m / 2 + k * 0.6), sy * (b - m / 2 - k * 0.6))
  }
}

/** A travessa em X por dentro da moldura: uma ripa inteira por cima da outra. */
function travessaEmX(por: Por, a: number, b: number, m: number, mad: MaterialDaPeca, tom: number, sem: number): void {
  const [ia, ib] = [a - m, b - m]
  const dentro = caixa(-ia, -ib, ia, ib)
  const subida = Math.atan2(ib, ia)
  const larg = m * 0.92
  por(dentroDe(barra(-ia, -ib, ia, ib, larg), dentro), mad, { eixo: subida, tabua: 0, bisel: 0.9, contorno: 0.2, tom: tom * 0.97, semente: sem + 1, projeta: SOMBRA_DA_RIPA })
  por(dentroDe(barra(ia, -ib, -ia, ib, larg), dentro), mad, { eixo: Math.PI - subida, tabua: 0, bisel: 0.9, contorno: 0.2, tom: tom * 1.03, semente: sem + 2, projeta: SOMBRA_DA_RIPA })
  prego(por, 0, 0)
}

// ---------- o caixote inteiro ----------

export interface Caixote extends Lugar {
  /** Os meios lados (px do protótipo). */
  readonly a: number
  readonly b: number
  /** A altura do tampo e o degrau até o que está embaixo (px); degrau 0 = está no chão. */
  readonly topo: number
  readonly degrau: number
  readonly mad: MaterialDaPeca
  readonly tom: number
  readonly sem: number
  /** No meio de uma pilha a prumo a sombra no chão já é a do de cima e a do de baixo: não se paga a dele. */
  readonly semSombraNoChao?: boolean
}

/** O canto do caixote (px do protótipo) e a largura da moldura, em fração do lado menor. */
const CANTO = 0.6
const MOLDURA = 0.16

export function larguraDaMoldura(q: Pick<Caixote, 'a' | 'b'>): number {
  return Math.min(q.a, q.b) * 2 * MOLDURA
}

/** O corpo escuro fica este tanto para dentro (px do protótipo): rente à beira, ele aparecia como um risco preto em volta. */
const RECUO_DO_CORPO = 0.7

function encolhida(f: Forma, k: number): Forma {
  return { b: [f.b[0] + k, f.b[1] + k, f.b[2] - k, f.b[3] - k], d: (x, y) => f.d(x, y) + k }
}

/** O corpo do caixote: a sombra no chão, a sombra no de baixo e o fundo escuro. Devolve quem põe peça no lugar dele. */
export function corpoDoCaixote(c: ContextoDoMovel, cena: Cena, q: Caixote, contorno: Forma = caixa(-q.a, -q.b, q.a, q.b, CANTO)): Por {
  const por = porNoLugar(c, cena, q)
  if (q.semSombraNoChao !== true) sombraNoChao(cena, levada(contorno, q), q.topo, q.degrau === 0)
  por(encolhida(contorno, RECUO_DO_CORPO), q.mad, { tabua: 0, bisel: 0, contorno: 0, tom: q.tom * 0.5, semente: q.sem, projeta: q.degrau > 0 ? sombraNoDeBaixo(q.degrau) : undefined })
  return por
}

/** O caixote fechado: as tábuas afundadas, a moldura e o X. */
export function caixoteFechado(c: ContextoDoMovel, cena: Cena, q: Caixote): Por {
  const por = corpoDoCaixote(c, cena, q)
  const m = larguraDaMoldura(q)
  tabuas(por, [-q.a + m - 0.6, -q.b + m - 0.6, q.a - m + 0.6, q.b - m + 0.6], 4, q.mad, q.tom * 0.86, q.sem + 10)
  travessaEmX(por, q.a, q.b, m, q.mad, q.tom, q.sem + 20)
  moldura(por, q.a, q.b, m, q.mad, q.tom * 1.03, q.sem + 30)
  return por
}

/** O caixote de tampa lisa: as tábuas até a beira e duas travessas pregadas de través. */
export function caixoteDeTravessas(c: ContextoDoMovel, cena: Cena, q: Caixote): Por {
  const por = corpoDoCaixote(c, cena, q)
  const { a, b, mad, tom, sem } = q
  tabuas(por, [-a + 0.4, -b + 0.4, a - 0.4, b - 0.4], 5, mad, tom * 0.98, sem + 10, true)
  const larg = larguraDaMoldura(q) * 0.92
  for (const lado of [-1, 1]) {
    const x = lado * a * 0.62
    por(caixa(x - larg / 2, -b + 0.3, x + larg / 2, b - 0.3, 0.5), mad, { eixo: QUARTO, tabua: 0, bisel: 1, contorno: 0.2, tom: tom * 1.05, semente: sem + 20 + lado, projeta: SOMBRA_DA_RIPA })
    for (const fy of [-0.78, -0.26, 0.26, 0.78]) prego(por, x, fy * b)
  }
  return por
}

/**
 * O lado de dentro de um caixote aberto de boca (a, b): as quatro faces das paredes (as que olham para a luz claras,
 * as outras escuras), o fundo de tábuas `prof` px para dentro e a sombra da beirada caindo nele. `ang` é o giro do
 * caixote: quem escolhe a face clara é a luz da imagem, não o lado do caixote.
 */
export function dentroDoCaixote(por: Por, a: number, b: number, prof: number, mad: MaterialDaPeca, tom: number, sem: number, ang: number): void {
  const [fa, fb] = [a - prof, b - prof]
  por(caixa(-a, -b, a, b), mad, { tabua: 0, bisel: 0, contorno: 0, tom: tom * 0.34, semente: sem })
  tabuas(por, [-fa, -fb, fa, fb], 4, mad, tom * 0.56, sem + 1, true)
  // A sombra da beirada no fundo: larga do lado da luz, nenhuma do outro.
  por(caixa(-fa, -fb, fa, fb), { classe: 'liso', rgb: ESCURO_DO_CAIXOTE }, { bisel: 0, contorno: 0, alfa: 0.62, textura: texDaSombraDeDentro(fa, fb, prof * 1.5, ang) })
  const faces: readonly (readonly [readonly Ponto[], Ponto])[] = [
    [[[-a, -b], [a, -b], [fa, -fb], [-fa, -fb]], [0, 1]],
    [[[a, -b], [a, b], [fa, fb], [fa, -fb]], [-1, 0]],
    [[[a, b], [-a, b], [-fa, fb], [fa, fb]], [0, -1]],
    [[[-a, b], [-a, -b], [-fa, -fb], [-fa, fb]], [1, 0]],
  ]
  const co = Math.cos(ang)
  const si = Math.sin(ang)
  faces.forEach(([pontos, [nx, ny]], i) => {
    const paraALuz = (nx * co - ny * si) * LUZ[0] + (nx * si + ny * co) * LUZ[1]
    por(poligono(pontos), mad, { eixo: i % 2 === 0 ? 0 : QUARTO, tabua: prof * 0.55, bisel: 0, contorno: 0.12, tom: tom * (0.6 + 0.2 * paraALuz), semente: sem + 20 + i })
  })
}

/** A sombra que a beirada faz no fundo: cheia junto das paredes do lado da luz, some a `alcance` px delas. */
function texDaSombraDeDentro(fa: number, fb: number, alcance: number, ang: number): Textura {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const lx = LUZ[0] * co + LUZ[1] * si
  const ly = -LUZ[0] * si + LUZ[1] * co
  return (u, v, _x, _y, p, s) => {
    // (u, v) já vem no referencial do caixote: o eixo da peça é o giro dele.
    const px = u - p.su
    const py = v - p.sv
    const ateX = lx < 0 ? px + fa : fa - px
    const ateY = ly < 0 ? py + fb : fb - py
    const t = Math.min(ateX / Math.abs(lx || 1e-6), ateY / Math.abs(ly || 1e-6)) / alcance
    s[5] = t <= 0 ? 1 : t >= 1.6 ? 0 : 1 - (t / 1.6) ** 2
  }
}

// ---------- o ferro ----------

/** O ferro da casa puxado para o azul dos aros (`#5d6a74`); o latão, o cobre e o inox ficam como são. */
export function ferroAzulado(m: MaterialDaPeca): MaterialDaPeca {
  const [r, g, b] = m.rgb
  const quaseCinza = Math.max(r, g, b) - Math.min(r, g, b) < 14 && r < 130
  return quaseCinza ? { ...m, rgb: [r * 0.98, g * 1.05, b * 1.13] } : m
}

/** Um rebite: a cabeça redonda de ferro, mais clara que a chapa, com a sombra curta dela. */
export function rebite(por: Por, x: number, y: number, r: number, ferro: MaterialDaPeca, tom = 1.3): void {
  por(elipse(x, y, r, r), ferro, { bisel: r * 0.8, contorno: 0.34, metal: 0.16, tom, projeta: { dist: 0.6, forca: 0.34, suave: 0.45 } })
}

// ---------- o barril de cima ----------

/** O alto do barril em fração do raio da barriga e quantas aduelas ele tem (as do barril do catálogo). */
const PONTA_DO_BARRIL = 0.84
const ADUELAS = 9

/** Um barril em pé; o giro vira as tábuas do tampo e o batoque. */
export interface Barril extends Lugar {
  /** O raio da barriga (px do protótipo). */
  readonly raio: number
  /** A altura do tampo e o degrau até o que está embaixo (px), como no caixote; topo 0 = dentro de outra coisa, sem sombra no chão. */
  readonly topo: number
  readonly degrau: number
  readonly mad: MaterialDaPeca
  readonly aro: MaterialDaPeca
  readonly tom: number
  readonly sem: number
}

/** O raio do barril em que os aros e a coroa têm a medida cheia; no barrilete eles encolhem junto, para sobrar tampo. */
const RAIO_CHEIO = 15
/** O aro do tampo e a coroa das aduelas, juntos (px do protótipo, no barril de raio cheio). */
const ARO_E_COROA = 2.9

/** O raio do fundo afundado de um barril: o que se pousa no tampo fica dentro dele, com o aro e a coroa à mostra em volta. */
export function raioDoFundo(raio: number): number {
  return raio * PONTA_DO_BARRIL - ARO_E_COROA * Math.min(1, raio / RAIO_CHEIO)
}

/**
 * Um barril visto de cima, com o desenho do barril do catálogo: as aduelas descendo até a barriga, o aro do quarto, o
 * aro do tampo, a coroa das aduelas e o fundo afundado de tábuas com o batoque.
 */
export function barrilDeCima(c: ContextoDoMovel, cena: Cena, { x: cx, y: cy, ang, raio: R, topo, degrau, mad, aro, tom, sem }: Barril): void {
  const corpo = elipse(cx, cy, R, R)
  const k = Math.min(1, R / RAIO_CHEIO)
  if (topo > 0) sombraNoChao(cena, corpo, topo, degrau === 0)
  const P = c.peca
  const L = cena.partes
  const roda = { cx, cy, r: R }
  const larguraDaAduela = (Math.PI * R) / Math.max(5, Math.round(ADUELAS * k))
  const rt = R * PONTA_DO_BARRIL
  L.push(P(corpo, mad, { polar: roda, tabua: larguraDaAduela, bisel: (1 - PONTA_DO_BARRIL) * R + 1.2 * k, contorno: 0.26, tom: tom * 0.92, semente: sem, projeta: degrau > 0 ? sombraNoDeBaixo(degrau) : undefined }))
  const doQuarto = [R * 0.945 + 0.6 * k, R * 0.945 - 0.6 * k]
  L.push(P(anel(cx, cy, doQuarto[0], doQuarto[0], doQuarto[1], doQuarto[1]), aro, { bisel: 0.6 * k, contorno: 0.2, metal: 0.2, semente: sem + 1 }))
  L.push(P(elipse(cx, cy, rt, rt), aro, { bisel: 0.9, contorno: 0.2, metal: 0.2, semente: sem + 2 }))
  L.push(P(elipse(cx, cy, rt - 1.1 * k, rt - 1.1 * k), mad, { polar: roda, tabua: larguraDaAduela, bisel: 0.7, contorno: 0.2, tom: tom * 1.08, semente: sem }))
  const rf = raioDoFundo(R)
  L.push(P(elipse(cx, cy, rf, rf), mad, { eixo: ang, tabua: rf * 0.55, bisel: 0.5, recesso: { k: 1.8 * k, forca: 0.32 }, contorno: 0.24, tom: tom * 0.94, semente: sem + 3 }))
  L.push(P(elipse(cx + Math.cos(ang) * rf * 0.45, cy + Math.sin(ang) * rf * 0.45, 1.5 * k, 1.5 * k), mad, { tabua: 0, bisel: 1.2, contorno: 0.32, tom: tom * 0.7, semente: sem + 4 }))
}

// ---------- a palha ----------

/** A palha do recheio, contida (a do barril quebrado), e os fios claros e escuros por cima. */
const PALHA: MaterialDaPeca = { classe: 'liso', rgb: [0xc8, 0xa4, 0x68] }
/** O fundo da cama de palha, entre um fio e outro. */
const PALHA_FUNDA: MaterialDaPeca = { classe: 'liso', rgb: [0x94, 0x72, 0x46] }

/** Um fio de palha em (x, y), de comprimento `l`, um nada curvo. */
export function fioDePalha(por: Por, x: number, y: number, l: number, ang: number, tom: number): void {
  const [co, si] = [(Math.cos(ang) * l) / 2, (Math.sin(ang) * l) / 2]
  const curva = 0.12 * Math.sin(x * 3.1 + y * 5.7)
  por(cadeia([[x - co, y - si], [x - si * curva, y + co * curva], [x + co, y + si]], 0.4), PALHA, { bisel: 0.4, contorno: 0.08, tom, projeta: { dist: 0.5, forca: 0.22, suave: 0.4 } })
}

/**
 * Um tufo de palha caído: um feixe comprido, quase todo no mesmo rumo, com um fio ou outro atravessado. Fio jogado ao
 * acaso cruza com o vizinho e vira asterisco; em dois rumos certos, vira tela; mancha com fios em volta vira ouriço.
 */
export function tufoDePalha(por: Por, cx: number, cy: number, rx: number, ry: number, fios: number, sem: number, tom = 1): void {
  const rumo = (hash(1, sem, 920) - 0.5) * 0.7
  for (let i = 0; i < fios; i += 1) {
    // Do lado da sombra para o da luz: o fio de cima é o mais claro.
    const t = i / (fios - 1)
    const x = cx + (hash(i, sem, 921) - 0.5) * rx * 1.1
    const y = cy + (0.5 - t) * ry * 1.3 + (hash(i, sem, 922) - 0.5) * 1.6
    const atravessado = i % 5 === 3 ? 0.9 : 0
    fioDePalha(por, x, y, 6 + 6 * hash(i, sem, 923), rumo + atravessado + (hash(i, sem, 924) - 0.5) * 0.5, tom * (0.84 + 0.22 * t + 0.14 * (hash(i, sem, 925) - 0.5)))
  }
}

/** Um fio de palha a cada tantos px quadrados da cama. */
const PX_POR_FIO = 15

/**
 * A palha que enche uma caixa até a boca: o fundo na sombra e os fios por cima, penteados por montinhos (o rumo muda
 * devagar de um lado para o outro; cada fio no seu rumo vira confete, e todos no mesmo viram esteira).
 */
export function camaDePalha(por: Por, boca: Caixa, sem: number, tom = 1): void {
  const [x0, y0, x1, y1] = boca
  const dentro = caixa(x0, y0, x1, y1)
  por(dentro, PALHA_FUNDA, { bisel: 0, contorno: 0, tom, textura: texDoFundoDaPalha, semente: sem })
  const cortado: Por = (forma, mat, o) => por(dentroDe(forma, dentro), mat, o)
  const fios = Math.round(((x1 - x0) * (y1 - y0)) / PX_POR_FIO)
  for (let i = 0; i < fios; i += 1) {
    const x = x0 + (x1 - x0) * hash(i, sem, 931)
    const y = y0 + (y1 - y0) * hash(i, sem, 932)
    const rumo = ruido(x * 0.12 + sem, y * 0.12) * 4 + (hash(i, sem, 934) - 0.5) * 0.7
    fioDePalha(cortado, x, y, 6 + 5 * hash(i, sem, 933), rumo, tom * (0.8 + 0.3 * hash(i, sem, 935)))
  }
}

const texDoFundoDaPalha: Textura = (_u, _v, x, y, p, s) => {
  s[3] += ruido(x * 0.4 + p.su, y * 0.4) * 0.16
}

// ---------- a beira solta ----------

/** Quantos pedaços por vão da curva: a beira não faz quina. */
const PASSOS_DA_CURVA = 3

function catmull(a: number, b: number, c: number, d: number, t: number): number {
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t)
}

/** A mancha de beira macia que passa pelos pontos (a neve, o pano): curva fechada. */
export function mancha(pontos: readonly Ponto[]): Forma {
  const n = pontos.length
  const saida: Ponto[] = []
  for (let i = 0; i < n; i += 1) {
    const [p0, p1, p2, p3] = [pontos[(i + n - 1) % n], pontos[i], pontos[(i + 1) % n], pontos[(i + 2) % n]]
    for (let j = 0; j < PASSOS_DA_CURVA; j += 1) {
      const t = j / PASSOS_DA_CURVA
      saida.push([catmull(p0[0], p1[0], p2[0], p3[0], t), catmull(p0[1], p1[1], p2[1], p3[1], t)])
    }
  }
  return poligono(saida)
}
