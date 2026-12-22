/**
 * As VERSÕES do túmulo em degraus (22/12/2026, item 16, família Lápides e túmulos): a 1ª, inteiro, é o desenho de
 * `../tumuloQuebrado.ts`. Os degraus são os mesmos em todas; quem muda é a tampa, e a cruz se parte com ela:
 *
 * - `trincado`: uma trinca comprida de ponta a ponta, com dois ramos que descem para os degraus.
 * - `emCacos`: a tampa partiu e ficou no lugar: cada caco num nível, e a areia que entrou pelas frestas.
 * - `comBuraco`: falta um pedaço; o vão escuro, de beira quebrada, e dois cacos caídos do lado.
 * - `arrombado`: a caixa aberta, com o que sobrou do dono, e a tampa partida, atravessada por cima dos degraus.
 */
import { hash, rgb, type Rgb } from '../../../ruido'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { cadeia, caixa, capsula, elipse, elipseGirada, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { ruido, type Cena } from '../motor'
import { liso, luzNaCoisa, type Risco } from '../apoioDosLivrosEPapeis'
import { porPedraCaida, porPedraTalhada, porPedrisco, racha, tonsDaRuina } from '../apoioDaRuinaDePedra'
import { areia, levarPontos, musgo, tomDaNormal } from '../apoioDasLapidesETumulos'
import { cruz, faceDaTampa, friso, medidasDoTumulo, NO_DEGRAU, porDegraus, porTampaDoTumulo, reflexo, type Tumulo } from '../tumuloQuebrado'
import type { VersoesDesenhadas } from '.'

const VAO: Rgb = rgb('#3b3733')
const AREIA: Rgb = rgb('#c2b18e')
const OSSO: Rgb = rgb('#cbbd9a')

/** Um ponto da tampa, de -1 a 1 em cada lado, em px. */
const naTampa = (t: Tumulo) => ([u, v]: Ponto): Ponto => [u * t.a, v * t.b]

// ---------- trincado ----------

/** A trinca de ponta a ponta e os ramos dela, em frações da tampa. */
const TRINCA: readonly Ponto[] = [[-0.42, -1], [-0.1, -0.76], [-0.34, -0.52], [0.18, -0.24], [-0.02, 0.06], [0.4, 0.3], [0.12, 0.58], [0.46, 0.78], [0.34, 1]]
const RAMOS: readonly (readonly Ponto[])[] = [
  [[0.18, -0.24], [0.56, -0.36], [0.72, -0.28], [1, -0.4]],
  [[-0.02, 0.06], [-0.4, 0.16], [-0.6, 0.36], [-1, 0.4]],
  [[0.4, 0.3], [0.74, 0.26], [1, 0.36]],
  [[-0.34, -0.52], [-0.7, -0.5], [-1, -0.62]],
]

const trincado: MontarMovel = (c, cena) => {
  const { k, tampa: [a, b] } = medidasDoTumulo(c)
  // Dois ramos chegam na beira da tampa e continuam na pedra de baixo: foi o túmulo inteiro que cedeu.
  const nosDegraus: readonly (readonly Ponto[])[] = [
    [[a, -0.4 * b], [a + 3 * k, -0.44 * b], [a + 6.8 * k, -0.4 * b], [a + 10 * k, -0.45 * b]],
    [[-a, 0.4 * b], [-a - 3.4 * k, 0.44 * b], [-a - 6.4 * k, 0.41 * b]],
  ]
  const t = porDegraus(c, cena, nosDegraus.map((r) => racha(r, luzNaCoisa(c.giro, 0), tonsDaRuina(c.m.pedra), 0.6 * k, 0.18)))
  const em = naTampa(t)
  const riscos = [
    racha(TRINCA.map(em), t.luz, t.tons, 0.95 * t.k, 0.26),
    // A trinca é aberta nas duas pontas: a mesma linha lida ao contrário não deixa o pé dela afinar.
    racha([...TRINCA].reverse().map(em), t.luz, t.tons, 0.7 * t.k, 0),
    ...RAMOS.map((r) => racha(r.map(em), t.luz, t.tons, 0.62 * t.k, 0.2)),
  ]
  porTampaDoTumulo(c, cena, t, {
    riscos,
    lascas: [
      { x: -0.42 * t.a, y: -t.b, rumo: -Math.PI / 2, meia: 3.4 * t.k, fundo: 3 * t.k },
      { x: 0.34 * t.a, y: t.b, rumo: Math.PI / 2, meia: 3 * t.k, fundo: 2.6 * t.k },
      { x: t.a, y: -0.4 * t.b, rumo: 0, meia: 2.8 * t.k, fundo: 2.4 * t.k },
    ],
  })
}

// ---------- em cacos, no lugar ----------

/** Os vértices da tampa partida (frações dela) e os cacos, cada um pela volta dos vértices. */
const V: readonly Ponto[] = [
  [-1, -1], [-0.1, -1], [1, -1], [1, -0.46], [1, 0.14], [1, 0.6], [1, 1], [0.18, 1], [-1, 1], [-1, 0.52], [-1, -0.02], [-1, -0.5],
  [-0.24, -0.6], [0.34, -0.34], [-0.3, 0.02], [0.3, 0.3], [-0.26, 0.6], [0.34, 0.7],
]
const CACOS: readonly (readonly number[])[] = [
  [0, 1, 12, 11], [1, 2, 3, 13, 12], [11, 12, 14, 10], [13, 3, 4, 15, 14], [10, 14, 15, 16, 9], [15, 4, 5, 17], [15, 17, 16], [9, 16, 17, 7, 8], [17, 5, 6, 7],
]
/** Quanto cada caco encolhe para abrir a fresta, e quanto ele sai do lugar, do nível e do prumo. */
const MEIA_FRESTA = 1.05
const FORA_DO_LUGAR = 1.5
const FORA_DO_NIVEL = 0.62
const FORA_DO_PRUMO = 0.12

const emCacos: MontarMovel = (c, cena) => {
  // A areia escorreu para fora por três lados: ela passa da tampa para os degraus.
  const { k } = medidasDoTumulo(c)
  const montes: readonly (readonly [number, number, number, number])[] = [[17, 9, 9, 11], [-18, 25, 8, 10], [-3, -45, 10, 7]]
  const espalhada = areia((px, py) => 0.24 - Math.min(...montes.map(([x, y, rx, ry]) => Math.hypot((px / k - x) / rx, (py / k - y) / ry))), 132)
  const t = porDegraus(c, cena, [espalhada])
  const { a, b } = t
  const em = naTampa(t)
  const cama = caixa(-a - 0.2, -b - 0.2, a + 0.2, b + 0.2, 0.6 * k)
  // A areia que a fresta juntou, com o ondulado de quem escorreu.
  cena.partes.push(
    c.peca(cama, liso(AREIA), {
      bisel: 0,
      contorno: 0.14,
      semente: 131,
      projeta: { dist: 1, forca: 0.3, suave: 0.9 },
      textura: (_u, _v, x, y, _p, s) => {
        s[3] += 0.2 * ruido(x * 0.2, y * 0.2) + 0.12 * ruido(x * 0.9, y * 0.9) + 0.03 * Math.sin((x * 0.6 + y) * 1.5) - 0.08
      },
    }),
  )
  const daTampa: readonly Risco[] = [...faceDaTampa(t), espalhada]
  CACOS.forEach((volta, i) => {
    const pontos = volta.map((j) => em(V[j]))
    const [cx, cy] = [pontos.reduce((s, p) => s + p[0], 0) / pontos.length, pontos.reduce((s, p) => s + p[1], 0) / pontos.length]
    const sorte = (n: number): number => hash(i, n, 4521) - 0.5
    const encolhido = pontos.map(([x, y]): Ponto => {
      const q = 1 - (MEIA_FRESTA * k * (1 + 0.8 * sorte(5))) / (Math.hypot(x - cx, y - cy) || 1)
      return [(x - cx) * q, (y - cy) * q]
    })
    const lugar = { x: cx + sorte(1) * FORA_DO_LUGAR * k, y: cy + sorte(2) * FORA_DO_LUGAR * k, ang: sorte(3) * FORA_DO_PRUMO }
    porPedraTalhada(c, cena, {
      ...lugar,
      pontos: encolhido,
      tons: t.tons,
      mat: c.m.pedra,
      sem: 140 + i * 7,
      luz: sorte(4) * FORA_DO_NIVEL,
      chanfro: 1.35 * k,
      canto: 0.35 * k,
      roida: 0.3 * k,
      projeta: { dist: 1.9 * k, forca: 0.5, suave: 0.8 },
      // O reflexo, o friso e a cruz são da tampa inteira: atravessam os cacos, e cada um os quebra no lugar dele.
      riscos: daTampa.map((r): Risco => (px, py, s, escala) => r(px + cx, py + cy, s, escala)),
    })
  })
  // Onde faltou um caco, os farelos dele na areia.
  porPedrisco(c, cena, [[-a * 0.06, -b * 0.3, 4.4 * k, 7], [a * 0.36, b * 0.34, 3 * k, 3], [a * 1.3, b * 0.24, 4 * k, 4]], t.tons, 1510)
}

// ---------- com um buraco ----------

/** A beira do buraco, em volta do meio dele (px na pegada de partida). */
const BURACO: readonly Ponto[] = [[-9.2, -8.6], [-4.4, -12.4], [0.6, -9.8], [5.4, -13.2], [9.8, -7], [8.2, -1.2], [10.8, 5.2], [6.4, 11.2], [1.8, 9], [-2.8, 13], [-8, 8.8], [-6.6, 2.8], [-10.4, -1.8]]
/** Onde ele abre na tampa (fração dela): abaixo do encontro da cruz, que assim ainda se entende. E quanto a quebra desce pela grossura (vezes o buraco). */
const ONDE_ABRIU: Ponto = [0.04, -0.08]
const LARGURA_DA_QUEBRA = 1.27

const comBuraco: MontarMovel = (c, cena) => {
  const t = porDegraus(c, cena)
  const { a, b, k } = t
  const [x, y] = naTampa(t)(ONDE_ABRIU)
  const vao = poligono(levarPontos(BURACO, x, y, 0, k))
  const l = Math.hypot(t.luz[0], t.luz[1])
  // O fundo: preto quente debaixo da beira da luz, e um pouco menos do outro lado, onde ela entra.
  cena.partes.push(
    c.peca(caixa(x - 14 * k, y - 16 * k, x + 14 * k, y + 16 * k), liso(VAO), {
      bisel: 0,
      contorno: 0,
      semente: 161,
      textura: (_u, _v, px, py, _p, s) => {
        const longe = -((px - x) * t.luz[0] + (py - y) * t.luz[1]) / (l * 12 * k)
        s[3] += 0.3 * longe + 0.1 * ruido(px * 0.2, py * 0.2)
      },
    }),
  )
  const riscos = [[[-0.5, -0.24], [-0.72, -0.4], [-1, -0.38]], [[0.6, 0.02], [0.8, 0.14], [0.72, 0.32], [1, 0.44]], [[-0.1, 0.22], [-0.34, 0.4], [-0.12, 0.6], [-0.4, 0.84]], [[0.34, -0.36], [0.56, -0.62], [0.4, -1]]] as const
  porTampaDoTumulo(c, cena, t, { riscos: riscos.map((r) => racha(r.map(naTampa(t)), t.luz, t.tons, 0.66 * k, 0.2)), projeta: { dist: 4.2 * k, forca: 0.5, suave: 1.4 } }, (f) => menos(f, vao))
  // A quebra desce para dentro: ela olha para o lado contrário ao de uma beira de fora, daí a luz virada de meia volta.
  const daVolta: ContextoDoMovel = { ...c, giro: c.giro + 180 }
  porPedraTalhada(daVolta, cena, { x, y, ang: 0, pontos: levarPontos(BURACO, 0, 0, 0, k * LARGURA_DA_QUEBRA), tons: t.tons, mat: c.m.pedra, sem: 165, tom: 0.94, canto: 0.3 * k, roida: 0.5 * k, partidos: BURACO.map((_, i) => i), larguraDaQuebra: 4.4 * k }, (f) => menos(f, vao))
  porPedrisco(c, cena, [[a * 1.2, b * 0.36, 6 * k, 6], [x - 4 * k, y + 15 * k, 4 * k, 3]], t.tons, 1620)
  const cacos = [{ x: a * 1.27, y: b * 0.14, ang: 0.5, q: 1.02, sem: 171 }, { x: a * 1.3, y: b * 0.52, ang: -0.7, q: 0.76, sem: 176 }]
  for (const { x: cx, y: cy, ang, q, sem } of cacos) {
    porPedraCaida(c, cena, { x: cx, y: cy, ang, pontos: levarPontos([[-5.6, -3.4], [0.4, -5.4], [5.8, -2.6], [4.4, 2.8], [-0.8, 4.8], [-5, 2.2]], 0, 0, 0, q * k), tons: t.tons, mat: c.m.pedra, sem, chanfro: 1.5 * k, canto: 0.3, alto: 6 * k, luz: 0.12, projeta: { dist: 2.6 * k, forca: 0.44, suave: 1 } })
  }
}

// ---------- arrombado ----------

/** A grossura da parede da caixa e quanto da face de dentro dela se vê (px). */
const PAREDE = 2.8
const FACE_DE_DENTRO = 3.6

/** A caixa sem a tampa: a parede, as quatro faces de dentro, cada uma na luz dela, e o fundo escuro. */
function porCaixaAberta(c: ContextoDoMovel, cena: Cena, t: Tumulo): void {
  const { a, b, k } = t
  porPedraTalhada(c, cena, { x: 0, y: 0, ang: 0, pontos: [[-a, -b], [a, -b], [a, b], [-a, b]], tons: t.tons, mat: c.m.pedra, sem: 181, chanfro: 0.9 * k, canto: 0.6 * k, roida: 0.4 * k, projeta: { ...NO_DEGRAU, dist: NO_DEGRAU.dist * k } })
  const [ia, ib] = [a - PAREDE * k, b - PAREDE * k]
  const [fa, fb] = [ia - FACE_DE_DENTRO * k, ib - FACE_DE_DENTRO * k]
  const faces: readonly (readonly [readonly Ponto[], Ponto])[] = [
    [[[-ia, -ib], [ia, -ib], [fa, -fb], [-fa, -fb]], [0, 1]],
    [[[ia, -ib], [ia, ib], [fa, fb], [fa, -fb]], [-1, 0]],
    [[[ia, ib], [-ia, ib], [-fa, fb], [fa, fb]], [0, -1]],
    [[[-ia, ib], [-ia, -ib], [-fa, -fb], [-fa, fb]], [1, 0]],
  ]
  faces.forEach(([pontos, [nx, ny]], i) => {
    const tom = Math.max(-1.1, Math.min(0.1, tomDaNormal(t.luz, nx * 0.94, ny * 0.94, 0.34)))
    const cor = t.tons[tom >= 0 ? 2 : 0].map((v, j) => t.tons[1][j] + (v - t.tons[1][j]) * Math.abs(tom)) as [number, number, number]
    cena.partes.push(c.peca(poligono(pontos), liso(cor), { bisel: 0, contorno: 0.1, tom: 0.8, semente: 183 + i, textura: (_u, _v, x, y, _p, s) => { s[3] += 0.3 * ruido(x * 0.3, y * 0.3) } }))
  })
  cena.partes.push(c.peca(caixa(-fa, -fb, fa, fb), liso(VAO), { bisel: 0, contorno: 0.1, semente: 189, recesso: { k: 5 * k, forca: 0.3 }, textura: (_u, _v, x, y, _p, s) => { s[3] += 0.34 * ruido(x * 0.22, y * 0.22) + 0.16 } }))
}

/** O que sobrou do dono, na sombra da caixa: o crânio, as costelas e os braços. */
function porOssos(c: ContextoDoMovel, cena: Cena, t: Tumulo): void {
  const { b, k } = t
  const y0 = -b * 0.62
  const [lx, ly] = t.luz
  const osso = (forma: Forma, tom: number, sem: number): void => {
    cena.partes.push(c.peca(forma, liso(OSSO), { bisel: 0.9 * k, contorno: 0.24, tom, semente: sem, projeta: { dist: 1.3 * k, forca: 0.5, suave: 0.8 } }))
  }
  const em = (x: number, y: number): Ponto => [x * k, y0 + y * k]
  osso(cadeia([em(0.4, 9), em(-0.3, 16), em(0.4, 24)], 0.9 * k), 0.66, 191)
  for (const lado of [-1, 1]) {
    osso(cadeia([em(lado * 6, 8.6), em(lado * 7.4, 16), em(lado * 6.6, 25)], 0.95 * k), 0.7, 192)
    ;[10.4, 13.4, 16.4, 19.2].forEach((y, i) => osso(cadeia([em(lado * 0.8, y), em(lado * (3.8 - i * 0.3), y - 0.4), em(lado * (4.9 - i * 0.4), y + 2)], 0.62 * k), 0.68, 194 + i))
  }
  osso(capsula(...em(-6, 8.4), ...em(6, 8.2), 0.85 * k), 0.72, 199)
  // O crânio: a cabeça larga, as maçãs mais estreitas e o queixo com os dentes. Redondo e de olhos grandes ele lia como boneco.
  const [cx, cy] = em(-0.6, -0.2)
  const no = (x: number, y: number): Ponto => [cx + x * k, cy + y * k]
  osso(caixa(...no(-2, 3.6), ...no(2.1, 7), 1.3 * k), 0.68, 201)
  osso(uniao(elipse(...no(0, -0.6), 4.6 * k, 4.3 * k), elipse(...no(0.1, 2.6), 3.1 * k, 2.7 * k)), 0.82, 202)
  const l = Math.hypot(lx, ly)
  cena.partes.push(c.peca(elipse(cx + (lx / l) * 1.5 * k, cy + (ly / l) * 2.4 * k, 2.1 * k, 1.8 * k), liso(OSSO), { bisel: 0, contorno: 0, tom: 0.96, suave: 1.4 * k, semente: 203 }))
  const escuro = (forma: Forma): void => { cena.partes.push(c.peca(forma, liso(VAO), { bisel: 0, contorno: 0, tom: 0.92, semente: 204 })) }
  for (const lado of [-1, 1]) escuro(elipseGirada(...no(lado * 1.75, 1.7), 1.15 * k, 0.95 * k, lado * 0.3))
  escuro(poligono([no(0, 2.8), no(0.65, 4), no(-0.65, 4)]))
  for (const x of [-1.1, 0, 1.1]) escuro(caixa(...no(x - 0.16, 5.3), ...no(x + 0.16, 6.4)))
}

/** O que está na face da tampa, num pedaço dela que caiu longe: `[x, y]` é o ponto da tampa que ficou no meio do pedaço (px). */
function noPedaco(c: ContextoDoMovel, t: Tumulo, ang: number, [x, y]: Ponto): readonly Risco[] {
  const dele: Tumulo = { ...t, luz: luzNaCoisa(c.giro, ang) }
  // O reflexo é do céu, e não da tampa: cada pedaço tem o dele, no meio.
  return [reflexo(dele.luz, t.k), ...[friso(dele), cruz(dele)].map((r): Risco => (px, py, s, escala) => r(px + x * t.k, py + y * t.k, s, escala))]
}

const arrombado: MontarMovel = (c, cena) => {
  const t = porDegraus(c, cena)
  const { a, b, k } = t
  porCaixaAberta(c, cena, t)
  porOssos(c, cena, t)
  porPedrisco(c, cena, [[-a * 0.3, b * 0.02, 7 * k, 5], [a * 1.26, -b * 0.36, 5 * k, 5], [-a * 1.3, b * 0.3, 5 * k, 5]], t.tons, 2100)
  const sombraDela = { dist: 5 * k, forca: 0.5, suave: 1.6 }
  // O pedaço grande, atravessado: a cabeça dele ficou na beira da caixa, e o pé no canto dos degraus.
  const grande = { x: 5 * k, y: b * 0.59, ang: 0.24 }
  porPedraCaida(c, cena, {
    ...grande,
    pontos: levarPontos([[-16, -14.6], [-11.4, -11.4], [-7.2, -16], [-1.8, -12.6], [3, -17], [7.6, -13.6], [15.8, -19], [15.8, 22.6], [-15.8, 22.6]], 0, 0, 0, k),
    tons: t.tons,
    mat: c.m.pedra,
    sem: 211,
    chanfro: 2.2 * k,
    canto: 0.4 * k,
    alto: 8 * k,
    partidos: [0, 1, 2, 3, 4, 5],
    larguraDaQuebra: 3 * k,
    projeta: sombraDela,
    riscos: [...noPedaco(c, t, grande.ang, [0, 21.4]), racha(levarPontos([[7.6, -13.6], [5, -6], [8.4, 0], [6.2, 6.4]], 0, 0, 0, k), luzNaCoisa(c.giro, grande.ang), t.tons, 0.7 * k, 0.2)],
  })
  const menor = { x: 16.6 * k, y: -b * 0.8, ang: 0.42 }
  porPedraCaida(c, cena, {
    ...menor,
    pontos: levarPontos([[-9.4, -7.4], [8.6, -8.2], [9.6, 2.6], [4.4, 7.6], [-1.6, 5], [-6.8, 8.4], [-10, 1.6]], 0, 0, 0, k),
    tons: t.tons,
    mat: c.m.pedra,
    sem: 221,
    chanfro: 2 * k,
    canto: 0.4 * k,
    alto: 7 * k,
    partidos: [2, 3, 4, 5, 6],
    larguraDaQuebra: 2.4 * k,
    projeta: { ...sombraDela, dist: 4 * k },
    riscos: [...noPedaco(c, t, menor.ang, [7.4, -35.8]), musgo((px, py) => 0.2 - Math.hypot(px + 8 * k, py + 6 * k) / (7 * k), 222)],
  })
}

export const versoesDoTumuloQuebrado: VersoesDesenhadas = { trincado, emCacos, comBuraco, arrombado }
