import type { ComponentType } from 'react'
import type { DrawingTool } from '../types/tools'
import type { ToolClusterId } from './labels'
import {
  BrushIcon,
  CircleIcon,
  ConcealZoneIcon,
  CurveIcon,
  CursorIcon,
  DoorIcon,
  EllipseIcon,
  EraserIcon,
  FloorIcon,
  LightIcon,
  LineIcon,
  MeasureIcon,
  NeblinaIcon,
  AguaIcon,
  PocaIcon,
  GasIcon,
  PerigoIcon,
  ObjetosIcon,
  ConstrucaoIcon,
  PathIcon,
  PenhascoIcon,
  BarrancoIcon,
  AbismoIcon,
  TrilhosIcon,
  TexturasIcon,
  CarimbosIcon,
  PinIcon,
  PolygonIcon,
  PropIcon,
  RectIcon,
  RegionIcon,
  RegularPolygonIcon,
  RevealBrushIcon,
  RoomCircleIcon,
  RoomFreeIcon,
  RoomIcon,
  StairIcon,
  TextIcon,
  TokenIcon,
  WallIcon,
  ZonaIcon,
  BairroIcon,
  CavernaIcon,
  RelevoIcon,
} from './icons'

/**
 * O ícone de cada ferramenta, o mesmo desenho na barra (Toolbar), nas opções
 * do cantinho de variantes e na medalha da ficha da ferramenta (página Ficha
 * do livro do mestre): quem arma a Sala Circular vê o mesmo círculo nos três.
 *
 * Partial, não Record<DrawingTool, ...>: assim uma futura extensão de
 * DrawingTool não força entrada aqui antes do ícone existir. Exceção: toda
 * ferramenta de um botão que agrupa (`TOOL_CLUSTERS`) precisa de ícone, porque
 * o botão mostra a forma na mão e some sem ele (`Toolbar.test.tsx`).
 */
export const TOOL_ICONS: Partial<Record<DrawingTool, ComponentType<{ size?: number }>>> = {
  select: CursorIcon,
  wall: WallIcon,
  door: DoorIcon,
  light: LightIcon,
  region: RegionIcon,
  zona: ZonaIcon,
  bairro: BairroIcon,
  construtor: BairroIcon,
  caverna: CavernaIcon,
  relevo: RelevoIcon,
  room: RoomIcon,
  roomCircle: RoomCircleIcon,
  roomPolygon: RegularPolygonIcon,
  roomFree: RoomFreeIcon,
  floor: FloorIcon,
  path: PathIcon,
  stair: StairIcon,
  token: TokenIcon,
  prop: PropIcon,
  brush: BrushIcon,
  line: LineIcon,
  circle: CircleIcon,
  ellipse: EllipseIcon,
  rect: RectIcon,
  polygon: PolygonIcon,
  curve: CurveIcon,
  text: TextIcon,
  measure: MeasureIcon,
  eraser: EraserIcon,
  concealZone: ConcealZoneIcon,
  revealBrush: RevealBrushIcon,
  penhasco: PenhascoIcon,
  barranco: BarrancoIcon,
  abismo: AbismoIcon,
  trilhos: TrilhosIcon,
  texturas: TexturasIcon,
  neblina: NeblinaIcon,
  agua: AguaIcon,
  poca: PocaIcon,
  gas: GasIcon,
  carimbos: CarimbosIcon,
  pin: PinIcon,
  mobilia: ObjetosIcon,
  construcao: ConstrucaoIcon,
}

/**
 * O ícone próprio de um botão que agrupa ferramentas. Sem entrada, o botão mostra a forma que o clique arma (D5);
 * o Perigo mostra sempre o aviso (pedido do dono de 15/12/2026), e a forma escolhida vai no balão e no menu.
 */
export const CLUSTER_ICONS: Partial<Record<ToolClusterId, ComponentType<{ size?: number }>>> = {
  perigo: PerigoIcon,
}
