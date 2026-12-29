import type { TipoQueBate } from '../modelo'
import type { ValeEmDoGolpe } from '../../requisitos/modelo'
import { valeEmDoGolpeLido } from '../../requisitos/ler'
import { type AjusteDaCondicao, FORCA_MAX, FORCA_MIN, PILHAS_MAX } from '../../../condicoes/modelo'
import { lerAjusteDaCondicao } from '../../../condicoes/leitura'
import { lerCondicaoNaHabilidade } from '../../../condicoes/variacao'
import { NOME_DO_SELO_MAX } from '../../combate'
import { ATRIBUTO_DA_PECA_MAX, type CondicaoDaPeca, type FamiliaDaPeca, type PedidoDaCondicaoPosta, TURNOS_DA_PECA_MAX } from './tipos'

/**
 * O leitor estrito das peças: as primitivas (`torta`, `registro`, `soChaves`, `inteiro`...) e a condição posta
 * pela peça. Peça torta lança `PecaTorta`; `lerPecas` (em `pecas.ts`) a pega e devolve o motivo.
 */

export class PecaTorta extends Error {}

export function torta(motivo: string): never {
  throw new PecaTorta(motivo)
}

export type Cru = Readonly<Record<string, unknown>>

export function registro(valor: unknown, onde: string): Cru {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) torta(`${onde} não é uma peça`)
  return { ...valor }
}

export function soChaves(peca: Cru, permitidas: readonly string[], onde: string): void {
  const sobra = Object.keys(peca).find((chave) => !permitidas.includes(chave))
  if (sobra !== undefined) torta(`${onde} tem "${sobra}", que este app não conhece`)
}

export function umDe<T extends string>(valor: unknown, opcoes: readonly T[], onde: string): T {
  const achada = opcoes.find((opcao) => opcao === valor)
  if (achada === undefined) torta(`${onde} fora da lista`)
  return achada
}

export function inteiro(valor: unknown, minimo: number, maximo: number, onde: string): number {
  if (typeof valor !== 'number' || !Number.isInteger(valor) || valor < minimo || valor > maximo) torta(`${onde} precisa ser inteiro de ${minimo} a ${maximo}`)
  return valor
}

/** Texto numa linha; `vazio` = aceita '' (o "sem grupo", o "sem teste"). */
export function texto(valor: unknown, maximo: number, onde: string, vazio = false): string {
  if (typeof valor !== 'string' || valor.length > maximo || /[\r\n]/.test(valor) || (!vazio && valor.trim().length === 0)) torta(`${onde} precisa ter ${vazio ? 'até' : `de 1 a`} ${maximo} letras, numa linha`)
  return valor
}

export function simOuNao(valor: unknown, onde: string): boolean {
  if (typeof valor !== 'boolean') torta(`${onde} precisa ser sim ou não`)
  return valor
}

export function lista(valor: unknown, minimo: number, maximo: number, onde: string): unknown[] {
  if (!Array.isArray(valor)) torta(`${onde} não é uma lista`)
  if (valor.length < minimo || valor.length > maximo) torta(`${onde} precisa ter de ${minimo} a ${maximo}`)
  return valor
}

export const BATIDAS: readonly TipoQueBate[] = ['impacto', 'cortante', 'perfurante']
export const ONDE: Readonly<Record<FamiliaDaPeca, string>> = {
  pergunta: 'a Pergunta na hora',
  imbuir: 'o Imbuir',
  gatilho: 'o Dispara sozinha',
  raca: 'a Passiva de raça',
  transformacao: 'a Transformação',
  status: 'o Muda atributo',
  diminui: 'o Diminui atributo',
  marca: 'a Marca',
  invocacao: 'a Invocação',
  devolve: 'o Devolve o golpe',
  valor: 'os Valores da ficha',
  resiste: 'o Resiste',
  seloPelasRespostas: 'o Selo pelas respostas',
  ligada: 'o Liga à mão',
  reageComoSempre: 'o Reage como sempre',
  dePe: 'o De pé',
}

/** O filtro de golpe da peça (o mesmo leitor do acumulador); torto = a peça inteira é inválida. */
export function valeEm(valor: unknown, onde: string): ValeEmDoGolpe {
  return valeEmDoGolpeLido(valor) ?? torta(`${onde}: o "vale em" está torto`)
}

/** As chaves do pedido (`PedidoDaCondicaoPosta`), para o `soChaves` de quem o lê. */
export const CHAVES_DO_PEDIDO_DA_CONDICAO: readonly string[] = ['pilhas', 'forca', 'semRegra']

/** O pedido da condição posta, estrito; o igual ao padrão sai como ausente (a peça de antes regrava igual). */
function pedidoDaCondicao(peca: Cru, onde: string): PedidoDaCondicaoPosta {
  const pedido: PedidoDaCondicaoPosta = {}
  if (peca.pilhas !== undefined) {
    const pilhas = inteiro(peca.pilhas, 1, PILHAS_MAX, `${onde} (pilhas que aplica)`)
    if (pilhas > 1) pedido.pilhas = pilhas
  }
  if (peca.forca !== undefined) {
    const forca = inteiro(peca.forca, FORCA_MIN, FORCA_MAX, `${onde} (força)`)
    if (forca > FORCA_MIN) pedido.forca = forca
  }
  if (peca.semRegra !== undefined && simOuNao(peca.semRegra, `${onde} (só o nome)`)) {
    if (pedido.pilhas !== undefined || pedido.forca !== undefined) torta(`${onde}: "só o nome" não traz regra, então não tem pilhas nem força`)
    pedido.semRegra = true
  }
  return pedido
}

/** O que `lerPedidoDaCondicao` dá. */
export type PedidoLido = { ok: true; pedido: PedidoDaCondicaoPosta } | { ok: false; motivo: string }

/**
 * Condições personalizáveis (mecânica 7): o pedido da condição posta (`pilhas`, `forca`, `semRegra`) de uma peça crua,
 * pelas mesmas regras da `CondicaoDaPeca`. Nunca lança: o leitor da mecânica (o selo dos Efeitos, a pega da zona, a
 * condição do puxão) transforma o motivo na peça torta dele. As outras chaves da peça ficam com quem chama.
 */
export function lerPedidoDaCondicao(peca: Readonly<Record<string, unknown>>, onde: string): PedidoLido {
  try {
    return { ok: true, pedido: pedidoDaCondicao(peca, onde) }
  } catch (erro) {
    if (erro instanceof PecaTorta) return { ok: false, motivo: erro.message }
    throw erro
  }
}

/** As chaves de uma `CondicaoDaPeca` gravada (a da peça, a da pega da zona e a do puxão), para o `soChaves` de quem a lê. */
export const CHAVES_DA_CONDICAO_DA_PECA: readonly string[] = ['nome', 'turnos', 'ajuste', 'propria', ...CHAVES_DO_PEDIDO_DA_CONDICAO]

/** O que `lerAjusteDaPeca` dá: a variação (ausente = nenhuma) ou o motivo de estar torta. */
export type AjusteDaPecaLido = { ok: true; ajuste: AjusteDaCondicao | undefined } | { ok: false; motivo: string }

/** LC-2 (nº 5): o "Ajustar" de uma `CondicaoDaPeca`, estrito como o do selo; com "só o nome" é torto (uma coisa, um lugar). Nunca lança. */
export function lerAjusteDaPeca(cru: unknown, pedido: PedidoDaCondicaoPosta, onde: string): AjusteDaPecaLido {
  if (cru === undefined) return { ok: true, ajuste: undefined }
  const ajuste = lerAjusteDaCondicao(cru)
  if (ajuste === null) return { ok: false, motivo: `${onde}: o ajuste da condição (só nesta habilidade) está torto` }
  if (pedido.semRegra === true) return { ok: false, motivo: `${onde}: "só o nome" não traz regra, então não tem ajuste` }
  return { ok: true, ajuste }
}

/** O que `lerEscolhaDaPeca` dá: a variação ou a criada (ausentes = a condição pelo nome), ou o motivo de estar torta. */
export type EscolhaDaPecaLida = { ok: true; escolha: Pick<CondicaoDaPeca, 'ajuste' | 'propria'> } | { ok: false; motivo: string }

/**
 * LC-3c (parte 5): o "Ajustar" (`lerAjusteDaPeca`) e o "+ Criar condição nova" (`propria`, com o nome da peça) de uma
 * `CondicaoDaPeca`, pelas mesmas regras do selo dos Efeitos: uma só entre a ajustada, a criada e o "só o nome"; as pilhas
 * pedem a condição que soma pilha. Nunca lança.
 */
export function lerEscolhaDaPeca(peca: Readonly<Record<string, unknown>>, pedido: PedidoDaCondicaoPosta, onde: string): EscolhaDaPecaLida {
  const ajuste = lerAjusteDaPeca(peca.ajuste, pedido, onde)
  if (!ajuste.ok) return ajuste
  if (peca.propria === undefined) return { ok: true, escolha: ajuste.ajuste === undefined ? {} : { ajuste: ajuste.ajuste } }
  const propria = lerCondicaoNaHabilidade(peca.propria)
  if (propria === null) return { ok: false, motivo: `${onde}: a condição criada na técnica está torta` }
  if (propria.nome !== peca.nome) return { ok: false, motivo: `${onde}: a peça e a condição criada na técnica têm nomes diferentes` }
  if (ajuste.ajuste !== undefined || pedido.semRegra === true) return { ok: false, motivo: `${onde}: a condição é uma só (a ajustada, a criada na técnica ou só o nome)` }
  if (pedido.pilhas !== undefined && propria.prazo.deNovo !== 'pilha') return { ok: false, motivo: `${onde}: "aplica N pilhas" só vale na condição que soma uma pilha` }
  return { ok: true, escolha: { propria } }
}

export function condicao(valor: unknown, onde: string): CondicaoDaPeca {
  const ondeDela = `${onde} (condição)`
  const peca = registro(valor, ondeDela)
  soChaves(peca, CHAVES_DA_CONDICAO_DA_PECA, ondeDela)
  const pedido = pedidoDaCondicao(peca, ondeDela)
  const escolha = lerEscolhaDaPeca(peca, pedido, ondeDela)
  if (!escolha.ok) torta(escolha.motivo)
  return { nome: texto(peca.nome, NOME_DO_SELO_MAX, `${onde} (nome da condição)`), turnos: inteiro(peca.turnos, 1, TURNOS_DA_PECA_MAX, `${onde} (turnos da condição)`), ...pedido, ...escolha.escolha }
}

export function atributo(valor: unknown, onde: string): string {
  return texto(valor, ATRIBUTO_DA_PECA_MAX, `${onde} (atributo)`)
}
