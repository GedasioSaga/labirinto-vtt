import { useState } from 'react'
import type { IlhaDaTela } from '../../regras/cidade/mar/ilhas/noMapa'
import type { RefazerIlha } from '../../regras/cidade/mar/ilhas/gestosDasIlhas'
import { FORMAS_DE_UMA_ILHA, O_QUE_HA_NA_ILHA, RAIO_DA_ILHA } from '../../regras/cidade/mar/escolhas'
import { fazerNaCidade, type ComoFazer } from '../../stores/cidade/fazerACidade'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import { ApagarNoFim, Cabeca, contarCasas } from './Cabeca'
import { Escolha } from './Escolha'
import { Regua } from './Regua'
import './ilha.css'

/** Quanto cada seta leva a ilha, em quadrados do mapa. */
const PASSO = 4
const SETAS = [
  { nome: 'Para a esquerda', u: -1, v: 0, traco: 'M19 12H5m6-6-6 6 6 6' },
  { nome: 'Para cima', u: 0, v: -1, traco: 'M12 19V5m-6 6 6-6 6 6' },
  { nome: 'Para baixo', u: 0, v: 1, traco: 'M12 5v14m6-6-6 6-6-6' },
  { nome: 'Para a direita', u: 1, v: 0, traco: 'M5 12h14m-6-6 6 6-6 6' },
] as const // as const: cada seta com o rumo exato
const VOLTA_EM_GRAUS = [-180, 180] as const // as const: o menor e o maior

const quadrados = (v: number): string => `${Math.round(v)} quadrados`
const graus = (v: number): string => (Math.abs(v) === 1 ? `${v} grau` : `${v} graus`)
/** O giro guardado, em radianos, no lugar dele na régua. */
const emGraus = (giro: number): number => Math.round((Math.atan2(Math.sin(giro), Math.cos(giro)) * 180) / Math.PI)

/** O cartão da ilha escolhida: levar, girar, mudar o tamanho, a forma e o que há nela. As outras ilhas não se mexem. `doClique` = o bairro debaixo do clique. */
export function CartaoDaIlha({ ilha: { em, medida, casas, bairros, tem }, doClique }: { readonly ilha: IlhaDaTela; readonly doClique?: number }) {
  const escolher = useFerramentaDoBairro((s) => s.escolher)
  const passo = useMapStore((s) => (PASSO * s.map.grid) / (s.map.cidade?.grade ?? s.map.grid))
  const onda = { x: medida.x, y: medida.y }
  const [recusas, setRecusas] = useState(0)
  /** A ilha que não girou ou não coube: a régua volta ao que ela é. */
  const naRegua = (juntar: string): ComoFazer => {
    const { aguas } = useMapStore.getState().map
    return { juntar, aoAcabar: () => { if (useMapStore.getState().map.aguas === aguas) setRecusas((n) => n + 1) } }
  }
  const refazer = (muda: RefazerIlha['muda'], juntar?: string): void => fazerNaCidade({ tipo: 'refazerIlha', em, muda }, juntar === undefined ? { onda } : naRegua(juntar))
  const chave = String(medida.k)
  // Com dois bairros na ilha e o clique fora deles, não se sabe de qual ele fala.
  const bairro = bairros.find((b) => b === doClique) ?? (bairros.length === 1 ? bairros[0] : undefined)
  return (
    <>
      <Cabeca titulo="Ilha">{casas === 0 ? 'Sem casa' : contarCasas(casas)}</Cabeca>
      {bairro !== undefined && <button type="button" className="lb-btn lb-btn--block" onClick={() => escolher({ tipo: 'bairro', id: bairro })}>Mexer no bairro daqui</button>}
      <Regua key={`tamanho-${chave}`} id="lb-ilha-tamanho" rotulo="Tamanho" limites={RAIO_DA_ILHA} passo={1} dizer={quadrados} valor={Math.round(medida.r)} recusas={recusas} aoMudar={(r, juntar) => refazer({ r }, juntar)} />
      <Regua key={`giro-${chave}`} id="lb-ilha-giro" rotulo="Giro" limites={VOLTA_EM_GRAUS} passo={5} dizer={graus} valor={emGraus(medida.giro)} recusas={recusas} aoMudar={(v, juntar) => fazerNaCidade({ tipo: 'moverIlha', em, giroAte: (v * Math.PI) / 180 }, naRegua(juntar))} />
      <Escolha rotulo="Forma" opcoes={FORMAS_DE_UMA_ILHA} valor={medida.forma} aoEscolher={(forma) => refazer({ forma })} />
      <Escolha rotulo="O que há nela" opcoes={O_QUE_HA_NA_ILHA} valor={tem} aoEscolher={(oQue) => refazer({ tem: oQue })} />
      <p className="lb-field__hint lb-field__hint--fixa">Mudar o tamanho, a forma ou o que há nela refaz só esta ilha.</p>
      <div className="lb-field">
        <p className="lb-label lb-cidade-titulo">Levar para outro lugar</p>
        <div className="lb-ilha-setas" role="group" aria-label="Levar para outro lugar">
          {SETAS.map(({ nome, u, v, traco }) => (
            <button key={nome} type="button" className="lb-btn" aria-label={nome} title={nome} onClick={() => fazerNaCidade({ tipo: 'moverIlha', em, dx: u * passo, dy: v * passo }, { onda })}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={traco} /></svg>
            </button>
          ))}
        </div>
        <p className="lb-field__hint lb-field__hint--fixa">Ou arraste a alça redonda no meio dela. Vai tudo junto, e as pontes se esticam.</p>
      </div>
      <ApagarNoFim onClick={() => fazerNaCidade({ tipo: 'apagarIlha', em })}>Apagar a ilha</ApagarNoFim>
    </>
  )
}
