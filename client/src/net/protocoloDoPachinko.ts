import { isRecord } from '../lib/fio/validar'
import { BOLAS_POR_ABERTURA, FORCA_MAXIMA, NUMEROS_DA_TELA, PARADAS, RESERVAS_MAX, type EstadoDaMaquina, type FestaNaMesa, type GiroDosNumeros, type RegrasDoPachinko, type Trecho } from '../regras/cassino/pachinko/maquina'
import type { Bola } from '../regras/cassino/pachinko/fisica'
import { escolhasDoPachinko, lerOpcoesDoPachinko, type EscolhasDoPachinko } from '../regras/cassino/pachinko/opcoes'
import { ehId, ehInteiro, lerConta, type ContaNaTela } from './protocoloDoCassino'

/**
 * O PACHINKO: as mensagens da máquina, por cima da peça aberta do cassino (`protocoloDoCassino.ts`), que diz a sessão e as regras
 * de todas as peças. Aditivo como o resto: página antiga ignora; mestre antigo recusa (`error invalid_message`).
 *
 *  - jogador → mestre: `pachinko.andar` (a força do próximo trecho; `null` = nenhuma bola sai; repetido, ouve a mesma resposta) e
 *    `pachinko.ver` (a mesa desta página não bate com a do mestre: manda a foto);
 *  - mestre → jogador: `pachinko.trecho` (a semente do trecho pedido, a soma que confere o estado depois dele, e `festaEspera` se o
 *    portão aberto não gasta o tempo dele porque ela não pode lançar agora), `pachinko.mesa` (a foto inteira) e `pachinko.pago` (o mapa do mestre gravou: as fichas dela na conta).
 *
 * A página roda a mesma física que o mestre (`regras/cassino/pachinko/maquina.ts`) e só escolhe a força. Recusa e saída usam o
 * `cassino.recusado` e o `cassino.sair`.
 *
 * O QUE NUNCA VAI: o nível e a chance; o resultado de um giro que ainda roda (cada número sai no trecho em que para); a semente de
 * um trecho que ainda não foi pedido; as fichas e o nome dos outros.
 */

/** Os que só mudam o que se vê e se ouve. */
export type EfeitosDoPachinko = Pick<EscolhasDoPachinko, 'rastro' | 'faisca' | 'tique' | 'suspense'>

export interface PachinkoTrechoMessage extends Trecho {
  type: 'pachinko.trecho'
  sessao: string
  /** `conferencia` do estado do mestre depois deste trecho. */
  soma: number
}

export interface PachinkoMesaMessage {
  type: 'pachinko.mesa'
  sessao: string
  estado: EstadoDaMaquina
  efeitos: EfeitosDoPachinko
}

export interface PachinkoPagoMessage {
  type: 'pachinko.pago'
  sessao: string
  conta: ContaNaTela
  /** O prêmio do Acervo entrou na mochila com a festa grande. */
  levouOPremio?: true
}

export type PachinkoHostMessage = PachinkoTrechoMessage | PachinkoMesaMessage | PachinkoPagoMessage

/** Para o mestre que reabriu a mesa: sem a peça e a ficha ele não saberia o que reabrir. */
interface DaPeca {
  sessao: string
  pinId: string
  tokenId: string
}

/** O que a página escolhe: qual trecho, com que força, e a aposta. */
export type PedidoDeTrecho = Pick<Trecho, 'n' | 'forca' | 'valor'>

export interface PachinkoAndarMessage extends DaPeca, PedidoDeTrecho {
  type: 'pachinko.andar'
}

export interface PachinkoVerMessage extends DaPeca {
  type: 'pachinko.ver'
}

export type PachinkoPlayerMessage = PachinkoAndarMessage | PachinkoVerMessage

// ─── Montagem ───────────────────────────────────────────────────────────────

/** O estado campo a campo: um campo novo na máquina do mestre não vai pelo fio sem alguém o pôr aqui. */
export const estadoNoFio = ({ regras, valor, n, quintos, bolas, reservas, giro, festa }: EstadoDaMaquina): EstadoDaMaquina => ({
  regras: { ritmo: regras.ritmo, peso: regras.peso, quique: regras.quique, folga: regras.folga, meio: regras.meio, lados: regras.lados, portao: regras.portao, aberturas: regras.aberturas },
  valor, n, quintos, reservas,
  bolas: bolas.map(({ n: qual, x, y, vx, vy, idade }) => ({ n: qual, x, y, vx, vy, idade })),
  giro: giro === null ? null : { passo: giro.passo, numeros: [...giro.numeros] },
  festa: festa === null ? null : { tipo: festa.tipo, aberturas: festa.aberturas, de: festa.de, entraram: festa.entraram, passo: festa.passo, valor: festa.valor, ganhou: festa.ganhou, ...(festa.trinca === undefined ? {} : { trinca: festa.trinca }) },
})

// ─── Leitura ────────────────────────────────────────────────────────────────

const N_MAX = 100_000_000
/** Muito mais do que a mola solta no tempo em que uma bola cai. */
const BOLAS_MAX = 80
/** Longe de qualquer lugar ou velocidade que a física alcança: mais que isto é lixo. */
const DA_FISICA_MAX = 100_000
const PASSOS_MAX = 10_000_000

const ehForca = (valor: unknown): valor is number | null => valor === null || ehInteiro(valor, 0, FORCA_MAXIMA)
const ehDaFisica = (valor: unknown): valor is number => typeof valor === 'number' && Number.isFinite(valor) && Math.abs(valor) <= DA_FISICA_MAX
const ehNumeroDaTela = (valor: unknown): valor is number => NUMEROS_DA_TELA.some((numero) => numero === valor)
const lerNumeros = (valor: unknown): number[] | null => (Array.isArray(valor) && valor.length <= PARADAS.length && valor.every(ehNumeroDaTela) ? [...valor] : null)

function lerBola(valor: unknown): Bola | null {
  if (!isRecord(valor)) return null
  const { n, x, y, vx, vy, idade } = valor
  return ehInteiro(n, 0, N_MAX) && ehDaFisica(x) && ehDaFisica(y) && ehDaFisica(vx) && ehDaFisica(vy) && ehInteiro(idade, 0, PASSOS_MAX) ? { n, x, y, vx, vy, idade } : null
}

function lerGiro(valor: unknown): GiroDosNumeros | null {
  if (!isRecord(valor) || !ehInteiro(valor.passo, 0, PASSOS_MAX)) return null
  const numeros = lerNumeros(valor.numeros)
  return numeros === null ? null : { passo: valor.passo, numeros }
}

function lerFesta(valor: unknown): FestaNaMesa | null {
  if (!isRecord(valor)) return null
  const { tipo, aberturas, de, entraram, passo, valor: daBola, ganhou, trinca } = valor
  if ((tipo !== 'grande' && tipo !== 'curta') || !ehInteiro(aberturas, 1) || !ehInteiro(entraram, 0, BOLAS_POR_ABERTURA) || !ehInteiro(passo, -PASSOS_MAX, PASSOS_MAX) || !ehInteiro(daBola, 1) || !ehInteiro(ganhou)) return null
  // O mestre de versão antiga não diz de quantas era nem com que números abriu.
  return { tipo, aberturas, de: ehInteiro(de, aberturas) ? de : aberturas, entraram, passo, valor: daBola, ganhou, ...(ehNumeroDaTela(trinca) ? { trinca } : {}) }
}

/** As regras já dentro da faixa: um número torto não trava a tela nem vira NaN. */
const lerRegras = (valor: unknown): RegrasDoPachinko => {
  const { ritmo, peso, quique, folga, meio, lados, portao, aberturas } = escolhasDoPachinko(lerOpcoesDoPachinko(valor))
  return { ritmo, peso, quique, folga, meio, lados, portao, aberturas }
}

function lerEstado(valor: unknown): EstadoDaMaquina | null {
  if (!isRecord(valor) || !Array.isArray(valor.bolas) || valor.bolas.length > BOLAS_MAX) return null
  const { valor: daBola, n, quintos, reservas } = valor
  const bolas = valor.bolas.map(lerBola)
  const boas = bolas.filter((bola): bola is Bola => bola !== null)
  const giro = valor.giro === null ? null : lerGiro(valor.giro)
  const festa = valor.festa === null ? null : lerFesta(valor.festa)
  if (boas.length !== bolas.length || (giro === null) !== (valor.giro === null) || (festa === null) !== (valor.festa === null)) return null
  if (!ehInteiro(daBola, 1) || !ehInteiro(n, 0, N_MAX) || !ehInteiro(quintos) || !ehInteiro(reservas, 0, RESERVAS_MAX)) return null
  return { regras: lerRegras(valor.regras), valor: daBola, n, quintos, bolas: boas, reservas, giro, festa }
}

/** A mensagem do jogador. `null` = torta. */
export function parsePachinkoPlayerMessage(valor: unknown): PachinkoPlayerMessage | null {
  if (!isRecord(valor)) return null
  const { type, sessao, pinId, tokenId, n, forca } = valor
  if (!ehId(sessao) || !ehId(pinId) || !ehId(tokenId)) return null
  if (type === 'pachinko.ver') return { type, sessao, pinId, tokenId }
  return type === 'pachinko.andar' && ehInteiro(n, 1, N_MAX) && ehForca(forca) && ehInteiro(valor.valor, 1) ? { type, sessao, pinId, tokenId, n, forca, valor: valor.valor } : null
}

/** A mensagem do mestre. `null` = torta. */
export function parsePachinkoHostMessage(valor: unknown): PachinkoHostMessage | null {
  if (!isRecord(valor) || !ehId(valor.sessao)) return null
  const { type, sessao } = valor
  if (type === 'pachinko.trecho') {
    const { n, semente, forca, quintos, soma } = valor
    const numeros = lerNumeros(valor.numeros)
    if (!ehInteiro(n, 1, N_MAX) || !ehInteiro(semente) || !ehForca(forca) || !ehInteiro(valor.valor, 1) || !ehInteiro(quintos) || !ehInteiro(soma) || numeros === null) return null
    return { type, sessao, n, semente, forca, valor: valor.valor, quintos, numeros, soma, ...(valor.festaEspera === true ? { festaEspera: true as const } : {}) }
  }
  if (type === 'pachinko.mesa') {
    const estado = lerEstado(valor.estado)
    const { rastro, faisca, tique, suspense } = escolhasDoPachinko(lerOpcoesDoPachinko(valor.efeitos))
    return estado === null ? null : { type, sessao, estado, efeitos: { rastro, faisca, tique, suspense } }
  }
  const conta = lerConta(valor.conta)
  return type !== 'pachinko.pago' || conta === null ? null : { type, sessao, conta, ...(valor.levouOPremio === true ? { levouOPremio: true as const } : {}) }
}
