import { NOME_DO_SELO_MAX, type SeloDoGolpe } from '../batalha/combate'
import { seloComACondicao } from '../batalha/selos'
import type { CondicaoPropria } from '../../types/map'
import { condicaoDoCatalogo, condicaoDoCatalogoPeloNome } from './catalogo'
import { condicaoDaFabricaDoSelo, condicaoDasFichasDoSelo } from './fabrica'
import { chaveDaCondicao, type CondicaoMontada } from './modelo'
import { traduzirCondicao } from './traducao'
import { aplicarAjuste, montadaDaHabilidade, nomeDaVariacao } from './variacao'

/**
 * O SELO RESULTANTE (condições personalizáveis, docs/design/condicoes-personalizaveis/PLANO.md D1, D3 e D4): o pedido de
 * quem põe a condição (a técnica, o tipo do golpe, a peça, o item, o mestre) com a condição que ele escolheu já traduzida
 * e congelada. É o selo que a batalha põe (`stores/batalha/selos.ts` chama daqui) e o que o texto descreve
 * (`fraseDoSelo`, lib/condicoes/frasesDaCondicao.ts): o texto e a execução saem da MESMA função.
 *
 * Veio de `stores/batalha/selos.ts` na E4, sem mudar o comportamento, para a frase pura (sem store) poder chamá-la.
 *
 * Puro: sem store, sem Tauri, sem DOM.
 */

/**
 * D2: a condição montada que o selo de nome `nome` põe: o catálogo pelo nome (a precedência de D5), as 6 das fichas pelo
 * começo de nome (condições personalizáveis, D7: antes da fábrica, como a tabela de antes), a de fábrica pela tolerância
 * do selo ("Atordoado 2"). `null` = selo comum.
 */
export function condicaoDoSelo(nome: string, criadas: readonly CondicaoPropria[]): CondicaoMontada | null {
  return condicaoDoCatalogoPeloNome(nome, criadas)?.montada ?? condicaoDasFichasDoSelo(nome) ?? condicaoDaFabricaDoSelo(nome)
}

/** Condições personalizáveis (D1, D4): a condição que o pedido escolheu, montada, e a base e o rótulo da variação. */
export interface CondicaoDoPedido {
  montada: CondicaoMontada
  /** A variação (D4): o nome da base ("Envenenado") e o rótulo (o nome da técnica). Ausentes = a condição mesma. */
  base?: string
  variacao?: string
}

/** O começo do `condId` da condição própria da habilidade: as pilhas a acham de novo só pelo pedido novo (`comPilhasDaMesa`). */
export const PREFIXO_DA_PROPRIA = 'propria:'
/** O que corta o rótulo da variação que não cabe no nome do selo. */
const RETICENCIAS = '…'

/**
 * Condições personalizáveis (D1), nesta ordem: a condição própria da habilidade (`propria`), a variação (o `ajuste` sobre
 * a base de AGORA, achada pelo nome do selo), o catálogo pelo nome, a de fábrica. "Só o nome" e o selo comum = `null`. A
 * variação cuja base não está (a criada do mestre na Arena, que não tem o catálogo) vale pelo nome, como hoje (risco 5).
 */
export function condicaoDoPedido(pedido: Pick<SeloDoGolpe, 'nome' | 'ajuste' | 'propria' | 'semRegra'>, criadas: readonly CondicaoPropria[]): CondicaoDoPedido | null {
  if (pedido.semRegra === true) return null
  if (pedido.propria !== undefined) return { montada: montadaDaHabilidade(pedido.propria, `${PREFIXO_DA_PROPRIA}${chaveDaCondicao(pedido.propria.nome)}`) }
  const base = condicaoDoSelo(pedido.nome, criadas)
  if (base === null) return null
  if (pedido.ajuste === undefined) return { montada: base }
  return { montada: aplicarAjuste(base, pedido.ajuste), base: base.nome, variacao: pedido.ajuste.rotulo }
}

/**
 * D4: o nome da pílula da variação ("Envenenado (Punho Tóxico)", `nomeDaVariacao`) no teto do nome do selo: o rótulo que
 * não cabe é cortado com reticências ("Envenenado (Punho Tóxi…)"); sem lugar nem para isso, o nome da base.
 */
function nomeDoSeloDaVariacao(base: string, rotulo: string): string {
  const inteiro = nomeDaVariacao(base, rotulo)
  if (inteiro.length <= NOME_DO_SELO_MAX) return inteiro
  const cabe = NOME_DO_SELO_MAX - base.length - ' ()'.length - RETICENCIAS.length
  return cabe < 1 ? base.slice(0, NOME_DO_SELO_MAX) : `${base} (${rotulo.trim().slice(0, cabe).trimEnd()}${RETICENCIAS})`
}

/** A condição traduzida para o selo `pedido` (o nome e os turnos dele), com as pilhas, a força (D6) e quem pôs (a Marca "só de quem pôs"). */
export function traducaoDaCondicao(condicao: CondicaoMontada, pedido: Pick<SeloDoGolpe, 'nome' | 'turnos'>, criadas: readonly CondicaoPropria[], pilhas: number | undefined, quemPos: string | null, forca: number | undefined): SeloDoGolpe {
  return traduzirCondicao(condicao, {
    turnos: pedido.turnos,
    nome: pedido.nome,
    nomeDoId: (id) => condicaoDoCatalogo(id, criadas)?.nome ?? null,
    ...(pilhas === undefined ? {} : { pilhas }),
    ...(forca === undefined ? {} : { forca }),
    ...(quemPos === null ? {} : { quemPos: { personagemId: quemPos } }),
  })
}

/** O pedido sem a escolha da técnica (a condição já virou a regra congelada, ou o "só o nome"). Sem escolha = o MESMO pedido. */
function semAEscolha(pedido: SeloDoGolpe): SeloDoGolpe {
  if (pedido.ajuste === undefined && pedido.propria === undefined && pedido.semRegra === undefined && pedido.forca === undefined) return pedido
  const { ajuste: _ajuste, propria: _propria, semRegra: _semRegra, forca: _forca, ...resto } = pedido
  return resto
}

/**
 * D2 (congela ao nascer): o pedido com a regra da condição dele traduzida (D4: o número próprio do pedido
 * vence, campo a campo). Selo comum, ou que já traz a regra: o MESMO pedido. `quemPos` = o personagem que
 * pôs (a Marca "só de quem pôs"); `null` = o mestre. Condições personalizáveis (D1, D6): a condição é a que o pedido
 * escolheu (`condicaoDoPedido`), com as pilhas e a força dele; a variação leva a base e o rótulo (`regras.base`,
 * `regras.variacao`) e o nome da pílula; o "só o nome" nasce sem regra nenhuma (`SeloDaBatalha.semRegra`). B34: nas três
 * escolhas que moram na técnica, o selo diz de quem é a ficha (`SeloDaBatalha.regraDe`). B33: também quando o número é dela (a
 * regra própria, a força), que a tela de quem olha não lê pelo nome.
 */
export function pedidoComACondicao(pedido: SeloDoGolpe, criadas: readonly CondicaoPropria[], quemPos: string | null): SeloDoGolpe {
  if (pedido.regras !== undefined) return semAEscolha(pedido)
  const daFicha: Pick<SeloDoGolpe, 'regraDe'> = quemPos === null ? {} : { regraDe: quemPos }
  if (pedido.semRegra === true) return { ...semAEscolha(pedido), semRegra: true, ...daFicha }
  const escolhida = condicaoDoPedido(pedido, criadas)
  const comNumeroProprio = pedido.regra !== undefined || pedido.forca !== undefined
  if (escolhida === null) return comNumeroProprio ? { ...semAEscolha(pedido), ...daFicha } : semAEscolha(pedido)
  // As pilhas do selo saem da tradução (no teto da condição), nunca do pedido cru.
  const { pilhas, ...resto } = semAEscolha(pedido)
  const comONome: SeloDoGolpe = escolhida.base === undefined || escolhida.variacao === undefined ? resto : { ...resto, nome: nomeDoSeloDaVariacao(escolhida.base, escolhida.variacao) }
  const selo = seloComACondicao(comONome, traducaoDaCondicao(escolhida.montada, comONome, criadas, pilhas, quemPos, pedido.forca))
  if (escolhida.base !== undefined && selo.regras !== undefined) selo.regras = { ...selo.regras, base: escolhida.base, ...(escolhida.variacao === undefined ? {} : { variacao: escolhida.variacao }) }
  // L5e (GUA (g)): a condição positiva sem natureza no pedido (o Guardado criado na técnica) nasce "buff": a pílula pinta
  // pela natureza, e sem ela o selo contava como debuff (vermelho, e o "limpa debuffs" o tiraria).
  if (selo.natureza === undefined && selo.regras?.tipo === 'positiva') selo.natureza = 'buff'
  return pedido.propria === undefined && escolhida.base === undefined && !comNumeroProprio ? selo : { ...selo, ...daFicha }
}

/**
 * Rework das condições (E5): a Fadiga da forma é a de fábrica (a peça só dá os turnos): o nome que acende uma de fábrica
 * pede só o nome e os turnos; sem ela, o selo da peça inteiro (os números próprios), como antes. Veio de
 * `stores/batalha/formas.ts` na E4, para a frase da forma dizer o mesmo que a forma põe.
 */
export function pedidoDaFadiga(fadiga: SeloDoGolpe): SeloDoGolpe {
  return condicaoDaFabricaDoSelo(fadiga.nome) !== null ? { nome: fadiga.nome, turnos: fadiga.turnos } : fadiga
}
