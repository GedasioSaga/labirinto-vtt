/**
 * O PORTÃO DE ENGRENAGEM (31/12/2026), visto de cima: a folha grossa de aço corre no trilho entre os dois maciços, e em cima de cada maciço está a roda
 * dentada que a puxa. A folha tem a cremalheira na beira de cima. As lanternas azuis são o único frio aceso do bairro.
 *
 * `MEIA_FOLHA`, `TRILHO` e `PERCURSO` são os mesmos números de `pixi/passagens`: é ali que a folha anda na tela.
 */
import type { Rgb } from '../../../ruido'
import { naRepeticao, type Obra } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import type { ContextoDoMovel, MateriaisDoMovel } from '../contexto'
import { ACO_ESCURO, porCacos, porFarol, sujo } from '../dieselpunk/apoio'
import { caixa, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { FULIGEM, juntos, naMedida, porRebites, porRodinha, rebitesNaReta, type Desenho, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { comGeada, emPontos, GELO_CLARO, monte, porGelo, porNeve, porNeveNaBeira, porPingentes, salpicado } from './apoio'

const PORTAO = naMedida(6, 2.4)
/** A meia folha, em px do desenho. */
export const MEIA_FOLHA = 86
const TRILHO: Ponto = [-14, 14]
/** Quanto a folha corre para a esquerda, para dentro do maciço. */
export const PERCURSO = 0.44 * 336
const LANTERNA: Rgb = [0x9c, 0xd4, 0xf0]
const PEDRA_FRIA: Rgb = [0x8a, 0x8e, 0x94]

type DoPortao = 'fechado' | 'aberto' | 'congelado' | 'arrombado'

function porMacico(o: Obra, lado: 1 | -1, a: number, b: number, m: MateriaisDoMovel, gela: number, acesas: boolean, n: number): void {
  const [x0, x1] = lado < 0 ? [-a + 2, -MEIA_FOLHA + 4] : [MEIA_FOLHA - 4, a - 2]
  const cx = (x0 + x1) / 2
  // Aberto no meio: é por essa fresta que a folha entra.
  const forma: Forma = uniao(caixa(x0, -b + 4, x1, TRILHO[0] - 3, 3), caixa(x0, TRILHO[1] + 3, x1, b - 4, 3))
  o.sombra(forma, 40)
  o.bloco(forma, 0, 50, m.corpo, n, { camada: 3, bisel: 3.4, contorno: 0.54, metal: 0.18, frente: 0.86, pincel: juntos(sujo('gasta', n), comGeada(gela, n), salpicado(gela > 0.2 ? 0.4 : 0.12, n)) })
  for (const y of [-b + 10, TRILHO[1] + 9, b - 10, TRILHO[0] - 9]) porRebites(o, rebitesNaReta([x0 + 8, y], [x1 - 8, y], 6, 1.8), 50, m.corpo, n + 2, 3)
  // A roda que puxa, deitada em cima, com o eixo no meio do maciço.
  o.sombra(caixa(cx - 26, -28, cx + 26, 28, 26), 9, 0.3, true)
  porRodinha(o, cx, 0, 20, 3, 52, m.friso, n + 6, { camada: 5, raios: 6, fase: lado * 0.1 })
  for (const y of [-b + 17, b - 17]) porFarol(o, cx + lado * 18, y, 6.4, 52, n + 12 + y, 5, acesas, LANTERNA)
}

/** A folha: três chapas com as travessas rebitadas, e a cremalheira na beira de cima. */
function porFolha(o: Obra, correu: number, a: number, m: MateriaisDoMovel, gela: number, n: number): void {
  const [x0, x1] = [Math.max(-a + 4, -MEIA_FOLHA - correu), MEIA_FOLHA - correu]
  const forma = caixa(x0, TRILHO[0], x1, TRILHO[1], 2)
  o.sombra(forma, 32, 0.32)
  o.bloco(forma, 2, 44, m.folha, n, { camada: 4, bisel: 2.6, contorno: 0.56, metal: 0.2, frente: 0.88, pincel: juntos(sujo('gasta', n), comGeada(gela, n), (x, _y, s) => { s[3] -= 0.26 * dentro(Math.abs(naRepeticao(x + correu + MEIA_FOLHA, 57.3) - 28.6) - 27.4, 0.8) }) })
  for (let u = -MEIA_FOLHA + 6; u < MEIA_FOLHA - 4; u += 9.6) if (u - correu > x0 + 3) o.bloco(caixa(u - correu - 2.6, TRILHO[0] - 4.6, u - correu + 2.6, TRILHO[0] + 2, 0.8), 38, 46, m.friso, n + 1, { camada: 4, bisel: 1.2, contorno: 0.52, metal: 0.34 })
  for (const u of [-57, 0, 57]) if (u - correu - 9 > x0) {
    o.bloco(caixa(u - correu - 5.4, TRILHO[0] - 1, u - correu + 5.4, TRILHO[1] + 2, 1.4), 44, 49, m.friso, n + 4 + u, { camada: 4, bisel: 1.6, contorno: 0.52, metal: 0.3 })
    porRebites(o, emPontos([-7, 0, 7].map((y): Ponto => [u - correu, y]), 1.7), 49, m.friso, n + 5 + u, 4)
  }
}

const guarda = (o: Obra, a: number, b: number, { m, apagada }: ContextoDoMovel, gela: number): void => {
  // A soleira de pedra gasta, o trilho e os dois maciços.
  o.bloco(caixa(-MEIA_FOLHA - 2, -b + 12, MEIA_FOLHA + 2, b - 12, 2), 0, 2, PEDRA_FRIA, 1, { camada: 1, bisel: 1.4, contorno: 0.42, pincel: juntos((x, y, s) => { s[3] -= 0.16 * dentro(Math.min(naRepeticao(x + (y > 0 ? 17 : 0), 34), naRepeticao(y, 27)) - 0.8, 0.7) }, salpicado(gela > 0.2 ? 0.5 : 0.16, 1)) })
  o.bloco(caixa(-a + 6, -5, MEIA_FOLHA + 8, 5, 1), 1, 4, ACO_ESCURO, 3, { camada: 1, bisel: 1.2, contorno: 0.5, metal: 0.34 })
  porMacico(o, -1, a, b, m, gela, apagada !== true, 10)
  porMacico(o, 1, a, b, m, gela, apagada !== true, 40)
}

const portao = (feitio: DoPortao): Desenho => (o, a, b, c) => {
  const { m } = c
  const gela = feitio === 'congelado' ? 0.38 : 0.06
  guarda(o, a, b, c, gela)
  if (feitio !== 'arrombado') porFolha(o, feitio === 'aberto' ? PERCURSO : 0, a, m, gela, 80)
  porNeveNaBeira(o, [-a + 8, -b + 11], [-MEIA_FOLHA, -b + 11], 8, 50, 120, { camada: 5, falta: 0.2, alto: 6 })
  porNeveNaBeira(o, [MEIA_FOLHA + 2, -b + 11], [a - 8, -b + 11], 8, 50, 130, { camada: 5, falta: 0.2, alto: 6 })
  if (feitio === 'congelado') {
    porPingentes(o, [-MEIA_FOLHA, MEIA_FOLHA], TRILHO[1] + 2, 40, 140, { longo: 26, passo: 10, camada: 5 })
    for (const [i, x] of [-60, -8, 48].entries()) porGelo(o, monte(x, 2, 23, 14, 150 + i * 4, 0.3), 44, 5, 151 + i * 4, 5)
    porNeve(o, monte(-20, b - 24, 62, 13, 170), 0, 171, { camada: 2, alto: 11 })
    porNeve(o, monte(118, 40, 26, 15, 174), 50, 175, { camada: 6, alto: 7 })
  }
  if (feitio !== 'arrombado') return
  // A folha saiu do trilho, dobrada para dentro; ficou um pedaço preso no maciço.
  const q = o.em(8, 26, 0.2)
  const torta = poligono([[-70, -14], [-20, -17], [10, -8], [44, -15], [74, -6], [70, 12], [30, 16], [4, 7], [-30, 15], [-72, 10]])
  q.sombra(torta, 12)
  q.bloco(torta, 2, 12, m.folha, 180, { camada: 2, bisel: 2.6, contorno: 0.56, metal: 0.2, pincel: juntos(sujo('quebrada', 180), salpicado(0.24, 180), (x, _y, s) => { s[3] -= 0.26 * dentro(Math.abs(naRepeticao(x + 70, 48) - 24) - 22.8, 0.8) }) })
  o.bloco(menos(poligono([[-MEIA_FOLHA - 6, TRILHO[0]], [-58, TRILHO[0]], [-50, -4], [-62, 4], [-54, TRILHO[1]], [-MEIA_FOLHA - 6, TRILHO[1]]]), caixa(-200, -200, -190, -190)), 2, 44, m.folha, 184, { camada: 4, bisel: 2.4, contorno: 0.56, metal: 0.2, pincel: sujo('gasta', 184) })
  porCacos(o, [[-30, -30], [22, -26], [52, -40], [-46, 40], [64, 50]], m.folha, 190, 3, 11)
  o.chapa(poligono([[-40, -46], [-8, -40], [30, -48], [52, -34], [6, -26], [-34, -32]]), 2.4, FULIGEM, 196, { camada: 1, alfa: 0.4, suave: 4, contorno: 0, pincel: (_x, _y, s) => puxar(s, GELO_CLARO, 0.1) })
}

export const doPortaoDeEngrenagem: Readonly<{ guarda: VersaoDaMaquina; folha: VersaoDaMaquina }> = {
  guarda: PORTAO.versao((o, a, b, c) => guarda(o, a, b, c, 0.06)),
  folha: PORTAO.versao((o, a, _b, { m }) => porFolha(o, 0, a, m, 0.06, 80)),
}
export const portaoDeEngrenagem: VersoesDaMaquina = { fechado: PORTAO.versao(portao('fechado')), aberto: PORTAO.versao(portao('aberto')), congelado: PORTAO.versao(portao('congelado')), arrombado: PORTAO.versao(portao('arrombado')) }
