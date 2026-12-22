/**
 * A TABELA DAS PEÇAS VISTAS DE CIMA (22/12/2026, item 16): o que o app precisa saber de cada uma sem carregar o desenho,
 * que mora no arquivo da família (`indice.ts` junta todos) e só entra em cena na hora de pintar.
 *
 * Uma família é um azulejo do painel; as peças dela são as versões, e a primeira é a cara da família. Peça nova: o
 * arquivo dela, uma linha na parte certa de `daTabela/` e o arquivo em `indice.ts`. O teste (`pintados.test.ts`) confere
 * cada linha com a ficha.
 *
 * - `casas`: o lado natural, em casas do mapa. - `altura`: em casas, para a sombra; 0 = rente ao chão.
 * - `busca`: palavras do dia a dia que o nome não tem, sem acento.
 */
import { CRISTAIS_CHAO_E_LUZ } from './daTabela/cristaisChaoELuz'
import { PEDRAS_NEVE_E_AGUA } from './daTabela/pedrasNeveEAgua'
import { PLANTAS } from './daTabela/plantas'
import type { FamiliaVistaDeCima, GrupoVistoDeCima } from './daTabela/tipos'

export type { FamiliaVistaDeCima, GrupoVistoDeCima, PecaVistaDeCima } from './daTabela/tipos'

/** Os grupos do painel, na ordem em que aparecem. */
export const GRUPOS_VISTOS_DE_CIMA: ReadonlyArray<{ readonly id: GrupoVistoDeCima; readonly nome: string }> = [
  { id: 'copas', nome: 'Copas de árvore' },
  { id: 'moitas', nome: 'Moitas e plantas' },
  { id: 'capim', nome: 'Capim e mato' },
  { id: 'folhas', nome: 'Folhas e flores' },
  { id: 'trepadeiras', nome: 'Hera, musgo e raiz' },
  { id: 'pedras', nome: 'Pedras e rochas' },
  { id: 'neve', nome: 'Neve e gelo' },
  { id: 'agua', nome: 'Água' },
  { id: 'cristais', nome: 'Cristais e cogumelos' },
  { id: 'chao', nome: 'Chão gasto e entulho' },
  { id: 'achados', nome: 'Ossos, moedas e papéis' },
  { id: 'luz', nome: 'Luz e sombra' },
]

export const FAMILIAS_VISTAS_DE_CIMA: readonly FamiliaVistaDeCima[] = [...PLANTAS, ...PEDRAS_NEVE_E_AGUA, ...CRISTAIS_CHAO_E_LUZ]
