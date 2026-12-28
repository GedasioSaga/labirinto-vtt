import { useEffect, useState } from 'react'
import { convertFileSrc } from '@tauri-apps/api/core'
import { temPonteDoApp } from '../../lib/foraDoApp'
import { loadMapFromDisk } from '../../lib/mapFileIO'
import type { FloorPiece, MapData } from '../../types/map'
import { cenaDoLink, useCatalogoDaMesa } from '../mesa/catalogo'
import { urlDaMidia, useRaizDaMidia } from '../midia'

/**
 * A miniatura do mapa de uma moldura, na cena dela: a planta em traço (salas,
 * chão e paredes), com a imagem de fundo que veio da própria moldura, ou a que o
 * mapa já tinha. É o que basta para reconhecer o mapa no quadro; o desenho de
 * verdade é o do editor. Decorativa.
 */

const LADO = 100
const LINHAS_DA_GRADE = 4

type Tracos = Pick<MapData, 'width' | 'height' | 'grid' | 'floor' | 'regions' | 'walls' | 'background'>

/** As últimas plantas lidas, por cena de cada mapa: voltar ao quadro não relê o disco para desenhar o mesmo. */
const lidos = new Map<string, Tracos>()

function useTracos(chave: string, sceneId: string): Tracos | null {
  const caminho = useCatalogoDaMesa(({ mapas }) => {
    const mapa = mapas?.t === 'lido' ? mapas.valor.get(chave) : undefined
    return mapa === undefined ? null : (cenaDoLink(mapa.cenas, sceneId)?.arquivo ?? mapa.caminho)
  })
  const daCena = `${chave}\n${sceneId}`
  const [tracos, setTracos] = useState<Tracos | null>(() => lidos.get(daCena) ?? null)
  useEffect(() => {
    if (caminho === null) return
    let vivo = true
    loadMapFromDisk(caminho).then(
      (mapa) => {
        lidos.set(daCena, mapa)
        if (vivo) setTracos(mapa)
      },
      // Sem a planta fica o papel em branco: quem diz que o mapa não abre é o selo.
      () => undefined,
    )
    return () => {
      vivo = false
    }
  }, [caminho, daCena])
  return tracos
}

/** O endereço da imagem de fundo que o próprio mapa tem; `null` = não tem, ou a página está fora do app. */
function urlDoFundo(tracos: Tracos | null): string | null {
  if (tracos === null || tracos.background.type !== 'image' || tracos.background.src === '' || !temPonteDoApp()) return null
  return convertFileSrc(tracos.background.src)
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

export function MiniaturaDoMapa({ chave, sceneId, fundo }: { chave: string; sceneId: string; fundo: string | undefined }) {
  const tracos = useTracos(chave, sceneId)
  const raiz = useRaizDaMidia()
  /** O fundo do mapa que não abriu (o arquivo saiu do lugar, ou o app não o alcança): fica a planta. */
  const [semImagem, setSemImagem] = useState<string | null>(null)
  const daMoldura = raiz === null ? null : urlDaMidia(raiz, fundo)
  const doMapa = daMoldura === null ? urlDoFundo(tracos) : null
  const proprio = doMapa === semImagem ? null : doMapa
  const largura = tracos === null ? LADO * 1.5 : tracos.width * tracos.grid
  const altura = tracos === null ? LADO : tracos.height * tracos.grid
  const emBranco = daMoldura === null && proprio === null && tracos !== null && tracos.floor.length + tracos.regions.length + tracos.walls.length === 0
  return (
    <svg className="pr-mapa-mini" viewBox={`0 0 ${largura} ${altura}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {daMoldura !== null && <image href={daMoldura} width={largura} height={altura} preserveAspectRatio="none" />}
      {/* Sem medida: a imagem do mapa vale o tamanho do arquivo, como o editor a desenha. */}
      {proprio !== null && <image href={proprio} onError={() => setSemImagem(proprio)} />}
      {emBranco && <path className="pr-mapa-mini__grade" d={grade(largura, altura)} />}
      <g className="pr-mapa-mini__chao">
        {tracos?.floor.map((peca) => (peca.op === 'add' ? <Chao key={peca.id} peca={peca} /> : null))}
        {tracos?.regions.map((sala) => <polygon key={sala.id} points={sala.points.map(({ x, y }) => `${x},${y}`).join(' ')} />)}
      </g>
      <g className="pr-mapa-mini__paredes">{tracos?.walls.map((parede) => <line key={parede.id} x1={parede.x1} y1={parede.y1} x2={parede.x2} y2={parede.y2} />)}</g>
    </svg>
  )
}
