/**
 * O RAIO QUE ESTA TELA SOUBE (31/12/2026): quem recebe a notícia (a conexão da jogadora, o vigia e o clique do mestre) avisa aqui, e o clima da
 * cena desenha e faz soar. Um aviso de passagem, não um estado: quem abrir a tela depois não vê raio velho cair.
 */
import type { RaioNaTela } from '../types/mapa/atmosfera'

type Ouvinte = (raio: RaioNaTela) => void

const ouvintes = new Set<Ouvinte>()

export function avisarRaio(raio: RaioNaTela): void {
  for (const ouvinte of [...ouvintes]) ouvinte(raio)
}

/** Devolve quem desliga. */
export function ouvirRaios(ouvinte: Ouvinte): () => void {
  ouvintes.add(ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
  }
}
