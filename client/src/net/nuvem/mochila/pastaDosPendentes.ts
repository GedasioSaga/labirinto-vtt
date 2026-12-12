/**
 * A pasta convertida do mapa que entrou e as cenas dele com as fichas donas, para conferir
 * os pendentes da mochila. Fase 3: saiu do `mochilaPendente.ts`.
 */

import { ADVENTURE_FILE, parseAdventure } from '../../../lib/adventure'
import type { CenaDaJuncao } from '../../../lib/mochila/juncao'
import {
  bonecoAindaTem,
  CENA_DAS_FICHAS_DO_MAPA,
  cenasComAsFichasDoMapa,
  pendentesDoMapaQueEntrou,
} from '../../../lib/mochila/pendentes'
import { idDePastaValido, lugarDoMapa, rpgDoArquivo, type IndiceDasPastas, type RpgDaPasta } from '../../../lib/pastasDeMapas'
import type { Personagem } from '../../../lib/personagem'
import type { RecoveryCopy } from '../../../lib/recoveryCopy'
import {
  ARQUIVO_DO_RELATORIO,
  ARQUIVO_DO_RPG,
  lerCenasDoMapa,
  lerIndice,
  objetoDoTexto,
  PASTA_DAS_PASTAS,
  PASTA_DOS_MAPAS,
  type CenasLidas,
  type DiscoDaMigracao,
} from '../migracaoDaMochila'
import { SUFIXO_ANTERIOR, type EstadoDosPendentes, chavesMarcadas } from './relatorioDosPendentes'

// ───────────────────────────────────────────────────────────────────────────
// A pasta do mapa
// ───────────────────────────────────────────────────────────────────────────

/** A pasta (já convertida) do mapa que entrou. */
interface PastaConvertida {
  pastaId: string
  relatorio: string
  pastaDosMapas: string
  rpg: RpgDaPasta
  /** "Configurar só neste mapa": o mapa usa as próprias fichas, e o espelho da pasta não toca os bonecos dele. */
  proprio: boolean
}

/** O `rpg.json` como o app o lê (`lerRpgDaPasta`): o arquivo, senão a cópia `.anterior`; `null` = nenhum dos dois abre. */
async function lerRpg(disco: DiscoDaMigracao, dir: string): Promise<RpgDaPasta | null> {
  const caminho = await disco.juntar(dir, ARQUIVO_DO_RPG)
  const texto = await disco.ler(caminho)
  if (texto === null) return null
  const bruto = objetoDoTexto(texto) ?? objetoDoTexto((await disco.ler(`${caminho}${SUFIXO_ANTERIOR}`)) ?? '')
  return bruto === null ? null : rpgDoArquivo(bruto)
}

/** A pasta do mapa `chave` quando ela já mora na ficha (marcador `mochilaMigrada`); `null` = fora das pastas, pasta ainda não convertida ou ilegível. */
export async function pastaConvertidaDoMapa(disco: DiscoDaMigracao, chave: string): Promise<PastaConvertida | null> {
  const pastaDoApp = await disco.pastaDoApp()
  const pastaDasPastas = await disco.juntar(pastaDoApp, PASTA_DAS_PASTAS)
  const indice = await lerIndice(disco, pastaDasPastas)
  if (indice === null) return null
  const lugar = lugarDoMapa(indice, chave)
  if (lugar === null || !idDePastaValido(lugar.pasta.id)) return null
  const dir = await disco.juntar(pastaDasPastas, lugar.pasta.id)
  const rpg = await lerRpg(disco, dir)
  // Pasta ainda não convertida: a migração da próxima abertura junta este mapa com os outros, sem pendente.
  if (rpg === null || rpg.mochilaMigrada === undefined) return null
  return {
    pastaId: lugar.pasta.id,
    relatorio: await disco.juntar(dir, ARQUIVO_DO_RELATORIO),
    pastaDosMapas: await disco.juntar(pastaDoApp, PASTA_DOS_MAPAS),
    rpg,
    proprio: lugar.proprio,
  }
}

async function relatorioDaPasta(disco: DiscoDaMigracao, pastaId: string): Promise<string> {
  if (!idDePastaValido(pastaId)) throw new Error(`O id "${pastaId}" não serve de nome de pasta.`)
  return disco.juntar(await disco.pastaDoApp(), PASTA_DAS_PASTAS, pastaId, ARQUIVO_DO_RELATORIO)
}

/** A pasta pelo id, com o que a saída e a troca de sistema leem. */
export interface PastaPeloId {
  pastaId: string
  relatorio: string
  pastaDosMapas: string
  /** `null` = o `rpg.json` não abre. */
  rpg: RpgDaPasta | null
  /** `null` = o índice não abre. */
  indice: IndiceDasPastas | null
}

export async function pastaPeloId(disco: DiscoDaMigracao, pastaId: string): Promise<PastaPeloId> {
  const relatorio = await relatorioDaPasta(disco, pastaId)
  const pastaDoApp = await disco.pastaDoApp()
  const pastaDasPastas = await disco.juntar(pastaDoApp, PASTA_DAS_PASTAS)
  return {
    pastaId,
    relatorio,
    pastaDosMapas: await disco.juntar(pastaDoApp, PASTA_DOS_MAPAS),
    rpg: await lerRpg(disco, await disco.juntar(pastaDasPastas, pastaId)),
    indice: await lerIndice(disco, pastaDasPastas),
  }
}

/** Os mapas com pendente esperando (ou marca de conferir) que o índice já não põe nesta pasta; índice ilegível = nenhum (não dá para saber). */
export function chavesQueSairam(pasta: PastaPeloId, estado: EstadoDosPendentes): Set<string> {
  const { indice } = pasta
  if (indice === null) return new Set()
  const chaves = [...estado.itens.filter((pendente) => pendente.decisao === undefined).map((pendente) => pendente.chave), ...chavesMarcadas(estado)]
  return new Set(chaves.filter((chave) => lugarDoMapa(indice, chave)?.pasta.id !== pasta.pastaId))
}

/** As cenas do mapa `chave` (o trabalho recuperado, se for dele, no lugar das do disco). */
export async function cenasDoMapa(disco: DiscoDaMigracao, pastaDosMapas: string, chave: string, recuperado: RecoveryCopy | null): Promise<CenasLidas> {
  const lidas: CenasLidas = { cenas: [], naoAbriram: [] }
  await lerCenasDoMapa(disco, await disco.juntar(pastaDosMapas, chave), recuperado, lidas)
  return lidas
}

/** As fichas do próprio mapa que mandam na mochila e a cena à parte em que entram no aviso. */
interface FichasDonasDoMapa {
  fichas: readonly Personagem[]
  /** O nome do mapa (ou da aventura). */
  mapa: string
  /** A hora do `adventure.json`, ou a da cópia do trabalho aberto. */
  gravadaEm: number
}

/**
 * As fichas do `adventure.json` do mapa `chave` quando a aventura JÁ MIGROU
 * (`mochilaMigrada`): ali a mochila mora nelas, e o boneco só as mostra.
 * `null` = mapa solto (sem `adventure.json`), aventura ainda não migrada (a
 * mochila mora nos bonecos), sem fichas, ou `adventure.json` que não abre — o
 * app abre o mapa solto (`findAdventureFor`), e aqui também.
 */
async function fichasDaAventuraNoDisco(disco: DiscoDaMigracao, pastaDosMapas: string, chave: string): Promise<FichasDonasDoMapa | null> {
  const caminho = await disco.juntar(pastaDosMapas, chave, ADVENTURE_FILE)
  const texto = await disco.ler(caminho)
  if (texto === null) return null
  let fichas: readonly Personagem[]
  let mapa: string
  try {
    const aventura = parseAdventure(texto)
    if (aventura.mochilaMigrada === undefined || aventura.personagens === undefined) return null
    fichas = aventura.personagens
    mapa = aventura.name
  } catch {
    return null
  }
  return fichas.length === 0 ? null : { fichas, mapa, gravadaEm: await disco.gravadoEm(caminho) }
}

/** As fichas do trabalho aberto (`fichasDonasDoProprioMapa`, do mesmo instante de `recuperado`); vazio = a mochila mora nos bonecos. */
function fichasDoTrabalho(fichas: readonly Personagem[], lidas: CenasLidas, recuperado: RecoveryCopy): FichasDonasDoMapa | null {
  if (fichas.length === 0) return null
  return { fichas, mapa: lidas.cenas.length > 0 ? lidas.cenas[0].origem.mapa : recuperado.map.name, gravadaEm: recuperado.savedAtMs }
}

/**
 * As cenas do mapa `chave` (o trabalho recuperado, se for dele, no lugar das
 * do disco) com as fichas do PRÓPRIO mapa que mandam na mochila no lugar dos
 * bonecos delas (`cenasComAsFichasDoMapa`): com a aventura já migrada, o item
 * que só a ficha própria tem (o boneco apagado, ou numa cena salva antes) não
 * some calado quando a ficha da pasta passa a vencer, e o boneco velho de uma
 * cena salva antes não vira outro pendente. O mapa aberto passa as fichas do
 * editor (`fichasDoAberto`, lidas junto com `recuperado`): o disco pode estar
 * sem a mudança ainda não salva. Sem elas — o mapa fechado da conferência do
 * disco ("Mover…", a abertura, a volta do sistema) —, as do `adventure.json`.
 */
export async function cenasComAsFichasDonas(
  disco: DiscoDaMigracao,
  pastaDosMapas: string,
  chave: string,
  recuperado: RecoveryCopy | null,
  fichasDoAberto: readonly Personagem[] | undefined,
): Promise<CenasLidas> {
  const lidas = await cenasDoMapa(disco, pastaDosMapas, chave, recuperado)
  const donas = recuperado !== null && fichasDoAberto !== undefined ? fichasDoTrabalho(fichasDoAberto, lidas, recuperado) : await fichasDaAventuraNoDisco(disco, pastaDosMapas, chave)
  if (donas === null) return lidas
  return { ...lidas, cenas: cenasComAsFichasDoMapa(lidas.cenas, donas.fichas, { mapa: donas.mapa, cena: CENA_DAS_FICHAS_DO_MAPA, gravadaEm: donas.gravadaEm }) }
}

/**
 * As cenas do mapa ABERTO `chave` com o trabalho dele (`recuperado`) e, no
 * lugar dos bonecos delas, as fichas do próprio mapa que mandam na mochila
 * (`fichasDoMapa`, lidas junto com o trabalho; `cenasComAsFichasDoMapa`).
 */
export async function cenasDoTrabalhoAberto(
  disco: DiscoDaMigracao,
  pastaDosMapas: string,
  chave: string,
  recuperado: RecoveryCopy,
  fichasDoMapa: readonly Personagem[],
): Promise<CenaDaJuncao[]> {
  return (await cenasComAsFichasDonas(disco, pastaDosMapas, chave, recuperado, fichasDoMapa)).cenas
}

/**
 * Os pendentes esperando dos mapas `chaves` (que saíram da pasta) que o
 * boneco AINDA carrega (`bonecoAindaTem`, contra as fichas de agora). O que só
 * o pendente guarda — o espelho já tirou do boneco, ou o mapa sumiu — fica de
 * fora. Com a aventura já migrada, a ficha própria do mapa conta no lugar dos
 * bonecos dela (`cenasComAsFichasDonas`), como na conferência: fora da pasta
 * ela volta a ser a dona, e o item que só ela tem é dela de novo — trazê-lo o
 * deixaria nos dois lugares. Fichas da pasta ilegíveis: nenhum (não dá para saber).
 */
export async function osQueOBonecoAindaTem(
  disco: DiscoDaMigracao,
  pasta: PastaPeloId,
  estado: EstadoDosPendentes,
  chaves: ReadonlySet<string>,
  agoraMs: number,
  recuperado: RecoveryCopy | null,
): Promise<Set<string>> {
  const ainda = new Set<string>()
  if (pasta.rpg === null) return ainda
  for (const chave of chaves) {
    const esperando = estado.itens.filter((pendente) => pendente.chave === chave && pendente.decisao === undefined)
    if (esperando.length === 0) continue
    const lidas = await cenasComAsFichasDonas(disco, pasta.pastaDosMapas, chave, recuperado, undefined)
    const conferidos = pendentesDoMapaQueEntrou(pasta.rpg.personagens, chave, lidas.cenas, [], agoraMs, () => chave)
    for (const pendente of esperando) if (bonecoAindaTem(pendente, conferidos)) ainda.add(pendente.id)
  }
  return ainda
}
