/**
 * As VERSÕES da TORRE COM ESPINHOS (22/12/2026, item 16 do goal): a quadrada de três andares, a de canto e a saliente, que
 * encosta na parede. A de partida (a redonda) é o `montarTorreComEspinhos` de `../torreComEspinhos.ts`.
 *
 * A quadrada cresce inteira com a pegada, como a redonda. A de canto e a saliente são ANEXOS de uma parede que já existe: a
 * pedra, a escama e o espinho ficam do mesmo tamanho e só o corpo estica, para elas casarem com o muro em 2 ou em 5 casas.
 */
import { hash, limitar01 } from '../../../ruido'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { capsula, poligono, type Forma, type Ponto } from '../formas'
import { ruido, type Cena } from '../motor'
import { distanciaAoTraco, liso, luzNaCoisa, noTamanho, type Risco } from '../apoioDosLivrosEPapeis'
import { porPedrisco, porTom, racha, tonsDaRuina } from '../apoioDaRuinaDePedra'
import { discoArrastado, ferradura, porBico, QUADRADA, quinasArrastadas, texturaDeEscamas, type Planta } from '../apoioDasTorresECabana'
import { andar, cantosDoAndar, DO_ANDAR, ESPINHO, ferroDaTorre, LADO_DA_TORRE, porCoroa, sombraDoCorpo, TELHA, texturaDoTerraco } from '../torreComEspinhos'
import { musgo } from '../torreEmRuina'
import type { VersoesDesenhadas } from '.'

// ---------- a quadrada ----------

/** A meia largura de cada andar (px), do chão para cima. */
const ANDARES: readonly number[] = [111, 78, 47]
/** Onde ficam os quatro espigões de um lado, em fração da meia largura. */
const NO_LADO = [-0.76, -0.26, 0.26, 0.76]

function porQuadrada(c: ContextoDoMovel, cena: Cena): void {
  const ferro = ferroDaTorre(c)
  const tons = tonsDaRuina(c.m.pedra)
  const luz = luzNaCoisa(c.giro, 0)
  sombraDoCorpo(c, cena, andar(ANDARES[0]), (giro, alto) => quinasArrastadas(giro, cantosDoAndar(ANDARES[0]), alto))
  const lados = [0, 1, 2, 3].map((q) => (q * Math.PI) / 2)
  const dosLados = lados.flatMap((ang) => NO_LADO.map((t) => {
    const [fora, ao] = [ANDARES[0] - 2, t * ANDARES[0]]
    return { x: Math.cos(ang) * fora - Math.sin(ang) * ao, y: Math.sin(ang) * fora + Math.cos(ang) * ao, ang }
  }))
  const dasQuinas = (meia: number, comprido: number, grosso: number) => lados.map((q) => {
    const ang = q + Math.PI / 4
    return { x: Math.cos(ang) * (meia * Math.SQRT2 - 5), y: Math.sin(ang) * (meia * Math.SQRT2 - 5), ang, comprido, meia: grosso }
  })
  porCoroa(c, cena, ferro, [...dosLados, ...dasQuinas(ANDARES[0], 42, 7)], 140)
  ANDARES.forEach((meia, i) => {
    if (i > 0) porCoroa(c, cena, ferro, dasQuinas(meia, 28, 5.4), 0, { dist: 8, forca: 0.4, suave: 2 })
    // Cada andar é mais claro que o de baixo: é o que separa os três quando a torre é vista de longe.
    const terraco = { beira: meia, cinta: 5.6, passo: i === 0 ? ANDARES[0] / 4 : 17, parapeito: 12, bloco: 21, sem: 7 + i * 9, tom: 0.04 + 0.17 * i, depois: i === 0 ? musgo(5, -0.1) : undefined }
    cena.partes.push(c.peca(andar(meia), c.m.pedra, { bisel: 0, contorno: 0.18, tabua: 0, semente: 4 + i, projeta: i === 0 ? undefined : DO_ANDAR, textura: texturaDoTerraco(c, QUADRADA, tons, terraco) }))
  })
  const telhado = 39
  cena.partes.push(c.peca(andar(telhado), liso(TELHA[1]), { bisel: 0, contorno: 0.2, semente: 8, projeta: { dist: 8, forca: 0.46, suave: 2.4 }, textura: texturaDeEscamas({ planta: QUADRADA, luz, tons: TELHA, r: telhado, passo: 9.4, largura: 12.6, sem: 23 }) }))
  for (const q of lados) {
    // O espigão das quatro quinas do telhado: uma vara de ferro, clara do lado da luz.
    const [dx, dy] = [Math.cos(q + Math.PI / 4), Math.sin(q + Math.PI / 4)]
    const longe = telhado * Math.SQRT2 - 1
    cena.partes.push(c.peca(capsula(dx * 6, dy * 6, dx * longe, dy * longe, 2), liso(ferro[1]), { bisel: 2, contorno: 0.16, semente: 50, projeta: { dist: 1.6, forca: 0.34 } }))
  }
  porBico(c, cena, ferro, 0, 0, 10)
}

// ---------- a de canto ----------

/** Quanto os espinhos da de canto saem (px). */
const CURTO = 24
/** O `desce` da beira de fora da quina: um número só, porque ali só se mede da beira para dentro. */
const FORA = 1000

/** A quina de fora do prédio: o lado da direita, o de baixo e o canto cortado entre eles. */
function quina(x1: number, y1: number, corte: number): Planta {
  return {
    arco: 0,
    ler(x, y, p) {
      const dx = x1 - x
      const dy = y1 - y
      const dc = (x1 + y1 - corte - x - y) * Math.SQRT1_2
      if (dc < dx && dc < dy) {
        p.desce = FORA - dc
        p.nx = Math.SQRT1_2
        p.ny = Math.SQRT1_2
        p.lado = 3
        p.ao = (y - x) * Math.SQRT1_2
      } else if (dx < dy) {
        p.desce = FORA - dx
        p.nx = 1
        p.ny = 0
        p.lado = 1
        p.ao = y
      } else {
        p.desce = FORA - dy
        p.nx = 0
        p.ny = 1
        p.lado = 2
        p.ao = -x
      }
    },
  }
}

/** O retângulo de um canto cortado, pela distância aos cinco lados: é a maior peça da torre, e o polígono custava cinco vezes mais. */
function deCantoCortado([x0, y0, x1, y1]: Forma['b'], corte: number): Forma {
  const soma = x1 + y1 - corte
  return { b: [x0, y0, x1, y1], d: (x, y) => Math.max(Math.max(x0 - x, x - x1), Math.max(y0 - y, y - y1), (x + y - soma) * Math.SQRT1_2) }
}

/** As rachas atravessam o tampo inteiro, e a conta de cada uma é cara: esta grade diz em que quadrinhos elas passam. */
const QUADRINHO = 8
function soPerto(caminhos: readonly (readonly Ponto[])[], pintar: Risco, [x0, y0, x1, y1]: Forma['b']): Risco {
  const colunas = Math.ceil((x1 - x0) / QUADRINHO) + 1
  const perto = new Uint8Array(colunas * (Math.ceil((y1 - y0) / QUADRINHO) + 1))
  for (let i = 0; i < perto.length; i += 1) {
    const [x, y] = [x0 + ((i % colunas) + 0.5) * QUADRINHO, y0 + (Math.floor(i / colunas) + 0.5) * QUADRINHO]
    if (caminhos.some((pontos) => distanciaAoTraco(x, y, pontos) < QUADRINHO + 1)) perto[i] = 1
  }
  return (x, y, s, escala) => {
    if (perto[Math.floor((y - y0) / QUADRINHO) * colunas + Math.floor((x - x0) / QUADRINHO)] === 1) pintar(x, y, s, escala)
  }
}

/** O tampo da torre da quina: lajes rachadas, o parapeito nos dois lados que dão para fora e as pontas curtas neles. */
const deCanto: MontarMovel = (c, cena) => {
  const ferro = ferroDaTorre(c)
  const tons = tonsDaRuina(c.m.pedra)
  const luz = luzNaCoisa(c.giro, 0)
  const [x0, y0, x1, y1] = [-c.hw, -c.hh, c.hw - CURTO, c.hh - CURTO]
  const menor = Math.min(x1 - x0, y1 - y0)
  const corte = Math.min(46, menor * 0.32)
  const cantos: Ponto[] = [[x0, y0], [x1, y0], [x1, y1 - corte], [x1 - corte, y1], [x0, y1]]
  const forma = deCantoCortado([x0, y0, x1, y1], corte)
  sombraDoCorpo(c, cena, forma, (giro, alto) => quinasArrastadas(giro, cantos, alto))
  // As pontas de um lado, com o mesmo vão entre elas em qualquer tamanho; na quina cortada, uma maior.
  const noLado = (comprido: number): number[] => {
    const n = Math.max(2, Math.round(comprido / 29))
    return Array.from({ length: n }, (_, i) => ((i + 0.5) / n) * comprido)
  }
  const pontas = { comprido: CURTO + 1.5, meia: 6 }
  porCoroa(c, cena, ferro, [
    ...noLado(y1 - corte - y0).map((t) => ({ x: x1 - 2, y: y0 + t, ang: 0, ...pontas })),
    ...noLado(x1 - corte - x0).map((t) => ({ x: x0 + t, y: y1 - 2, ang: Math.PI / 2, ...pontas })),
    { x: x1 - corte / 2 - 1.5, y: y1 - corte / 2 - 1.5, ang: Math.PI / 4, comprido: CURTO + 11, meia: 8 },
  ], 130)
  // Três rachas largas dividem o tampo, e o pedaço entre duas delas afundou.
  const em = (fx: number, fy: number): Ponto => [x0 + (x1 - x0) * fx, y0 + (y1 - y0) * fy]
  const [a, b, d, e, f, g] = [em(0.16, 0.24), em(0.25, 0.4), em(0.4, 0.45), em(0.55, 0.37), em(0.53, 0.2), em(0.33, 0.13)]
  const caminhos = [
    [d, em(0.47, 0.6), em(0.6, 0.63), em(0.67, 0.77), em(0.78, 0.8)],
    [b, em(0.16, 0.52), em(0.17, 0.66), em(0.07, 0.75)],
    [f, em(0.66, 0.14), em(0.74, 0.18), em(0.86, 0.1)],
  ]
  const grossa = Math.min(2, 0.9 + menor / 200)
  const abertas = caminhos.map((pontos, i) => racha(pontos, luz, tons, grossa * [1, 0.8, 0.7][i], 0.24))
  const rachas = soPerto(caminhos, (x, y, s, escala) => { for (const r of abertas) r(x, y, s, escala) }, forma.b)
  const buraco = poligono([a, b, d, e, f, g])
  const [bx0, by0, bx1, by1] = buraco.b
  const [ux, uy] = [luz[0] / Math.hypot(...luz), luz[1] / Math.hypot(...luz)]
  const verde = musgo(9, 0.02)
  cena.partes.push(
    c.peca(forma, c.m.pedra, {
      bisel: 0,
      contorno: 0.18,
      tabua: 0,
      semente: 4,
      textura: texturaDoTerraco(c, quina(x1, y1, corte), tons, {
        beira: FORA,
        cinta: 6,
        passo: 29,
        parapeito: 14,
        bloco: 24,
        sem: 17,
        tom: 0.1,
        depois: (x, y, longe, s, escala) => {
          verde(x, y, longe, s, escala)
          rachas(x, y, s, escala)
          if (x < bx0 - 3 || y < by0 - 3 || x > bx1 + 3 || y > by1 + 3) return
          const torto = 1.6 * ruido(x * 0.24, y * 0.24)
          const fundo = -buraco.d(x, y) + torto
          if (fundo < -1.6) return
          const cobre = limitar01(fundo * escala + 0.5)
          // A beira que sobrou pega um fio de luz; dentro, a sombra vem do lado de onde a luz entra.
          s[3] += 0.16 * (1 - cobre)
          const naSombra = limitar01((5.5 + buraco.d(x + ux * 6, y + uy * 6) - torto) / 5.5)
          s[3] -= cobre * (0.2 + 0.34 * naSombra + (fundo < 1.1 ? 0.2 : 0))
        },
      }),
    }),
  )
  // O cascalho que juntou no fundo do que afundou.
  porPedrisco(c, cena, [[(bx0 + bx1) / 2, (by0 + by1) / 2, Math.min(bx1 - bx0, by1 - by0) * 0.3, 7]], tons, 71)
}

// ---------- a saliente ----------

/** A planta em ferradura: reta em cima, onde encosta na parede, e em meia-volta na frente. */
function corpoEmFerradura(topo: number, meio: number, raio: number): Forma {
  return {
    b: [-raio, topo, raio, meio + raio],
    d(x, y) {
      const fora = (y < meio ? Math.abs(x) : Math.sqrt(x * x + (y - meio) * (y - meio))) - raio
      const atras = topo - y
      return fora > atras ? fora : atras
    },
  }
}

/** A sombra comprida da ferradura: a do trecho reto e a da meia-volta. Dita em quinas, a volta custava quinze lados por pixel de chão. */
function ferraduraArrastada(giro: number, topo: number, meio: number, raio: number, alto: number): Forma {
  const reta = quinasArrastadas(giro, [[-raio, topo], [raio, topo], [raio, meio], [-raio, meio]], alto)
  const volta = discoArrastado(giro, 0, meio, raio, alto)
  const atras = reta.b[1]
  return {
    b: [Math.min(reta.b[0], volta.b[0]), atras, Math.max(reta.b[2], volta.b[2]), Math.max(reta.b[3], volta.b[3])],
    d(x, y) {
      const noReto = reta.d(x, y)
      const naVolta = volta.d(x, y)
      const fora = noReto < naVolta ? noReto : naVolta
      // A volta é um disco inteiro: na torre curta ele passaria para dentro da parede.
      return fora > atras - y ? fora : atras - y
    },
  }
}

/** A meia torre que sai do meio da parede: o telhado é uma cumeeira que acaba em meio cone. */
const saliente: MontarMovel = (c, cena) => {
  const ferro = ferroDaTorre(c)
  const tons = tonsDaRuina(c.m.pedra)
  const luz = luzNaCoisa(c.giro, 0)
  const [sai] = ESPINHO
  const topo = -c.hh
  const raio = Math.max(24, Math.min(c.hw - sai + 2, c.h - sai + 2))
  const meio = c.hh - sai + 2 - raio
  const corpo = corpoEmFerradura(topo, meio, raio)
  const planta = ferradura(meio)
  sombraDoCorpo(c, cena, corpo, (giro, alto) => ferraduraArrastada(giro, topo, meio, raio, alto))
  const reto = meio - topo
  const nosLados = Math.max(0, Math.round((reto - 6) / 28))
  const naFrente = Math.max(5, Math.round((Math.PI * raio) / 28))
  porCoroa(c, cena, ferro, [
    ...Array.from({ length: nosLados }, (_, i) => topo + ((i + 0.5) / nosLados) * reto).flatMap((y) => [{ x: raio - 2, y, ang: 0 }, { x: 2 - raio, y, ang: Math.PI }]),
    ...Array.from({ length: naFrente }, (_, i) => {
      const ang = ((i + 0.5) / naFrente) * Math.PI
      return { x: Math.cos(ang) * (raio - 2), y: meio + Math.sin(ang) * (raio - 2), ang }
    }),
  ], 140)
  cena.partes.push(c.peca(corpo, c.m.pedra, { bisel: 0, contorno: 0.16, tabua: 0, semente: 4, textura: texturaDoTerraco(c, planta, tons, { beira: raio, cinta: 7, passo: 28, parapeito: Math.min(22, raio * 0.36), bloco: 24, sem: 27, tom: 0.1 }) }))
  const telhado = raio - Math.min(22, raio * 0.3)
  cena.partes.push(c.peca(corpoEmFerradura(topo, meio, telhado + 0.5), liso(TELHA[1]), { bisel: 0, contorno: 0, semente: 8, projeta: DO_ANDAR, textura: texturaDeEscamas({ planta, luz, tons: TELHA, r: telhado, passo: 10.4, largura: 13.6, sem: 37, faltam: 0.012 }) }))
  if (reto > 8) {
    // A cumeeira: telhas de quina em fila, cada uma por cima da seguinte.
    const [ao, passo] = [-luz[0], 13]
    cena.partes.push(
      c.peca(capsula(0, topo - 6, 0, meio, 5), liso(TELHA[1]), {
        bisel: 0,
        contorno: 0.24,
        semente: 9,
        projeta: { dist: 3, forca: 0.4, suave: 1.2 },
        textura: (_u, _v, x, y, _p, s) => {
          const k = (y - meio + 1300) / passo
          const naTelha = k - Math.floor(k)
          porTom(s, TELHA, 0.5 + ao * 1.1 * (-x / 5) + (hash(Math.floor(k), 3, 4851) - 0.5) * 0.4 + (naTelha < 0.16 ? -0.9 : naTelha > 0.86 ? 0.35 : 0) + 0.3 * ruido(x * 0.4, y * 0.4), 1)
          s[5] = y < topo ? 0 : 1
        },
      }),
    )
  }
  porBico(c, cena, ferro, 0, meio, Math.min(12, raio * 0.2))
}

export const versoesDaTorreComEspinhos: VersoesDesenhadas = {
  quadrada: (c, cena) => noTamanho(c, cena, [LADO_DA_TORRE, LADO_DA_TORRE], (nova) => porQuadrada(c, nova)),
  deCanto,
  saliente,
}
