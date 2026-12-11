/**
 * AS PLANTAS DO TEMPLO (lote L08 de 24/11/2026), tiradas de `piramideEmDegraus.ts` na Fase 3 da arrumação
 * (11/12/2026) sem mudar nada: a roseta, a moita, o cipó, a samambaia, o capim e a rocha facetada, todos montados
 * NA TELA. `piramideEmDegraus.ts` reexporta o que já exportava, para quem importava de lá.
 */
import { cadeia, elipse, elipseGirada, poligono, type Forma, type Ponto } from '../formas'
import type { CriarPeca, MaterialDaPeca, Peca } from '../motor'
import { acasoDoTemplo, CAPIM_CLARO, CAPIM_ESCURO, DA_PEDRA, FOLHA_CLARA_DA_SELVA, FOLHA_DA_SELVA, FOLHA_ESCURA_DA_SELVA, manchaIrregular, paraALuz, texDaPedraDoTemplo } from './pedraEMusgoDoTemplo'
import { luzDaFaceNaTela, pontoNaTela, type VistaDoTemplo } from './vistaDoTemplo'

// ---------- o que as peças do lote dividem: as plantas (todas montadas NA TELA) ----------

/** A folha de um tom pelo lado da luz: a de cima à esquerda clara, a de baixo à direita escura. */
function folhaPelaLuz(a: number): MaterialDaPeca {
  const luz = paraALuz(a)
  return luz > 0.28 ? FOLHA_CLARA_DA_SELVA : luz < -0.45 ? FOLHA_ESCURA_DA_SELVA : FOLHA_DA_SELVA
}

/**
 * Uma planta em ROSETA vista de cima (a bromélia do templo): `folhas` folhas pontudas em volta do miolo escuro,
 * cada uma com a luz do chanfro. `r` = o comprimento da folha (px).
 */
export function roseta(L: Peca[], P: CriarPeca, x: number, y: number, r: number, semente: number, folhas = 7): void {
  const torce = acasoDoTemplo(semente, 1) * Math.PI * 2
  L.push(P(elipse(x + 0.5, y + 0.6, r * 0.62, r * 0.6), FOLHA_ESCURA_DA_SELVA, { bisel: r * 0.3, contorno: 0.2, alfa: 0.85, suave: 0.6, semente: 6400 + semente }))
  for (let i = 0; i < folhas; i += 1) {
    const a = torce + (i / folhas) * Math.PI * 2 + (acasoDoTemplo(semente, 10 + i) - 0.5) * 0.4
    const comprida = r * (0.82 + 0.3 * acasoDoTemplo(semente, 30 + i))
    const larga = r * (0.2 + 0.07 * acasoDoTemplo(semente, 50 + i))
    const [cx, cy] = [x + Math.cos(a) * comprida * 0.52, y + Math.sin(a) * comprida * 0.52]
    L.push(P(elipseGirada(cx, cy, comprida * 0.52, larga, a), folhaPelaLuz(a), { bisel: larga * 0.7, contorno: 0.26, tom: 0.86 + 0.12 * acasoDoTemplo(semente, 70 + i), semente: 6410 + semente * 13 + i, projeta: { dist: 0.9, forca: 0.22 } }))
  }
  L.push(P(elipse(x, y, r * 0.17, r * 0.17), FOLHA_ESCURA_DA_SELVA, { bisel: r * 0.1, contorno: 0.2, tom: 0.82, semente: 6490 + semente }))
}

/**
 * Uma MOITA baixa vista de cima: a massa escura de beira irregular e, por cima, as folhas ovais apontando para fora
 * (as de cima à esquerda claras), em vez de gomos redondos. `r` = o raio (px); `gomos` = quantas folhas em volta.
 */
export function moita(L: Peca[], P: CriarPeca, x: number, y: number, r: number, semente: number, gomos = 5): void {
  const torce = acasoDoTemplo(semente, 2) * Math.PI * 2
  L.push(P(manchaIrregular(x + r * 0.08, y + r * 0.1, r * 0.84, r * 0.76, torce, semente, 0.42), FOLHA_ESCURA_DA_SELVA, { bisel: r * 0.3, contorno: 0.26, semente: 6500 + semente, projeta: { dist: 1.4, forca: 0.3 } }))
  const n = gomos + 2
  for (let i = 0; i < n; i += 1) {
    const a = torce + (i / n) * Math.PI * 2 + (acasoDoTemplo(semente, 10 + i) - 0.5) * 0.7
    const d = r * (0.3 + 0.3 * acasoDoTemplo(semente, 20 + i))
    const comprida = r * (0.4 + 0.2 * acasoDoTemplo(semente, 40 + i))
    L.push(P(elipseGirada(x + Math.cos(a) * d - r * 0.04, y + Math.sin(a) * d - r * 0.06, comprida, comprida * 0.5, a), folhaPelaLuz(a), { bisel: comprida * 0.3, contorno: 0.22, tom: 0.88 + 0.12 * acasoDoTemplo(semente, 60 + i), semente: 6510 + semente * 7 + i, projeta: { dist: 0.8, forca: 0.2 } }))
  }
  // Duas folhas novas no alto, do lado da luz.
  for (let i = 0; i < 2; i += 1) {
    const a = -2.3 + i * 1.2 + (acasoDoTemplo(semente, 80 + i) - 0.5) * 0.5
    L.push(P(elipseGirada(x - r * 0.14 + Math.cos(a) * r * 0.16, y - r * 0.18 + Math.sin(a) * r * 0.16, r * 0.3, r * 0.15, a), FOLHA_CLARA_DA_SELVA, { bisel: r * 0.1, contorno: 0.14, tom: 1 + 0.06 * i, semente: 6560 + semente + i }))
  }
}

/**
 * Um CIPÓ visto de cima: o ramo fino que sai de (x, y) no rumo (dx, dy), ondulando, com as folhinhas alternadas dos
 * dois lados, menores para a ponta. `comprimento` em px.
 */
export function cipo(L: Peca[], P: CriarPeca, x: number, y: number, dx: number, dy: number, comprimento: number, semente: number): void {
  const n = Math.hypot(dx, dy) || 1
  const [ux, uy] = [dx / n, dy / n]
  const nos = Math.max(3, Math.round(comprimento / 3.2))
  const pontos: Ponto[] = []
  for (let i = 0; i <= nos; i += 1) {
    const t = i / nos
    const onda = Math.sin(t * 5.2 + acasoDoTemplo(semente, 3) * 6) * 1.5 * t
    pontos.push([x + ux * comprimento * t - uy * onda, y + uy * comprimento * t + ux * onda])
  }
  L.push(P(cadeia(pontos, 0.55), FOLHA_ESCURA_DA_SELVA, { bisel: 0.5, contorno: 0.2, tom: 0.9, semente: 6600 + semente, projeta: { dist: 0.8, forca: 0.2 } }))
  for (let i = 1; i <= nos; i += 1) {
    if (acasoDoTemplo(semente * 31 + i, 4) < 0.2) continue
    const [px, py] = pontos[i]
    const lado = i % 2 === 0 ? 1 : -1
    const a = Math.atan2(uy, ux) + lado * (0.9 + 0.5 * acasoDoTemplo(semente * 31 + i, 5))
    const rf = (1.9 + 0.8 * acasoDoTemplo(semente * 31 + i, 6)) * (1 - (0.45 * i) / nos)
    const mat = paraALuz(a) > 0 ? FOLHA_CLARA_DA_SELVA : FOLHA_DA_SELVA
    L.push(P(elipseGirada(px + Math.cos(a) * rf * 0.8, py + Math.sin(a) * rf * 0.8, rf, rf * 0.56, a), mat, { bisel: rf * 0.4, contorno: 0.24, tom: 0.84 + 0.14 * acasoDoTemplo(semente * 31 + i, 7), semente: 6610 + semente * 17 + i }))
  }
}

/** O espaço entre dois folíolos da fronde (px). */
const PASSO_DO_FOLIOLO = 1.9

/** Uma FRONDE de samambaia de (ax, ay) a (bx, by): afina para as duas pontas e tem a beira em pente (os folíolos). */
function fronde(ax: number, ay: number, bx: number, by: number, largura: number): Forma {
  const [dx, dy] = [bx - ax, by - ay]
  const l = Math.hypot(dx, dy) || 1
  const [ux, uy] = [dx / l, dy / l]
  return {
    b: [Math.min(ax, bx) - largura, Math.min(ay, by) - largura, Math.max(ax, bx) + largura, Math.max(ay, by) + largura],
    d(x, y) {
      const [px, py] = [x - ax, y - ay]
      const u = px * ux + py * uy
      const w = Math.abs(-px * uy + py * ux)
      if (u < 0) return Math.hypot(px, py)
      if (u > l) return Math.hypot(x - bx, y - by)
      const t = u / l
      const dente = Math.abs(u / PASSO_DO_FOLIOLO - Math.round(u / PASSO_DO_FOLIOLO)) * 2
      return w - largura * Math.sin(Math.PI * Math.pow(t, 0.7)) * (1 - 0.5 * dente) - 0.25
    },
  }
}

/**
 * Uma SAMAMBAIA vista de cima: as frondes em pente saindo do pé. Sem `rumo`, em roda; com `rumo` (radianos), em leque
 * de `abre` radianos para esse lado (a que se debruça na borda e cai pelo espelho do degrau). `r` = a fronde (px).
 */
export function samambaia(L: Peca[], P: CriarPeca, x: number, y: number, r: number, semente: number, frondes = 6, rumo?: number, abre = 2.2): void {
  L.push(P(elipse(x, y, r * 0.3, r * 0.26), FOLHA_ESCURA_DA_SELVA, { bisel: r * 0.12, contorno: 0.2, alfa: 0.9, suave: 0.5, semente: 6700 + semente }))
  const torce = acasoDoTemplo(semente, 1) * Math.PI * 2
  for (let i = 0; i < frondes; i += 1) {
    const sorte = (acasoDoTemplo(semente, 10 + i) - 0.5) * 0.4
    const a = rumo === undefined ? torce + (i / frondes) * Math.PI * 2 + sorte : rumo + ((i + 0.5) / frondes - 0.5) * abre + sorte
    const comprida = r * (0.74 + 0.36 * acasoDoTemplo(semente, 30 + i))
    const [bx, by] = [x + Math.cos(a) * comprida, y + Math.sin(a) * comprida]
    L.push(P(fronde(x, y, bx, by, r * 0.19), folhaPelaLuz(a), { bisel: 0.6, contorno: 0.24, tom: 0.9 + 0.14 * acasoDoTemplo(semente, 50 + i), semente: 6710 + semente * 11 + i, projeta: { dist: 0.9, forca: 0.22 } }))
  }
}

/** Um tufo de CAPIM visto de cima: as lâminas finas, curvas, abrindo do pé, em dois tons. `r` = a lâmina (px). */
export function capim(L: Peca[], P: CriarPeca, x: number, y: number, r: number, semente: number, laminas = 7): void {
  const torce = acasoDoTemplo(semente, 1) * Math.PI * 2
  for (let i = 0; i < laminas; i += 1) {
    const a = torce + (i / laminas) * Math.PI * 2 + (acasoDoTemplo(semente, 10 + i) - 0.5) * 0.7
    const comprida = r * (0.6 + 0.5 * acasoDoTemplo(semente, 20 + i))
    const dobra = (acasoDoTemplo(semente, 30 + i) - 0.5) * 0.9
    const meio: Ponto = [x + Math.cos(a) * comprida * 0.55, y + Math.sin(a) * comprida * 0.55]
    const ponta: Ponto = [x + Math.cos(a + dobra) * comprida, y + Math.sin(a + dobra) * comprida]
    L.push(P(cadeia([[x, y], meio, ponta], 0.52), paraALuz(a) > -0.1 ? CAPIM_CLARO : CAPIM_ESCURO, { bisel: 0.4, contorno: 0.22, tom: 0.9 + 0.16 * acasoDoTemplo(semente, 40 + i), semente: 6800 + semente * 9 + i, projeta: { dist: 0.7, forca: 0.18 } }))
  }
}

/** O que a rocha facetada precisa: a vista, a fábrica, a pedra e onde entram as peças. */
export interface ParaARocha {
  readonly v: VistaDoTemplo
  readonly P: CriarPeca
  readonly L: Peca[]
  readonly pedra: MaterialDaPeca
}

/**
 * Uma ROCHA FACETADA (a família das rochas de `carimbos/novos/_rochaFacetada.ts`, feita com as peças do motor): o pé
 * de cantos vivos, as faces de lado (cada uma com a luz do lado para onde olha NA TELA: a do norte e a do oeste
 * claras, a do sul e a do leste escuras) e o topo menor, recuado para o lado da luz. Na 3/4 o topo sobe `alto` px e as
 * faces da frente crescem. (cx, cy) e os raios são do objeto; devolve o pé NA TELA (a sombra no chão sai dele).
 */
export function rochaFacetada(r: ParaARocha, cx: number, cy: number, rx: number, ry: number, alto: number, semente: number, tom = 1): Forma {
  const { v, P, L, pedra } = r
  const n = 5 + Math.floor(acasoDoTemplo(semente, 1) * 3)
  const torce = acasoDoTemplo(semente, 2) * Math.PI * 2
  const [mx, my] = pontoNaTela(v, cx, cy)
  const menor = Math.min(rx, ry)
  const base: Ponto[] = []
  const topo: Ponto[] = []
  const encolhe = 0.5 + 0.14 * acasoDoTemplo(semente, 3)
  for (let i = 0; i < n; i += 1) {
    const a = torce + ((i + (acasoDoTemplo(semente, 10 + i) - 0.5) * 0.6) / n) * Math.PI * 2
    const raio = 0.8 + 0.3 * acasoDoTemplo(semente, 20 + i)
    const [bx, by] = pontoNaTela(v, cx + Math.cos(a) * rx * raio, cy + Math.sin(a) * ry * raio)
    base.push([bx, by])
    const irregular = encolhe * (0.86 + 0.28 * acasoDoTemplo(semente, 30 + i))
    topo.push([mx + (bx - mx) * irregular - menor * 0.1, my + (by - my) * irregular - menor * 0.14 - v.sobe * alto])
  }
  const pe = poligono(base)
  L.push(P(pe, pedra, { bisel: 0, contorno: 0.3, tom: tom * 0.6, textura: DA_PEDRA, semente: 7500 + semente, projeta: { dist: 1.4 + alto * 0.22, forca: 0.34, suave: 1.2 } }))
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n
    const [nx, ny] = [(base[i][0] + base[j][0]) / 2 - mx, (base[i][1] + base[j][1]) / 2 - my]
    L.push(P(poligono([base[i], base[j], topo[j], topo[i]]), pedra, { bisel: 0, contorno: 0.14, tom: tom * (0.9 + 0.08 * acasoDoTemplo(semente, 40 + i)), luz: luzDaFaceNaTela(nx, ny) * 1.3 - 0.04, textura: DA_PEDRA, semente: 7510 + semente * 8 + i }))
  }
  L.push(P(poligono(topo), pedra, { bisel: 0.7, contorno: 0.18, tom: tom * (1.04 + 0.1 * acasoDoTemplo(semente, 4)), luz: 0.05, textura: texDaPedraDoTemplo(0, semente), semente: 7590 + semente }))
  return pe
}
