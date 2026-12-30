import type { Prop } from '../types/map'
import type { TipoMobilia } from './mobilia/tipos'

/**
 * MESAS DE JOGO (09/12/2026, docs/design/jogos-de-mesa/PLANO.md §2): as mesas
 * do mapa que oferecem "Jogar nesta mesa" (Xadrez, Damas, Dominó). O dono pediu
 * "Qualquer mesa": toda mobília cujo tipo começa com `mesa` ou `mesinha`. Liga
 * sozinho, sem campo novo no objeto, então o `map.json` não muda.
 *
 * Fora de propósito: o `centroDeMesa` (é o enfeite em cima da mesa), a
 * `pecaDeXadrez`, a `mesaDeAlquimia`, que é bancada de trabalho e tem o jogo
 * dela (decisão de 23/12/2026), e a `mesaDeComando` (29/12/2026), que é máquina:
 * o tampo dela são alavancas e manômetros. Pôr ou tirar um tipo é uma linha aqui.
 */
export const TIPOS_DE_MESA_DE_JOGO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>([
  'mesa', 'mesaQuadrada', 'mesaRedonda',
  'mesaDeCorte',
  'mesaDeJogo', 'mesaDeSinuca',
  'mesaDeInstrumentos',
  'mesaDeBanquete', 'mesaDeGuerra',
  'mesaDeNavegacao',
  'mesaDeQuedaDeBraco',
  'mesaDeAutopsia', 'mesaDeLaboratorio',
  'mesaDeFerro', 'mesaDoCarcereiro',
  'mesaDeCaixote', 'mesinhaDeCela', 'mesaDePatio', 'mesaComComputador',
  // Arte dos mapas aprovada (15/12, 1793dc3a3).
  'mesaDeCalibragem',
  // Os móveis de imagem (20/12/2026): a mesa de seis da taverna e as "mesa…" do estúdio (pela regra do nome).
  'mesaRedondaDeSeis', 'mesaComTapete', 'mesaDeCentro', 'mesinhaComAbajur', 'mesaDeBanhoDoBebe',
  // A arte vista de cima (22/12/2026).
  'mesaVelha',
  // Os objetos da Marinha (25/12/2026).
  'mesaDeComunicacoes',
  // O Cassino (26/12/2026). A mesa do cantador fica fora de propósito: é o posto de quem canta o bingo.
  'mesaDePoquer', 'mesaDeVinteEUm', 'mesaDeRoleta', 'mesaDeDados', 'mesaDeBacara',
  // O escritório e a delegacia (28/12/2026).
  'mesaDeEscritorio', 'mesaDeInterrogatorio',
  // A cabine da lanchonete (28/12/2026).
  'mesaDeLanchonete',
  // A casa de hoje e o hospital (28/12/2026).
  'mesaDeCentroDeVidro', 'mesaDeCirurgia',
  // A mesa de luz do laboratório (28/12/2026).
  'mesaDeLuz',
  // A mesa de mapas da sala de rádio (29/12/2026).
  'mesaDeMapas',
])

/** O objeto é uma mesa do catálogo. Item no chão desenhado como mesa não conta: é coisa de pegar. */
export function ehMesaDeJogo(prop: Pick<Prop, 'mobilia' | 'item'>): boolean {
  if (prop.mobilia === undefined || prop.item !== undefined) return false
  return TIPOS_DE_MESA_DE_JOGO.has(prop.mobilia)
}
