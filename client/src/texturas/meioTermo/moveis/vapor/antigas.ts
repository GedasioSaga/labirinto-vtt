/**
 * AS VERSÕES NOVAS DAS PEÇAS QUE JÁ EXISTIAM (29/12/2026, o céu steampunk): a caldeira rachada, a bomba vazando, o fole de fábrica e o rasgado, o
 * painel de manômetros e o estourado, o respiro que solta vapor e a chaminé de latão. O desenho de antes não muda: a versão nova o usa por baixo ou é
 * desenhada do zero na mesma pegada e com os mesmos materiais da ficha.
 */
import { tinta, type Obra } from '../apoioDaLoja'
import { LATAO } from '../apoioDaTransmissao'
import { naPegada } from '../apoioDaCasaEDoHospital'
import { montarBombaParada } from '../bombaDePistao'
import { montarCaldeiraAVaporFria } from '../caldeiraAVapor'
import type { MontarMovel } from '../contexto'
import { montarFole } from '../fole'
import { anel, barra, cadeia, caixa, capsula, elipse, poligono, uniao, type Ponto } from '../formas'
import { montarPainelDeValvulas } from '../painelDeValvulas'
import { ANIMACAO_DO_RESPIRO_BLINDADO, montarRespiroBlindadoPersiana } from '../respiroBlindado'
import {
  AGUA_VIVA, COR_DO_VAPOR, FULIGEM, naCupula, naMedida, noTubo, porCanoFino, porManometro, porRachadura, porRebites, porRegistro, porSombraEmCima, rebitarCaixa, rebitesEmRoda, rebitesNaReta,
  type Desenho, type VersaoDaMaquina,
} from './apoio'

const parada = (inteira: MontarMovel, vapor: VersaoDaMaquina['vapor'] = null): VersaoDaMaquina => ({ inteira, mexe: null, vapor })
/** O desenho de antes com alguma coisa por cima, na régua das casas dele. */
const porCimaDe = (antes: MontarMovel, [largura, altura]: Ponto, desenhar: Desenho): MontarMovel => (c, cena) => { antes(c, cena); naPegada(largura, altura, desenhar)(c, cena) }
const vaporEm = (casas: Ponto, x: number, y: number): VersaoDaMaquina['vapor'] => naMedida(...casas).versao(() => {}, { vapor: { x, y } }).vapor

/** A poça de água quente, clara e sem borda dura. */
const porPoca = (o: Obra, x: number, y: number, rx: number, ry: number, n: number): void => {
  o.chapa(uniao(elipse(x, y, rx, ry), elipse(x + rx * 0.7, y + ry * 0.5, rx * 0.5, ry * 0.56)), 0.2, AGUA_VIVA, n, { camada: 1, alfa: 0.42, contorno: 0.2, suave: 1.4 })
}

// ---------- a caldeira a vapor e a bomba de pistão ----------

const CALDEIRA: Ponto = [2, 1.5]
export const caldeiraRachada = parada(porCimaDe(montarCaldeiraAVaporFria, CALDEIRA, (o) => {
  porPoca(o, -22, 34, 20, 6, 2)
  porRachadura(o, [[-30, -22], [-24, -13], [-29, -4], [-20, 5], [-24, 15]], 40, 4, { camada: 7, r: 1.7 })
  porRachadura(o, [[-20, 5], [-11, 9]], 40, 6, { camada: 7, r: 1.2 })
}), vaporEm(CALDEIRA, -25, -4))

const BOMBA: Ponto = [3, 2]
export const bombaVazando = parada(porCimaDe(montarBombaParada, BOMBA, (o) => {
  porPoca(o, -30, 50, 34, 7, 2)
  porRachadura(o, [[-64, -24], [-56, -14], [-62, -4], [-52, 8], [-57, 20]], 60, 4, { camada: 7, r: 2 })
}), vaporEm(BOMBA, -57, -6))

// ---------- o fole ----------

export const foleDeFabrica = parada(naPegada(2.4, 1.2, (o, _a, _b, { m }) => {
  o.sombra(caixa(-56, -30, 42, 30, 8), 22)
  // O cavalete, o corpo sanfonado de couro e as duas tábuas que o apertam.
  for (const [i, x] of [-38, 18].entries()) o.bloco(caixa(x - 5, -33, x + 5, 33, 2), 0, 8, m.madeira, 2 + i, { camada: 1, bisel: 1.6, contorno: 0.5 })
  const gota = poligono([[-58, -16], [-46, -29], [-6, -30], [34, -13], [40, 0], [34, 13], [-6, 30], [-46, 29], [-58, 16]])
  o.bloco(gota, 6, 18, [0x7a, 0x54, 0x3e], 6, { camada: 2, bisel: 2.6, contorno: 0.54, pincel: (x, y, s, _z, topo) => { if (!topo) s[3] -= 0.12; else s[3] -= (0.12 * (x + y)) / 60 } })
  for (const [i, z] of [9, 13, 17].entries()) o.chapa(cadeia([[-57, -15 + i], [-46, -28 + i], [-6, -29 + i], [33, -13 + i]], 0.9), z, [0x5a, 0x3e, 0x30], 9 + i, { camada: 2, contorno: 0.2 })
  const tampo = poligono([[-52, -13], [-43, -23], [-6, -24], [28, -9], [32, 0], [28, 9], [-6, 24], [-43, 23], [-52, 13]])
  o.bloco(tampo, 18, 22, m.madeira, 14, { camada: 3, bisel: 1.8, contorno: 0.54, pincel: (_x, y, s, _z, topo) => { if (topo && Math.abs(Math.abs(y) - 8) < 0.7) s[3] -= 0.32 } })
  porRebites(o, uniao(rebitesNaReta([-44, -19.6], [-8, -20.4], 7, 1.5), rebitesNaReta([-44, 19.6], [-8, 20.4], 7, 1.5)), 22, LATAO, 18, 3)
  // A válvula de ar no meio do tampo e o bico de latão.
  o.bloco(elipse(-26, 0, 8, 8), 22, 25, LATAO, 20, { camada: 4, bisel: 1.8, contorno: 0.52, metal: 0.4 })
  o.chapa(elipse(-26, 0, 4.4, 4.4), 25.2, FULIGEM, 22, { camada: 4, contorno: 0.4 })
  o.bloco(poligono([[36, -8], [54, -5], [64, -4], [64, 4], [54, 5], [36, 8]]), 8, 18, LATAO, 24, { camada: 4, bisel: 1.6, contorno: 0.54, metal: 0.4, pincel: noTubo([[36, 0], [64, 0]], 7) })
  // A alavanca comprida que um ajudante puxa, com o punho.
  porSombraEmCima(o, barra(-6, 8, -52, 30, 5), 22, 28, 4)
  o.bloco(barra(4, 0, -56, 24, 5.4), 26, 31, m.madeira, 30, { camada: 5, bisel: 1.6, contorno: 0.54, eixo: 2.76 })
  o.bloco(elipse(4, 0, 4.4, 4.4), 28, 34, LATAO, 32, { camada: 6, bisel: 1.6, contorno: 0.5, metal: 0.4 })
  o.bloco(capsula(-60, 19, -54, 30, 3.2), 27, 33, [0x9a, 0x4c, 0x40], 34, { camada: 6, bisel: 1.6, contorno: 0.52 })
}))

export const foleRasgado = parada(porCimaDe(montarFole, [1.5, 0.7], (o) => {
  const rasgo = poligono([[-26, -10], [-18, -13], [-8, -9], [-2, -12], [4, -5], [-6, -2], [-12, -5], [-20, -3]])
  o.chapa(rasgo, 26, FULIGEM, 2, { camada: 7, contorno: 0.56, pincel: (x, _y, s) => { if (Math.floor((x + 40) / 3.4) % 2 === 0) s[3] += 0.1 } })
  for (const [i, [x, y, ang]] of ([[-19, -13, 0.4], [-3, -4, 2.4]] as const).entries()) o.em(x, y, ang).bloco(poligono([[-5, -2], [4, -3], [6, 1], [-3, 3]]), 26, 28, [0x92, 0x66, 0x48], 4 + i, { camada: 7, bisel: 0.9, contorno: 0.5 })
}))

// ---------- o painel de válvulas ----------

const PAINEL: Ponto = [2, 1]
/** Quatro mostradores grandes numa chapa só, com a fila de registros embaixo e o cano que liga tudo. */
export const painelDeManometros = parada(naPegada(...PAINEL, (o, _a, _b, { m }) => {
  o.sombra(caixa(-53, -25, 53, 25, 4), 8)
  o.bloco(caixa(-53, -25, 53, 25, 4), 0, 7, m.painel, 2, { camada: 1, bisel: 2, contorno: 0.54, metal: 0.22 })
  rebitarCaixa(o, [-49, -21, 49, 21], 7, 14, m.ferragens, 4, 2)
  porCanoFino(o, [[-56, 12], [56, 12]], 4, 7, m.canos, 8, { camada: 2 })
  for (const [i, [x, rumo]] of ([[-36, -0.6], [-12, -1.5], [12, -2.2], [36, -1]] as const).entries()) {
    porCanoFino(o, [[x, 12], [x, -6]], 2.4, 7, m.canos, 12 + i * 2, { camada: 2, flanges: false })
    porManometro(o, x, -8, 9.4, 12, 20 + i * 4, rumo, 4)
    porRegistro(o, x, 13, 7.4, 17, 40 + i * 5, { camada: 5, giro: 0.2 + i })
  }
}))

export const painelEstourado = parada(porCimaDe(montarPainelDeValvulas, PAINEL, (o, _a, _b, { m }) => {
  porPoca(o, 14, 27, 22, 5, 2)
  o.chapa(uniao(elipse(4, -4, 17, 12), elipse(16, 5, 9, 8)), 20, FULIGEM, 4, { camada: 6, alfa: 0.4, contorno: 0, suave: 3 })
  o.chapa(poligono([[-8, -10], [0, -5], [4, -13], [9, -4], [19, -6], [12, 2], [17, 9], [6, 6], [-1, 11], [-3, 2], [-12, 1]]), 20.4, FULIGEM, 6, { camada: 6, contorno: 0.6 })
  // O cano que se soltou, dobrado para fora da chapa.
  porCanoFino(o, [[7, 1], [18, -6], [27, -18], [40, -20]], 3, 22, m.canos, 8, { camada: 7 })
  porRachadura(o, [[-44, -14], [-37, -9], [-40, -3]], 20, 12, { camada: 6, r: 0.8, fundo: [0x6c, 0x74, 0x74] })
}), vaporEm(PAINEL, 5, 0))

// ---------- o respiro ----------

const RESPIRO: Ponto = [1, 1]
export const respiroSoltandoVapor: VersaoDaMaquina = {
  // A baforada clara do desenho é a que fica quando ninguém anima: a da tela sobe por cima.
  inteira: porCimaDe(montarRespiroBlindadoPersiana, RESPIRO, (o) => {
    porPoca(o, 2, 20, 12, 3.4, 2)
    for (const [i, [x, y, rx, ry]] of ([[-6, -4, 10, 7], [5, -10, 9, 7], [-2, -17, 8, 5]] as const).entries()) o.chapa(elipse(x, y, rx, ry), 30 + i * 4, [0xe2, 0xe0, 0xda], 6 + i, { camada: 7 + i, alfa: 0.3, contorno: 0, suave: 4 })
  }),
  mexe: null,
  vapor: { animacao: ANIMACAO_DO_RESPIRO_BLINDADO, escala: 'quadrada', cor: COR_DO_VAPOR, efeito: 'vapor' },
}

// ---------- a chaminé de latão ----------

const CHAMINE: Ponto = [3, 3]
const [PE, TUBO, BOCA] = [74, 62, 39]
export const chamineDeLatao = parada(naPegada(...CHAMINE, (o, _a, _b, { m }) => {
  const oito = (r: number) => poligono(Array.from({ length: 8 }, (_, i): Ponto => [Math.cos(Math.PI / 8 + (i * Math.PI) / 4) * r, Math.sin(Math.PI / 8 + (i * Math.PI) / 4) * r]))
  o.sombra(oito(PE), 20)
  o.sombra(elipse(0, 0, TUBO, TUBO), 150, 0.2, true)
  o.bloco(oito(PE), 0, 14, m.corpo, 2, { camada: 1, bisel: 3, contorno: 0.54, metal: 0.22 })
  porRebites(o, rebitesEmRoda(0, 0, PE - 8, 24, 2), 14, m.cinta, 4, 1)
  // O tubo afina em três anéis de latão, cada um com a emenda rebitada, até o lábio virado da boca.
  for (const [i, r] of [TUBO, TUBO - 9, TUBO - 18].entries()) {
    const [z0, z1] = [14 + i * 40, 54 + i * 40]
    o.bloco(elipse(0, 0, r, r), z0, z1, LATAO, 6 + i * 3, { camada: 2 + i, bisel: 1.8, contorno: 0.5, metal: 0.3, pincel: (x, y, s, _z, topo) => { if (topo) s[3] -= (0.26 * (x + y)) / r } })
    o.bloco(anel(0, 0, r + 1.2, r + 1.2, r - 2, r - 2), z1 - 6, z1 + 1, m.cinta, 7 + i * 3, { camada: 2 + i, bisel: 1.6, contorno: 0.5, metal: 0.36, pincel: (x, y, s, _z, topo) => { if (topo) s[3] -= (0.2 * (x + y)) / r } })
    porRebites(o, rebitesEmRoda(0, 0, r - 4.8, 28 - i * 4, 1.2), z1, m.corpo, 8 + i * 3, 2 + i)
  }
  o.chapa(elipse(0, 0, BOCA, BOCA), 135.4, FULIGEM, 20, {
    camada: 5, contorno: 0.6,
    pincel: (x, y, s) => {
      const r = Math.hypot(x, y)
      // O fundo do tubo: escuro no meio, com a parede de dentro clareando do lado da luz que entra.
      s[3] -= 0.16 - (0.22 * Math.max(0, r - 24) * (x + y)) / ((BOCA - 24) * BOCA)
      if (r < 24) tinta(s, [0x2e, 0x2a, 0x2a])
    },
  })
  // As quatro sapatas que prendem o pé no chão.
  for (let i = 0; i < 4; i += 1) {
    const ang = Math.PI / 4 + (i * Math.PI) / 2
    const [x, y] = [Math.cos(ang), Math.sin(ang)]
    o.bloco(elipse(x * 76, y * 76, 5, 5), 0, 8, m.corpo, 30 + i, { camada: 1, bisel: 1.8, contorno: 0.52, metal: 0.3, pincel: naCupula(x * 76, y * 76, 5, 5) })
  }
}), naMedida(...CHAMINE).versao(() => {}, { vapor: { x: 0, y: 0, fumaca: true } }).vapor)
