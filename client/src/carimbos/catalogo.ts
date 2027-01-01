import { CARIMBOS_EMBUTIDOS, type DefinicaoDeCarimbo, type SombraDoCarimbo } from './embutidos'
import { CARIMBOS_NOVOS } from './novos'
import { CARIMBOS_VISTOS_DE_CIMA, fichaDaSolta } from './pintados/catalogo'
import type { DefinicaoDeCima } from './pintados/definicao'
import { TRACO_PADRAO, tamanhoNatural, type TracoDoCarimbo } from '../lib/carimbos'

/**
 * CATÁLOGO DE CARIMBOS: a biblioteca embutida (`embutidos.ts`, e os novos de
 * 14/11/2026 em `novos/`), as peças vistas de cima (`pintados/`, 22/12/2026)
 * e os que chegam pelo pacote do GitHub
 * (`lib/pacoteDeAnimacoes.ts`, tipo `carimbo`), no mesmo molde do catálogo
 * das texturas (`texturas/catalogo.ts`). Os importados pelo mestre não moram
 * aqui: são do mapa (`MapData.carimbosImportados`).
 */

const ID_DO_PACOTE = /^[a-z0-9-]{1,40}$/
export const NOME_DE_CARIMBO_DO_PACOTE_MAX = 60
/** Faixa do tamanho natural, em px do protótipo do relevo (`DefinicaoDeCarimbo.tamanho`). */
export const TAMANHO_NATURAL_MIN = 2
export const TAMANHO_NATURAL_MAX = 80

/** O vetor, desenhado na hora (`desenhar`), ou o visto de cima, pintado fora da thread da página (`pintar`). */
export type CarimboDoCatalogo = (DefinicaoDeCarimbo | DefinicaoDeCima) & { origem: 'embutido' | 'pacote' }

const EMBUTIDOS: readonly CarimboDoCatalogo[] = [...CARIMBOS_EMBUTIDOS, ...CARIMBOS_NOVOS, ...CARIMBOS_VISTOS_DE_CIMA].map((c) => ({ ...c, origem: 'embutido' }))

/**
 * Os ids da BIBLIOTECA: os 12 de `embutidos.ts` e os novos de `novos/`. O
 * pacote recusa qualquer um deles (aqui e em `lib/pacoteDeAnimacoes.ts`).
 */
export const IDS_DOS_EMBUTIDOS: readonly string[] = EMBUTIDOS.map((c) => c.id)

let lista: readonly CarimboDoCatalogo[] = EMBUTIDOS
let versao = 0
const ouvintes = new Set<() => void>()

/** Todos os carimbos do catálogo; a referência só muda quando o registro muda (`useSyncExternalStore`). */
export function listarCarimbos(): readonly CarimboDoCatalogo[] {
  return lista
}

export function assinarCarimbos(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
  }
}

/** O carimbo do id, ou `null` (importado, ou de um pacote que este aparelho ainda não tem). */
export function carimboDoCatalogo(id: string): CarimboDoCatalogo | null {
  return lista.find((c) => c.id === id) ?? soltaDoCatalogo(id)
}

const soltas = new Map<string, CarimboDoCatalogo>()
/** A planta ou pedra que o mestre pegou do chão: a mesma ficha a cada pergunta. */
function soltaDoCatalogo(id: string): CarimboDoCatalogo | null {
  const pronta = soltas.get(id)
  if (pronta !== undefined) return pronta
  const ficha = fichaDaSolta(id)
  if (ficha === null) return null
  const nova: CarimboDoCatalogo = { ...ficha, origem: 'embutido' }
  soltas.set(id, nova)
  return nova
}

/** O tamanho natural do importado, em px do protótipo: o de um pinheiro. */
export const TAMANHO_NATURAL_DO_IMPORTADO = 14

/**
 * O lado do tipo a 100% num mapa, em px de mundo. `unidade`: a `unidadeDoRelevo`
 * do mapa (quem chama já a tem; o catálogo não depende do relevo). A ficha do
 * carimbo e o canto das alças medem o "%" pela mesma régua.
 */
export function tamanhoNaturalDoTipo(tipo: string, unidade: number, grid: number): number {
  const definicao = carimboDoCatalogo(tipo)
  return tamanhoNatural(unidade, grid, definicao?.tamanho ?? TAMANHO_NATURAL_DO_IMPORTADO, 100, definicao?.casas)
}

/** Como o carimbo anda no Traço: o da biblioteca que tem jeito próprio, ou o padrão (importado e do pacote também). */
export function tracoDoCarimbo(id: string): TracoDoCarimbo {
  return carimboDoCatalogo(id)?.traco ?? TRACO_PADRAO
}

function trocarLista(nova: readonly CarimboDoCatalogo[]): void {
  lista = nova
  versao += 1
  for (const ouvinte of ouvintes) ouvinte()
}

/**
 * A sombra que um carimbo do PACOTE pode pedir. A `deitada` (a do tronco
 * caído, 28/10/2026) fica só na biblioteca por ora: o contrato do pacote não
 * muda, e um app mais velho não recusa carimbo de pacote por ela.
 */
export function ehSombraDeCarimbo(valor: unknown): valor is SombraDoCarimbo {
  return valor === 'em-pe' || valor === 'baixa' || valor === 'nenhuma'
}

/**
 * Registra um carimbo de FORA (pacote). Confere a forma em tempo de execução
 * e recusa (`false`) o que não serve; id da biblioteca é recusado (o
 * embutido ganha). O desenho de fora roda por `Reflect.apply`, e o erro dele
 * só deixa o desenho vazio (quem assa confere — `arte.ts`).
 */
export function registrarCarimboDoPacote(info: unknown): boolean {
  if (typeof info !== 'object' || info === null) return false
  if (!('id' in info) || typeof info.id !== 'string' || !ID_DO_PACOTE.test(info.id)) return false
  const id = info.id
  if (IDS_DOS_EMBUTIDOS.includes(id)) return false
  if (!('nome' in info) || typeof info.nome !== 'string') return false
  const nome = info.nome.trim()
  if (nome === '' || nome.length > NOME_DE_CARIMBO_DO_PACOTE_MAX) return false
  if (!('tamanho' in info) || typeof info.tamanho !== 'number' || !Number.isFinite(info.tamanho)) return false
  const tamanho = info.tamanho
  if (tamanho < TAMANHO_NATURAL_MIN || tamanho > TAMANHO_NATURAL_MAX) return false
  if (!('sombra' in info) || !ehSombraDeCarimbo(info.sombra)) return false
  const sombra = info.sombra
  if (!('desenhar' in info) || typeof info.desenhar !== 'function') return false
  const desenhoDeFora = info.desenhar
  const carimbo: CarimboDoCatalogo = {
    id,
    nome,
    tamanho,
    sombra,
    origem: 'pacote',
    desenhar: (g, giro, semente) => {
      Reflect.apply(desenhoDeFora, undefined, [g, giro, semente])
    },
  }
  trocarLista([...lista.filter((c) => c.id !== id), carimbo])
  return true
}

/** Tira todos os do pacote (o pacote novo substitui o anterior inteiro). Os embutidos ficam. */
export function esquecerCarimbosDeFora(): void {
  if (lista === EMBUTIDOS) return
  trocarLista(EMBUTIDOS)
}
