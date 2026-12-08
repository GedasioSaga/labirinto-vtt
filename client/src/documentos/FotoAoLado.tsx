import { useState, type CSSProperties } from 'react'
import type { ResolverDeImagem } from '../lib/midia'
import { sementeDoTexto, sorteio } from './resolver'
import type { FotoDoDocumento, LadoDaFoto } from './tipos'
import './FotoAoLado.css'

/**
 * A FOTO AO LADO de um documento (pedido do dono de 07/12/2026; protótipo
 * aprovado `docs/design/documentos-foto/prototipo.html`, `htmlFoto`): uma
 * fotografia antiga presa ao papel por um clipe, com a borda creme picotada,
 * grão, manchas e um canto vincado. O id do documento é a semente do giro, das
 * manchas e do canto: o mesmo documento sai igual a cada abertura, no mestre e
 * no jogador. Nada anima: a foto chega junto com o papel.
 *
 * Fica FORA do `article.papel` (irmã dele, dentro da `.folha`): o `clip-path`
 * do papel recortado a cortaria.
 */

const CAMINHO_DO_CLIPE = 'M7 12.5 L7 7 A5 5 0 0 1 17 7 L17 57 A7 7 0 0 1 3 57 L3 21'
/** O canto vincado: embaixo à direita, em cima à direita ou embaixo à esquerda. */
const DOBRAS = ['br', 'tr', 'bl'] as const
/** O giro, em graus: de 1,8 a 3,6, para o lado de fora do papel. */
const GIRO_MIN = 1.8
const GIRO_FAIXA = 1.8
const MANCHAS_AMARELAS = 3
const PINTAS_DE_MOFO = 5

/** O clipe de papel: a curva de cima atravessa a beira da foto; as pernas de trás ficam escondidas atrás dela. */
function Clipe() {
  return (
    <svg className="foto__clipe" viewBox="0 0 20 68" aria-hidden="true" focusable="false">
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={CAMINHO_DO_CLIPE} stroke="#55595d" strokeWidth="2.7" />
        <path d={CAMINHO_DO_CLIPE} stroke="#b9bdbd" strokeWidth="1.8" />
        <path d={CAMINHO_DO_CLIPE} stroke="#f2f4f2" strokeWidth=".6" opacity=".9" transform="translate(-.35 -.4)" />
      </g>
    </svg>
  )
}

/** As manchas: poucas, amareladas, e as pintinhas de mofo num canto, em lugares tirados da semente. */
function manchasDaFoto(proximo: () => number): string {
  const camadas: string[] = []
  for (let i = 0; i < MANCHAS_AMARELAS; i++) {
    const x = (8 + proximo() * 84).toFixed(0)
    const y = (6 + proximo() * 88).toFixed(0)
    const raio = 14 + proximo() * 26
    const forca = 0.1 + proximo() * 0.1
    camadas.push(`radial-gradient(circle at ${x}% ${y}%, rgba(150, 108, 46, ${forca.toFixed(2)}), rgba(150, 108, 46, ${(forca * 0.4).toFixed(2)}) ${(raio * 0.55).toFixed(1)}px, transparent ${raio.toFixed(0)}px)`)
  }
  const cx = proximo() < 0.5 ? 12 : 86
  const cy = proximo() < 0.5 ? 14 : 84
  for (let i = 0; i < PINTAS_DE_MOFO; i++) {
    camadas.push(`radial-gradient(circle at ${(cx + (proximo() - 0.5) * 18).toFixed(1)}% ${(cy + (proximo() - 0.5) * 18).toFixed(1)}%, rgba(120, 78, 30, .32), transparent ${(1.2 + proximo() * 1.6).toFixed(1)}px)`)
  }
  return camadas.join(', ')
}

/** O giro, o canto vincado e as manchas de um documento: a mesma semente dá sempre o mesmo desenho. */
function desenhoDaFoto(docId: string, lado: LadoDaFoto): { giro: number; dobra: (typeof DOBRAS)[number]; manchas: string } {
  const proximo = sorteio(sementeDoTexto(docId))
  const giro = (GIRO_MIN + proximo() * GIRO_FAIXA) * (lado === 'esquerda' ? -1 : 1)
  const dobra = DOBRAS[Math.floor(proximo() * DOBRAS.length)]
  return { giro, dobra, manchas: manchasDaFoto(proximo) }
}

export interface FotoAoLadoProps {
  foto: FotoDoDocumento
  /** O id do documento: a semente do giro, das manchas e do canto vincado. */
  docId: string
  resolver: ResolverDeImagem
  /** A miniatura da ficha do mestre: pequena, sem clipe nem legenda, só enfeite (o leitor de tela não a lê). */
  mini?: boolean
}

export function FotoAoLado({ foto, docId, resolver, mini = false }: FotoAoLadoProps) {
  const endereco = resolver(foto.imagem)
  // O endereço que falhou ao carregar: a foto some inteira, sem deixar a moldura vazia. Outro endereço tenta de novo.
  const [falhou, setFalhou] = useState<string | null>(null)
  if (endereco === null || falhou === endereco) return null
  const { giro, dobra, manchas } = desenhoDaFoto(docId, foto.lado)
  const legenda = mini ? '' : foto.legenda.trim()
  const estilo: CSSProperties & Record<'--giro', string> = { '--giro': `${giro.toFixed(2)}deg` }
  return (
    <figure className={`foto foto--${foto.cor} foto--dobra-${dobra}${mini ? ' foto--mini' : ''}`} style={estilo} aria-hidden={mini ? true : undefined}>
      <div className="foto__corpo">
        <div className="foto__papel">
          <span className="foto__fibra" aria-hidden="true" />
          <div className="foto__imagem">
            <img src={endereco} alt="Fotografia presa ao documento" draggable={false} onError={() => setFalhou(endereco)} />
            <span className="foto__tom" aria-hidden="true" />
            <span className="foto__grao" aria-hidden="true" />
          </div>
          {legenda !== '' && <figcaption className="foto__legenda">{legenda}</figcaption>}
          <span className="foto__manchas" aria-hidden="true" style={{ background: manchas }} />
        </div>
        {!mini && <Clipe />}
      </div>
    </figure>
  )
}
