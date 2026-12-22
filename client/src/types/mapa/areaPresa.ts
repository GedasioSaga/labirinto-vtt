/** A área presa à ficha (goal de 22/12/2026, item 32). Lida em `lib/doMapFile/areasDoArquivo.ts`. */

import type { FormaDaArea } from '../../lib/batalha/area'
import type { PlayerSecret } from './camadas'
import type { RespostaProntaDoGas } from './gas'

/** Uma área que anda com a ficha, dentro e fora da batalha: nuvem de veneno, aura de luz, campo. */
export interface AreaPresa extends PlayerSecret {
  id: string
  /** Só o mestre lê, até 40 letras. */
  nome: string
  /** `#rrggbb`. */
  cor: string
  /** A força do desenho, 0,1 a 1, passo 0,05. */
  forca: number
  /** Raio, frente, linha (sem diagonal), cruz ou leque, 1 a 10 casas, com `aDedo`. */
  forma: FormaDaArea
  /** Vira com a ficha. Ausente = o norte do mapa é a frente. */
  gira?: true
  /** A parede corta. Ausente = atravessa. */
  paredes?: true
  /** Guardada mas apagada. Ausente = acesa. */
  desligada?: true
  /** A pergunta ao mestre quando uma ficha de jogador entra. Ausente = não pergunta. */
  aoEntrar?: RespostaProntaDoGas
}

/** SÓ NO RECORTE: o que a jogadora recebe, casas e cor, mais nada. */
export interface AreaVista {
  /** 'area-0', 'area-1'...: nunca o id do mestre. */
  id: string
  cor: string
  forca: number
  /** Casas em faixas [linha, coluna inicial, coluna final], em ordem. */
  faixas: readonly (readonly [number, number, number])[]
}
