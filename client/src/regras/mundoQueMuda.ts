/**
 * O MUNDO QUE MUDA (ideia 8 da imersão, protótipo aprovado em 14/12/2026): o pino de alavanca ou um objeto do mapa
 * (alavanca de parede ou de chão, roda de válvula, painel, disjuntor) liga a um ESTADO DO MUNDO da aventura. O
 * jogador puxa, o mestre deixa (ou muda na hora, se ele desligou a pergunta), o estado troca de valor e tudo o que
 * já obedece a esse estado (porta, pino de viagem, zona, luz, rotina) muda junto, em todas as cenas.
 *
 * Regra pura, igual para o mestre e o jogador: sem React, Pixi, rede nem store. A ligação nunca sai no recorte do
 * jogador (o `pinForPlayer` e o `pecasParaJogador` são listas do que vai): ele só vê o mundo depois da mudança.
 */
import type { EstadoDoMundo } from '../lib/estadoDoMundo'
import type { GatilhoDoMundo } from '../types/map'

export type { GatilhoDoMundo, PuxarDeNovo } from '../types/map'

/** O que a próxima puxada faria. `nada` diz por quê, para o mestre (o jogador lê a mesma frase de sempre). */
export type ProximaMudanca =
  | { estadoId: string; valor: string; antes: string; volta: boolean }
  | { nada: 'sem-estado' | 'sem-valor' | 'gasto' | 'ja-vale' }

/**
 * Os objetos do catálogo que servem de gatilho (pedido do dono, 14/12/2026 14:46: "existem varios objetos que servem
 * para isso"). Ids do catálogo de mobília (`Prop.mobilia`).
 */
export const OBJETOS_QUE_MUDAM_O_MUNDO: readonly string[] = [
  'alavancaDeParede',
  'alavancaDeChao',
  'painelDeAlavancas',
  'manivelaDeValvula',
  'painelDeValvulas',
  'quadroDeDisjuntores',
  'rodaDeEmpurrar',
]

export function objetoMudaOMundo(mobilia: string | undefined): boolean {
  return mobilia !== undefined && OBJETOS_QUE_MUDAM_O_MUNDO.includes(mobilia)
}

/** O gatilho novo, como o painel o cria: pergunta ao mestre e, puxado de novo, volta. */
export function novoGatilho(estadoId: string, valor: string): GatilhoDoMundo {
  return { estadoId, valor, perguntar: true, deNovo: 'volta' }
}

/**
 * Para onde a volta leva: o valor de antes da ida. Sem ele (ou se ele saiu da lista), a outra ponta da lista: o
 * contrário de "Ligada" (a primeira) é a última, e o de qualquer outro é a primeira. É a conta do protótipo.
 */
function alvoDaVolta(gatilho: GatilhoDoMundo, valores: readonly string[]): string {
  const { antes, valor } = gatilho
  if (antes !== undefined && antes !== valor && valores.includes(antes)) return antes
  return valores[0] === valor ? valores[valores.length - 1] : valores[0]
}

/** O que a próxima puxada faz com o mundo de agora. */
export function proximaMudanca(gatilho: GatilhoDoMundo, estados: readonly EstadoDoMundo[]): ProximaMudanca {
  const estado = estados.find((e) => e.id === gatilho.estadoId)
  if (estado === undefined) return { nada: 'sem-estado' }
  if (!estado.valores.includes(gatilho.valor)) return { nada: 'sem-valor' }
  if (gatilho.deNovo === 'nada' && gatilho.usado === true) return { nada: 'gasto' }
  if (estado.atual !== gatilho.valor) return { estadoId: estado.id, valor: gatilho.valor, antes: estado.atual, volta: false }
  if (gatilho.deNovo === 'nada') return { nada: 'ja-vale' }
  const alvo = alvoDaVolta(gatilho, estado.valores)
  if (alvo === estado.atual) return { nada: 'ja-vale' }
  return { estadoId: estado.id, valor: alvo, antes: estado.atual, volta: true }
}

/** O gatilho depois que a mudança valeu: a ida guarda o valor de antes (e gasta a de uma vez só); a volta não mexe. */
export function gatilhoDepois(gatilho: GatilhoDoMundo, mudanca: { antes: string; volta: boolean }): GatilhoDoMundo {
  if (mudanca.volta) return gatilho
  return { ...gatilho, antes: mudanca.antes, ...(gatilho.deNovo === 'nada' ? { usado: true as const } : {}) }
}

/** O gatilho antes da mudança desfeita: o Desfazer do mestre devolve o mundo e a ligação juntos. */
export function gatilhoDesfeito(gatilho: GatilhoDoMundo, antesDaMudanca: GatilhoDoMundo): GatilhoDoMundo {
  const { antes: _a, usado: _u, ...base } = gatilho
  return {
    ...base,
    ...(antesDaMudanca.antes === undefined ? {} : { antes: antesDaMudanca.antes }),
    ...(antesDaMudanca.usado === true ? { usado: true as const } : {}),
  }
}

const textoCheio = (v: unknown): v is string => typeof v === 'string' && v !== ''

/**
 * LEITOR TOLERANTE do disco: sem estado ou sem valor, a ligação sai (o pino volta a ser solto e o objeto, enfeite);
 * o resto tem padrão. Campo torto não derruba o mapa.
 */
export function gatilhoDoArquivo(bruto: unknown): GatilhoDoMundo | undefined {
  if (typeof bruto !== 'object' || bruto === null) return undefined
  const lido: Record<string, unknown> = { ...bruto }
  if (!textoCheio(lido.estadoId) || !textoCheio(lido.valor)) return undefined
  return {
    estadoId: lido.estadoId,
    valor: lido.valor,
    perguntar: lido.perguntar !== false,
    deNovo: lido.deNovo === 'nada' ? 'nada' : 'volta',
    ...(textoCheio(lido.antes) ? { antes: lido.antes } : {}),
    ...(lido.usado === true ? { usado: true as const } : {}),
  }
}

/** O campo `mudaOMundo` de um pino ou objeto lido do disco: torto sai, o resto da entidade fica. */
export function comGatilhoDoArquivo<T extends { mudaOMundo?: GatilhoDoMundo }>(entidade: T): T {
  if (entidade.mudaOMundo === undefined) return entidade
  const gatilho = gatilhoDoArquivo(entidade.mudaOMundo)
  if (gatilho !== undefined) return { ...entidade, mudaOMundo: gatilho }
  const { mudaOMundo: _fora, ...sem } = entidade
  return { ...sem } as T // o mesmo T sem um campo opcional: a forma continua valendo
}
