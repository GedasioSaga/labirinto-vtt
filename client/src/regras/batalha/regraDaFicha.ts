/**
 * A CONDIÇÃO CUJA REGRA MORA NA TÉCNICA (B34, 28/12/2026): criada dentro dela, ajustada só nela, ou posta "só com o nome".
 * O selo chegava à tela da jogadora só com o nome, e a mira lia a de fábrica: "Intangível: chega 0" num golpe com Haki que
 * tirava 40. Uma leitura só para os dois lados:
 * - o recorte (`seloNaCarta`, lib/batalha/daVista/cartas.ts) põe a parte que a mira usa, quando quem olha já lê aquela ficha;
 *   em todo o resto diz só que a regra não é a do nome, sempre do mesmo jeito (`'incerta'`);
 * - o leitor do fio (`lerSeloVisto`, net/batalha/estadoDaBatalhaNoFio.ts) confere o que chegou.
 *
 * Puro: sem React, Pixi, Tauri, rede nem store.
 */

import { corteLido, excecaoLida } from '../../lib/batalha/anulaODano'
import type { AnulaDoSelo, SeloDaBatalha } from '../../lib/batalha/combate'
import { PREFIXO_DA_PROPRIA } from '../../lib/condicoes/seloResultante'

/** O que a tela sabe da regra: o "Anula o dano" dela (`{}` = a condição não anula), ou que não dá para prometer número nenhum. */
export type RegraDaFicha = 'incerta' | { anula?: Pick<AnulaDoSelo, 'exceto' | 'corte'> }

type SeloDeUmaTecnica = Pick<SeloDaBatalha, 'regras' | 'semRegra' | 'regraDe'>

/** A regra deste selo mora numa técnica? A de fábrica vale pelo nome, e a criada pelo mestre vai no recorte por outro caminho (`criada`). */
function moraNaTecnica({ regras, semRegra }: SeloDeUmaTecnica): boolean {
  return semRegra === true || (regras !== undefined && (regras.base !== undefined || regras.variacao !== undefined || regras.condId.startsWith(PREFIXO_DA_PROPRIA)))
}

/**
 * A regra como vai ao jogador; `undefined` = ela não mora numa técnica. `leAFicha` = quem olha já lê a ficha deste personagem.
 * Sem ler, a resposta é a mesma seja qual for a regra. O "só em" do Anula depende de fatos que só o host tem: também incerta.
 */
export function regraDaFichaNaTela(selo: SeloDeUmaTecnica, leAFicha: (personagemId: string) => boolean): RegraDaFicha | undefined {
  if (!moraNaTecnica(selo)) return undefined
  if (selo.regraDe === undefined || !leAFicha(selo.regraDe)) return 'incerta'
  const anula = selo.regras?.anula
  if (anula === undefined) return {}
  if (anula.so !== undefined) return 'incerta'
  return { anula: { ...(anula.exceto === undefined ? {} : { exceto: anula.exceto }), ...(anula.corte === undefined ? {} : { corte: anula.corte }) } }
}

/** A regra como chegou pelo fio. Torta, ou com o que esta versão não conhece (um host mais novo), vira incerta: nunca um número errado. */
export function regraDaFichaLida(cru: unknown): RegraDaFicha {
  if (!soComAsChaves(cru, ['anula'])) return 'incerta'
  const anula: unknown = Reflect.get(cru, 'anula')
  if (anula === undefined) return {}
  if (!soComAsChaves(anula, ['exceto', 'corte'])) return 'incerta'
  const doExceto: unknown = Reflect.get(anula, 'exceto')
  const doCorte: unknown = Reflect.get(anula, 'corte')
  const exceto = doExceto === undefined ? undefined : excecaoLida(doExceto)
  const corte = doCorte === undefined ? undefined : corteLido(doCorte)
  if (exceto === null || corte === null) return 'incerta'
  return { anula: { ...(exceto === undefined ? {} : { exceto }), ...(corte === undefined ? {} : { corte }) } }
}

function soComAsChaves(cru: unknown, chaves: readonly string[]): cru is object {
  return typeof cru === 'object' && cru !== null && !Array.isArray(cru) && Object.keys(cru).every((chave) => chaves.includes(chave))
}
