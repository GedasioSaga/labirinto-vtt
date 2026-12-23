/**
 * O FORMATO 8 DO MAPA (22/12/2026): sombras, luz viva, bordas, coberturas, visual das fichas, golpes, imagem de fundo para
 * os jogadores, efeitos de condição, custo do terreno, a mesa de alquimia, o aviso de uso e os campos das peças. O app de antes leria o mapa e gravaria por
 * cima sem nada disso, sem aviso (e o "arrumar de novo" perderia as peças tiradas); com o 8 ele abre só para leitura.
 */
import { usaAvisoDeUso } from '../../regras/avisoDeUso'
import { usaMovimentoNovo } from '../../regras/movimento/leitura'
import type { MapData } from '../../types/map'
import { ehAnimacaoNova } from '../ritmoDaLuz'

export type MapaDoFormato8 = Pick<
  MapData,
  | 'sombras' | 'luzViva' | 'bordas' | 'coberturas' | 'visualDasFichas' | 'golpes' | 'fundoDoJogador' | 'efeitosNasFichas'
  | 'desafios' | 'movement' | 'tokens' | 'props' | 'walls' | 'lights' | 'regions' | 'carimbos' | 'avisosDeUso' | 'pins'
>

function usaCampoDaCena(map: MapaDoFormato8): boolean {
  const { sombras, luzViva, bordas, coberturas, visualDasFichas, golpes, fundoDoJogador } = map
  return [sombras, luzViva, bordas, coberturas, visualDasFichas, golpes, fundoDoJogador].some((campo) => campo !== undefined)
}

/** O mapa usa algum campo que o app do formato 7 perderia ao gravar? */
export function usaCampoDoFormato8(map: MapaDoFormato8): boolean {
  return (
    usaCampoDaCena(map) ||
    usaMovimentoNovo(map) ||
    usaAvisoDeUso(map) ||
    // O app de antes não conhece o jogo: leria o desafio da mesa como se não existisse.
    (map.desafios ?? []).some((d) => d.minigame.jogo === 'alquimia') ||
    map.tokens.some((t) => t.moldura !== undefined || t.areas !== undefined) ||
    map.props.some((p) => p.alturaDaSombra !== undefined || p.video !== undefined || p.emCima !== undefined || p.desgaste !== undefined || ehAnimacaoNova(p.brilho?.ritmo)) ||
    map.walls.some((w) => w.alturaDaSombra !== undefined || w.janelaDePerto !== undefined) ||
    map.lights.some((l) => l.forma !== undefined || ehAnimacaoNova(l.ritmo)) ||
    map.regions.some((r) => r.estadoDoInterior !== undefined) ||
    (map.carimbos ?? []).some((c) => c.alturaDaSombra !== undefined || c.copa !== undefined)
  )
}
