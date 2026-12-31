/** A PLANTA DA CAPITAL (P57): leva o plano de `imperio/` à forma que a obra ergue. O canal é o mar da planta, com a beira de pedra. Pura. */
import type { EscolhasDaCidade } from '../../../types/mapa/cidade'
import { avisosDaCapital } from '../imperio/avisosDaCapital'
import { capitalDaSemente, porteNoMapa } from '../imperio/capital'
import { casasDaCapitalComum } from '../imperio/escolhas'
import { FABRICA_DO_IMPERIO, JEITO_DA_CLASSE, escolhasCompletas, paletaDaClasse } from '../imperio/estilos'
import { MEIO_CANAL, ladosDaCapital } from '../imperio/planoDaCapital'
import type { FormaDoMar } from '../mar/campo'
import type { BairroDaPlanta, PlantaDaCidade, RuaDaPlanta, Terreno } from './plano'

/** A quina só vira torre quando dobra mais do que isto, em graus: o muro redondo do Deserto não ganha uma por ponto. */
const QUINA_DO_MURO = 25

/** As casas da cheia, ou `null` na comum, que tem o tamanho que o mestre escolheu. */
const casasDaCheia = (casas: number, { imperio = FABRICA_DO_IMPERIO }: EscolhasDaCidade): number | null => (casas === casasDaCapitalComum(imperio) ? null : casas)

export function terrenoDaCapital(casas: number, escolhas: EscolhasDaCidade, semente: number): Terreno {
  const cheia = casasDaCheia(casas, escolhas)
  const E = escolhasCompletas(escolhas.imperio ?? FABRICA_DO_IMPERIO, cheia)
  return ladosDaCapital(semente, E, cheia === null ? null : porteNoMapa(cheia, E, semente))
}

export function plantaDaCapital(casas: number, escolhas: EscolhasDaCidade, semente: number, terreno: Terreno): PlantaDaCidade {
  const imperio = escolhas.imperio ?? FABRICA_DO_IMPERIO
  const cheia = casasDaCheia(casas, escolhas)
  const { plano, monumentos, aqueduto, bairros } = capitalDaSemente(semente, imperio, cheia, terreno)
  return {
    largura: plano.largura, altura: plano.altura, ruasGrandes: 4,
    ruas: plano.ruas.map(({ p, largura, chao }): RuaDaPlanta => ({ traco: p, largura, chao, ...(plano.canal === null ? {} : { travessia: 'pedra' }) })),
    bairros: bairros.map(({ classe, contorno }, k): BairroDaPlanta => ({
      contorno, classe, semente: semente * 31 + k, paleta: paletaDaClasse(imperio.estilo, classe), escolhas: { ...JEITO_DA_CLASSE[classe], campo: escolhas.campo },
    })),
    muralhas: plano.muros.map(({ p, largura, cadaTorre }) => ({ traco: [...p, p[0]], medidas: { largura, cadaTorre, quina: QUINA_DO_MURO } })),
    monumentos, aquedutos: aqueduto === null ? [] : [aqueduto],
    avisos: avisosDaCapital(imperio, cheia, monumentos.map((m) => m.tipo)),
    ...(plano.canal === null ? {} : { mar: { base: 'terra', deCais: true, marcos: [], formas: plano.canal.map((p): FormaDoMar => ({ faz: 'agua', p, raio: MEIO_CANAL, reta: true, beira: 'praia' })) } }),
    ...(cheia === null ? {} : { teto: cheia }),
  }
}
