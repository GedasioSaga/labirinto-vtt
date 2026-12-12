/**
 * O relatório dos pendentes da mochila como arquivo (`migracao-da-mochila.json` da pasta): os
 * nomes dos campos, a leitura e a gravação do estado, as marcas dos mapas a conferir e a
 * impressão da ficha do "Trazer" interrompido. Fase 3: saiu do `mochilaPendente.ts`.
 */

import { readCarriedItems } from '../../../lib/items'
import type { DecisaoDoPendente, ItemPendente } from '../../../lib/mochila/pendentes'
import { rpgDoArquivo, serializarRpg } from '../../../lib/pastasDeMapas'
import type { Personagem } from '../../../lib/personagem'
import { moedasDe, readMoedas } from '../../../lib/troca'
import { objetoDoTexto, type Bruto, type DiscoDaMigracao } from '../migracaoDaMochila'
import { isRecord } from '../../../lib/fio/validar'

const MAPAS_POR_CONFERIR = 'mapasPorConferir'
const FICHAS_NOVAS_POR_CONFERIR = 'fichasNovasPorConferir'
const TRAZENDO = 'trazendo'
const ITENS_DOS_MAPAS_QUE_ENTRARAM = 'itensDeMapasQueEntraram'
const SEM_SISTEMA_DESDE = 'semSistemaDesde'
/** FNV-1a de 32 bits: o resumo da mochila e da bolsa de uma ficha (`impressaoDaFicha`). */
const FNV_INICIO = 0x811c9dc5
const FNV_PRIMO = 0x01000193
export const SUFIXO_ANTERIOR = '.anterior'
const SUFIXO_DANIFICADO = '.danificado'
const VERSAO_DO_RELATORIO = 1

// ───────────────────────────────────────────────────────────────────────────
// O relatório como arquivo
// ───────────────────────────────────────────────────────────────────────────

/**
 * O "Trazer" começado e ainda não anotado: como a ficha está sem a soma
 * (`antes`) e com ela (`depois`), por `impressaoDaFicha`. Listas: o "Trazer"
 * de outro pendente da MESMA ficha (as moedas do mesmo boneco) acrescenta a
 * impressão que vai deixar (`marcasComASoma`), e esta marca continua
 * reconhecendo a ficha — com ou sem a soma dela.
 */
export interface MarcaDoTrazer {
  antes: string[]
  depois: string[]
  moedasDeFora: number
}

export interface EstadoDosPendentes {
  /** O relatório como veio (o que a migração escreveu fica como está). */
  bruto: Bruto
  /** Mapas a conferir com TODAS as fichas da pasta (o mapa que entrou, a volta do sistema). */
  porConferir: string[]
  /** Mapas a conferir SÓ com estas fichas (a ficha nova que entrou na pasta), por chave. */
  fichasPorConferir: ReadonlyMap<string, readonly string[]>
  /** O "Trazer" começado, por id do pendente. */
  trazendo: ReadonlyMap<string, MarcaDoTrazer>
  itens: ItemPendente[]
  /** Linhas que este app não entende: voltam ao arquivo como vieram. */
  tortas: unknown[]
  /** A pasta convertida está sem Sistema universal desde então (ms); `null` = tem sistema. */
  semSistemaDesde: number | null
  /** O texto do relatório danificado, para a cópia ao lado antes da primeira gravação; `null` = leu limpo. */
  danificado: string | null
}

function textoOuNulo(valor: unknown): string | null {
  return typeof valor === 'string' ? valor : null
}

function horaDoArquivo(valor: unknown): number | null {
  if (typeof valor !== 'string') return null
  const ms = Date.parse(valor)
  return Number.isFinite(ms) ? ms : null
}

function decisaoDoArquivo(valor: unknown): DecisaoDoPendente | undefined {
  return valor === 'trazido' || valor === 'ignorado' || valor === 'incerto' || valor === 'saiu' ? valor : undefined
}

/** Uma linha do relatório; torta = `null` (fica no arquivo como veio, ver `tortas`). */
function pendenteDoArquivo(valor: unknown): ItemPendente | null {
  if (!isRecord(valor)) return null
  const id = textoOuNulo(valor.id)
  const chave = textoOuNulo(valor.chave)
  const personagemId = textoOuNulo(valor.fichaId)
  if (id === null || chave === null || personagemId === null) return null
  const decisao = decisaoDoArquivo(valor.decisao)
  const decididoEm = horaDoArquivo(valor.decididoEm)
  const comum = {
    id,
    chave,
    mapa: textoOuNulo(valor.mapa) ?? '',
    cena: textoOuNulo(valor.cena) ?? '',
    personagemId,
    personagem: textoOuNulo(valor.ficha) ?? '',
    boneco: textoOuNulo(valor.boneco) ?? '',
    entrouEm: horaDoArquivo(valor.entrouEm) ?? 0,
    ...(decisao === undefined ? {} : { decisao }),
    ...(decididoEm === null ? {} : { decididoEm }),
  }
  if (valor.tipo === 'item') {
    const item = readCarriedItems([valor.item])?.[0]
    return item === undefined ? null : { ...comum, tipo: 'item', item }
  }
  if (valor.tipo === 'moedas') {
    const moedas = readMoedas(valor.moedas)
    return moedas === undefined || moedas <= 0 ? null : { ...comum, tipo: 'moedas', moedas }
  }
  return null
}

function hora(ms: number): string {
  return new Date(ms).toISOString()
}

/** A linha como o mestre lê no relatório: a ficha pelo nome e pelo id, as horas por extenso. */
function pendenteParaOArquivo(pendente: ItemPendente): Bruto {
  const conteudo = pendente.tipo === 'item' ? { tipo: pendente.tipo, item: pendente.item } : { tipo: pendente.tipo, moedas: pendente.moedas }
  return {
    id: pendente.id,
    chave: pendente.chave,
    mapa: pendente.mapa,
    cena: pendente.cena,
    ficha: pendente.personagem,
    fichaId: pendente.personagemId,
    boneco: pendente.boneco,
    ...conteudo,
    entrouEm: hora(pendente.entrouEm),
    ...(pendente.decisao === undefined ? {} : { decisao: pendente.decisao }),
    ...(pendente.decididoEm === undefined ? {} : { decididoEm: hora(pendente.decididoEm) }),
  }
}

function relatorioNovo(): Bruto {
  return { versao: VERSAO_DO_RELATORIO }
}

/** `fichasNovasPorConferir`: chave do mapa → ids das fichas; o que não é lista de texto fica de fora. */
function fichasPorConferirDoArquivo(valor: unknown): Map<string, string[]> {
  const marcas = new Map<string, string[]>()
  if (!isRecord(valor)) return marcas
  for (const [chave, ids] of Object.entries(valor)) {
    const validos = Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : []
    if (validos.length > 0) marcas.set(chave, validos)
  }
  return marcas
}

/** As impressões de uma marca: a lista, ou o texto só que a versão anterior gravava. O que não é texto fica de fora. */
function impressoesDoArquivo(valor: unknown): string[] {
  if (typeof valor === 'string') return [valor]
  return Array.isArray(valor) ? valor.filter((impressao): impressao is string => typeof impressao === 'string') : []
}

/** `trazendo`: id do pendente → a marca; a torta fica de fora (o "Trazer" seguinte soma como se fosse o primeiro). */
function trazendoDoArquivo(valor: unknown): Map<string, MarcaDoTrazer> {
  const marcas = new Map<string, MarcaDoTrazer>()
  if (!isRecord(valor)) return marcas
  for (const [id, marca] of Object.entries(valor)) {
    if (!isRecord(marca)) continue
    const antes = impressoesDoArquivo(marca.antes)
    const depois = impressoesDoArquivo(marca.depois)
    if (antes.length === 0 || depois.length === 0) continue
    const { moedasDeFora } = marca
    marcas.set(id, { antes, depois, moedasDeFora: typeof moedasDeFora === 'number' && Number.isSafeInteger(moedasDeFora) && moedasDeFora > 0 ? moedasDeFora : 0 })
  }
  return marcas
}

export async function lerEstado(disco: DiscoDaMigracao, relatorio: string): Promise<EstadoDosPendentes> {
  const texto = await disco.ler(relatorio)
  const bruto = texto === null ? relatorioNovo() : objetoDoTexto(texto)
  if (bruto === null) {
    return { bruto: relatorioNovo(), porConferir: [], fichasPorConferir: new Map(), trazendo: new Map(), itens: [], tortas: [], danificado: texto, semSistemaDesde: null }
  }
  const marcas = Array.isArray(bruto[MAPAS_POR_CONFERIR]) ? bruto[MAPAS_POR_CONFERIR] : []
  const porConferir = marcas.filter((chave): chave is string => typeof chave === 'string')
  const itens: ItemPendente[] = []
  const tortas: unknown[] = []
  for (const linha of Array.isArray(bruto[ITENS_DOS_MAPAS_QUE_ENTRARAM]) ? bruto[ITENS_DOS_MAPAS_QUE_ENTRARAM] : []) {
    const lida = pendenteDoArquivo(linha)
    if (lida === null) tortas.push(linha)
    else itens.push(lida)
  }
  return {
    bruto,
    porConferir,
    fichasPorConferir: fichasPorConferirDoArquivo(bruto[FICHAS_NOVAS_POR_CONFERIR]),
    trazendo: trazendoDoArquivo(bruto[TRAZENDO]),
    itens,
    tortas,
    danificado: null,
    semSistemaDesde: horaDoArquivo(bruto[SEM_SISTEMA_DESDE]),
  }
}

/** Grava o estado no relatório. O relatório danificado ganha antes uma cópia ao lado, nunca apagada. */
export async function gravarEstado(disco: DiscoDaMigracao, relatorio: string, estado: EstadoDosPendentes, agoraMs: number): Promise<void> {
  if (estado.danificado !== null) await disco.gravar(`${relatorio}${SUFIXO_DANIFICADO}-${agoraMs}`, estado.danificado)
  // O que este arquivo controla sai do que veio e volta só quando tem conteúdo: a marca resolvida não fica para trás.
  const { [SEM_SISTEMA_DESDE]: _desdeAntes, [FICHAS_NOVAS_POR_CONFERIR]: _fichasAntes, [TRAZENDO]: _trazendoAntes, ...semOQueMuda } = estado.bruto
  const bruto = {
    ...semOQueMuda,
    ...(estado.semSistemaDesde === null ? {} : { [SEM_SISTEMA_DESDE]: hora(estado.semSistemaDesde) }),
    [MAPAS_POR_CONFERIR]: estado.porConferir,
    ...(estado.fichasPorConferir.size === 0 ? {} : { [FICHAS_NOVAS_POR_CONFERIR]: Object.fromEntries(estado.fichasPorConferir) }),
    ...(estado.trazendo.size === 0 ? {} : { [TRAZENDO]: Object.fromEntries(estado.trazendo) }),
    [ITENS_DOS_MAPAS_QUE_ENTRARAM]: [...estado.itens.map(pendenteParaOArquivo), ...estado.tortas],
  }
  await disco.gravar(relatorio, JSON.stringify(bruto, null, 2))
}

/** Os mapas com alguma marca de conferir (todas as fichas ou só as novas), sem repetir. */
export function chavesMarcadas(estado: EstadoDosPendentes): string[] {
  return [...estado.porConferir, ...[...estado.fichasPorConferir.keys()].filter((chave) => !estado.porConferir.includes(chave))]
}

export function temMarca(estado: EstadoDosPendentes, chave: string): boolean {
  return estado.porConferir.includes(chave) || estado.fichasPorConferir.has(chave)
}

/** O estado sem as marcas de conferir do mapa `chave`. */
export function semAMarca(estado: EstadoDosPendentes, chave: string): EstadoDosPendentes {
  const fichasPorConferir = new Map(estado.fichasPorConferir)
  fichasPorConferir.delete(chave)
  return { ...estado, porConferir: estado.porConferir.filter((marcada) => marcada !== chave), fichasPorConferir }
}

/** O texto com as chaves de todo objeto em ordem: o mesmo conteúdo dá o mesmo texto, venha o objeto de onde vier. */
function textoCanonico(valor: unknown): string {
  if (Array.isArray(valor)) return `[${valor.map(textoCanonico).join(',')}]`
  if (isRecord(valor)) {
    const chaves = Object.keys(valor)
      .filter((chave) => valor[chave] !== undefined)
      .sort()
    return `{${chaves.map((chave) => `${JSON.stringify(chave)}:${textoCanonico(valor[chave])}`).join(',')}}`
  }
  return JSON.stringify(valor) ?? 'null'
}

function resumo(texto: string): string {
  let hash = FNV_INICIO
  for (let i = 0; i < texto.length; i++) hash = Math.imul(hash ^ texto.charCodeAt(i), FNV_PRIMO) >>> 0
  return `${texto.length}-${hash.toString(16)}`
}

/**
 * A mochila e a bolsa da ficha como o `rpg.json` as devolve (gravada e lida
 * de novo, para a ficha prevista e a lida do disco darem o mesmo texto), num
 * resumo curto: o "Trazer" interrompido confere por ela se a soma já entrou.
 */
export function impressaoDaFicha(ficha: Personagem): string {
  const lida = rpgDoArquivo(objetoDoTexto(serializarRpg({ personagens: [ficha] }))).personagens.find((personagem) => personagem.id === ficha.id) ?? ficha
  return resumo(textoCanonico({ mochila: lida.mochila ?? [], moedas: moedasDe(lida) }))
}
