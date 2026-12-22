/**
 * As VERSÕES da fogueira apagada (22/12/2026, família "Acampamento" do item 16 do goal): a 1ª, a roda de pedra, é o
 * desenho de `../fogueiraApagada.ts`. As outras:
 *
 * - SÓ CINZA E LENHA: o fogo de caçador, sem pedra nenhuma. Duas toras quase lado a lado, comidas pelo lado de dentro,
 *   com a cinza no vão. A estrela de gravetos sem a roda lia como inseto esmagado; as duas toras leem como lenha.
 * - COM BRASA NO MIOLO: a roda de pedra maior, com os carvões ainda acesos por baixo. Quem fez o fogo saiu faz pouco.
 * - COM FORQUILHA E BARRA DE FERRO: a cozinha de acampamento, com a barra atravessada por cima da cinza.
 */
import { hash } from '../../../ruido'
import type { ContextoDoMovel } from '../contexto'
import { cadeia, elipse, elipseGirada, menos, poligono, uniao, type Ponto } from '../formas'
import { contato, ruido, texturaDaClasse, type Cena, type Textura } from '../motor'
import { claridade, inclinacaoDoRolo, liso, luzNaCoisa, noTamanho, tingir } from '../apoioDosLivrosEPapeis'
import { bolha, passo } from '../fossoDeArena'
import { BRILHO_DO_FERRO, ESCURO_DA_LAREIRA, FERRO_DA_LAREIRA } from '../lareiraDeCima'
import {
  BRASA,
  BRASA_FUNDA,
  CARVAO,
  carvoes,
  CERNE,
  CINZA_FRIA,
  fuligemNoChao,
  graveto,
  leito,
  lenhaSeca,
  monteDeCinza,
  noRumo,
  PEGADA_DA_FOGUEIRA_APAGADA,
  porPedraDaRoda,
  rodaDePedras,
  type Carvao,
} from '../fogueiraApagada'
import type { VersoesDesenhadas } from '.'

/** Desenha na medida de partida, com o escuro da família. */
const naMedida = (c: ContextoDoMovel, cena: Cena, desenhar: (cena: Cena) => void): void =>
  noTamanho(c, cena, PEGADA_DA_FOGUEIRA_APAGADA, (partida) => {
    partida.corDoPiso = ESCURO_DA_LAREIRA
    desenhar(partida)
  })

// ---------- só cinza e lenha ----------

interface ToraComida {
  readonly de: Ponto
  readonly ate: Ponto
  /** Meia grossura (px). */
  readonly r: number
  /** De que lado o fogo comeu: 1 = o da direita de quem anda de `de` para `ate`. */
  readonly lado: 1 | -1
  /** Onde, em fração do comprimento, o fogo pegou mais. */
  readonly meio: number
}

const TRECHOS_DA_TORA = 14
/** A ponta partida: quanto cada dente passa do fim da tora (px) e onde, em fração da meia grossura. */
const LASCA: readonly Ponto[] = [[0.6, -0.72], [3.6, -0.34], [1.5, -0.06], [2, 0.34], [0.2, 0.66]]

/** A tora deitada na beira do fogo: inteira do lado de fora, comida e trincada do lado de dentro. */
function toraComida(c: ContextoDoMovel, cena: Cena, { de: [ax, ay], ate: [bx, by], r, lado, meio }: ToraComida, sem: number): void {
  const longo = Math.hypot(bx - ax, by - ay)
  const [dx, dy] = [(bx - ax) / longo, (by - ay) / longo]
  const ang = Math.atan2(dy, dx)
  const fundo = (t: number): number => passo(0.36, 0.06, Math.abs(t - meio))
  const em = (t: number, e: number): Ponto => [ax + dx * longo * t - dy * e, ay + dy * longo * t + dx * e]
  const fora: Ponto[] = []
  const dentro: Ponto[] = []
  for (let i = 0; i <= TRECHOS_DA_TORA; i += 1) {
    const t = i / TRECHOS_DA_TORA
    fora.push(em(t, -lado * r * (0.97 + 0.08 * hash(i, 1, sem))))
    dentro.unshift(em(t, lado * r * (1 - fundo(t) * (0.62 + 0.44 * hash(i, 2, sem)))))
  }
  // A ponta de trás partiu no braço: lascada, e não serrada como a da frente.
  const lasca = LASCA.map(([ao, e], i): Ponto => em(1 + (ao + hash(i, 3, sem) * 0.9) / longo, lado * r * e))
  const forma = poligono([...fora, ...lasca, ...dentro])
  const luz = luzNaCoisa(c.giro, ang)
  const lenha = lenhaSeca(c)
  const casca = texturaDaClasse(lenha.classe)
  const textura: Textura = (u, v, x, y, p, s, escala) => {
    casca?.(u, v, x, y, p, s, escala)
    const ao = (x - ax) * dx + (y - ay) * dy
    const q = (-(x - ax) * dy + (y - ay) * dx) / r
    const t = ao / longo
    const falha = ruido(ao * 0.17 + sem, q * 1.1) + ruido(ao * 0.5, q * 2.4 + sem) * 0.4
    const k = passo(0.5, 0.78, fundo(t) * 0.86 + (q * lado + 1) * 0.36 + falha * 0.3)
    tingir(s, CARVAO, k)
    s[3] -= 0.1 * k
    // O carvão da tora racha em escamas: de través, e uma vez ao comprido.
    const escama = Math.min(Math.abs(((ao / 3.6 + falha * 0.9) % 1 + 1) % 1 - 0.5) * 3.6, Math.abs(q * lado - 0.25 - falha * 0.5) * r)
    if (escama < 0.5) s[3] -= 0.26 * k * (1 - escama / 0.5)
    tingir(s, CINZA_FRIA, k * passo(0.04, 0.32, ruido(ao * 0.3 + sem * 5, q * 1.3 + sem)) * 0.66)
    s[3] += Math.max(-0.42, Math.min(0.15, claridade(luz, 0, inclinacaoDoRolo(q * 0.96) * 0.6)))
  }
  cena.sombras.push(contato(forma, 0.34), { forma, z: r * 1.7 })
  cena.partes.push(c.peca(forma, lenha, { eixo: ang, tabua: 0, bisel: 0, contorno: 0.16, textura, semente: sem, projeta: { dist: r * 0.75, forca: 0.36, suave: 1.1 } }))
  const [cx, cy] = [ax + dx * r * 0.2, ay + dy * r * 0.2]
  const aneis: Textura = (_u, _v, x, y, _p, s) => {
    const [ex, ey] = [((x - cx) * dx + (y - cy) * dy) / 0.44, -(x - cx) * dy + (y - cy) * dx]
    s[3] += Math.sin(Math.hypot(ex, ey) * 2.6) * 0.1
  }
  cena.partes.push(c.peca(elipseGirada(cx, cy, r * 0.42, r * 0.95, ang), liso(CERNE), { tabua: 0, bisel: 0, contorno: 0.16, textura: aneis, semente: sem + 1 }))
}

function soCinza(c: ContextoDoMovel, cena: Cena): void {
  naMedida(c, cena, (L) => {
    fuligemNoChao(c, L, { x: 0.6, y: 1, rx: 32.6, ry: 27, sem: 2201 }, 0.72)
    leito(c, L, { x: 1, y: 0, rx: 23, ry: 12.5, sem: 2203 })
    // A cinza que o vento levou pela boca do V.
    monteDeCinza(c, L, { x: 16, y: -2, rx: 13, ry: 8, sem: 2207 }, 0.86)
    monteDeCinza(c, L, { x: -2.6, y: 0.4, rx: 18.4, ry: 9.4, sem: 2205 })
    toraComida(c, L, { de: [-29.6, -10.6], ate: [24, -17.4], r: 5.2, lado: 1, meio: 0.56 }, 2210)
    toraComida(c, L, { de: [-27.4, 9.6], ate: [27, 19.4], r: 4.6, lado: -1, meio: 0.44 }, 2214)
    graveto(c, L, { de: [30.6, 4.6], ate: [8.4, 0.6], r: 2.6, torto: 1, queima: 0.3 }, 2220)
    graveto(c, L, { de: [-20.6, 25.4], ate: [-2.4, 5.4], r: 2.1, torto: -0.9, queima: 0.4, alto: 5 }, 2224)
    graveto(c, L, { de: [-14.4, -27.4], ate: [2.4, -6.4], r: 2, torto: 0.9, queima: 0.42, alto: 5 }, 2228)
    carvoes(c, L, [[-13.6, 2.6, 2], [-8.4, 3.4, 2.5], [-11.8, -1.6, 3], [-7.2, -1, 1.8], [13.4, -5.6, 1.5]], 2232)
  })
}

// ---------- com brasa no miolo ----------

/** O fogo que sobrou por baixo dos carvões: claro no meio, vermelho fundo na beira. Só aparece nos vãos entre eles. */
function brasido(c: ContextoDoMovel, cena: Cena, rx: number, ry: number, sem: number): void {
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const t = Math.hypot(x / rx, y / ry) + ruido(x * 0.22 + sem, y * 0.22) * 0.5
    tingir(s, BRASA_FUNDA, passo(0.1, 0.66, t))
    s[4] = 1
    s[5] = passo(1, 0.6, t)
  }
  cena.partes.push(c.peca(bolha(0, 0, rx, ry, sem, 0.08), liso(BRASA), { tabua: 0, bisel: 0, contorno: 0, textura, semente: sem }))
}

/** O calor que ainda bate na cinza e na cara de dentro das pedras. */
function calor(c: ContextoDoMovel, cena: Cena, r: number, forca: number, sem: number): void {
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const t = Math.min(1, Math.hypot(x, y) / r)
    s[4] = 1
    s[5] = forca * (1 - t) ** 1.5
  }
  cena.partes.push(c.peca(elipse(0, 0, r, r), liso([0xea, 0x8c, 0x4a]), { tabua: 0, bisel: 0, contorno: 0, textura, semente: sem }))
}

/** Os carvões do miolo, da beira para o meio: a pilha quase fecha, e a brasa só aparece nos vãos. */
function miolo(n: number, espalha: number, sem: number): Carvao[] {
  return Array.from({ length: n }, (_, k): Carvao => {
    const i = n - 1 - k
    const rumo = i * 2.4 + hash(i, 1, sem) * 0.7
    const longe = espalha * Math.sqrt((i + 0.3) / n) * (0.92 + 0.14 * hash(i, 3, sem))
    return [Math.cos(rumo) * longe, Math.sin(rumo) * longe * 0.94, 1.7 + 1.9 * hash(i, 2, sem) ** 1.4]
  })
}

function comBrasa(c: ContextoDoMovel, cena: Cena): void {
  naMedida(c, cena, (L) => {
    fuligemNoChao(c, L, { x: 0.4, y: 0.4, rx: 33, ry: 33, sem: 2301 }, 0.66)
    leito(c, L, { x: 0, y: 0, rx: 19.6, ry: 19.2, sem: 2303 })
    monteDeCinza(c, L, { x: 0.6, y: 0, rx: 16.4, ry: 15.8, sem: 2305 }, 0.92)
    calor(c, L, 20, 0.42, 2307)
    brasido(c, L, 12, 11.4, 2309)
    ;([[222, 18.6, 214, 7.4, 2.6, 0.9], [292, 17.8, 300, 8.4, 2.2, -0.8], [18, 18.4, 8, 8, 2.7, 0.8], [104, 18, 96, 8.4, 2.4, -0.9], [164, 17.6, 172, 9.4, 2, 0.8]] as const).forEach(([rumo, longe, rumoDentro, dentro, r, torto], i) => {
      graveto(c, L, { de: noRumo(rumo, longe), ate: noRumo(rumoDentro, dentro), r, torto, queima: 0.4, aceso: true }, 2310 + i * 3)
    })
    carvoes(c, L, miolo(25, 11.8, 2332), 2330, 0.35)
    rodaDePedras({ n: 11, raio: 23.6, sem: 2351 }).forEach((p, i) => porPedraDaRoda(c, L, { ...p, b: Math.min(6.2, p.b * 1.16) }, 2360 + i))
    // O reflexo na cara de dentro das pedras.
    calor(c, L, 26, 0.2, 2390)
  })
}

// ---------- com forquilha e barra de ferro ----------

/** A altura da barra (px): menos de meia casa, a da panela sobre a cinza. */
const ALTO_DA_BARRA = 24
/** O quanto a sombra da barra anda no que está embaixo dela. */
const SOMBRA_DA_BARRA = 8

/** A estaca fincada para fora da roda, inclinada para dentro, e as duas pontas em V onde a barra descansa. */
function forquilha(c: ContextoDoMovel, cena: Cena, [px, py]: Ponto, [tx, ty]: Ponto, sem: number): void {
  const rumo = Math.atan2(ty - py, tx - px)
  const ponta = (abre: number, longa: number): Ponto => [tx + Math.cos(rumo + abre) * longa, ty + Math.sin(rumo + abre) * longa]
  const [um, outro] = [ponta(-0.62, 8.6), ponta(0.58, 7.8)]
  const forma = uniao(uniao(cadeia([[px, py], [tx, ty], ponta(-0.62, 4.4)], 1.9), cadeia([ponta(-0.62, 4.2), um], 1.6)), cadeia([[tx, ty], outro], 1.55))
  cena.sombras.push(contato(elipse(px, py, 2.8, 2.6), 0.4), { forma, z: 11, forca: 0.3 })
  cena.partes.push(c.peca(forma, lenhaSeca(c), { eixo: rumo, tabua: 0, bisel: 1.8, contorno: 0.18, tom: 1.3, semente: sem, projeta: { dist: 4.4, forca: 0.32, suave: 1.2 } }))
  // Os dois cortes das pontas, claros.
  for (const [i, [x, y]] of [um, outro].entries()) cena.partes.push(c.peca(elipse(x, y, 1.15, 1.15), liso(CERNE), { tabua: 0, bisel: 0, contorno: 0.14, semente: sem + 1 + i }))
}

function comForquilha(c: ContextoDoMovel, cena: Cena): void {
  naMedida(c, cena, (L) => {
    fuligemNoChao(c, L, { x: 0.4, y: 1.4, rx: 29, ry: 30, sem: 2401 }, 0.7)
    leito(c, L, { x: 0, y: 1, rx: 16.4, ry: 16.6, sem: 2403 })
    monteDeCinza(c, L, { x: 0.4, y: 2, rx: 12, ry: 12.4, sem: 2405 })
    ;([[232, 15.4, 226, 5.6, 2.2, 0.7], [318, 15.8, 330, 6.4, 2, -0.7], [46, 15.6, 40, 5.4, 2.4, 0.7], [132, 15.4, 140, 6, 2.1, -0.8]] as const).forEach(([rumo, longe, rumoDentro, dentro, r, torto], i) => {
      graveto(c, L, { de: noRumo(rumo, longe, [0, 1]), ate: noRumo(rumoDentro, dentro, [0, 1]), r, torto }, 2410 + i * 3)
    })
    carvoes(c, L, [[-2.4, -1, 2.1], [2.4, 3.4, 2.3], [-4.6, 7, 1.5], [7.6, -1.6, 1.6]], 2430)
    rodaDePedras({ n: 10, raio: 19.8, sem: 2452, meio: [0, 1] }).forEach((p, i) => porPedraDaRoda(c, L, p, 2460 + i, [0, 1]))
    forquilha(c, L, [-30.4, 14.4], [-26.6, 0.6], 2480)
    forquilha(c, L, [31, 15.4], [26.4, 2.2], 2484)
    const barra = cadeia([[-32.4, -2.8], [0, -1.9], [32, -0.9]], 1.35)
    const ferro = { tabua: 0, contorno: 0.2, metal: BRILHO_DO_FERRO } as const
    L.sombras.push({ forma: barra, z: ALTO_DA_BARRA, solta: true, forca: 0.2 })
    L.partes.push(c.peca(barra, FERRO_DA_LAREIRA, { ...ferro, bisel: 1.2, tom: 0.96, semente: 2490, projeta: { dist: SOMBRA_DA_BARRA, forca: 0.34, suave: 1.3 } }))
    // O gancho da panela: a argola na barra e o J pendurado nela. Em S ele lia como mola.
    const gancho = cadeia([[4, 0.6], [4.2, 6.6], [4.9, 8.8], [6.8, 9.8], [8.6, 8.8], [8.9, 6.9]], 0.95)
    L.partes.push(c.peca(gancho, FERRO_DA_LAREIRA, { ...ferro, bisel: 0.8, tom: 1.08, semente: 2492, projeta: { dist: 4.6, forca: 0.3, suave: 1 } }))
    L.partes.push(c.peca(menos(elipse(4, -1.8, 2.6, 2.9), elipse(4, -1.8, 1.2, 1.5)), FERRO_DA_LAREIRA, { ...ferro, bisel: 0.7, tom: 1.12, semente: 2491 }))
  })
}

export const versoesDaFogueiraApagada: VersoesDesenhadas = { soCinza, comBrasa, comForquilha }
