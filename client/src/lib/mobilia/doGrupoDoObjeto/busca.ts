/**
 * A BUSCA DA FICHA do Objeto (`acharObjetos`) e o texto sem acento que ela compara (`nomeParaBusca`).
 * Saiu de `lib/mobilia/gruposDoObjeto.ts` sem mudar comportamento (etapa 1 da parte 3 da Cidade viva, 17/12/2026). Em
 * 18/12/2026 (etapas 2 e 3) ganhou o título de antes do grupo e as palavras da época.
 */
import type { TipoMobilia } from '../tipos'
import { epocaDoObjeto, type EpocaDoObjeto } from '../epocaDoObjeto'
import { titulosDeAntes } from './nomesDeAntes'
import { PALAVRAS_DO_OBJETO } from './palavras'

const MARCA_DE_ACENTO = /\p{M}/gu

/** Sem acento, minúsculo e com os espaços juntados: "armario" acha "Armário de cozinha". */
export function nomeParaBusca(texto: string): string {
  return texto.normalize('NFD').replace(MARCA_DE_ACENTO, '').toLowerCase().replace(/\s+/gu, ' ').trim()
}

/** O texto (já em `nomeParaBusca`) começa com o alvo ou tem uma palavra que começa com ele. */
function temComeco(texto: string, alvo: string): boolean {
  return texto.startsWith(alvo) || texto.includes(` ${alvo}`)
}

const SEM_PALAVRAS: readonly string[] = []

/** As palavras do dia a dia do tipo (`PALAVRAS_DO_OBJETO`); item sem tipo não tem nenhuma. */
function palavrasDoObjeto(tipo: TipoMobilia | undefined): readonly string[] {
  return tipo === undefined ? SEM_PALAVRAS : (PALAVRAS_DO_OBJETO[tipo] ?? SEM_PALAVRAS)
}

/** Os títulos do grupo da peça: o de hoje e os de antes das categorias de 18/12/2026 (`nomesDeAntes.ts`). */
function titulosDoGrupo(grupo: string, tipo: TipoMobilia | undefined): readonly string[] {
  return tipo === undefined ? [grupo] : [grupo, ...titulosDeAntes(tipo)]
}

/** As palavras que dizem a época na busca ("moderno" acha as peças de hoje); `ambas` não tem palavra. */
const PALAVRAS_DA_EPOCA: Readonly<Record<Exclude<EpocaDoObjeto, 'ambas'>, readonly string[]>> = {
  medieval: ['medieval', 'medievais'],
  moderno: ['moderno', 'moderna', 'modernos', 'modernas'],
}

/** Menos letras que isto não acha pela época: "me" traria todas as medievais atrás da mesa. */
const LETRAS_PARA_A_EPOCA = 4

function achaPelaEpoca(tipo: TipoMobilia | undefined, alvo: string): boolean {
  if (tipo === undefined || alvo.length < LETRAS_PARA_A_EPOCA) return false
  const epoca = epocaDoObjeto(tipo)
  return epoca !== 'ambas' && PALAVRAS_DA_EPOCA[epoca].some((palavra) => palavra.startsWith(alvo))
}

/**
 * O que a busca da ficha acha, na ordem em que o Enter escolhe: primeiro os
 * nomes que COMEÇAM com o que foi digitado (ou têm uma palavra que começa),
 * depois os que só o contêm, depois os que têm uma palavra do dia a dia que
 * começa com ele (`PALAVRAS_DO_OBJETO`, só quando o item traz o `tipo`:
 * "cripta" traz o mausoléu) e por fim os do grupo cujo título casa ("cozinha"
 * traz o fogão; o título de antes de 18/12/2026 também: "sala e quarto" traz
 * a cama) e, no fim, os da época cuja palavra começa com ele ("moderno" traz o
 * semáforo). Dentro de cada leva, a ordem de quem chamou.
 */
export function acharObjetos<T extends { readonly rotulo: string; readonly grupo: string; readonly tipo?: TipoMobilia }>(
  itens: readonly T[],
  consulta: string,
): T[] {
  const alvo = nomeParaBusca(consulta)
  if (alvo === '') return [...itens]
  const comeco: T[] = []
  const meio: T[] = []
  const porPalavra: T[] = []
  const doGrupo: T[] = []
  const daEpoca: T[] = []
  for (const item of itens) {
    const nome = nomeParaBusca(item.rotulo)
    if (temComeco(nome, alvo)) comeco.push(item)
    else if (nome.includes(alvo)) meio.push(item)
    else if (palavrasDoObjeto(item.tipo).some((palavra) => temComeco(nomeParaBusca(palavra), alvo))) porPalavra.push(item)
    else if (titulosDoGrupo(item.grupo, item.tipo).some((titulo) => nomeParaBusca(titulo).includes(alvo))) doGrupo.push(item)
    else if (achaPelaEpoca(item.tipo, alvo)) daEpoca.push(item)
  }
  return [...comeco, ...meio, ...porPalavra, ...doGrupo, ...daEpoca]
}
