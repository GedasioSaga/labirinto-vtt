import { NOME_DA_BALANCA } from '../../puzzles/balanca/balanca'
import { NOME_DO_BARCO } from '../../puzzles/barco/barco'
import { NOME_DA_BOLINHA } from '../../puzzles/bolinha/bolinha'
import { NOME_DA_CAIXA_DE_MUSICA } from '../../puzzles/caixaDeMusica/caixaDeMusica'
import { NOME_DAS_DESLIZANTES } from '../../puzzles/deslizantes/deslizantes'
import { NOME_DO_MODELO } from '../../puzzles/padroes'
import { NOME_DA_CENA } from '../../puzzles/relevo/arte'
import { NOME_DA_SOMBRA } from '../../puzzles/sombra/sombra'
import type { FormaDaCombinacao, Puzzle, VisualDoPuzzle } from '../../puzzles/tipos'
import type { MecanicaDoEditor } from './edicao'

/**
 * O NOME ACOMPANHA A ESCOLHA (25/12/2026). O puzzle novo nasce como Fonte, e quem escolhia a Balança entregava aos
 * jogadores uma balança chamada "Fonte". O nome que o app deu segue o tipo ou o visual escolhido; o que o mestre
 * escreveu fica. Só muda na escolha: abrir um puzzle guardado não mexe nele.
 */

/** Os tipos que têm a própria arte, com o nome do que o jogador vê. Os outros (encaixes e combinações) mostram o visual. */
const NOME_DO_TIPO: Readonly<Record<Exclude<MecanicaDoEditor, 'encaixe' | 'ordem' | FormaDaCombinacao>, string>> = {
  giratorias: 'Medalhão',
  interruptores: 'Painel de lampiões',
  cooperacao: 'Mecanismo em conjunto',
  mistura: 'Bancada de mistura',
  camadas: 'Mesa de luz',
  deslizantes: NOME_DAS_DESLIZANTES,
  sombra: NOME_DA_SOMBRA,
  bolinha: NOME_DA_BOLINHA,
  espelhos: 'Espelhos e luz',
  fios: 'Painel de fios',
  caixaDeMusica: NOME_DA_CAIXA_DE_MUSICA,
  estatuas: 'Sala das estátuas',
  xadrez: 'Tabuleiro de xadrez',
  olhares: 'Painel de teclas',
  balanca: NOME_DA_BALANCA,
  barco: NOME_DO_BARCO,
}

/** A imagem do mestre não tem nome de fábrica: fica sem título, e a tela do jogador diz só "Mecanismo". */
function nomeDoVisual(visual: VisualDoPuzzle): string {
  if (visual.tipo === 'modelo') return NOME_DO_MODELO[visual.modelo]
  if (visual.tipo === 'relevo') return visual.cena === null ? 'Painel de metal' : NOME_DA_CENA[visual.cena]
  return ''
}

const temArtePropria = (mecanica: MecanicaDoEditor): mecanica is keyof typeof NOME_DO_TIPO => mecanica in NOME_DO_TIPO

function tituloDeFabrica(puzzle: Puzzle, mecanica: MecanicaDoEditor): string {
  return temArtePropria(mecanica) ? NOME_DO_TIPO[mecanica] : nomeDoVisual(puzzle.visual)
}

const nomeDeFabrica = (titulo: string): string => `Puzzle novo (${titulo === '' ? 'Imagem' : titulo})`

/** `depois` com os nomes da escolha nova, onde os de `antes` ainda eram os do app. Puzzles de antes desta regra guardaram o nome do visual em todo tipo. */
export function comNomeDaEscolha(antes: { puzzle: Puzzle; mecanica: MecanicaDoEditor }, depois: { puzzle: Puzzle; mecanica: MecanicaDoEditor }): Puzzle {
  const tituloAntes = tituloDeFabrica(antes.puzzle, antes.mecanica)
  const titulo = tituloDeFabrica(depois.puzzle, depois.mecanica)
  // Só mexeu na moldura, na tinta ou no metal: não é outra escolha, e o puzzle guardado com o nome antigo não muda.
  if (titulo === tituloAntes) return depois.puzzle
  const doApp = [tituloAntes, nomeDoVisual(antes.puzzle.visual)]
  const { nome, nomePublico } = antes.puzzle
  return {
    ...depois.puzzle,
    nome: doApp.map(nomeDeFabrica).includes(nome) ? nomeDeFabrica(titulo) : nome,
    nomePublico: doApp.includes(nomePublico) ? titulo : nomePublico,
  }
}
