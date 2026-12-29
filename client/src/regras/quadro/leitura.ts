import { isRecord } from '../../lib/fio/validar'
import { ehRefDeMidia } from '../../lib/midia'
import type { FioDoQuadro, ItemDoQuadro, QuadroDaPeca, QuemVeNoQuadro } from '../../types/mapa/quadro'
import { ehBilheteDela } from './estado'

/**
 * O QUADRO COMO VEM DO DISCO (29/12/2026): torto cai sozinho, e o resto fica. Os tetos são os mesmos da tela e do fio
 * (`net/protocoloDasPecasDeUso.ts`), e moram aqui.
 */

/** As coisas do mestre. Os bilhetes das jogadoras têm a conta deles: o quadro cheio do mestre não muda nada para elas. */
export const COISAS_NO_QUADRO_MAX = 60
export const BILHETES_DELAS_MAX = 60
export const FIOS_NO_QUADRO_MAX = 80
export const TEXTO_DO_BILHETE_MAX = 240
export const LEGENDA_DA_FOTO_MAX = 60
export const PALAVRA_DO_FIO_MAX = 24
/** O tamanho da cortiça nas medidas da peça: `x` e `y` vão de 0 a isto. */
export const LADO_DA_CORTICA = 1000
/** O id é sorteado no app (uuid); a folga é para o que outra versão grave. */
export const ID_DO_QUADRO_MAX = 64
const NOME_MAX = 120
const NOMES_POR_COISA_MAX = 40

const textoAparado = (valor: unknown, max: number): string => (typeof valor === 'string' ? valor.trim().slice(0, max) : '')

const idLido = (valor: unknown): string | null => (typeof valor === 'string' && valor !== '' && valor.length <= ID_DO_QUADRO_MAX ? valor : null)

/** O lugar na cortiça, dentro dela. */
export const naCortica = (valor: number): number => Math.round(Math.min(LADO_DA_CORTICA, Math.max(0, valor)))

const lugarLido = (valor: unknown): number => (typeof valor === 'number' && Number.isFinite(valor) ? naCortica(valor) : LADO_DA_CORTICA / 2)

/** Torto é "só o mestre": na dúvida, a coisa fica escondida. */
function quemVeLido(valor: unknown): QuemVeNoQuadro | undefined {
  if (valor === 'todos') return 'todos'
  if (!Array.isArray(valor)) return undefined
  const nomes = [...new Set(valor.map((nome) => textoAparado(nome, NOME_MAX)).filter((nome) => nome !== ''))].slice(0, NOMES_POR_COISA_MAX)
  return nomes.length > 0 ? nomes : undefined
}

function itemLido(valor: unknown): ItemDoQuadro | null {
  if (!isRecord(valor)) return null
  const id = idLido(valor.id)
  if (id === null) return null
  const vistoPor = quemVeLido(valor.vistoPor)
  const comum = { id, x: lugarLido(valor.x), y: lugarLido(valor.y), ...(vistoPor === undefined ? {} : { vistoPor }) }
  if (valor.tipo === 'foto') {
    if (!ehRefDeMidia(valor.imagem)) return null
    const legenda = textoAparado(valor.legenda, LEGENDA_DA_FOTO_MAX)
    return { ...comum, tipo: 'foto', imagem: valor.imagem, ...(legenda === '' ? {} : { legenda }) }
  }
  if (valor.tipo === 'bilhete') {
    const texto = textoAparado(valor.texto, TEXTO_DO_BILHETE_MAX)
    const de = textoAparado(valor.de, NOME_MAX)
    return texto === '' ? null : { ...comum, tipo: 'bilhete', texto, ...(de === '' ? {} : { de }) }
  }
  if (valor.tipo === 'cartao') {
    const verbeteId = textoAparado(valor.verbeteId, NOME_MAX)
    return verbeteId === '' ? null : { ...comum, tipo: 'cartao', verbeteId, copia: textoAparado(valor.copia, NOME_MAX) }
  }
  return null
}

/** Só o fio entre duas coisas que existem, e um por par. */
function fiosLidos(valor: unknown, itens: readonly ItemDoQuadro[]): FioDoQuadro[] {
  if (!Array.isArray(valor)) return []
  const existem = new Set(itens.map(({ id }) => id))
  const pares = new Set<string>()
  const fios: FioDoQuadro[] = []
  for (const bruto of valor) {
    if (!isRecord(bruto) || fios.length >= FIOS_NO_QUADRO_MAX) continue
    const [id, de, para] = [idLido(bruto.id), idLido(bruto.de), idLido(bruto.para)]
    if (id === null || de === null || para === null || de === para || !existem.has(de) || !existem.has(para)) continue
    const par = [de, para].sort().join('|')
    if (pares.has(par)) continue
    pares.add(par)
    const palavra = textoAparado(bruto.palavra, PALAVRA_DO_FIO_MAX)
    fios.push({ id, de, para, ...(palavra === '' ? {} : { palavra }) })
  }
  return fios
}

/** Deixa passar as primeiras de cada conta: as do mestre e os bilhetes delas. */
function cabeNoTeto(): (coisa: ItemDoQuadro) => boolean {
  let [doMestre, delas] = [0, 0]
  return (coisa) => (ehBilheteDela(coisa) ? ++delas <= BILHETES_DELAS_MAX : ++doMestre <= COISAS_NO_QUADRO_MAX)
}

/** `undefined` = não é um quadro: a peça volta a ser enfeite. */
export function quadroLido(valor: unknown): QuadroDaPeca | undefined {
  if (!isRecord(valor)) return undefined
  const ids = new Set<string>()
  const itens = (Array.isArray(valor.itens) ? valor.itens : [])
    .flatMap((bruto) => itemLido(bruto) ?? [])
    .filter(({ id }) => !ids.has(id) && ids.add(id).size > 0)
    .filter(cabeNoTeto())
  return {
    itens,
    fios: fiosLidos(valor.fios, itens),
    ...(valor.bilhetesDelas === true ? { bilhetesDelas: true as const } : {}),
    ...(valor.desligado === true ? { desligado: true as const } : {}),
  }
}
