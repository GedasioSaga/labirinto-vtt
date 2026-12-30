import { memo, useEffect, useMemo, useState } from 'react'
import { chaoDaPrevia } from '../../lib/foraDoMapa/chaoDaPrevia'
import { corDaImportada } from '../../lib/foraDoMapa/corDaImportada'
import type { PecaDeFora, TamanhoDoMapa } from '../../lib/foraDoMapa/fora'
import type { MapData, TexturaImportada } from '../../types/map'
import { DesenhoDaCena } from '../DesenhoDaCena'
import { arteDaCena } from '../SceneOverview'
import type { ArtFrame, SceneArt } from '../sceneOverviewArt'
import './foraDoMapa.css'

/** Respiro em volta do desenho, em parte do lado maior: a linha da borda não encosta na moldura. */
const RESPIRO = 0.03

/** O desenho da cena não muda enquanto o mestre digita o tamanho: só as bordas por cima. */
const CenaParada = memo(DesenhoDaCena)

const retangulo = ({ width, height }: TamanhoDoMapa, grid: number): string => `M0 0H${width * grid}V${height * grid}H0Z`

/** O quadro que cabe a cena, a borda de hoje e a nova. */
function quadroDaPrevia(cena: ArtFrame | null, hoje: TamanhoDoMapa, novo: TamanhoDoMapa, grid: number): string {
  const minX = Math.min(0, cena?.x ?? 0)
  const minY = Math.min(0, cena?.y ?? 0)
  const largura = Math.max(hoje.width * grid, novo.width * grid, cena === null ? 0 : cena.x + cena.width) - minX
  const altura = Math.max(hoje.height * grid, novo.height * grid, cena === null ? 0 : cena.y + cena.height) - minY
  const respiro = Math.max(largura, altura) * RESPIRO
  return `${minX - respiro} ${minY - respiro} ${largura + respiro * 2} ${altura + respiro * 2}`
}

/** Um ponto por peça, todos num traço só: mil móveis fora não viram mil elementos na página. */
function pontos(pecas: readonly PecaDeFora[]): string {
  return pecas.map(({ caixa }) => `M${(caixa.minX + caixa.maxX) / 2} ${(caixa.minY + caixa.maxY) / 2}h0`).join('')
}

/** Traço em duas camadas, uma escura e uma clara: a borda se lê em chão escuro e em chão claro. */
function Borda({ d, nova = false }: { d: string; nova?: boolean }) {
  return (
    <>
      <path d={d} className="lb-previa-do-tamanho__sombra" />
      <path d={d} className={nova ? 'lb-previa-do-tamanho__nova' : 'lb-previa-do-tamanho__hoje'} />
    </>
  )
}

/** A miniatura da cena com o chão na cor do material e da textura, por cima das salas e embaixo das paredes. */
function arteDaPrevia(mapa: MapData, piso: number, importadas: ReadonlyMap<string, string>): SceneArt | null {
  const art = arteDaCena(mapa, piso)
  if (art === null) return null
  const chao = chaoDaPrevia(mapa, piso, importadas).map(({ d, color }) => ({ key: `chao-${color}`, d, color, filled: true, faded: false }))
  return chao.length === 0 ? art : { ...art, regions: [...art.regions, ...chao] }
}

const SEM_CORES: ReadonlyMap<string, string> = new Map()

/** A cor de cada textura que o mestre importou, pelo id. Enquanto as imagens não são lidas, o chão delas fica na cor da miniatura. */
function useCoresDasImportadas(texturas: readonly TexturaImportada[] | undefined): ReadonlyMap<string, string> {
  const [cores, setCores] = useState(SEM_CORES)
  useEffect(() => {
    if (texturas === undefined) return
    let aberta = true
    const ler = async (): Promise<void> => {
      const lidas = await Promise.all(texturas.map(async (textura) => ({ id: textura.id, cor: await corDaImportada(textura) })))
      if (aberta) setCores(new Map(lidas.flatMap(({ id, cor }): [string, string][] => (cor === null ? [] : [[id, cor]]))))
    }
    // `corDaImportada` nunca rejeita: a imagem que não abre fica sem cor.
    void ler()
    return () => {
      aberta = false
    }
  }, [texturas])
  return cores
}

export interface PreviaDoTamanhoProps {
  mapa: MapData
  /** O piso que o editor mostra desta cena. */
  piso: number
  /** O tamanho digitado; igual ao de hoje, só a borda de hoje aparece. */
  novo: TamanhoDoMapa
  /** O que ficaria além da borda nova (`pecasDeFora(mapa, novo).fora`). */
  ficamFora: readonly PecaDeFora[]
}

/**
 * A BORDA NOVA ANTES DE APLICAR: a cena em miniatura com a borda de hoje, a do tamanho digitado e um ponto no que ficaria
 * fora. Mora na janela, e não por cima do mapa: a janela cobre o mapa, e a miniatura cabe o antes e o depois juntos.
 */
export function PreviaDoTamanho({ mapa, piso, novo, ficamFora }: PreviaDoTamanhoProps) {
  const importadas = useCoresDasImportadas(mapa.texturasImportadas)
  const cena = useMemo(() => arteDaPrevia(mapa, piso, importadas), [mapa, piso, importadas])
  const { grid } = mapa
  const mudou = novo.width !== mapa.width || novo.height !== mapa.height
  const hoje = retangulo(mapa, grid)
  const fica = retangulo({ width: Math.min(mapa.width, novo.width), height: Math.min(mapa.height, novo.height) }, grid)
  const doPiso = pontos(ficamFora.filter((peca) => peca.piso === piso))
  const nome = mudou ? `Prévia: a borda sai de ${mapa.width} × ${mapa.height} para ${novo.width} × ${novo.height} casas` : `Prévia: o mapa tem ${mapa.width} × ${mapa.height} casas`
  return (
    <figure className="lb-previa-do-tamanho">
      <svg viewBox={quadroDaPrevia(cena?.frame ?? null, mapa, novo, grid)} preserveAspectRatio="xMidYMid meet" role="img" aria-label={nome}>
        {cena !== null && <CenaParada art={cena} semNomes />}
        {mudou && <path d={`${hoje}${fica}`} fillRule="evenodd" className="lb-previa-do-tamanho__sai" />}
        <Borda d={hoje} />
        {mudou && <Borda d={retangulo(novo, grid)} nova />}
        {doPiso !== '' && (
          <>
            <path d={doPiso} className="lb-previa-do-tamanho__ponto-sombra" />
            <path d={doPiso} className="lb-previa-do-tamanho__ponto" />
          </>
        )}
      </svg>
      <figcaption className="lb-previa-do-tamanho__legenda">
        <span className="lb-previa-do-tamanho__chave" data-traco="hoje">
          Hoje
        </span>
        {mudou && (
          <span className="lb-previa-do-tamanho__chave" data-traco="nova">
            Depois de aplicar
          </span>
        )}
        {doPiso !== '' && (
          <span className="lb-previa-do-tamanho__chave" data-traco="ponto">
            Fora do mapa
          </span>
        )}
      </figcaption>
    </figure>
  )
}
