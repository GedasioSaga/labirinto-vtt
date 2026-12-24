import { memo } from 'react'
import type { DesenhoDaMiniatura, FaixaDaSala, PlantaDaSala, TracadoDaPlanta } from './desenhoDaMiniatura'
import * as P from './rotulosDaPlanta'
import * as R from './rotulosDoInterior'

interface Props {
  planta: PlantaDaSala
  /** O arranjo do modelo; `null` enquanto a fila ociosa não chegou nele (a planta já aparece). */
  desenho: DesenhoDaMiniatura | null
  faixa: FaixaDaSala | null
  /**
   * A PLANTA DA CASA (parte 5, P7a): o chão de cada cômodo, as paredes e as portas de dentro. Com ele a miniatura vira
   * a folha da planta (`data-modo="planta"`): chão claro pelo uso, paredes escuras, móveis apagados.
   */
  tracado?: TracadoDaPlanta | null
}

/**
 * A MINIATURA DO ARRANJO (interiores prontos, I3): a sala clicada, na forma dela, com o arranjo do modelo em
 * retângulos e glifos do catálogo. Sem Pixi: SVG puro, no `viewBox` da sala, que o cartão encaixa. O chão e as portas
 * aparecem na hora; as peças, quando o desenho chega (uma miniatura por quadro ocioso, `useMiniaturas.ts`).
 * Decorativa para o leitor de tela: o nome do modelo é o rótulo do cartão.
 *
 * Com o `tracado` (a planta da casa), a ordem é a da folha do P5: o chão dos cômodos, as paredes de dentro e as portas
 * por cima do chão e por baixo dos móveis, que vêm apagados para a parede mandar na leitura.
 *
 * `memo` (24/12/2026): são centenas de peças por cartão, e pôr uma planta na casa de 31x15 redesenhava as seis no mesmo
 * clique (53 ms dos 216 da tarefa). Quem chama passa as mesmas referências enquanto o desenho é o mesmo.
 */
export const MiniaturaDoArranjo = memo(function MiniaturaDoArranjo({ planta, desenho, faixa, tracado = null }: Props) {
  const { caixa } = planta
  return (
    <svg
      className="lb-miniatura"
      data-modo={tracado === null ? undefined : 'planta'}
      viewBox={`${caixa.x} ${caixa.y} ${caixa.largura} ${caixa.altura}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
    >
      <polygon className="lb-miniatura__chao" points={planta.chao} />
      {planta.subSalas.map((s, i) => (
        <polygon key={i} className="lb-miniatura__sub" points={s} />
      ))}
      {tracado !== null && (
        <g className="lb-miniatura__planta">
          {tracado.chaos.map((ch) => (
            <path key={ch.tom} className="lb-miniatura__comodo" data-chao={ch.tom} d={ch.caminho} />
          ))}
          <path className="lb-miniatura__paredes" d={tracado.paredes} />
          {tracado.portasAbertas.length > 0 && <path className="lb-miniatura__porta-de-dentro" data-aberta="" d={tracado.portasAbertas} />}
          {tracado.portasFechadas.length > 0 && <path className="lb-miniatura__porta-de-dentro" d={tracado.portasFechadas} />}
          {tracado.portao.length > 0 && <path className="lb-miniatura__porta-de-dentro" d={tracado.portao} />}
        </g>
      )}
      {/* As zonas da Casa inteira: o contorno tracejado de cada cômodo, por baixo da faixa e dos móveis. */}
      {desenho?.zonas?.map((z, i) => (
        <polygon key={`zona-${i}`} className="lb-miniatura__zona" points={z} />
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
})

interface PropsDaLegenda {
  planta: PlantaDaSala | null
  faixa: FaixaDaSala | null
  /** A legenda da planta da casa: a parede, as portas de dentro e os chãos (parte 5, P7a). */
  daPlanta?: boolean
}

/**
 * A LEGENDA DAS MARCAS da miniatura (volta 2 do conselho): o traço vermelho é a porta; o tracejado violeta, a secreta;
 * o verde, a passagem que nenhum móvel pisa. Só a marca que a sala tem aparece. Decorativa como a miniatura. Na planta
 * da casa ela ganha a parede, a porta aberta e a fechada e os chãos que mais contam (sala, quarto e banho, corredor).
 */
export function LegendaDaMiniatura({ planta, faixa, daPlanta = false }: PropsDaLegenda) {
  if (planta === null) return null
  if (daPlanta) return <LegendaDaPlanta />
  const porta = planta.portas.some((d) => !d.secreta)
  const secreta = planta.portas.some((d) => d.secreta)
  const passagem = faixa !== null && faixa.caminho.length > 0
  if (!porta && !secreta && !passagem) return null
  return (
    <p className="lb-interior__chaves" aria-hidden="true">
      {porta && <Chave marca="porta" texto={R.LEGENDA_DA_PORTA} />}
      {secreta && <Chave marca="secreta" texto={R.LEGENDA_DA_SECRETA} />}
      {passagem && <Chave marca="faixa" texto={R.LEGENDA_DA_FAIXA} />}
    </p>
  )
}

function LegendaDaPlanta() {
  return (
    <p className="lb-interior__chaves" aria-hidden="true">
      <Chave marca="parede" texto={P.LEGENDA_DA_PAREDE} />
      <Chave marca="aberta" texto={P.LEGENDA_DA_PORTA_ABERTA} />
      <Chave marca="fechada" texto={P.LEGENDA_DA_PORTA_FECHADA} />
      <Chave marca="sala" texto={P.LEGENDA_DA_SALA} />
      <Chave marca="privado" texto={P.LEGENDA_DO_QUARTO} />
      <Chave marca="circulacao" texto={P.LEGENDA_DO_CORREDOR} />
    </p>
  )
}

function Chave({ marca, texto }: { marca: string; texto: string }) {
  return (
    <span className="lb-interior__chave">
      <span className="lb-interior__marca" data-marca={marca} />
      {texto}
    </span>
  )
}
