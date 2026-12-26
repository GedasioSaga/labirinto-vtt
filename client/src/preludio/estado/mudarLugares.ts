import { create } from 'zustand'
import { motivoDaFalhaDeDisco } from '../../lib/foraDoApp'
import { gravarTeia, lerTeia } from '../../lib/preparo/disco'
import type { Ponto } from '../../lib/preparo/posicoesDaTeia'
import { lugaresGuardados } from '../../lib/preparo/teia'
import { ARQUIVO_DA_TEIA } from '../../lib/preparo/tipos'
import { avisarMudanca } from '../janela/mudancas'
import { usePreludio } from './preludio'
import { comLugares, lugaresPorGravar, useLugaresDaTeia, type MudancaDeLugar } from './teia'
import { umaPorVezNoApp } from './umaPorVezNoApp'

/** MUDAR O LUGAR DOS ROSTOS DA TEIA, com desfazer e refazer: um passo por gesto. */

/**
 * Muda o lugar de alguns rostos: na tela na hora, e no disco sobre o que está lá
 * (a outra janela pode ter mexido em outros). Devolve o motivo quando não
 * gravou; na parede só de leitura, vale até sair da tela.
 */
export async function mudarLugares(mudanca: MudancaDeLugar): Promise<string | null> {
  useLugaresDaTeia.setState(({ lugares }) => ({ lugares: comLugares(lugares, mudanca) }))
  const { bloqueio } = useLugaresDaTeia.getState()
  if (bloqueio !== null || usePreludio.getState().travado) return bloqueio
  // A seta segurada muda 30 vezes por segundo: o que chega durante uma gravação vai junto na próxima.
  const jaVai = lugaresPorGravar.size > 0
  for (const [id, ponto] of mudanca) lugaresPorGravar.set(id, ponto)
  if (jaVai) return null
  return umaPorVezNoApp('teia', async () => {
    const mudanca = new Map(lugaresPorGravar)
    lugaresPorGravar.clear()
    const lido = await lerTeia()
    if (lido.estado === 'falhou' || lido.estado === 'somenteLeitura') return lido.aviso
    const teia = lido.estado === 'novo' ? { formato: ARQUIVO_DA_TEIA.formato, porEscopo: {} } : lido.valor
    try {
      await gravarTeia({ ...teia, posicoes: Object.fromEntries(comLugares(lugaresGuardados(teia), mudanca)) })
    } catch (erro) {
      return `O lugar na parede não foi gravado: ${motivoDaFalhaDeDisco(erro)}`
    }
    avisarMudanca({ o: 'teia' })
    return null
  })
}

// ─── Desfazer e refazer ──────────────────────────────────────────────────────

/** Até onde o desfazer volta. */
const PASSOS_PARA_VOLTAR = 100
/** A seta do teclado apertada de novo dentro disto continua o mesmo passo. */
const EMENDA_MS = 1000

/** Um gesto: onde cada rosto estava e onde ficou. */
export interface PassoDaTeia {
  readonly de: MudancaDeLugar
  readonly para: MudancaDeLugar
}

interface HistoricoDaTeia {
  readonly antes: readonly PassoDaTeia[]
  readonly depois: readonly PassoDaTeia[]
  readonly emenda: { readonly nome: string; readonly quando: number } | null
}

/** O desfazer é desta janela, e continua valendo ao sair da Teia e voltar. */
export const useHistoricoDaTeia = create<HistoricoDaTeia>()(() => ({ antes: [], depois: [], emenda: null }))

const mesmoLugar = (a: Ponto | null, b: Ponto | null): boolean => a === b || (a !== null && b !== null && a.x === b.x && a.y === b.y)
const agora = (id: string): Ponto | null => useLugaresDaTeia.getState().lugares.get(id) ?? null

/** Muda o lugar e guarda o passo. Mudanças seguidas com o mesmo nome em `junto` (a seta segurada) voltam de uma vez. */
export function moverNaTeia(mudanca: MudancaDeLugar, junto: string | null = null): Promise<string | null> {
  const mudam = [...mudanca].map(([id, ponto]) => [id, ponto === null ? null : { x: Math.round(ponto.x), y: Math.round(ponto.y) }] as const).filter(([id, ponto]) => !mesmoLugar(agora(id), ponto))
  if (mudam.length === 0) return Promise.resolve(null)
  const passo: PassoDaTeia = { de: new Map(mudam.map(([id]) => [id, agora(id)])), para: new Map(mudam) }
  const quando = Date.now()
  useHistoricoDaTeia.setState(({ antes, emenda }) => {
    const ultimo = antes.at(-1)
    const emendou = ultimo !== undefined && junto !== null && emenda?.nome === junto && quando - emenda.quando < EMENDA_MS
    const novos = emendou ? [...antes.slice(0, -1), { de: new Map([...passo.de, ...ultimo.de]), para: new Map([...ultimo.para, ...passo.para]) }] : [...antes, passo].slice(-PASSOS_PARA_VOLTAR)
    return { antes: novos, depois: [], emenda: junto === null ? null : { nome: junto, quando } }
  })
  return mudarLugares(passo.para)
}

/**
 * Desfaz (`antes`) ou refaz (`depois`) um passo. Quem a outra janela moveu
 * depois fica onde ela pôs; o passo em que não sobra ninguém é pulado. Devolve
 * o que mudou; `null` = não havia o que fazer.
 */
export function andarNaTeia(para: 'antes' | 'depois'): MudancaDeLugar | null {
  const historico = useHistoricoDaTeia.getState()
  const daqui = [...historico[para]]
  for (let passo = daqui.pop(); passo !== undefined; passo = daqui.pop()) {
    const [chegada, saida] = para === 'antes' ? [passo.de, passo.para] : [passo.para, passo.de]
    const valem = [...chegada].filter(([id]) => mesmoLugar(agora(id), saida.get(id) ?? null))
    if (valem.length === 0) continue
    const so = (lado: MudancaDeLugar): MudancaDeLugar => new Map(valem.map(([id]) => [id, lado.get(id) ?? null]))
    const feito: PassoDaTeia = { de: so(passo.de), para: so(passo.para) }
    useHistoricoDaTeia.setState(para === 'antes' ? { antes: daqui, depois: [...historico.depois, feito], emenda: null } : { antes: [...historico.antes, feito], depois: daqui, emenda: null })
    const mudanca = new Map(valem)
    void mudarLugares(mudanca)
    return mudanca
  }
  useHistoricoDaTeia.setState({ [para]: [], emenda: null })
  return null
}
