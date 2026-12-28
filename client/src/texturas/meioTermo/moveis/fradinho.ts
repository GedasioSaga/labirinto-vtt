/**
 * FRADINHO visto de cima (lote M3 da Cidade viva, 28/12/2026): o poste baixo que impede o carro de subir na calçada, de ferro, com
 * a cabeça redonda, a cinta clara que reflete e o pé parafusado. Como lê de longe: um botão de cor com um aro claro.
 *
 * Material: `pintura`. O de concreto, o amassado e a fileira de quatro moram em `versoes/fradinhoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { ACO, comObra, entre, tinta, type Obra } from './apoioDaLoja'
import { G, type MontarMovel } from './contexto'
import { elipse, type Ponto } from './formas'
import type { MaterialDaPeca } from './motor'

export const PEGADA_DO_FRADINHO: Ponto = [0.2 * G, 0.2 * G]
export const CINTA: Rgb = [0xe2, 0xdc, 0xc6]
export const ALTO_DO_FRADINHO = 36

/** O fradinho de ferro com o meio em `o`; `pende` = quanto ele tomba para o lado, em px por px de altura. */
export function porFradinho(o: Obra, pintura: MaterialDaPeca, pende = 0, semente = 1): void {
  o.sombra(elipse(0, 0, 6, 6), ALTO_DO_FRADINHO)
  o.bloco(elipse(0, 0, 10, 10), 0, 2.4, ACO, semente, { bisel: 1.1, pincel: (x, y, s, _z, topo) => { if (topo && Math.hypot(Math.abs(x) - 5.8, Math.abs(y) - 5.8) < 1.1) s[3] -= 0.3 } })
  const partes = pende === 0 ? 1 : 8
  for (let i = 0; i < partes; i += 1) {
    const [z0, z1] = [2.4 + (i * (ALTO_DO_FRADINHO - 10)) / partes, 2.4 + ((i + 1) * (ALTO_DO_FRADINHO - 10)) / partes]
    o.bloco(elipse(pende * z0, 0, 6, 6), z0, z1, pintura, semente + 1, { contorno: 0, bisel: 0, pincel: (_x, _y, s, z) => { if (entre(z, 17, 22)) tinta(s, CINTA) } })
  }
  // A cabeça: a boleada sobe apertando, com o aro claro que se vê de cima.
  const topo = pende * ALTO_DO_FRADINHO
  for (const [i, r] of [7.6, 7.8, 7.2, 6, 4.2].entries()) {
    const z = ALTO_DO_FRADINHO - 8 + i * 2
    o.bloco(elipse(topo, 0, r, r), z, z + 2, pintura, semente + 2, { bisel: i === 4 ? 2.6 : 0.6, contorno: i === 1 ? 0.34 : i === 0 ? 0.3 : 0, pincel: (_x, _y, s) => { if (i === 2) tinta(s, CINTA) } })
  }
}

export const montarFradinho: MontarMovel = (c, cena) => comObra(c, cena, PEGADA_DO_FRADINHO, (o) => porFradinho(o, c.m.pintura))
