import { join } from '@tauri-apps/api/path'
import { copyFile } from '@tauri-apps/plugin-fs'
import type { MapData } from '../../types/map'
import { writeTextFileSafely } from '../doMapFileIO/gravacaoSegura'
import { exists, readTextFile, remove } from '../fsDaJanela'
import { ehRegistro, lerJsonSeguro, proprio } from '../nuvem/json'
import { gravarPelaPorta } from '../pontos/portaDasGravacoes'
import { mapaComPassos, semOsRefeitos, type Degrau, type Passo } from './remendo'

/**
 * O DIÁRIO DAS TROCAS (27/12/2026): `trocas-abertas.json`, na pasta da
 * aventura. Na campanha do Lobby a ficha vai ao disco sozinha, em 1 s, e a
 * cena só no Salvar: comprar fichas e fechar perdia as moedas, trocar de volta
 * e fechar as criava, e o item pego voltava ao chão. O diário guarda o lado da
 * CENA de cada troca de moeda ou item. Quem abre o mapa o aplica por cima do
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

/** O que uma troca muda por dentro: o boneco, o pino (a loja, o puzzle), o objeto (o baú) e o desafio do mapa. */
const listasDaMesa = (map: MapData): [lista: string, itens: readonly { id: string }[]][] => [
  ['tokens', map.tokens],
  ['pins', map.pins],
  ['props', map.props],
  ['desafios', map.desafios ?? []],
]

/** Cada coisa da mesa (`tokens/t_ana`) e o lugar dela no mapa, como num passo. */
const lugaresDe = (map: MapData): Map<string, Degrau[]> =>
  new Map(listasDaMesa(map).flatMap(([lista, itens]) => itens.map(({ id }): [string, Degrau[]] => [`${lista}/${id}`, [lista, { chave: 'id', valor: id }]])))

const coisasDe = (map: MapData): Set<string> => new Set(lugaresDe(map).keys())

/** Por arquivo de cena, o que ele tem com o diário por cima, pelo que esta abertura leu ou gravou. */
const coisasNoArquivo = new Map<string, Set<string>>()

const chaveDaCena = (dir: string, arquivo: string): string => `${chaveDaPasta(dir)}|${arquivo}`

/** A cena `arquivo` acabou de ser lida ou gravada assim: o que não está nela nasceu depois. */
export function lembrarCena(dir: string, arquivo: string, map: MapData): void {
  coisasNoArquivo.set(chaveDaCena(dir, arquivo), coisasDe(map))
}

/** A cena que o disco deu, com as trocas dela por cima: é assim que ela abre. */
export function cenaComAsTrocas(dir: string, arquivo: string, map: MapData, trocas: readonly Troca[]): MapData {
  const comAsTrocas = mapaComPassos(map, passosDoArquivo(trocas, arquivo))
  lembrarCena(dir, arquivo, comAsTrocas)
  return comAsTrocas
}

/** Todos os passos de um arquivo de cena, na ordem em que as trocas aconteceram. */
export function passosDoArquivo(trocas: readonly Troca[], arquivo: string): Passo[] {
  return trocas.filter((troca) => troca.arquivo === arquivo).flatMap((troca) => troca.passos)
}

/** A mesa na hora da troca: a cena dela e as outras abertas, por arquivo. */
export interface MesaDaTroca {
  cena: MapData
  outras: ReadonlyMap<string, MapData>
  /** A cena acabou de ir inteira ao disco (`cenaNovaNoDisco.ts`): não lhe falta nada, e o que está nela sai de onde ainda constava. */
  cenaNova?: boolean
}

/**
 * A troca mais o que o arquivo ainda não tem. O boneco que entrou no mapa depois do último Salvar e recebeu as moedas não
 * está lá: o passo por dentro dele não acharia lugar, e elas sumiriam. Ele vai inteiro. Se veio de outra cena, sai do
 * arquivo de lá: nas duas, levaria em dobro o que já tinha.
 */
function comOQueFalta(dir: string, troca: Troca, { cena, outras, cenaNova }: MesaDaTroca): Troca[] {
  if (cenaNova === true) return [troca, ...saidasDasOutras(dir, troca.ordem, lugaresDe(cena), outras)]
  const temos = coisasNoArquivo.get(chaveDaCena(dir, troca.arquivo))
  if (temos === undefined) return [troca]
  const faltam = new Map<string, Passo>()
  for (const { em } of troca.passos) {
    const [lista, item] = em
    if (typeof lista !== 'string' || item === undefined || typeof item === 'string' || em.length === 2 || temos.has(`${lista}/${item.valor}`)) continue
    const inteira = listasDaMesa(cena).find(([nome]) => nome === lista)?.[1].find(({ id }) => id === item.valor)
    if (inteira !== undefined) faltam.set(`${lista}/${item.valor}`, { em: [lista, item], para: inteira })
  }
  if (faltam.size === 0) return [troca]
  const inteiras = [...faltam.values()]
  const lugares = new Map([...faltam].map(([coisa, { em }]) => [coisa, em]))
  return [{ ...troca, passos: [...semOsRefeitos(troca.passos, inteiras), ...inteiras] }, ...saidasDasOutras(dir, troca.ordem, lugares, outras)]
}

/** O que está em `lugares` e veio de outra cena, saindo do arquivo de lá. */
function saidasDasOutras(dir: string, ordem: number, lugares: ReadonlyMap<string, Degrau[]>, outras: MesaDaTroca['outras']): Troca[] {
  return [...outras].flatMap(([arquivo, map]): Troca[] => {
    const la = coisasNoArquivo.get(chaveDaCena(dir, arquivo))
    const aindaLa = coisasDe(map)
    const passos = [...lugares].flatMap(([coisa, em]): Passo[] => (la?.has(coisa) === true && !aindaLa.has(coisa) ? [{ em }] : []))
    return passos.length === 0 ? [] : [{ ordem, arquivo, passos }]
  })
}

/** O que a troca pôs inteiro na cena, ou tirou da outra, já está assim no disco. */
function lembrarAsCoisas(dir: string, novas: readonly Troca[]): void {
  for (const { arquivo, passos } of novas) {
    const coisas = coisasNoArquivo.get(chaveDaCena(dir, arquivo))
    for (const { em, para } of passos) {
      const [lista, item] = em
      if (coisas === undefined || typeof lista !== 'string' || item === undefined || typeof item === 'string' || em.length !== 2) continue
      if (para === undefined) coisas.delete(`${lista}/${item.valor}`)
      else coisas.add(`${lista}/${item.valor}`)
    }
  }
}

/** Guarda mais uma troca. Só dentro de `naFilaDasTrocas`. O que ela refaz sai das anteriores: o diário não cresce com a sessão. */
export async function anotarTroca(dir: string, troca: Troca, mesa: MesaDaTroca): Promise<void> {
  if (mesa.cenaNova === true) lembrarCena(dir, troca.arquivo, mesa.cena)
  const novas = comOQueFalta(dir, troca, mesa)
  const lido = await lerDiario(dir)
  // Não deu para ler o que estava lá: fica ao lado, byte a byte, antes de outro entrar no lugar.
  if (lido.estado === 'danificado') {
    const caminho = await join(dir, ARQUIVO_DAS_TROCAS)
    await gravarPelaPorta(() => copyFile(caminho, `${caminho}.danificado-${Date.now()}`))
  }
  const velhas = lido.estado === 'lido' ? lido.trocas : []
  const restantes = velhas
    .map((velha) => ({ ...velha, passos: semOsRefeitos(velha.passos, passosDoArquivo(novas, velha.arquivo)) }))
    .filter(({ passos }) => passos.length > 0)
  await gravarDiario(dir, [...restantes, ...novas])
  lembrarAsCoisas(dir, novas)
}

/** Outro mapa entrou no lugar do desta pasta ("Trocar o daqui", do Importar), sem diário: o daqui era do mapa que saiu. */
export function apagarTrocas(dir: string): Promise<void> {
  return naFilaDasTrocas(() => gravarDiario(dir, []))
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
