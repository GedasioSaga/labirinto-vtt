/**
 * O AUTÔMATO DE QUATRO PATAS (31/12/2026), visto de cima: a caldeira em gota com a espinha rebitada, a cabeça baixa com a fenda acesa e as quatro patas
 * de pistão. Andando, as patas vão em cruz (a da frente de um lado com a de trás do outro), e o corpo balança um tico por cima delas.
 */
import { passoSuave } from '../../../ruido'
import { COBRE, dentro, puxar } from '../apoioDaTransmissao'
import { ACO_ESCURO, noConeAlto, porCacos, sujo } from '../dieselpunk/apoio'
import { barra, caixa, elipse, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { FULIGEM, juntos, naMedida, noTubo, porFornalha, porRebites, porRodinha, rebitesNaReta, type Desenho, type Estado, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { comGeada, emPontos, LUZ_DE_DENTRO, monte, porGelo, porNeve, porPingentes, roda } from './apoio'

const FERA = naMedida(4, 3)
type DaFera = Estado | 'congelada'

interface Pata { readonly x: number; readonly lado: 1 | -1; readonly fase: number }
/** Em cruz: a da frente de um lado no passo da de trás do outro. */
const PATAS: readonly Pata[] = [{ x: 36, lado: -1, fase: 0 }, { x: 36, lado: 1, fase: 0.5 }, { x: -46, lado: -1, fase: 0.5 }, { x: -46, lado: 1, fase: 0 }]

const pata = ({ x, lado }: Pata, estado: DaFera): Desenho => (o, _a, _b, { m }) => {
  const gela = estado === 'congelada' ? 0.4 : 0.03
  const pe = x > 0 ? x + 15 : x - 9
  const uso: Estado = estado === 'nova' ? 'nova' : 'gasta'
  const n = 100 + (x > 0 ? 0 : 20) + (lado > 0 ? 10 : 0)
  o.sombra(elipse(pe, lado * 66, 17, 11), 8)
  // O pé de três dedos, a canela e a coxa, cada uma mais alta que a outra.
  o.bloco(uniao(elipse(pe, lado * 66, 14, 10), poligono([[pe + 6, lado * 66 - 9], [pe + 23, lado * 66 - 6], [pe + 24, lado * 66], [pe + 23, lado * 66 + 6], [pe + 6, lado * 66 + 9]])), 0, 9, ACO_ESCURO, n, { camada: 2, bisel: 2.6, contorno: 0.52, metal: 0.26, pincel: juntos(comGeada(gela, n), (_x, y, s) => { s[3] -= 0.2 * dentro(Math.abs(Math.abs(y - lado * 66) - 3.4) - 0.6, 0.6) }) })
  o.bloco(barra(pe, lado * 64, x + 2, lado * 47, 11), 9, 26, m.friso, n + 1, { camada: 3, bisel: 1.6, contorno: 0.5, metal: 0.3, pincel: juntos(noTubo([[pe, lado * 64], [x + 2, lado * 47]], 5.5), sujo(uso, n)) })
  o.bloco(barra(x + 2, lado * 48, x - 6, lado * 24, 17), 24, 38, m.corpo, n + 2, { camada: 4, bisel: 2.6, contorno: 0.52, metal: 0.22, pincel: juntos(sujo(uso, n + 2), comGeada(gela, n + 2)) })
  o.bloco(roda(9.4, x + 2, lado * 48), 26, 42, m.friso, n + 3, { camada: 5, bisel: 2.4, contorno: 0.5, metal: 0.36, pincel: (px, py, s) => { s[3] -= 0.016 * (px - x - 2 + py - lado * 48) } })
}

const corpoDaFera = (estado: DaFera): Desenho => (o, _a, _b, { m, apagada }) => {
  const [gelada, caida] = [estado === 'congelada', estado === 'quebrada']
  const gela = gelada ? 0.4 : 0.03
  const uso: Estado = estado === 'nova' ? 'nova' : 'gasta'
  const vivo = !gelada && !caida && apagada !== true
  // O corpo em gota: largo nos ombros, fino atrás.
  const tronco: Forma = poligono([[58, -20], [50, -32], [26, -38], [-10, -35], [-46, -28], [-72, -18], [-80, -7], [-80, 7], [-72, 18], [-46, 28], [-10, 35], [26, 38], [50, 32], [58, 20]])
  o.sombra(tronco, 28, 0.32, true)
  o.bloco(tronco, 28, 56, m.corpo, 1, { camada: 6, bisel: 5, contorno: 0.52, metal: 0.2, pincel: juntos((_x, y, s, _z, topo) => { if (topo) s[3] += 0.16 - 0.34 * passoSuave(-26, 34, y) }, sujo(uso, 1), comGeada(gela, 1), (x, _y, s, _z, topo) => { if (topo) for (const u of [30, -12, -50]) s[3] -= 0.22 * dentro(Math.abs(x - u) - 0.8, 0.6) }) })
  for (const u of [35, -7, -45]) porRebites(o, emPontos([-24, -12, 12, 24].map((y): Ponto => [u, y * (u > 0 ? 1.1 : 1)]), 1.7), 56, m.corpo, 4 + u, 6)
  // A espinha de cobre, a fornalha nas costas e a chaminé.
  o.bloco(barra(-74, 0, 44, 0, 7), 56, 62, COBRE, 12, { camada: 7, bisel: 1.8, contorno: 0.5, metal: 0.4, pincel: juntos(noTubo([[-74, 0], [44, 0]], 3.5), comGeada(gela, 12)) })
  porRodinha(o, 8, 0, 14, 2.6, 60, m.friso, 16, { camada: 8, raios: 5 })
  porFornalha(o, -30, 0, [9, 11], 58, m.friso, 22, { acesa: vivo, camada: 8 })
  o.sombra(roda(9, -62, 0), 14, 0.3, true)
  o.bloco(menos(roda(9, -62, 0), roda(5.4, -62, 0)), 58, 78, ACO_ESCURO, 28, { camada: 8, bisel: 1.8, contorno: 0.52, metal: 0.28 })
  o.chapa(roda(5.8, -62, 0), 62, FULIGEM, 29, { camada: 8, contorno: 0.5 })
  // A cabeça: o elmo em cunha, com a fenda de vidro acesa e as duas presas.
  const cabeca: Forma = poligono([[54, -17], [76, -21], [94, -13], [101, 0], [94, 13], [76, 21], [54, 17]])
  o.sombra(cabeca, 16, 0.3, true)
  for (const lado of [-1, 1]) o.bloco(poligono([[86, lado * 15], [101, lado * 13], [109, lado * 6], [100, lado * 18], [86, lado * 21]]), 18, 24, ACO_ESCURO, 34 + lado, { camada: 6, bisel: 1.6, contorno: 0.5, metal: 0.36 })
  o.bloco(cabeca, 24, 50, m.corpo, 38, { camada: 7, bisel: 4, contorno: 0.52, metal: 0.22, pincel: juntos((_x, y, s, _z, topo) => { if (topo) s[3] += 0.12 - 0.3 * passoSuave(-16, 20, y) }, comGeada(gela, 38)) })
  o.chapa(poligono([[84, -12], [90, -11], [95, 0], [90, 11], [84, 12], [89, 0]]), 50.4, vivo ? LUZ_DE_DENTRO : FULIGEM, 42, { camada: 7, contorno: 0.54, pincel: (_x, _y, s) => { if (vivo) { puxar(s, [0xff, 0xe0, 0xa0], 0.5); s[4] = 0.7 } } })
  o.bloco(roda(6, 68, 0), 50, 55, m.friso, 44, { camada: 7, bisel: 2, contorno: 0.5, metal: 0.36, pincel: noConeAlto(6, 0.3) })
  if (!gelada) return
  porGelo(o, monte(30, 18, 24, 11, 50, 0.3), 56, 4, 51, 8)
  porNeve(o, monte(-22, -8, 34, 18, 54), 60, 55, { camada: 9, alto: 8 })
  porNeve(o, monte(74, -4, 15, 11, 58), 52, 59, { camada: 9, alto: 5 })
  porPingentes(o, [-40, 44], 34, 30, 62, { longo: 15, passo: 9, camada: 6 })
}

const parada = (estado: DaFera): Desenho => (o, a, b, c) => { for (const p of PATAS) pata(p, estado)(o, a, b, c); corpoDaFera(estado)(o, a, b, c) }

const destruida: Desenho = (o, a, b, c) => {
  // Tombou de lado: uma pata longe do corpo, a chapa aberta e o óleo congelado no chão.
  porGelo(o, monte(-6, 38, 44, 17, 200, 0.3), 0, 1.6, 201, 1)
  for (const p of PATAS.slice(1)) pata(p, 'gasta')(o, a, b, c)
  pata({ x: 6, lado: 1, fase: 0 }, 'gasta')(o.em(64, -44, 1.1), a, b, c)
  corpoDaFera('quebrada')(o.em(-6, 4, 0.12), a, b, c)
  const q = o.em(-6, 4, 0.12)
  q.chapa(poligono([[-6, -24], [18, -28], [26, -12], [10, -4], [-10, -9]]), 57, FULIGEM, 210, { camada: 8, contorno: 0.6 })
  porRodinha(q, 10, -16, 11, 2.2, 57, COBRE, 212, { camada: 8 })
  porRebites(q, rebitesNaReta([-12, -28], [28, -32], 5, 1.4), 57, c.m.corpo, 216, 8)
  porCacos(o, [[36, -30], [48, -58], [18, -56], [70, 40], [-70, 48]], c.m.corpo, 220, 3, 9)
  porNeve(q, monte(-46, -6, 26, 15, 230), 58, 231, { camada: 9, alto: 6 })
  o.bloco(caixa(30, -66, 52, -60, 2), 0, 4, COBRE, 236, { camada: 2, bisel: 1.4, contorno: 0.5, metal: 0.36 })
}

const PASSO_S = 2.4
const daFera = (estado: DaFera, s: number): VersaoDaMaquina => FERA.versao(() => undefined, {
  pecas: [
    ...PATAS.map((p) => ({ desenhar: pata(p, estado), animacao: FERA.anda(17, 0, s, p.fase) })),
    { desenhar: corpoDaFera(estado), animacao: FERA.anda(2.4, 1.6, s / 2, 0.2) },
  ],
  vapor: { x: -62, y: 0 },
})
export const automatoDeQuatroPatas: VersoesDaMaquina = { andando: daFera('nova', PASSO_S), parado: FERA.versao(parada('gasta'), { vapor: { x: -62, y: 0 } }), congelado: FERA.versao(parada('congelada')), destruido: FERA.versao(destruida) }
