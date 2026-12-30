/** As texturas pintadas (pincel, balde, importada) e os carimbos (saíram do `types/map.ts`, Fase 3). */

import type { NaCamada } from './camadas'
import type { NoPiso } from './pisos'
import type { RegionPoint } from './salas'

/**
 * Um passo da ferramenta Texturas (`lib/texturas.ts`), na ordem do mapa:
 * - `pincel`: pinta a `textura` debaixo do caminho;
 * - `borracha`: tira a textura (qualquer uma) debaixo do caminho;
 * - `balde`: enche a parte À VISTA de uma região ou de um desenho pintado (a
 *   forma menos o que está desenhado por cima dela), lida na hora de pintar;
 * - `sala`: a sala `regiao` nasceu aqui, depois dos passos de antes — tira a
 *   textura deles de dentro dela (o chão da sala fica por cima); o que vem
 *   depois cobre a sala de novo (`salasPorCimaDasTexturas`, pedido de 12/10/2026).
 *   `sobreOChao` (29/12/2026, a casa aberta da cidade): as peças de Chão com
 *   material também não a cobrem (`salasNoTerreno`, `pixi/entradasDaPintura.ts`);
 * - `esvaziar`: o Alt + clique do Balde — tira a textura (qualquer uma) da
 *   forma inteira do `alvo`, com força cheia (pedido de 12/11/2026).
 * `forca` (0 a 1) é o quanto o passo cobre o que veio antes: 1 cobre tudo.
 * `sobreOChao` (pincel e balde, 29/12/2026): a demão da pintura por cima do Chão com material, de 1 em diante; ausente = embaixo
 * dele, como em todo mapa de antes. `naCaverna`: por cima também do piso da caverna (`lib/pinturaDeCima.ts`).
 * `planta` (só no `balde`, 24/12/2026): a planta da casa `planta.casa` pintou este chão (o quintal); ele anda e sai com
 * ela (`lib/chaoDaPlanta.ts`). Só do mestre: a jogadora recebe o passo sem a marca.
 * `piso` (`NoPiso`): o piso em que o passo foi feito; ausente = térreo, mapa
 * de antes abre igual. Cada piso pinta só os passos dele (`mapaDoPiso`).
 * Passo de tipo desconhecido (de uma versão mais nova do app) sai na leitura
 * (`lib/texturas.ts`, `lerTexturas`), e o resto da lista fica.
 */
export type PinceladaDeTextura = NoPiso & (
  | { id: string; tipo: 'pincel'; textura: string; forca: number; raio: number; pontos: RegionPoint[]; sobreOChao?: number; naCaverna?: true }
  | { id: string; tipo: 'borracha'; forca: number; raio: number; pontos: RegionPoint[] }
  | { id: string; tipo: 'balde'; textura: string; forca: number; alvo: AlvoDoBalde; planta?: { casa: string }; sobreOChao?: number; naCaverna?: true }
  | { id: string; tipo: 'sala'; regiao: string; sobreOChao?: true }
  | { id: string; tipo: 'esvaziar'; alvo: AlvoDoBalde }
)

/**
 * A forma que o balde enche: uma região (pelo id) ou um desenho pintado (pelo
 * id), relidos a cada pintura; ou uma ÁREA FECHADA POR PAREDES (pedido de
 * 12/11/2026: "dar para colocar textura em lugar só com apertar sendo o limite
 * as paredes"), guardada pelos `pontos` do contorno no momento do clique —
 * mexer nas paredes depois não muda a textura. Alvo de tipo desconhecido (de
 * uma versão mais nova) tira o passo na leitura.
 */
export type AlvoDoBalde = AlvoDoBaldePorId | { tipo: 'area'; pontos: RegionPoint[] }

/** O alvo de balde que aponta para uma forma do mapa pelo id. */
export interface AlvoDoBaldePorId {
  tipo: 'regiao' | 'desenho'
  id: string
}

/** Uma textura que o mestre trouxe de uma imagem dele (`lib/texturaImportada.ts`). */
export interface TexturaImportada {
  /** `importada:<uuid>`: o dois-pontos não cabe num id do pacote nem da biblioteca. */
  id: string
  nome: string
  /** O ladrilho já reduzido, embutido (`data:image/webp;base64,...`). */
  imagem: string
}

/**
 * Um objeto da ferramenta Carimbos (`lib/carimbos.ts`), parado onde foi posto.
 * `x`/`y`: a BASE do objeto (onde ele toca o chão), em px de mundo.
 * `tamanho`: o lado natural dele no mundo, em px, já com a escolha do mestre
 * e a variação do spray — guardado pronto, para o objeto não mudar de tamanho
 * se o mapa crescer. `giro`: graus de 0 a 359; a tela escolhe o desenho que
 * gira com a luz parada (de cima à esquerda), não a imagem inteira.
 * `piso` (`NoPiso`): ausente = térreo, mapa de antes abre igual.
 */
export interface Carimbo extends NoPiso, NaCamada {
  id: string
  /** Id da biblioteca/pacote (`a-z0-9-`) ou de um importado (`importado:...`). */
  tipo: string
  x: number
  y: number
  tamanho: number
  giro: number
  /**
   * CARIMBO EDITÁVEL (Fase 2, 15/11/2026): o cadeado do item, como o de
   * `Lockable`. Só existe ligado (`true`); ausente = destravado, e o mapa de
   * antes salva igual.
   */
  locked?: true
  /**
   * "Barra a passagem" (Fase 2): a ficha do jogador não atravessa a pegada do
   * carimbo (`lib/carimbosQueBarram.ts`). Só existe ligado; ausente = não
   * barra, então o mapa de antes joga igual.
   */
  barra?: true
  /** "Tapa a visão" (Fase 2): a pegada do carimbo segura o olhar como parede. Só existe ligado. */
  tapaVisao?: true
  /**
   * GIRO LIVRE do importado (alças de 16/11/2026): a imagem gira de verdade
   * pelo `giro`. Só existe ligado, e só no importado: a bolinha de girar e os
   * botões de giro da ficha o ligam. Ausente = o jeito de antes, a imagem só
   * inclina uns graus com o giro sorteado (`radianosDoImportado`), então o
   * mapa de antes abre com a mesma cara.
   */
  giroLivre?: true
  /** Altura para a sombra, em casas (22/12/2026, item 3), 0 a 8, passo 0,05. Ausente = a do desenho; 0 = sem sombra. Grava o formato 8. */
  alturaDaSombra?: number
  /** COPA (22/12/2026, item 20): `true` = cobre o que está embaixo; `false` = nunca. Ausente = o que a espécie diz. Grava o formato 8. */
  copa?: boolean
}

/** Um carimbo que o mestre trouxe de uma imagem dele (`lib/carimboImportado.ts`). */
export interface CarimboImportado {
  /** `importado:<id>`: o dois-pontos não cabe num id do pacote nem da biblioteca. */
  id: string
  nome: string
  /** A imagem já reduzida, com o fundo transparente preservado (`data:image/webp;base64,...`). */
  imagem: string
}
