import { ehRefDeMidia } from '../../lib/midia'
import type { Pin } from '../../types/map'
import type { JeitoDaLoja, LugarDaLoja, NoticiaDaLoja, PrateleiraDaLoja, VitrineDaLoja } from '../../types/mapa/loja'
import { LUGARES_DA_LOJA } from './cenarios'
import { comAsMudadas, ehChaveDaRegra, soAsMudadas, type RegrasMudadas } from './escolhas'
import { JEITOS_DA_LOJA } from './jeitos'
import { lerCasaDoArquivo, lerLivroDoArquivo } from './leituraDoLivro'

/**
 * A VITRINE COMO VEIO DE FORA (o disco ou um modelo): campo a campo. O torto sai sozinho e o resto fica; imagem só por referência de mídia,
 * nunca embutida nem endereço de fora. `{}` continua `{}`: é a loja que o mestre já abriu na tela nova e deixou de fábrica.
 */

export const PRATELEIRAS_MAX = 12
export const PRATELEIRA_NOME_MAX = 24
export const QUEM_NOME_MAX = 30
export const SENHA_MAX = 40
export const NOTICIAS_MAX = 20
export const NOTICIA_NOME_MAX = 40
/** Quanto uma notícia muda o preço, para baixo e para cima, em %. */
export const NOTICIA_PCT: readonly [number, number] = [-80, 200]
export const POR_PAGINA_MIN = 6
export const POR_PAGINA_MAX = 60
const ID_MAX = 60

const isRecord = (valor: unknown): valor is Record<string, unknown> => typeof valor === 'object' && valor !== null && !Array.isArray(valor)
const texto = (valor: unknown, teto: number): string => (typeof valor === 'string' ? valor.slice(0, teto) : '')
const inteiroNaFaixa = (valor: unknown, min: number, max: number): number | undefined => (typeof valor === 'number' && Number.isInteger(valor) && valor >= min && valor <= max ? valor : undefined)
const lugar = (valor: unknown): LugarDaLoja | undefined => LUGARES_DA_LOJA.find((l) => l === valor)
const jeito = (valor: unknown): JeitoDaLoja | undefined => JEITOS_DA_LOJA.find((j) => j === valor)

function semRepetir<T extends { id: string }>(lista: T[], teto: number): T[] | undefined {
  const vistos = new Set<string>()
  const unicos = lista.filter(({ id }) => !vistos.has(id) && vistos.add(id)).slice(0, teto)
  return unicos.length === 0 ? undefined : unicos
}

function prateleiras(valor: unknown): PrateleiraDaLoja[] | undefined {
  if (!Array.isArray(valor)) return undefined
  return semRepetir(valor.flatMap((s) => (isRecord(s) && texto(s.id, ID_MAX) !== '' ? [{ id: texto(s.id, ID_MAX), nome: texto(s.nome, PRATELEIRA_NOME_MAX) }] : [])), PRATELEIRAS_MAX)
}

function noticias(valor: unknown): NoticiaDaLoja[] | undefined {
  if (!Array.isArray(valor)) return undefined
  const lidas = valor.flatMap((n) => {
    const pct = isRecord(n) ? inteiroNaFaixa(n.pct, NOTICIA_PCT[0], NOTICIA_PCT[1]) : undefined
    if (!isRecord(n) || pct === undefined || texto(n.id, ID_MAX) === '') return []
    return [{ id: texto(n.id, ID_MAX), nome: texto(n.nome, NOTICIA_NOME_MAX), categoria: texto(n.categoria, NOTICIA_NOME_MAX), pct, ...(n.ligada === true ? { ligada: true as const } : {}) }]
  })
  return semRepetir(lidas, NOTICIAS_MAX)
}

function regras(valor: unknown): RegrasMudadas | undefined {
  if (!isRecord(valor)) return undefined
  const lidas: RegrasMudadas = {}
  for (const [chave, regra] of Object.entries(valor)) {
    if (!ehChaveDaRegra(chave) || !isRecord(regra) || typeof regra.liga !== 'boolean') continue
    lidas[chave] = { liga: regra.liga, ...(typeof regra.valor === 'number' ? { valor: regra.valor } : {}) }
  }
  return soAsMudadas(comAsMudadas(lidas))
}

function quemVende(valor: unknown): VitrineDaLoja['quem'] {
  if (!isRecord(valor)) return undefined
  const nome = texto(valor.nome, QUEM_NOME_MAX)
  const quem = { ...(nome === '' ? {} : { nome }), ...(ehRefDeMidia(valor.imagem) ? { imagem: valor.imagem } : {}) }
  return Object.keys(quem).length === 0 ? undefined : quem
}

/** Só as chaves com valor: a ausente continua ausente no arquivo. */
function semVazios(vitrine: VitrineDaLoja): VitrineDaLoja {
  const limpa = { ...vitrine }
  for (const [chave, valor] of Object.entries(limpa)) if (valor === undefined) Reflect.deleteProperty(limpa, chave)
  return limpa
}

export function lerVitrineDoArquivo(valor: unknown): VitrineDaLoja | undefined {
  if (!isRecord(valor)) return undefined
  const senha = texto(valor.senha, SENHA_MAX)
  return semVazios({
    cenario: lugar(valor.cenario),
    fundo: ehRefDeMidia(valor.fundo) ? valor.fundo : undefined,
    quem: quemVende(valor.quem),
    jeito: jeito(valor.jeito),
    humor: inteiroNaFaixa(valor.humor, 0, 100),
    porPagina: inteiroNaFaixa(valor.porPagina, POR_PAGINA_MIN, POR_PAGINA_MAX),
    prateleiras: prateleiras(valor.prateleiras),
    regras: regras(valor.regras),
    noticias: noticias(valor.noticias),
    senha: senha === '' ? undefined : senha,
    renovouNoDia: typeof valor.renovouNoDia === 'number' && Number.isSafeInteger(valor.renovouNoDia) ? valor.renovouNoDia : undefined,
    casa: lerCasaDoArquivo(valor.casa),
    livro: lerLivroDoArquivo(valor.livro),
  })
}

/** O pino com a vitrine conferida. Sem a chave no arquivo, a chave não nasce; `vitrineNaTela` é só do recorte da jogadora e nunca vem do disco. */
export function pinoComVitrineDoArquivo(pin: Pin): Pin {
  if (!('vitrine' in pin) && !('vitrineNaTela' in pin)) return pin
  const lida = lerVitrineDoArquivo(pin.vitrine)
  const copia: Pin = { ...pin }
  Reflect.deleteProperty(copia, 'vitrineNaTela')
  Reflect.deleteProperty(copia, 'vitrine')
  return lida === undefined ? copia : { ...copia, vitrine: lida }
}
