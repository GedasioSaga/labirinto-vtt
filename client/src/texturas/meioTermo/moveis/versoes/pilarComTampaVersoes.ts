/**
 * As VERSÕES do PILAR DE TAMPA LISA (22/12/2026, item 16 do goal): a tampa em pirâmide, a do segundo quadrado riscado, as
 * quatro pedras no lugar da tampa, a da quina roída e a com neve. A versão de partida (a lisa) é o `montarPilarComTampa`
 * de `../pilarComTampa.ts`. Todas têm o mesmo colarinho e a mesma sombra: trocadas na mesma parede, leem como irmãs.
 *
 * O gasto muda de lugar em cada uma: a mesma lasca na mesma beira, em pilar atrás de pilar, denuncia o carimbo.
 */
import { luzNaCoisa } from '../apoioDosLivrosEPapeis'
import { mancha } from '../apoioDosCaixotes'
import { ruido, type Cena } from '../motor'
import { caixa, type Ponto } from '../formas'
import type { ContextoDoMovel } from '../contexto'
import { bloco, porNeveNaPedra, porPedraCaida, porPedraTalhada, porPedrisco, porTom, racha, tomDoPlano } from '../apoioDaRuinaDePedra'
import { lascasDoFilete, naTampa, porPilar, porTampa, RUMO, type Tampa } from '../pilarComTampa'
import type { VersoesDesenhadas } from '.'

// ---------- a pirâmide de quatro faces ----------

/** Onde a pirâmide começa, em fração da tampa, e quanto ela sobe por px. */
const PE_DA_PIRAMIDE = 0.76
const SUBIDA = 0.4
/** A ponta gasta (px) e o fio da aresta (meia largura, px). */
const PONTA_GASTA = 1.5
const FIO_DA_ARESTA = 0.55

/** As quatro faces que sobem até a ponta: cada uma com o tom do lado para onde olha, e a aresta viva entre elas. */
function porPiramide(c: ContextoDoMovel, cena: Cena, t: Tampa): void {
  const [a, b] = [t.a * PE_DA_PIRAMIDE, t.b * PE_DA_PIRAMIDE]
  const luz = luzNaCoisa(c.giro, 0)
  const [direita, esquerda, baixo, cima] = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([gx, gy]) => tomDoPlano(luz, gx * SUBIDA, gy * SUBIDA))
  const riscada = racha(naTampa(t, [[-0.74, 0.3], [-0.5, 0.2], [-0.42, 0.34], [-0.2, 0.22]]), luz, t.tons, 0.42 * t.k)
  cena.partes.push(
    c.peca(caixa(-a, -b, a, b, 0.6), c.m.pedra, {
      tabua: 0,
      bisel: 0,
      contorno: 0.1,
      semente: 21,
      projeta: { dist: 1.1, forca: 0.3, suave: 0.8 },
      textura: (_u, _v, x, y, _p, s, escala) => {
        const wx = x + 0.8 * ruido(x * 0.2 + 3, y * 0.2) + 0.5
        const wy = y + 0.8 * ruido(x * 0.2, y * 0.2 + 9) - 0.3
        const [ex, ey] = [Math.abs(wx) / a, Math.abs(wy) / b]
        const deLado = wx > 0 ? direita : esquerda
        const dePe = wy > 0 ? baixo : cima
        const daAresta = (ex - ey) * Math.min(a, b) * 0.707
        const k = Math.max(0, Math.min(1, daAresta * escala + 0.5))
        const tom = dePe + (deLado - dePe) * k
        // O alto pega mais luz que o pé: a face não é chapada.
        const alto = 1 - Math.max(ex, ey)
        porTom(s, t.tons, tom + 0.24 * (alto - 0.4) + 0.4 * ruido(x * 0.1 + 5, y * 0.1), 1)
        s[3] = 0.05 * ruido(x * 0.5, y * 0.5)
        const fio = 1 - Math.abs(daAresta) / FIO_DA_ARESTA
        if (fio > 0) s[3] += 0.1 * fio * (0.55 + ruido(x * 0.4 + 7, y * 0.4))
        const daPonta = Math.hypot(wx, wy)
        if (daPonta < PONTA_GASTA * t.k) s[3] += 0.1 * (1 - daPonta / (PONTA_GASTA * t.k))
        riscada(x, y, s, escala)
      },
    }),
  )
}

// ---------- o segundo quadrado ----------

/** O sulco do segundo quadrado, em fração da tampa. */
const SEGUNDO_QUADRADO = 0.6
const EM_VOLTA: readonly Ponto[] = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]]

// ---------- as quatro pedras ----------

/** Onde as duas juntas se cruzam (fração da tampa), a meia junta (px) e o tom de cada pedra. */
const CRUZ: Ponto = [0.12, -0.1]
const MEIA_JUNTA = 0.5
const TOM_DAS_QUATRO: readonly number[] = [1.03, 0.94, 0.97, 1.05]

// ---------- a quina roída ----------

/** O contorno da tampa sem a quina de cima à direita, em fração da tampa, e os lados em que a pedra partiu. */
const SEM_A_QUINA: readonly Ponto[] = [[-1, -1], [0.08, -1], [0.16, -0.66], [0.36, -0.56], [0.4, -0.2], [0.66, -0.12], [0.76, 0.12], [1, 0.2], [1, 1], [-1, 1]]
const PARTIDOS: readonly number[] = [1, 2, 3, 4, 5, 6]

export const versoesDoPilarComTampa: VersoesDesenhadas = {
  piramide: (c, cena) => {
    const t = porPilar(c, cena)
    porTampa(c, cena, t, { sem: 14, riscos: [], lascas: lascasDoFilete(t, [[-0.3, -1, RUMO.cima, 4.6, 3.6], [1, 0.4, RUMO.direita, 4, 3.2], [-0.94, 0.94, (Math.PI * 3) / 4, 6, 4.4]]) })
    porPiramide(c, cena, t)
  },
  segundoQuadrado: (c, cena) => {
    const t = porPilar(c, cena)
    const luz = luzNaCoisa(c.giro, 0)
    porTampa(c, cena, t, {
      sem: 17,
      lascas: lascasDoFilete(t, [[-0.94, -0.94, (-Math.PI * 3) / 4, 6.4, 4.4], [0.5, 1, RUMO.baixo, 4.4, 3.2], [1, 0.1, RUMO.direita, 3, 2.4]]),
      riscos: [
        racha(naTampa(t, EM_VOLTA.map(([x, y]): Ponto => [x * SEGUNDO_QUADRADO, y * SEGUNDO_QUADRADO])), luz, t.tons, 0.95 * t.k, 0.2),
        racha(naTampa(t, [[0.98, -0.5], [0.76, -0.42], [0.62, -0.5], [0.4, -0.36]]), luz, t.tons, 0.42 * t.k),
      ],
    })
  },
  quatroPedras: (c, cena) => {
    const t = porPilar(c, cena)
    const [cx, cy] = [CRUZ[0] * t.a, CRUZ[1] * t.b]
    const m = MEIA_JUNTA * t.k
    const pedras: readonly (readonly [number, number, number, number])[] = [[-t.a, -t.b, cx - m, cy - m], [cx + m, -t.b, t.a, cy - m * 0.4], [-t.a, cy + m, cx - m * 0.4, t.b], [cx + m, cy + m, t.a, t.b]]
    pedras.forEach(([x0, y0, x1, y1], i) => {
      const [a, b] = [(x1 - x0) / 2, (y1 - y0) / 2]
      const doCanto: readonly Ponto[] = [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]
      const [qx, qy] = doCanto[i]
      porPedraTalhada(c, cena, {
        x: (x0 + x1) / 2,
        y: (y0 + y1) / 2,
        ang: 0,
        pontos: bloco(a, b, 31 + i, 0.55),
        tons: t.tons,
        mat: c.m.pedra,
        sem: 31 + i,
        tom: TOM_DAS_QUATRO[i],
        chanfro: 2.1 * t.k,
        canto: 1.5 * t.k,
        roida: 0.7,
        // Só a pedra da direita perdeu o canto de fora: nas quatro, a tampa virava uma flor.
        lascas: i === 1 ? [{ x: qx * a, y: qy * b, rumo: RUMO.deCimaADireita, meia: 4.6 * t.k, fundo: 3.6 * t.k }] : i === 2 ? [{ x: -0.1 * a, y: b, rumo: RUMO.baixo, meia: 3.4 * t.k, fundo: 2.6 * t.k }] : [],
        riscos: i === 0 ? [racha([[-0.98 * a, 0.1 * b], [-0.5 * a, -0.06 * b], [-0.3 * a, 0.16 * b], [0.1 * a, 0]], luzNaCoisa(c.giro, 0), t.tons, 0.42 * t.k)] : [],
        projeta: { dist: 1.4 * t.k, forca: 0.45, suave: 0.9 },
      })
    })
  },
  quinaRoida: (c, cena) => {
    const t = porPilar(c, cena)
    porTampa(c, cena, t, {
      sem: 23,
      pontos: naTampa(t, SEM_A_QUINA),
      partidos: PARTIDOS,
      larguraDaQuebra: 3.4 * t.k,
      canto: 0.7,
      lascas: lascasDoFilete(t, [[-1, -0.3, RUMO.esquerda, 3.6, 3], [-0.2, 1, RUMO.baixo, 4, 3]]),
      riscos: [racha(naTampa(t, [[0.36, -0.36], [0.16, -0.16], [0.18, 0.1], [-0.08, 0.3]]), luzNaCoisa(c.giro, 0), t.tons, 0.55 * t.k)],
      projeta: { dist: 3 * t.k, forca: 0.5, suave: 1.4 },
    })
    // O que caiu dela ficou no degrau de baixo.
    const caida = { tons: t.tons, mat: c.m.pedra, chanfro: 1.1 * t.k, canto: 0.5, roida: 0.3 }
    porPedraCaida(c, cena, { ...caida, x: 0.72 * t.a, y: -0.56 * t.b, ang: 0.5, pontos: bloco(4 * t.k, 2.8 * t.k, 41, 0.8), sem: 41, alto: 4 * t.k })
    porPedrisco(c, cena, [[0.62 * t.a, -0.26 * t.b, 3.4 * t.k, 3], [0.5 * t.a, -0.82 * t.b, 3 * t.k, 3]], t.tons, 43)
  },
  comNeve: (c, cena) => {
    const t = porPilar(c, cena)
    porTampa(c, cena, t, { sem: 27, riscos: [], lascas: lascasDoFilete(t, [[0.94, 0.94, RUMO.deBaixoADireita, 6.4, 4.4], [-1, 0.74, RUMO.esquerda, 3.4, 2.8]]) })
    porNeveNaPedra(c, cena, mancha(naTampa(t, NEVE_DA_TAMPA)), 2.4 * t.k, 51)
    porNeveNaPedra(c, cena, mancha(naTampa(t, NEVE_NO_CANTO)), 1.4 * t.k, 57)
  },
}

/** A neve assentada: encosta no filete de cima e da esquerda e deixa o canto de baixo à vista. Escorrida, lia como cobertura de bolo. */
const NEVE_DA_TAMPA: readonly Ponto[] = [
  [-0.9, -0.92], [-0.5, -1.0], [-0.05, -0.93], [0.42, -0.99], [0.78, -0.9], [0.9, -0.62], [0.8, -0.3], [0.86, 0.02], [0.7, 0.24], [0.5, 0.26],
  [0.38, 0.46], [0.1, 0.56], [-0.12, 0.72], [-0.44, 0.8], [-0.72, 0.7], [-0.92, 0.74], [-1.0, 0.4], [-0.93, 0.02], [-1.0, -0.36], [-0.94, -0.7],
]
/** O que o vento juntou do outro lado, rente ao filete da direita. */
const NEVE_NO_CANTO: readonly Ponto[] = [[0.5, 0.78], [0.62, 0.62], [0.8, 0.58], [0.9, 0.66], [0.88, 0.84], [0.7, 0.9]]
