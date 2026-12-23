/**
 * APOIO DOS MÓVEIS GASTOS E REVIRADOS (22/12/2026, família "Móveis gastos e revirados" do item 16 do goal): o que a
 * mesa velha, a cadeira caída e a cama desfeita dividem: a madeira de anos, a ponta roída, a quebra em lascas e o
 * MÓVEL TOMBADO.
 *
 * Móvel tombado visto de cima não se desenha de cabeça: a perna que sobra no ar, a que está no chão e o assento de
 * quina só combinam entre si se saírem do mesmo giro. Então ele é montado EM PÉ, em blocos (paus e tábuas em três
 * medidas), e só depois derrubado: a conta gira os blocos, assenta o mais baixo no chão e olha de cima, com um nada de
 * perspectiva (o que está mais alto sai um pouco maior, e as pernas de cima não cobrem as de baixo). Cada face que se
 * vê vira uma peça, com a luz da inclinação dela.
 */
import { hash, misturar, type Rgb } from '../../ruido'
import { poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Projecao, type Textura } from './motor'
import type { ContextoDoMovel } from './contexto'
import { levada, porNoLugar, type Lugar } from './apoioDosCaixotes'
import { luzNaCoisa, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'

// ---------- as cores ----------

/** O escuro levantado da família: o pardo apagado do vão debaixo do móvel, e não o avermelhado da nogueira. */
export const ESCURO_DO_GASTO: Rgb = [0x4b, 0x41, 0x38]
/** O pardo de madeira que ficou anos sem cera. */
const PARDO_DE_ANOS: Rgb = [0x84, 0x78, 0x68]
/** O miolo claro que a quebra põe à mostra. */
const MIOLO: Rgb = [0xc8, 0xa6, 0x78]

/** A madeira escolhida, gasta na força `t` (0 a 1): guarda o matiz e perde a cera. */
export function madeiraDeAnos(m: MaterialDaPeca, t: number): MaterialDaPeca {
  return { ...m, rgb: misturar(m.rgb, PARDO_DE_ANOS, t) }
}

/** O miolo da madeira escolhida: bem mais claro que ela, senão a quebra não se lê a 1x. */
export function mioloDe(m: MaterialDaPeca): MaterialDaPeca {
  return { classe: 'liso', rgb: misturar(m.rgb, MIOLO, 0.72) }
}

// ---------- as três medidas ----------

/** Um ponto no espaço do móvel (px do protótipo): x e y como no mapa, z para cima. */
export type Ponto3 = readonly [number, number, number]

const mais = (a: Ponto3, b: Ponto3, k = 1): Ponto3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const vezes = (a: Ponto3, k: number): Ponto3 => [a[0] * k, a[1] * k, a[2] * k]
const cruz = (a: Ponto3, b: Ponto3): Ponto3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unitario = (a: Ponto3): Ponto3 => vezes(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1))

/** Uma peça reta do móvel: o meio e os três meios lados. `u` é o rumo do veio, `w` a grossura. */
export interface Bloco {
  readonly c: Ponto3
  readonly u: Ponto3
  readonly v: Ponto3
  readonly w: Ponto3
  readonly mat: MaterialDaPeca
  readonly sem: number
  readonly tom?: number
  /** Desempata quem fica por cima quando dois blocos se cruzam quase na mesma altura (px). */
  readonly sobe?: number
  /** Outra coisa pintada numa face, por cima da madeira (a palha do assento). */
  readonly enfeite?: (face: Face) => void
  /** Sem sombra no chão: a peça miúda que já está dentro da sombra das outras. */
  readonly semSombra?: true
  /** O bloco é um disco: `u` e `v` são os raios, `w` a meia grossura (o assento da banqueta). */
  readonly redondo?: true
}

export interface FeitioDoPau {
  readonly mat: MaterialDaPeca
  readonly sem: number
  readonly tom?: number
  readonly sobe?: number
  readonly semSombra?: true
}

/** O pau (ou a ripa) de `a` a `b`: meia largura `ml` no rumo de `lado`, meia grossura `mg` no outro. */
export function pau(a: Ponto3, b: Ponto3, ml: number, mg: number, lado: Ponto3, feitio: FeitioDoPau): Bloco {
  const u = vezes(mais(b, a, -1), 0.5)
  const w = vezes(unitario(cruz(u, lado)), mg)
  return { ...feitio, c: vezes(mais(a, b), 0.5), u, v: vezes(unitario(cruz(w, u)), ml), w }
}

/** Como o móvel caiu: deitado para trás, rolado para o lado (rad), virado no chão, e onde fica o meio dele. */
export interface Queda {
  readonly tomba: number
  readonly rola: number
  readonly vira: number
  readonly x?: number
  readonly y?: number
}

function girado({ tomba, rola, vira }: Queda): (p: Ponto3) => Ponto3 {
  const [ct, st, cr, sr, cv, sv] = [Math.cos(tomba), Math.sin(tomba), Math.cos(rola), Math.sin(rola), Math.cos(vira), Math.sin(vira)]
  return ([x, y, z]) => {
    const [y1, z1] = [y * ct - z * st, y * st + z * ct]
    const [x2, z2] = [x * cr + z1 * sr, z1 * cr - x * sr]
    return [x2 * cv - y1 * sv, x2 * sv + y1 * cv, z2]
  }
}

const PONTAS: readonly Ponto3[] = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]

/** Em quantos lados o disco é cortado. */
const LADOS_DO_DISCO = 28
const VOLTA = Math.PI * 2

function pontasDo(b: Bloco): Ponto3[] {
  if (b.redondo === true) {
    return Array.from({ length: LADOS_DO_DISCO * 2 }, (_, i) => {
      const t = (i * VOLTA) / LADOS_DO_DISCO
      return mais(mais(mais(b.c, b.u, Math.cos(t)), b.v, Math.sin(t)), b.w, i < LADOS_DO_DISCO ? -1 : 1)
    })
  }
  return PONTAS.map(([i, j, k]) => mais(mais(mais(b.c, b.u, i), b.v, j), b.w, k))
}

/** Derruba o móvel: gira os blocos, assenta o ponto mais baixo no chão e põe o meio do desenho em (x, y). */
export function derrubar(blocos: readonly Bloco[], queda: Queda): Bloco[] {
  const gira = girado(queda)
  const caidos = blocos.map((b): Bloco => ({ ...b, c: gira(b.c), u: gira(b.u), v: gira(b.v), w: gira(b.w) }))
  let [x0, y0, z0, x1, y1] = [Infinity, Infinity, Infinity, -Infinity, -Infinity]
  for (const b of caidos) {
    for (const [x, y, z] of pontasDo(b)) {
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      z0 = Math.min(z0, z)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
    }
  }
  const anda: Ponto3 = [(queda.x ?? 0) - (x0 + x1) / 2, (queda.y ?? 0) - (y0 + y1) / 2, -z0]
  return caidos.map((b) => ({ ...b, c: mais(b.c, anda) }))
}

// ---------- o olhar de cima ----------

/**
 * A altura do olho (px do protótipo): quanto menor, mais as coisas altas crescem e se afastam do meio. A cadeira pede o
 * olho perto, para as pernas do ar não cobrirem as do chão; a mesa, que é grande e alta, o olho longe, senão incha.
 */
export const OLHO_PERTO = 200
export const OLHO_LONGE = 360

const visto = ([x, y, z]: Ponto3, olho: number): Ponto => [(x * olho) / (olho - z), (y * olho) / (olho - z)]

/** O contorno que abraça os pontos (casco convexo, o que se vê de um bloco inteiro). */
export function casco(pontos: readonly Ponto[]): Ponto[] {
  const p = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const meio = (lista: readonly Ponto[]): Ponto[] => {
    const s: Ponto[] = []
    for (const q of lista) {
      while (s.length > 1) {
        const [a, b] = [s[s.length - 2], s[s.length - 1]]
        if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 1e-6) break
        s.pop()
      }
      s.push(q)
    }
    s.pop()
    return s
  }
  return [...meio(p), ...meio(p.reverse())]
}

export type LadoDaFace = 'u+' | 'u-' | 'v+' | 'v-' | 'w+' | 'w-'

/** Uma face que se vê: leva um ponto dela (px de verdade, do meio para fora) à imagem, e a imagem de volta a ela. */
export interface Face {
  /** Qual das seis: 'w+' é a de cima do assento, 'w-' a de baixo. */
  readonly qual: LadoDaFace
  readonly ponto: (a: number, b: number) => Ponto
  readonly dentro: (x: number, y: number) => Ponto
  /** O tom que a luz dá a ela, já com o do bloco. */
  readonly tom: number
  /** O rumo do veio na imagem (rad). */
  readonly eixo: number
  /** Meio comprimento e meia largura da face, em px de verdade. */
  readonly a: number
  readonly b: number
}

/** A luz do motor: de cima à esquerda. */
const LZ = 0.62
const FORCA_DA_LUZ = 0.9
/** Entre estes tons fica toda face: a mais virada para a sombra ainda mostra a madeira, a mais clara não estoura. */
const TOM_ESCURO = 0.58
const TOM_CLARO = 1.12

function tomDoPlano(n: Ponto3, luz: Ponto): number {
  const t = 1 + FORCA_DA_LUZ * (n[0] * luz[0] + n[1] * luz[1] + n[2] * LZ - LZ)
  return Math.min(TOM_CLARO, Math.max(TOM_ESCURO, t))
}

/** A textura do material pintada na face, com o encurtamento dela. */
export function naFace(face: Face, tex: Textura): Textura {
  return (_u, _v, x, y, p, s, escala) => {
    const [a, b] = face.dentro(x, y)
    tex(a + p.su, b + p.sv, x, y, p, s, escala)
  }
}

function faceDe(qual: LadoDaFace, meio: Ponto3, ao: Ponto3, atraves: Ponto3, tom: number, olho: number): Face {
  const [cx, cy] = visto(meio, olho)
  const [ax, ay] = visto(mais(meio, ao), olho)
  const [bx, by] = visto(mais(meio, atraves), olho)
  const [la, lb] = [Math.hypot(...ao), Math.hypot(...atraves)]
  const [ux, uy, vx, vy] = [(ax - cx) / la, (ay - cy) / la, (bx - cx) / lb, (by - cy) / lb]
  const det = ux * vy - uy * vx || 1e-6
  return {
    qual,
    a: la,
    b: lb,
    tom,
    eixo: Math.atan2(uy, ux),
    ponto: (i, j) => visto(mais(mais(meio, ao, i / la), atraves, j / lb), olho),
    dentro: (x, y) => [((x - cx) * vy - (y - cy) * vx) / det, ((y - cy) * ux - (x - cx) * uy) / det],
  }
}

/** Um bloco por px de sombra: o pau inclinado é cortado em pedaços, cada um com a altura dele. */
const PEDACO_DA_SOMBRA = 6
/** Até esta altura (px) a peça ainda encosta no chão. */
const ENCOSTADA = 1.6

export function sombraDoBloco(cena: Cena, b: Bloco, olho = OLHO_PERTO): void {
  const n = Math.min(4, Math.max(1, Math.round((Math.abs(b.u[2]) * 2) / PEDACO_DA_SOMBRA)))
  for (let i = 0; i < n; i += 1) {
    const pedaco: Bloco = { ...b, c: mais(b.c, b.u, (2 * i + 1) / n - 1), u: vezes(b.u, 1 / n) }
    const pontas = pontasDo(pedaco)
    const forma = poligono(casco(pontas.map((p) => visto(p, olho))))
    const pe = Math.min(...pontas.map((p) => p[2]))
    const z = Math.max(0.6, pedaco.c[2])
    if (pe < ENCOSTADA) cena.sombras.push(contato(forma, 0.32), { forma, z: z * 1.4 })
    else cena.sombras.push({ forma, z, solta: true, suave: 0.9 + 0.07 * z })
  }
}

/** Põe os blocos na cena, do mais baixo para o mais alto, cada um com as faces que se veem e a sombra no de baixo. */
export function porBlocos(c: ContextoDoMovel, cena: Cena, blocos: readonly Bloco[], olho = OLHO_PERTO): void {
  for (const b of blocos) if (b.semSombra !== true) sombraDoBloco(cena, b, olho)
  const naOrdem = [...blocos].sort((a, b) => a.c[2] + (a.sobe ?? 0) - b.c[2] - (b.sobe ?? 0))
  for (const b of naOrdem) {
    const faces = facesVistas(c, b, olho)
    const contorno = poligono(casco(pontasDo(b).map((p) => visto(p, olho))))
    if (b.redondo === true) {
      // O disco: a beira inteira por baixo, na luz do lado dela que se vê, e a face por cima.
      cena.partes.push(c.peca(contorno, b.mat, { eixo: faces[0].eixo, tabua: 0, bisel: 0.8, contorno: 0.1, tom: tomDaBeira(c, b), semente: b.sem, projeta: sombraDeCima(b.c[2]) }))
    } else {
      // O corpo por baixo das faces tapa a emenda delas; mais para dentro que elas, senão vira um risco escuro em volta.
      const miudo: Forma = { b: contorno.b, d: (x, y) => contorno.d(x, y) + RECUO_DO_CORPO }
      cena.partes.push(c.peca(miudo, b.mat, { tabua: 0, bisel: 0, contorno: 0, tom: faces.reduce((soma, f) => soma + f.tom, 0) / Math.max(1, faces.length), semente: b.sem, projeta: sombraDeCima(b.c[2]) }))
    }
    for (const face of faces) {
      cena.partes.push(c.peca(faceInteira(face, b.redondo), b.mat, { eixo: face.eixo, tabua: 0, bisel: 0.5, contorno: 0.06, tom: face.tom, semente: b.sem }))
      b.enfeite?.(face)
    }
  }
}

/** A sombra ENCOSTADA de um bloco: arrastada do chão até a altura dele (`teto` = no máximo quanto, em px), sem vão no meio. */
export function sombraEncostada(cena: Cena, b: Bloco, olho: number, teto: number): void {
  const pontas = pontasDo(b)
  const forma = poligono(casco(pontas.map((p) => visto(p, olho))))
  cena.sombras.push(contato(forma, 0.36), { forma, z: Math.min(teto, Math.max(...pontas.map((p) => p[2]))) })
}

/** Até onde sobe a sombra do móvel deitado rente (px): mais alta, ela sai de perto do pau e o móvel parece em pé. */
const ALTO_DA_SOMBRA_RENTE = 8

/**
 * O móvel DEITADO RENTE ao chão (a cadeira caída). A diferença para `porBlocos` é a sombra: a de cada pau encosta nele
 * de ponta a ponta, mesmo a do que ficou no ar. Uma cadeira deitada, vista de cima, tem o contorno de uma em pé vista
 * de frente; é a sombra colada em volta de tudo que diz que ela está no chão.
 */
export function porDeitado(c: ContextoDoMovel, cena: Cena, blocos: readonly Bloco[], olho = OLHO_PERTO, teto = ALTO_DA_SOMBRA_RENTE): void {
  for (const b of blocos) if (b.semSombra !== true) sombraEncostada(cena, b, olho, teto)
  porBlocos(c, cena, blocos.map((b): Bloco => ({ ...b, semSombra: true })), olho)
}

/** A sombra que uma peça a `alto` px do chão faz nas que estão embaixo dela. */
export function sombraDeCima(alto: number): Projecao {
  return { dist: Math.min(3.4, 0.7 + Math.max(0, alto) * 0.13), forca: 0.34, suave: 0.6 + Math.max(0, alto) * 0.03 }
}

/** Quanto o corpo fica para dentro das faces (px do protótipo). */
const RECUO_DO_CORPO = 0.5
/** A face mais fina que isto na imagem (px) é só um risco escuro na beira do pau: não se desenha. */
const FACE_FINA = 0.55

/** A luz na beira de um disco, do lado dela que olha para cima. */
function tomDaBeira(c: ContextoDoMovel, b: Bloco): number {
  const n = unitario(b.w)
  const k = n[2] < 0 ? -1 : 1
  return (b.tom ?? 1) * tomDoPlano(unitario([-n[0] * n[2] * k, -n[1] * n[2] * k, 1 - n[2] * n[2]]), luzNaCoisa(c.giro, 0))
}

/** O contorno da face inteira, na imagem. */
export function faceInteira({ ponto, a, b }: Face, redonda?: true): Forma {
  if (redonda === true) return poligono(Array.from({ length: LADOS_DO_DISCO }, (_, i) => ponto(a * Math.cos((i * VOLTA) / LADOS_DO_DISCO), b * Math.sin((i * VOLTA) / LADOS_DO_DISCO))))
  return poligono([ponto(-a, -b), ponto(a, -b), ponto(a, b), ponto(-a, b)])
}

/** A largura da face na imagem, do lado mais fino (px). */
function finura({ ponto, a, b }: Face): number {
  const [[x0, y0], [x1, y1], [x2, y2]] = [ponto(-a, -b), ponto(a, -b), ponto(-a, b)]
  const area = Math.abs((x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0))
  return area / Math.max(Math.hypot(x1 - x0, y1 - y0), Math.hypot(x2 - x0, y2 - y0), 1e-6)
}

/** As faces de um bloco que o olho vê: o olho está em cima do meio do móvel. */
export function facesVistas(c: ContextoDoMovel, b: Bloco, olho = OLHO_PERTO): Face[] {
  const luz = luzNaCoisa(c.giro, 0)
  const todos: readonly (readonly ['u' | 'v' | 'w', Ponto3, Ponto3, Ponto3])[] = [['w', b.w, b.u, b.v], ['v', b.v, b.u, b.w], ['u', b.u, b.v, b.w]]
  const eixos = b.redondo === true ? todos.slice(0, 1) : todos
  const vistas: Face[] = []
  for (const [nome, normal, ao, atraves] of eixos) {
    for (const lado of [-1, 1] as const) {
      const meio = mais(b.c, normal, lado)
      const n = vezes(unitario(normal), lado)
      if (n[0] * -meio[0] + n[1] * -meio[1] + n[2] * (olho - meio[2]) <= 0.5) continue
      const face = faceDe(lado > 0 ? `${nome}+` : `${nome}-`, meio, ao, atraves, (b.tom ?? 1) * tomDoPlano(n, luz), olho)
      if (finura(face) > FACE_FINA) vistas.push(face)
    }
  }
  return vistas
}

/** Abaixo deste tom a face de costas para a luz sobe um pouco: num tampo inteiro virado, o tom cru apagava o veio. */
const TOM_DA_PENUMBRA = 0.66
const levantado = (tom: number): number => Math.max(tom, TOM_DA_PENUMBRA + (tom - TOM_DA_PENUMBRA) * 0.3)

/** O contorno de uma tábua no plano dela (px de verdade, em volta do meio): a pele e, só na ponta partida, o miolo claro que passa dela. */
export interface Contorno {
  readonly pele: readonly Ponto[]
  readonly miolo?: readonly Ponto[]
}

/**
 * Uma tábua de contorno próprio (ponta roída, quebra em lascas) num plano inclinado: a grossura, o miolo da quebra e a
 * face que se vê, com o veio de anos encurtado junto. `mat` já é a madeira de anos. Ela não faz sombra nas vizinhas do
 * mesmo plano (cada tábua escurecia a seguinte, e o tampo inteiro virava breu): quem a faz é `sombraDoPlano`.
 */
export function porTabuaInclinada(c: ContextoDoMovel, cena: Cena, b: Bloco, { pele, miolo }: Contorno, olho: number, marcas?: readonly Risco[]): void {
  if (b.semSombra !== true) sombraDoBloco(cena, b, olho)
  const luz = luzNaCoisa(c.giro, 0)
  const n = unitario(b.w)
  const lado = n[0] * -b.c[0] + n[1] * -b.c[1] + n[2] * (olho - b.c[2]) > 0 ? 1 : -1
  const tom = levantado((b.tom ?? 1) * tomDoPlano(vezes(n, lado), luz))
  const cima = faceDe(lado > 0 ? 'w+' : 'w-', mais(b.c, b.w, lado), b.u, b.v, tom, olho)
  const baixo = faceDe('w-', mais(b.c, b.w, -lado), b.u, b.v, tom, olho)
  const em = (f: Face, pontos: readonly Ponto[]): Forma => poligono(pontos.map(([x, y]) => f.ponto(x, y)))
  const [la, lb] = [cima.a, cima.b]
  const veio = veioDeAnos({ sem: b.sem, trincas: 2, de: -la, ate: la, meio: 0, m: lb, marcas, dentro: cima.dentro })
  const grossura = miolo === undefined ? em(baixo, pele) : uniao(em(baixo, pele), em(baixo, miolo))
  cena.partes.push(c.peca(grossura, b.mat, { eixo: cima.eixo, tabua: 0, bisel: 0, contorno: 0.1, tom: tom * 0.62, semente: b.sem }))
  if (miolo !== undefined) cena.partes.push(c.peca(em(cima, miolo), mioloDe(b.mat), { eixo: cima.eixo, tabua: 0, bisel: 0.5, contorno: 0.16, tom: Math.min(1, tom), semente: b.sem }))
  cena.partes.push(c.peca(em(cima, pele), b.mat, { eixo: cima.eixo, tabua: 0, bisel: 0.9, contorno: 0.1, tom, semente: b.sem, textura: naFace(cima, veio) }))
}

/** A sombra que um tampo inteiro (todas as tábuas dele) faz no que já está pintado: as pernas que saem de baixo dele. */
export function sombraDoPlano(c: ContextoDoMovel, cena: Cena, tabuas: readonly Bloco[], olho: number): void {
  const forma = poligono(casco(tabuas.flatMap((b) => pontasDo(b).map((p) => visto(p, olho)))))
  cena.partes.push(c.peca(forma, tabuas[0].mat, { bisel: 0, contorno: 0, tabua: 0, alfa: 0, projeta: { dist: 2.4, forca: 0.4, suave: 1.3 } }))
}

/** O tampo de tábuas lado a lado como um bloco só: a sombra de cada uma, em pedaços, riscava o chão de raios. */
export function tampoInteiro(tabuas: readonly Bloco[]): Bloco {
  const [primeira, ultima] = [tabuas[0], tabuas[tabuas.length - 1]]
  const [a, b] = [mais(primeira.c, primeira.v, -1), mais(ultima.c, ultima.v)]
  return { ...primeira, c: vezes(mais(a, b), 0.5), v: vezes(mais(b, a, -1), 0.5) }
}

// ---------- a madeira de anos ----------

export interface VeioDeAnos {
  readonly sem: number
  /** Quantas trincas compridas correm pela tábua e até onde ela vai, do começo ao fim (px, no rumo do veio). */
  readonly trincas?: number
  readonly de: number
  readonly ate: number
  /** O eixo da tábua (px) e a meia largura dela: as trincas ficam dentro. */
  readonly meio: number
  readonly m: number
  /** O que está marcado no tampo inteiro (a roda do copo, o risco da faca), no referencial do móvel. */
  readonly marcas?: readonly Risco[]
  /** Leva o ponto da imagem ao referencial do móvel (px): o giro da mesa, ou a face de um tampo inclinado. */
  readonly dentro?: (x: number, y: number) => Ponto
}

const VEIO = texturaDaClasse('madeira')
/** A trinca: meia largura e o quanto ela ondula (px). */
const MEIA_TRINCA = 0.3
const ONDA_DA_TRINCA = 0.9

/**
 * O veio de tábua velha, para a tábua que corre em x no referencial do móvel: o do motor, com o desbotado em faixas ao
 * longo do veio, a trinca comprida e as marcas de uso.
 */
export function veioDeAnos(o: VeioDeAnos): Textura {
  const trincas = Array.from({ length: o.trincas ?? 0 }, (_, i) => {
    const l = (o.ate - o.de) * (0.22 + 0.3 * hash(i, o.sem, 941))
    const x = o.de + (o.ate - o.de - l) * hash(i, o.sem, 942)
    return { x0: x, x1: x + l, y: o.meio + o.m * 1.3 * (hash(i, o.sem, 943) - 0.5) }
  })
  return (u, v, x, y, p, s, escala) => {
    VEIO?.(u, v, x, y, p, s, escala)
    const [ao, atraves] = o.dentro === undefined ? [x, y] : o.dentro(x, y)
    s[3] += ruido(ao * 0.028 + o.sem * 3.7, atraves * 0.42 + o.sem) * 0.2 + ruido(ao * 0.16 + o.sem, atraves * 1.7) * 0.09
    for (const t of trincas) {
      if (ao < t.x0 || ao > t.x1) continue
      const d = atraves - t.y - ruido(ao * 0.13 + t.x0, t.y) * ONDA_DA_TRINCA
      const ponta = Math.min(1, (ao - t.x0) / 7, (t.x1 - ao) / 7)
      s[3] += ponta * (0.05 * traco(d - 0.8, 0.4, escala) - 0.34 * traco(d, MEIA_TRINCA, escala))
    }
    if (o.marcas !== undefined) for (const marca of o.marcas) marca(ao, atraves, s, escala)
  }
}

/** O que derramou e secou: uma mancha torta da cor `cor`, mais escura na beira. */
export function derramado(x: number, y: number, rx: number, ry: number, forca: number, sem: number, cor: Rgb): Risco {
  return (px, py, s) => {
    const [dx, dy] = [(px - x) / rx, (py - y) / ry]
    if (dx * dx + dy * dy > 2.4) return
    const m = 1 - Math.hypot(dx, dy) + ruido(px * 0.17 + sem, py * 0.17) * 0.75 + ruido(px * 0.5, py * 0.5 + sem) * 0.2
    if (m <= 0) return
    const beira = m < 0.2 ? 0.45 * (1 - Math.abs(m - 0.1) / 0.1) : 0
    tingir(s, cor, Math.min(1, m * 7) * (forca + beira * forca))
  }
}

// ---------- a beira gasta e a quebra ----------

/** A beira comprida de uma tábua, de `x0` a `x1` na altura `y`: quase reta, com uma lasca tirada aqui e ali. `fora` = o lado do ar. */
export function beiraGasta(x0: number, x1: number, y: number, fora: number, sem: number): Ponto[] {
  const n = Math.max(2, Math.round(Math.abs(x1 - x0) / 15))
  const pontos: Ponto[] = []
  for (let i = 0; i <= n; i += 1) {
    const x = x0 + ((x1 - x0) * i) / n
    pontos.push([x, y - fora * 0.45 * hash(i, sem, 951)])
    if (i === n || hash(i, sem, 952) > 0.16) continue
    // A lasca: um dente raso, mais comprido que fundo.
    const passo = (x1 - x0) / n
    const fundo = 0.7 + 0.9 * hash(i, sem, 953)
    pontos.push([x + passo * 0.3, y - fora * 0.2], [x + passo * 0.42, y - fora * fundo], [x + passo * 0.7, y - fora * fundo * 0.8], [x + passo * 0.8, y - fora * 0.2])
  }
  return pontos
}

/** A ponta roída de uma tábua, de `y0` a `y1` em `x`: o topo comido, uns fundos e outros não. `fora` = o lado do ar. */
export function pontaRoida(x: number, y0: number, y1: number, fora: number, fundo: number, sem: number): Ponto[] {
  const n = 5
  return Array.from({ length: n + 1 }, (_, i): Ponto => [x - fora * fundo * hash(i, sem, 961) ** 1.6, y0 + ((y1 - y0) * i) / n])
}

/**
 * A quebra, de `a` a `b`: dentes compridos no rumo do veio, cada um de um tamanho, como a madeira parte de verdade.
 * `rumo` = para onde as lascas apontam (unitário), `alto` = a lasca mais comprida (px).
 */
export function lascas(a: Ponto, b: Ponto, rumo: Ponto, alto: number, dentes: number, sem: number): Ponto[] {
  const pontos: Ponto[] = []
  const em = (t: number, h: number): Ponto => [a[0] + (b[0] - a[0]) * t + rumo[0] * h, a[1] + (b[1] - a[1]) * t + rumo[1] * h]
  for (let i = 0; i < dentes; i += 1) {
    const [de, ate] = [i / dentes, (i + 1) / dentes]
    const h = alto * (0.3 + 0.7 * hash(i, sem, 971))
    const meio = de + (ate - de) * (0.3 + 0.4 * hash(i, sem, 973))
    // Cada dente tem a ponta cortada de viés: ponta de agulha virava raio.
    pontos.push(em(de, h * 0.22 * (hash(i, sem, 972) - 0.6)), em(meio - 0.08 / dentes, h), em(meio + 0.12 / dentes, h * 0.82))
  }
  pontos.push(em(1, 0))
  return pontos
}

/** Uma tábua que corre em x, no referencial do móvel (px). */
export interface Prancha {
  readonly x0: number
  readonly x1: number
  readonly y0: number
  readonly y1: number
  readonly tom: number
  readonly sem: number
}

/** O contorno de uma tábua, com as duas pontas roídas e a beira lascada. */
export function contornoDaPrancha(p: Prancha, k: number): Ponto[] {
  return [
    ...beiraGasta(p.x0 + 1, p.x1 - 1, p.y0, -1, p.sem),
    ...pontaRoida(p.x1, p.y0 + 0.4, p.y1 - 0.4, 1, 2.2 * k, p.sem),
    ...beiraGasta(p.x1 - 1, p.x0 + 1, p.y1, 1, p.sem + 40),
    ...pontaRoida(p.x0, p.y1 - 0.4, p.y0 + 0.4, -1, 2.2 * k, p.sem + 80),
  ]
}

/** A mesma tábua partida na ponta da direita: a pele escura para antes, e as lascas do miolo, que só aparece ali, passam dela. */
export function pranchaPartida(p: Prancha, alto: number, k: number): Required<Contorno> {
  const daPele = p.x1 - 2.6 * k
  const dentes = (x: number, h: number): Ponto[] => lascas([x, p.y0 + 0.2], [x, p.y1 - 0.2], [1, 0], h, 3, p.sem)
  return {
    pele: [
      ...beiraGasta(p.x0 + 1, daPele - 1, p.y0, -1, p.sem),
      ...dentes(daPele, alto * 0.5),
      ...beiraGasta(daPele - 1, p.x0 + 1, p.y1, 1, p.sem + 40),
      ...pontaRoida(p.x0, p.y1 - 0.4, p.y0 + 0.4, -1, 2.2 * k, p.sem + 80),
    ],
    miolo: [[daPele - 3 * k, p.y0 + 0.8], ...dentes(p.x1, alto), [daPele - 3 * k, p.y1 - 0.8]],
  }
}

export interface PedacoNoChao {
  /** A lasca mais comprida da quebra e a grossura que aparece do lado da sombra (px). */
  readonly alto: number
  readonly grossura: number
  readonly k: number
  readonly mat: MaterialDaPeca
  /** O giro do móvel todo (a mesa em pé na pegada), por cima do lugar do pedaço. */
  readonly dentro?: Lugar
}

/** Um pau partido caído no chão: a sombra, a grossura, o miolo da quebra e a pele. */
export function pedacoNoChao(c: ContextoDoMovel, cena: Cena, lugar: Lugar, p: Prancha, { alto, grossura, k, mat, dentro }: PedacoNoChao): void {
  const { pele, miolo } = pranchaPartida(p, alto, k)
  const por = porNoLugar(c, cena, dentro ?? { x: 0, y: 0, ang: 0 })
  const [daPele, doMiolo] = [levada(poligono(pele), lugar), levada(poligono(miolo), lugar)]
  const inteiro = uniao(daPele, doMiolo)
  const noChao = dentro === undefined ? inteiro : levada(inteiro, dentro)
  const o = { eixo: lugar.ang, tabua: 0, semente: p.sem }
  cena.sombras.push(contato(noChao, 0.36), { forma: noChao, z: 1.4 + grossura })
  por(inteiro, mat, { ...o, bisel: 0, contorno: 0.1, dy: grossura, dx: grossura * 0.4, tom: p.tom * 0.55 })
  por(doMiolo, mioloDe(mat), { ...o, bisel: 0.5, contorno: 0.18, tom: p.tom })
  por(daPele, mat, { ...o, bisel: 1, contorno: 0.12, tom: p.tom })
}

/** Uma lasca solta no chão: um caco comprido de madeira clara, com a sombra curta dele. */
export function lascaSolta(c: ContextoDoMovel, cena: Cena, x: number, y: number, l: number, ang: number, mat: MaterialDaPeca, o: OpcoesDaPeca = {}): void {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const g = Math.max(0.55, l * 0.13)
  const em = (a: number, b: number): Ponto => [x + a * co - b * si, y + a * si + b * co]
  const forma: Forma = poligono([em(-l * 0.5, -g * 0.2), em(-l * 0.1, -g), em(l * 0.5, g * 0.1), em(l * 0.05, g), em(-l * 0.38, g * 0.6)])
  cena.sombras.push(contato(forma, 0.34))
  cena.partes.push(c.peca(forma, mat, { eixo: ang, tabua: 0, bisel: 0.4, contorno: 0.14, ...o }))
}
