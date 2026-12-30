import { exists, readTextFile, writeTextFile } from '@tauri-apps/plugin-fs'
import { appDataDir, join } from '@tauri-apps/api/path'
import { lerCarimbos } from '../lib/carimbos'
import { ehNumeroFinito, isRecord } from '../lib/fio/validar'
import { ensureDir, writeTextFileSafely } from '../lib/mapFileIO'
import { propMobiliaFromFile } from '../lib/mobilia'
import { lerAlturaDaSombra } from '../regras/sombra/leitura'
import type { Carimbo, Prop } from '../types/map'

/**
 * "MEUS CONJUNTOS" (22/12/2026, item 18): os grupos de móveis e carimbos que o mestre guarda e carimba em qualquer mapa. É
 * do APP, como "Meus puzzles" (`puzzles/meusPuzzles.ts`), com as mesmas defesas:
 *
 *   <appData>/conjuntos/conjuntos.json   índice: a versão e os conjuntos
 *
 * Índice ilegível é posto de lado (`.invalido`) antes de a lista recomeçar vazia; leitura que falha por I/O não deixa gravar
 * por cima (`lido`); cada gravação tira cópia do índice (`.anterior`) e passa pela fila.
 *
 * As medidas são em CASAS a partir do centro: o conjunto entra no tamanho certo em mapa de outra grade.
 */
const PASTA_DOS_CONJUNTOS = 'conjuntos'
const ARQUIVO_DO_INDICE = 'conjuntos.json'
const ARQUIVO_INVALIDO = 'conjuntos.json.invalido'
const ARQUIVO_ANTERIOR = 'conjuntos.json.anterior'
/** 1 (22/12/2026): a primeira. */
const VERSAO_DO_INDICE = 1

export const TETO_DE_CONJUNTOS = 200
export const TETO_DE_PECAS_DO_CONJUNTO = 150
export const NOME_DO_CONJUNTO_MAX = 40
/** Casas: maior que isto não é peça nem conjunto de mapa nenhum, é arquivo mexido. */
const MEDIDA_MAXIMA = 500
const FORMA_DO_ID = /^[A-Za-z0-9_-]{1,80}$/
const IMPORTADO = 'importado:'

const CAMPOS_DO_OBJETO = [
  'mobilia', 'mobiliaPreenchido', 'mobiliaCor', 'mobiliaCorDaLinha', 'mobiliaVista', 'mobiliaCurva', 'mobiliaForma', 'mobiliaVersao', 'mobiliaCorDoTravesseiro',
  'mobiliaCorDoCobertor', 'mobiliaDesenho', 'mobiliaTresQuartos', 'emCima', 'desgaste', 'luminoso', 'detector', 'efeitos', 'luz', 'rotation', 'alturaDaSombra',
] as const // as const: só congela a lista em tupla literal (o tipo `VisualDoObjeto` sai dela)
const CAMPOS_DO_CARIMBO = ['barra', 'tapaVisao', 'alturaDaSombra', 'copa'] as const // as const: idem, para `VisualDoCarimbo`

/** Lista branca: só como a peça é. Item, conteúdo, automação, segredo, link e imagem do disco nunca entram. */
export type VisualDoObjeto = Pick<Prop, (typeof CAMPOS_DO_OBJETO)[number]>
export type VisualDoCarimbo = Pick<Carimbo, 'tipo' | 'giro' | (typeof CAMPOS_DO_CARIMBO)[number]>

export type PecaDoConjunto =
  | { tipo: 'objeto'; dx: number; dy: number; largura: number; altura: number; visual: VisualDoObjeto }
  | { tipo: 'carimbo'; dx: number; dy: number; tamanho: number; visual: VisualDoCarimbo }

export interface ConjuntoSalvo {
  id: string
  /** 1 a 40 letras. */
  nome: string
  /** ISO, do relógio do mestre. */
  criadoEm: string
  /** O tamanho do conjunto inteiro, em casas. */
  largura: number
  altura: number
  pecas: PecaDoConjunto[]
}

function soEstes<T extends object>(de: T, campos: readonly (keyof T)[]): Partial<T> {
  const copia: Partial<T> = {}
  for (const campo of campos) if (de[campo] !== undefined) copia[campo] = de[campo]
  return copia
}

/** Como o objeto é, sem mais nada. `null` = não é móvel do catálogo (objeto de imagem só existe naquele mapa). */
export function visualDoObjeto(objeto: Prop): VisualDoObjeto | null {
  return objeto.mobilia === undefined || objeto.mobiliaImagem !== undefined ? null : soEstes(objeto, CAMPOS_DO_OBJETO)
}

/** Como o carimbo é. `null` = importado do computador: só existe naquele mapa. */
export function visualDoCarimbo(carimbo: Carimbo): VisualDoCarimbo | null {
  return carimbo.tipo.startsWith(IMPORTADO) ? null : { ...soEstes(carimbo, CAMPOS_DO_CARIMBO), tipo: carimbo.tipo, giro: carimbo.giro }
}

// ------------------------------------------------------------------ a leitura

const ehMedida = (valor: unknown): valor is number => ehNumeroFinito(valor) && Math.abs(valor) <= MEDIDA_MAXIMA
const ehTamanho = (valor: unknown): valor is number => ehMedida(valor) && valor > 0

/** Passa pelos mesmos leitores do mapa: a peça guardada é a que o mapa aceitaria. */
function objetoLido(visual: Record<string, unknown>): VisualDoObjeto | null {
  const bruto = { id: 'peca', src: '', x: 0, y: 0, width: 1, height: 1, linkedMapPath: null, ...soEstes(visual, CAMPOS_DO_OBJETO) } as Prop // as: os campos vêm do disco; `propMobiliaFromFile` e `lerAlturaDaSombra` conferem um por um, e o giro logo abaixo
  const { rotation, ...semGiro } = lerAlturaDaSombra(propMobiliaFromFile(bruto))
  return visualDoObjeto(ehNumeroFinito(rotation) ? { ...semGiro, rotation } : semGiro)
}

function carimboLido(visual: Record<string, unknown>): VisualDoCarimbo | null {
  const lido = lerCarimbos([{ ...visual, id: 'peca', x: 0, y: 0, tamanho: 1 }])?.[0]
  return lido === undefined ? null : visualDoCarimbo(lido)
}

function pecaLida(valor: unknown): PecaDoConjunto | null {
  if (!isRecord(valor) || !isRecord(valor.visual)) return null
  const { tipo, dx, dy, largura, altura, tamanho } = valor
  if (!ehMedida(dx) || !ehMedida(dy)) return null
  if (tipo === 'objeto') {
    const visual = objetoLido(valor.visual)
    return visual === null || !ehTamanho(largura) || !ehTamanho(altura) ? null : { tipo, dx, dy, largura, altura, visual }
  }
  if (tipo !== 'carimbo' || !ehTamanho(tamanho)) return null
  const visual = carimboLido(valor.visual)
  return visual === null ? null : { tipo, dx, dy, tamanho, visual }
}

const nomeLimpo = (valor: unknown): string => (typeof valor === 'string' ? valor.trim().slice(0, NOME_DO_CONJUNTO_MAX).trim() : '')

/** A caixa das peças em volta do centro: `[largura, altura]`, em casas. */
function medidaDasPecas(pecas: readonly PecaDoConjunto[]): readonly [number, number] {
  const caixas = pecas.map((p) => (p.tipo === 'objeto' ? { dx: p.dx, dy: p.dy, l: p.largura, a: p.altura } : { dx: p.dx, dy: p.dy, l: p.tamanho, a: p.tamanho }))
  const largura = Math.max(...caixas.map((c) => c.dx + c.l / 2)) - Math.min(...caixas.map((c) => c.dx - c.l / 2))
  const altura = Math.max(...caixas.map((c) => c.dy + c.a / 2)) - Math.min(...caixas.map((c) => c.dy - c.a / 2))
  return [largura, altura]
}

/** Um conjunto do índice; a peça torta sai sozinha, e o que ficou sem nenhuma (ou sem nome) sai inteiro. */
export function conjuntoLido(valor: unknown): ConjuntoSalvo | null {
  if (!isRecord(valor) || typeof valor.id !== 'string' || !FORMA_DO_ID.test(valor.id)) return null
  const nome = nomeLimpo(valor.nome)
  const pecas = (Array.isArray(valor.pecas) ? valor.pecas : []).map(pecaLida).filter((peca): peca is PecaDoConjunto => peca !== null).slice(0, TETO_DE_PECAS_DO_CONJUNTO)
  if (nome === '' || pecas.length === 0) return null
  const criadoEm = typeof valor.criadoEm === 'string' && !Number.isNaN(Date.parse(valor.criadoEm)) ? valor.criadoEm : new Date(0).toISOString()
  const [largura, altura] = medidaDasPecas(pecas)
  return { id: valor.id, nome, criadoEm, largura: ehTamanho(valor.largura) ? valor.largura : largura, altura: ehTamanho(valor.altura) ? valor.altura : altura, pecas }
}

/** O conjunto novo, já como volta do disco. `null` = sem nome ou sem peça que sirva. */
export function conjuntoNovo(nome: string, pecas: readonly PecaDoConjunto[], agora: Date, id: string = `conjunto_${crypto.randomUUID()}`): ConjuntoSalvo | null {
  return conjuntoLido({ id, nome, criadoEm: agora.toISOString(), pecas })
}

/** O índice como texto; `tortos` = quantos conjuntos ficaram de fora. `null` = não é o índice (vai para `.invalido`). */
export function conjuntosDoTexto(texto: string): { conjuntos: ConjuntoSalvo[]; versao: number; tortos: number } | null {
  let bruto: unknown
  try {
    bruto = JSON.parse(texto)
  } catch {
    return null
  }
  if (!isRecord(bruto) || !Array.isArray(bruto.conjuntos)) return null
  const porId = new Map<string, ConjuntoSalvo>()
  for (const valor of bruto.conjuntos) {
    const conjunto = conjuntoLido(valor)
    if (conjunto !== null && !porId.has(conjunto.id) && porId.size < TETO_DE_CONJUNTOS) porId.set(conjunto.id, conjunto)
  }
  const versao = typeof bruto.versao === 'number' && Number.isSafeInteger(bruto.versao) ? bruto.versao : VERSAO_DO_INDICE
  return { conjuntos: [...porId.values()], versao, tortos: bruto.conjuntos.length - porId.size }
}

export function serializarConjuntos(conjuntos: readonly ConjuntoSalvo[]): string {
  return `${JSON.stringify({ versao: VERSAO_DO_INDICE, conjuntos }, null, 2)}\n`
}

// ------------------------------------------------------------------ o disco

export interface ConjuntosLidos {
  conjuntos: ConjuntoSalvo[]
  /** Frase pronta para a tela; `null` = tudo certo. */
  aviso: string | null
  /** O índice foi LIDO (ou não existia ainda)? `false` = gravar seria passar por cima do que não se leu. */
  lido: boolean
}

const AVISO = 'Não foi possível ler os seus conjuntos'
export const CONJUNTOS_NAO_LIDOS = `${AVISO}, então nada foi gravado para não apagar o que está lá. Feche e abra o app de novo.`
export const CONJUNTOS_DE_VERSAO_NOVA = 'Os seus conjuntos foram gravados por uma versão mais nova do app. Dá para ver e pôr no mapa, mas não para mudá-los: atualize o app.'

function motivo(causa: unknown): string {
  const texto = causa instanceof Error ? causa.message : String(causa)
  return /os error 5|denied|negado/i.test(texto) ? 'o Windows negou o acesso ao arquivo (outro programa pode estar com ele aberto)' : texto
}

const pastaDosConjuntos = async (): Promise<string> => join(await appDataDir(), PASTA_DOS_CONJUNTOS)

/** Lê o índice. Nunca lança: o erro vira `aviso`, e `lido: false` barra quem grava. */
export async function lerConjuntos(): Promise<ConjuntosLidos> {
  let texto: string
  try {
    const caminho = await join(await pastaDosConjuntos(), ARQUIVO_DO_INDICE)
    if (!(await exists(caminho))) return { conjuntos: [], aviso: null, lido: true }
    texto = await readTextFile(caminho)
  } catch (erro) {
    return { conjuntos: [], aviso: `${AVISO}: ${motivo(erro)}.`, lido: false }
  }
  const indice = conjuntosDoTexto(texto)
  if (indice !== null) {
    if (indice.versao > VERSAO_DO_INDICE) return { conjuntos: indice.conjuntos, aviso: CONJUNTOS_DE_VERSAO_NOVA, lido: false }
    const aviso = indice.tortos === 0 ? null : `Conjuntos com defeito no arquivo: ${indice.tortos}. Eles ficaram de fora da lista.`
    return { conjuntos: indice.conjuntos, aviso, lido: true }
  }
  try {
    await writeTextFile(await join(await pastaDosConjuntos(), ARQUIVO_INVALIDO), texto)
  } catch {
    // Sem a cópia, a lista NÃO recomeça: gravar agora passaria por cima do único exemplar.
    return { conjuntos: [], aviso: `${AVISO}: o arquivo estava ilegível e não deu para guardar uma cópia dele.`, lido: false }
  }
  return { conjuntos: [], aviso: `${AVISO}: o arquivo estava ilegível. A lista começa vazia, e o arquivo antigo ficou guardado como ${ARQUIVO_INVALIDO}, na mesma pasta.`, lido: true }
}

let filaDoIndice: Promise<void> = Promise.resolve()

/** Uma gravação depois da outra: duas seguidas nunca passam uma por cima da outra. */
function naFila<T>(operacao: () => Promise<T>): Promise<T> {
  const resultado = filaDoIndice.then(operacao)
  filaDoIndice = resultado.then(
    () => undefined,
    () => undefined,
  )
  return resultado
}

/** Grava a lista INTEIRA. Lança com a frase pronta. */
export function gravarConjuntos(conjuntos: readonly ConjuntoSalvo[]): Promise<void> {
  return naFila(async () => {
    try {
      const pasta = await pastaDosConjuntos()
      const caminho = await join(pasta, ARQUIVO_DO_INDICE)
      await ensureDir(pasta)
      // Cópia do de antes: melhor esforço, sem ela a gravação segue.
      try {
        if (await exists(caminho)) await writeTextFile(await join(pasta, ARQUIVO_ANTERIOR), await readTextFile(caminho))
      } catch {
        // A cópia é a segunda linha de defesa; a primeira é a gravação segura logo abaixo.
      }
      await writeTextFileSafely(caminho, serializarConjuntos(conjuntos))
    } catch (erro) {
      throw new Error(`Não foi possível gravar os seus conjuntos: ${motivo(erro)}.`)
    }
  })
}
