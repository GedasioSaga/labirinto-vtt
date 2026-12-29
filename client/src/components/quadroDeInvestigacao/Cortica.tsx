import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { alfineteNaCortica, giroDoPapel } from '../../regras/quadro/estado'
import { LADO_DA_CORTICA } from '../../regras/quadro/leitura'
import type { CartaoNaVista, CoisaNaVista, FioNaVista } from '../../regras/quadro/vista'
import { ImagemOuIniciais, IniciaisDoNome } from '../FichaPecas'
import { EyeOffIcon } from '../icons'
import { nomeDaCoisa, rotuloDaCoisa } from './nomes'
import { useArrastoNaCortica } from './useArrastoNaCortica'
import './cortica.css'

/**
 * A CORTIÇA (29/12/2026): a mesma para o mestre e para a jogadora. Desenha o que recebe, já escolhido por `vistaDoQuadro`. O papel
 * pende do alfinete, e o barbante vai de alfinete a alfinete com a barriga do peso dele. O que entra depois de aberta cai e prende;
 * quem pediu menos movimento só o vê aparecer (`cortica.css`).
 */

/** O barbante é desenhado nesta caixa, da mesma proporção da cortiça. */
const LARGURA = 1600
const ALTURA = 900
const BARRIGA_MIN = 8
const BARRIGA_MAX = 52
/** Quanto o barbante cede por comprimento. Pouco: mais que isto e ele desce do alfinete por cima do que está escrito no papel. */
const PESO = 0.042
/** O passo do Alt com a seta. */
const PASSO_DO_TECLADO = 20

const PASSOS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-PASSO_DO_TECLADO, 0],
  ArrowRight: [PASSO_DO_TECLADO, 0],
  ArrowUp: [0, -PASSO_DO_TECLADO],
  ArrowDown: [0, PASSO_DO_TECLADO],
}

/** O que só a cortiça do mestre tem. */
export interface CorticaDoMestre {
  escondidas: ReadonlySet<string>
  escolhida: string | null
  /** A próxima coisa tocada é a outra ponta do barbante. */
  ligando: boolean
  aoMover: (id: string, x: number, y: number) => void
}

export interface CorticaProps {
  coisas: readonly CoisaNaVista[]
  fios: readonly FioNaVista[]
  rotulo: string
  /** O retrato do cartão, pronto para o `src`; `null` = as iniciais. */
  retratoDe: (cartao: CartaoNaVista) => string | null
  aoTocar?: (id: string) => void
  /** O que dizer com a cortiça vazia. */
  vazio: string
  mestre?: CorticaDoMestre
}

interface Ponto {
  x: number
  y: number
}

const porCento = (valor: number): string => `${(valor / LADO_DA_CORTICA) * 100}%`

function Conteudo({ coisa, retratoDe }: { coisa: CoisaNaVista; retratoDe: CorticaProps['retratoDe'] }): ReactNode {
  if (coisa.tipo === 'foto') {
    return (
      <>
        <span className="qi-papel__imagem">
          <ImagemOuIniciais imagem={coisa.imagem} nome={coisa.legenda ?? 'Foto'} />
        </span>
        {coisa.legenda !== undefined && <span className="qi-papel__legenda">{coisa.legenda}</span>}
      </>
    )
  }
  if (coisa.tipo === 'bilhete') {
    return (
      <>
        <span className="qi-papel__texto">{coisa.texto}</span>
        {coisa.de !== undefined && <span className="qi-papel__de">{coisa.de}</span>}
      </>
    )
  }
  const retrato = retratoDe(coisa)
  return (
    <>
      <span className="qi-papel__retrato">{retrato === null ? <IniciaisDoNome nome={coisa.nome} /> : <img src={retrato} alt="" draggable={false} />}</span>
      <span className="qi-papel__nome">{coisa.nome}</span>
    </>
  )
}

function Barbante({ de, para, solto }: { de: Ponto; para: Ponto; solto: boolean }) {
  const [x1, y1, x2, y2] = [(de.x / LADO_DA_CORTICA) * LARGURA, (de.y / LADO_DA_CORTICA) * ALTURA, (para.x / LADO_DA_CORTICA) * LARGURA, (para.y / LADO_DA_CORTICA) * ALTURA]
  const meio = meioDoFio(de, para)
  // O ponto de controle fica ao dobro da barriga: é onde a curva quadrática passa pelo meio pedido.
  const caminho = `M${x1} ${y1}Q${meio.x} ${meio.y + meio.barriga} ${x2} ${y2}`
  return (
    <g className="qi-fio" data-solto={solto || undefined}>
      <path className="qi-fio__sombra" d={caminho} pathLength={1} />
      <path className="qi-fio__linha" d={caminho} pathLength={1} />
      <path className="qi-fio__trama" d={caminho} />
    </g>
  )
}

/** O meio do barbante, na caixa do desenho: já com a barriga. */
function meioDoFio(de: Ponto, para: Ponto): Ponto & { barriga: number } {
  const [dx, dy] = [((para.x - de.x) / LADO_DA_CORTICA) * LARGURA, ((para.y - de.y) / LADO_DA_CORTICA) * ALTURA]
  const barriga = Math.min(BARRIGA_MAX, BARRIGA_MIN + Math.hypot(dx, dy) * PESO)
  return { x: ((de.x + para.x) / 2 / LADO_DA_CORTICA) * LARGURA, y: ((de.y + para.y) / 2 / LADO_DA_CORTICA) * ALTURA + barriga, barriga }
}

/** "Ligada a: Ana (devia dinheiro), a foto do cais". */
function ligacoesDe(id: string, coisas: readonly CoisaNaVista[], fios: readonly FioNaVista[]): string {
  const outras = fios.flatMap(({ de, para, palavra }) => {
    const outra = de === id ? para : para === id ? de : null
    const coisa = coisas.find((uma) => uma.id === outra)
    return coisa === undefined ? [] : [palavra === undefined ? nomeDaCoisa(coisa) : `${nomeDaCoisa(coisa)} (${palavra})`]
  })
  return outras.length === 0 ? '' : `. Barbante até: ${outras.join(', ')}`
}

export function Cortica({ coisas, fios, rotulo, retratoDe, aoTocar, vazio, mestre }: CorticaProps) {
  const cortica = useRef<HTMLDivElement>(null)
  // O que já estava preso ao abrir não cai: só o que chega depois (`@starting-style` em `cortica.css`).
  const [pronta, setPronta] = useState(false)
  useEffect(() => setPronta(true), [])
  const arrasto = useArrastoNaCortica(cortica, mestre?.aoMover)
  const { arrastada } = arrasto

  const lugares = new Map(coisas.map((coisa) => [coisa.id, arrastada?.id === coisa.id ? { x: arrastada.x, y: arrastada.y } : alfineteNaCortica(coisa)]))
  const escondida = (id: string): boolean => mestre?.escondidas.has(id) === true
  const ligados = fios.flatMap((fio) => {
    const [de, para] = [lugares.get(fio.de), lugares.get(fio.para)]
    return de === undefined || para === undefined ? [] : [{ fio, de, para, solto: escondida(fio.de) || escondida(fio.para) }]
  })

  const teclar = (evento: KeyboardEvent<HTMLButtonElement>, coisa: CoisaNaVista): void => {
    if (evento.key === 'Escape' && arrasto.desistir()) {
      evento.preventDefault()
      evento.stopPropagation()
      return
    }
    const passo = evento.altKey ? PASSOS[evento.key] : undefined
    if (mestre === undefined || passo === undefined) return
    evento.preventDefault()
    const de = alfineteNaCortica(coisa)
    const { x, y } = alfineteNaCortica({ x: de.x + passo[0], y: de.y + passo[1] })
    mestre.aoMover(coisa.id, x, y)
  }

  return (
    <div className="qi-moldura">
      <div ref={cortica} className="qi-cortica" role="group" aria-label={rotulo} data-pronta={pronta || undefined} data-ligando={mestre?.ligando || undefined}>
        {coisas.map((coisa) => {
          const lugar = lugares.get(coisa.id) ?? coisa
          const oculta = escondida(coisa.id)
          return (
            <button
              key={coisa.id}
              type="button"
              className={`qi-papel qi-papel--${coisa.tipo}`}
              style={{ left: porCento(lugar.x), top: porCento(lugar.y), rotate: `${giroDoPapel(coisa.id)}deg` }}
              data-dela={(coisa.tipo === 'bilhete' && coisa.de !== undefined) || undefined}
              data-escondida={oculta || undefined}
              data-arrastando={arrastada?.id === coisa.id || undefined}
              aria-pressed={mestre === undefined ? undefined : mestre.escolhida === coisa.id}
              aria-label={`${rotuloDaCoisa(coisa)}${oculta ? ', escondida' : ''}${ligacoesDe(coisa.id, coisas, fios)}`}
              onClick={() => {
                if (!arrasto.foiArrasto()) aoTocar?.(coisa.id)
              }}
              onKeyDown={(evento) => teclar(evento, coisa)}
              onPointerDown={(evento) => arrasto.apertar(evento, coisa)}
              onPointerMove={arrasto.mover}
              onPointerUp={arrasto.soltar}
              onPointerCancel={arrasto.largar}
            >
              <Conteudo coisa={coisa} retratoDe={retratoDe} />
              {oculta && (
                <span className="qi-papel__oculto">
                  <EyeOffIcon size={14} />
                </span>
              )}
            </button>
          )
        })}
        <svg className="qi-fios" viewBox={`0 0 ${LARGURA} ${ALTURA}`} preserveAspectRatio="none" aria-hidden="true">
          {ligados.map(({ fio, de, para, solto }) => (
            <Barbante key={fio.id} de={de} para={para} solto={solto} />
          ))}
        </svg>
        {coisas.map((coisa) => {
          const lugar = lugares.get(coisa.id) ?? coisa
          return <span key={coisa.id} className={`qi-alfinete qi-alfinete--${coisa.tipo}`} style={{ left: porCento(lugar.x), top: porCento(lugar.y) }} data-escondida={escondida(coisa.id) || undefined} aria-hidden="true" />
        })}
        {ligados.map(({ fio, de, para, solto }) => {
          if (fio.palavra === undefined) return null
          const meio = meioDoFio(de, para)
          return (
            <span key={fio.id} className="qi-palavra" style={{ left: `${(meio.x / LARGURA) * 100}%`, top: `${(meio.y / ALTURA) * 100}%` }} data-escondida={solto || undefined} aria-hidden="true">
              {fio.palavra}
            </span>
          )
        })}
        {coisas.length === 0 && <p className="qi-vazio">{vazio}</p>}
      </div>
    </div>
  )
}
