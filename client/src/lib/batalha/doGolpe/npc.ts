/**
 * A sugestão para o NPC na vez dele (o alvo mais ferido ao alcance e a técnica de mais dano) e o dano
 * sugerido do Atacar. Saiu de `golpe.ts` no corte da Fase 3; a fachada reexporta tudo, então importe de
 * lá, como sempre.
 */

import { armaDaTecnica } from '../../../regras/batalha/armaDaTecnica'
import type { Personagem, CartaoDaFicha } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import { recursoDeVida, vidaDoPersonagem } from '../../vidaDaFicha'
import { tecnicasNoMenu } from '../acoes'
import { quemLutaPeloDono, ladoNaBatalha } from '../equipes'
import { danoDoAtaque } from '../formula'
import { armasDe, type BalaDaArma } from '../leituraDaFicha'
import { armaPadraoEntre } from '../mecanica/arma'
import type { BatalhaEmTurnos } from '../ponte'
import { bonusDaBatalha } from '../selos'
import { provocacaoDe } from '../condicoes'
import { cartaDaVez } from '../turnos'
import type { ContextoDaMesa, SugestaoDoNpc } from './tipos'
import { acoesDaCarta } from './contexto'

/** A proporção da vida (0 a 1); sem vida conhecida, 1 (no fim da fila). */
function proporcaoDaVida(personagem: Personagem, sistema: SistemaDeRpg | null): number {
  const recurso = recursoDeVida(sistema)
  const vida = recurso === null ? null : vidaDoPersonagem(personagem, recurso)
  return vida === null ? 1 : vida.atual / vida.maximo
}

/**
 * O alvo da sugestão: combatente de OUTRA equipe (NPC sem equipe: os de tipo jogador), de pé, com a menor proporção de vida.
 * L6 do laboratório (PRO): o NPC provocado ("Só mira quem pôs") sugere quem o provocou, se ele está de pé na ordem.
 */
function alvoSugerido(npc: Personagem, cena: BatalhaEmTurnos, ctx: ContextoDaMesa): string | null {
  const daCarta = cena.turnos.cartas.find((carta) => carta.personagemId === npc.id && carta.bando === undefined)
  const provocacao = daCarta === undefined ? null : provocacaoDe(cena.turnos.selos, daCarta.tokenId)
  const provocador = provocacao === null ? undefined : cena.turnos.cartas.find((carta) => carta.personagemId === provocacao.personagemId && carta.bando === undefined && !ctx.caidos.has(carta.tokenId))
  if (provocador !== undefined) return provocador.tokenId
  const porId = new Map(ctx.personagens.map((personagem) => [personagem.id, personagem]))
  // L6 (LAD) e L6c: o lado de cada um é o de agora, pela regra única do host (`ladoNaBatalha`): o encantado mira os inimigos de
  // quem o encantou, e os outros miram o encantado pelo lado em que ele luta agora (o Brakka mira a Rosa encantada pela Yume).
  const lados = { equipes: ctx.equipes, personagens: ctx.personagens, invocados: quemLutaPeloDono(cena.turnos) }
  const meuLado = ladoNaBatalha(npc.id, lados)
  let melhor: { tokenId: string; proporcao: number } | null = null
  for (const carta of cena.turnos.cartas) {
    if (carta.personagemId === null || carta.personagemId === npc.id || ctx.caidos.has(carta.tokenId)) continue
    const outro = porId.get(carta.personagemId)
    if (outro === undefined) continue
    const inimigo = meuLado === null || ladoNaBatalha(outro.id, lados) !== meuLado
    if (!inimigo) continue
    const proporcao = proporcaoDaVida(outro, ctx.sistema)
    if (melhor === null || proporcao < melhor.proporcao) melhor = { tokenId: carta.tokenId, proporcao }
  }
  return melhor?.tokenId ?? null
}

/**
 * A técnica, a arma e o alvo que o painel do NPC já marca (decisão 17): a
 * técnica DISPONÍVEL de maior dano calculável que ele paga (nenhuma
 * calculável: a primeira disponível; nenhuma: Atacar com a primeira arma).
 * Ex.: Vera (SP 80) com Névoa (custo 50, dano 300) e Prisão (custo 120,
 * dano 450) = Névoa; alvos Lia 240/450 e Bruno 900/1200 = Lia.
 */
export function sugestaoParaNpc(npc: Personagem, cena: BatalhaEmTurnos, ctx: ContextoDaMesa): SugestaoDoNpc {
  const alvoTokenId = alvoSugerido(npc, cena, ctx)
  const { sistema } = ctx
  const combate = cena.turnos.combate?.[npc.id]
  const armas = armasDe(npc)
  // Construtor C8: a arma padrão, como o painel do mestre (sem marca, a primeira, como antes).
  const arma = armaPadraoEntre(armas)
  const armaId = arma?.id ?? null
  if (sistema === null) return { cartaoId: null, armaId, alvoTokenId }
  const daVez = cartaDaVez(cena.turnos)
  const acoes = daVez !== null && daVez.personagemId === npc.id ? acoesDaCarta({ turnos: cena.turnos, carta: daVez, personagem: npc, sistema, regras: cena.regras }) : null
  // Tipos de habilidade F2: os selos do NPC da vez entram no dano de cada técnica (a mesma conta do painel).
  const bonus = daVez !== null && daVez.personagemId === npc.id ? bonusDaBatalha(cena.turnos.selos, daVez.tokenId) : undefined
  const disponiveis = tecnicasNoMenu(npc, sistema, combate, acoes, arma, bonus).filter((tecnica) => tecnica.motivo === null && tecnica.custo.tipo !== 'pergunta')
  let escolhida: { cartaoId: string; armaId: string | null; dano: number } | null = null
  for (const tecnica of disponiveis) {
    // B38: a técnica que usa a arma ou a bala sai com a arma que a mira marca nela, não com a primeira.
    const comArma = armaDaTecnica(tecnica.cartao, { personagem: npc, sistema, bonus, acumuladores: combate?.acumuladores })?.marcada ?? null
    const dano = comArma?.dano ?? tecnica.dano
    if (dano.tipo !== 'valor') continue
    if (escolhida === null || dano.valor > escolhida.dano) escolhida = { cartaoId: tecnica.cartao.id, armaId: comArma?.arma.id ?? armaId, dano: dano.valor }
  }
  const cartaoId = escolhida?.cartaoId ?? disponiveis[0]?.cartao.id ?? null
  return { cartaoId, armaId: escolhida === null ? armaId : escolhida.armaId, alvoTokenId }
}

/** Q2: o dano do Atacar com a arma (e a bala) escolhida, para a tela já preencher (editável). `null` = a ficha não diz. */
export function danoSugeridoDoAtaque(personagem: Personagem, sistema: SistemaDeRpg, arma: CartaoDaFicha | null, bala?: BalaDaArma | null): number | null {
  const lido = danoDoAtaque({ personagem, sistema, arma, vidaDoAlvo: null }, bala)
  return lido.tipo === 'valor' ? lido.valor : null
}
