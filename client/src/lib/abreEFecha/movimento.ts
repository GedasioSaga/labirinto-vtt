/**
 * O MOVIMENTO DA GRADE E DA PORTA (ideia 8, 26/12/2026): quanto a folha está aberta em cada instante, de 0 (fechada) a 1 (aberta).
 * Conta pura; quem desenha é `pixi/passagens/passagensAndando.ts`, no editor e na página da jogadora. Nada disto vai ao arquivo nem ao fio:
 * o estado já trocou, e a tela só mostra o caminho.
 */
import { abreEFechaLigado, passagemFechada, segundosParaAbrir } from '../../regras/abreEFecha/estado'
import { ehPlaca, placaApertada } from '../../regras/placa/estado'
import type { Prop } from '../../types/map'

/**
 * `sobe` = a grade pesada, na corrente; `gira` = a porta na dobradiça; `corre` = a grade de lado, no trilho; `ponte` = o tabuleiro que
 * desce e sobe no eixo; `cancela` e `cancelaDeTrem` = o braço, igual nas duas, com o som de cada uma; `afunda` e `afundaDeMetal` = a placa
 * de pressão, em que "abrir" é afundar.
 */
export type JeitoDaFolha = 'sobe' | 'gira' | 'corre' | 'ponte' | 'cancela' | 'cancelaDeTrem' | 'afunda' | 'afundaDeMetal'

export interface MovimentoDaPassagem {
  readonly jeito: JeitoDaFolha
  readonly abrir: boolean
  /** De onde ela parte: a que muda de ideia no meio volta de onde está. */
  readonly de: number
  readonly inicio: number
  readonly ms: number
}

/** Fechar é mais rápido que abrir: a grade cai pelo próprio peso, e a porta é empurrada. A ponte é o contrário: fechar é erguer. */
const FECHAR: Readonly<Record<JeitoDaFolha, number>> = { sobe: 0.4, gira: 0.7, corre: 0.8, ponte: 1.2, cancela: 1, cancelaDeTrem: 1, afunda: 1.75, afundaDeMetal: 1.75 }
/** A placa cede debaixo do pé depressa, e volta mais devagar (`FECHAR`). Em segundos. */
const PLACA_AFUNDA_EM = 0.16
/** O caminho curto ainda leva este tanto do tempo: menos que isso é um pulo. */
const MENOR_CAMINHO = 0.3
/** Os puxões da corrente até a grade ficar em cima. */
export const PUXOES = 6
/** Em que fração do tempo de fechar a grade bate no chão; o resto é o quique. */
export const BATE_EM = 0.8
const QUIQUE = 0.07
/** A ponte bate na margem mais tarde, e quase não quica: o peso é todo dela. */
export const PONTE_BATE_EM = 0.86
const QUIQUE_DA_PONTE = 0.03

/** A corrente: cada puxão anda depressa e segura, e o primeiro demora mais a sair do chão. */
function naCorrente(t: number): number {
  const x = (0.4 * t * t * (3 - 2 * t) + 0.6 * t) * PUXOES
  const puxao = Math.min(PUXOES - 1, Math.floor(x))
  return (puxao + 1 - (1 - (x - puxao)) ** 2.6) / PUXOES
}

/** A queda: acelera, bate e quica uma vez. */
const queda = (bate: number, quique: number) => (t: number): number => (t < bate ? (t / bate) ** 2 : 1 - quique * Math.sin((Math.PI * (t - bate)) / (1 - bate)))

/** O braço da cancela: o motor larga devagar e freia no fim, nos dois sentidos. */
const noMotor = (t: number): number => t * t * (3 - 2 * t)

/** A porta solta: sai depressa, passa um pouco do fim e assenta. */
const naDobradica = (t: number): number => 1 + 1.7 * (t - 1) ** 3 + 0.7 * (t - 1) ** 2

/** A porta empurrada: ganha embalo e para no batente. */
const noBatente = (t: number): number => (t < 0.6 ? 1.2 * t * t : 1 - 0.568 * ((1 - t) / 0.4) ** 1.8)

/** No trilho: o ferro ganha embalo logo (parado no começo, o clique parecia não ter valido), corre e freia no batente, nos dois sentidos. */
const noTrilho = (t: number): number => 1 - (1 - t ** 1.5) ** 1.8

/** A placa cede e para: sai depressa e assenta, nos dois sentidos. */
const cede = (t: number): number => 1 - (1 - t) ** 3

const CAMINHO: Readonly<Record<JeitoDaFolha, { readonly abrir: (t: number) => number; readonly fechar: (t: number) => number }>> = {
  sobe: { abrir: naCorrente, fechar: queda(BATE_EM, QUIQUE) },
  gira: { abrir: naDobradica, fechar: noBatente },
  corre: { abrir: noTrilho, fechar: noTrilho },
  ponte: { abrir: queda(PONTE_BATE_EM, QUIQUE_DA_PONTE), fechar: naCorrente },
  cancela: { abrir: noMotor, fechar: noMotor },
  cancelaDeTrem: { abrir: noMotor, fechar: noMotor },
  afunda: { abrir: cede, fechar: cede },
  afundaDeMetal: { abrir: cede, fechar: cede },
}

/** Quanto a folha está aberta em `agora`. */
export function aberturaEm(m: MovimentoDaPassagem, agora: number): number {
  const t = Math.min(1, Math.max(0, (agora - m.inicio) / m.ms))
  const alvo = m.abrir ? 1 : 0
  if (t >= 1) return alvo
  return m.de + (alvo - m.de) * CAMINHO[m.jeito][m.abrir ? 'abrir' : 'fechar'](t)
}

/** O movimento que começa agora, com o tempo encurtado pelo caminho que falta. */
export function novoMovimento(jeito: JeitoDaFolha, abrir: boolean, segundos: number, inicio: number, antes?: MovimentoDaPassagem): MovimentoDaPassagem {
  const de = antes === undefined ? (abrir ? 0 : 1) : aberturaEm(antes, inicio)
  const caminho = Math.max(MENOR_CAMINHO, Math.min(1, Math.abs((abrir ? 1 : 0) - de)))
  return { jeito, abrir, de, inicio, ms: segundos * 1000 * (abrir ? 1 : FECHAR[jeito]) * caminho }
}

/** O que a tela lembra das peças da última vista: se estavam fechadas, e quem anda agora. */
export interface RastroDasPassagens {
  mapaId: string
  fechadas: Map<string, boolean>
  andando: Map<string, MovimentoDaPassagem>
}

export const criarRastroDasPassagens = (): RastroDasPassagens => ({ mapaId: '', fechadas: new Map(), andando: new Map() })

export interface PassagemQueMudou {
  readonly prop: Prop
  readonly abrir: boolean
  /** O movimento, ou `null` quando a tela só troca o desenho (movimento reduzido, vista 3/4). */
  readonly movimento: MovimentoDaPassagem | null
}

/**
 * Compara a vista de agora com a de antes e devolve quem abriu ou fechou. A peça que entra na vista já aberta não conta: a jogadora
 * que chega depois vê o portão aberto, e não ele subindo.
 */
export function acompanharPassagens(rastro: RastroDasPassagens, props: readonly Prop[], opcoes: { mapaId: string; agora: number; jeito: (prop: Prop) => JeitoDaFolha | null }): readonly PassagemQueMudou[] {
  const outroMapa = rastro.mapaId !== opcoes.mapaId
  if (outroMapa) rastro.andando.clear()
  rastro.mapaId = opcoes.mapaId
  const fechadas = new Map<string, boolean>()
  const mudaram: PassagemQueMudou[] = []
  for (const prop of props) {
    const placa = ehPlaca(prop)
    if (!placa && !abreEFechaLigado(prop)) continue
    const fechada = placa ? !placaApertada(prop) : passagemFechada(prop)
    fechadas.set(prop.id, fechada)
    const antes = outroMapa ? undefined : rastro.fechadas.get(prop.id)
    if (antes === undefined || antes === fechada) continue
    const jeito = opcoes.jeito(prop)
    const movimento = jeito === null ? null : novoMovimento(jeito, !fechada, placa ? PLACA_AFUNDA_EM : segundosParaAbrir(prop), opcoes.agora, rastro.andando.get(prop.id))
    if (movimento === null) rastro.andando.delete(prop.id)
    else rastro.andando.set(prop.id, movimento)
    mudaram.push({ prop, abrir: !fechada, movimento })
  }
  rastro.fechadas = fechadas
  for (const id of [...rastro.andando.keys()]) if (!fechadas.has(id)) rastro.andando.delete(id)
  return mudaram
}
