/**
 * AS MÁQUINAS DE FORÇA DO DIESELPUNK (31/12/2026), deitadas ao comprido do x: o turbogerador, com o casco da turbina que engrossa em degraus, o
 * eixo à mostra e o gerador nervurado; e o motor a diesel de seis cilindros, com os balancins batendo em ordem e o volante na ponta.
 *
 * O eixo é deitado e de cima não se vê a volta: quem a mostra são os reflexos que nascem numa beira do eixo e somem na outra (`reflexo`).
 */
import { ACO, naRepeticao } from '../apoioDaLoja'
import { COBRE, dentro } from '../apoioDaTransmissao'
import { anel, barra, caixa, capsula, elipse, uniao, type Ponto } from '../formas'
import { FULIGEM, juntos, naCupula, naMedida, porCanoFino, porCinta, porCorpoDeitado, porManometro, porRachadura, porRebites, porRegistro, rebitesNaReta, type Desenho, type Estado, type PecaDaVersao, type VersoesDaMaquina } from '../vapor/apoio'
import { ACO_ESCURO, LAMPADA_VERDE, porBoca, porCorrimao, porPocaDeOleo, porRombo, porSapata, porVidro, reflexo, sujo } from './apoio'

/** Três reflexos no eixo entre `x0` e `x1`, de raio `r`: juntos dão a volta sem parar. */
function reflexosNoEixo(medida: Ponto, [x0, x1]: Ponto, r: number, z: number, segundos: number, camada: number): readonly PecaDaVersao[] {
  return [0, 1, 2].map((i) => ({
    desenhar: (o) => { o.chapa(caixa(x0, -1.5, x1, 1.5, 1), z, i === 0 ? [0xe6, 0xe8, 0xe6] : [0xc2, 0xc6, 0xc6], 200 + i, { camada, contorno: 0, bisel: 0, alfa: 0.8, suave: 0.8 }) },
    animacao: reflexo(medida, r - 1, segundos, i / 3),
  }))
}

// ---------- o turbogerador ----------

const M_TURBO: Ponto = [5, 2]
const TURBO = naMedida(...M_TURBO)

const turbina = (estado: Estado): Desenho => (o, a, b, { m, apagada }) => {
  const uso = sujo(estado, 3)
  porSapata(o, a - 3, b - 3, 7, estado, 1)
  if (estado !== 'nova') porPocaDeOleo(o, -30, 42, 13, 7, 7.4, 1)
  o.sombra(caixa(-126, -34, 126, 34, 10), 30, 0.24, true)
  // O casco da turbina: três corpos que engrossam, com o cano de vapor que entra por cima e o que sai pelo lado.
  porCanoFino(o, [[-104, -22], [-104, -50]], 7, 14, m.canos, 20, { camada: 2 })
  const corpos = [[-124, -98, 17, 30], [-98, -66, 25, 37], [-66, -22, 38, 46]] as const
  for (const [i, [x0, x1, r, alto]] of corpos.entries()) {
    porCorpoDeitado(o, [x0, 0], [x1, 0], r, [8, alto], m.corpo, 30 + i * 6, { camada: 3 + i, mais: uso })
    porCinta(o, [x0, 0], [x1, 0], i === 0 ? 0.12 : 0.05, r + 2, alto, m.friso, 33 + i * 6, 5, 3 + i)
  }
  porCinta(o, [-66, 0], [-22, 0], 0.95, 40, 46, m.friso, 54, 6, 5)
  // A emenda das duas metades do casco, com a fila de parafusos dos dois lados.
  for (const y of [-31, 31]) { o.bloco(caixa(-62, y - 3.4, -28, y + 3.4, 1.4), 20, 26, m.corpo, 56, { camada: 5, bisel: 1, contorno: 0.46, metal: 0.24 }); porRebites(o, rebitesNaReta([-58, y], [-32, y], 5, 1.4), 26, m.friso, 58, 5) }
  // O mancal e o eixo à mostra.
  o.bloco(caixa(-20, -20, 14, 20, 3), 8, 15, m.corpo, 60, { camada: 3, bisel: 1.6, contorno: 0.46, metal: 0.2, pincel: uso })
  porCorpoDeitado(o, [-20, 0], [16, 0], 9, [15, 28], ACO, 62, { camada: 4 })
  // O gerador: o tambor nervurado, a caixa dos bornes e a excitatriz na ponta.
  porCorpoDeitado(o, [16, 0], [92, 0], 35, [8, 44], m.corpo, 70, { camada: 5, mais: juntos(uso, (x, y, s, _z, topo) => { if (topo && x > 24 && x < 84 && Math.abs(y) < 31) s[3] -= 0.22 * dentro(naRepeticao(x, 7.6) - 1.7, 0.8) }) })
  for (const [i, u] of [0.03, 0.97].entries()) porCinta(o, [16, 0], [92, 0], u, 37, 44, m.friso, 76 + i * 3, 5.4, 5)
  porCorpoDeitado(o, [94, 0], [124, 0], 19, [8, 32], m.corpo, 84, { camada: 4, mais: uso })
  porCinta(o, [94, 0], [124, 0], 0.94, 20, 32, m.friso, 88, 4, 4)
  o.bloco(caixa(36, -50, 74, -32, 3), 8, 26, m.corpo, 92, { camada: 6, bisel: 1.6, contorno: 0.48, metal: 0.2, pincel: uso })
  porVidro(o, [41, -46, 55, -37], 26.3, 94, 6, estado === 'nova' && apagada !== true, LAMPADA_VERDE)
  porManometro(o, 64.5, -41.5, 6, 26, 96, estado === 'nova' ? -0.6 : -2.5, 6)
  porCanoFino(o, [[96, 26], [30, 44], [-52, 44]], 3.2, 9, COBRE, 98, { camada: 2, flanges: false })
  porRegistro(o, -86, 30, 7.5, 24, 104, 6)
  if (estado === 'quebrada') { porRombo(o, 56, 6, 15, 44, 110, 7, m.corpo); porRachadura(o, [[-58, 14], [-48, 6], [-44, 16], [-34, 8]], 46, 114, { camada: 7 }) }
}

const turboQue = (estado: Estado) => TURBO.versao(turbina(estado), { pecas: reflexosNoEixo(M_TURBO, [-17, 13], 9, 28.6, estado === 'nova' ? 0.9 : 1.6, 6), vapor: { x: -104, y: -48 } })

export const turbogerador: VersoesDaMaquina = {
  girando: turboQue('nova'),
  gasto: turboQue('gasta'),
  queimado: TURBO.versao((o, a, b, c) => {
    turbina('quebrada')(o, a, b, c)
    o.chapa(elipse(58, 4, 48, 40), 45, FULIGEM, 120, { camada: 8, alfa: 0.42, contorno: 0, bisel: 0, suave: 12 })
  }),
}

// ---------- o motor a diesel ----------

const M_MOTOR: Ponto = [6, 2.4]
const MOTOR = naMedida(...M_MOTOR)
const CILINDROS = [-122, -82, -42, -2, 38, 78] as const
/** A ordem em que os seis batem: um vizinho nunca vem logo depois do outro. */
const ORDEM = [0, 4, 2, 5, 1, 3] as const
const VOLTA_DO_DIESEL = 1.2

const blocoDoDiesel = (estado: Estado): Desenho => (o, a, b, { m, apagada }) => {
  const uso = sujo(estado, 11)
  porSapata(o, a - 3, b - 3, 6, estado, 1)
  porPocaDeOleo(o, 60, 54, estado === 'nova' ? 9 : 17, 5, 6.4, 1)
  o.sombra(caixa(-148, -36, 104, 36, 6), 34, 0.24, true)
  // O cárter com as janelas de inspeção, e o bloco dos cilindros por cima.
  o.bloco(caixa(-146, -38, 102, 38, 5), 6, 22, m.corpo, 10, { camada: 2, bisel: 2.4, contorno: 0.48, metal: 0.18, pincel: uso })
  for (const [i, x] of CILINDROS.entries()) o.chapa(caixa(x - 12, 30, x + 12, 36, 2), 22.3, ACO_ESCURO, 20 + i, { camada: 2, contorno: 0.44 })
  o.bloco(caixa(-144, -26, 100, 26, 5), 22, 34, m.corpo, 28, { camada: 3, bisel: 2.2, contorno: 0.48, metal: 0.2, pincel: uso })
  // O coletor do escape, gordo, de ponta a ponta, com o ramo de cada cilindro e a boca de onde sai a fumaça.
  for (const [i, x] of CILINDROS.entries()) porCanoFino(o, [[x, -20], [x, -42]], 5, 24, m.canos, 34 + i * 3, { camada: 3, flanges: false })
  porCorpoDeitado(o, [-138, -46], [104, -46], 9, [16, 34], m.canos, 56, { camada: 4, mais: sujo(estado === 'nova' ? 'gasta' : estado, 14) })
  porBoca(o, 112, -46, 11, 34, m.canos, 60, 4)
  // Os cabeçotes redondos, com a tampa e os quatro estojos.
  for (const [i, x] of CILINDROS.entries()) {
    o.bloco(elipse(x, 0, 18.5, 18.5), 34, 41, m.corpo, 64 + i * 6, { camada: 4, bisel: 2.2, contorno: 0.5, metal: 0.24, pincel: juntos(naCupula(x, 0, 18.5, 18.5, undefined, 0.18), uso) })
    for (const [k, [dx, dy]] of ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).entries()) o.bloco(elipse(x + dx * 11.4, dy * 11.4, 2.3, 2.3), 41, 44, ACO, 65 + i * 6 + k, { camada: 4, bisel: 0.8, contorno: 0.44, metal: 0.4 })
    porCanoFino(o, [[x + 5, 14], [x + 5, 27]], 1.7, 36, COBRE, 69 + i * 6, { camada: 4, flanges: false })
  }
  // O tubo do combustível, a passarela com corrimão e o painel.
  porCanoFino(o, [[-138, 28], [92, 28]], 2.4, 34, COBRE, 104, { camada: 4, flanges: false })
  porCorrimao(o, [[-140, 56], [-70, 56], [0, 56], [40, 56]], 14, 110, 3)
  o.bloco(caixa(-160, -24, -146, 24, 3), 6, 26, m.corpo, 134, { camada: 4, bisel: 1.4, contorno: 0.48, metal: 0.2 })
  for (const [i, y] of [-14, 0, 14].entries()) porManometro(o, -153, y, 5.4, 26, 136 + i * 3, estado === 'nova' ? -0.4 - i * 0.5 : -2.5, 4)
  o.chapa(elipse(-153, 21.4, 1.8, 1.8), 26.4, estado === 'nova' && apagada !== true ? LAMPADA_VERDE : FULIGEM, 146, { camada: 4, contorno: 0.4 })
  // O berço do volante, na outra ponta.
  o.bloco(caixa(108, -14, 124, 14, 3), 6, 22, m.corpo, 148, { camada: 2, bisel: 1.6, contorno: 0.46 })
  porCorpoDeitado(o, [100, 0], [150, 0], 8, [18, 30], ACO, 150, { camada: 3 })
  // O volante, visto de quina: a coroa larga com o friso.
  o.sombra(caixa(126, -44, 146, 44, 6), 26, 0.24, true)
  o.bloco(caixa(126, -44, 146, 44, 5), 8, 46, m.corpo, 154, { camada: 5, bisel: 2.6, contorno: 0.5, metal: 0.26, pincel: (_x, y, s, _z, topo) => { if (topo) s[3] -= 0.5 * (Math.abs(y) / 44) ** 2.4 - 0.12 } })
  for (const x of [129.5, 142.5]) o.bloco(caixa(x - 1.4, -42, x + 1.4, 42, 0.8), 46, 47, m.friso, 158, { camada: 5, bisel: 0.6, contorno: 0.4, metal: 0.4, pincel: (_x, y, s) => { s[3] -= 0.4 * (Math.abs(y) / 42) ** 2.4 } })
}

/** O balancim de um cilindro: a travessa que cai para um lado e para o outro. */
const balancim = (x: number, n: number): Desenho => (o, _a, _b, { m }) => {
  o.bloco(uniao(capsula(x, -10, x, 9, 3), elipse(x, 0, 4.6, 4.6)), 42, 47, m.friso, n, { camada: 6, bisel: 1.4, contorno: 0.5, metal: 0.4 })
  o.bloco(elipse(x, -10, 3.6, 3.6), 45, 49, ACO, n + 1, { camada: 6, bisel: 1, contorno: 0.46, metal: 0.4 })
}
/** Os dentes da coroa do volante: quatro grupos que passam, e a volta não para. */
const denteDoVolante = (i: number): Desenho => (o) => { for (const y of [-5, 5]) o.chapa(caixa(132, y - 2.2, 140, y + 2.2, 1), 47, i % 2 === 0 ? [0x8c, 0x90, 0x92] : FULIGEM, 180 + i, { camada: 6, contorno: 0.2, bisel: 0, alfa: 0.86, suave: 0.8 }) }

const pecasDoDiesel = (segundos: number): readonly PecaDaVersao[] => [
  ...CILINDROS.map((x, i): PecaDaVersao => ({ desenhar: balancim(x, 160 + i * 2), animacao: MOTOR.anda(0, 6, segundos, ORDEM[i] / 6) })),
  ...[0, 1, 2, 3].map((i): PecaDaVersao => ({ desenhar: denteDoVolante(i), animacao: reflexo(M_MOTOR, 40, segundos * 1.4, i / 4) })),
]

export const motorADiesel: VersoesDaMaquina = {
  girando: MOTOR.versao(blocoDoDiesel('nova'), { pecas: pecasDoDiesel(VOLTA_DO_DIESEL), vapor: { x: 112, y: -46, fumaca: 'escura' } }),
  gasto: MOTOR.versao(blocoDoDiesel('gasta'), { pecas: pecasDoDiesel(VOLTA_DO_DIESEL * 1.6), vapor: { x: 112, y: -46, fumaca: 'escura' } }),
  partido: MOTOR.versao((o, a, b, c) => {
    blocoDoDiesel('quebrada')(o, a, b, c)
    for (const [i, x] of CILINDROS.entries()) if (i !== 3) balancim(x, 160 + i * 2)(o, a, b, c)
    porRombo(o, -2, 4, 17, 41, 190, 7, c.m.corpo)
    porRachadura(o, [[14, 20], [24, 12], [30, 22], [44, 14]], 40, 194, { camada: 7 })
    // A biela que saiu pelo lado.
    o.em(8, 50, 0.5).bloco(uniao(barra(-15, 0, 15, 0, 5), anel(17, 0, 7, 7, 3.4, 3.4)), 7, 12, ACO, 198, { camada: 7, bisel: 1.4, contorno: 0.5, metal: 0.36 })
  }),
}
