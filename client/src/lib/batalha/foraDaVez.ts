import { CONTRAS_MAX, type AlvoDoGolpe, type ContraAtaque, type GolpeDaBatalha, type PedidoDeAcao, type SoForaDaVez } from './combate'
import { contraGanhoAgora, type TurnosDaCena } from './turnos'

/**
 * L3 DO LABORATÓRIO (FORA, docs/design/laboratorio-de-mecanicas/PLANO.md §6): o efeito "Age fora da vez" da técnica (o
 * "Comando: Ataque!" da Mira) é o contra-ataque de hoje (`ContraAtaque`, Q6) generalizado: fica guardado até ser usado, o
 * golpe de origem ser desfeito (o Desfazer da linha tira, pela parte `golpe` do registro) ou a batalha acabar; com "só
 * Atacar", "só a técnica X" ou qualquer; de graça ou pagando; de quem usa ou do alvo. Teto: 1 ação fora da vez por golpe
 * de origem; o golpe que já é fora da vez não gera outro (o revide não gera revide).
 */

/** A marca "de graça" da ação (o literal `true`, sem conversão). */
const DE_GRACA: { deGraca: true } = { deGraca: true }

/** O que o golpe que acabou de sair deu: a ação nova (com a nota da linha) ou só a nota do porquê não. */
export type ForaDaVezGanho = { tipo: 'ganhou'; contra: ContraAtaque; nota: string } | { tipo: 'nao'; nota: string }

/** O que a ação deixa usar, como a linha e o menu dizem ("só Atacar, de graça"). */
export function textoDoPermitido(contra: Pick<ContraAtaque, 'so' | 'deGraca'>): string {
  const so = contra.so === undefined ? 'Atacar, Habilidade ou Mover' : contra.so === 'atacar' ? 'só Atacar' : `só ${contra.so.tecnica}`
  return contra.deGraca === true ? `${so}, de graça` : so
}

/**
 * A ação fora da vez que o golpe dá agora (o efeito da técnica, `golpe.foraDaVez`). "De quem usa" = quem bateu; "do alvo" =
 * o primeiro alvo que o golpe pegou na hora (o aliado ou a criatura, que não reage), nunca quem usa. `null` = o golpe não
 * tem o efeito.
 */
export function foraDaVezDoGolpe(turnos: TurnosDaCena, golpe: GolpeDaBatalha, resolvidos: readonly AlvoDoGolpe[], nomeDoToken: (tokenId: string) => string): ForaDaVezGanho | null {
  const efeito = golpe.foraDaVez
  if (efeito === undefined) return null
  if (golpe.contraDe !== undefined) return { tipo: 'nao', nota: 'ninguém age fora da vez: o golpe fora da vez não gera outro' }
  const quem = efeito.de === 'quemUsa' ? { tokenId: golpe.atacanteTokenId, personagemId: golpe.atacantePersonagemId } : (resolvidos.find((alvo) => alvo.tokenId !== golpe.atacanteTokenId) ?? null)
  if (quem === null) return { tipo: 'nao', nota: 'ninguém age fora da vez: o golpe não pegou o alvo na hora' }
  const contras = turnos.contras ?? []
  if (contras.some((contra) => contra.golpeId === golpe.id)) return { tipo: 'nao', nota: 'ninguém age fora da vez: 1 por golpe' }
  if (contras.length >= CONTRAS_MAX) return { tipo: 'nao', nota: 'ninguém age fora da vez: ações guardadas demais' }
  const contra = contraGanhoAgora(turnos, {
    golpeId: golpe.id,
    tokenId: quem.tokenId,
    personagemId: quem.personagemId,
    atacanteTokenId: golpe.atacanteTokenId,
    origem: golpe.nome,
    ...(efeito.so === undefined ? {} : { so: efeito.so }),
    ...(efeito.deGraca === true ? DE_GRACA : {}),
  })
  return { tipo: 'ganhou', contra, nota: `${nomeDoToken(quem.tokenId)} age fora da vez: ${textoDoPermitido(contra)}` }
}

function mesmoNome(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase('pt-BR') === b.trim().toLocaleLowerCase('pt-BR')
}

/** Por que o pedido não cabe no "só isto" da ação fora da vez, ou `null` (cabe). `nomeDaTecnica` = o nome do cartão pedido (só na Habilidade). */
export function motivoForaDoPermitido(contra: Pick<ContraAtaque, 'so'>, pedido: PedidoDeAcao, nomeDaTecnica: string | null): string | null {
  const so: SoForaDaVez | undefined = contra.so
  if (so === undefined) return null
  if (so === 'atacar') return pedido.tipo === 'atacar' ? null : 'Esta ação fora da vez é só Atacar'
  return pedido.tipo === 'habilidade' && nomeDaTecnica !== null && mesmoNome(nomeDaTecnica, so.tecnica) ? null : `Esta ação fora da vez é só ${so.tecnica}`
}

/** O rótulo da ação guardada no menu: "contra Vera" (o contra-ataque de hoje) ou "Comando: Ataque! de Mira" (FORA). */
export function rotuloDoContra(contra: Pick<ContraAtaque, 'origem'>, quemDeu: string): string {
  return contra.origem === undefined ? `contra ${quemDeu}` : `${contra.origem} de ${quemDeu}`
}

/** A ação guardada como o menu da vez a recebe (`ContraNoMenu`): o rótulo e, no FORA, o que ela deixa. */
export interface ContraParaOMenu {
  golpeId: string
  rotulo: string
  fora?: true
  so?: SoForaDaVez
  deGraca?: true
  /** L7d (p): o ataque de oportunidade: quem fugiu (ou chegou) de perto. A mira o marca ao abrir e não o confere no alcance. */
  oportunidade?: string
}

export function contraParaOMenu(contra: Pick<ContraAtaque, 'golpeId' | 'origem' | 'so' | 'deGraca' | 'oportunidade'>, quemDeu: string): ContraParaOMenu {
  const noMenu: ContraParaOMenu = { golpeId: contra.golpeId, rotulo: rotuloDoContra(contra, quemDeu) }
  if (contra.oportunidade !== undefined) noMenu.oportunidade = contra.oportunidade
  if (contra.origem !== undefined) noMenu.fora = true
  if (contra.so !== undefined) noMenu.so = contra.so
  if (contra.deGraca === true) noMenu.deGraca = true
  return noMenu
}
