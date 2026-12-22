/**
 * As VERSÕES do livro aberto (22/12/2026, item 16 do goal): a 1ª, de texto, é o desenho de `../livroAberto.ts`.
 *
 * - MAPA: a página da direita é um mapa pequeno (o mar esverdeado, a costa em marrom, a rota e o X); a da esquerda,
 *   a legenda dele.
 * - GRIMÓRIO: pergaminho escurecido, capa preta de cantos de latão, um círculo de invocação grande na direita e três
 *   sinais com notas na esquerda. A estrela é a de sete pontas do círculo mágico da casa (a de cinco e a de seis são
 *   símbolos de verdade e ficam de fora).
 * - ÓCULOS: o de texto com uns óculos de aro de latão largados na página, dobrados, com o brilho nas lentes e a
 *   sombra do aro.
 */
import { misturar, type Rgb } from '../../../ruido'
import { cadeia, elipse, menos, poligono, type Ponto } from '../formas'
import { ruido, type Cena, type MaterialDaPeca } from '../motor'
import type { ContextoDoMovel } from '../contexto'
import { distanciaAoTraco, ESCURO_DO_PAPEL, noTamanho, risco, tingir, traco, VERMELHO_DA_FITA, type Risco } from '../apoioDosLivrosEPapeis'
import { capaDoMaterial } from '../pilhaDeLivros'
import { capitular, livroAbertoNaMesa, paginaDeTexto, paginasDeTexto, PEGADA_DO_LIVRO } from '../livroAberto'
import { COSTA, MAR, rota } from '../mapaAberto'
import type { VersoesDesenhadas } from '.'

const LATAO: MaterialDaPeca = { classe: 'metal', rgb: [0xa8, 0x88, 0x4c] }

// ---------- o mapa pequeno ----------

const TERRA: Rgb = [0xdc, 0xc8, 0x98]

/** O mapa na página da direita: a baía, a ilha, a rota pontilhada e o X. */
const mapaNaPagina: Risco = (px, py, s, escala) => {
  if (px < 2.4 || px > 10.6 || Math.abs(py) > 7.2) return
  const [x, y] = [px - 6.5, py]
  // A terra ocupa a esquerda, com um cabo no meio; o mar, a direita, com uma ilha embaixo.
  const costa = x + 0.4 - 1.9 * Math.exp(-(((y + 1.4) / 2.6) ** 2)) + 0.6 * Math.sin(y * 1.1 + 0.6) + ruido(px * 0.8, py * 0.8) * 1.3
  const ilha = 1.5 + 0.3 * Math.sin(3 * Math.atan2(y - 4, x - 2)) - Math.hypot((x - 2) * 0.85, y - 4)
  const agua = Math.min(costa, -ilha)
  tingir(s, agua > 0 ? MAR : TERRA, 0.85)
  if (agua > 0 && agua < 1.6) tingir(s, misturar(MAR, COSTA, 0.35), 0.3 * (1 - agua / 1.6))
  tingir(s, COSTA, 0.9 * traco(agua, 0.4, escala))
}

const ROTA_NA_PAGINA = rota([[3.6, 6], [4.6, 3.8], [4, 1.6], [5, 0], [6, -2]], 0.78)
const MOLDURA_DO_MAPA = risco([[2.4, -7.2], [10.6, -7.2], [10.6, 7.2], [2.4, 7.2]], 0.34, COSTA, 0.85, true)

// ---------- o grimório ----------

const PERGAMINHO: Rgb = [0xdc, 0xcb, 0xa2]
const PERGAMINHO_FUNDO: Rgb = [0xb8, 0xa0, 0x74]
const TINTA_ESCURA: Rgb = [0x4a, 0x38, 0x40]
const TINTA_DE_SANGUE: Rgb = [0x94, 0x3c, 0x38]
const COURO_PRETO: Rgb = [0x4a, 0x40, 0x48]
const PONTAS = 7

/** O círculo de invocação: três voltas, a estrela de sete pontas e os sinais entre as voltas de fora. */
function circulo(cx: number, cy: number, r: number): Risco {
  const ponta = (i: number): Ponto => {
    const a = ((i * 2) / PONTAS) * Math.PI * 2 - Math.PI / 2
    return [cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7]
  }
  const estrela = Array.from({ length: PONTAS }, (_, i) => ponta(i))
  return (px, py, s, escala) => {
    const longe = Math.hypot(px - cx, py - cy)
    if (longe > r + 1) return
    const anel = Math.max(traco(longe - r, 0.38, escala), traco(longe - r * 0.74, 0.3, escala), traco(longe - r * 0.2, 0.32, escala))
    tingir(s, TINTA_ESCURA, 0.88 * anel)
    if (longe > r * 0.76 && longe < r * 0.98) {
      const a = (Math.atan2(py - cy, px - cx) / (Math.PI * 2)) * 14
      if (Math.abs(a - Math.floor(a) - 0.5) < 0.22) tingir(s, TINTA_ESCURA, 0.7 * traco(longe - r * 0.87, r * 0.07, escala))
    }
    if (longe < r * 0.76) tingir(s, TINTA_DE_SANGUE, 0.9 * traco(distanciaAoTraco(px, py, estrela, true), 0.32, escala))
  }
}

/** Um sinal inventado pequeno (volta, haste e ponto) no começo de cada nota. */
function sinal(cx: number, cy: number, tipo: number): Risco {
  return (px, py, s, escala) => {
    const [x, y] = [px - cx, py - cy]
    if (Math.hypot(x, y) > 2.4) return
    const volta = traco(Math.hypot(x, y) - 1.35, 0.32, escala)
    const haste = tipo === 0 ? traco(Math.abs(x) < 1.9 ? y : 9, 0.28, escala) : tipo === 1 ? traco(Math.abs(y) < 1.9 ? x : 9, 0.28, escala) : traco(Math.hypot(x, y), 0.5, escala)
    tingir(s, TINTA_DE_SANGUE, 0.88 * Math.max(volta, haste))
  }
}

/** As cantoneiras de latão da capa. */
function cantoneiras(c: ContextoDoMovel, cena: Cena): void {
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const [x, y] = [sx * 13.6, sy * 9.9]
    cena.partes.push(c.peca(poligono([[x, y], [x - sx * 3.6, y], [x - sx * 2.9, y - sy * 1.1], [x - sx * 1.1, y - sy * 2.9], [x, y - sy * 3.6]]), LATAO, { bisel: 0.5, contorno: 0.24, metal: 0.24, semente: 9571, projeta: { dist: 0.5, forca: 0.3, suave: 0.4 } }))
  }
}

// ---------- os óculos ----------

/** Meia distância entre as lentes e o raio delas, no eixo do aro (px). */
const ENTRE_LENTES = 3.45
const LENTE = 2.6

/**
 * Os óculos de aro redondo dobrados na página: as duas lentes com o risco de brilho e a ponte; as hastes passam por
 * trás das lentes, de dobradiça a dobradiça, apagadas pelo vidro. Haste aberta para fora, vista de cima, virava arame.
 */
function oculos(c: ContextoDoMovel, cena: Cena, x: number, y: number, ang: number): void {
  const P = c.peca
  const L = cena.partes
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const em = (px: number, py: number): Ponto => [x + px * co - py * si, y + px * si + py * co]
  const sombra = { dist: 1.2, forca: 0.42, suave: 0.55 }
  const aro = { bisel: 0.4, contorno: 0.2, metal: 0.24, tom: 0.84 }
  const longe = ENTRE_LENTES + LENTE + 0.3
  L.push(P(cadeia([em(-longe, -0.6), em(-longe + 1.4, 1), em(2, 1.5), em(4.4, 1.9)], 0.3), LATAO, { ...aro, tom: 0.7, semente: 9581, projeta: { dist: 0.6, forca: 0.3, suave: 0.4 } }))
  L.push(P(cadeia([em(longe, -0.6), em(longe - 1.4, 0.2), em(-2, 0.5), em(-4.4, 0.7)], 0.3), LATAO, { ...aro, tom: 0.76, semente: 9582, projeta: { dist: 0.6, forca: 0.3, suave: 0.4 } }))
  for (const lado of [-1, 1]) {
    const [cx, cy] = em(lado * ENTRE_LENTES, 0)
    L.push(P(elipse(cx, cy, LENTE, LENTE), { classe: 'liso', rgb: [0xc6, 0xd6, 0xd6] }, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.42, semente: 9583 }))
    L.push(P(menos(elipse(cx - 0.2, cy - 0.2, LENTE * 0.72, LENTE * 0.72), elipse(cx + 0.45, cy + 0.45, LENTE * 0.74, LENTE * 0.74)), { classe: 'liso', rgb: [0xf0, 0xf0, 0xe8] }, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.9, suave: 0.4, semente: 9584 }))
    L.push(P(menos(elipse(cx, cy, LENTE + 0.35, LENTE + 0.35), elipse(cx, cy, LENTE - 0.35, LENTE - 0.35)), LATAO, { ...aro, semente: 9585 + lado, projeta: sombra }))
    L.push(P(elipse(...em(lado * longe, -0.6), 0.62, 0.62), LATAO, { ...aro, semente: 9590 + lado, projeta: sombra }))
  }
  L.push(P(cadeia([em(-0.95, -0.5), em(0, -1.1), em(0.95, -0.5)], 0.42), LATAO, { ...aro, semente: 9588, projeta: sombra }))
}

// ---------- as três ----------

export const versoesDoLivroAberto: VersoesDesenhadas = {
  mapa: (c, movel) => {
    noTamanho(c, movel, PEGADA_DO_LIVRO, (cena) => {
      cena.corDoPiso = ESCURO_DO_PAPEL
      livroAbertoNaMesa(c, cena, {
        capa: capaDoMaterial(c.m.capa),
        fita: VERMELHO_DA_FITA,
        riscos: [paginaDeTexto(-1, -6.4, 7, 9551, 0.5), capitular(-8.9, -5.5, [0x5c, 0x7c, 0x84]), mapaNaPagina, ROTA_NA_PAGINA, MOLDURA_DO_MAPA],
        sem: 9551,
      })
    })
  },
  grimorio: (c, movel) => {
    noTamanho(c, movel, PEGADA_DO_LIVRO, (cena) => {
      cena.corDoPiso = ESCURO_DO_PAPEL
      const notas = [-5.2, 0, 5.2].flatMap((y, i): Risco[] => [
        sinal(-8.6, y, i),
        risco([[-5.8, y - 1], [-2.6, y - 1.1]], 0.4, TINTA_ESCURA, 0.7),
        risco([[-5.8, y + 1], [-3.4 - i * 0.4, y + 0.9]], 0.4, TINTA_ESCURA, 0.7),
      ])
      livroAbertoNaMesa(c, cena, {
        capa: misturar(COURO_PRETO, capaDoMaterial(c.m.capa), 0.4),
        pagina: PERGAMINHO,
        paginaFunda: PERGAMINHO_FUNDO,
        fita: [0x6c, 0x52, 0x7c],
        riscos: [...notas, circulo(6.5, 0, 4.9)],
        sem: 9561,
      })
      cantoneiras(c, cena)
    })
  },
  oculos: (c, movel) => {
    noTamanho(c, movel, PEGADA_DO_LIVRO, (cena) => {
      cena.corDoPiso = ESCURO_DO_PAPEL
      livroAbertoNaMesa(c, cena, { capa: capaDoMaterial(c.m.capa), riscos: paginasDeTexto(9591), sem: 9591 })
      oculos(c, cena, 5, 3, -0.3)
    })
  },
}
