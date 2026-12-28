import { join } from '@tauri-apps/api/path'
import { copyFile } from '@tauri-apps/plugin-fs'
import { writeTextFileSafely } from '../doMapFileIO/gravacaoSegura'
import { exists, readTextFile, remove } from '../fsDaJanela'
import { ehRegistro, lerJsonSeguro, proprio } from '../nuvem/json'
import { gravarPelaPorta } from '../pontos/portaDasGravacoes'
import { semOsRefeitos, type Degrau, type Passo } from './remendo'

/**
 * O DIÁRIO DAS TROCAS (27/12/2026): `trocas-abertas.json`, na pasta da
 * aventura. Na campanha do Lobby a ficha vai ao disco sozinha, em 1 s, e a
 * cena só no Salvar: comprar fichas e fechar perdia as moedas, trocar de volta
 * e fechar as criava, e o item pego voltava ao chão. O diário guarda o lado da
 * CENA de cada troca com uma ficha. Quem abre o mapa o aplica por cima do
 * arquivo (`lib/mapFileIO.ts`), e o Salvar o esvazia (`stores/persistenciaDaAventura.ts`).
 *
 * Quem escreve é `stores/trocasAbertas.ts`, e só em pasta publicada: sem Lobby
 * o arquivo nunca nasce. É do mestre: nada daqui vai para o jogador.
 */

export const ARQUIVO_DAS_TROCAS = 'trocas-abertas.json'
const VERSAO_DO_DIARIO = 1

/** O lado da cena de uma troca. `arquivo` é o `SceneEntry.file`: o id de cena de um mapa solto muda a cada abertura. */
export interface Troca {
  ordem: number
  arquivo: string
  passos: Passo[]
}

type DiarioLido = { estado: 'ausente' } | { estado: 'lido'; trocas: Troca[] } | { estado: 'danificado' }

/** Uma gravação de cada vez: a troca, a leitura de quem abre e o esvaziar do Salvar nunca se cruzam. */
let fila: Promise<void> = Promise.resolve()
let ultimaOrdem = 0
/** Por pasta, os arquivos de cena com troca no diário, pelo que esta abertura leu ou anotou. */
const cenasComTroca = new Map<string, ReadonlySet<string>>()
const NENHUMA: ReadonlySet<string> = new Set()

/** Põe `fazer` no fim da fila do diário. Quem está dentro dela não chama `lerTrocas` nem `esquecerTrocas` (esperaria a si mesmo). */
export function naFilaDasTrocas<T>(fazer: () => Promise<T>): Promise<T> {
  const vez = fila.then(fazer)
  fila = vez.then(
    () => undefined,
    () => undefined,
  )
  return vez
}

/** Resolve quando tudo o que já entrou na fila chegou ao disco (ou falhou, e quem pôs avisou). Nunca rejeita. */
export function trocasGuardadas(): Promise<void> {
  return fila
}

/** O número da próxima troca: a hora dela, sempre maior que o da anterior. */
export function proximaOrdem(): number {
  ultimaOrdem = Math.max(Date.now(), ultimaOrdem + 1)
  return ultimaOrdem
}

/** O número da última troca feita, também a que ainda está a caminho do disco. */
export function marcaDasTrocas(): number {
  return ultimaOrdem
}

/** Os arquivos de cena desta pasta que ainda têm troca esperando o Salvar. */
export function arquivosComTroca(dir: string): ReadonlySet<string> {
  return cenasComTroca.get(chaveDaPasta(dir)) ?? NENHUMA
}

/** As trocas por salvar de uma pasta, em ordem. Sem diário, sem acesso à pasta ou diário ilegível: nenhuma. */
export function lerTrocas(dir: string): Promise<Troca[]> {
  return naFilaDasTrocas(async () => {
    const lido = await lerDiario(dir)
    if (lido.estado !== 'lido') return []
    // O relógio pode ter voltado desde a última abertura: a troca de agora continua vindo depois das que já estão lá.
    ultimaOrdem = Math.max(ultimaOrdem, ...lido.trocas.map((troca) => troca.ordem))
    lembrar(dir, lido.trocas)
    return lido.trocas
  })
}

/** Todos os passos de um arquivo de cena, na ordem em que as trocas aconteceram. */
export function passosDoArquivo(trocas: readonly Troca[], arquivo: string): Passo[] {
  return trocas.filter((troca) => troca.arquivo === arquivo).flatMap((troca) => troca.passos)
}

/** Guarda mais uma troca. Só dentro de `naFilaDasTrocas`. O que ela refaz sai das anteriores: o diário não cresce com a sessão. */
export async function anotarTroca(dir: string, nova: Troca): Promise<void> {
  const lido = await lerDiario(dir)
  // Não deu para ler o que estava lá: fica ao lado, byte a byte, antes de outro entrar no lugar.
  if (lido.estado === 'danificado') {
    const caminho = await join(dir, ARQUIVO_DAS_TROCAS)
    await gravarPelaPorta(() => copyFile(caminho, `${caminho}.danificado-${Date.now()}`))
  }
  const velhas = lido.estado === 'lido' ? lido.trocas : []
  const restantes = velhas
    .map((troca) => (troca.arquivo === nova.arquivo ? { ...troca, passos: semOsRefeitos(troca.passos, nova.passos) } : troca))
    .filter((troca) => troca.passos.length > 0)
  await gravarDiario(dir, [...restantes, nova])
}

/**
 * O Salvar deu certo: sai do diário a troca de até `marca` cuja cena acabou de
 * ir ao disco (`gravados`) ou já não está na lista de cenas. A cena de fundo
 * que o Salvar não gravou mantém as dela. Pasta sem troca não toca o disco.
 */
export function esquecerTrocas(dir: string, marca: number, gravados: ReadonlySet<string>, listados: ReadonlySet<string>): Promise<void> {
  return naFilaDasTrocas(async () => {
    if (arquivosComTroca(dir).size === 0) return
    const lido = await lerDiario(dir)
    if (lido.estado !== 'lido') return
    const ficam = lido.trocas.filter(({ ordem, arquivo }) => ordem > marca || (listados.has(arquivo) && !gravados.has(arquivo)))
    if (ficam.length < lido.trocas.length) await gravarDiario(dir, ficam)
  })
}

function lembrar(dir: string, trocas: readonly Troca[]): void {
  cenasComTroca.set(chaveDaPasta(dir), new Set(trocas.map((troca) => troca.arquivo)))
}

/** A mesma pasta escrita de dois jeitos é uma só (barra e maiúscula não contam no Windows). */
function chaveDaPasta(dir: string): string {
  return dir.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
}

async function gravarDiario(dir: string, trocas: readonly Troca[]): Promise<void> {
  const caminho = await join(dir, ARQUIVO_DAS_TROCAS)
  if (trocas.length > 0) await writeTextFileSafely(caminho, JSON.stringify({ versao: VERSAO_DO_DIARIO, trocas }))
  else {
    await gravarPelaPorta(async () => {
      if (await exists(caminho)) await remove(caminho)
    })
  }
  lembrar(dir, trocas)
}

async function lerDiario(dir: string): Promise<DiarioLido> {
  const caminho = await join(dir, ARQUIVO_DAS_TROCAS)
  try {
    if (!(await exists(caminho))) return { estado: 'ausente' }
  } catch {
    // Pasta fora do que o app pode olhar: o mapa abre como está no arquivo dele.
    return { estado: 'ausente' }
  }
  try {
    const trocas = trocasDoTexto(await readTextFile(caminho))
    return trocas === null ? { estado: 'danificado' } : { estado: 'lido', trocas }
  } catch {
    return { estado: 'danificado' }
  }
}

/** `null` = não é um diário que esta versão entende. */
function trocasDoTexto(texto: string): Troca[] | null {
  const cru = lerJsonSeguro(texto)
  if (!ehRegistro(cru) || proprio(cru, 'versao') !== VERSAO_DO_DIARIO) return null
  return todos(proprio(cru, 'trocas'), trocaLida)
}

function trocaLida(cru: unknown): Troca | null {
  if (!ehRegistro(cru)) return null
  const ordem = proprio(cru, 'ordem')
  const arquivo = proprio(cru, 'arquivo')
  const passos = todos(proprio(cru, 'passos'), passoLido)
  return typeof ordem === 'number' && typeof arquivo === 'string' && passos !== null ? { ordem, arquivo, passos } : null
}

function passoLido(cru: unknown): Passo | null {
  if (!ehRegistro(cru)) return null
  const em = todos(proprio(cru, 'em'), degrauLido)
  if (em === null) return null
  return Object.hasOwn(cru, 'para') ? { em, para: proprio(cru, 'para') } : { em }
}

function degrauLido(cru: unknown): Degrau | null {
  if (typeof cru === 'string') return cru
  if (!ehRegistro(cru)) return null
  const chave = proprio(cru, 'chave')
  const valor = proprio(cru, 'valor')
  return (chave === 'id' || chave === 'de') && typeof valor === 'string' ? { chave, valor } : null
}

/** A lista com cada item lido; um item torto condena a lista: aplicar meia troca criaria ou sumiria moeda. */
function todos<T>(cru: unknown, ler: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(cru)) return null
  const lidos: T[] = []
  for (const item of cru) {
    const lido = ler(item)
    if (lido === null) return null
    lidos.push(lido)
  }
  return lidos
}
