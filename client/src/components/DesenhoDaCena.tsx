import { SECRET_ITEM_ALPHA } from '../pixi/constants'
import { WALL_COLOR, WALL_INTERIOR_ALPHA } from '../pixi/drawWalls'
import { theme } from '../theme'
import type { ArtToken, SceneArt } from './sceneOverviewArt'

/** Ficha "Oculta no editor": o mesmo fantasma do editor (`HIDDEN_TOKEN_GHOST_ALPHA`, tokensRenderer.ts). */
const GHOST_TOKEN_OPACITY = 0.3
/**
 * Contorno do disco da ficha: o CLARO das bolinhas da lista de Cenas e do
 * painel Grupo (`.lb-cenas__pessoa`), e não o preto do editor. Na miniatura a
 * ficha tem 10 px, e a cor dela pode ser escura sobre chão escuro; e o preto
 * misturado a uma ficha laranja na borda dá pixels vermelho-escuros, que se
 * leem como o chão de outra cena.
 */
const TOKEN_OUTLINE = theme.color.parchmentFaint
const WALL_STROKE = `#${WALL_COLOR.toString(16).padStart(6, '0')}`

/**
 * O miolo do SVG da cena, em px de mundo: o chão, as salas, as paredes, as portas e as fichas. Quem chama põe o `<svg>` e
 * o que mais houver por cima: a miniatura da Visão geral (`SceneOverview.tsx`) e a prévia do tamanho do mapa
 * (`foraDoMapa/PreviaDoTamanho.tsx`) desenham a mesma cena.
 */
export function DesenhoDaCena({ art, semNomes = false }: { art: SceneArt; semNomes?: boolean }) {
  const fundo = art.mapRect ?? art.frame
  return (
    <>
      <rect x={fundo.x} y={fundo.y} width={fundo.width} height={fundo.height} fill={art.background} />
      {art.floor.map((shape) => (
        <path key={shape.key} d={shape.d} fill={shape.color} fillRule="evenodd" />
      ))}
      {art.floorEdge && <path d={art.floorEdge.d} fill="none" stroke={art.floorEdge.color} strokeWidth={1} vectorEffect="non-scaling-stroke" />}
      {art.lines.map((line) => (
        <path
          key={line.key}
          d={line.d}
          fill="none"
          stroke={line.color}
          // Pontilhado não se lê a 200 px: vira o mesmo fio, mais apagado.
          strokeOpacity={line.dotted ? 0.55 : 1}
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {art.markers.map((marker) => (
        <path key={marker.key} d={marker.d} fill={marker.color} />
      ))}
      {art.regions.map((region) => (
        <path
          key={region.key}
          d={region.d}
          fill={region.filled ? region.color : 'none'}
          fillRule="evenodd"
          stroke={region.filled ? undefined : region.color}
          strokeWidth={region.filled ? undefined : 1}
          vectorEffect={region.filled ? undefined : 'non-scaling-stroke'}
          opacity={region.faded ? SECRET_ITEM_ALPHA : undefined}
        />
      ))}
      {art.walls.map((walls) => (
        <path
          key={walls.key}
          d={walls.d}
          fill="none"
          stroke={WALL_STROKE}
          strokeOpacity={walls.interior ? WALL_INTERIOR_ALPHA : 1}
          strokeLinecap="round"
          strokeWidth={walls.width ?? 1}
          vectorEffect={walls.width === null ? 'non-scaling-stroke' : undefined}
        />
      ))}
      {art.doors.map((doors) =>
        doors.filled ? (
          <path key={doors.key} d={doors.d} fill={doors.color} />
        ) : (
          <path key={doors.key} d={doors.d} fill="none" stroke={doors.color} strokeWidth={1} vectorEffect="non-scaling-stroke" />
        ),
      )}
      <DiscosDasFichas tokens={art.tokens} semNomes={semNomes} />
    </>
  )
}

/** As fichas da cena em disco, em px de mundo: no desenho chapado e por cima da miniatura nova. */
export function DiscosDasFichas({ tokens, semNomes }: { tokens: readonly ArtToken[]; semNomes: boolean }) {
  return (
    <>
      {tokens.map((token) => (
        <circle
          key={token.id}
          cx={token.cx}
          cy={token.cy}
          r={token.r}
          fill={token.color}
          stroke={TOKEN_OUTLINE}
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
          opacity={token.ghost ? GHOST_TOKEN_OPACITY : undefined}
        >
          {!semNomes && <title>{token.name}</title>}
        </circle>
      ))}
    </>
  )
}
