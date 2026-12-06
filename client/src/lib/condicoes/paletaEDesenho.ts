import type { DesenhoDeCondicao, DesenhoNovoDeCondicao, SimboloDeCondicao } from '../condicoesProprias'
import { ehIconeDoCatalogo, reservaDoIcone } from '../iconesDeCondicao/catalogo'

/**
 * A PALETA E OS CAMPOS DO DESENHO da condição, num módulo folha (só tipos e o catálogo de ícones). Moravam em
 * `condicoesProprias.ts`, que os reexporta. Saíram de lá porque a fábrica (`condicoes/fabrica.ts`) monta as condições no
 * TOPO do módulo com `corDaPaleta` e `camposDoDesenho`, e `condicoesProprias.ts` chega à fábrica por um caminho de import
 * (leitura das condições -> requisitos -> fórmula -> mecânica -> fábrica): com eles lá, a fábrica rodava antes de a paleta
 * existir e o app parava em "Cannot access 'CORES_DE_CONDICAO' before initialization" (Fechamento da migração das
 * habilidades, rodada 2; teste `cicloDeImport.test.ts`).
 */

/**
 * Os desenhos que entraram no rework das condições. Moram no campo `desenho` da condição, e o
 * `simbolo` guarda um dos 14 de antes como RESERVA (`RESERVA_DO_DESENHO`): o app de antes, o mapa aberto
 * noutro computador e a tela de quem joga ainda sem a versão nova desenham a reserva, e a pastilha não
 * some (o leitor de antes recusa símbolo fora da biblioteca dele).
 */
export type DesenhoDoRework = 'caveira' | 'raiz' | 'ampulheta' | 'calado' | 'espiral' | 'olhoRiscado' | 'lua' | 'bomba' | 'onda' | 'fantasma'

/** A ordem dos 10 desenhos do rework no formulário (depois dos 14 de antes). */
export const DESENHO_NOVO_ORDEM: readonly DesenhoDoRework[] = ['caveira', 'raiz', 'ampulheta', 'calado', 'espiral', 'olhoRiscado', 'lua', 'bomba', 'onda', 'fantasma']

/** O desenho de antes que vai no `simbolo` de cada desenho novo: o mais parecido na biblioteca dos 14. */
export const RESERVA_DO_DESENHO: Record<DesenhoDoRework, SimboloDeCondicao> = {
  caveira: 'xis',
  raiz: 'rede',
  ampulheta: 'desce',
  calado: 'xis',
  espiral: 'estrela',
  olhoRiscado: 'olho',
  lua: 'estrela',
  bomba: 'chama',
  onda: 'gota',
  fantasma: 'olho',
}

export function ehDesenhoDoRework(value: unknown): value is DesenhoDoRework {
  return typeof value === 'string' && DESENHO_NOVO_ORDEM.some((desenho) => desenho === value)
}

/**
 * Os campos que gravam um desenho: o novo vai no `desenho`, com a reserva no `simbolo`; o de antes vai
 * só no `simbolo` (sem `desenho`). Uma regra só para o editor, a fábrica e "Usar como modelo".
 */
export function camposDoDesenho(desenho: DesenhoDeCondicao): { simbolo: SimboloDeCondicao; desenho?: DesenhoNovoDeCondicao } {
  if (ehDesenhoDoRework(desenho)) return { simbolo: RESERVA_DO_DESENHO[desenho], desenho }
  return ehIconeDoCatalogo(desenho) ? { simbolo: reservaDoIcone(desenho), desenho } : { simbolo: desenho }
}

/**
 * A paleta do formulário. Tons claros e chapados, na família das pastilhas de
 * fábrica, para o desenho escuro ler por cima; "Outra cor" aceita qualquer uma.
 */
export const CORES_DE_CONDICAO: readonly { valor: string; nome: NomeDaCorDeCondicao }[] = [
  { valor: '#ff8a5c', nome: 'Laranja' },
  { valor: '#ef6f6c', nome: 'Vermelho' },
  { valor: '#f29ac2', nome: 'Rosa' },
  { valor: '#b39ddb', nome: 'Roxo' },
  { valor: '#7fb8f0', nome: 'Azul' },
  { valor: '#5fd0c5', nome: 'Turquesa' },
  { valor: '#8fd28a', nome: 'Verde' },
  { valor: '#c9a27a', nome: 'Terra' },
  // Rework das condições (decisão 11 do protótipo): as duas que faltavam ao Eletrocutado, ao Aéreo e ao Cego.
  { valor: '#f0d35c', nome: 'Amarelo' },
  { valor: '#b9b1a3', nome: 'Cinza' },
]

/** O nome de uma cor da paleta. */
export type NomeDaCorDeCondicao = 'Laranja' | 'Vermelho' | 'Rosa' | 'Roxo' | 'Azul' | 'Turquesa' | 'Verde' | 'Terra' | 'Amarelo' | 'Cinza'

/** O `#rrggbb` de uma cor da paleta pelo nome (a fábrica escreve "Verde", não o número). */
export function corDaPaleta(nome: NomeDaCorDeCondicao): string {
  return CORES_DE_CONDICAO.find((cor) => cor.nome === nome)?.valor ?? CORES_DE_CONDICAO[0].valor
}
