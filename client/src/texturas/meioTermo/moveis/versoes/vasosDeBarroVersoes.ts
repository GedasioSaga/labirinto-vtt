/**
 * As VERSÕES do vaso de barro (22/12/2026, item 16 do goal): a 1ª, o vaso de gomos em pé, é o desenho de
 * `../vasosDeBarro.ts`.
 *
 * - PAR: um vaso grande de faixa pintada e um pequeno de esmalte azul encostado nele.
 * - TOMBADO: o vaso deitado, de perfil, com a boca virada para fora.
 * - QUEBRADO, COM CACOS: o pé do vaso ainda em pé, de beira dentada, com o lado de dentro à vista, e os cacos em volta.
 * - URNA DE TAMPA RAIADA: a urna de duas asas, com a tampa de engobe claro riscada em raios e o botão no meio.
 *
 * O lugar de material é o da 1ª (`vaso`); o esmalte azul e o engobe claro são fixos.
 */
import { hash, misturar, type Rgb } from '../../../ruido'
import { cadeia, elipse, menos, poligono, type Forma, type Ponto } from '../formas'
import { contato, ruido, type Cena, type MaterialDaPeca } from '../motor'
import type { ContextoDoMovel } from '../contexto'
import { levada, porNoLugar, sombraNoChao, type Lugar } from '../apoioDosCaixotes'
import { claridade, inclinacaoDoRolo, liso, luzNaCoisa, noLugar, tingir, traco, type Risco } from '../apoioDosLivrosEPapeis'
import { ALTURA_DO_VASO, barroDeTorno, cozido, ENGOBE, ESCURO_DO_BARRO, luzDoBojo, vasoEmPe } from '../vasosDeBarro'
import type { VersoesDesenhadas } from '.'

const ESMALTE_AZUL: MaterialDaPeca = { classe: 'liso', rgb: [0x50, 0x70, 0x9c] }
const TINTA_DO_VASO: Rgb = [0x6a, 0x40, 0x30]

/** A faixa de engobe em volta do ombro, com pinceladas em diagonal. */
function faixaPintada(de: number, ate: number, n: number): Risco {
  return (px, py, s, escala) => {
    const longe = Math.sqrt(px * px + py * py)
    if (longe < de - 1 || longe > ate + 1) return
    const meio = (de + ate) / 2
    tingir(s, ENGOBE, 0.9 * traco(longe - meio, (ate - de) / 2, escala))
    for (const beira of [de, ate]) tingir(s, TINTA_DO_VASO, 0.7 * traco(longe - beira, 0.36, escala))
    const w = (Math.atan2(py, px) / 6.2832) * n + (longe - meio) * 0.16
    const f = Math.abs(w - Math.round(w)) * ((6.2832 * longe) / n)
    if (Math.abs(longe - meio) < (ate - de) / 2 - 0.5) tingir(s, TINTA_DO_VASO, 0.8 * traco(f, 0.62, escala))
  }
}

// ---------- o vaso deitado ----------

/** O perfil do vaso deitado, do pé à boca: quanto andou pelo eixo e o raio ali, em fração do comprimento. */
const PERFIL: readonly Ponto[] = [[0, 0.1], [0.012, 0.13], [0.04, 0.142], [0.075, 0.142], [0.12, 0.2], [0.22, 0.3], [0.38, 0.352], [0.54, 0.315], [0.68, 0.205], [0.76, 0.14], [0.84, 0.128], [0.92, 0.175], [1, 0.19]]

/** O raio do perfil em `t` (0 a 1), numa curva macia pelos pontos. */
function raioEm(t: number): number {
  let i = 1
  while (i < PERFIL.length - 1 && PERFIL[i][0] < t) i += 1
  const [t0, r0] = PERFIL[i - 1]
  const [t1, r1] = PERFIL[i]
  const [ta, ra] = PERFIL[Math.max(0, i - 2)]
  const [tb, rb] = PERFIL[Math.min(PERFIL.length - 1, i + 1)]
  const d = t1 - t0
  const [m0, m1] = [(r1 - ra) / (t1 - ta || 1), (rb - r0) / (tb - t0 || 1)]
  const k = Math.max(0, Math.min(1, (t - t0) / d))
  const [k2, k3] = [k * k, k * k * k]
  return (2 * k3 - 3 * k2 + 1) * r0 + (k3 - 2 * k2 + k) * d * m0 + (3 * k2 - 2 * k3) * r1 + (k3 - k2) * d * m1
}

const PASSOS_DO_PERFIL = 96

/** O vaso deitado de comprimento `l`: o corpo de revolução visto de lado, as faixas pintadas e a boca em oval. */
function vasoDeitado(c: ContextoDoMovel, cena: Cena, lugar: Lugar, l: number, mat: MaterialDaPeca, sem: number): void {
  const tabela = Float64Array.from({ length: PASSOS_DO_PERFIL + 2 }, (_, i) => raioEm(i / PASSOS_DO_PERFIL) * l)
  const raio = (px: number): number => {
    const f = Math.max(0, Math.min(PASSOS_DO_PERFIL - 0.001, ((px + l / 2) / l) * PASSOS_DO_PERFIL))
    const i = Math.floor(f)
    return tabela[i] + (tabela[i + 1] - tabela[i]) * (f - i)
  }
  const alto = l * 0.37
  const corpo: Forma = {
    b: [-l / 2, -alto, l / 2, alto],
    d(px, py) {
      const inc = raio(px + 0.4) - raio(px - 0.4)
      return Math.max((Math.abs(py) - raio(px)) / Math.sqrt(1 + (inc * inc) / 0.64), px - l / 2, -l / 2 - px)
    },
  }
  sombraNoChao(cena, levada(corpo, lugar), alto * 1.8, true)
  const por = porNoLugar(c, cena, lugar)
  const luz = luzNaCoisa(c.giro, lugar.ang)
  por(corpo, mat, { tabua: 0, bisel: 0, contorno: 0.18, semente: sem, textura: noLugar(lugar, (px, py, s, escala) => {
    const r = raio(px)
    const h = Math.sqrt(Math.max(r * r - py * py, r * r * 0.1))
    s[3] += ruido(px * 0.1 + sem, py * 0.1) * 0.13 + Math.sin(px * 2.7 + ruido(px * 0.2, py * 0.2) * 2) * 0.02
    // As faixas dão a volta no bojo: vistas de lado, são riscos de través que curvam na beira.
    const curva = px + 0.05 * (py * py) / Math.max(1, r)
    for (const [em, meia] of [[-0.02, 0.055], [-0.115, 0.016], [0.075, 0.016]]) tingir(s, em === -0.02 ? ENGOBE : TINTA_DO_VASO, 0.85 * traco(curva - em * l, meia * l, escala))
    s[3] += Math.min(0.16, Math.max(-0.48, claridade(luz, (r * (raio(px + 0.4) - raio(px - 0.4))) / 0.8 / h, -py / h) * 0.9))
  }) })
  // A boca: o vaso apoia no bojo e o pescoço levanta, por isso se vê um pouco de dentro.
  const beira = l * 0.19
  por(elipse(l / 2 - 0.6, 0, beira * 0.4, beira), mat, { tabua: 0, bisel: 0.8, contorno: 0.16, tom: 1.16, semente: sem + 1 })
  por(elipse(l / 2 - 0.3, 0, beira * 0.24, beira * 0.7), mat, { tabua: 0, bisel: 0, contorno: 0.1, tom: 0.42, semente: sem + 2 })
}

// ---------- o vaso quebrado ----------

/** O barro por dentro da parede, que só se vê na quebra: mais claro e mais seco. */
const CERNE_DO_BARRO: Rgb = [0xd2, 0xa8, 0x86]

/** Um caco: a chapa curva com a grossura do barro cru à mostra na beira. */
function caco(c: ContextoDoMovel, cena: Cena, lugar: Lugar, pontos: readonly Ponto[], mat: MaterialDaPeca, sem: number, { dentro = false, faixa }: { readonly dentro?: boolean; readonly faixa?: number } = {}): void {
  const por = porNoLugar(c, cena, lugar)
  const chapa = poligono(pontos)
  const noChao = levada(chapa, lugar)
  cena.sombras.push(contato(noChao, 0.34), { forma: noChao, z: 4, forca: 0.32 })
  const luz = luzNaCoisa(c.giro, lugar.ang)
  por(chapa, liso(misturar(mat.rgb, CERNE_DO_BARRO, 0.5)), { tabua: 0, bisel: 0, contorno: 0.2, semente: sem })
  // A grossura aparece na beira de baixo: a face de cima fica um pouco recuada para o lado da luz.
  const face: Forma = { b: chapa.b, d: (x, y) => Math.max(chapa.d(x, y), chapa.d(x + 0.95, y + 0.95) + 0.1) }
  por(face, mat, { tabua: 0, bisel: 0, contorno: 0.08, tom: dentro ? 0.86 : 1.04, semente: sem + 1, textura: noLugar(lugar, (px, py, s, escala) => {
    if (faixa !== undefined) tingir(s, ENGOBE, 0.85 * traco(py - faixa, 1.1, escala))
    s[3] += Math.min(0.14, claridade(luz, 0, (dentro ? 1 : -1) * py * 0.17)) + ruido(px * 0.4 + sem, py * 0.4) * 0.1
  }) })
}

/** O pedaço da gola: meia argola chata de pontas quebradas, o caco que diz de que coisa são os outros. */
function pedacoDaGola(c: ContextoDoMovel, cena: Cena, lugar: Lugar, r: number, mat: MaterialDaPeca, sem: number): void {
  const por = porNoLugar(c, cena, lugar)
  const luz = luzNaCoisa(c.giro, lugar.ang)
  const arco = (raio: number, de: number, ate: number): Ponto[] => Array.from({ length: 9 }, (_, i): Ponto => { const a = de + ((ate - de) * i) / 8; return [Math.cos(a) * raio, Math.sin(a) * raio + r * 0.4] })
  const argola = poligono([...arco(r * 1.3, -3, -0.1), ...arco(r * 0.7, -0.34, -2.72)])
  const noChao = levada(argola, lugar)
  cena.sombras.push(contato(noChao, 0.34), { forma: noChao, z: 4, forca: 0.32 })
  por(argola, mat, { tabua: 0, bisel: 0, contorno: 0.16, tom: 1.12, semente: sem, textura: noLugar(lugar, (px, py, s) => {
    const [dx, dy] = [px, py - r * 0.4]
    const longe = Math.sqrt(dx * dx + dy * dy) || 1e-6
    const inc = inclinacaoDoRolo((longe - r) / (r * 0.31)) * 0.7
    s[3] += Math.min(0.13, Math.max(-0.45, claridade(luz, (inc * dx) / longe, (inc * dy) / longe)))
  }) })
}

const DENTES = 15

/** A beira dentada: um raio por dente, alto e baixo sem ordem. */
function beiraDentada(r: number, sem: number): Ponto[] {
  return Array.from({ length: DENTES }, (_, i): Ponto => {
    const a = ((i + (hash(i, sem, 971) - 0.5) * 0.5) / DENTES) * Math.PI * 2
    const k = r * (0.86 + 0.24 * hash(i, sem, 972) + (i % 2 === 0 ? 0.05 : -0.05))
    return [Math.cos(a) * k, Math.sin(a) * k]
  })
}

export const versoesDosVasosDeBarro: VersoesDesenhadas = {
  par: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_BARRO
    const m = Math.min(c.hw, c.hh)
    const R = m * 0.64
    vasoEmPe(c, cena, { x: -m * 0.32, y: -m * 0.3, ang: 0, r: R, gola: R * 0.46, boca: R * 0.28, topo: c.g * ALTURA_DO_VASO, mat: c.m.vaso, sem: 320, pintura: faixaPintada(R * 0.62, R * 0.84, 22) })
    const r = m * 0.44
    vasoEmPe(c, cena, { x: m * 0.5, y: m * 0.48, ang: 0, r, gola: r * 0.6, boca: r * 0.4, topo: c.g * ALTURA_DO_VASO * 0.66, mat: ESMALTE_AZUL, sem: 330, esmalte: 0.75, tomDaGola: 1.3 })
  },
  tombado: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_BARRO
    vasoDeitado(c, cena, { x: -0.6, y: -0.6, ang: 0.52 }, Math.min(c.w, c.h) * 0.94, cozido(c.m.vaso), 340)
  },
  quebrado: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_BARRO
    const m = Math.min(c.hw, c.hh)
    const mat = cozido(c.m.vaso)
    const lugar = { x: -m * 0.24, y: -m * 0.25, ang: 0 }
    const luz = luzNaCoisa(c.giro, 0)
    const R = m * 0.7
    const por = porNoLugar(c, cena, lugar)
    const pe = elipse(0, 0, R, R)
    sombraNoChao(cena, levada(pe, lugar), c.g * 0.18, true)
    const barro = barroDeTorno(350)
    por(pe, mat, { tabua: 0, bisel: 0, contorno: 0.18, semente: 350, textura: noLugar(lugar, (px, py, s, escala) => {
      barro(px, py, s, escala)
      luzDoBojo(px, py, s, { r: R, gola: 0, n: 0, luz, esmalte: 0 })
    }) })
    const beira = beiraDentada(R * 0.86, 351)
    por(poligono(beira), liso(misturar(mat.rgb, CERNE_DO_BARRO, 0.7)), { tabua: 0, bisel: 0, contorno: 0.12, semente: 352, projeta: { dist: 0.9, forca: 0.3, suave: 0.6 } })
    const dentro = poligono(beira.map(([x, y]): Ponto => { const k = 1 - 1.7 / Math.hypot(x, y); return [x * k, y * k] }))
    const fundo = R * 0.46
    por(dentro, mat, { tabua: 0, bisel: 0, contorno: 0.1, tom: 0.86, semente: 353, recesso: { k: 2.4, forca: 0.34 }, textura: noLugar(lugar, (px, py, s) => {
      const longe = Math.sqrt(px * px + py * py) || 1e-6
      const sobe = longe < fundo ? 0 : Math.min(1.5, (longe - fundo) / 3.2)
      s[3] += claridade(luz, (sobe * px) / longe, (sobe * py) / longe) - 0.3 + ruido(px * 0.3, py * 0.3) * 0.1 - 0.12 * traco(longe - fundo, 0.5, 2)
    }) })
    // Dois cacos grandes com um resto da faixa, o pedaço da gola e os miúdos que voaram mais longe.
    caco(c, cena, { x: m * 0.66, y: m * 0.2, ang: 0.62 }, [[-6.4, -3.2], [-1.6, -5], [4.6, -3.8], [6.6, 0.6], [2.2, 4.4], [-3.8, 3.2]], mat, 360, { faixa: -0.6 })
    caco(c, cena, { x: m * 0.04, y: m * 0.7, ang: -0.28 }, [[-6.2, -1.8], [-1.2, -4], [5.6, -2.4], [4.8, 2.6], [-1, 4.2], [-4.4, 2.8]], mat, 364, { dentro: true })
    pedacoDaGola(c, cena, { x: m * 0.72, y: m * 0.74, ang: 0.35 }, m * 0.21, mat, 380)
    caco(c, cena, { x: -m * 0.6, y: m * 0.72, ang: 0.5 }, [[-3.6, -1.6], [1, -2.8], [3.6, 0.2], [0.4, 2.8]], mat, 372, { faixa: 0.4 })
    caco(c, cena, { x: m * 0.74, y: -m * 0.38, ang: -0.9 }, [[-3, -1.4], [1.4, -2.6], [3.2, 0.8], [-0.6, 2.4]], mat, 376, { dentro: true })
    caco(c, cena, { x: m * 0.46, y: -m * 0.78, ang: 0.3 }, [[-1.8, -1], [1.2, -1.6], [1.8, 1], [-0.8, 1.4]], mat, 378)
  },
  urna: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_BARRO
    const m = Math.min(c.hw, c.hh)
    const R = m * 0.8
    const lugar = { x: 0, y: 0, ang: -0.32 }
    const luz = luzNaCoisa(c.giro, lugar.ang)
    const por = porNoLugar(c, cena, lugar)
    const mat = cozido(c.m.vaso)
    const corpo = elipse(0, 0, R, R)
    sombraNoChao(cena, levada(corpo, lugar), c.g * ALTURA_DO_VASO, true)
    const barro = barroDeTorno(380)
    por(corpo, mat, { tabua: 0, bisel: 0, contorno: 0.18, semente: 380, textura: noLugar(lugar, (px, py, s, escala) => {
      barro(px, py, s, escala)
      luzDoBojo(px, py, s, { r: R, gola: 0, n: 0, luz, esmalte: 0 })
    }) })
    const asa = (lado: number): Ponto[] => Array.from({ length: 9 }, (_, i): Ponto => { const a = -1.75 + (i / 8) * 3.5; return [lado * (R * 0.9 + Math.cos(a) * 3.9), Math.sin(a) * 4.3] })
    for (const lado of [-1, 1]) por(cadeia(asa(lado), 1.45), mat, { tabua: 0, bisel: 1.4, contorno: 0.2, tom: 1.04, semente: 382 + lado, projeta: { dist: 1.4, forca: 0.4, suave: 0.8 } })
    const T = R * 0.8
    const tampa: MaterialDaPeca = { ...mat, rgb: misturar(mat.rgb, ENGOBE, 0.62) }
    const raios = 14
    por(elipse(0, 0, T, T), tampa, { tabua: 0, bisel: 0, contorno: 0.18, semente: 386, projeta: { dist: 1.7, forca: 0.44, suave: 0.9 }, textura: noLugar(lugar, (px, py, s, escala) => {
      barro(px, py, s, escala)
      const longe = Math.sqrt(px * px + py * py) || 1e-6
      const [ux, uy] = [px / longe, py / longe]
      const naBeira = longe > T * 0.84
      const desce = naBeira ? inclinacaoDoRolo((longe - T * 0.92) / (T * 0.08)) * 0.6 : -0.32
      let [gx, gy] = [desce * ux, desce * uy]
      if (!naBeira && longe > T * 0.3) {
        const w = (Math.atan2(py, px) / 6.2832) * raios
        const f = w - Math.round(w)
        const inc = (-8 * f * 1.1 * raios) / (6.2832 * longe)
        gx += -uy * inc
        gy += ux * inc
        s[3] -= 0.22 * Math.max(0, (Math.abs(f) - 0.34) / 0.16)
      }
      s[3] += Math.min(0.1, Math.max(-0.5, claridade(luz, gx, gy) * 0.9)) - 0.2 * traco(longe - T * 0.84, 0.5, escala)
    }) })
    por(elipse(0, 0, T * 0.27, T * 0.27), mat, { tabua: 0, bisel: T * 0.24, contorno: 0.2, tom: 1.02, semente: 388, projeta: { dist: 2.4, forca: 0.44, suave: 0.9 } })
    por(menos(elipse(0, 0, T * 0.34, T * 0.34), elipse(0, 0, T * 0.27, T * 0.27)), tampa, { tabua: 0, bisel: 0.4, contorno: 0.2, tom: 0.8, semente: 389 })
  },
}
