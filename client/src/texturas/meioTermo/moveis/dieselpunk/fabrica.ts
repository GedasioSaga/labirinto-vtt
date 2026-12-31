/**
 * O QUE ANDA DENTRO DA FÁBRICA (31/12/2026): a esteira de carga, a prensa que bate, o forno com o metal correndo na calha e a ponte rolante.
 *
 * A esteira é DESENHO: a carga some debaixo da tampa e volta na outra ponta. Quem quiser arrastar ficha liga a Esteira da Sala, que já existe. A prensa
 * bate deitada, de cima para baixo na tela: de cima, uma pancada em pé não se veria.
 */
import { ACO, naRepeticao, sorteado, type Obra } from '../apoioDaLoja'
import { COBRE, dentro, puxar } from '../apoioDaTransmissao'
import { caixa, capsula, elipse, menos, uniao, type Ponto } from '../formas'
import { BRASA, BRASA_CLARA, FULIGEM, juntos, naCupula, naMedida, noTubo, porCanoFino, porCorpoDeitado, porCinta, porManometro, porRachadura, porRebites, rebitesNaReta, type Desenho, type Estado, type PecaDaVersao, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import {
  ACO_ESCURO, bate, BORRACHA, CARGA_DE_MADEIRA, corre, emTijolos, encardido, LAMPADA_VERDE, METAL_CLARO, METAL_LIQUIDO, OLEO_GROSSO, pisca, porBoca, porFarol, porPocaDeOleo, porSapata, sujo,
} from './apoio'

// ---------- a esteira ----------

const M_ESTEIRA: Ponto = [4, 1.2]
const ESTEIRA = naMedida(...M_ESTEIRA)
/** A lona vai de uma tampa à outra. A carga para no meio de cada tampa, que é mais larga que ela: some inteira antes de voltar ao começo. */
const LONA = { meia: 20, ate: 104 } as const
const TAMPA = 32
const CORRIDA = M_ESTEIRA[0] * 56 - 4 - TAMPA
const PASSO_DA_TALA = 14
const VOLTA_DA_ESTEIRA = 9

const mesaDaEsteira = (estado: Estado): Desenho => (o, a, _b, { m }) => {
  o.sombra(caixa(-a + 3, -27, a - 3, 27, 3), 14)
  for (const [i, x] of [-84, -28, 28, 84].entries()) o.bloco(caixa(x - 5, -30, x + 5, 30, 1.6), 0, 7, m.corpo, 2 + i, { camada: 1, bisel: 1, contorno: 0.46 })
  o.bloco(caixa(-LONA.ate, -LONA.meia, LONA.ate, LONA.meia, 2), 7, 11, BORRACHA, 8, { camada: 2, bisel: 0.6, contorno: 0.4, pincel: encardido(estado === 'nova' ? 0 : 0.5, 8) })
}
/** As talas da lona: uma peça só, que anda um passo e recomeça igual, com as das pontas sempre debaixo das tampas. */
const talasDaEsteira: Desenho = (o) => {
  for (let x = -LONA.ate + PASSO_DA_TALA / 2; x < LONA.ate; x += PASSO_DA_TALA) o.chapa(caixa(x - 1.5, -LONA.meia + 1.5, x + 1.5, LONA.meia - 1.5, 0.6), 11.2, [0x62, 0x5e, 0x5a], 12, { camada: 3, contorno: 0.24, bisel: 0.4 })
}
/** As guardas dos lados com os rolos, e as duas tampas por onde a carga entra e sai. */
const guardasDaEsteira = (estado: Estado): Desenho => (o, a, _b, { m }) => {
  const uso = sujo(estado, 21)
  for (const [i, y] of [-24, 24].entries()) {
    o.bloco(caixa(-a + 2, y - 4, a - 2, y + 4, 1.6), 7, 19, m.corpo, 20 + i, { camada: 7, bisel: 1.4, contorno: 0.48, metal: 0.22, pincel: uso })
    for (let x = -91; x <= 92; x += 26) o.bloco(elipse(x, y, 2.6, 2.6), 19, 21, m.friso, 24 + i, { camada: 7, bisel: 0.9, contorno: 0.44, metal: 0.4 })
  }
  for (const lado of [-1, 1]) {
    const [x0, x1] = lado < 0 ? [-a + 2, -a + 2 + TAMPA] : [a - 2 - TAMPA, a - 2]
    o.sombra(caixa(x0, -26, x1, 26, 3), 30, 0.2, true)
    o.bloco(caixa(x0, -29, x1, 29, 3), 19, 34, m.corpo, 30 + lado, { camada: 8, bisel: 2.2, contorno: 0.5, metal: 0.24, pincel: uso })
    // A cortina de tiras na boca da tampa, e a faixa de aviso.
    const boca = lado < 0 ? x1 : x0
    o.bloco(caixa(boca - 2.6, -26, boca + 2.6, 26, 0.8), 32, 35, m.pintura, 34 + lado, { camada: 8, bisel: 0.6, contorno: 0.42, pincel: (x, y, s, _z, topo) => { if (topo && naRepeticao(x + y, 12) < 6) puxar(s, FULIGEM, 0.8) } })
    porRebites(o, rebitesNaReta([(x0 + x1) / 2, -23], [(x0 + x1) / 2, 23], 5, 1.5), 34, m.friso, 38 + lado, 8)
  }
}

type Carga = (o: Obra, n: number) => void
const caixote: Carga = (o, n) => {
  const r = 11 + sorteado(n) * 2.4
  o.sombra(caixa(-r, -r, r, r, 1.4), 7, 0.24)
  o.bloco(caixa(-r, -r, r, r, 1.4), 12, 25, CARGA_DE_MADEIRA, n, { camada: 5, bisel: 1.6, contorno: 0.5, tabua: 7 })
  for (const y of [-r * 0.62, r * 0.62]) o.bloco(caixa(-r, y - 2, r, y + 2, 0.6), 25, 26.4, [0x86, 0x66, 0x44], n + 1, { camada: 5, bisel: 0.7, contorno: 0.44 })
}
const monteDeCarvao: Carga = (o, n) => {
  for (let i = 0; i < 9; i += 1) {
    const [x, y, r] = [(sorteado(n + i) - 0.5) * 16, (sorteado(n + i * 3 + 1) - 0.5) * 24, 4 + sorteado(n + i * 5) * 3.4]
    o.em(x, y, sorteado(n + i * 7) * 6).bloco(uniao(caixa(-r, -r * 0.7, r * 0.7, r * 0.8, 1), caixa(-r * 0.5, -r, r, r * 0.5, 1)), 12, 17 + i * 0.7, i % 3 === 0 ? [0x74, 0x74, 0x78] : [0x5e, 0x5d, 0x61], n + i, { camada: 5, bisel: 2.2, contorno: 0.5 })
  }
}
const virabrequim: Carga = (o, n) => {
  o.sombra(caixa(-6, -14, 6, 14, 3), 5, 0.24)
  o.bloco(capsula(0, -15, 0, 15, 3.4), 12, 19, ACO, n, { camada: 5, bisel: 1.6, contorno: 0.5, metal: 0.4, pincel: noTubo([[0, -15], [0, 15]], 3.4) })
  for (const [i, y] of [-9, -1, 7].entries()) o.bloco(elipse(i % 2 === 0 ? 3 : -3, y + 1, 7, 3.6), 13, 22, [0x86, 0x8a, 0x8c], n + 1 + i, { camada: 5, bisel: 1.6, contorno: 0.5, metal: 0.36 })
}

function esteira(carga: Carga | null, quantas: number, estado: Estado): VersaoDaMaquina {
  const daCarga = (i: number): PecaDaVersao => {
    const parte = (i + 0.5) / quantas
    return { desenhar: (o) => carga?.(o.em((parte - 0.5) * CORRIDA, (sorteado(i * 3 + 5) - 0.5) * 5, (sorteado(i * 7) - 0.5) * 0.3), 50 + i * 20), animacao: corre(M_ESTEIRA, [CORRIDA, 0], VOLTA_DA_ESTEIRA, parte) }
  }
  if (carga === null) return ESTEIRA.versao((o, a, b, c) => {
    mesaDaEsteira(estado)(o, a, b, c)
    talasDaEsteira(o, a, b, c)
    caixote(o.em(-46, 2, 0.24), 61)
    guardasDaEsteira(estado)(o, a, b, c)
    porPocaDeOleo(o, 30, 4, 11, 66, 11.6, 4)
  })
  return ESTEIRA.versao(mesaDaEsteira(estado), {
    pecas: [
      { desenhar: talasDaEsteira, animacao: corre(M_ESTEIRA, [PASSO_DA_TALA, 0], (VOLTA_DA_ESTEIRA * PASSO_DA_TALA) / CORRIDA, 0.5) },
      ...Array.from({ length: quantas }, (_nada, i) => daCarga(i)),
      { desenhar: guardasDaEsteira(estado), animacao: ESTEIRA.anda(0, 0, VOLTA_DA_ESTEIRA) },
    ],
  })
}

export const esteiraDeCarga: VersoesDaMaquina = {
  caixas: esteira(caixote, 4, 'nova'),
  carvao: esteira(monteDeCarvao, 6, 'gasta'),
  pecas: esteira(virabrequim, 6, 'nova'),
  parada: esteira(null, 0, 'quebrada'),
}

// ---------- a prensa ----------

const M_PRENSA: Ponto = [2.4, 2.4]
const PRENSA = naMedida(...M_PRENSA)
const CURSO_DA_PRENSA = 20

const corpoDaPrensa = (estado: Estado): Desenho => (o, a, b, { m, apagada }) => {
  const uso = sujo(estado, 31)
  porSapata(o, a - 3, b - 3, 5, estado, 1)
  if (estado !== 'nova') porPocaDeOleo(o, 40, 50, 13, 6, 5.4, 1)
  o.sombra(caixa(-54, -58, 54, 52, 4), 30, 0.22, true)
  // A bigorna embaixo, com a peça em brasa em cima.
  o.bloco(caixa(-46, 26, 46, 54, 4), 5, 18, m.corpo, 10, { camada: 2, bisel: 2.4, contorno: 0.5, metal: 0.22, pincel: uso })
  o.bloco(caixa(-26, 22, 26, 38, 2), 18, 24, ACO_ESCURO, 12, { camada: 2, bisel: 1.4, contorno: 0.48, metal: 0.3 })
  const quente = estado !== 'quebrada' && apagada !== true
  o.bloco(caixa(-15, 17, 15, 27, 3), 24, 29, quente ? BRASA : ACO_ESCURO, 14, { camada: 3, bisel: 1.4, contorno: 0.44, luz: quente ? 0.2 : 0, pincel: (x, y, s) => { if (quente) puxar(s, BRASA_CLARA, 0.8 * dentro(Math.hypot(x / 15, (y - 22) / 6) - 0.7, 0.4)) } })
  // As quatro colunas em que o cabeçote corre.
  for (const [i, x] of [-42, 42].entries()) porCorpoDeitado(o, [x, -40], [x, 34], 6, [18, 32], ACO, 20 + i, { camada: 4 })
}
const cabecoteDaPrensa = (estado: Estado): Desenho => (o, _a, _b, { m }) => {
  const uso = sujo(estado, 33)
  // A haste brilhante que sai do cilindro, e o martelo que ela empurra.
  o.bloco(caixa(-10, -34, 10, -8, 2), 28, 40, ACO, 30, { camada: 5, bisel: 1.2, contorno: 0.46, metal: 0.44, pincel: noTubo([[0, -34], [0, -8]], 10) })
  o.bloco(caixa(-52, -18, 52, 0, 4), 28, 46, m.pintura, 32, { camada: 6, bisel: 2.6, contorno: 0.5, metal: 0.16, pincel: juntos(uso, (x, y, s, _z, topo) => { if (topo && y > -6 && naRepeticao(x + y, 13) < 6.5) puxar(s, FULIGEM, 0.72) }) })
  o.bloco(caixa(-20, -2, 20, 5, 1.6), 26, 38, ACO_ESCURO, 34, { camada: 6, bisel: 1.2, contorno: 0.5, metal: 0.36 })
  for (const x of [-42, 42]) o.bloco(elipse(x, -9, 8, 8), 46, 49, m.friso, 36, { camada: 6, bisel: 1.4, contorno: 0.48, metal: 0.36 })
}
const cilindroDaPrensa = (estado: Estado): Desenho => (o, _a, _b, { m, apagada }) => {
  const uso = sujo(estado, 35)
  o.bloco(caixa(-54, -62, 54, -36, 4), 18, 48, m.corpo, 40, { camada: 7, bisel: 2.8, contorno: 0.52, metal: 0.22, pincel: uso })
  o.bloco(elipse(0, -46, 19, 17), 48, 60, m.corpo, 42, { camada: 7, bisel: 2.6, contorno: 0.5, metal: 0.26, pincel: naCupula(0, -46, 19, 17, undefined, 0.22) })
  porRebites(o, rebitesNaReta([-48, -40], [48, -40], 9, 1.5), 48, m.friso, 44, 7)
  porCanoFino(o, [[-46, -52], [-22, -52]], 3, 48, COBRE, 46, { camada: 7 })
  porManometro(o, 36, -51, 7, 48, 52, estado === 'nova' ? -0.7 : -2.5, 8)
  porFarol(o, 48, -57, 3.4, 47, 56, 8, estado === 'nova' && apagada !== true, LAMPADA_VERDE)
}
const prensaQue = (estado: Estado, segundos: number) => PRENSA.versao(corpoDaPrensa(estado), {
  pecas: [
    { desenhar: cabecoteDaPrensa(estado), animacao: bate(M_PRENSA, [0, CURSO_DA_PRENSA], segundos) },
    { desenhar: cilindroDaPrensa(estado), animacao: PRENSA.anda(0, 0, segundos) },
  ],
})
export const prensaHidraulica: VersoesDaMaquina = {
  batendo: prensaQue('nova', 2.6),
  gasta: prensaQue('gasta', 3.6),
  travada: PRENSA.versao((o, a, b, c) => {
    corpoDaPrensa('quebrada')(o, a, b, c)
    cabecoteDaPrensa('quebrada')(o.em(3, 8, 0.07), a, b, c)
    cilindroDaPrensa('quebrada')(o, a, b, c)
    porRachadura(o, [[-12, -56], [-4, -48], [-10, -42], [2, -36]], 60, 60, { camada: 9 })
    porPocaDeOleo(o, -10, 40, 15, 64, 24.4, 4)
  }),
}

// ---------- o forno ----------

const M_FORNO: Ponto = [4, 3]
const FORNO = naMedida(...M_FORNO)
/** A calha por onde o metal corre, da boca do forno ao molde. */
const CALHA: readonly Ponto[] = [[8, 34], [60, 34], [60, 58]]

const corpoDoForno = (estado: Estado): Desenho => (o, a, b, { m, apagada }) => {
  const aceso = estado !== 'quebrada' && apagada !== true
  porSapata(o, a - 3, b - 3, 6, estado, 1)
  o.sombra(caixa(-104, -70, 14, 66, 8), 42, 0.24, true)
  // O corpo de tijolo refratário, atracado por cintas de aço.
  o.bloco(caixa(-104, -70, 14, 66, 10), 6, 44, m.tijolo, 10, { camada: 2, bisel: 3, contorno: 0.48, pincel: juntos(emTijolos(3), sujo(estado, 41), (x, y, s) => { puxar(s, FULIGEM, 0.5 * dentro(Math.hypot((x + 45) / 60, (y + 6) / 56) - 0.55, 0.5)) }) })
  for (const [i, x] of [-88, -45, -2].entries()) o.bloco(caixa(x - 4, -72, x + 4, 68, 1), 44, 47, m.corpo, 14 + i, { camada: 2, bisel: 1, contorno: 0.48, metal: 0.26, pincel: sujo(estado, 42) })
  for (const [i, y] of [-52, 48].entries()) { o.bloco(caixa(-106, y - 4, 16, y + 4, 1), 46, 49, m.corpo, 18 + i, { camada: 2, bisel: 1, contorno: 0.48, metal: 0.26 }); porRebites(o, rebitesNaReta([-88, y], [-2, y], 3, 2), 49, m.friso, 20 + i, 2) }
  // A abóbada com a boca de carregar: dentro dela, o banho de metal.
  o.bloco(elipse(-45, -4, 41, 36), 44, 54, m.tijolo, 24, { camada: 3, bisel: 3, contorno: 0.5, pincel: juntos(naCupula(-45, -4, 41, 36, undefined, 0.2), emTijolos(5)) })
  o.bloco(menos(elipse(-45, -4, 28, 23), elipse(-45, -4, 22, 17.5)), 54, 58, m.corpo, 26, { camada: 3, bisel: 1.4, contorno: 0.5, metal: 0.26 })
  o.chapa(elipse(-45, -4, 22, 17.5), 54.4, aceso ? METAL_LIQUIDO : [0x34, 0x2e, 0x2c], 28, { camada: 3, contorno: 0.5, pincel: (x, y, s) => { if (aceso) puxar(s, METAL_CLARO, 0.9 * dentro(Math.hypot((x + 45) / 22, (y + 4) / 17.5) - 0.45, 0.5)) } })
  // A chaminé do forno, a bica e a calha de ferro com o fundo do metal.
  porBoca(o, -84, -54, 15, 52, m.corpo, 32, 4)
  o.bloco(caixa(2, 24, 22, 44, 3), 10, 26, m.corpo, 36, { camada: 4, bisel: 1.6, contorno: 0.5, metal: 0.24 })
  const leito = (r: number) => uniao(capsula(...CALHA[0], ...CALHA[1], r), capsula(...CALHA[1], ...CALHA[2], r))
  o.bloco(leito(9), 6, 18, m.corpo, 40, { camada: 4, bisel: 1.6, contorno: 0.5, metal: 0.22, pincel: sujo(estado, 43) })
  o.chapa(leito(5), 18.3, aceso ? METAL_LIQUIDO : [0x4a, 0x40, 0x3a], 42, { camada: 4, contorno: 0.44 })
  // Os moldes em fila torta, o que recebe cheio e os outros já duros.
  for (const [i, [x, y, cheio]] of ([[60, 62, 1], [88, 56, 0], [92, 30, 0]] as const).entries()) {
    o.em(x, y, i * 0.07).bloco(caixa(-12, -9, 12, 9, 2), 6, 15, ACO_ESCURO, 46 + i * 2, { camada: 5, bisel: 1.6, contorno: 0.5, metal: 0.24 })
    o.em(x, y, i * 0.07).chapa(caixa(-8, -5.4, 8, 5.4, 1.6), 15.3, cheio === 1 && aceso ? METAL_LIQUIDO : [0x7a, 0x6a, 0x5e], 47 + i * 2, { camada: 5, contorno: 0.44 })
  }
  // O ventilador do ar e o painel, do lado oposto.
  porCorpoDeitado(o, [44, -52], [92, -52], 15, [6, 32], m.corpo, 54, { camada: 3, mais: sujo(estado, 44) })
  porCinta(o, [44, -52], [92, -52], 0.5, 15, 32, m.friso, 58, 5, 3)
  porCanoFino(o, [[44, -52], [12, -52]], 7, 12, m.corpo, 60, { camada: 3 })
  porManometro(o, 78, -52, 8, 34, 66, aceso ? -0.4 : -2.5, 4)
  if (aceso) o.chapa(elipse(46, 40, 60, 38), 6.4, METAL_CLARO, 70, { camada: 2, alfa: 0.2, contorno: 0, bisel: 0, suave: 16, pincel: (_x, _y, s) => { s[4] = 0.6 } })
}
/** O claro que corre na calha: três gotas compridas, uma atrás da outra. */
const correnteza = (i: number): PecaDaVersao => ({
  desenhar: (o) => { o.chapa(capsula(26, 34, 40, 34, 2.4), 18.7, METAL_CLARO, 80 + i, { camada: 5, contorno: 0, bisel: 0, alfa: 0.86, suave: 1.6 }) },
  animacao: { animador: 'passa', pivo: { x: 0.5, y: 0.5 }, periodoMs: 1800, curso: { x: 40 / (M_FORNO[0] * 56), y: 0, parte: i / 3 } },
})
const bolhas = (fase: number): Desenho => (o) => { for (const [i, [x, y, r]] of ([[-52, -10, 3], [-38, 2, 2.4], [-46, 6, 2], [-34, -9, 1.8]] as const).entries()) if (i % 2 === fase) o.chapa(elipse(x, y, r, r * 0.8), 54.8, [0xff, 0xec, 0xbe], 86 + i, { camada: 4, contorno: 0, bisel: 0, alfa: 0.8, suave: 1 }) }

const fornoQue = (estado: Estado) => FORNO.versao(corpoDoForno(estado), {
  pecas: [correnteza(0), correnteza(1), correnteza(2), { desenhar: bolhas(0), animacao: pisca(M_FORNO, [-45, -4], 1.1) }, { desenhar: bolhas(1), animacao: pisca(M_FORNO, [-45, -4], 1.7) }].map((p) => ({ ...p, efeito: 'fornalha' as const })),
  vapor: { x: -84, y: -54, fumaca: 'escura' },
})
export const fornoDeFundicao: VersoesDaMaquina = {
  aceso: fornoQue('nova'),
  gasto: fornoQue('gasta'),
  apagado: FORNO.versao((o, a, b, c) => { corpoDoForno('quebrada')(o, a, b, c); porRachadura(o, [[-100, 10], [-86, 16], [-90, 28], [-72, 34], [-70, 50]], 50, 90, { camada: 5, r: 2 }) }),
}

// ---------- a ponte rolante ----------

const M_PONTE: Ponto = [8, 3]
const PONTE = naMedida(...M_PONTE)
const [VIGA, CURSO_DO_CARRO] = [22, 250] as const

const vigasDaPonte = (estado: Estado): Desenho => (o, a, b, { m }) => {
  const uso = encardido(estado === 'nova' ? 0.1 : 0.7, 51)
  for (const lado of [-1, 1]) {
    // O trilho em que a ponte corre, e a cabeceira com as rodas.
    const x = lado * (a - 13)
    o.bloco(caixa(x - 7, -b + 2, x + 7, b - 2, 1), 60, 64, ACO_ESCURO, 4 + lado, { camada: 1, bisel: 1, contorno: 0.48, metal: 0.26, pincel: (px, _py, s, _z, topo) => { if (topo) s[3] += 0.22 * dentro(Math.abs(px - x) - 1.6, 0.8) } })
    o.bloco(caixa(x - 10, -40, x + 10, 40, 3), 64, 78, m.pintura, 8 + lado, { camada: 2, bisel: 2, contorno: 0.5, metal: 0.16, pincel: uso })
    for (const y of [-31, 31]) o.bloco(caixa(x - 5, y - 7, x + 5, y + 7, 2), 78, 82, ACO, 12 + lado, { camada: 2, bisel: 1.2, contorno: 0.48, metal: 0.36 })
  }
  for (const [i, y] of [-VIGA, VIGA].entries()) {
    o.sombra(caixa(-a + 20, y - 8, a - 20, y + 8, 1), 60, 0.16, true)
    o.bloco(caixa(-a + 20, y - 8, a - 20, y + 8, 1.4), 66, 84, m.pintura, 16 + i, {
      camada: 3, bisel: 1.8, contorno: 0.5, metal: 0.16,
      pincel: juntos(uso, (x, py, s, _z, topo) => {
        if (!topo) return
        s[3] += 0.18 * dentro(Math.abs(py - y) - 1.6, 0.8)
        s[3] -= 0.14 * dentro(Math.abs(naRepeticao(x, 40) - 20) - 0.8, 0.8)
        if (Math.abs(x) > a - 58 && naRepeticao(x + py, 14) < 7) puxar(s, FULIGEM, 0.78)
      }),
    })
  }
}
const carroDaPonte = (comCarga: boolean, estado: Estado, x: number): Desenho => (o, _a, _b, { m }) => {
  const q = o.em(x, 0)
  q.bloco(caixa(-24, -31, 24, 31, 3), 84, 92, m.corpo, 30, { camada: 5, bisel: 1.8, contorno: 0.5, metal: 0.24, pincel: sujo(estado, 53) })
  // O tambor do cabo, o motor e o gancho que desce no vão entre as vigas.
  porCorpoDeitado(q, [-15, -12], [15, -12], 9, [92, 106], m.friso, 34, { camada: 6, mais: (px, _py, s, _z, topo) => { if (topo && naRepeticao(px, 3.4) < 1) s[3] -= 0.24 } })
  porCorpoDeitado(q, [-16, 18], [6, 18], 7, [92, 104], m.corpo, 38, { camada: 6 })
  if (comCarga) {
    q.sombra(caixa(-30, -13, 30, 15, 2), 40, 0.22, true)
    q.bloco(caixa(-30, -10, 30, 12, 3), 96, 112, ACO, 42, { camada: 7, bisel: 2.4, contorno: 0.5, metal: 0.3 })
    for (const y of [-5, 1, 7]) q.bloco(capsula(-26, y, 26, y, 2), 112, 114, [0x86, 0x8a, 0x8c], 44, { camada: 7, bisel: 0.9, contorno: 0.44, metal: 0.36 })
    for (const dx of [-18, 18]) q.bloco(caixa(dx - 2.4, -12, dx + 2.4, 14, 0.8), 112, 116, OLEO_GROSSO, 46, { camada: 7, bisel: 0.7, contorno: 0.44 })
  } else {
    q.bloco(caixa(-5, -4, 5, 8, 2), 92, 100, m.pintura, 42, { camada: 7, bisel: 1.4, contorno: 0.5, metal: 0.2 })
    q.bloco(menos(elipse(0, 14, 8, 8), uniao(elipse(0, 14, 4.2, 4.2), caixa(-9, 12, -1, 17, 0))), 90, 95, ACO, 44, { camada: 7, bisel: 1.2, contorno: 0.5, metal: 0.4 })
  }
}
const ponteQue = (comCarga: boolean, estado: Estado) => PONTE.versao(vigasDaPonte(estado), { pecas: [{ desenhar: carroDaPonte(comCarga, estado, -CURSO_DO_CARRO / 2), animacao: PONTE.anda(CURSO_DO_CARRO, 0, comCarga ? 18 : 14) }] })
export const ponteRolante: VersoesDaMaquina = {
  andando: ponteQue(false, 'nova'),
  comCarga: ponteQue(true, 'gasta'),
  parada: PONTE.versao((o, a, b, c) => {
    vigasDaPonte('quebrada')(o, a, b, c)
    carroDaPonte(false, 'quebrada', 74)(o, a, b, c)
    porRachadura(o, [[-60, -28], [-52, -22], [-58, -16]], 84, 60, { camada: 5 })
  }),
}
