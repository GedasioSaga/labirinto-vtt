/**
 * O PEDIDO DA MIRA: a escolha que a mira devolve (`EscolhaDaMira`), as respostas ao abrir, a mudança que cada resposta
 * faz no dano e no selo, e o pedido do golpe montado da escolha (`pedidoDoGolpe`). Saiu de `MiraDoGolpe.tsx` no corte da
 * Fase 3; a mira reexporta o que exportava, então importe de lá, como sempre.
 */

import { respostasDosRequisitos } from '../../../lib/batalha/requisitos/portao'
import {
  PERFURACAO_MAX,
  type AcaoDaTecnica,
  type PedidoDeAcao,
  type PedidoDeAlvo,
  type SeloDoGolpe,
  type SeloPedido,
} from '../../../lib/batalha/combate'
import type { PerguntaNaHora, RespostasDoPedido } from '../../../lib/batalha/perguntaNaHora'
import type { LadoDaMira } from '../../../lib/batalha/area'
import type { DanoNaTela, GolpeNaTela } from '../dadosDoMenu'

/** O que a mira devolve para virar `PedidoDeAcao`. */
export interface EscolhaDaMira {
  alvos: PedidoDeAlvo[]
  surpresa: boolean
  perfurante: boolean
  /** Com `perfurante`: quanto perfura, de 1 a 100; `null` = tudo (100%). */
  perfuracao: number | null
  /** O custo confirmado; `null` = o da ficha. */
  custo: number | null
  /** A ação escolhida; `null` = a da ficha. */
  acao: AcaoDaTecnica | null
  /** F3: o selo sugerido, se ficou marcado (editado ou não); `null` = sem selo. */
  selo: SeloPedido | null
  /** Atacar com arma de balas: o tipo de bala escolhido; ausente = "Sem bala especial" (o dano da arma). */
  balaId?: string
  /** Tipos de habilidade F4: a chave da opção escolhida nos chips; ausente = a técnica não tem escolha. */
  variante?: string
  /** F2 (fatia B): as respostas das perguntas na hora; ausente = a técnica não pergunta. */
  respostas?: RespostasDoPedido
  /** F2 (fatia F, Siegfried): a arma escolhida na técnica que pergunta qual; ausente = a do golpe. */
  armaId?: string
  /** Fase 6: o centro da área longe: a casa escolhida (a granada) ou a ficha no centro; ausente = a área sai de quem usa. */
  ponto?: { col: number; row: number }
  centroId?: string
  /** Fase C do alcance: o lado da área pela grade (o host confere a mesma área virada); ausente = a forma não olha para um lado. */
  direcao?: LadoDaMira
  /** Fase C do alcance: quem usa confirmou o "Fora do alcance, usar mesmo assim?". */
  foraDoAlcance?: true
  /** L8c: para quem cada salto vai (o salto com "quem usa escolhe"); ausente = o host salta para o mais perto. */
  saltos?: readonly string[]
}

/** F2 (fatia B): a resposta de cada pergunta ao abrir: a 1ª opção, ou o mínimo do número. */
export function respostasAoAbrir(perguntas: readonly PerguntaNaHora[] | undefined): Readonly<Record<string, string | number>> {
  const respostas: Record<string, string | number> = {}
  for (const pergunta of perguntas ?? []) {
    // L4 (ACU): a opção com padrão (a pergunta da subida do acumulador) abre já marcada nele.
    const padrao = pergunta.tipo === 'opcoes' ? (pergunta.padrao ?? pergunta.opcoes[0]?.valor) : pergunta.minimo
    if (padrao !== undefined) respostas[pergunta.chave] = padrao
  }
  return respostas
}

/** F2 (fatia B): o dano e o selo que as respostas pedem (a última mudança que casa vence); `undefined` = nenhuma resposta muda aquilo. */
export function mudancaNaMira(golpe: GolpeNaTela, respostas: Readonly<Record<string, string | number>>): { dano?: DanoNaTela; selo?: SeloDoGolpe | null } {
  const regras = golpe.respostasMudam ?? []
  const casam = regras.filter((regra) => respostas[regra.chave] === regra.valor)
  const mudanca: { dano?: DanoNaTela; selo?: SeloDoGolpe | null } = {}
  for (const regra of casam) if (regra.dano !== null) mudanca.dano = regra.dano
  // Só quando a técnica tem selo por resposta: sem a resposta que pede, o golpe sai sem selo.
  if (regras.some((regra) => regra.selo !== null)) mudanca.selo = casam.reduce<SeloDoGolpe | null>((selo, regra) => regra.selo ?? selo, null)
  return mudanca
}

/** O pedido de um golpe da mira (o mesmo no menu do jogador e no painel do NPC). */
export function pedidoDoGolpe(golpe: GolpeNaTela, escolha: EscolhaDaMira): PedidoDeAcao {
  const pedido = pedidoSemForcar(golpe, escolha)
  // REQUISITOS G: o "Usar mesmo assim" do mestre (o host só aceita com autor mestre).
  return golpe.forcarRequisitos === true && (pedido.tipo === 'habilidade' || pedido.tipo === 'atacar' || pedido.tipo === 'item') ? { ...pedido, forcarRequisitos: true } : pedido
}

/** As respostas da mecânica e as dos requisitos (`req.*`) num campo só; nenhuma = sem o campo. */
export function respostasDoPedido(daMecanica: RespostasDoPedido | undefined, dosRequisitos: RespostasDoPedido): { respostas?: RespostasDoPedido } {
  if (daMecanica === undefined && Object.keys(dosRequisitos).length === 0) return {}
  return { respostas: { ...(daMecanica ?? {}), ...dosRequisitos } }
}

function pedidoSemForcar(golpe: GolpeNaTela, escolha: EscolhaDaMira): PedidoDeAcao {
  const selo = escolha.selo === null ? {} : { selo: escolha.selo }
  // A porcentagem só vai quando é parcial: 100% é o Perfurante de sempre, o pedido sem o campo.
  const perfuracao = escolha.perfurante && escolha.perfuracao !== null && escolha.perfuracao < PERFURACAO_MAX ? { perfuracao: escolha.perfuracao } : {}
  // A bala só vai com a arma (o pedido sem `armaId` e com `balaId` é torto). F2 (revisão da fatia E): também na técnica
  // que diz "Dano da Bala" (Desenhar o alvo): o host lê dela o selo da bala ("Ferido por prata").
  const bala = golpe.armaId !== null && escolha.balaId !== undefined ? { balaId: escolha.balaId } : {}
  // Fase C do alcance: o lado da mira e a confirmação do fora do alcance vão em todo golpe (o host confere as casas acesas).
  const doAlcance = { ...(escolha.direcao === undefined ? {} : { direcao: escolha.direcao }), ...(escolha.foraDoAlcance === undefined ? {} : { foraDoAlcance: escolha.foraDoAlcance }) }
  // L8c: os saltos escolhidos vão no Atacar (a arma montada), na técnica e (L8e) no item; o host confere que cada um cabe.
  const saltos = escolha.saltos === undefined ? {} : { saltos: escolha.saltos }
  // Fase 8: o item manda só a vaga e os alvos (e o centro da área longe); o efeito, o dano e o selo saem da cópia do host.
  // L8h (decisão 34 (c)): na mira do mestre, o "Ajustar" vai junto (o número de cada alvo, a Surpresa e o Perfurante),
  // e o host o ouve como na técnica montada; a do jogador (`semAjuste`) segue sem número.
  if (golpe.vagaId !== undefined) {
    const ajuste = golpe.semAjuste === true ? null : { surpresa: escolha.surpresa, perfurante: escolha.perfurante, ...perfuracao }
    return {
      tipo: 'item',
      vagaId: golpe.vagaId,
      alvos: escolha.alvos.map((alvo) => ({ tokenId: alvo.tokenId, dano: ajuste === null ? null : alvo.dano })),
      ...(ajuste === null ? {} : { daMira: ajuste }),
      ...(escolha.ponto === undefined ? {} : { ponto: escolha.ponto }),
      ...(escolha.centroId === undefined ? {} : { centroId: escolha.centroId }),
      ...doAlcance,
      // REQUISITOS G: só as respostas dos requisitos da vaga (a caixa, o "Um destes"); o item não tem as da mecânica.
      ...(respostasDosRequisitos(escolha.respostas) === undefined ? {} : { respostas: respostasDosRequisitos(escolha.respostas) }),
      // L8e: o item virado técnica com "quem usa escolhe" leva os saltos, como a técnica.
      ...saltos,
    }
  }
  if (golpe.tipo === 'atacar') {
    // F2 (fatia C): as respostas de todo golpe do dono (o Electro da Aira) também no Atacar.
    const respostas = escolha.respostas === undefined ? {} : { respostas: escolha.respostas }
    return { tipo: 'atacar', armaId: golpe.armaId, alvos: escolha.alvos, surpresa: escolha.surpresa, perfurante: escolha.perfurante, ...perfuracao, ...selo, ...bala, ...respostas, ...doAlcance, ...saltos }
  }
  return {
    tipo: 'habilidade',
    cartaoId: golpe.cartaoId ?? '',
    armaId: escolha.armaId ?? golpe.armaId,
    alvos: escolha.alvos,
    surpresa: escolha.surpresa,
    perfurante: escolha.perfurante,
    ...perfuracao,
    custo: escolha.custo,
    acao: escolha.acao,
    ...selo,
    ...(escolha.variante === undefined ? {} : { variante: escolha.variante }),
    ...(escolha.respostas === undefined ? {} : { respostas: escolha.respostas }),
    ...bala,
    ...(escolha.ponto === undefined ? {} : { ponto: escolha.ponto }),
    ...(escolha.centroId === undefined ? {} : { centroId: escolha.centroId }),
    ...doAlcance,
    ...saltos,
  }
}
