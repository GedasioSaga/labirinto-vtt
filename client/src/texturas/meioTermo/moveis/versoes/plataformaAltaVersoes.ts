/**
 * As VERSÕES da PLATAFORMA EM ANEL, MUITO ACIMA DO CHÃO (22/12/2026, item 16 do goal): a cheia, a de quatro bocas e a de
 * trecho caído. A versão de partida (com o furo e duas bocas) é o `montarPlataformaAlta` de `../plataformaAlta.ts`.
 *
 * No trecho caído, o piso foi embora de dentro para fora e a mureta ficou de pé sozinha, como um arco: sobra um palmo de pedra
 * para passar de lado. O buraco segue as juntas das lajes, em degraus, que é como um piso de lajes cai; redondo, ele lia
 * como mordida.
 */
import { hash } from '../../../ruido'
import { ruido } from '../motor'
import { poligono, type Forma, type Ponto } from '../formas'
import { bloco, porPedraCaida, porPedrisco, tonsDaRuina } from '../apoioDaRuinaDePedra'
import { naTela } from '../pilhaDeFatias'
import { desenharNaTela, LUZ_X, LUZ_Y, rachar } from '../apoioDasPlataformasRedondas'
import { fazerVazio, furoRedondo, levantarAlta, medalhaoDaAlta, plantaDaAlta, RAIO_DA_ALTA, type PlantaDaAlta } from '../plataformaAlta'
import type { VersoesDesenhadas } from '.'

/** O contorno do que caiu, na de oito casas (px a partir do meio): em cima à direita, de junta em junta. */
const CAIU: readonly Ponto[] = [[8, -30], [26, -92], [30, -121], [57, -115], [54, -139], [59, -170], [86, -166], [92, -240], [240, -240], [240, -88], [170, -84], [173, -58], [140, -54], [114, -58], [118, -30], [88, -24]]
/** Quanto do piso ficou agarrado na mureta (px). */
const SOBROU = 13
/** As rachas que saem da quebra para o piso que ficou. */
const RACHAS: readonly (readonly Ponto[])[] = [
  [[30, -121], [12, -131], [2, -150], [-14, -156]],
  [[55, -150], [38, -162], [34, -181], [20, -190]],
  [[170, -66], [178, -47], [172, -30], [184, -14]],
  [[117, -36], [131, -20], [128, -4], [143, 9]],
]
/** Os pedaços de laje soltos na beira: onde (px), o giro e os meios lados. */
const SOLTOS: readonly (readonly [number, number, number, number, number])[] = [
  [38, -141, 0.5, 9, 6.6],
  [150, -40, -0.3, 8.6, 6.4],
  [22, -112, 1.1, 5.6, 4.2],
  [176, -34, 0.9, 5, 3.9],
]

/** Um ponto escrito na de oito casas, no tamanho e no giro desta. */
function noTamanhoDela(q: PlantaDaAlta, [x, y]: Ponto): Ponto {
  const [tx, ty] = naTela(x, y, q.quartos)
  const k = q.R / RAIO_DA_ALTA
  return [tx * k * q.ex, ty * k * q.ey]
}

/** O furo do meio aberto até o que caiu. */
function furoComQueda(q: PlantaDaAlta): Forma {
  const redondo = furoRedondo(q)
  const queda = poligono(CAIU.map((p) => noTamanhoDela(q, p)))
  const limite = q.R - q.mureta - SOBROU * q.k
  const longe = limite * Math.max(q.ex, q.ey)
  const [x0, y0, x1, y1] = queda.b
  return {
    b: [-longe, -longe, longe, longe],
    d(x, y) {
      const doFuro = redondo.d(x, y)
      if (doFuro < -8 || x < x0 - 12 || x > x1 + 12 || y < y0 - 12 || y > y1 + 12) return doFuro
      const torto = 3.4 * ruido(x * 0.12 + 5, y * 0.12) + 1.8 * ruido(x * 0.36, y * 0.36 + 9)
      return Math.min(doFuro, Math.max(queda.d(x, y) + torto, Math.sqrt((x / q.ex) ** 2 + (y / q.ey) ** 2) - limite + 1.6 * torto))
    },
  }
}

export const versoesDaPlataformaAlta: VersoesDesenhadas = {
  cheia: (c, cena) =>
    desenharNaTela(c, cena, (t, tela, quartos) => {
      const q = plantaDaAlta(t, quartos, { furo: false, bocas: [0, 2], sem: 164 })
      levantarAlta(t, tela, q, { medalhao: medalhaoDaAlta(t, q) })
    }),
  quatroBocas: (c, cena) =>
    desenharNaTela(c, cena, (t, tela, quartos) => {
      const q = plantaDaAlta(t, quartos, { furo: true, bocas: [0, 1, 2, 3], sem: 271 })
      levantarAlta(t, tela, q, { vazio: fazerVazio(furoRedondo(q)) })
    }),
  trechoCaido: (c, cena) =>
    desenharNaTela(c, cena, (t, tela, quartos) => {
      const q = plantaDaAlta(t, quartos, { furo: true, bocas: [0, 2], sem: 388 })
      const tons = tonsDaRuina(t.m.pedra)
      const meio = noTamanhoDela(q, [1, -1])
      const rumo = Math.atan2(meio[1], meio[0])
      // Duas pedras da mureta foram junto, bem em cima da queda.
      const { juntas } = q.anel
      const n = juntas.length - 1
      const primeira = juntas.findIndex((a, i) => i < n && Math.cos(rumo - (a + juntas[i + 1]) / 2) > Math.cos((juntas[i + 1] - a) * 0.75))
      const riscos = [rachar(RACHAS.map((r) => ({ pontos: r.map((p) => noTamanhoDela(q, p)), m: 0.8, labio: 0.18 })), [LUZ_X, LUZ_Y], tons)]
      levantarAlta(t, tela, q, { vazio: fazerVazio(furoComQueda(q)), semPedra: new Set([primeira, (primeira + 1) % n]), riscos })
      const soltos = SOLTOS.map(([x, y, ang, a, b], i) => {
        const [px, py] = noTamanhoDela(q, [x, y])
        return { x: q.cx + px, y: q.cy + py, ang: ang + (quartos * Math.PI) / 2, a: a * q.k, b: b * q.k, sem: 510 + i * 9 }
      })
      porPedrisco(t, tela, soltos.map((p) => [p.x, p.y, 13 * q.k, 5] as const), tons, 530)
      for (const p of soltos) porPedraCaida(t, tela, { ...p, pontos: bloco(p.a, p.b, p.sem, 1.4), tons, mat: t.m.pedra, alto: 5.5 * q.k, tom: 0.98 + 0.1 * hash(p.sem, 1, 5021), chanfro: 1.7, canto: 1.1, roida: 0.7, projeta: { dist: 3, forca: 0.42, suave: 1.4 } })
    }),
}
