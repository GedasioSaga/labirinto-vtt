/**
 * PISTOLA NO CHÃO (lote M7 da Cidade viva, 28/12/2026): a arma largada na cena, deitada de lado, com o cano apontando para um
 * canto. Preto fosco com um risco de luz no ferrolho: é ele que a separa do piso escuro. Genérica, sem modelo nem marca.
 *
 * A pistola de verdade tem uns 19 cm; aqui, 0,35 casa, para se ler na mesa. Maior ou menor, cresce por igual. Sem material no
 * painel. As outras versões moram em `versoes/pistolaNoChaoVersoes.ts`.
 */
import { ESCURO_NEUTRO } from './apoioDaPericia'
import { porPistola } from './apoioDasArmasNoChao'
import { noTamanho } from './apoioDosLivrosEPapeis'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import type { Ponto } from './formas'
import type { Cena } from './motor'

const PEGADA: Ponto = [0.35 * G, 0.25 * G]

/** A cena da arma na medida de partida, levada ao tamanho da pegada. */
export function comArma(desenhar: (c: ContextoDoMovel, cena: Cena) => void): MontarMovel {
  return (c, cena) => {
    cena.corDoPiso = ESCURO_NEUTRO
    noTamanho(c, cena, PEGADA, (daqui) => desenhar(c, daqui))
  }
}

export const montarPistolaNoChao = comArma((c, cena) => porPistola(c, cena, { x: 0.2, y: -0.3, ang: 0.16 }, true))
