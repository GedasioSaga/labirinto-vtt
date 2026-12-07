import { temEtiqueta } from './etiquetas'
import { mesmaReferencia } from './requisitos/contexto'
import type { Referencia, ValeEmDoGolpe } from './requisitos/modelo'

/**
 * O FILTRO DE GOLPE (kit magnético, docs/design/kit-magnetico/PLANO.md D4): UMA função casa o "Vale em"
 * (`ValeEmDoGolpe`) com o golpe de agora, para todos que o usam: o dano do acumulador, o Imbuir da técnica,
 * a Marca e, nas próximas etapas, a subida, o gatilho, o "Ataca com" e o Anula.
 *
 * Folha de propósito (sem o motor): a leitura das condições (`lib/batalha/condicoes.ts`) a importa, e o
 * motor das técnicas à mão importa as condições; quem monta os fatos com a tabela à mão é `golpeDoBonus`
 * (bonusDoGolpe.ts), que reexporta esta função.
 *
 * Puro: sem store, sem rede.
 */

/** O que o golpe de agora é, montado uma vez por golpe (`golpeDoBonus`): o que o filtro confere. */
export interface FatosDoGolpe {
  /** A técnica que bate; `null` = o Atacar com a arma. */
  tecnica: Referencia | null
  /** Sai de arma que atira (o contrário de "físico"). */
  tiro: boolean
  /** Corpo a corpo: o Atacar sem arma que atira nem arremesso, ou a técnica com a caixa "Golpe corpo a corpo". */
  corpoACorpo: boolean
  /** As etiquetas do que o golpe usa: a arma (ou o arremesso) e a bala. */
  etiquetas: readonly string[]
  /** As etiquetas da ficha do alvo (com os itens equipados), quando o filtro olha um alvo; ausente = sem alvo conferido. */
  etiquetasDoAlvo?: readonly string[]
  /** G2 (PLANO.md §10): as etiquetas da ficha de quem usa o golpe (com os itens equipados); ausente = não conferidas. */
  etiquetasDeQuemUsa?: readonly string[]
  /**
   * L4 (ACU): as respostas de quem usa às perguntas das subidas do acumulador (`acu.<id>#<regra>` = "sim" ou "nao"),
   * só do host (o pedido já conferido). Ausente = ninguém respondeu: vale o padrão de cada pergunta.
   */
  respostas?: Readonly<Record<string, string>>
}

/** O jeito do filtro casa (sem a etiqueta). `dona` = a técnica dona do filtro (o "só a técnica dona" do acumulador). */
function jeitoVale(vale: ValeEmDoGolpe, fatos: FatosDoGolpe, dona: Referencia | undefined): boolean {
  const tecnica = fatos.tecnica
  switch (vale.em) {
    case 'todo':
      return true
    case 'tecnicas':
      return tecnica !== null && vale.tecnicas.some((ref) => mesmaReferencia(ref, tecnica))
    case 'fisicos':
      return !fatos.tiro
    case 'tiros':
      return fatos.tiro
    case 'dona':
      // Sem a dona conhecida, não vale em golpe nenhum: nunca em todos por engano.
      return dona !== undefined && tecnica !== null && mesmaReferencia(dona, tecnica)
    case 'corpo':
      return fatos.corpoACorpo
    case 'distancia':
      return !fatos.corpoACorpo
  }
}

/**
 * O filtro vale neste golpe: sem filtro, sempre; com etiqueta, o golpe (ou o alvo, com `etiquetaEm: 'alvo'`, ou a ficha
 * de quem usa, com 'quemUsa') precisa tê-la. O alvo sem ficha (ou sem alvo conferido) não tem etiqueta.
 */
export function golpeVale(vale: ValeEmDoGolpe | undefined, fatos: FatosDoGolpe, dona?: Referencia): boolean {
  if (vale === undefined) return true
  if (!jeitoVale(vale, fatos, dona)) return false
  if (vale.etiqueta === undefined) return true
  return temEtiqueta(etiquetasConferidas(vale.etiquetaEm, fatos), vale.etiqueta)
}

/** Onde o filtro procura a etiqueta: a arma ou bala do golpe, a ficha do alvo ou a de quem usa. */
function etiquetasConferidas(onde: ValeEmDoGolpe['etiquetaEm'], fatos: FatosDoGolpe): readonly string[] | undefined {
  switch (onde) {
    case undefined:
      return fatos.etiquetas
    case 'alvo':
      return fatos.etiquetasDoAlvo
    case 'quemUsa':
      return fatos.etiquetasDeQuemUsa
  }
}

/**
 * D10 e kit magnético (lacuna 6): o golpe aproveita a marca? A "só do dono" (`marcaDe`) só no golpe dele, e a "só em"
 * (`marcaSo`) só no golpe que passa no filtro (sem os fatos do golpe, a marca com filtro não vale). A mesma conta no
 * dano da marca (`acertoNaMarca`, marca.ts) e na vantagem da reação (`vantagemDaReacao`, condicoes.ts).
 */
export function marcaValeNoGolpe(marca: { marcaDe?: string; marcaSo?: ValeEmDoGolpe }, golpe: { atacantePersonagemId?: string | null; fatos?: FatosDoGolpe }): boolean {
  if (marca.marcaDe !== undefined && marca.marcaDe !== golpe.atacantePersonagemId) return false
  return marca.marcaSo === undefined || (golpe.fatos !== undefined && golpeVale(marca.marcaSo, golpe.fatos))
}
