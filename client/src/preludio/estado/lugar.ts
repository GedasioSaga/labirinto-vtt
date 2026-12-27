import { idDoPreparoValido } from '../../lib/preparo/disco'
import { ehRegistro } from '../../lib/preparo/molde'
import { TIPO_DE_VERBETE } from '../../lib/preparo/tipos'
import type { AbaDaSessao, Lugar } from './preludio'

/**
 * O LUGAR DO PRELÚDIO QUE SAI DA MEMÓRIA: de uma janela para a outra ("Pôr em
 * janela", "Trazer para cá") e de um dia para o outro (o painel ao lado do
 * mapa). Uma leitura só, e ela conhece todas as seções: seção nova em `Lugar`
 * não compila sem entrar aqui.
 */

/** Onde uma tela do Prelúdio está. O filtro "Campanha" vai junto: a Linha do tempo, a Teia e as listas são as dele. */
export interface OndeEsta {
  readonly lugar: Lugar
  readonly campanhaId: string | null
}

type Bruto = Readonly<Record<string, unknown>>

const ABAS: readonly AbaDaSessao[] = ['roteiro', 'quadro', 'fluxo']
const ALVO_MAX = 200

/** O id do que está aberto; `null` = a lista. */
function idOuLista(valor: unknown): valor is string | null {
  return valor === null || idDoPreparoValido(valor)
}

/** O ponto do quadro (`shape:…`), se há um. */
function alvoOuNada(valor: unknown): valor is string | undefined {
  return valor === undefined || (typeof valor === 'string' && valor !== '' && valor.length <= ALVO_MAX)
}

const LEITORES: { readonly [S in Lugar['secao']]: (um: Bruto) => Extract<Lugar, { readonly secao: S }> | null } = {
  inicio: () => ({ secao: 'inicio' }),
  campanhas: () => ({ secao: 'campanhas' }),
  tempo: () => ({ secao: 'tempo' }),
  teia: () => ({ secao: 'teia' }),
  enciclopedia({ tipo, verbeteId }) {
    if (!idOuLista(verbeteId)) return null
    if (tipo === 'todos') return { secao: 'enciclopedia', tipo, verbeteId }
    const lido = TIPO_DE_VERBETE.ler(tipo, 'tipo')
    return lido.ok ? { secao: 'enciclopedia', tipo: lido.valor, verbeteId } : null
  },
  escrita: ({ paginaId }) => (idOuLista(paginaId) ? { secao: 'escrita', paginaId } : null),
  sessoes({ sessaoId, aba, alvo }) {
    const lida = ABAS.find((uma) => uma === aba)
    if (!idOuLista(sessaoId) || !alvoOuNada(alvo) || (aba !== undefined && lida === undefined)) return null
    return { secao: 'sessoes', sessaoId, ...(lida === undefined ? {} : { aba: lida }), ...(alvo === undefined ? {} : { alvo }) }
  },
  quadros({ quadroId, alvo }) {
    if (!idOuLista(quadroId) || !alvoOuNada(alvo)) return null
    return { secao: 'quadros', quadroId, ...(alvo === undefined ? {} : { alvo }) }
  },
}
const LEITOR_DA_SECAO: ReadonlyMap<unknown, (um: Bruto) => Lugar | null> = new Map(Object.entries(LEITORES))

/** O lugar que veio de fora, conferido; torto = `null`. */
export function lerLugar(bruto: unknown): Lugar | null {
  if (!ehRegistro(bruto)) return null
  return LEITOR_DA_SECAO.get(bruto.secao)?.(bruto) ?? null
}

export function lerOndeEsta(bruto: unknown): OndeEsta | null {
  if (!ehRegistro(bruto)) return null
  const { campanhaId } = bruto
  const lugar = lerLugar(bruto.lugar)
  return lugar === null || (campanhaId !== null && !idDoPreparoValido(campanhaId)) ? null : { lugar, campanhaId }
}
