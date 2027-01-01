/** As ferramentas do mapa do mundo e o que cada uma leva na mão. Só a lista: a tela de atalhos também lê daqui. */
import type { Pego } from '../regras/mundo/naMao'
import type { IdDoBioma, TipoDeLugar } from '../types/mapa/mundo'

export type IdDaFerramenta = 'mao' | 'terra' | 'mar' | 'serra' | 'aplainar' | 'rio' | 'lago' | 'clima' | 'ilha' | 'vulcao' | 'fronteira' | 'lugar' | 'regua' | 'revelar'
export interface FerramentaDoMundo { id: IdDaFerramenta; tecla: string; nome: string; grupo?: boolean; dica: string }
/** Na ordem da barra. `grupo`: abre um grupo novo, com um vão antes. */
export const FERRAMENTAS: readonly FerramentaDoMundo[] = [
  { id: 'mao', tecla: 'V', nome: 'Mover', dica: 'Arraste para andar. Clique no que está no mapa para pegar: cidade, serra, rio, estrada, fronteira, ilha, lago, floresta, navio e monstro do mar. Clique de novo para pegar o que está embaixo. Dois cliques num nome trocam o nome.' },
  { id: 'terra', tecla: 'T', nome: 'Terra', grupo: true, dica: 'Pinte terra. A costa se refaz sozinha quando você solta.' }, { id: 'mar', tecla: 'M', nome: 'Mar', dica: 'Pinte mar: abre baías, estreitos e canais.' },
  { id: 'serra', tecla: 'S', nome: 'Serra', dica: 'Arraste uma linha: a cordilheira nasce por onde você passar.' }, { id: 'aplainar', tecla: 'A', nome: 'Aplainar', dica: 'Passe por cima da serra para baixar as montanhas.' },
  { id: 'rio', tecla: 'R', nome: 'Rio', dica: 'Arraste da nascente para baixo. No fim ele acha sozinho o caminho até o mar.' }, { id: 'lago', tecla: 'L', nome: 'Lago', dica: 'Clique em terra para abrir um lago.' },
  { id: 'clima', tecla: 'C', nome: 'Clima', dica: 'Escolha o chão e pinte: deserto, gelo, selva, floresta mágica.' }, { id: 'ilha', tecla: 'I', nome: 'Ilha', dica: 'Clique no mar para erguer uma ilha.' }, { id: 'vulcao', tecla: 'U', nome: 'Vulcão', dica: 'Clique onde o vulcão vai ficar.' },
  { id: 'fronteira', tecla: 'F', nome: 'Fronteira', grupo: true, dica: 'Aperte dentro de um reino e arraste para fora: ele cresce por onde você passar.' }, { id: 'lugar', tecla: 'P', nome: 'Lugar', dica: 'Escolha o que pôr e clique no mapa.' },
  { id: 'regua', tecla: 'D', nome: 'Medir', grupo: true, dica: 'Clique em dois pontos: sai a distância e os dias de viagem.' }, { id: 'revelar', tecla: 'E', nome: 'Revelar', dica: 'Pinte o que os jogadores já conhecem. O resto fica em papel branco na tela deles.' },
]
export interface OpcoesDaMao { raio: number; altura: number; largura: number; bioma: IdDoBioma; qual: TipoDeLugar; fechar: boolean }
export const OPCOES_DE_FABRICA: OpcoesDaMao = { raio: 60, altura: 0.8, largura: 46, bioma: 'deserto', qual: 'cidade', fechar: false }

/** O que foi clicado: um lugar, um reino ou outra coisa do mapa (serra, rio, estrada, fronteira, chão pintado). */
export type Escolhido = { lugar: string; reino?: undefined; feito?: undefined } | { reino: number; lugar?: undefined; feito?: undefined } | { feito: Pego; lugar?: undefined; reino?: undefined }
