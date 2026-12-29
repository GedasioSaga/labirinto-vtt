/**
 * A CARTA DO INVOCADO (L2, laboratório §3.2): na vez do bando, ele age como se fosse a carta da vez, com o gasto DELE (a Simples de cada
 * um é dele). A mesma leitura serve para agir (`agirComInvocado`) e para o motivo da recusa (`motivoDoAgir`).
 */
import { chaveDoGastoDoInvocado, membrosDoBando } from '../../../lib/batalha/invocacao'
import type { TelaDoPedido, VezEsperada } from '../../../lib/batalha/ponte'
import { cartaDaVez, type AutorDaAcao, type CartaDaOrdem, type TurnosDaCena } from '../../../lib/batalha/turnos'
import { GASTO_ZERO } from '../cena'
import { comATelaDaHora } from './casaNaTelaDela'

export interface InvocadoNaVez {
  carta: CartaDaOrdem
  /** Os turnos que a regra lê: o gasto dele no lugar do da carta do bando. */
  turnos: TurnosDaCena
  /** Onde o gasto novo é gravado. */
  chave: string
  /** A tela de quem pede. Fora dela, o invocado mede com as paredes que ela tem onde o dono está. */
  tela: TelaDoPedido | undefined
}

/** `null` = a vez não é do bando dele, ou o jogador pede por um que não é da peça "o dono comanda" (de quem é o dono, o host já conferiu). */
export function invocadoNaVez(turnos: TurnosDaCena, autor: AutorDaAcao, vez: VezEsperada, tokenId: string, tela: TelaDoPedido | undefined): InvocadoNaVez | null {
  if (turnos.vez !== vez.cartaId || turnos.rodada !== vez.rodada) return null
  const bando = cartaDaVez(turnos)
  const invocado = bando === null ? undefined : membrosDoBando(turnos, bando).find((membro) => membro.tokenId === tokenId)
  if (bando === null || invocado === undefined) return null
  if (autor.tipo === 'jogador' && invocado.comanda !== 'dono') return null
  const chave = chaveDoGastoDoInvocado(bando.id, tokenId)
  return {
    carta: { id: bando.id, tokenId, personagemId: invocado.personagemId, nome: invocado.nome },
    turnos: { ...turnos, gastos: { ...turnos.gastos, [bando.id]: turnos.gastos[chave] ?? GASTO_ZERO } },
    chave,
    tela: tela === undefined ? undefined : comATelaDaHora(tela, invocado.donoTokenId),
  }
}
