/**
 * PEDRA DEBAIXO DA ÁGUA (22/12/2026): a pedra inteira no fundo, vista de cima através da água. Como lê a 25% de zoom: um
 * tampo cinza-azulado mais claro que a água, com a aresta clara do lado da luz, e embaixo à direita o lado escuro que
 * some no fundo. Sem linha d'água em volta: é o que a separa da pedra de margem, que sai da água. Só serve em cima da
 * água.
 *
 * O primeiro desenho era só o vulto, mais escuro que a água: no fundo do lago ele sumia, e no rio lia como sombra de
 * peixe. Quem diz "pedra" é o tampo claro com as facetas; a silhueta sozinha não bastava.
 *
 * TEM LADO CERTO: sem giro, a margem fica no alto do quadro, e a pedra apaga à medida que se afasta dela. O giro e o
 * desenho são independentes.
 */
import { misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { cadeia, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { sorteioDaPeca } from './_folha'
import { comFolga, formaDaPedra, MACIO, noGiro, relevoDaPedra, rochaEscrita, vaosEntre, type PedraEscrita, type PontoDoRelevo } from './_pedrasDeBeira'
import type { Rocha } from './_rocha'
import { carimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 1.2

interface Grupo {
  /** De baixo para cima. A primeira medida é ao longo da margem, a segunda é para longe dela. */
  readonly pedras: readonly PedraEscrita[]
  /** O sorteio dos lados, escolhido para cada grupo: com ponta comprida a pedra volta a ler como peixe. */
  readonly sorte: number
  readonly trinca?: readonly Ponto[]
}

const GRUPOS: readonly Grupo[] = [
  // Pedra avulsa.
  { pedras: [[-1, -1, 24, 18, -8, 11, 'quina']], sorte: 1862, trinca: [[-3, -17], [-6, -11], [-3, -6], [-7, -1]] },
  // Trio de seixos.
  { pedras: [[-3, 13, 7, 6, -10, 4.1, 'quina'], [12, 3, 8.6, 7.2, 20, 4.8, 'quina'], [-9, -7, 11, 9, 0, 6, 'quina']], sorte: 1786 },
  // Três que se afastam da margem.
  { pedras: [[-6, 21, 7.4, 6.4, 10, 4.4, 'quina'], [12, 6.5, 11, 9.4, -14, 6.2, 'quina'], [-9, -13, 16, 12.4, 6, 8, 'quina']], sorte: 1532 },
  // Pé de pedra comprido, em degrau.
  { pedras: [[2, 3, 28, 15, 2, 6.9, 'quina'], [-3, -3.5, 21.5, 11.5, -5, 8.5, 'quina']], sorte: 1674, trinca: [[5, -14], [3, -9], [6, -5], [4, 0]] },
  // Pedra avulsa em cima do degrau.
  { pedras: [[1.5, 1.5, 26, 17, 8, 6.9, 'quina'], [-3, -4, 20, 14, -6, 9.4, 'quina']], sorte: 1424, trinca: [[-9, -15], [-6, -10], [-8, -6], [-4, -2]] },
  // Trio de seixos em fila.
  { pedras: [[-16, -6, 7.6, 6.4, 0, 4.4, 'quina'], [1, -1.5, 9.6, 8, 14, 5.5, 'quina'], [17, 7, 7, 6, -8, 4.1, 'quina']], sorte: 80 },
  // Três espalhadas.
  { pedras: [[9, 18, 9.4, 7.8, 0, 5.3, 'quina'], [-15, 1.5, 12.4, 10, 12, 6.9, 'quina'], [11, -13, 14, 11.2, -10, 7.6, 'quina']], sorte: 1219 },
  // Pé de pedra comprido, com uma pedra na ponta.
  { pedras: [[17.5, 7, 11, 9.8, 0, 6.2, 'quina'], [-6, -2.5, 23, 15.5, -5, 10.1, 'quina']], sorte: 675, trinca: [[-14, -14], [-10, -9], [-12, -5], [-8, 0]] },
]

/** Da aresta na luz ao lado de costas para ela. A escada é larga porque a água come metade dela. */
const ARESTA: Rgb = rgb('#eef5f1')
const TAMPO: Rgb = rgb('#b4c8ce')
const MEIO: Rgb = rgb('#71909b')
const COSTAS: Rgb = rgb('#4d6472')
/** O escuro onde a pedra encosta no fundo. */
const FUNDO: Rgb = rgb('#0e2833')

/** Quanto da pedra a água deixa ver, encostada na margem e longe dela. */
const FORCA_PERTO = 0.55
const FORCA_LONGE = 0.46
/** A aresta passa um tanto disso: igual ao resto, ela sumia na água clara. */
const FORCA_DA_ARESTA = 0.16
const FORCA_DO_FUNDO = 0.56

/** Os lados caem todos por igual: com o da luz mais a prumo que o da sombra, o canto entre os dois era um gancho claro. */
const QUEDA_DO_LADO = 1.45
/** A costa, o segundo plano do tampo, quase deitada: vista de cima, a pedra é mais tampo do que lado. */
const QUEDA_DA_COSTA = 0.3

/** Meia largura da beira, em px: firme do lado da luz, borrada embaixo, onde é mais fundo. */
const BEIRA_NA_LUZ = 0.6
const BEIRA_NO_FUNDO = 1.8

/** A pedra seca depois de rolada pela água: o canto gasto e os planos mais deitados. */
function rolada(r: Rocha): Rocha {
  const [costa, ...resto] = r.lascas
  return {
    ...r,
    canto: Math.min(9, Math.min(...r.lados.map((l) => l.beira)) * 0.55),
    lados: r.lados.map((l) => ({ ...l, queda: QUEDA_DO_LADO })),
    lascas: [{ rumo: costa.rumo, beira: (costa.beira * costa.queda) / QUEDA_DA_COSTA, queda: QUEDA_DA_COSTA }, ...resto],
  }
}

function montar(c: ContextoDoCarimbo, cena: Cena): void {
  const grupo = GRUPOS[c.semente % GRUPOS.length]
  const rochas = grupo.pedras.map((p, k) => rolada(rochaEscrita(p, c.giro, sorteioDaPeca(c.semente, 7800 + grupo.sorte * 41 + k * 13))))
  const formas = rochas.map((r, k) => formaDaPedra(r, grupo.pedras[k][6]))
  const corpo = vaosEntre(formas, 0.8, 0)
  const sombra = vaosEntre(formas.map((f, k) => encolhida(f, grupo.pedras[k][3])), 0.8, 0)
  const trinca = grupo.trinca === undefined ? null : cadeia(grupo.trinca.map(([ao, fora]) => noGiro(c.giro, ao, fora)), 0.4)
  cena.partes.push(c.peca(comFolga(corpo, 9), { classe: 'liso', rgb: MEIO }, { bisel: 0, contorno: 0, semente: 20, textura: texturaDoFundo(rochas, formas, sombra, trinca, noGiro(c.giro, 0, 1)) }))
}

/** A água entorta o que está embaixo dela: a silhueta ondula de leve. */
function torto(x: number, y: number, su: number, sv: number): Ponto {
  return [x + ruido(x * 0.05 + su, y * 0.24 + sv) * 2.4, y + ruido(x * 0.12 + sv, y * 0.12 + su) * 1.4]
}

/** A cor de um tom do relevo: o tampo é 0,8, e acima dele está a faceta de frente para a luz. */
function corDoTom(tom: number): Rgb {
  if (tom < 0) return misturar(MEIO, COSTAS, Math.min(1, -tom * 1.3))
  return tom <= 0.8 ? misturar(MEIO, TAMPO, tom / 0.8) : misturar(TAMPO, ARESTA, Math.min(1, (tom - 0.8) * 1.1))
}

/** A pedra desta meia fundura (px) para cima deixa a sombra inteira. */
const FUNDURA_CHEIA = 13

/** A distância da pedra miúda cresce mais depressa, e a sombra dela sai menor: com a da grande, o seixo boiava. */
function encolhida(f: Forma, fundura: number): Forma {
  const aperto = Math.max(1, FUNDURA_CHEIA / fundura)
  return aperto === 1 ? f : { b: f.b, d: (x, y) => f.d(x, y) * aperto }
}

/** A sombra curta de uma forma, de 0 a 1, puxada para as costas da luz. */
function sombraDe(f: Forma, x: number, y: number): number {
  return 1 - passoSuave(-1.5, 4.2, f.d(x - 2.1, y - 1.7))
}

/** As pedras do grupo num corpo só: pintada cada uma por si, a de baixo aparecia através da de cima. */
function texturaDoFundo(rochas: readonly Rocha[], formas: readonly Forma[], sombra: Forma, trinca: Forma | null, agua: Ponto): Textura {
  const relevos = rochas.map((r) => relevoDaPedra(r, MACIO.quina * 1.5))
  const ponto: PontoDoRelevo = { alto: 0, tom: 0, quina: 0, claro: 0 }
  const deCima = formas.length - 1
  return (_u, _v, x, y, p, s) => {
    const [px, py] = torto(x, y, p.su, p.sv)
    let cheio = 0
    let r = 0
    let g = 0
    let b = 0
    let naAresta = 0
    for (let k = deCima; k >= 0 && cheio < 0.99; k -= 1) {
      const d = formas[k].d(px, py)
      if (d >= BEIRA_NO_FUNDO) continue
      relevos[k](px - rochas[k].x, py - rochas[k].y, ponto)
      const meia = BEIRA_NO_FUNDO + (BEIRA_NA_LUZ - BEIRA_NO_FUNDO) * passoSuave(-0.4, 0.5, ponto.tom)
      const w = (1 - cheio) * (1 - passoSuave(-meia, meia, d))
      if (w <= 0) continue
      const mancha = ruido(x * 0.09 + p.sv, y * 0.09 + p.su) * 0.32 + ruido(x * 0.31 + p.su, y * 0.31 + p.sv) * 0.42
      let cor = corDoTom(ponto.tom + mancha)
      if (k === deCima && trinca !== null) cor = misturar(cor, FUNDO, (1 - passoSuave(-0.4, 0.8, trinca.d(px, py))) * 0.45)
      if (k < deCima) cor = misturar(cor, FUNDO, sombraDe(formas[k + 1], px, py) * 0.45)
      // Duas arestas pegam luz: a da beira virada para ela e, mais fraca, a do tampo com a costa.
      const naBeira = Math.min(1, Math.exp(-(((d + 1.2) / 0.85) ** 2)) * passoSuave(0.1, 1, ponto.tom) * (0.9 + ruido(x * 0.2 + p.su, y * 0.2) * 0.8))
      const noTampo = ponto.claro > 0.7 ? ponto.quina * ponto.quina * 0.3 : 0
      cor = misturar(cor, ARESTA, Math.min(1, naBeira + noTampo))
      r += cor[0] * w
      g += cor[1] * w
      b += cor[2] * w
      cheio += w
      naAresta += naBeira * w
    }
    // A água não é parelha: em cima da mesma pedra ela deixa ver mais num lugar e menos noutro.
    const forca = (FORCA_PERTO + (FORCA_LONGE - FORCA_PERTO) * passoSuave(-20, 26, x * agua[0] + y * agua[1])) * (1 + ruido(x * 0.05 + p.sv, y * 0.17 + p.su) * 0.4)
    const pedra = cheio * forca + naAresta * FORCA_DA_ARESTA
    // Só em volta: por baixo da pedra este escuro a apagava inteira.
    const fundo = cheio > 0.99 ? 0 : sombraDe(sombra, x, y) * FORCA_DO_FUNDO * (forca / FORCA_PERTO) * (1 - cheio)
    const alfa = pedra + (1 - pedra) * fundo
    s[5] = alfa
    if (alfa <= 0) return
    const daPedra = cheio > 0 ? pedra / alfa / cheio : 0
    const doFundo = 1 - pedra / alfa
    s[0] = r * daPedra + FUNDO[0] * doFundo
    s[1] = g * daPedra + FUNDO[1] * doFundo
    s[2] = b * daPedra + FUNDO[2] * doFundo
  }
}

export const carimbo = carimboPintado({ id: 'pedra-submersa', nome: 'Pedra debaixo da água', casas: CASAS, altura: 0, sombra: 'nenhuma', montar })

export const paleta: readonly Rgb[] = [ARESTA, TAMPO, MEIO, COSTAS, FUNDO]
