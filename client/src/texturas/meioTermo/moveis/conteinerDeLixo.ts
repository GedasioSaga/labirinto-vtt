/**
 * CONTÊINER DE LIXO visto de cima (lote M3 da Cidade viva, 28/12/2026): o de mil litros da rua, de corpo cinza com nervuras, as
 * duas tampas de cor com a dobradiça atrás e as rodinhas nos cantos. Como lê de longe: duas tampas grandes de cor lado a lado.
 *
 * Até esta data era a versão `conteiner` da Lixeira de rua, que continua abrindo em mapa salvo. Barra a passagem de fábrica.
 * Material: `pintura`, as tampas. Cheio, tombado e a fileira moram em `versoes/conteinerDeLixoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { GRAFITE } from './apoioDaDelegacia'
import { PRETO_FOSCO } from './apoioDaPericia'
import { ACO, comObra, entre, naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { G, type MontarMovel } from './contexto'
import { caixa, capsula, elipse, uniao, type Ponto } from './formas'
import type { MaterialDaPeca } from './motor'

export const PEGADA_DO_CONTEINER: Ponto = [0.7 * G, 0.55 * G]
export const CORPO_DO_CONTEINER: Rgb = [0x72, 0x7a, 0x78]
export const ALTO_DO_CONTEINER = 38
const [MX, MY] = [35.6, 27]

/** O corpo de plástico, com as rodinhas, as nervuras e a faixa que reflete. */
export function porCorpoDoConteiner(o: Obra): void {
  const corpo = caixa(-MX + 1.6, -MY + 1.6, MX - 1.6, MY - 1.6, 4)
  o.sombra(corpo, ALTO_DO_CONTEINER)
  for (const x of [-29, 29]) for (const y of [-21, 22.6]) o.bloco(caixa(x - 3, y - 4, x + 3, y + 4, 1.4), 0, 7, PRETO_FOSCO, 1)
  o.bloco(corpo, 5, ALTO_DO_CONTEINER - 4, CORPO_DO_CONTEINER, 2, {
    pincel: (x, _y, s, z, topo) => {
      if (topo) return
      if (entre(z, 24, 27) && Math.abs(x) > 18) tinta(s, naRepeticao(x + z, 6) < 3 ? [0xd8, 0xd2, 0xc0] : [0xb0, 0x62, 0x54])
      else s[3] += naRepeticao(x + 5.5, 11) < 1.6 ? -0.16 : naRepeticao(x + 5.5, 11) < 3 ? 0.08 : 0
    },
  })
  // A beira grossa e as duas alças dos lados, por onde o caminhão pega.
  o.bloco(caixa(-MX, -MY, MX, MY, 4.6), ALTO_DO_CONTEINER - 4, ALTO_DO_CONTEINER, CORPO_DO_CONTEINER, 3, { bisel: 1.4 })
  for (const x of [-37, 37]) o.bloco(uniao(capsula(x, -7, x, 7, 1.7), elipse(x, 0, 2, 2)), ALTO_DO_CONTEINER - 8, ALTO_DO_CONTEINER - 3, ACO, 4)
}

/** Uma das tampas, de `x0` a `x1`, com o arco das nervuras e a alça. */
export function porTampa(o: Obra, pintura: MaterialDaPeca, x0: number, x1: number, semente: number): void {
  const meio = (x0 + x1) / 2
  for (const [i, dentro] of [0, 1.4, 3.6].entries()) {
    const z = ALTO_DO_CONTEINER + i * 2
    o.bloco(caixa(x0 + dentro * 0.4, -MY + 0.6 + dentro, x1 - dentro * 0.4, MY - 0.4 - dentro, 3), z, z + 2, pintura, semente, {
      camada: 2,
      bisel: i === 2 ? 2 : 0.5,
      contorno: i === 0 ? 0.36 : 0.08,
      pincel: (x, y, s, _z, topo) => { if (i === 2 && topo && Math.abs(y) < MY - 8) { const v = naRepeticao(x - meio + 4.4, 8.8); s[3] += v < 1.2 ? -0.16 : v < 2.4 ? 0.12 : 0 } },
    })
  }
  o.bloco(capsula(meio - 7, MY - 1.4, meio + 7, MY - 1.4, 1.4), ALTO_DO_CONTEINER + 1, ALTO_DO_CONTEINER + 4, GRAFITE, semente + 1, { camada: 3 })
  for (const x of [meio - 9, meio + 9]) o.bloco(caixa(x - 2, -MY - 1.4, x + 2, -MY + 2.6, 0.6), ALTO_DO_CONTEINER, ALTO_DO_CONTEINER + 4, GRAFITE, semente + 2, { camada: 3 })
}

export function porConteinerFechado(o: Obra, pintura: MaterialDaPeca): void {
  porCorpoDoConteiner(o)
  porTampa(o, pintura, -MX + 0.6, -0.5, 10)
  porTampa(o, pintura, 0.5, MX - 0.6, 14)
}

export const montarConteinerDeLixo: MontarMovel = (c, cena) => comObra(c, cena, PEGADA_DO_CONTEINER, (o) => porConteinerFechado(o, c.m.pintura))
