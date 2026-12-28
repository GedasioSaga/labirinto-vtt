import { aguaDoFundo, marDeEspera } from '../lib/agua/areiaDoFundo'
import { SEM_ENTORNO } from '../lib/agua/entorno'
import type { Agua, MapData } from '../types/map'
import type { LadoDeFora } from '../types/mapa/vista'
import { criarAguaDoMapa, type AguaDoMapa } from './aguaDoMapa'

/** O que a areia do fundo lê do mapa: a do mestre (`ladoDeFora.areia`) ou o pedaço que a jogadora recebeu (`areiaDoFundo`). */
type MapaDaAreia = Pick<MapData, 'id' | 'width' | 'height' | 'grid'> & Partial<Pick<MapData, 'ladoDeFora' | 'areiaDoFundo'>>

/**
 * A AREIA NO MAR DO FUNDO DA CENA, desenhada (28/12/2026): a mesma água do mapa (`aguaDoMapa.ts`), que aqui pinta só a areia
 * e o raso em volta dela. O mar é o do fundo (`fundoDaCena.ts`), logo abaixo. Mora embaixo de todo o Chão, cortada ao mapa,
 * nas faixas `areiaDoFundo` do mestre e da jogadora.
 */
export interface AreiaDoFundoNoMapa {
  readonly agua: AguaDoMapa
  /**
   * A areia deste mapa. A mesma não refaz nada, então dá para chamar a cada quadro. `aVista`: o térreo, com a camada Chão à
   * vista. `pincelNaMao`: sem areia nenhuma ainda, a água já fica pronta para a prévia do primeiro traço.
   */
  mostrar: (map: MapaDaAreia, como: { aVista: boolean; pincelNaMao?: boolean }) => void
  /** A última cena mostrada tem areia (ou o pincel à espera dela). */
  mostrando: () => boolean
}

export function criarAreiaDoFundoNoMapa(dep: Omit<Parameters<typeof criarAguaDoMapa>[0], 'soABeira' | 'comCopiaParada' | 'aquecerCedo'>): AreiaDoFundoNoMapa {
  const agua = criarAguaDoMapa({ ...dep, soABeira: true })
  agua.camada.label = 'areia-do-fundo'
  let lida: { areia: Agua | LadoDeFora | null; cena: string; grid: number; largura: number; altura: number } | null = null
  return {
    agua,
    mostrando: () => lida !== null && lida.areia !== null,
    mostrar(map, { aVista, pincelNaMao = false }) {
      const areia = aVista ? aguaDoFundo(map) : null
      // Sem areia e com o pincel na mão, o fundo diz qual mar de espera montar (e faz as vezes dele na conta do que mudou).
      const espera = aVista && areia === null && pincelNaMao ? (map.ladoDeFora ?? null) : null
      const nova = { areia: areia ?? espera, cena: map.id, grid: map.grid, largura: map.width * map.grid, altura: map.height * map.grid }
      if (lida !== null && lida.areia === nova.areia && lida.cena === nova.cena && lida.grid === nova.grid && lida.largura === nova.largura && lida.altura === nova.altura) return
      const nuncaTeve = lida === null || lida.areia === null
      lida = nova
      const mar = areia ?? (espera === null ? null : marDeEspera(espera, map.grid))
      if (mar === null && nuncaTeve) return
      agua.atualizar({ cena: `${map.id}|fundo`, aguas: mar === null ? [] : [mar], grid: map.grid, entorno: { ...SEM_ENTORNO, mapa: { largura: nova.largura, altura: nova.altura } } })
    },
  }
}
