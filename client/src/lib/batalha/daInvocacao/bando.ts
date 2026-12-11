/**
 * A carta do BANDO (decisão 3): uma por dono, logo depois da carta dele, id fixo `bando_<tokenId do
 * dono>`. Os bandos em dia, os erguidos que entram e saem do bando (L6f), os bandos vazios que saem
 * depois de a vez andar e as ações de cada invocado na vez do bando. Saiu de `invocacao.ts` no corte
 * da Fase 3; a fachada reexporta tudo, então importe de lá, como sempre.
 */

import type { AcoesDaVez } from '../acoes'
import type { InvocadoNaBatalha } from '../combate'
import { inserirCarta, removerCarta, type CartaDaOrdem, type CartaNoLugar, type GastoDaVez, type TurnosDaCena } from '../turnos'
import { SEM_INVOCADOS } from './emCampo'

/** O gasto de quem ainda não agiu na vez (o mesmo zero de `acoes.ts` e da fachada). */
const GASTO_ZERO: GastoDaVez = { simples: 0, movimento: 0, bonus: 0, blocos: 0 }

/** O prefixo do id (e do tokenId) da carta do bando: não é token do mapa. */
export const PREFIXO_DO_BANDO = 'bando_'

/** O id fixo (e o tokenId) da carta do bando de um dono. */
export function idDoBando(donoTokenId: string): string {
  return `${PREFIXO_DO_BANDO}${donoTokenId}`
}

/** Os invocados que agem na carta do bando; carta que não é de bando = nenhum. */
export function membrosDoBando(turnos: Pick<TurnosDaCena, 'invocados'>, carta: Pick<CartaDaOrdem, 'bando'>): InvocadoNaBatalha[] {
  const { bando } = carta
  if (bando === undefined) return []
  return (turnos.invocados ?? SEM_INVOCADOS).filter((invocado) => invocado.donoTokenId === bando.donoTokenId)
}

/**
 * A ordem com os bandos em dia: cada dono com invocado em campo tem UMA
 * carta de bando, logo depois das cartas dele (a original e as extras; sem
 * carta, no fim); a de dono sem invocado sai, MENOS a que está com a vez: o
 * último membro que cai na vez do próprio bando não anda a vez sem linha (o
 * Desfazer não a traria de volta); ela sai quando a vez passar
 * (`semBandosVazios`). O id é fixo, então a carta que sai e volta é a mesma.
 * `nomeDoBando` = o texto da carta ("Bando de Ryoko"). Nada a mudar = o MESMO objeto.
 */
export function comBandosEmDia(turnos: TurnosDaCena, nomeDoBando: (donoTokenId: string) => string): TurnosDaCena {
  // L6f: o erguido entra e sai do bando antes (a carta do bando dele nasce ou some logo abaixo, como a do invocado).
  let novos = comErguidosEmDia(turnos)
  const donos = [...new Set((novos.invocados ?? SEM_INVOCADOS).map((invocado) => invocado.donoTokenId))]
  for (const carta of novos.cartas) {
    if (carta.bando === undefined || donos.includes(carta.bando.donoTokenId) || carta.id === turnos.vez) continue
    novos = removerCarta(novos, carta.id)?.turnos ?? novos
  }
  for (const donoTokenId of donos) {
    const id = idDoBando(donoTokenId)
    if (novos.cartas.some((carta) => carta.id === id)) continue
    const carta: CartaDaOrdem = { id, tokenId: id, personagemId: null, nome: nomeDoBando(donoTokenId), bando: { donoTokenId } }
    let depoisDoDono = -1
    novos.cartas.forEach((candidata, indice) => {
      if (candidata.tokenId === donoTokenId) depoisDoDono = indice + 1
    })
    novos = inserirCarta(novos, carta, depoisDoDono < 0 ? undefined : depoisDoDono)
  }
  return novos
}

/**
 * L6f (LAD, o Erguer): os erguidos em dia com os selos. O selo marcado (`SeloDaBatalha.erguido`) com quem pôs na ordem =
 * as cartas próprias da ficha saem (guardadas, com o lugar) e ela entra em `invocados`, no bando de quem pôs; o selo fora
 * (ou sem a marca) = ela sai do bando e as cartas voltam ao lugar. Com uma carta dela com a vez, espera a vez passar.
 * Chamada só por `comBandosEmDia`, que cuida da carta do bando. Nada a mudar = o MESMO objeto.
 */
export function comErguidosEmDia(turnos: TurnosDaCena): TurnosDaCena {
  let novos = turnos
  for (const invocado of turnos.invocados ?? SEM_INVOCADOS) {
    const { erguido } = invocado
    if (erguido === undefined || (turnos.selos ?? []).some((selo) => selo.id === erguido.seloId && selo.erguido !== undefined)) continue
    novos = { ...novos, invocados: (novos.invocados ?? SEM_INVOCADOS).filter((candidato) => candidato.tokenId !== invocado.tokenId) }
    for (const lugar of erguido.cartas) novos = inserirCarta(novos, lugar.carta, indiceContandoSoAsDeFicha(novos.cartas, lugar.indice))
  }
  for (const selo of turnos.selos ?? []) {
    const { erguido, posPor } = selo
    if (erguido === undefined || posPor === undefined || (novos.invocados ?? SEM_INVOCADOS).some((invocado) => invocado.tokenId === selo.tokenId)) continue
    const dono = novos.cartas.find((carta) => carta.personagemId === posPor && carta.bando === undefined)
    const proprias = novos.cartas.filter((carta) => carta.tokenId === selo.tokenId && carta.bando === undefined)
    const primeira = proprias[0]
    if (dono === undefined || primeira === undefined || primeira.personagemId === null || proprias.some((carta) => carta.id === novos.vez)) continue
    const cartas: CartaNoLugar[] = proprias.map((carta) => ({ carta, indice: novos.cartas.filter((outra) => outra.bando === undefined).findIndex((outra) => outra.id === carta.id) }))
    for (const carta of proprias) novos = removerCarta(novos, carta.id)?.turnos ?? novos
    const membro: InvocadoNaBatalha = {
      tokenId: selo.tokenId,
      personagemId: primeira.personagemId,
      donoTokenId: dono.tokenId,
      donoPersonagemId: posPor,
      cartaoId: selo.cartaoId ?? '',
      opcao: '',
      ultra: false,
      nome: primeira.nome ?? '',
      blocos: erguido.blocos,
      // O dano do invocado é o da ficha temporária; o erguido joga com as técnicas da própria ficha (`membroNaVez`).
      dano: 0,
      pedidoId: '',
      linhaDoPedido: '',
      linhaId: '',
      // Quem comanda quem pôs comanda o erguido (o jogador do PJ que ergueu; o mestre, no NPC), como no "Luta por quem pôs".
      comanda: 'dono',
      erguido: { seloId: selo.id, cartas },
    }
    novos = { ...novos, invocados: [...(novos.invocados ?? SEM_INVOCADOS), membro] }
  }
  return novos
}

/** L6f: o índice em `cartas` que deixa `indice` cartas que não são de bando antes (a carta do bando nasce e some no meio). */
function indiceContandoSoAsDeFicha(cartas: readonly CartaDaOrdem[], indice: number): number {
  let deFicha = 0
  for (let posicao = 0; posicao < cartas.length; posicao++) {
    if (deFicha >= indice) return posicao
    if (cartas[posicao]?.bando === undefined) deFicha++
  }
  return cartas.length
}

/**
 * Depois de a vez andar (passar ou dar a vez): as cartas de bando sem
 * ninguém que não estão com a vez saem (a que `comBandosEmDia` guardou
 * enquanto era a vez dela), cada uma com o lugar que tinha em `antes` (a
 * ordem de antes de a vez andar), para a reversão "vez" pô-las de volta no
 * mesmo lugar. Nenhuma = os MESMOS turnos.
 */
export function semBandosVazios(turnos: TurnosDaCena, antes: readonly CartaDaOrdem[]): { turnos: TurnosDaCena; removidas: CartaNoLugar[] } {
  const donos = new Set((turnos.invocados ?? SEM_INVOCADOS).map((invocado) => invocado.donoTokenId))
  const removidas: CartaNoLugar[] = []
  let novos = turnos
  for (const carta of turnos.cartas) {
    if (carta.bando === undefined || donos.has(carta.bando.donoTokenId) || carta.id === turnos.vez) continue
    const feito = removerCarta(novos, carta.id)
    if (feito === null) continue
    novos = feito.turnos
    const indice = antes.findIndex((candidata) => candidata.id === carta.id)
    removidas.push({ carta, indice: indice < 0 ? feito.removida.indice : indice })
  }
  return { turnos: novos, removidas }
}

/** A chave do gasto de um invocado na vez do bando (`TurnosDaCena.gastos`): cada um tem a Simples e o movimento dele. */
export function chaveDoGastoDoInvocado(cartaId: string, tokenId: string): string {
  return `${cartaId}|${tokenId}`
}

/**
 * As ações de um invocado na vez do bando: 1 Simples (o golpe), 1 Movimento
 * e o limite de blocos FIXO do texto (decisão 3; conta e não trava, como o
 * "Mov 2/4" de sempre).
 */
export function acoesDoInvocado(turnos: Pick<TurnosDaCena, 'gastos'>, cartaId: string, invocado: Pick<InvocadoNaBatalha, 'tokenId' | 'blocos'>): AcoesDaVez {
  const gasto = turnos.gastos[chaveDoGastoDoInvocado(cartaId, invocado.tokenId)] ?? GASTO_ZERO
  return {
    simples: { usadas: gasto.simples, total: 1 },
    movimento: { usadas: gasto.movimento, total: 1 },
    bonus: { usadas: gasto.bonus, total: 0 },
    blocos: { andados: gasto.blocos, limite: invocado.blocos },
  }
}
