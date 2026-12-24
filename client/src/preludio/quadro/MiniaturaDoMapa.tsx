import { useEffect, useState } from 'react'
import { loadMapFromDisk } from '../../lib/mapFileIO'
import type { FloorPiece, MapData } from '../../types/map'
import { useCatalogoDaMesa } from '../mesa/catalogo'
import { urlDaMidia, useRaizDaMidia } from '../midia'

/**
 * A miniatura do mapa que nasceu de uma moldura: a planta em traço (salas, chão
 * e paredes), com a imagem de fundo que veio da própria moldura. É o que basta
 * para reconhecer o mapa no quadro; o desenho de verdade é o do editor. Decorativa.
 */

const LADO = 100
const LINHAS_DA_GRADE = 4

type Tracos = Pick<MapData, 'width' | 'height' | 'grid' | 'floor' | 'regions' | 'walls'>

/** As últimas plantas lidas, por mapa: voltar ao quadro não relê o disco para desenhar o mesmo. */
const lidos = new Map<string, Tracos>()

function useTracos(chave: string): Tracos | null {
  const caminho = useCatalogoDaMesa(({ mapas }) => (mapas?.t === 'lido' ? (mapas.valor.get(chave)?.caminho ?? null) : null))
  const [tracos, setTracos] = useState<Tracos | null>(() => lidos.get(chave) ?? null)
  useEffect(() => {
    if (caminho === null) return
    let vivo = true
    loadMapFromDisk(caminho).then(
      (mapa) => {
        lidos.set(chave, mapa)
        if (vivo) setTracos(mapa)
      },
      // Sem a planta fica o papel em branco: quem diz que o mapa não abre é o selo.
      () => undefined,
    )
    return () => {
      vivo = false
    }
  }, [caminho, chave])
  return tracos
}

function Chao({ peca }: { peca: FloorPiece }) {
  const { shape } = peca
  const giro = peca.rotation === undefined || !('cx' in shape) ? undefined : `rotate(${peca.rotation} ${shape.cx} ${shape.cy})`
  if (shape.kind === 'rect') return <rect x={shape.cx - shape.w / 2} y={shape.cy - shape.h / 2} width={shape.w} height={shape.h} transform={giro} />
  if (shape.kind === 'ellipse') return <ellipse cx={shape.cx} cy={shape.cy} rx={shape.rx} ry={shape.ry} transform={giro} />
  if (shape.kind === 'polygon') return <circle cx={shape.cx} cy={shape.cy} r={shape.radius} />
  return null
}

/** O mapa ainda sem desenho mostra a grade: um quadrado escuro pareceria imagem que não carregou. */
function grade(largura: number, altura: number): string {
  const passo = altura / LINHAS_DA_GRADE
  const deitadas = Array.from({ length: LINHAS_DA_GRADE - 1 }, (_, i) => `M0 ${(i + 1) * passo}H${largura}`)
  const emPe = Array.from({ length: Math.ceil(largura / passo) - 1 }, (_, i) => `M${(i + 1) * passo} 0V${altura}`)
  return [...deitadas, ...emPe].join('')
}

export function MiniaturaDoMapa({ chave, fundo }: { chave: string; fundo: string | undefined }) {
  const tracos = useTracos(chave)
  const raiz = useRaizDaMidia()
  const imagem = raiz === null ? null : urlDaMidia(raiz, fundo)
  const largura = tracos === null ? LADO * 1.5 : tracos.width * tracos.grid
  const altura = tracos === null ? LADO : tracos.height * tracos.grid
  const emBranco = imagem === null && tracos !== null && tracos.floor.length + tracos.regions.length + tracos.walls.length === 0
  return (
    <svg className="pr-mapa-mini" viewBox={`0 0 ${largura} ${altura}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {imagem !== null && <image href={imagem} width={largura} height={altura} preserveAspectRatio="none" />}
      {emBranco && <path className="pr-mapa-mini__grade" d={grade(largura, altura)} />}
      <g className="pr-mapa-mini__chao">
        {tracos?.floor.map((peca) => (peca.op === 'add' ? <Chao key={peca.id} peca={peca} /> : null))}
        {tracos?.regions.map((sala) => <polygon key={sala.id} points={sala.points.map(({ x, y }) => `${x},${y}`).join(' ')} />)}
      </g>
      <g className="pr-mapa-mini__paredes">{tracos?.walls.map((parede) => <line key={parede.id} x1={parede.x1} y1={parede.y1} x2={parede.x2} y2={parede.y2} />)}</g>
    </svg>
  )
}
