import type { DesenhoDaMiniatura, FaixaDaSala, PlantaDaSala } from './desenhoDaMiniatura'

interface Props {
  planta: PlantaDaSala
  /** O arranjo do modelo; `null` enquanto a fila ociosa não chegou nele (a planta já aparece). */
  desenho: DesenhoDaMiniatura | null
  faixa: FaixaDaSala | null
}

/**
 * A MINIATURA DO ARRANJO (interiores prontos, I3): a sala clicada, na forma dela, com o arranjo do modelo em
 * retângulos e glifos do catálogo. Sem Pixi: SVG puro, no `viewBox` da sala, que o cartão encaixa. O chão e as portas
 * aparecem na hora; as peças, quando o desenho chega (uma miniatura por quadro ocioso, `useMiniaturas.ts`).
 * Decorativa para o leitor de tela: o nome do modelo é o rótulo do cartão.
 */
export function MiniaturaDoArranjo({ planta, desenho, faixa }: Props) {
  const { caixa } = planta
  return (
    <svg className="lb-miniatura" viewBox={`${caixa.x} ${caixa.y} ${caixa.largura} ${caixa.altura}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <polygon className="lb-miniatura__chao" points={planta.chao} />
      {planta.subSalas.map((s, i) => (
        <polygon key={i} className="lb-miniatura__sub" points={s} />
      ))}
      {faixa !== null && faixa.caminho.length > 0 && <path className="lb-miniatura__faixa" d={faixa.caminho} />}
      {desenho !== null && (
        <g className="lb-miniatura__pecas">
          {desenho.pecas.map((p) => (
            <g key={p.id} className="lb-miniatura__peca" data-tom={p.tom} data-chao={p.chao ? '' : undefined} transform={`translate(${p.x} ${p.y}) rotate(${p.giro})`}>
              <rect x={-p.largura / 2} y={-p.altura / 2} width={p.largura} height={p.altura} rx={Math.min(p.largura, p.altura) * 0.12} />
              {p.glifo.length > 0 && <path d={p.glifo} />}
            </g>
          ))}
        </g>
      )}
      <polygon className="lb-miniatura__parede" points={planta.chao} />
      {planta.portas.map((d, i) => (
        <line key={i} className="lb-miniatura__porta" data-secreta={d.secreta ? '' : undefined} x1={d.x1} y1={d.y1} x2={d.x2} y2={d.y2} />
      ))}
    </svg>
  )
}
