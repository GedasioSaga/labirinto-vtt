/**
 * ALAÚDE E INSTRUMENTOS DE MÃO (22/12/2026, item 16 do goal, 0,8 x 0,4 casa): um instrumento largado, visto de cima. Vai
 * no chão, no banquinho, na mesa ou no palco da taverna, no quarto do bardo e na carroça dos músicos. Este arquivo é a 1ª
 * versão, o ALAÚDE; a rabeca com o arco, a flauta e o alaúde quebrado moram em `versoes/alaudeVersoes.ts`, e o desenho de
 * cada um, em `apoioDaMusica.ts`. O instrumento grande (a harpa, os tambores) é outra peça.
 *
 * COMO LÊ a 25% de zoom: uma gota clara com um ponto escuro no meio e um cabo curto que dobra na ponta. É a boca escura
 * que diz alaúde: sem ela a gota clara é uma colher de pau.
 *
 * Fica reto na pegada, com o pé da caixa à esquerda: quem dá o giro é o mestre, e o desenho já torto não deixava encostar
 * o alaúde na parede nem no banco. Lugares: `madeira` (a escura: o braço, o casco, as cravelhas e a vara do arco) e
 * `tampo` (a clara: o tampo do alaúde, a rabeca por baixo do verniz e o tubo da flauta).
 */
import type { ContextoDoMovel, MontarMovel } from './contexto'
import type { Ponto } from './formas'
import type { Cena } from './motor'
import { alaude, tampoLixado, type Luthier } from './apoioDaMusica'
import { noTamanho } from './apoioDosLivrosEPapeis'

/** A medida em que o instrumento é desenhado (px do protótipo). */
const PEGADA_DO_ALAUDE: Ponto = [44.8, 22.4]
/** O escuro levantado destas peças: o marrom da madeira de instrumento na sombra. */
const ESCURO_DO_INSTRUMENTO = [0x46, 0x38, 0x30] as const

/** Monta uma versão: o desenho na medida de partida, com as duas madeiras que o mestre escolheu. */
export function instrumento(c: ContextoDoMovel, cena: Cena, desenhar: (q: Luthier) => void): void {
  cena.corDoPiso = ESCURO_DO_INSTRUMENTO
  noTamanho(c, cena, PEGADA_DO_ALAUDE, (alvo) => desenhar({ c, cena: alvo, madeira: c.m.madeira, tampo: tampoLixado(c.m.tampo) }))
}

export const montarAlaude: MontarMovel = (c, cena) => {
  instrumento(c, cena, (q) => alaude(q, { x: 0.6, y: -1.4, ang: 0, k: 0.94 }, 9801))
}
