import { LUTAS_POR_TESTE, BOTOES_DO_AJUSTE, type BotaoDoAjuste, type MetaDoAchar } from './balanceadorComum'
import { acharNumeros, rodarBalanco } from './balanceador'
import { pedidoDoFio, type Relogio } from './atendimentoDasLutas'
import { OPCOES_DO_BALANCEADOR, type OpcoesDoRobo } from './opcoesDoRobo'
import { ehRegistro } from './protocoloDasLutas'
import type { RespostaDoBalanceador } from './protocoloDoBalanceador'
import { lerCatalogoDeCondicoes } from '../condicoesProprias'
import type { CondicaoPropria } from '../../types/map'

/** As chaves das opções, da lista do padrão (a opção nova entra sozinha). */
const CHAVES_DAS_OPCOES = Object.keys(OPCOES_DO_BALANCEADOR) as (keyof OpcoesDoRobo)[] // Object.keys perde o tipo das chaves; a lista sai do próprio OPCOES_DO_BALANCEADOR, que tem todas e só elas

/**
 * O LADO DO WORKER DO BALANCEADOR: relê o pedido (os lutadores e o sistema
 * pelas leituras das 100 lutas, `pedidoDoFio`), roda o "Testar" ou o "Achar
 * os números" e responde com o progresso (no máximo a cada 40 ms) e o
 * resultado. Pedido torto vira resposta de erro, nunca exceção solta.
 */

/** O progresso sai no máximo a cada tantos ms: 500 lutas não mandam 500 mensagens. */
const INTERVALO_DO_PROGRESSO_MS = 40
const TURNOS_DA_META: [number, number] = [1, 30]
const VITORIA_DA_META: [number, number] = [0.05, 0.95]

function serieDoFio(valor: unknown) {
  const lido = pedidoDoFio({ tipo: 'serie', pedido: valor })
  return lido === null || lido.tipo !== 'serie' ? null : lido.pedido
}

function numeroNaFaixa(valor: unknown, [minimo, maximo]: [number, number]): number | null | undefined {
  if (valor === null) return null
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= minimo && valor <= maximo ? valor : undefined
}

function metaDoFio(valor: unknown): MetaDoAchar | null {
  if (!ehRegistro(valor)) return null
  const turnos = numeroNaFaixa(valor.turnos, TURNOS_DA_META)
  const vitoria = numeroNaFaixa(valor.vitoria, VITORIA_DA_META)
  if (turnos === undefined || vitoria === undefined || (turnos === null && vitoria === null)) return null
  return { turnos, vitoria }
}

function botoesDoFio(valor: unknown): Record<BotaoDoAjuste, boolean> | null {
  if (!ehRegistro(valor)) return null
  const botoes: Record<BotaoDoAjuste, boolean> = { hp: false, escudo: false, dano: false, atributos: false }
  for (const botao of BOTOES_DO_AJUSTE) {
    const ligado = valor[botao]
    if (typeof ligado !== 'boolean') return null
    botoes[botao] = ligado
  }
  return botoes
}

function textoDoErro(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro)
}

/**
 * B4 (PLANO §3.2): as opções do robô relidas. Ausente = `OPCOES_DO_BALANCEADOR` (a página e o worker saem no mesmo
 * pacote); chave desconhecida é ignorada; chave ausente vale o padrão; não-objeto ou chave com valor que não é
 * `true`/`false` = `null` (erro de forma).
 */
export function opcoesDoFio(valor: unknown): OpcoesDoRobo | null {
  if (valor === undefined) return OPCOES_DO_BALANCEADOR
  if (!ehRegistro(valor)) return null
  const opcoes: Record<keyof OpcoesDoRobo, boolean> = { ...OPCOES_DO_BALANCEADOR }
  for (const chave of CHAVES_DAS_OPCOES) {
    const ligada = valor[chave]
    if (ligada === undefined) continue
    if (typeof ligada !== 'boolean') return null
    opcoes[chave] = ligada
  }
  return opcoes
}

/** O catálogo do mestre relido (`lerCatalogoDeCondicoes`: a condição torta fica de fora); ausente = nenhum. */
function catalogoDoFio(valor: unknown): readonly CondicaoPropria[] | undefined {
  return valor === undefined ? undefined : lerCatalogoDeCondicoes(valor)
}

/** Atende UM pedido do balanceador. */
export function atenderBalanceador(valor: unknown, enviar: (resposta: RespostaDoBalanceador) => void, agora: Relogio): void {
  const serie = ehRegistro(valor) ? serieDoFio(valor.serie) : null
  if (!ehRegistro(valor) || serie === null) {
    enviar({ tipo: 'erro', motivo: 'pedido do balanceador com forma inválida' })
    return
  }
  const inicio = agora()
  let ultimo = -Infinity
  const aviso = (feitas: number, total: number, fase: string): void => {
    const instante = agora()
    if (instante - ultimo < INTERVALO_DO_PROGRESSO_MS) return
    ultimo = instante
    enviar({ tipo: 'progresso', feitas, total, fase })
  }
  try {
    const opcoes = opcoesDoFio(valor.opcoes)
    if (opcoes === null) throw new RangeError('opções do robô com forma inválida')
    const catalogo = catalogoDoFio(valor.catalogo)
    if (valor.tipo === 'balanco') {
      const n = LUTAS_POR_TESTE.find((quantas) => quantas === valor.n)
      if (n === undefined) throw new RangeError(`lutas por teste inválidas: ${String(valor.n)}`)
      const balanco = rodarBalanco({ sistema: serie.sistema, lutadores: serie.lutadores, semente: serie.semente, n, opcoes, catalogo }, aviso)
      enviar({ tipo: 'balanco', balanco, ms: agora() - inicio })
      return
    }
    if (valor.tipo === 'achar') {
      const meta = metaDoFio(valor.meta)
      const botoes = botoesDoFio(valor.botoes)
      const alvos = Array.isArray(valor.alvos) ? valor.alvos.filter((alvo): alvo is string => typeof alvo === 'string') : []
      if (meta === null || botoes === null || alvos.length === 0) throw new RangeError('meta, botões ou alvo do "Achar os números" inválidos')
      const proposta = acharNumeros({ sistema: serie.sistema, lutadores: serie.lutadores, semente: serie.semente, alvos, meta, botoes, opcoes, catalogo }, aviso)
      enviar({ tipo: 'achar', proposta, ms: agora() - inicio })
      return
    }
    enviar({ tipo: 'erro', motivo: 'pedido do balanceador com forma inválida' })
  } catch (erro) {
    enviar({ tipo: 'erro', motivo: textoDoErro(erro) })
  }
}
