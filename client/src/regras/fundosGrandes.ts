/**
 * OS FUNDOS GRANDES (27/12/2026): os fundos da cena que cobrem o mapa inteiro sem repetir o ladrilho. Quem não está na lista
 * segue como na 0.6.64: o ladrilho, o retângulo do mapa sobre a margem escura e a miniatura de antes. O arquivo do mapa é o
 * mesmo dos dois jeitos. Onde a lista corta: `pixi/fundo/criarDesenho.ts` (o desenho), `pixi/canvas/desenho/gradeDoMapa.ts` (a
 * borda) e `lib/vista/miniaturasDosFundos.ts`. Um fundo só entra aqui depois de visto na tela, no mestre e na jogadora.
 */
import type { IdDoFundo } from '../types/mapa/vista'

export const FUNDOS_GRANDES: readonly IdDoFundo[] = [
  'nuvens', 'rio', 'estrelas', 'marAberto', 'marDeTempestade', 'fundoDoMar', 'deserto', 'neve',
  'campo', 'mata', 'cidade', 'trilhos', 'tunel', 'tunelCongelado', 'ponteSobreOAbismo',
]

export const fundoGrande = (fundo: string | undefined): boolean => FUNDOS_GRANDES.some((id) => id === fundo)
