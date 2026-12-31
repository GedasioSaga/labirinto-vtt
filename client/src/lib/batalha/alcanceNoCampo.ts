import { aguaEVaoDoPasso, juntarAguaEVao } from '../../regras/movimento/aguaEVao'
import { casasAoAlcanceComCusto } from '../../regras/movimento/caminhoComCusto'
import { custoEntreCasas } from '../../regras/movimento/custo'
import { atravessaAAgua } from '../../regras/movimento/jeito'
import { paredesParaAndarDaFicha } from '../../regras/movimento/paredes'
import { chaveDosCascos, comOsCascos } from '../../regras/veiculo/casco'
import { mapaDeQuemDirige } from '../../regras/veiculo/naTela'
import { mapaEmQueElaAnda } from '../../regras/veiculo/noAr'
import { terrenoDaCena } from '../../regras/movimento/terreno'
import type { MapData } from '../../types/map'
import type { KnownArea } from '../knownPath'
import { casasAoAlcance, type Casa, type ParedeDoPasso } from './blocos'
import type { MuralhaDaZona } from './combate'
import { casaDoToken, mapaDoPassoDaFicha } from './movimentoEmBatalha'
import { casasDasMuralhas, paredesDaMuralha } from './zona'

/**
 * CAMPO DE BATALHA (19/11/2026): as casas ao alcance da ficha que tem a vez,
 * com as paredes do mapa que a tela tem (o mestre: todas; o jogador: as do
 * recorte dele, as mesmas da prévia do passo, `previaDoPasso.ts`). Grade
 * quadrada só (a batalha conta blocos no quadrado).
 *
 * L7 (MUR): `muralhas` são as Muralhas de pé (o mestre: as das zonas da cena;
 * o jogador: as que o host mandou), paredes como na prévia do passo e no host:
 * a casa de pedra fica fora, e o alcance dá a volta nela. A água que barra e o
 * poço da plataforma também (`regras/movimento/aguaEVao.ts`), como no passo.
 *
 * TERRENO CUSTA MAIS (22/12/2026, item 22): a água, o barranco e a área difícil comem a sobra, como no passo. A neve da atmosfera também
 * (`atmosferaNaTela.passo`): quem chama traz o mapa com ela resolvida, e ligá-la no meio da vez refaz as casas.
 * `conhecido` = o que o jogador já viu (o mestre não passa: conhece tudo).
 *
 * Montar o mapa dos blocos custa (todas as paredes do piso): o cálculo guarda
 * o último e só refaz quando as paredes, os objetos, a Muralha, o lugar da
 * ficha ou os blocos que sobram mudam. O arrasto de OUTRA ficha não refaz nada.
 */

/** Teto de blocos para o desenho: passo de mesa nenhum chega perto, e a busca fica pequena. */
export const BLOCOS_DO_ALCANCE_MAX = 40

export type CalculoDoAlcance = (map: MapData, tokenId: string | null, sobra: number | null, muralhas?: readonly MuralhaDaZona[], conhecido?: KnownArea) => readonly Casa[] | null

/** A Muralha na chave do cache pelo valor (as casas), não pela lista: o mestre tira uma lista nova das zonas a cada desenho. */
function chaveDaMuralha(casas: readonly Casa[]): string {
  return casas.map((casa) => `${casa.col},${casa.row}`).join(';')
}

export function criarCalculoDoAlcance(): CalculoDoAlcance {
  let chave: unknown[] | null = null
  let resultado: readonly Casa[] | null = null
  return (campo, tokenId, sobra, muralhas, conhecido) => {
    if (tokenId === null || sobra === null || sobra <= 0 || campo.gridShape !== 'square' || campo.grid <= 0) {
      chave = null
      resultado = null
      return null
    }
    // Quem dirige alcança pelo jeito do veículo: o bote passa pela água. Só a ficha muda, e o mapa segue o mesmo para o cálculo guardado.
    const ficha = mapaDeQuemDirige(campo, tokenId).tokens.find((token) => token.id === tokenId)
    if (ficha === undefined) return null
    // NO AR (30/12/2026): o alcance de quem dirige o que voa passa por cima de tudo.
    const map = mapaEmQueElaAnda(campo, ficha)
    const casa = casaDoToken({ x: ficha.x, y: ficha.y }, ficha.size, map.grid)
    const blocos = Math.min(BLOCOS_DO_ALCANCE_MAX, Math.floor(sobra))
    const casasDaMuralha = casasDasMuralhas(muralhas)
    const nova = [map.walls, map.floor, map.props, map.carimbos, map.aguas, map.plataformas, map.plataformasVistas, map.grid, map.width, map.height, tokenId, ficha.x, ficha.y, blocos, ficha.size, ficha.movimento, ficha.naPonte, map.alturas, map.alturasVistas, map.caraDasAlturas, map.cavernas, map.cavernaVista, map.cidade, map.movement, map.regions, map.barranco, map.abismos, map.abismoPintado, map.atmosferaNaTela?.passo, conhecido?.explored, conhecido?.vision, conhecido?.concealed, chaveDaMuralha(casasDaMuralha), chaveDosCascos(map, ficha)]
    if (chave !== null && nova.every((valor, i) => valor === chave?.[i])) return resultado
    chave = nova
    const doMapa = comOsCascos(paredesParaAndarDaFicha(map.walls, map, ficha), map, ficha)
    const paredes: readonly ParedeDoPasso[] = casasDaMuralha.length === 0 ? doMapa : [...doMapa, ...paredesDaMuralha(casasDaMuralha, map.grid)]
    const barrado = juntarAguaEVao(aguaEVaoDoPasso(map, ficha, { aguaEscondida: (agua) => atravessaAAgua(ficha, agua), ponteEscondida: () => false }).noHost)
    const mapa = mapaDoPassoDaFicha(paredes, barrado, { x: ficha.x, y: ficha.y, tamanho: ficha.size }, { grid: map.grid, colunas: map.width, linhas: map.height })
    const custo = custoEntreCasas(terrenoDaCena(map, ficha, conhecido), map.grid, ficha.size)
    resultado = (custo === undefined ? casasAoAlcance(mapa, casa, blocos) : casasAoAlcanceComCusto(mapa, casa, blocos, custo)).map((item) => item.casa)
    return resultado
  }
}
