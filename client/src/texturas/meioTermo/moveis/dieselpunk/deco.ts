/**
 * O DÉCO E O QUE AVISA (31/12/2026): o letreiro em degraus com o texto do mestre, a estátua lisa de asas dobradas, o relógio de ponto, a sirene e o
 * holofote de busca. O déco daqui é só geometria: degrau, canelura, leque e losango. Nenhum emblema.
 */
import { ACO, naRepeticao } from '../apoioDaLoja'
import { dentro, LATAO } from '../apoioDaTransmissao'
import { VARRE_GRAUS, VARRE_S } from '../basePorFora/energia'
import type { MateriaisDoMovel } from '../contexto'
import { anel, barra, caixa, capsula, elipse, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { FULIGEM, juntos, naCupula, naMedida, porCorpoDeitado, porRachadura, porRebites, rebitesEmRoda, rebitesNaReta, usoDe, type Desenho, type Estado, type VersoesDaMaquina } from '../vapor/apoio'
import { ACO_ESCURO, CONCRETO_SUJO, LAMPADA, noConcreto, porCacos, porFrestas, porRombo, porVidro, sujo, VIDRO_SEM_LUZ } from './apoio'

// ---------- o letreiro ----------

const LETREIRO = naMedida(6, 1.4)
/** O painel liso em que o app escreve o texto do mestre: `lib/mobilia/letreiros.ts` diz o mesmo retângulo, em casas. */
const PAINEL = { meiaX: 112, meiaY: 19 } as const

const letreiro = (estado: Estado): Desenho => (o, _a, _b, { m, apagada }) => {
  const aceso = estado !== 'quebrada' && apagada !== true
  const uso = juntos(sujo(estado, 3), usoDe(estado, 3))
  // Os três degraus do fundo, do mais largo e baixo ao mais estreito e alto.
  for (const [i, [mx, my]] of ([[164, 22], [148, 29], [128, 36]] as const).entries()) {
    o.sombra(caixa(-mx, -my, mx, my, 2), 8 + i * 4, 0.2)
    o.bloco(caixa(-mx, -my, mx, my, 2), i * 4, 8 + i * 4, m.corpo, 1 + i, { camada: 1 + i, bisel: 1.8, contorno: 0.48, metal: 0.14, pincel: uso })
  }
  // O leque de cada ponta: cinco raios que abrem para fora.
  for (const lado of [-1, 1]) {
    const q = o.em(lado * 130, 0, lado < 0 ? Math.PI : 0)
    for (const [i, a] of [-0.9, -0.45, 0, 0.45, 0.9].entries()) q.em(0, 0, a).bloco(poligono([[4, -1.6], [30 - Math.abs(a) * 9, -2.6], [32 - Math.abs(a) * 9, 0], [30 - Math.abs(a) * 9, 2.6], [4, 1.6]]), 14, 18, m.friso, 10 + i, { camada: 4, bisel: 1, contorno: 0.5, metal: 0.4 })
    q.bloco(elipse(0, 0, 7, 7), 14, 20, m.friso, 16, { camada: 4, bisel: 1.8, contorno: 0.5, metal: 0.4, pincel: naCupula(0, 0, 7, 7) })
  }
  // O painel fundo, a moldura de latão e o tubo de luz em volta dele.
  o.bloco(caixa(-PAINEL.meiaX - 8, -PAINEL.meiaY - 8, PAINEL.meiaX + 8, PAINEL.meiaY + 8, 4), 16, 22, m.friso, 20, { camada: 4, bisel: 1.6, contorno: 0.5, metal: 0.36 })
  o.chapa(caixa(-PAINEL.meiaX, -PAINEL.meiaY, PAINEL.meiaX, PAINEL.meiaY, 3), 22.3, [0x36, 0x38, 0x3c], 22, { camada: 4, contorno: 0.5, pincel: juntos(uso, (_x, y, s) => { s[3] += 0.1 - (0.12 * (y + PAINEL.meiaY)) / PAINEL.meiaY }) })
  const tubo = menos(caixa(-PAINEL.meiaX - 5, -PAINEL.meiaY - 5, PAINEL.meiaX + 5, PAINEL.meiaY + 5, 5), caixa(-PAINEL.meiaX - 2.4, -PAINEL.meiaY - 2.4, PAINEL.meiaX + 2.4, PAINEL.meiaY + 2.4, 4))
  o.bloco(tubo, 22, 25, aceso ? LAMPADA : VIDRO_SEM_LUZ, 24, { camada: 5, bisel: 0.8, contorno: aceso ? 0.3 : 0.46, luz: aceso ? 0.16 : 0 })
  if (aceso) o.chapa(menos(caixa(-PAINEL.meiaX - 13, -PAINEL.meiaY - 13, PAINEL.meiaX + 13, PAINEL.meiaY + 13, 9), caixa(-PAINEL.meiaX + 8, -PAINEL.meiaY + 7, PAINEL.meiaX - 8, PAINEL.meiaY - 7, 4)), 25.3, LAMPADA, 26, { camada: 5, alfa: 0.2, contorno: 0, bisel: 0, suave: 6, pincel: (_x, _y, s) => { s[4] = 0.5 } })
  // O losango no alto e no pé, bem no meio.
  for (const y of [-32, 32]) o.bloco(poligono([[-13, y], [0, y - 5.4], [13, y], [0, y + 5.4]]), 16, 22, m.friso, 28, { camada: 5, bisel: 1.6, contorno: 0.5, metal: 0.4 })
  if (estado !== 'quebrada') return
  porRombo(o, 82, 10, 11, 22, 34, 6, m.corpo)
  porRachadura(o, [[30, -30], [40, -24], [34, -16], [46, -8]], 23, 38, { camada: 6 })
}
export const letreiroDeco: VersoesDaMaquina = { aceso: LETREIRO.versao(letreiro('nova')), gasto: LETREIRO.versao(letreiro('gasta')), apagado: LETREIRO.versao(letreiro('quebrada')) }

// ---------- a estátua ----------

/** A versão que a estátua de antes ganhou: a figura lisa, de braços erguidos e manto em caneluras, no pedestal de três degraus. */
export const estatuaDeco: VersoesDaMaquina = {
  deco: naMedida(3, 3).versao((o, _a, _b, { m }) => {
    const emEscada = (r: number): Forma => uniao(caixa(-r, -r * 0.74, r, r * 0.74, 2), caixa(-r * 0.74, -r, r * 0.74, r, 2))
    for (const [i, r] of [78, 62, 46].entries()) {
      o.sombra(emEscada(r), 10 + i * 4, 0.22)
      o.bloco(emEscada(r), i * 9, 9 + i * 9, m.pedra, 1 + i, { camada: 1 + i, bisel: 2.6, contorno: 0.46, pincel: noConcreto('nova', 4 + i) })
    }
    // As duas asas dobradas para trás, em penas retas que abrem em degraus.
    o.sombra(elipse(0, 0, 58, 40), 40, 0.26, true)
    for (const lado of [-1, 1]) {
      for (let i = 0; i < 6; i += 1) {
        const a = 0.16 + i * 0.17
        const longe = 58 - i * 5
        o.em(lado * 7, -4, lado < 0 ? Math.PI + a : -a).bloco(poligono([[0, -6], [longe - 6, -5], [longe, 0], [longe - 6, 5], [0, 6]]), 30 + i * 3, 36 + i * 3, m.pedra, 10 + i + (lado + 1) * 5, { camada: 5 + i, bisel: 2.2, contorno: 0.5, pincel: (x, _y, s, _z, topo) => { if (topo) s[3] += 0.12 - (0.18 * x) / longe } })
      }
    }
    // O corpo: o manto em caneluras, os ombros, os braços à frente e a cabeça lisa.
    o.bloco(poligono([[-17, -4], [17, -4], [23, 34], [14, 42], [-14, 42], [-23, 34]]), 34, 56, m.pedra, 30, { camada: 12, bisel: 3, contorno: 0.52, pincel: (x, y, s, _z, topo) => { if (topo) s[3] += 0.2 * Math.sin((x / (13 + y * 0.16)) * 9) - 0.05 } })
    o.bloco(uniao(capsula(-17, -4, 17, -4, 9), elipse(0, -2, 16, 11)), 50, 66, m.pedra, 34, { camada: 13, bisel: 3.4, contorno: 0.52 })
    for (const lado of [-1, 1]) o.bloco(uniao(capsula(lado * 18, -2, lado * 13, 17, 5), capsula(lado * 13, 17, 0, 23, 4.4)), 56, 68, m.pedra, 36 + lado, { camada: 14, bisel: 2.6, contorno: 0.52 })
    o.bloco(elipse(0, 24, 8, 8), 62, 76, LATAO, 40, { camada: 15, bisel: 3, contorno: 0.5, metal: 0.34, pincel: naCupula(0, 24, 8, 8) })
    o.bloco(elipse(0, -6, 10, 11.4), 64, 84, m.pedra, 42, { camada: 15, bisel: 3.8, contorno: 0.54, pincel: naCupula(0, -6, 10, 11.4, undefined, 0.24) })
  }),
}

// ---------- o relógio de ponto ----------

const PONTO = naMedida(1.2, 0.6)
const FACE: Ponto = [-14, 0]
const caixaDoPonto = (estado: Estado, corpo: (m: MateriaisDoMovel) => MateriaisDoMovel[string]): Desenho => (o, _a, _b, { m }) => {
  const uso = sujo(estado, 41)
  o.sombra(caixa(-31, -14, 31, 14, 3), 12)
  o.bloco(caixa(-31, -14.6, 31, 14.6, 3), 0, 14, corpo(m), 1, { camada: 1, bisel: 2, contorno: 0.5, pincel: uso })
  // O mostrador claro, com as doze marcas.
  o.bloco(elipse(...FACE, 12, 12), 14, 17, m.friso, 4, { camada: 2, bisel: 1.2, contorno: 0.5, metal: 0.36 })
  o.chapa(elipse(...FACE, 9.6, 9.6), 17.2, [0xdc, 0xd4, 0xbc], 6, { camada: 2, contorno: 0.44, pincel: (x, y, s) => { const [dx, dy] = [x - FACE[0], y - FACE[1]]; const u = ((Math.atan2(dy, dx) / Math.PI) * 6 + 12) % 1; if (Math.hypot(dx, dy) > 7) s[3] -= 0.5 * dentro(Math.min(u, 1 - u) * 4.6 - 0.5, 0.5) } })
  o.chapa(barra(...FACE, FACE[0] - 3.4, FACE[1] - 3.6, 1.6), 17.5, FULIGEM, 8, { camada: 3, contorno: 0.2 })
  // Os cartões em pé nas duas fileiras, e a fenda de bater.
  for (let i = 0; i < 4; i += 1) for (const y of [-7.4, 1.4]) o.bloco(caixa(3 + i * 6.4, y - 3.4, 7.6 + i * 6.4, y + 3.4, 0.6), 14, 17, (i * 3 + Math.round(y)) % 5 === 0 ? [0xc0, 0x9a, 0x78] : [0xd2, 0xc8, 0xac], 10 + i, { camada: 2, bisel: 0.6, contorno: 0.46 })
  o.chapa(caixa(3, 8, 26, 10.6, 0.6), 14.3, FULIGEM, 20, { camada: 2, contorno: 0.4 })
}
const ponteiroDoPonto: Desenho = (o) => { o.chapa(barra(FACE[0], FACE[1] + 2, FACE[0], FACE[1] - 7.4, 1.2), 17.8, [0x9a, 0x4c, 0x40], 24, { camada: 4, contorno: 0.2 }); o.bloco(elipse(...FACE, 1.6, 1.6), 17, 19, FULIGEM, 25, { camada: 4, bisel: 0.6, contorno: 0.3 }) }
const pontoAndando = (estado: Estado, corpo: (m: MateriaisDoMovel) => MateriaisDoMovel[string]) => PONTO.versao(caixaDoPonto(estado, corpo), { pecas: [{ desenhar: ponteiroDoPonto, animacao: PONTO.gira(...FACE, 8) }] })
export const relogioDePonto: VersoesDaMaquina = {
  deAco: pontoAndando('nova', (m) => m.corpo),
  deMadeira: pontoAndando('nova', (m) => m.madeira),
  parado: PONTO.versao((o, a, b, c) => { caixaDoPonto('quebrada', (m) => m.corpo)(o, a, b, c); porRachadura(o, [[-22, -5], [-15, -1], [-18, 3], [-9, 7]], 17.6, 30, { camada: 4, r: 0.8 }); porCacos(o, [[20, 20], [-4, 21]], [0xd2, 0xc8, 0xac], 34, 1, 5) }),
}

// ---------- a sirene ----------

const SIRENE = naMedida(1.2, 1.2)
const pedestalDaSirene = (estado: Estado): Desenho => (o, _a, _b, { m }) => {
  o.sombra(elipse(0, 0, 30, 30), 14)
  o.bloco(caixa(-28, -28, 28, 28, 7), 0, 6, CONCRETO_SUJO, 1, { camada: 1, bisel: 2, contorno: 0.46, pincel: noConcreto(estado, 6) })
  // As três cornetas, em volta do motor.
  for (let i = 0; i < 3; i += 1) {
    const q = o.em(0, 0, (i * 2 * Math.PI) / 3 + 0.5)
    q.bloco(poligono([[6, -4], [22, -10], [27, -10], [27, 10], [22, 10], [6, 4]]), 6, 20, m.pintura, 4 + i * 3, { camada: 2, bisel: 2.4, contorno: 0.5, metal: 0.18, pincel: juntos(sujo(estado, 5), (_x, y, s) => { s[3] -= 0.34 * (y / 10) ** 2 - 0.06 }) })
    q.chapa(caixa(24, -8, 27, 8, 1), 20.3, FULIGEM, 5 + i * 3, { camada: 2, contorno: 0.5 })
  }
  o.bloco(elipse(0, 0, 13, 13), 10, 24, m.corpo, 14, { camada: 3, bisel: 2.2, contorno: 0.5, metal: 0.26, pincel: sujo(estado, 7) })
  porRebites(o, rebitesEmRoda(0, 0, 11, 8, 1.2), 24, m.friso, 16, 3)
}
/** A lâmpada no alto: o vidro vermelho com o espelho que dá a volta. */
const lampadaDaSirene = (acesa: boolean): Desenho => (o, _a, _b, { apagada }) => {
  const viva = acesa && apagada !== true
  if (viva) o.chapa(poligono([[0, -2.4], [31, -13], [33, 0], [31, 13], [0, 2.4]]), 27, [0xf0, 0x7a, 0x5c], 20, { camada: 4, alfa: 0.4, contorno: 0, bisel: 0, suave: 3, pincel: (x, _y, s) => { s[4] = 0.7 * (1 - x / 40) } })
  o.bloco(elipse(0, 0, 8, 8), 24, 33, viva ? [0xd4, 0x62, 0x4c] : [0x7c, 0x50, 0x48], 22, { camada: 5, bisel: 2.6, contorno: 0.5, luz: viva ? 0.14 : 0, pincel: naCupula(0, 0, 8, 8, undefined, 0.3) })
  o.bloco(caixa(-6, -4, -2.6, 4, 1), 30, 35, ACO, 24, { camada: 5, bisel: 1, contorno: 0.5, metal: 0.44 })
}
export const sirene: VersoesDaMaquina = {
  tocando: SIRENE.versao(pedestalDaSirene('nova'), { pecas: [{ desenhar: lampadaDaSirene(true), animacao: SIRENE.gira(0, 0, 1.6) }] }),
  muda: SIRENE.versao((o, a, b, c) => { pedestalDaSirene('gasta')(o, a, b, c); lampadaDaSirene(false)(o, a, b, c) }),
  quebrada: SIRENE.versao((o, a, b, c) => { pedestalDaSirene('quebrada')(o, a, b, c); porRombo(o, 0, 0, 7, 24, 30, 5, [0x7c, 0x50, 0x48]); porCacos(o, [[-20, 22], [18, -22]], [0x9a, 0x54, 0x48], 34, 3, 4) }),
}

// ---------- o holofote de busca ----------

const BUSCA = naMedida(2.4, 2.4)
/** As duas tintas da ficha, como nas outras versões dele: o tambor é o corpo, e o anel do chão, a faixa. */
const baseDaBusca: Desenho = (o, _a, _b, { m }) => {
  o.sombra(elipse(0, 0, 60, 60), 12)
  o.bloco(caixa(-58, -58, 58, 58, 16), 0, 7, CONCRETO_SUJO, 1, { camada: 1, bisel: 2.4, contorno: 0.46, pincel: noConcreto('nova', 7) })
  o.bloco(anel(0, 0, 50, 50, 41, 41), 7, 11, m.faixa, 4, { camada: 2, bisel: 1.4, contorno: 0.48, metal: 0.3 })
  porRebites(o, rebitesEmRoda(0, 0, 45.5, 20, 1.6), 11, ACO, 6, 2)
  o.sombra(elipse(0, 0, 38, 38), 26, 0.3, true)
}
const canhaoDaBusca: Desenho = (inteira, _a, _b, { apagada, m }) => {
  // Sem giro ele olha para baixo, como o de vigia: o facho e a peça andam pela mesma conta (`LUZ_DOS_OBJETOS.holofoteDeVigia`).
  const o = inteira.em(0, 0, Math.PI / 2)
  const aceso = apagada !== true
  if (aceso) o.chapa(poligono([[30, -24], [66, -34], [66, 34], [30, 24]]), 12, LAMPADA, 9, { camada: 3, alfa: 0.3, contorno: 0, bisel: 0, suave: 5, pincel: (x, _y, s) => { s[4] = 0.7 * (1 - (x - 30) / 44) } })
  // O garfo, o tambor grosso com as aletas e o vidro na frente.
  for (const y of [-34, 34]) o.bloco(caixa(-22, y - 5, 16, y + 5, 3), 11, 38, ACO_ESCURO, 10, { camada: 3, bisel: 1.8, contorno: 0.5, metal: 0.24 })
  porCorpoDeitado(o, [-26, 0], [22, 0], 29, [14, 48], m.corpo, 14, { camada: 4, bojo: 0.3, mais: (x, _y, s, _z, topo) => { if (topo && x < -4) s[3] -= 0.26 * dentro(naRepeticao(x, 6) - 1.6, 0.8) } })
  o.bloco(caixa(20, -32, 31, 32, 5), 12, 50, ACO, 20, { camada: 5, bisel: 2.2, contorno: 0.5, metal: 0.34, pincel: (_x, y, s) => { s[3] -= 0.3 * (y / 32) ** 2 - 0.08 } })
  porVidro(o, [30, -26, 36, 26], 40, 24, 5, aceso)
  porFrestas(o, [-14, -8, 12, 8], 4, 48.3, 26, 5)
  o.bloco(capsula(-36, -12, -36, 12, 2.4), 30, 34, ACO, 30, { camada: 5, bisel: 1, contorno: 0.48, metal: 0.4 })
  porRebites(o, rebitesNaReta([25.5, -26], [25.5, 26], 7, 1.4), 50, ACO_ESCURO, 32, 5)
}
/** A versão que o holofote de antes ganhou: o grande, de achar avião e barco. Varre de lado a lado. */
export const holofoteDeBusca: VersoesDaMaquina = { deBusca: BUSCA.versao(baseDaBusca, { pecas: [{ desenhar: canhaoDaBusca, animacao: BUSCA.tremula(0, 0, VARRE_S, VARRE_GRAUS) }] }) }
