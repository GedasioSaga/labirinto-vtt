import { useDeferredValue, useMemo } from 'react'
import { planoDoArquipelago } from '../../regras/cidade/pronta/plantaArquipelago'
import { ILHAS_DE_FABRICA } from '../../regras/cidade/mar/escolhas'
import { casasDoBotao, sementeDaProxima, useObraDaCidade } from '../../stores/cidade/obra'

/** Quinas de cada ilha no desenho pequeno: mais do que isto não se vê. */
const QUINAS = 36

const caminho = (p: readonly (readonly [number, number])[]): string => `M${p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`

/** A PLANTA DAS ILHAS (P46): o que a próxima cidade pronta vai ser, antes do clique. Acompanha as réguas sem prender a mão. */
export function PlantaDasIlhas() {
  const escolhas = useDeferredValue(useObraDaCidade((s) => s.escolhas))
  const semente = useObraDaCidade(sementeDaProxima)
  const sortearOutra = useObraDaCidade((s) => s.sortearOutra)
  const { ilhas = ILHAS_DE_FABRICA } = escolhas
  const plano = useMemo(() => planoDoArquipelago(casasDoBotao(escolhas, 'pronta'), escolhas, semente), [escolhas, semente])
  const { largura, altura, semCasa, ligas } = plano
  const comCasa = plano.ilhas.length - semCasa.size
  const encolheram = plano.encolhe < 1 ? ` Do tamanho pedido não cabem no maior mapa que existe: ${plano.ilhas.length === 1 ? 'ela nasce' : 'elas nascem'} com ${Math.round(plano.encolhe * 100)}% dele.` : ''
  const frase = `${plano.ilhas.length === 1 ? '1 ilha' : `${plano.ilhas.length} ilhas`}, ${comCasa === plano.ilhas.length ? 'todas com casas' : `${comCasa} com casas`}. O mapa pede ${Math.ceil(largura)} × ${Math.ceil(altura)} quadrados.${encolheram}`
  return (
    <figure className="lb-cidade-planta">
      <svg viewBox={`0 0 ${largura} ${altura}`} role="img" aria-label={`Planta da próxima cidade pronta: ${frase}`}>
        <g className={`lb-cidade-planta__ligas lb-cidade-planta__ligas--${ilhas.ligacao}`}>
          {ligas.map(([de, para]) => <line key={`${de.k}-${para.k}`} x1={de.x} y1={de.y} x2={para.x} y2={para.y} />)}
        </g>
        {plano.ilhas.map((ilha) => (
          <g key={ilha.k} className={semCasa.has(ilha.k) ? 'lb-cidade-planta__ilha lb-cidade-planta__ilha--vazia' : 'lb-cidade-planta__ilha'}>
            <path d={caminho(ilha.contorno(QUINAS))} />
            {ilha.aguas.map(({ p, raio }, i) => (raio === undefined
              ? <path key={i} className="lb-cidade-planta__agua" d={caminho(p)} />
              : <polyline key={i} className="lb-cidade-planta__canal" points={p.map(([x, y]) => `${x},${y}`).join(' ')} strokeWidth={raio * 2} />))}
          </g>
        ))}
      </svg>
      <figcaption className="lb-field__hint lb-field__hint--fixa">{frase}</figcaption>
      <button type="button" className="lb-btn lb-btn--block" onClick={sortearOutra}>Sortear outra planta</button>
    </figure>
  )
}
