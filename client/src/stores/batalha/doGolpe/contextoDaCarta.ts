/**
 * O que a regra do golpe lê para uma carta agir agora (saiu de `batalha/golpe.ts`, Fase 3): o `ContextoDoGolpe` de
 * `podeAgir` e `lancarGolpe`, com quem reage (o Overload, a Surpresa, o rebate de perto), a grade, os aliados e a luz.
 */
import { pegadaDaFicha, casaNaAreaVirada } from '../../../lib/batalha/area'
import { motivoDoBloqueio, naoReageDoToken } from '../../../lib/batalha/condicoes'
import type { ContextoDoGolpe } from '../../../lib/batalha/golpe'
import { recursoDoEscudo } from '../../../lib/batalha/leituraDaFicha'
import { rebatePertoDe } from '../../../lib/batalha/mecanicasAMao'
import { fichaComAMochilaDoBoneco } from '../../../lib/batalha/municaoDaFicha'
import type { TelaDoPedido } from '../../../lib/batalha/ponte'
import { reacoesDisponiveis, temOverloadDeReacao, temReacaoContraSurpresa } from '../../../lib/batalha/reacaoComTecnica'
import { escudoMaisAlto } from '../../../lib/batalha/registro'
import type { AutorDaAcao, CartaDaOrdem, TurnosDaCena } from '../../../lib/batalha/turnos'
import { mapaComAMuralha } from '../../../lib/batalha/zona'
import { personagemDoTokenNa } from '../cena'
import type { BatalhaDaCena } from '../tipos'
import type { BaseDoGolpe } from './base'

/** R5: a ficha do token gastou a reação no contador (fica sem reagir até a vez dela). */
function gastouAReacao(turnos: TurnosDaCena, tokenId: string): boolean {
  const personagemId = personagemDoTokenNa(turnos)(tokenId)
  return personagemId !== undefined && personagemId !== null && turnos.combate?.[personagemId]?.semReacao === true
}

/** A leitura da carta presa ao núcleo da store e aos selos (os aliados na luta). */
export function criarContextoDaCarta({ nucleo, fatiaDosSelos }: Pick<BaseDoGolpe, 'nucleo' | 'fatiaDosSelos'>) {
  const { mesa, deps, mesaDoRpg } = nucleo
  const { aliadosNaLutaDe } = fatiaDosSelos

  /** Rework das condições (D10): o "Não pode usar técnica" (Silenciado) de `tokenId`, que recusa a reação com técnica (`reagirComTecnicaNaCena`). */
  const semTecnicaNaReacao = (turnos: TurnosDaCena, tokenId: string): boolean => motivoDoBloqueio(turnos.selos, tokenId, 'naoTecnica') !== null

  /**
   * F2 (fatia B, o "perto" do Aplauso = o 6x6 à frente da May): as fichas que
   * podem rebater o golpe Overload de `atacanteTokenId` no alvo: técnica de
   * reação Overload disponível com rebate e área `perto` (mecânica à mão), o
   * alvo dentro dela, sem Atordoado nem Paralisado; fora quem ataca e o
   * próprio alvo. A mesa sem mapa (arena, duelo) não sabe onde ninguém está:
   * ninguém.
   */
  const quemRebatePor = (sceneKey: string, turnos: TurnosDaCena, atacanteTokenId: string) => (alvoTokenId: string): string[] => {
    const { personagens, sistema } = mesaDoRpg()
    const doAlvo = mesa.posicaoDoToken?.(sceneKey, alvoTokenId) ?? null
    if (sistema === null || doAlvo === null) return []
    const tokens = new Set<string>()
    for (const carta of turnos.cartas) {
      const { tokenId, personagemId } = carta
      // Como o alvo: quem gastou a reação no contador (R5) ou está travado (S4) não reage.
      // Bug G1-08 (28/11/2026): o "Não pode usar técnica" (Silenciado) também fica de fora, porque só técnica rebate.
      if (personagemId === null || tokenId === alvoTokenId || tokenId === atacanteTokenId || tokens.has(tokenId) || gastouAReacao(turnos, tokenId) || naoReageDoToken(turnos.selos, tokenId) !== null || semTecnicaNaReacao(turnos, tokenId)) continue
      const personagem = personagens.find((candidato) => candidato.id === personagemId)
      if (personagem === undefined) continue
      const areas = reacoesDisponiveis(personagem, sistema, turnos.combate?.[personagemId]).flatMap((reacao) => {
        const perto = reacao.overload && reacao.motivo === null ? rebatePertoDe(reacao.cartao) : null
        return perto === null ? [] : [perto]
      })
      const dele = areas.length === 0 ? null : (mesa.posicaoDoToken?.(sceneKey, tokenId) ?? null)
      if (dele !== null && areas.some((forma) => casaNaAreaVirada(forma, dele.casa, dele.direcao, doAlvo.casa))) tokens.add(tokenId)
    }
    return [...tokens]
  }

  /** O que a regra do golpe lê para `carta` agir agora (`podeAgir`, `lancarGolpe`). */
  const contextoDaCarta = (sceneKey: string, cena: BatalhaDaCena, autor: AutorDaAcao, carta: CartaDaOrdem, turnosDoCtx: TurnosDaCena, tela?: TelaDoPedido): ContextoDoGolpe => {
    const { turnos } = cena
    const { personagens, sistema } = mesaDoRpg()
    const daFicha = carta.personagemId === null ? null : (personagens.find((candidato) => candidato.id === carta.personagemId) ?? null)
    // MUNIÇÃO: na aventura que não migrou a mochila, a bala conta (e o `podeAgir` recusa com 0) pela mochila do boneco, a dona.
    const personagem = daFicha === null ? null : fichaComAMochilaDoBoneco(daFicha, mesa.mochilaDoBoneco?.(sceneKey, carta.tokenId) ?? null)
    return {
      turnos: turnosDoCtx,
      carta,
      personagem,
      sistema,
      regras: cena.regras,
      autor,
      personagens,
      personagemDoToken: personagemDoTokenNa(turnos),
      // L2 (laboratório §3.2): o "invocado não reage" saiu daqui; é a pílula "Não reage" que ele ganha ao nascer.
      // R5: quem gastou a reação no contador também não reage (até a vez dele).
      // Conserto das fichas F1 (S4): Atordoado ou Paralisado não reage (o golpe nele resolve na hora).
      semReacao: (tokenId) => gastouAReacao(turnos, tokenId) || naoReageDoToken(turnos.selos, tokenId) !== null,
      // Conserto das fichas F1: o golpe Overload espera só quem tem outra Overload de reação disponível.
      // Bug G1-08 (28/11/2026): contra Overload só técnica defende, e o Silenciado não usa técnica nem na reação.
      reageAOverload: (tokenId) => {
        if (semTecnicaNaReacao(turnos, tokenId)) return false
        const personagemId = personagemDoTokenNa(turnos)(tokenId)
        const alvo = personagemId === null || personagemId === undefined ? undefined : personagens.find((candidato) => candidato.id === personagemId)
        return alvo !== undefined && sistema !== null && temOverloadDeReacao(alvo, sistema, turnos.combate?.[alvo.id])
      },
      // F2 (revisão da fatia E): o golpe Surpresa espera só quem tem técnica que vale contra ela (Recuperação de forças).
      reageASurpresa: (tokenId) => {
        const personagemId = personagemDoTokenNa(turnos)(tokenId)
        const alvo = personagemId === null || personagemId === undefined ? undefined : personagens.find((candidato) => candidato.id === personagemId)
        return alvo !== undefined && sistema !== null && temReacaoContraSurpresa(alvo, sistema, turnos.combate?.[alvo.id])
      },
      quemRebatePor: quemRebatePor(sceneKey, turnos, carta.tokenId),
      // Fase 6: a ficha inteira na grade, para o host conferir o alcance e a área longe; a mesa sem mapa (o Testar) não confere.
      ...(mesa.posicaoDoToken === undefined
        ? {}
        : {
            pegadaDoToken: (tokenId: string) => {
              const posicao = mesa.posicaoDoToken?.(sceneKey, tokenId) ?? null
              return posicao === null ? null : (posicao.pegada ?? pegadaDaFicha(posicao.casa, mesa.fichaDaCena?.(sceneKey, tokenId)?.size))
            },
            // Laboratório L4 (o "pelas costas"): a frente de cada ficha, pela mesma posição (a Arena e o mapa).
            frenteDoToken: (tokenId: string) => mesa.posicaoDoToken?.(sceneKey, tokenId)?.direcao ?? null,
            // Fase C do alcance: o pedido do jogador mede com as paredes que ELE vê (a tela dele); o do mestre, com o mapa inteiro.
            // L7 (MUR): a Muralha "passagem e visão" é parede para a mira também (a do jogador e a do mestre).
            mapaDoAlcance: () => mapaComAMuralha(tela === undefined ? (mesa.mapaDoAlcance?.(sceneKey, carta.tokenId) ?? null) : tela.mapaDoAlcance(carta.tokenId), turnos.zonas),
            // L7h (fila nº 14e (a)): o "há metal ali?" lê os objetos Metálicos do mapa (o mapa inteiro, a conta é do host).
            // Mesa sem a lista (a Arena) = só as fichas contam.
            casasDeMetal: () => mesa.casasDeMetal?.(sceneKey, carta.tokenId) ?? [],
          }),
      // U3: a regra única de "quem pode ajudar quem": o aliado é o do lado na luta, jogador ou NPC, para toda técnica (montada,
      // de texto e à mão), a mesma regra da mira do mestre. A Luz do Sol (o selo só nos aliados, sem dano neles) lê a mesma lista.
      aliados: aliadosNaLutaDe(carta.personagemId, turnos, personagens),
      // U2: o cheio do Escudo nesta batalha (o maior que a ficha teve), para a recusa da cura dizer que o Escudo segurou o golpe.
      escudoCheio: (personagemId) => {
        const escudo = sistema === null ? null : recursoDoEscudo(sistema)
        return escudo === null ? 0 : escudoMaisAlto(cena.registro, personagemId, escudo.id)
      },
      // REQUISITOS E: no treino do Lobby o que espera alguém (G1, G2, J2) fica "Só na mesa".
      ...(deps.treino === true ? { noTreino: true } : {}),
      // REQUISITOS E5: a luz é medida no host, com o mapa inteiro (o requisito "na luz" do jogador também).
      ...(mesa.naLuz === undefined ? {} : { naLuz: (tokenId: string) => mesa.naLuz?.(sceneKey, tokenId) ?? null }),
    }
  }

  return { contextoDaCarta }
}
