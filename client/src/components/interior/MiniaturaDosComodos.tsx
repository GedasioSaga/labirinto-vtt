import { memo, type CSSProperties } from 'react'
import { chaoDoModelo, type DesenhoDosComodos } from './desenhoDosComodos'
import type { PecaDaMiniatura } from './desenhoDaMiniatura'

interface Props {
  desenho: DesenhoDosComodos
  moveis: readonly PecaDaMiniatura[]
  /** O modelo escolhido de cada cômodo, na ordem do desenho: dá o tom do chão. */
  modelos: readonly (string | null)[]
  /** O cômodo da linha com o mouse ou o foco. */
  aceso: string | null
}

/** Os móveis do mapa: à parte, para o mouse que passa pelas linhas não redesenhar centenas de peças. */
const Moveis = memo(function Moveis({ moveis }: { moveis: readonly PecaDaMiniatura[] }) {
  return (
    <g>
      {moveis.map((p) => (
        <g key={p.id} className="lb-miniatura__peca" data-tom={p.tom} data-chao={p.chao ? '' : undefined} transform={`translate(${p.x} ${p.y}) rotate(${p.giro})`}>
          <rect x={-p.largura / 2} y={-p.altura / 2} width={p.largura} height={p.altura} rx={Math.min(p.largura, p.altura) * 0.12} />
          {p.glifo.length > 0 && <path d={p.glifo} />}
        </g>
      ))}
    </g>
  )
})

/**
 * A CASA COM OS CÔMODOS NUMERADOS (27/12/2026): o número da linha é o do cômodo no desenho, e a linha com o mouse ou o
 * foco acende o dela. As paredes, as portas e os móveis são os do mapa agora. Decorativa para o leitor de tela: a linha já
 * diz o número, o tamanho e o palpite.
 */
export function MiniaturaDosComodos({ desenho, moveis, modelos, aceso }: Props) {
  const { caixa } = desenho
  const proporcao: CSSProperties = { aspectRatio: `${caixa.largura} / ${caixa.altura}` }
  const oAceso = desenho.comodos.find((c) => c.id === aceso)
  return (
    <span className="lb-interior__quadro lb-comodos__quadro" style={proporcao}>
      <svg className="lb-miniatura" data-modo="planta" viewBox={`${caixa.x} ${caixa.y} ${caixa.largura} ${caixa.altura}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
        {desenho.comodos.map((c, i) => (
          <path key={c.id} className="lb-miniatura__comodo" data-chao={chaoDoModelo(modelos[i] ?? null)} fillRule="evenodd" d={c.caminho} />
        ))}
        <Moveis moveis={moveis} />
        <path className="lb-miniatura__paredes" d={desenho.paredes} />
        {desenho.portasAbertas.length > 0 && <path className="lb-miniatura__porta-de-dentro" data-aberta="" d={desenho.portasAbertas} />}
        {desenho.portasFechadas.length > 0 && <path className="lb-miniatura__porta-de-dentro" d={desenho.portasFechadas} />}
        {desenho.portasSecretas.length > 0 && <path className="lb-miniatura__porta-de-dentro lb-comodos__secreta" d={desenho.portasSecretas} />}
        {oAceso !== undefined && <path className="lb-comodos__aceso" fillRule="evenodd" d={oAceso.caminho} />}
        {desenho.comodos.map((c, i) => (
          <g key={c.id} className="lb-comodos__numero" data-aceso={c.id === aceso ? '' : undefined} transform={`translate(${c.x} ${c.y})`}>
            <circle r={c.raio} />
            <text fontSize={c.raio * 1.25} dy="0.35em">
              {i + 1}
            </text>
          </g>
        ))}
      </svg>
    </span>
  )
}
