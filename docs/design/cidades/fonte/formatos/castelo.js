/** O CASTELO visto de cima, montado com as mesmas peças da cidade: panos de muro, torres de chapéu e telhados de ardósia. */
import { PALETAS } from '../cidade.js'
import { cantosDoRetangulo } from '../contas.js'

/** Raio do chão dele, no tamanho 1. */
export const RAIO_DO_CASTELO = 18
const VOLTA = Math.PI * 2
const LADOS = 8
const [ARDOSIA] = PALETAS.filter((p) => p.id === 'ardosia')

/** `{ muralha, telhados }` de um marco: entra na cena como qualquer muro e qualquer telhado. */
export function pecasDoCastelo({ x, y, giro = 0, tam = 1 }) {
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  const em = (u, v) => [x + (u * co - v * si) * tam, y + (u * si + v * co) * tam]
  const quina = (k, r) => em(Math.cos(((k + 0.5) / LADOS) * VOLTA) * r, Math.sin(((k + 0.5) / LADOS) * VOLTA) * r)
  const torre = ([tx, ty], raio, alto) => ({ x: tx, y: ty, raio: raio * tam, chapeu: true, alto })
  const volta = Array.from({ length: LADOS + 1 }, (_, k) => quina(k % LADOS, 14.6))
  const [px, py] = em(14.6 * Math.cos(VOLTA / LADOS / 2), 0)
  const telhado = (u, v, w, d, pintura, tom) => ({ cantos: cantosDoRetangulo(...em(u, v), giro, w * tam, d * tam), pintura, telha: ARDOSIA.tons[tom][0], cor: ARDOSIA.tons[tom][1] })
  // A frente é o lado do portão, onde fica o pátio.
  return {
    muralha: {
      linhas: [volta], largura: 2.6 * tam,
      torres: [
        ...Array.from({ length: LADOS }, (_, k) => torre(quina(k, 14.6), 2.3, 4)),
        ...[[-9.4, -6.6], [-9.4, 6.6], [0.6, -6.6], [0.6, 6.6]].map(([u, v]) => torre(em(u, v), 1.55, 6)),
        torre(em(-4.4, 0), 3.7, 8),
      ],
      portoes: [{ x: px, y: py, vao: 4 * tam, giro: giro + Math.PI / 2 }],
    },
    telhados: [telhado(-4.4, 0, 9.6, 13, 3, 0), telhado(5.4, -8.2, 8, 4.2, 0, 1), telhado(5.4, 8.2, 8, 4.2, 0, 1)],
  }
}
