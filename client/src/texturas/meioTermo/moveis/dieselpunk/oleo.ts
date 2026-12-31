/**
 * O ÓLEO E O QUE SE GUARDA (31/12/2026): a bomba de balancim, a bomba de gasolina, e as versões novas do tanque de combustível, do silo, do cano
 * grosso e da mesa de comando.
 */
import { ACO, naRepeticao } from '../apoioDaLoja'
import { dentro } from '../apoioDaTransmissao'
import { VOLTA } from '../basesNoCeu/apoio'
import type { Cor } from '../dirigiveis/apoio'
import { anel, barra, caixa, capsula, elipse, menos, poligono, uniao, type Ponto } from '../formas'
import {
  FULIGEM, juntos, naCupula, naMedida, porCanoFino, porCinta, porCorpoDeitado, porManometro, porRachadura, porRebites, porRegistro, rebitesEmRoda, rebitesNaReta, usoDe,
  type Desenho, type Estado, type PecaDaVersao, type VersoesDaMaquina,
} from '../vapor/apoio'
import { ACO_ESCURO, BORRACHA, CONCRETO_SUJO, encardido, LAMPADA, LAMPADA_VERDE, noConcreto, noConeAlto, OLEO_GROSSO, pisca, porCacos, porCorrimao, porFrestas, porPocaDeOleo, porRombo, porSapata, porVidro, sujo } from './apoio'

// ---------- a bomba de petróleo ----------

const M_BOMBA: Ponto = [4, 1.6]
const BOMBA = naMedida(...M_BOMBA)
const VOLTA_DA_BOMBA = 5
const [EIXO_DA_MANIVELA, RAIO_DA_MANIVELA] = [-66, 15] as const

const baseDaBomba = (estado: Estado): Desenho => (o, a, b, { m }) => {
  porSapata(o, a - 3, b - 8, 5, estado, 1)
  porPocaDeOleo(o, 88, 14, estado === 'nova' ? 11 : 19, 4, 5.4, 1)
  for (const y of [-17, 17]) o.bloco(caixa(-102, y - 4, 60, y + 4, 1), 5, 11, ACO_ESCURO, 6, { camada: 2, bisel: 1.2, contorno: 0.48, metal: 0.26, pincel: sujo(estado, 5) })
  // O motor, a caixa de engrenagem e o cavalete de quatro pés.
  porCorpoDeitado(o, [-104, 0], [-88, 0], 13, [8, 30], m.corpo, 10, { camada: 3, mais: (x, _y, s, _z, topo) => { if (topo) s[3] -= 0.2 * dentro(naRepeticao(x, 4) - 1.2, 0.6) } })
  o.bloco(caixa(-84, -14, -50, 14, 4), 8, 24, m.corpo, 14, { camada: 3, bisel: 2, contorno: 0.5, metal: 0.2, pincel: sujo(estado, 7) })
  for (const [i, [x, y]] of ([[-18, -26], [22, -26], [22, 26], [-18, 26]] as const).entries()) o.bloco(barra(x, y, 2, y * 0.24, 5), 10, 34, m.corpo, 18 + i, { camada: 4, bisel: 1.4, contorno: 0.5, metal: 0.24, pincel: sujo(estado, 9) })
  // A cabeça do poço, com o registro e o cano que leva o óleo.
  porCanoFino(o, [[92, 0], [92, 34]], 5, 8, m.canos, 24, { camada: 2 })
  o.bloco(elipse(92, 0, 11, 11), 5, 18, m.canos, 30, { camada: 3, bisel: 2, contorno: 0.5, metal: 0.3 })
  porRebites(o, rebitesEmRoda(92, 0, 8.4, 6, 1.4), 18, ACO, 32, 3)
  porRegistro(o, 92, 24, 6, 16, 34, 3)
  o.sombra(caixa(-74, -7, 96, 7, 3), 30, 0.24, true)
}
/** Os dois contrapesos, um de cada lado da caixa: de cima, a volta deles é ir e vir. */
const contrapesos: Desenho = (o, _a, _b, { m }) => {
  for (const lado of [-1, 1]) {
    const x = EIXO_DA_MANIVELA + RAIO_DA_MANIVELA
    o.bloco(caixa(x - 26, lado * 21 - 5, x + 8, lado * 21 + 5, 3), 16, 30, m.pintura, 40 + lado, { camada: 4, bisel: 2, contorno: 0.52, metal: 0.16 })
    o.bloco(elipse(x - 18, lado * 21, 8.4, 6), 30, 34, m.pintura, 43 + lado, { camada: 4, bisel: 1.6, contorno: 0.5, metal: 0.2 })
    o.bloco(elipse(x + 3, lado * 21, 2.6, 2.6), 30, 33, ACO, 46 + lado, { camada: 4, bisel: 0.9, contorno: 0.46, metal: 0.4 })
  }
}
/** A viga de cima com a cabeça de cavalo: o balanço, de cima, é um passo curto ao comprido. */
const viga = (estado: Estado): Desenho => (o, _a, _b, { m }) => {
  const uso = juntos(sujo(estado, 11), usoDe(estado, 11))
  o.bloco(caixa(-72, -6.4, 78, 6.4, 1.4), 34, 46, m.pintura, 50, { camada: 6, bisel: 1.8, contorno: 0.52, metal: 0.16, pincel: juntos(uso, (_x, y, s, _z, topo) => { if (topo) s[3] += 0.18 * dentro(Math.abs(y) - 1.4, 0.8) }) })
  o.bloco(caixa(-76, -17, -66, 17, 3), 36, 44, m.pintura, 52, { camada: 6, bisel: 1.6, contorno: 0.5, metal: 0.16, pincel: uso })
  o.bloco(poligono([[70, -10], [92, -8], [99, -4], [99, 4], [92, 8], [70, 10]]), 34, 50, m.pintura, 54, { camada: 7, bisel: 2.6, contorno: 0.52, metal: 0.16, pincel: uso })
  for (const y of [-2.6, 2.6]) o.bloco(barra(86, y, 100, y, 1.4), 50, 51.4, ACO, 56, { camada: 7, bisel: 0.5, contorno: 0.44, metal: 0.4 })
  o.bloco(caixa(-7, -11, 11, 11, 3), 44, 50, m.friso, 58, { camada: 7, bisel: 1.6, contorno: 0.5, metal: 0.36 })
  o.bloco(elipse(2, 0, 4, 4), 50, 53, ACO, 60, { camada: 7, bisel: 1.2, contorno: 0.48, metal: 0.4 })
}
const pecasDaBomba = (estado: Estado, segundos: number): readonly PecaDaVersao[] => [
  { desenhar: contrapesos, animacao: BOMBA.anda(-2 * RAIO_DA_MANIVELA, 0, segundos) },
  { desenhar: viga(estado), animacao: BOMBA.anda(-7, 0, segundos, 0.25) },
]
export const bombaDePetroleo: VersoesDaMaquina = {
  bombeando: BOMBA.versao(baseDaBomba('nova'), { pecas: pecasDaBomba('nova', VOLTA_DA_BOMBA) }),
  gasta: BOMBA.versao(baseDaBomba('gasta'), { pecas: pecasDaBomba('gasta', VOLTA_DA_BOMBA * 1.5) }),
  parada: BOMBA.versao((o, a, b, c) => {
    baseDaBomba('quebrada')(o, a, b, c)
    contrapesos(o.em(-12, 0), a, b, c)
    viga('quebrada')(o.em(4, 5, 0.1), a, b, c)
    porPocaDeOleo(o, 60, -24, 15, 70, 5.4, 2)
  }),
}

// ---------- a bomba de gasolina ----------

const bombaDaRua = (estado: Estado): Desenho => (o, a, b, { m, apagada }) => {
  const acesa = estado !== 'quebrada' && apagada !== true
  const uso = juntos(sujo(estado, 13), usoDe(estado, 13))
  o.sombra(caixa(-a + 3, -b + 3, a - 3, b - 3, 22), 5)
  o.bloco(caixa(-a + 3, -b + 3, a - 3, b - 3, 22), 0, 5, CONCRETO_SUJO, 1, { camada: 1, bisel: 2.2, contorno: 0.46, pincel: noConcreto(estado, 8) })
  o.sombra(caixa(-15, -14, 15, 14, 9), 30, 0.28, true)
  // A mangueira sai do lado e volta para o gancho.
  o.bloco(uniao(uniao(capsula(14, 4, 27, 10, 1.9), capsula(27, 10, 24, 20, 1.9)), capsula(24, 20, 6, 19, 1.9)), 6, 9, BORRACHA, 4, { camada: 2, bisel: 0.9, contorno: 0.46 })
  o.bloco(caixa(-16, -14, 16, 14, 9), 5, 34, m.pintura, 8, { camada: 3, bisel: 3, contorno: 0.52, metal: 0.14, pincel: uso })
  o.bloco(caixa(-12, -10, 12, 10, 7), 34, 40, m.friso, 10, { camada: 4, bisel: 1.8, contorno: 0.5, metal: 0.36 })
  // O globo de vidro no alto, aceso.
  o.bloco(elipse(0, 0, 8.6, 8.6), 40, 54, acesa ? [0xf0, 0xe2, 0xb8] : VIDRO_MORTO, 12, { camada: 5, bisel: 3, contorno: 0.46, luz: acesa ? 0.16 : 0, pincel: naCupula(0, 0, 8.6, 8.6, undefined, 0.2) })
  if (acesa) o.chapa(elipse(0, 0, 21, 21), 54.4, LAMPADA, 14, { camada: 5, alfa: 0.22, contorno: 0, bisel: 0, suave: 8, pincel: (_x, _y, s) => { s[4] = 0.6 } })
  o.bloco(uniao(barra(4, 18, 14, 18, 4), capsula(14, 18, 18, 14, 1.4)), 8, 13, ACO, 16, { camada: 4, bisel: 1.2, contorno: 0.5, metal: 0.4 })
  if (estado === 'nova') return
  porPocaDeOleo(o, -22, 14, 9, 20, 5.4, 2)
  if (estado === 'quebrada') { porRombo(o, -6, 5, 7, 41, 24, 6, m.pintura); porCacos(o, [[-26, -14], [22, -18], [30, 0]], [0xd6, 0xcc, 0xae], 28, 3, 4) }
}
const VIDRO_MORTO: Cor = [0x9a, 0x9a, 0x90]
const DA_RUA = naMedida(1.4, 1)
export const bombaDeGasolina: VersoesDaMaquina = { nova: DA_RUA.versao(bombaDaRua('nova')), gasta: DA_RUA.versao(bombaDaRua('gasta')), quebrada: DA_RUA.versao(bombaDaRua('quebrada')) }

// ---------- o tanque de combustível ----------

const chapaDoTanque: Cor = [0x7c, 0x7e, 0x7a]
const tanqueRebitado = (estado: Estado): Desenho => (o) => {
  const uso = juntos(sujo(estado, 15), usoDe(estado, 15))
  const R = 98
  // O dique de concreto em volta: se o tanque vazar, o óleo fica nele.
  o.sombra(elipse(0, 0, 108, 108), 8)
  o.bloco(anel(0, 0, 109, 109, 101, 101), 0, 9, CONCRETO_SUJO, 1, { camada: 1, bisel: 1.8, contorno: 0.46, pincel: noConcreto(estado, 9) })
  o.sombra(elipse(0, 0, R, R), 34, 0.26, true)
  o.bloco(elipse(0, 0, R - 4, R - 4), 2, 40, chapaDoTanque, 4, { camada: 2, bisel: 2.6, contorno: 0.52, metal: 0.2, pincel: uso })
  // O teto em cone raso: as chapas em gomos, com a fila de rebites em cada emenda.
  o.bloco(elipse(0, 0, R - 6, R - 6), 40, 48, chapaDoTanque, 8, {
    camada: 3, bisel: 2, contorno: 0.44, metal: 0.18,
    pincel: juntos(uso, noConeAlto(R, 0.34), (x, y, s, _z, topo) => {
      if (!topo) return
      const d = Math.hypot(x, y)
      const u = naRepeticao((Math.atan2(y, x) / VOLTA) * 12 + (d > 52 ? 0.5 : 0), 1)
      s[3] -= 0.22 * dentro((Math.min(u, 1 - u) * d * VOLTA) / 12 - 0.8, 0.8) + 0.22 * dentro(Math.abs(d - 52) - 0.8, 0.8)
    }),
  })
  porRebites(o, rebitesEmRoda(0, 0, R - 10, 40, 1.7), 48, ACO_ESCURO, 12, 3)
  porRebites(o, rebitesEmRoda(0, 0, 56, 26, 1.6), 48, ACO_ESCURO, 14, 3)
  o.bloco(elipse(0, 0, 13, 13), 48, 56, chapaDoTanque, 16, { camada: 4, bisel: 2.4, contorno: 0.5, metal: 0.3, pincel: naCupula(0, 0, 13, 13) })
  o.bloco(elipse(44, -36, 10, 10), 46, 52, ACO_ESCURO, 18, { camada: 4, bisel: 1.6, contorno: 0.5, metal: 0.3 })
  // A escada que sobe em curva, com o corrimão.
  for (let i = 0; i < 9; i += 1) o.em(0, 0, 2.2 + i * 0.09).bloco(caixa(R - 3, -3.4, R + 9, 3.4, 0.8), 6 + i * 4, 9 + i * 4, ACO_ESCURO, 20 + i, { camada: 4, bisel: 0.9, contorno: 0.48, metal: 0.3 })
  porCorrimao(o, [0.2, 0.55, 0.9, 1.25, 1.6].map((a): Ponto => [Math.cos(a + 1.1) * (R - 11), Math.sin(a + 1.1) * (R - 11)]), 54, 30, 5)
  porCanoFino(o, [[70, 70], [106, 104]], 7, 5, ACO_ESCURO, 60, { camada: 2 })
  porRegistro(o, 92, 90, 8, 14, 66, 5)
  if (estado !== 'quebrada') return
  porRombo(o, -34, 26, 27, 48, 70, 6, chapaDoTanque)
  porRachadura(o, [[-62, -30], [-48, -22], [-54, -8], [-40, 0]], 48.6, 74, { camada: 6, r: 2 })
  porPocaDeOleo(o, -66, 80, 26, 78, 9.4, 6)
  porCacos(o, [[-94, 74], [-70, 98], [-30, 104], [-104, 30]], chapaDoTanque, 82, 6, 9)
}
export const tanqueNovo: VersoesDaMaquina = { rebitado: naMedida(4, 4).versao(tanqueRebitado('nova')), estourado: naMedida(4, 4).versao(tanqueRebitado('quebrada')) }

// ---------- o silo ----------

const umSilo = (o: Parameters<Desenho>[0], r: number, cor: Parameters<Desenho>[3]['m'], n: number): void => {
  o.sombra(elipse(0, 0, r, r), 46, 0.26, true)
  o.bloco(elipse(0, 0, r, r), 0, 44, cor.pedra, n, { camada: 2, bisel: 2.2, contorno: 0.5, metal: 0.16, pincel: encardido(0.3, n) })
  o.bloco(elipse(0, 0, r - 2, r - 2), 44, 56, cor.telhado, n + 2, {
    camada: 3, bisel: 2.4, contorno: 0.5, metal: 0.2,
    pincel: juntos(encardido(0.25, n), noConeAlto(r, 0.42), (x, y, s, _z, topo) => { if (!topo) return; const d = Math.hypot(x, y); const u = naRepeticao((Math.atan2(y, x) / VOLTA) * 16, 1); s[3] -= 0.22 * dentro((Math.min(u, 1 - u) * d * VOLTA) / 16 - 0.7, 0.8) }),
  })
  porRebites(o, rebitesEmRoda(0, 0, r - 6, 24, 1.5), 56, ACO_ESCURO, n + 4, 3)
  o.bloco(elipse(0, 0, r * 0.2, r * 0.2), 56, 64, cor.telhado, n + 6, { camada: 4, bisel: 2, contorno: 0.5, metal: 0.3, pincel: naCupula(0, 0, r * 0.2, r * 0.2) })
}
export const silosDeAco: VersoesDaMaquina = {
  deAco: naMedida(2, 2).versao((o, _a, _b, { m }) => {
    umSilo(o, 52, m, 1)
    for (let i = 0; i < 5; i += 1) o.em(0, 0, 0.8).bloco(caixa(46 - i * 7, -5, 48.4 - i * 7, 5, 0.6), 56, 58.6, ACO, 20 + i, { camada: 4, bisel: 0.6, contorno: 0.46, metal: 0.36 })
  }),
  bateria: naMedida(6, 2.4).versao((o, a, b, { m }) => {
    porSapata(o, a - 3, b - 4, 4, 'nova', 1)
    for (const [i, x] of [-108, 0, 108].entries()) umSilo(o.em(x, 4), 51, m, 10 + i * 12)
    // A galeria da correia, por cima dos três.
    o.sombra(caixa(-150, -14, 150, 8, 3), 16, 0.26, true)
    o.bloco(caixa(-156, -13, 156, 7, 3), 62, 82, m.telhado, 60, { camada: 6, bisel: 2.4, contorno: 0.52, metal: 0.2, pincel: juntos(encardido(0.3, 9), (x, y, s, _z, topo) => { if (topo) s[3] -= 0.18 * dentro(naRepeticao(x, 26) - 1.2, 0.8) + (y > -3 ? 0.14 : -0.06) }) })
    for (const x of [-54, 54]) porVidro(o, [x - 11, -9, x + 11, -4], 82.4, 64, 6, true)
  }),
}

// ---------- o cano que vaza óleo e a mesa da usina ----------

export const canoComOleo: VersoesDaMaquina = {
  vazandoOleo: naMedida(1, 1).versao((o, a, _b, { m }) => {
    porPocaDeOleo(o, 5, 17, 16, 1)
    o.sombra(caixa(-a, -14, a, 14, 0), 12)
    porCorpoDeitado(o, [-a, 0], [a, 0], 14, [2, 28], m.cano, 6, { camada: 2, mais: encardido(0.6, 3) })
    porCinta(o, [-a, 0], [a, 0], 0.5, 17, 29, m.cano, 10, 9, 3)
    o.chapa(uniao(capsula(3, 3, 3, 17, 3.2), elipse(4, 4, 8, 5)), 29.6, OLEO_GROSSO, 16, { camada: 4, contorno: 0.3, pincel: (x, _y, s) => { s[3] += 0.3 * dentro(Math.abs(x - 1.6) - 0.6, 0.6) } })
  }),
}

const M_MESA: Ponto = [3.6, 1.2]
const MESA = naMedida(...M_MESA)
export const mesaDaUsina: VersoesDaMaquina = {
  deUsina: MESA.versao((o, a, b, { m, apagada }) => {
    const viva = apagada !== true
    o.sombra(caixa(-a + 3, -b + 3, a - 3, b - 3, 5), 16)
    o.bloco(caixa(-a + 3, -b + 3, a - 3, b - 3, 5), 0, 18, m.corpo, 1, { camada: 1, bisel: 2, contorno: 0.5, metal: 0.2 })
    // O painel de trás, em pé: os mostradores redondos em fila e os vidros de nível.
    o.bloco(caixa(-a + 5, -b + 4, a - 5, -b + 27, 3), 18, 34, m.corpo, 4, { camada: 2, bisel: 2, contorno: 0.5, metal: 0.22 })
    for (const [i, x] of [-80, -56, -32].entries()) porManometro(o, x, -b + 15.5, 8.6, 34, 6 + i * 3, viva ? -0.3 - i * 0.6 : -2.5, 3)
    for (const [i, x] of [38, 54, 70, 86].entries()) porVidro(o, [x - 5, -b + 7, x + 5, -b + 24], 34.3, 18 + i, 3, viva, i % 3 === 0 ? LAMPADA_VERDE : LAMPADA)
    o.bloco(elipse(3, -b + 15.5, 12, 10.6), 34, 38, m.friso, 24, { camada: 3, bisel: 1.4, contorno: 0.5, metal: 0.36 })
    o.chapa(menos(elipse(3, -b + 15.5, 9, 7.8), caixa(-10, -b + 17, 16, -b + 26, 0)), 38.2, viva ? [0xe6, 0xdc, 0xbe] : [0x8c, 0x88, 0x7c], 26, { camada: 3, contorno: 0.46 })
    o.chapa(barra(3, -b + 16.6, 8, -b + 10.6, 1.3), 38.6, [0x9a, 0x4c, 0x40], 28, { camada: 4, contorno: 0.2 })
    // O tampo inclinado: as alavancas compridas, as chaves e o livro de registro.
    o.bloco(caixa(-a + 7, -b + 30, a - 7, b - 6, 2.4), 18, 22, m.madeira, 30, { camada: 2, bisel: 1.4, contorno: 0.5, tabua: 12 })
    for (const [i, x] of [-82, -66, -50, -34].entries()) { o.chapa(caixa(x - 1.6, 0, x + 1.6, 20, 1), 22.3, FULIGEM, 34 + i, { camada: 3, contorno: 0.4 }); const y = [5, 14, 8, 16][i]; o.bloco(capsula(x, 11, x, y, 1.8), 22, 32, ACO, 38 + i, { camada: 3, bisel: 0.9, contorno: 0.48, metal: 0.4 }); o.bloco(elipse(x, y, 4, 4), 30, 38, i === 1 ? [0x9a, 0x4c, 0x40] : FULIGEM, 42 + i, { camada: 4, bisel: 1.8, contorno: 0.5, pincel: naCupula(x, y, 4, 4) }) }
    for (let i = 0; i < 10; i += 1) o.bloco(elipse(-12 + (i % 5) * 9, i < 5 ? 5 : 15, 2.6, 2.6), 22, 26, i % 4 === 1 ? LAMPADA : ACO, 50 + i, { camada: 3, bisel: 1, contorno: 0.48, metal: 0.3 })
    o.em(60, 10, -0.06).bloco(caixa(-15, -10, 15, 10, 1), 22, 25, [0xd6, 0xcc, 0xb0], 64, { camada: 3, bisel: 0.7, contorno: 0.46, pincel: (x, y, s) => { s[3] -= 0.24 * dentro(Math.abs(x) - 0.6, 0.8) + (Math.abs(x) > 2.4 && Math.abs(x) < 13 ? 0.14 * dentro(naRepeticao(y, 3.4) - 0.7, 0.5) : 0) } })
    porFrestas(o, [82, 3, 94, 18], 3, 22.4, 68, 3)
    porRebites(o, rebitesNaReta([-a + 9, -b + 28.6], [a - 9, -b + 28.6], 13, 1.2), 18, m.friso, 72, 2)
  }, { pecas: [{ desenhar: (o) => { o.chapa(elipse(20, 22, 2.4, 2.4), 22.8, LAMPADA_VERDE, 80, { camada: 4, contorno: 0.3 }) }, animacao: pisca(M_MESA, [20, 22], 1.6), efeito: 'janela' }] }),
}
