/**
 * MASTRO DE SINAIS (14/12/2026): uma coluna de ferro que afina até um mirante redondo, quatro braços treliçados em cruz com
 * uma lâmpada na ponta, quatro estais até os cantos da pegada e uma antena de anel no cume. Mede 4 x 4 casas e sobe 3.
 *
 * De cima o que se lê é o mirante vinho com a cruz de ferro por baixo, e a altura vem da sombra: ela cai longe, redonda,
 * com a treliça dos braços desenhada no chão. Na 3/4 a coluna aparece, com a escada que leva à escotilha.
 *
 * Duas versões: COM O MIRANTE (esta) e COM BANDEIRAS (`versoes/mastroDeSinaisVersoes.ts`), com duas cordas de bandeirolas
 * do cume à ponta dos braços.
 *
 * AS DUAS VISTAS saem das mesmas peças no espaço (`doMastroDeSinais/obra.ts`, `tubosEmDuasVistas.ts`): por isso a peça lê
 * `c.giro` e `c.vista`. Perfil da 3/4: `{ modo: 'derivado', espessura: 0, alturaSolta: 3 * G }` (a altura dele).
 */
import type { ContextoDoMovel, MontarMovel } from './contexto'
import type { Cena } from './motor'
import { montarNasDuasVistas } from './tubosEmDuasVistas'
import { PISO_DE_AMEIXA } from './doTubulao/chapa'
import { novaObra } from './doMastroDeSinais/obra'
import { partesDoPe, sombrasDoPe } from './doMastroDeSinais/pe'
import { partesDosBracos, sombrasDosBracos } from './doMastroDeSinais/bracos'
import { partesDoMirante, sombraDoMirante } from './doMastroDeSinais/mirante'
import { partesDasBandeiras, sombrasDasBandeiras } from './doMastroDeSinais/bandeiras'

export function montarMastro(c: ContextoDoMovel, cena: Cena, comBandeiras: boolean): void {
  montarNasDuasVistas(c, cena, (quartos) => {
    const o = novaObra(c, quartos)
    return {
      corDoPiso: PISO_DE_AMEIXA,
      sombras: [sombraDoMirante(o), ...sombrasDoPe(o), ...sombrasDosBracos(o), ...(comBandeiras ? sombrasDasBandeiras(o) : [])],
      pecas(olhar) {
        const pe = partesDoPe(o, olhar)
        const bracos = partesDosBracos(o, olhar)
        return [
          ...pe.atras,
          ...bracos.atras,
          ...pe.meio,
          ...pe.frente,
          ...bracos.frente,
          ...partesDoMirante(o, olhar),
          ...(comBandeiras ? partesDasBandeiras(o, olhar) : []),
        ]
      },
    }
  })
}

export const montarMastroDeSinais: MontarMovel = (c, cena) => montarMastro(c, cena, false)
