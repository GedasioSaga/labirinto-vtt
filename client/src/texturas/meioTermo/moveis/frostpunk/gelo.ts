/**
 * O GELO PENDURADO (31/12/2026): a beirada, a parede ou o cano de onde ele desce, com as pontas azuis de comprimento desencontrado. Repete ao esticar:
 * comprido, ele ganha pontas, e nenhuma fica mais larga.
 */
import { dentro } from '../apoioDaTransmissao'
import { porCacos } from '../dieselpunk/apoio'
import { caixa } from '../formas'
import { juntos, naMedida, type Desenho, type VersoesDaMaquina } from '../vapor/apoio'
import { comGeada, GELO, monte, porGelo, porNeveNaBeira, porPingentes } from './apoio'

const FITA = naMedida(3, 0.7)
type DoGelo = 'naBeirada' | 'naParede' | 'grosso' | 'quebrado'

const gelo = (feitio: DoGelo): Desenho => (o, a, b, { m }) => {
  const grosso = feitio === 'grosso'
  const topo = -b + 9
  if (feitio === 'naParede') {
    // Escorreu pela parede: a capa colada nela, e as pontas curtas embaixo.
    for (let x = -a + 14, i = 0; x < a - 8; x += 25, i += 1) porGelo(o, monte(x, topo + 2, 17, 10, 20 + i * 3, 0.26), 0, 9, 21 + i * 3, 2)
    porPingentes(o, [-a + 4, a - 4], topo + 9, 9, 40, { longo: 15, passo: 10, camada: 3 })
    return
  }
  o.sombra(caixa(-a, -b + 1, a, topo + 2, 1), 9, 0.24, true)
  o.bloco(caixa(-a, -b + 1, a, topo + 2, 1), 22, 28, m.madeira, 1, { camada: 2, bisel: 1.4, contorno: 0.5, tabua: 44, pincel: juntos(comGeada(0.24, 1), (_x, y, s) => { s[3] -= 0.12 * dentro(topo - y, 1.4) }) })
  if (feitio === 'quebrado') {
    // Só os tocos ficaram; o resto está em pedaços no chão.
    porPingentes(o, [-a + 4, a - 4], topo + 3, 22, 40, { longo: 6, passo: 9, camada: 3 })
    porCacos(o, Array.from({ length: Math.round(a / 9) }, (_nada, i): readonly [number, number] => [-a + 10 + i * 17, 8 + ((i * 7) % 9)]), GELO, 60, 1, 5)
    return
  }
  if (grosso) porPingentes(o, [-a + 2, a - 2], topo + 3, 20, 70, { longo: 27, passo: 15, camada: 3 })
  porPingentes(o, [-a + 4, a - 4], topo + 3, 22, 40, { longo: grosso ? 17 : 22, passo: 8.4, camada: 4 })
  porNeveNaBeira(o, [-a + 4, -b + 5], [a - 4, -b + 5], 5, 28, 90, { camada: 4, falta: 0.24 })
}
export const geloPendurado: VersoesDaMaquina = { naBeirada: FITA.versao(gelo('naBeirada')), naParede: FITA.versao(gelo('naParede')), grosso: FITA.versao(gelo('grosso')), quebrado: FITA.versao(gelo('quebrado')) }
