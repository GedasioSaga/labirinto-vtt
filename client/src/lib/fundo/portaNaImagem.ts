/**
 * A PORTA SECRETA QUE A IMAGEM AINDA MOSTRA (23/12/2026, item 27): o que a ficha da porta conta ao mestre. A conta é a mesma
 * que tapa a porta para a jogadora (`paredesTapadas.ts`), então a promessa e a tela dela não divergem. Com a imagem aberta, conta
 * também a folha desenhada para fora da faixa (`folhaNaImagem.ts`). Pura.
 */
import type { DoorState, MapData } from '../../types/map'
import { fundoQueVaiAoJogador } from '../fundoDoJogador'
import { mapaDoPiso } from '../pisos'
import type { CopiaPequena } from './aparencia'
import { ladosComAFolhaAVista } from './folhaNaImagem'
import { paredesTapadas } from './paredesTapadas'
import { gradeDeQuartos } from './quartosDeCasa'

/** Em quantos lados da parede os jogadores ainda veem esta porta secreta na imagem do mapa. Sem a `copia`, só pela planta. */
export function ladosComAPortaNaImagem(map: MapData, porta: DoorState, copia: CopiaPequena | null = null): 0 | 1 | 2 {
  if (porta.secret !== true || fundoQueVaiAoJogador(map) === null) return 0
  // A imagem é do térreo: a porta de outro piso não está nela.
  const terreo = mapaDoPiso(map, 0)
  const parede = terreo.walls.find((w) => w.door === porta)
  if (parede === undefined) return 0
  const { aMostra, portas } = paredesTapadas(terreo)
  const tapada = portas.get(parede.id)
  const semParede = aMostra.get(parede.id) ?? 0
  const lados = copia === null || tapada === undefined ? semParede : semParede + ladosComAFolhaAVista(copia, map.grid, gradeDeQuartos(terreo).colunas, tapada)
  return lados === 0 ? 0 : lados === 1 ? 1 : 2
}
