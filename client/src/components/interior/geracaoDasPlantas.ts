import { isRecord, ehNumeroFinito } from '../../lib/fio/validar'
import { LADOS, type Lado } from '../../regras/interior/gradeDaSala'
import { gerarPlantas, type EntradaDaPlanta, type PlantaGerada, type RecusaDaPlanta } from '../../regras/interior/planta/gerador'
import { oQueCabe, type OQueCabe, type TamanhoDaCasa } from '../../regras/interior/planta/oQueCabe'
import { programaDaCasa, TIPOS_DE_CASA, type TipoDeCasa } from '../../regras/interior/planta/programa'
import { EPOCAS, PADROES_DA_ZONA, type Epoca, type PadraoDaZona } from '../../types/mapa/epoca'

/*
 * A GERAÇÃO DAS PLANTAS FORA DA THREAD DA TELA (P7a): medido em 18/12/2026, o conjunto de plantas da 31x15 leva de
 * 0,5 a 1,4 s (`gerarPlantas`, com o P5.1 em andamento; a meta do §7 é 15 ms). Na thread da tela isso congelava o
 * painel inteiro. O worker (`plantas.worker.ts`) roda `gerarNaCasa`; sem worker (teste, navegador que recusa), a tela
 * roda a mesma função num quadro ocioso. Este arquivo é o fio dos dois lados: o pedido (só números e nomes, a grade
 * em bytes) e a leitura das respostas.
 */

/** O pedido ao worker: a forma da casa (a grade de `casaSemAPlanta`), a porta da rua e a escolha. */
export interface PedidoDasPlantas {
  readonly colunas: number
  readonly linhas: number
  readonly dentro: Uint8Array
  readonly entrada: EntradaDaPlanta
  readonly tipo: TipoDeCasa
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  /** As casas de dentro: o tamanho que o programa recebe. */
  readonly casas: number
  /** A vez da escolha: "Mais plantas" passa à seguinte. */
  readonly vez: number
  /** A pergunta é o tamanho e o tipo que cabem (`oQueCabe.ts`), e não as plantas; ausente = as plantas. */
  readonly oQueCabe?: true
}

export interface RespostaDasPlantas {
  readonly plantas: readonly PlantaGerada[]
  readonly recusa: RecusaDaPlanta | null
  /** O tempo do gerador, medido onde ele rodou. */
  readonly ms: number
}

/** As plantas da casa, com as opções padrão do gerador e do programa (o aviso do P6). */
export function gerarNaCasa(pedido: PedidoDasPlantas, agora: () => number): RespostaDasPlantas {
  const t0 = agora()
  const programa = programaDaCasa(pedido.tipo, pedido.epoca, pedido.padrao, pedido.casas)
  // O tipo não serve a esta época e riqueza: para a tela, é "nenhuma planta coube".
  if (programa === null) return { plantas: [], recusa: 'semArrumacao', ms: agora() - t0 }
  const grade = { colunas: pedido.colunas, linhas: pedido.linhas, dentro: pedido.dentro }
  const { plantas, recusa } = gerarPlantas(grade, { entrada: pedido.entrada, programa, vez: pedido.vez })
  return { plantas, recusa, ms: agora() - t0 }
}

/** O tamanho e o tipo que cabem, para a tela que ficou sem planta para escolher. */
export const oQueCabeNaCasa = ({ colunas, linhas, dentro, entrada, tipo, epoca, padrao, vez }: PedidoDasPlantas): OQueCabe => oQueCabe({ grade: { colunas, linhas, dentro }, entrada, tipo, epoca, padrao, vez })

const umDe = <T extends string>(lista: readonly T[], valor: unknown): T | undefined => lista.find((item) => item === valor)

const ehListaDeNumeros = (valor: unknown): valor is number[] => Array.isArray(valor) && valor.every(ehNumeroFinito)

/**
 * Os bytes da grade. Pela marca, não por `instanceof`: o clone que atravessa de um contexto a outro pode vir com o
 * `Uint8Array` do outro lado (o smoke do P7a pegou isso no clone do jsdom), e o `instanceof` diria não.
 */
const ehBytes = (valor: unknown): valor is Uint8Array => Object.prototype.toString.call(valor) === '[object Uint8Array]'

/** O pedido que chegou ao worker; `null` = forma errada (o worker responde com a recusa vazia). */
export function pedidoDoFio(dado: unknown): PedidoDasPlantas | null {
  if (!isRecord(dado) || !isRecord(dado.entrada) || !ehBytes(dado.dentro)) return null
  const lado: Lado | undefined = umDe(LADOS, dado.entrada.lado)
  const tipo = umDe(TIPOS_DE_CASA, dado.tipo)
  const epoca = umDe(EPOCAS, dado.epoca)
  const padrao = umDe(PADROES_DA_ZONA, dado.padrao)
  const { colunas, linhas, casas, vez } = dado
  const casa = dado.entrada.casa
  if (lado === undefined || tipo === undefined || epoca === undefined || padrao === undefined) return null
  if (!ehNumeroFinito(colunas) || !ehNumeroFinito(linhas) || !ehNumeroFinito(casas) || !ehNumeroFinito(vez) || !ehNumeroFinito(casa)) return null
  if (dado.dentro.length !== colunas * linhas) return null
  const { noVao } = dado.entrada
  if (noVao !== undefined && !ehListaDeNumeros(noVao)) return null
  const pedido = { colunas, linhas, dentro: dado.dentro, entrada: { casa, lado, noVao }, tipo, epoca, padrao, casas, vez }
  return dado.oQueCabe === true ? { ...pedido, oQueCabe: true } : pedido
}

function ehComodoGerado(valor: unknown): boolean {
  if (!isRecord(valor) || !isRecord(valor.comodo)) return false
  const { comodo } = valor
  return typeof comodo.id === 'string' && typeof comodo.uso === 'string' && typeof comodo.variante === 'string' && (comodo.modelo === null || typeof comodo.modelo === 'string') && ehListaDeNumeros(valor.casas) && ehNumeroFinito(valor.ancora)
}

function ehPortaGerada(valor: unknown): boolean {
  return isRecord(valor) && ehListaDeNumeros(valor.arestas) && ehListaDeNumeros(valor.comodos) && valor.comodos.length === 2 && typeof valor.aberta === 'boolean'
}

/**
 * A planta que voltou do worker. Predicado de tipo, e não leitura campo a campo: o dado sai do NOSSO worker, do mesmo
 * pacote, pela mesma `gerarPlantas` (o clone estruturado guarda a forma). A conferência cobre o que a tela, a store e
 * `aplicarPlanta` leem (cômodos com uso, modelo e variante, casas, paredes, portas, passagens, a marca e o programa);
 * um pacote velho ou um erro de forma cai aqui, em vez de quebrar no clique.
 */
function ehPlantaGerada(valor: unknown): valor is PlantaGerada {
  if (!isRecord(valor) || !isRecord(valor.programa) || !isRecord(valor.marca)) return false
  if (typeof valor.estrategia !== 'string' || typeof valor.espelho !== 'boolean') return false
  if (!ehNumeroFinito(valor.semente) || !ehNumeroFinito(valor.vez) || !ehNumeroFinito(valor.nota) || !ehNumeroFinito(valor.faltas)) return false
  if (umDe(TIPOS_DE_CASA, valor.programa.tipo) === undefined || !Array.isArray(valor.programa.comodos)) return false
  if (!Array.isArray(valor.comodos) || !valor.comodos.every(ehComodoGerado)) return false
  if (!Array.isArray(valor.portas) || !valor.portas.every(ehPortaGerada)) return false
  return ehListaDeNumeros(valor.paredes) && ehListaDeNumeros(valor.passagens) && Array.isArray(valor.marca.comodos)
}

const RECUSAS: readonly RecusaDaPlanta[] = ['naoRetangular', 'pequena', 'semEntrada', 'semArrumacao']

/** A resposta do worker; `null` = forma errada (a tela mostra o estado vazio). */
export function respostaDoFio(dado: unknown): RespostaDasPlantas | null {
  if (!isRecord(dado) || !Array.isArray(dado.plantas) || !ehNumeroFinito(dado.ms)) return null
  const plantas = dado.plantas.filter(ehPlantaGerada)
  if (plantas.length !== dado.plantas.length) return null
  const recusa = dado.recusa === null ? null : umDe(RECUSAS, dado.recusa)
  if (recusa === undefined) return null
  return { plantas, recusa, ms: dado.ms }
}

const ehTamanho = (valor: unknown): valor is TamanhoDaCasa => isRecord(valor) && ehNumeroFinito(valor.largura) && ehNumeroFinito(valor.altura)

/** O que cabe, na resposta do worker; `null` = forma errada (a tela fica com o texto de sempre). */
export function oQueCabeDoFio(dado: unknown): OQueCabe | null {
  if (!isRecord(dado) || !ehTamanho(dado.casa)) return null
  const tipo = isRecord(dado.serve) ? umDe(TIPOS_DE_CASA, dado.serve.tipo) : undefined
  const padrao = isRecord(dado.serve) ? umDe(PADROES_DA_ZONA, dado.serve.padrao) : undefined
  return { casa: dado.casa, tamanho: ehTamanho(dado.tamanho) ? dado.tamanho : null, serve: tipo === undefined || padrao === undefined ? null : { tipo, padrao } }
}
