/**
 * O GUINDASTE NA MÃO DE QUEM DIRIGE (30/12/2026). A tela dela oferece uma coisa por vez: erguer o objeto mais perto do gancho, entre os que ela
 * tem na tela, ou soltar a carga. O pedido vai sem alvo, e o mestre refaz a escolha. O "não" é um só para cada ação: dizer o motivo contaria o
 * que há ali. Soltar segue a pergunta do pouso (`lib/nevoa/pousoDela.ts`), só no lugar em que a carga cairia.
 */
import type { PousoDela } from '../../lib/nevoa/pousoDela'
import { temCorpo } from '../../regras/veiculo/corpo'
import { cargaComoCorpo, cargaVistaPorTodos, guindasteLigado, nomeDoObjeto, oQueOGanchoErgue, porQueNaoSolta } from '../../regras/veiculo/guindaste'
import { porQueNaoPousa } from '../../regras/veiculo/pouso'
import type { MapData, Prop, Token } from '../../types/map'
import type { MotivoDoVolante, VolanteDela } from '../protocoloDoVolante'

export interface ContextoDoGuindaste {
  telaDoJogador: ReadonlyMap<string, MapData>
  pousoDe: (playerId: string, map: MapData, veiculo: Token) => PousoDela
}

/** O que a tela dela oferece, e o objeto do mapa de que se trata; `null` = soltar. */
interface Oferta {
  readonly naTela: NonNullable<VolanteDela['guindaste']>
  readonly propId: string | null
}

export function criarGuindasteNaSessao(ctx: ContextoDoGuindaste) {
  /** Travado, o veículo não obedece a ela: o gancho também não. */
  function oferta(playerId: string, map: MapData, nave: Token): Oferta | null {
    if (!temCorpo(nave) || !guindasteLigado(nave) || nave.locked === true) return null
    const { carga } = nave.corpo
    if (carga !== undefined) {
      // A carga que a tela dela não desenha não tem nome nem botão.
      const mostra = porQueNaoSolta(nave) === null && cargaVistaPorTodos(map, carga.objeto)
      return mostra ? { naTela: { acao: 'soltar', nome: nomeDoObjeto(carga.objeto) }, propId: null } : null
    }
    const tela = ctx.telaDoJogador.get(playerId)
    const naTela = new Map(tela?.id === map.id ? tela.props.map((p): [string, Prop] => [p.id, p]) : [])
    const alvo = oQueOGanchoErgue(map, nave, (p) => naTela.has(p.id))
    const visto = alvo === null ? undefined : naTela.get(alvo.id)
    return alvo === null || visto === undefined ? null : { naTela: { acao: 'erguer', nome: nomeDoObjeto(visto) }, propId: alvo.id }
  }

  /** O objeto que o gancho pega agora, `null` para soltar, ou o "não" que ela lê. */
  function usar(playerId: string, map: MapData, nave: Token): { propId: string | null } | { nao: MotivoDoVolante } {
    const agora = oferta(playerId, map, nave)
    if (agora === null) return { nao: 'semCarga' }
    if (agora.propId !== null || !temCorpo(nave)) return { propId: agora.propId }
    const solta = cargaComoCorpo(nave, map.grid)
    const tela = ctx.telaDoJogador.get(playerId)
    const aVista = new Set(tela?.id === map.id ? tela.tokens.map((t) => t.id) : [])
    const { mapa, ...embaixo } = ctx.pousoDe(playerId, map, nave)
    const naoCabe = solta !== null && porQueNaoPousa(mapa, solta, { ocupantes: map.tokens.filter((t) => aVista.has(t.id)), ...embaixo }) !== null
    return naoCabe ? { nao: 'cargaNaoCabe' } : { propId: null }
  }

  return { oferta: (playerId: string, map: MapData, nave: Token) => oferta(playerId, map, nave)?.naTela ?? null, usar }
}
