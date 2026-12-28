import { useLayoutEffect, useRef, type JSX, type RefObject } from 'react'
import { duracaoDaFesta, valorContado } from '../../../regras/cassino/festa'
import type { TamanhoDaFesta } from '../../../regras/cassino/maquinas'
import { ChuvaDeFichas } from './ChuvaDeFichas'
import { ALTURA, LARGURA, type LugarDaFesta } from './corpos'
import { festejando, type FestaEmCena, type ForcasDaFesta } from './useFestaEmCena'

/**
 * A FESTA POR CIMA DA TELA: o clarão, o tremor, as fichas e o valor subindo. O que acende na máquina é dela (`Maquina.tsx`,
 * `cassino.css`). O prêmio pequeno só acende a linha; o grande escurece a sala, espera um instante, e então toma a tela inteira.
 * Um clarão no estouro e outro, mais fraco, quando o valor chega: nada pisca em seguida.
 */

const TITULO: Readonly<Partial<Record<TamanhoDaFesta, string>>> = { bom: 'Bom prêmio', otimo: 'Que sorte!', grande: 'Prêmio grande!' }
const CLARAO_MS = 900
const CLARAO: Readonly<Partial<Record<TamanhoDaFesta, { estouro: number; fecho: number }>>> = { otimo: { estouro: 0.3, fecho: 0 }, grande: { estouro: 1, fecho: 0.42 } }
/** Quantos pixels a tela anda, no pior instante. */
const TREMOR: Readonly<Partial<Record<TamanhoDaFesta, { estouro: number; fecho: number }>>> = { otimo: { estouro: 4, fecho: 0 }, grande: { estouro: 10, fecho: 5 } }
const TREMOR_MS = 680
/** Poucas idas e voltas, que morrem logo: com mais, as beiras claras do desenho piscariam mais de 3 vezes por segundo. */
const PASSOS_DO_TREMOR = 8
const PLACA_SAI_MS = 180
const numero = (n: number): string => n.toLocaleString('pt-BR')

/** A tela sacode e assenta: cada volta menor que a anterior. Cresce um fio, para a beira nunca mostrar o que está por baixo. */
function tremer(tela: HTMLElement, pixels: number): Animation {
  const cresce = 1 + (2.4 * pixels) / Math.min(tela.clientWidth, tela.clientHeight)
  const quadros = Array.from({ length: PASSOS_DO_TREMOR + 1 }, (_, i) => {
    const resta = Math.pow(1 - i / PASSOS_DO_TREMOR, 2.2)
    const [x, y] = [Math.sin(i * 2.6 + 0.9) * pixels * resta, Math.cos(i * 3.4) * pixels * 0.8 * resta]
    return { transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(Math.sin(i * 1.9) * 0.02 * pixels * resta).toFixed(3)}deg) scale(${(1 + (cresce - 1) * Math.min(1, resta * 2)).toFixed(4)})` }
  })
  return tela.animate(quadros, { duration: TREMOR_MS, easing: 'linear' })
}

interface FestaProps {
  medidas: LugarDaFesta
  festa: FestaEmCena
  premio: number
  /** O nome do item do Acervo que saiu junto. */
  item?: string
  /** No lugar de "Bom prêmio": no bingo a placa diz o que ela gritou. */
  titulo?: string
  forcas: ForcasDaFesta
  calmo: boolean
  raiz: RefObject<HTMLElement | null>
}

export function Festa({ medidas, festa, premio, item, titulo, forcas, calmo, raiz }: FestaProps): JSX.Element | null {
  const { tamanho, fase, vez } = festa
  const clarao = useRef<HTMLDivElement>(null)
  const estourou = useRef(0)
  useLayoutEffect(() => {
    if (!festejando(festa)) return
    // Sem contagem a festa já nasce no fecho: o estouro dela é o de sempre.
    const hora = estourou.current === vez ? 'fecho' : 'estouro'
    estourou.current = vez
    const [luz, treme] = [(CLARAO[tamanho]?.[hora] ?? 0) * forcas.clarao, (TREMOR[tamanho]?.[hora] ?? 0) * forcas.tremor]
    if (luz > 0) clarao.current?.animate([{ opacity: 0 }, { opacity: luz, offset: 0.075 }, { opacity: luz * 0.55, offset: 0.25 }, { opacity: 0 }], { duration: CLARAO_MS, easing: 'linear' })
    if (treme > 0 && raiz.current !== null) tremer(raiz.current, treme)
    // Cada fase estoura uma vez só: as forças são as da hora em que ela começou.
  }, [fase, vez]) // eslint-disable-line react-hooks/exhaustive-deps

  if (fase === 'segura') return null
  return (
    <>
      {forcas.fichas > 0 && TITULO[tamanho] !== undefined && (
        <ChuvaDeFichas key={vez} medidas={medidas} tamanho={tamanho} forca={forcas.fichas} contagemMs={festa.contagemMs} contando={fase === 'contando'} some={fase === 'some'} calmo={calmo} raiz={raiz} />
      )}
      <div className="cas-clarao" ref={clarao} aria-hidden="true" />
      {festejando(festa) && TITULO[tamanho] !== undefined && (
        <div className="cas-frente" aria-hidden="true">
          <div>
            <Placa key={vez} medidas={medidas} festa={festa} premio={premio} calmo={calmo} {...(item === undefined ? {} : { item })} {...(titulo === undefined ? {} : { titulo })} />
          </div>
        </div>
      )}
    </>
  )
}

/** O valor, grande: sobe com o som, dá um salto quando chega, e sai com a festa. Quem ganhou de graça lê só o título. */
function Placa({ medidas, festa, premio, item, titulo, calmo }: Pick<FestaProps, 'medidas' | 'festa' | 'premio' | 'item' | 'titulo' | 'calmo'>): JSX.Element {
  const { tamanho, fase, contagemMs } = festa
  const placa = useRef<HTMLDivElement>(null)
  const valor = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const no = valor.current
    const saiDepois = (): Animation | undefined => placa.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: PLACA_SAI_MS, delay: duracaoDaFesta(tamanho, 0) - PLACA_SAI_MS, fill: 'forwards' })
    if (no === null) {
      const saida = fase === 'fecho' ? saiDepois() : undefined
      return () => saida?.cancel()
    }
    if (fase === 'contando') {
      let comeco = 0
      no.textContent = '+0'
      let quadro = requestAnimationFrame(function passo(agora) {
        if (comeco === 0) comeco = agora
        const s = Math.min(1, (agora - comeco) / contagemMs)
        no.textContent = `+${numero(valorContado(premio, s))}`
        no.style.transform = `scale(${(0.72 + 0.28 * s).toFixed(3)})`
        if (s < 1) quadro = requestAnimationFrame(passo)
      })
      return () => cancelAnimationFrame(quadro)
    }
    no.textContent = `+${numero(premio)}`
    no.style.transform = 'none'
    if (!calmo) no.animate([{ transform: 'scale(1)' }, { transform: `scale(${tamanho === 'grande' ? 1.2 : 1.1})`, offset: 0.28 }, { transform: 'scale(1)' }], { duration: 460, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
    const saida = saiDepois()
    return () => saida?.cancel()
  }, [calmo, contagemMs, fase, premio, tamanho])
  // Sobre o meio dos rolos, que não é o meio do desenho. O prêmio menor não os tapa: a placa dele fica na bandeja, de onde as fichas saem.
  const { vidro, bandeja } = medidas
  return (
    <div className={`cas-placa ${tamanho}`} ref={placa} style={{ left: `${((vidro.x + vidro.w / 2) / LARGURA) * 100}%`, ...(tamanho === 'bom' ? { top: `${(bandeja.y / ALTURA) * 100}%` } : {}) }}>
      <strong>{titulo ?? TITULO[tamanho]}</strong>
      {premio > 0 && <span className="cas-placa__valor" ref={valor} />}
      {premio > 0 && <span className="cas-placa__fichas">{premio === 1 ? 'ficha' : 'fichas'}{item !== undefined && ` e ${item} na mochila`}</span>}
    </div>
  )
}
