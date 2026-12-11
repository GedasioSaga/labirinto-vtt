/** A leitura da técnica pelo robô: se dá para usar, o custo que derruba, o papel (cura, ajuda, debuff, golpe...) e o preparo da vez, tirado de robo.ts na Fase 3 da arrumação. */
import { type TecnicaNoMenu } from '../../batalha/acoes'
import { DANO_MAX, type AcaoDaForma, type AcaoDaTecnica, type CombateDoPersonagem, type SeloDoGolpe } from '../../batalha/combate'
import { normalizar } from '../../batalha/formula'
import { armasDe, motivoDaArmaNaMao, type ArmaDaFicha } from '../../batalha/leituraDaFicha'
import { pecasDoCartao, seloDaPeca } from '../../batalha/mecanica/leitura'
import type { MecanicaV1 } from '../../batalha/mecanica/modelo'
import { limpezaDe, mecanicaDoCartao } from '../../batalha/mecanicasAMao'
import { blocoDoCartao } from '../../batalha/requisitos/partes'
import { ehNaoLido, ehUmDestes, type PecaDoGrupo, type QuantoPagaDeVida, type Requisito } from '../../batalha/requisitos/modelo'
import { seloNegativo } from '../../batalha/debuffs'
import { type Personagem } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import { pedidoComACondicao } from '../../condicoes/seloResultante'
import { recursoDeVida, vidaDoPersonagem, type VidaDaFicha } from '../../vidaDaFicha'
import { jeitoDoTerreno } from '../roboDoTerreno'
import { type PapelDaTecnica, type VezDoRobo } from './tipos'

/** O dano no teto do pedido (inteiro de 0 a `DANO_MAX`). O duelo (`duelo.ts`) recalcula com o mesmo. */
export function danoNoTeto(valor: number): number {
  return Math.min(DANO_MAX, Math.max(0, Math.floor(valor)))
}

/**
 * As armas que o robô pode usar: as equipadas (itens refeitos, E6a) que não são de dano à mão nem estão de pente vazio.
 * Etapa Armas (migração das habilidades): nem a que já gastou os usos por combate (o host recusaria o Atacar).
 */
export function armasUtilizaveis(personagem: Personagem, combate: CombateDoPersonagem | undefined): ArmaDaFicha[] {
  return armasDe(personagem).filter((arma) => arma.aMao !== true && motivoDaArmaNaMao(arma, combate?.recargas[arma.id] ?? 0, combate?.usos[arma.id] ?? 0) === null)
}

/**
 * O custo em HP que leva quem usa a 0 (ou abaixo): o robô não se derruba. L9 do laboratório (ROB): o custo soma o "ao
 * usar" em HP, o "depois" (`custoEmHp`, a Técnica Incompleta: o host cobra ao lançar, sem recusar) e o "paga vida" dos
 * requisitos (A6: o host só recusa quando falta, então pagar a vida inteira derrubava). Vale nas duas estratégias.
 */
export function custoQueDerruba(tecnica: TecnicaNoMenu, personagem: Personagem, sistema: SistemaDeRpg): boolean {
  const recurso = recursoDeVida(sistema)
  const vida = recurso === null ? null : vidaDoPersonagem(personagem, recurso)
  if (vida === null) return false
  const custo = hpQueATecnicaCusta(tecnica, vida)
  return custo > 0 && custo >= vida.atual
}

/**
 * L9 (ROB): o HP que usar a técnica tira de quem usa: o "ao usar" (o "% do máximo ao usar" já vem nele: a leitura do menu,
 * `custoDasPecas`, o põe no `custo`; conferido na B10c), o "depois" e cada "paga vida" da raiz "Todos estes". B10c (L9 (c)):
 * o "Um destes" em que TODA opção paga vida soma a menor (quem usa escolhe qual paga, e paga a mais barata); com uma opção
 * que não paga vida, quem usa foge do HP e o grupo não soma nada.
 */
function hpQueATecnicaCusta(tecnica: TecnicaNoMenu, vida: VidaDaFicha): number {
  const aoUsar = tecnica.custo.tipo === 'valor' && tecnica.custo.recurso === 'hp' ? tecnica.custo.valor : 0
  const depois = mecanicaDoCartao(tecnica.cartao)?.custoEmHp ?? 0
  // A porcentagem é do HP máximo, para cima, como o avaliador dos requisitos (`julgarRecurso`).
  const hpDe = (paga: QuantoPagaDeVida): number => (paga.porcento !== undefined ? Math.ceil((vida.maximo * paga.porcento) / 100) : paga.hp)
  let pagaVida = 0
  for (const requisito of requisitosParaUsar(tecnica.cartao)) if (requisito.tipo === 'pagaVida') pagaVida += hpDe(requisito)
  for (const peca of blocoDoCartao(tecnica.cartao)?.usar?.todos ?? []) {
    if (!ehUmDestes(peca)) continue
    const custos = peca.umDestes.flatMap((opcao) => (ehNaoLido(opcao) || opcao.tipo !== 'pagaVida' ? [] : [hpDe(opcao)]))
    if (custos.length > 0 && custos.length === peca.umDestes.length) pagaVida += Math.min(...custos)
  }
  return aoUsar + depois + pagaVida
}

/**
 * L9 (ROB): os requisitos lidos da raiz "Todos estes" do bloco "usar" do cartão (os que sempre valem juntos). O "Um destes"
 * fica de fora (quem usa escolhe qual paga) e o não lido também (a regra recusa).
 */
export function requisitosParaUsar(cartao: TecnicaNoMenu['cartao']): Requisito[] {
  const pecas: readonly PecaDoGrupo[] = blocoDoCartao(cartao)?.usar?.todos ?? []
  return pecas.flatMap((peca) => (ehUmDestes(peca) || ehNaoLido(peca) ? [] : [peca]))
}

/** A técnica tem leitura que o robô manda sem perguntar: custo certo, com ação e não à mão. */
export function legivel(tecnica: TecnicaNoMenu): tecnica is TecnicaNoMenu & { acao: AcaoDaTecnica } {
  return tecnica.custo.tipo !== 'pergunta' && tecnica.acao !== null && tecnica.acao !== 'passiva' && tecnica.cartao.aMao !== true
}

/** A técnica que o robô pode usar agora: legível, disponível, e sem custo em HP que o derruba. */
export function utilizavel(tecnica: TecnicaNoMenu, personagem: Personagem, sistema: SistemaDeRpg): tecnica is TecnicaNoMenu & { acao: AcaoDaTecnica } {
  return legivel(tecnica) && tecnica.motivo === null && !custoQueDerruba(tecnica, personagem, sistema)
}

/** Sem número de dano: a de suporte ("-") ou o campo que a conta não lê (vazio). */
export function semNumero(tecnica: TecnicaNoMenu): boolean {
  return tecnica.dano.tipo === 'semDano' || tecnica.dano.tipo === 'naoEntende'
}

/** A técnica de ajuda: o Tipo Buff, ou a montada que vale "em si" ou "nos aliados". */
export function ehDeAjuda(tecnica: TecnicaNoMenu): boolean {
  const quem = pecasDoCartao(tecnica.cartao)?.alvo.quem
  return tecnica.tipo.tipo === 'buff' || quem === 'si' || quem === 'aliados'
}

/**
 * O papel da técnica; `null` = o robô não usa (a de ajuda com número de dano,
 * a sem dano que não é cura, Buff nem Debuff). A cura é a que a regra chama
 * de limpeza; a ajuda, o Tipo Buff ou a montada que vale "em si" ou "nos
 * aliados"; o golpe, a de dano lido (ou "% da vida do alvo").
 */
export function papelDaTecnica(tecnica: TecnicaNoMenu, esperta = false): PapelDaTecnica | null {
  const limpeza = limpezaDe(tecnica.cartao)
  // L4 (EMQ): a montada que cura ou tira condições também no inimigo (o Choque Térmico) é golpe quando dá dano: o motor
  // põe cada efeito no lado dele. Sem dano (o dissipar puro no inimigo), só a Esperta usa (B9b, `dissipares`): a Simples não.
  const limpaNoInimigo = limpeza !== null && (limpeza.ladoDaCura !== undefined || limpeza.ladoDoTira !== undefined)
  if (limpaNoInimigo && (tecnica.dano.tipo === 'valor' || tecnica.dano.tipo === 'precisaAlvo')) return 'golpe'
  if (limpaNoInimigo) return esperta && dissipaPuro(limpeza) ? 'dissipa' : null
  if (limpeza !== null) return tecnica.dano.tipo === 'valor' ? null : 'cura'
  // B10 (L7c (k)), a Esperta: a técnica sem dano que só troca de lugar, só puxa o aliado ou só ergue a Muralha.
  if (esperta && jeitoDoTerreno(pecasDoCartao(tecnica.cartao)) !== null) return 'terreno'
  // L9 (ROB), a Esperta: o papel pelas peças, não pelo Tipo escrito: a montada sem dano que, no inimigo, só põe condição
  // negativa é Debuff (o "Ativa" ou o "Buff" escrito no cartão não a tira do robô).
  if (esperta && semNumero(tecnica) && soPoeNegativaNoInimigo(pecasDoCartao(tecnica.cartao))) return 'debuff'
  // B9 (g), a Esperta: o Buff com número de dano que mira inimigo (o Tipo Buff de texto, ou a montada que não vale "em si"
  // nem "nos aliados") vira golpe, com o selo que a mira manda (`pedidoDaTecnica`). A montada em si ou nos aliados segue de fora.
  if (ehDeAjuda(tecnica)) return semNumero(tecnica) ? 'ajuda' : esperta && buffQueMiraInimigo(tecnica) ? 'golpe' : null
  if (tecnica.dano.tipo === 'valor' || tecnica.dano.tipo === 'precisaAlvo') return 'golpe'
  return tecnica.tipo.tipo === 'debuff' && semNumero(tecnica) ? 'debuff' : null
}

/**
 * L9 (ROB): as peças miram inimigo (nem "em si" nem "nos aliados") e cada efeito é um selo negativo no alvo (sem "em quem
 * usa", sem "só nos aliados"), pela mesma leitura da limpeza (`seloNegativo`: o tipo da condição pelo nome, senão a
 * natureza escrita; sem as duas, negativo, como o host). B10b ("Ficou da L9" (d)): o selo lido como a store o põe
 * (`seloDaPeca` e `pedidoComACondicao`): a condição criada na técnica (`propria`) e a variação (`ajuste`) de base de fábrica
 * valem pelo tipo delas (a positiva sem natureza escrita deixa de contar como negativa). A variação de base do catálogo da
 * mesa não é lida aqui (sem a mesa): segue pela natureza, como antes.
 */
function soPoeNegativaNoInimigo(pecas: MecanicaV1 | null): boolean {
  if (pecas === null || pecas.alvo.quem === 'si' || pecas.alvo.quem === 'aliados' || pecas.efeitos.length === 0) return false
  return pecas.efeitos.every((efeito) => efeito.tipo === 'selo' && efeito.em === undefined && efeito.lado !== 'aliados' && seloNegativo(seloComoAStorePoe(seloDaPeca(efeito))))
}

/**
 * B10b (L9 (d)): o selo como a limpeza o lê, depois da condição resolvida (`pedidoComACondicao`): o nome, a natureza e a
 * regra congelada. A variação do pedido (`ajuste`, a escolha da técnica) já virou regra aqui e não é o `ajuste` do selo da
 * mesa (o de "ajuste de número"), então não vai.
 */
function seloComoAStorePoe(pedido: SeloDoGolpe): Parameters<typeof seloNegativo>[0] {
  const posto = pedidoComACondicao(pedido, [], null)
  return { nome: posto.nome, ...(posto.natureza === undefined ? {} : { natureza: posto.natureza }), ...(posto.regras === undefined ? {} : { regras: posto.regras }), ...(posto.semRegra === undefined ? {} : { semRegra: posto.semRegra }) }
}

/** B9b (EMQ): o dissipar puro: só tira condições, e tira no inimigo (sem a cura, que pegaria nele também). */
function dissipaPuro(limpeza: NonNullable<ReturnType<typeof limpezaDe>>): boolean {
  return limpeza.ladoDaCura === undefined && limpeza.ladoDoTira !== undefined && limpeza.ladoDoTira !== 'aliados'
}

/** B9 (g): a técnica de ajuda que pode mirar inimigo: a montada que não vale "em si" nem "nos aliados", ou a de texto (Tipo Buff). */
function buffQueMiraInimigo(tecnica: TecnicaNoMenu): boolean {
  const quem = pecasDoCartao(tecnica.cartao)?.alvo.quem
  return quem !== 'si' && quem !== 'aliados'
}

/** A ação gasta a Simples, que é o golpe da vez. */
export function custaOGolpe(acao: AcaoDaTecnica | AcaoDaForma): boolean {
  return acao === 'simples' || acao === 'completa'
}

/** Nas rodadas ímpares o robô pode trocar o golpe por preparo (forma, Buff, Debuff sem dano, cura); nas pares, bate. */
function rodadaDePreparo(rodada: number): boolean {
  return rodada % 2 === 1
}

/**
 * Se a vez pode trocar o golpe por preparo (forma, Buff, Debuff sem dano, cura que custa o golpe). Simples: a rodada ímpar.
 * B9 (c), a Esperta: qualquer rodada, menos quando há abate (o golpe que derruba vale mais que o preparo).
 */
export function preparoDaVez(vez: Pick<VezDoRobo, 'turnos' | 'opcoes' | 'abate'>): boolean {
  return vez.opcoes.estrategia === 'esperta' ? vez.abate !== true : rodadaDePreparo(vez.turnos.rodada)
}

/** As técnicas de apoio (cura, ajuda) não mudam com a arma: valem as do primeiro menu. */
export function tecnicasDeApoio(vez: VezDoRobo): readonly TecnicaNoMenu[] {
  return vez.menus[0]?.tecnicas ?? []
}

/** L9 (ROB): o mesmo nome, sem acento nem caixa (o nome da condição e da técnica, como o host compara). */
export function mesmoNome(a: string, b: string): boolean {
  return normalizar(a).trim() === normalizar(b).trim()
}
