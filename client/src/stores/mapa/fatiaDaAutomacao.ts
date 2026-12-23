/**
 * Fatia da store do mapa: a EDIÇÃO da automação dos acionáveis (fatia d1, 19/12/2026; plano
 * `docs/design/mecanicas/automacao-dos-acionaveis/PLANO.md` §4). A lista de efeitos e as opções moram no objeto
 * (`Prop.automacao`) ou no pino Alavanca (`Pin.automacao`). Cada ação é UM passo do Ctrl+Z do mapa, e a que não muda
 * nada não gasta passo. Aqui só se edita: rodar a lista é da fatia (e).
 */
import type { EstadoDoMundo } from '../../lib/estadoDoMundo'
import type { AutomacaoDoAcionavel, EfeitoDaAutomacao, GatilhoDoMundo, MapData } from '../../types/map'
import { passagemParaALista } from '../../regras/automacao/daAlavancaAntiga'
import { EFEITOS_MAX, novaAutomacao, TRAVA_S } from '../../regras/automacao/limites'
import { comUsoDoAviso } from '../../regras/avisoDeUso'
import { limitarNaFaixa } from '../../regras/faixa'
import type { ContextoDaStore } from './contexto'

/** O acionável da ficha: um objeto (alavanca, válvula, roda, painel, disjuntor) ou o pino Alavanca. */
export interface AcionavelDoMapa {
  tipo: 'objeto' | 'pino'
  id: string
}

/** As opções do acionável que a ficha muda (a lista e as marcas da regra ficam de fora). */
export type OpcoesDaAutomacao = Partial<Pick<AutomacaoDoAcionavel, 'quem' | 'soDePerto' | 'deNovo' | 'travaS'>> & {
  /** `null` tira o "emperrada quando". */
  emperrada?: AutomacaoDoAcionavel['emperrada'] | null
}

export interface AcoesDaAutomacao {
  /** Põe o efeito no fim da lista (cria a automação com os padrões, se faltava). `false` = no teto de 12 ou sem acionável. */
  adicionarEfeito: (acionavel: AcionavelDoMapa, efeito: EfeitoDaAutomacao) => boolean
  /** Troca o efeito da posição (o verbo, um número, o atraso). `juntar`: a mesma chave seguida é um passo só. */
  trocarEfeito: (acionavel: AcionavelDoMapa, indice: number, efeito: EfeitoDaAutomacao, juntar?: string) => void
  /** Tira o efeito da posição; sem efeito e com as opções de fábrica, a automação sai do mapa. */
  tirarEfeito: (acionavel: AcionavelDoMapa, indice: number) => void
  /** Liga ou desliga o efeito sem apagar. */
  ligarEfeito: (acionavel: AcionavelDoMapa, indice: number, ligado: boolean) => void
  /** Muda as opções do acionável (quem aciona, só de perto, puxar de novo, trava, emperrada quando). */
  mudarOpcaoDaAutomacao: (acionavel: AcionavelDoMapa, opcoes: OpcoesDaAutomacao, juntar?: string) => void
  /**
   * COLAR LIGAÇÃO (fatia d2): a lista e as opções copiadas de outro acionável no lugar das deste, num passo só. As marcas
   * da regra (`puxada`, `antes`, `usado`) não vêm: a cópia nasce sem ter sido puxada. `false` = sem acionável.
   */
  colarAutomacao: (acionavel: AcionavelDoMapa, copia: AutomacaoDoAcionavel) => boolean
  /**
   * MODELO PRONTO (fatia d2): soma os eventos do modelo no fim da lista (até o teto de 12) e, com `emperrada`, liga o
   * "emperrada quando", tudo num passo só. Devolve quantos eventos entraram (`null` = sem acionável).
   */
  somarModelo: (acionavel: AcionavelDoMapa, modelo: { efeitos: readonly EfeitoDaAutomacao[]; emperrada?: AutomacaoDoAcionavel['emperrada'] }) => number | null
  /**
   * PASSAR PARA A LISTA (20/12/2026): a ligação antiga ("Muda o mundo", `mudaOMundo`) sai do acionável e vira o primeiro
   * passo de "Ao acionar", num passo só do Ctrl+Z (a regra é `regras/automacao/daAlavancaAntiga.ts`). `estados` são os
   * da aventura de agora: a alavanca já puxada passa puxada. `'cheia'` = a lista já tem 12 passos e nada muda; `null` =
   * sem acionável ou sem ligação antiga.
   */
  passarParaALista: (acionavel: AcionavelDoMapa, estados: readonly EstadoDoMundo[]) => 'passou' | 'cheia' | null
}

/** A cópia limpa: sem as marcas da regra (a lista nova nunca foi puxada). */
export function semMarcas(automacao: AutomacaoDoAcionavel): AutomacaoDoAcionavel {
  const { puxada: _puxada, ...resto } = automacao
  return { ...resto, efeitos: automacao.efeitos.map(({ antes: _antes, usado: _usado, ...efeito }) => efeito as EfeitoDaAutomacao) }
}

/** A automação do acionável no mapa (ausente = nenhuma ainda). O pino só conta se for Alavanca. */
export function automacaoDe(map: MapData, acionavel: AcionavelDoMapa): AutomacaoDoAcionavel | undefined {
  if (acionavel.tipo === 'objeto') return map.props.find((p) => p.id === acionavel.id)?.automacao
  const pino = map.pins.find((p) => p.id === acionavel.id)
  return pino?.kind === 'alavanca' ? pino.automacao : undefined
}

function existe(map: MapData, acionavel: AcionavelDoMapa): boolean {
  return acionavel.tipo === 'objeto' ? map.props.some((p) => p.id === acionavel.id) : map.pins.some((p) => p.id === acionavel.id && p.kind === 'alavanca')
}

/** De fábrica e sem efeito: não vale guardar (o mapa volta a ser o de antes da ligação). */
function vazia(a: AutomacaoDoAcionavel): boolean {
  const fabrica = novaAutomacao()
  return a.efeitos.length === 0 && a.emperrada === undefined && a.puxada === undefined && a.quem === fabrica.quem && a.soDePerto === fabrica.soDePerto && a.deNovo === fabrica.deNovo && a.travaS === fabrica.travaS
}

/** O mapa com a automação nova no acionável; `undefined` (ou vazia) tira o campo. */
function comAutomacao(map: MapData, acionavel: AcionavelDoMapa, automacao: AutomacaoDoAcionavel | undefined): MapData {
  const fica = automacao !== undefined && !vazia(automacao) ? automacao : undefined
  const trocar = <T extends { id: string; automacao?: AutomacaoDoAcionavel }>(item: T): T => {
    if (item.id !== acionavel.id) return item
    const { automacao: _antiga, ...resto } = item
    return (fica === undefined ? resto : { ...resto, automacao: fica }) as T
  }
  return acionavel.tipo === 'objeto' ? { ...map, props: map.props.map(trocar) } : { ...map, pins: map.pins.map(trocar) }
}

/** A ligação antiga do acionável (ausente = nenhuma). O pino só conta se for Alavanca, como a lista. */
function gatilhoDe(map: MapData, acionavel: AcionavelDoMapa): GatilhoDoMundo | undefined {
  if (acionavel.tipo === 'objeto') return map.props.find((p) => p.id === acionavel.id)?.mudaOMundo
  const pino = map.pins.find((p) => p.id === acionavel.id)
  return pino?.kind === 'alavanca' ? pino.mudaOMundo : undefined
}

/** O item sem a ligação antiga: a chave sai, não fica `undefined`. */
function semMudaOMundo<T extends { mudaOMundo?: GatilhoDoMundo }>(item: T): Omit<T, 'mudaOMundo'> {
  const { mudaOMundo: _antiga, ...resto } = item
  return resto
}

/** O mapa sem a ligação antiga no acionável. */
function semGatilho(map: MapData, acionavel: AcionavelDoMapa): MapData {
  const ehEle = (item: { id: string; mudaOMundo?: GatilhoDoMundo }) => item.id === acionavel.id && item.mudaOMundo !== undefined
  if (acionavel.tipo === 'objeto') return { ...map, props: map.props.map((prop) => (ehEle(prop) ? semMudaOMundo(prop) : prop)) }
  return { ...map, pins: map.pins.map((pino) => (ehEle(pino) ? semMudaOMundo(pino) : pino)) }
}

export function criarFatiaDaAutomacao(ctx: ContextoDaStore): AcoesDaAutomacao {
  const { get, passoSeMudou } = ctx
  /** Um passo do desfazer que muda a automação do acionável, se ele existe. */
  const mudar = (acionavel: AcionavelDoMapa, mudanca: (atual: AutomacaoDoAcionavel) => AutomacaoDoAcionavel, juntar?: string) => {
    if (!existe(get().map, acionavel)) return
    passoSeMudou((map) => {
      const atual = automacaoDe(map, acionavel) ?? novaAutomacao()
      const nova = mudanca(atual)
      return nova === atual ? map : comAutomacao(map, acionavel, nova)
    }, juntar)
  }
  const noIndice = (atual: AutomacaoDoAcionavel, indice: number, troca: (efeito: EfeitoDaAutomacao) => EfeitoDaAutomacao | null): AutomacaoDoAcionavel => {
    const efeito = atual.efeitos[indice]
    if (efeito === undefined) return atual
    const novo = troca(efeito)
    if (novo === efeito) return atual
    return { ...atual, efeitos: novo === null ? atual.efeitos.filter((_, i) => i !== indice) : atual.efeitos.map((e, i) => (i === indice ? novo : e)) }
  }
  return {
    adicionarEfeito: (acionavel, efeito) => {
      const { map } = get()
      if (!existe(map, acionavel) || (automacaoDe(map, acionavel)?.efeitos.length ?? 0) >= EFEITOS_MAX) return false
      mudar(acionavel, (atual) => ({ ...atual, efeitos: [...atual.efeitos, efeito] }))
      return true
    },
    trocarEfeito: (acionavel, indice, efeito, juntar) => mudar(acionavel, (atual) => noIndice(atual, indice, () => efeito), juntar),
    tirarEfeito: (acionavel, indice) => mudar(acionavel, (atual) => noIndice(atual, indice, () => null)),
    ligarEfeito: (acionavel, indice, ligado) => mudar(acionavel, (atual) => noIndice(atual, indice, (efeito) => (efeito.ligado === ligado ? efeito : { ...efeito, ligado }))),
    mudarOpcaoDaAutomacao: (acionavel, opcoes, juntar) =>
      mudar(
        acionavel,
        (atual) => {
          const { emperrada, travaS, ...resto } = opcoes
          const nova: AutomacaoDoAcionavel = { ...atual, ...resto, ...(travaS === undefined ? {} : { travaS: limitarNaFaixa(travaS, TRAVA_S) }) }
          if (emperrada === null) delete nova.emperrada
          else if (emperrada !== undefined) nova.emperrada = emperrada
          return nova
        },
        juntar,
      ),
    colarAutomacao: (acionavel, copia) => {
      if (!existe(get().map, acionavel)) return false
      // O evento colado é novo: a peça volta a avisar que dá para usar, mesmo que o de antes já tivesse sido usado.
      passoSeMudou((map) => comUsoDoAviso(comAutomacao(map, acionavel, semMarcas(copia)), acionavel, false))
      return true
    },
    somarModelo: (acionavel, modelo) => {
      const { map } = get()
      if (!existe(map, acionavel)) return null
      const cabem = Math.max(0, EFEITOS_MAX - (automacaoDe(map, acionavel)?.efeitos.length ?? 0))
      const novos = modelo.efeitos.slice(0, cabem)
      if (novos.length === 0 && modelo.emperrada === undefined) return 0
      mudar(acionavel, (atual) => ({ ...atual, efeitos: [...atual.efeitos, ...novos], ...(modelo.emperrada === undefined ? {} : { emperrada: modelo.emperrada }) }))
      return novos.length
    },
    passarParaALista: (acionavel, estados) => {
      const { map } = get()
      const gatilho = gatilhoDe(map, acionavel)
      if (gatilho === undefined) return null
      const passagem = passagemParaALista(gatilho, automacaoDe(map, acionavel), estados)
      if ('recusa' in passagem) return 'cheia'
      passoSeMudou((atual) => comAutomacao(semGatilho(atual, acionavel), acionavel, passagem.automacao))
      return 'passou'
    },
  }
}
