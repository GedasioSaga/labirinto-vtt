/**
 * POÇAS DE LÍQUIDO (pedido de 14/12/2026, "criar poças de liquido tambem"; plano
 * `docs/planos/mecanicas-novas/PLANO.md`, seção 6b). Um tipo leve e próprio, que
 * não é a `Agua` do rio: um ponto, um raio e o líquido, desenhado parado
 * (`pixi/pocasDoMapa.ts`). Mapa sem o campo abre igual, sem linha de migração.
 *
 * A regra mora em `regras/pocas.ts`, a leitura do arquivo em
 * `lib/doMapFile/pocasDoArquivo.ts` e o recorte do jogador em
 * `lib/nevoa/pocasParaJogador.ts` (sem id do mestre, sem efeitos, sem segredo).
 */
import type { PlayerSecret } from './camadas'
import type { NoPiso } from './pisos'

export type LiquidoDaPoca = 'agua' | 'sangue' | 'oleo' | 'lama' | 'acido' | 'lava'

/** Um efeito que liga e desliga e guarda o valor desligado: religar volta com o mesmo número. */
export interface EfeitoComValor {
  ligado: boolean
  valor: number
}

/**
 * Os efeitos da poça. Todos nascem desligados (ausente = desligado), nada
 * embutido. Hoje viram o aviso na Caixa do mestre quando uma ficha pisa
 * (`doApp/vigiaDasPocas.tsx`), e o mestre decide o teste. Nunca saem no recorte
 * do jogador.
 */
export interface EfeitosDaPoca {
  /** Avisa o mestre quando uma ficha pisa na poça. */
  avisaAoPisar?: boolean
  /** Escorrega: quantas casas a ficha desliza (`ESCORREGA` em `regras/pocas.ts`). */
  escorrega?: EfeitoComValor
  /** Dano por pisada (`DANO` em `regras/pocas.ts`). */
  dano?: EfeitoComValor
}

export interface Poca extends NoPiso, PlayerSecret {
  id: string
  /** O centro, em px do mundo. */
  x: number
  y: number
  /** Em casas (`RAIO_MINIMO_DA_POCA` a `RAIO_MAXIMO_DA_POCA`), para a poça não mudar de tamanho com a grade. */
  raio: number
  liquido: LiquidoDaPoca
  /** `#rrggbb` que vence a cor do líquido. Ausente = a do líquido. */
  cor?: string
  efeitos?: EfeitosDaPoca
}
