/**
 * PASSAR PARA A LISTA (20/12/2026; decisão do dono, a opção A do HANDOFF; plano `docs/design/mecanicas/
 * automacao-dos-acionaveis/PLANO.md`, "Mapa antigo"): a ligação antiga do acionável ("Muda o mundo", `GatilhoDoMundo`)
 * vira o primeiro passo de "Ao acionar" (o efeito 1, Trocar estado), com um clique. Quem tira a ligação antiga e grava
 * a lista, num passo só do Ctrl+Z, é a store (`stores/mapa/fatiaDaAutomacao.ts`, `passarParaALista`).
 *
 * O jogo não muda: o mesmo estado troca, o "Perguntar antes" vira o "eu aprovo" e o "Puxar de novo" vira o da lista.
 * O antigo olhava o estado de agora; a lista conta a própria puxada. Por isso a alavanca já puxada (o estado no valor
 * dela) passa PUXADA, com o valor da volta guardado no passo, e a de uma vez só já gasta passa gasta.
 *
 * Com uma lista já montada (o antigo rodava primeiro e a lista depois), o passo entra na frente e o resto fica, com as
 * opções da lista; o "Perguntar antes" nunca some (fica o mais preso dos dois) e o "não faz nada" do antigo vira "uma vez
 * só" no passo. O que a lista sozinha não reproduz está no relatório da tarefa e no `CLAUDE.md` de `regras/`.
 */
import type { EstadoDoMundo } from '../../lib/estadoDoMundo'
import type { AutomacaoDoAcionavel, EfeitoDaAutomacao, GatilhoDoMundo, QuemAciona } from '../../types/map'
import { proximaMudanca } from '../mundoQueMuda'
import { EFEITOS_MAX, novaAutomacao, TRAVA_S } from './limites'

export type PassagemParaALista =
  /** `passoNovo` falso = a lista já tinha o mesmo estado no mesmo valor: nada entra, só a ligação antiga sai. */
  | { automacao: AutomacaoDoAcionavel; passoNovo: boolean }
  /** A lista já tem `EFEITOS_MAX` passos: o mestre tira um antes. */
  | { recusa: 'cheia' }

/** A ligação antiga não tinha trava: a lista que nasce dela começa sem, para duas puxadas rápidas valerem como antes. */
const TRAVA_DO_ANTIGO_S = TRAVA_S.minimo

/** Do mais solto ao mais preso. */
const ORDEM_DE_QUEM: readonly QuemAciona[] = ['sozinho', 'aprova', 'mestre']

const maisPreso = (a: QuemAciona, b: QuemAciona): QuemAciona => (ORDEM_DE_QUEM.indexOf(a) >= ORDEM_DE_QUEM.indexOf(b) ? a : b)

const quemDoAntigo = (gatilho: GatilhoDoMundo): QuemAciona => (gatilho.perguntar ? 'aprova' : 'sozinho')

/** Como o antigo está agora: a próxima puxada dele volta (para `voltaPara`), ou ele já está gasto. */
interface ComoEstaOAntigo {
  voltaPara?: string
  gasto: boolean
}

function comoEstaOAntigo(gatilho: GatilhoDoMundo, estados: readonly EstadoDoMundo[]): ComoEstaOAntigo {
  const proxima = proximaMudanca(gatilho, estados)
  if ('nada' in proxima) return { gasto: proxima.nada === 'gasto' }
  return proxima.volta ? { voltaPara: proxima.valor, gasto: false } : { gasto: false }
}

const MARCA: true = true

/** Sem lista (ou só com as opções): a lista é o antigo, com as opções dele. */
function listaDoAntigo(gatilho: GatilhoDoMundo, antiga: AutomacaoDoAcionavel | undefined, passo: EfeitoDaAutomacao, agora: ComoEstaOAntigo): AutomacaoDoAcionavel {
  // Sem efeito, a lista só barrava o antigo pelo "só o mestre" e pela emperrada; o resto das opções dela não valia.
  const { puxada: _puxada, ...base } = antiga ?? novaAutomacao()
  const puxada = agora.voltaPara !== undefined || agora.gasto
  return {
    ...base,
    quem: base.quem === 'mestre' ? 'mestre' : quemDoAntigo(gatilho),
    // O antigo sempre pediu a mão perto (`portasEPinosNaSessao.ts`).
    soDePerto: true,
    deNovo: gatilho.deNovo,
    travaS: TRAVA_DO_ANTIGO_S,
    efeitos: [agora.voltaPara === undefined ? passo : { ...passo, antes: agora.voltaPara }],
    ...(puxada ? { puxada: MARCA } : {}),
  }
}

/** Com lista: o passo na frente, o resto e as opções da lista ficam. `null` = a lista está cheia. */
function listaJunta(gatilho: GatilhoDoMundo, lista: AutomacaoDoAcionavel, passo: EfeitoDaAutomacao, agora: ComoEstaOAntigo): AutomacaoDoAcionavel | null {
  if (lista.efeitos.length >= EFEITOS_MAX) return null
  const umaVez = gatilho.deNovo === 'nada' ? { umaVezSo: MARCA, ...(gatilho.usado === true ? { usado: MARCA } : {}) } : {}
  // A volta da lista só leva o estado de volta se as duas estavam puxadas juntas, como numa puxada comum.
  const antes = lista.puxada === true && agora.voltaPara !== undefined ? { antes: agora.voltaPara } : {}
  return { ...lista, quem: maisPreso(lista.quem, quemDoAntigo(gatilho)), efeitos: [{ ...passo, ...umaVez, ...antes }, ...lista.efeitos] }
}

const mesmoPasso = (efeito: EfeitoDaAutomacao, gatilho: GatilhoDoMundo): boolean => efeito.tipo === 'estado' && efeito.alvo === gatilho.estadoId && efeito.valor === gatilho.valor

/** A lista que a ligação antiga vira, com a lista de agora (ausente = nenhuma) e os estados da aventura de agora. */
export function passagemParaALista(gatilho: GatilhoDoMundo, lista: AutomacaoDoAcionavel | undefined, estados: readonly EstadoDoMundo[]): PassagemParaALista {
  const passo: EfeitoDaAutomacao = { tipo: 'estado', ligado: true, alvo: gatilho.estadoId, valor: gatilho.valor }
  const agora = comoEstaOAntigo(gatilho, estados)
  if (lista === undefined || lista.efeitos.length === 0) return { automacao: listaDoAntigo(gatilho, lista, passo, agora), passoNovo: true }
  if (lista.efeitos.some((efeito) => mesmoPasso(efeito, gatilho))) return { automacao: { ...lista, quem: maisPreso(lista.quem, quemDoAntigo(gatilho)) }, passoNovo: false }
  const junta = listaJunta(gatilho, lista, passo, agora)
  return junta === null ? { recusa: 'cheia' } : { automacao: junta, passoNovo: true }
}
