import { type GolpeDaBatalha, GOLPES_PENDENTES_MAX, NOME_DO_GOLPE_MAX, type SaidaDaReacao } from '../combate'
import { type AlvoParaJogador, ATACANTE_FORA_DA_VISTA, ATACANTE_SEM_NOME, type ContextoDoJogador, type ContraParaJogador, type GolpeParaJogador, NOME_NA_CARTA_MAX, type ReacaoParaJogador } from './tipos'
import { fichaMinha } from './meusNoCombate'
import { chavesDoDono, saidasTiradasPeloAtacante } from '../mecanicasAMao'
import type { BatalhaEmTurnos } from '../ponte'
import { contrasQueSeguramAVez } from '../turnos'

/**
 * Os golpes no recorte (corte de `vistaDoJogador.ts`, Fase 3): as reações que esperam ficha dele, os
 * golpes que ele vê esperando e os contra-ataques dele. Quem usa: a fachada (`vistaParaJogador`).
 */

function nomeDoGolpe(golpe: GolpeDaBatalha): string {
  return golpe.nome.slice(0, NOME_DO_GOLPE_MAX)
}

/**
 * Os golpes esperando a reação de ficha DELE: uma caixa REAÇÃO por alvo. F2
 * (fatia B): e uma por alvo que a ficha dele pode rebater de perto
 * (`porPerto`, o Aplauso), com `por`.
 */
export function reacoesParaJogador(golpes: readonly GolpeDaBatalha[], ctx: ContextoDoJogador, personagemDoToken: (tokenId: string) => string | null): ReacaoParaJogador[] {
  const reacoes: ReacaoParaJogador[] = []
  for (const golpe of golpes) {
    const tiradas = saidasTiradasPorQuemAtacou(golpe, ctx)
    for (const alvo of golpe.alvos) {
      if (alvo.danoFinal !== undefined || !alvo.podeReagir) continue
      const quem = fichaMinha(alvo.tokenId, alvo.personagemId, ctx) ? [undefined] : []
      const dePerto = (alvo.porPerto ?? []).filter((tokenId) => fichaMinha(tokenId, personagemDoToken(tokenId), ctx))
      for (const por of [...quem, ...dePerto]) {
        if (reacoes.length >= GOLPES_PENDENTES_MAX) return reacoes
        const reacao: ReacaoParaJogador = {
          golpeId: golpe.id,
          tokenId: alvo.tokenId,
          atacante: nomeDoAtacante(ctx.tokensNoRecorte.get(golpe.atacanteTokenId)),
          nome: nomeDoGolpe(golpe),
          dano: alvo.dano,
        }
        if (golpe.perfurante) reacao.perfurante = true
        if (golpe.perfurante && golpe.perfuracao !== undefined) reacao.perfuracao = golpe.perfuracao
        if (golpe.overload) reacao.overload = true
        if (golpe.surpresa) reacao.surpresa = true
        if (alvo.rolagem !== undefined) reacao.rolagem = { ...alvo.rolagem }
        if (tiradas.length > 0) reacao.semSaidas = [...tiradas]
        if (por !== undefined) reacao.por = por
        reacoes.push(reacao)
      }
    }
  }
  return reacoes
}

/** O nome de quem ataca como a tela dele o tem, nunca vazio: fora da tela ou sem nome, a frase que o diz. */
function nomeDoAtacante(naTela: string | undefined): string {
  if (naTela === undefined) return ATACANTE_FORA_DA_VISTA
  const nome = naTela.trim().slice(0, NOME_NA_CARTA_MAX)
  return nome === '' ? ATACANTE_SEM_NOME : nome
}

/** D3: as saídas que a raça de quem atacou tira (a mesma conta da tela do mestre e do host); sem ficha de quem atacou, nenhuma. */
function saidasTiradasPorQuemAtacou(golpe: GolpeDaBatalha, ctx: ContextoDoJogador): SaidaDaReacao[] {
  if (golpe.atacantePersonagemId === null) return []
  const atacante = ctx.personagens.find((candidato) => candidato.id === golpe.atacantePersonagemId)
  return atacante === undefined ? [] : saidasTiradasPeloAtacante(chavesDoDono(atacante))
}

/** Os golpes pendentes que a tela dele mostra inteiros: atacante e TODOS os alvos no recorte. Sem números de vida nem dano. */
export function golpesParaJogador(golpes: readonly GolpeDaBatalha[], ctx: ContextoDoJogador): GolpeParaJogador[] {
  const saem: GolpeParaJogador[] = []
  for (const golpe of golpes) {
    if (saem.length >= GOLPES_PENDENTES_MAX) break
    if (!ctx.tokensNoRecorte.has(golpe.atacanteTokenId) || !golpe.alvos.every((alvo) => ctx.tokensNoRecorte.has(alvo.tokenId))) continue
    const golpeVisto: GolpeParaJogador = {
      golpeId: golpe.id,
      atacanteTokenId: golpe.atacanteTokenId,
      nome: nomeDoGolpe(golpe),
      alvos: golpe.alvos.map((alvo) => {
        const visto: AlvoParaJogador = { tokenId: alvo.tokenId }
        if (alvo.rolagem !== undefined) {
          visto.d20 = alvo.rolagem.d20
          visto.total = alvo.rolagem.total
        }
        if (alvo.saida !== undefined) visto.saida = alvo.saida
        return visto
      }),
    }
    // Tipos de habilidade F4: só o rótulo da opção (o nome da técnica já vai); nada da ficha além dele.
    const variante = golpe.variante?.trim().slice(0, NOME_DO_GOLPE_MAX)
    if (variante !== undefined && variante !== '') golpeVisto.variante = variante
    saem.push(golpeVisto)
  }
  return saem
}

/** Os contra-ataques (Q6) ganhos por ficha DELE. */
export function contrasParaJogador(cena: BatalhaEmTurnos, ctx: ContextoDoJogador): ContraParaJogador[] {
  const saem: ContraParaJogador[] = []
  const seguram = contrasQueSeguramAVez(cena.turnos)
  for (const contra of cena.turnos.contras ?? []) {
    if (saem.length >= GOLPES_PENDENTES_MAX) break
    if (!fichaMinha(contra.tokenId, contra.personagemId, ctx)) continue
    const sai: ContraParaJogador = { golpeId: contra.golpeId, tokenId: contra.tokenId, atacanteTokenId: ctx.tokensNoRecorte.has(contra.atacanteTokenId) ? contra.atacanteTokenId : null }
    if (contra.origem !== undefined) sai.origem = contra.origem
    if (contra.so !== undefined) sai.so = contra.so
    if (contra.deGraca === true) sai.deGraca = true
    if (contra.oportunidade !== undefined && ctx.tokensNoRecorte.has(contra.oportunidade)) sai.oportunidade = contra.oportunidade
    if (seguram.includes(contra)) sai.seguraAVez = true
    saem.push(sai)
  }
  return saem
}
