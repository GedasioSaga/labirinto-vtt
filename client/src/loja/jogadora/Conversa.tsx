import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { movimentoReduzido } from '../../lib/movimento'
import type { Fala } from '../../regras/loja/pechincha'
import type { NegocioParaEla } from '../../regras/loja/vista'
import { Moedas } from '../Icone'
import { animar } from '../palco/pecas'

/** A régua: até metade da etiqueta para comprar, até dois terços a mais para vender. */
export const daRegua = (n: NegocioParaEla): { de: number; ate: number } => (n.lado === 'compra' ? { de: Math.max(1, Math.floor(n.etiqueta * 0.5)), ate: n.etiqueta } : { de: n.etiqueta, ate: Math.max(n.etiqueta + 2, Math.ceil(n.etiqueta * 1.7)) })
/** A primeira oferta que a régua mostra. */
export const ofertaDePartida = (n: NegocioParaEla, bolsa: number): number => (n.lado === 'compra' ? Math.min(bolsa, Math.max(1, Math.round(n.etiqueta * 0.85))) : Math.round(n.etiqueta * 1.15))
export function cabeNaRegua(n: NegocioParaEla, valor: number, bolsa: number): number {
  const { de, ate } = daRegua(n)
  return Math.max(Math.min(de, n.lado === 'compra' ? bolsa : de), Math.min(n.lado === 'compra' ? Math.min(ate, bolsa) : ate, Math.round(valor)))
}

const FALAS: readonly { fala: Fala; nome: string; dica: string }[] = [
  { fala: 'elogio', nome: 'Elogiar o trabalho', dica: 'Loja orgulhosa ou de bom coração amolece.' },
  { fala: 'defeito', nome: 'Apontar o defeito', dica: 'Só vale se você olhou de perto e achou.' },
  { fala: 'lote', nome: 'Levar mais de um', dica: 'Duas ou mais na bandeja.' },
  { fala: 'blefe', nome: 'Ameaçar ir embora', dica: 'Cedo demais, a loja não acredita.' },
]

interface PropsDaRegua {
  negocio: NegocioParaEla
  oferta: number
  bolsa: number
  aoMexer: (valor: number) => void
  aoOferecer: () => void
}
function legenda(n: NegocioParaEla, oferta: number, bolsa: number): string {
  if (n.lado === 'compra' && oferta === bolsa) return 'tudo o que você tem'
  const d = Math.round((Math.abs(n.etiqueta - oferta) / n.etiqueta) * 100)
  return d === 0 ? 'o preço da loja' : n.lado === 'compra' ? `${d}% a menos` : `${d}% a mais`
}
export function ReguaDela({ negocio: n, oferta, bolsa, aoMexer, aoOferecer }: PropsDaRegua) {
  const regua = useRef<HTMLDivElement>(null)
  const pedidoDeAntes = useRef(n.pedido)
  const { de, ate } = daRegua(n)
  const em = (x: number): string => `${((Math.max(de, Math.min(ate, x)) - de) / Math.max(1, ate - de)) * 100}%`
  // A marca da loja desliza do preço de antes até o de agora: é o que mostra quem cedeu.
  useLayoutEffect(() => {
    const [no, antes] = [regua.current, pedidoDeAntes.current]
    pedidoDeAntes.current = n.pedido
    if (no === null || antes === n.pedido || movimentoReduzido()) return
    const anda = [{ transform: `translateX(${((antes - n.pedido) / Math.max(1, ate - de)) * no.clientWidth}px)` }, { transform: 'none' }]
    const jeito = { duration: 280, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' }
    const daLoja = no.querySelector('.regua__loja')
    if (daLoja !== null) animar(daLoja, anda, jeito)
    animar(no, anda, { ...jeito, pseudoElement: '::after' })
  }, [n.pedido, de, ate])
  // A roda do mouse anda de um em um, sem rolar a página (o ouvinte do React não pode impedir isso).
  const mexer = useRef(aoMexer)
  useEffect(() => {
    mexer.current = aoMexer
  })
  useEffect(() => {
    const campo = regua.current?.querySelector('input')
    if (campo == null) return
    campo.focus({ preventScroll: true })
    const roda = (e: WheelEvent): void => {
      e.preventDefault()
      mexer.current(Number(campo.value) + (e.deltaY < 0 ? 1 : -1))
    }
    campo.addEventListener('wheel', roda, { passive: false })
    return () => campo.removeEventListener('wheel', roda)
  }, [])
  // `as`: o tipo do React não conhece variáveis de CSS; são só as duas marcas da régua, sempre em texto.
  const marcas = { '--dela': em(oferta), '--loja': em(n.pedido) } as CSSProperties
  return (
    <div className="regua" ref={regua} style={marcas}>
      <div className="regua__loja"><span>{n.pensando ? 'a loja está pensando' : n.lado === 'compra' ? 'a loja pede' : 'a loja paga'}</span><b>{n.pedido}</b></div>
      <div className="regua__trilho">{n.marcas.slice(0, -1).map((x, i) => <i key={i} className="regua__risco" data-de={x.de === 'ela' ? 'dela' : 'loja'} style={{ left: em(x.valor) }} />)}</div>
      <input type="range" min={de} max={ate} step={1} value={oferta} disabled={n.pensando} aria-label="Quanto você oferece" aria-valuetext={`${oferta} moedas, ${legenda(n, oferta, bolsa)}`} onChange={(e) => aoMexer(Number(e.currentTarget.value))} onKeyDown={(e) => {
        if (e.key !== 'Enter') return
        e.preventDefault()
        aoOferecer()
      }} />
      <div className="regua__dela"><b>{oferta}</b><span>{legenda(n, oferta, bolsa)}</span></div>
      <div className="regua__pontas"><span>{de}</span><span>{ate}</span></div>
    </div>
  )
}

export function DesfechoDela({ negocio: n }: { negocio: NegocioParaEla }) {
  const ganho = Math.abs(n.etiqueta - (n.valor ?? n.etiqueta))
  const compra = n.lado === 'compra'
  return (
    <div className="desfecho" data-fim={n.fim} role="status">
      <strong>{n.fim === 'aceito' ? `Fechado por ${n.valor ?? n.pedido}` : n.fim === 'perdeu' ? 'A conversa acabou' : 'Ficou no preço da etiqueta'}</strong>
      <span>{n.fim === 'aceito' ? (ganho === 0 ? 'No preço da loja.' : compra ? `Você poupou ${ganho}.` : `Você ganhou ${ganho} a mais.`) : n.fim === 'perdeu' ? (compra ? 'Hoje a loja não vende isto para você.' : 'Hoje a loja não compra isto de você.') : ''}</span>
    </div>
  )
}

interface PropsDasFalas {
  negocio: NegocioParaEla
  oferta: number
  bolsa: number
  conversa: boolean
  esperando: boolean
  aoOferecer: () => void
  aoAceitar: () => void
  aoDizer: (fala: Fala) => void
  aoTestar: () => void
  aoLargar: () => void
}
export function FazeresDaConversa({ negocio: n, oferta, bolsa, conversa, esperando, aoOferecer, aoAceitar, aoDizer, aoTestar, aoLargar }: PropsDasFalas) {
  if (n.fim !== null) return null
  const preso = n.pensando || esperando
  const falas = conversa ? FALAS.filter(({ fala }) => (fala === 'blefe' || !n.usou.includes(fala)) && !(fala === 'defeito' && n.defeito === null && n.lado === 'venda')) : []
  return (
    <>
      <button type="button" className="bt bt--forte bt--alto" disabled={preso} onClick={aoOferecer}>Oferecer <Moedas valor={oferta} /></button>
      <button type="button" className="bt bt--alto" disabled={preso || (n.lado === 'compra' && n.pedido > bolsa)} onClick={aoAceitar}>Aceitar {n.pedido}</button>
      <div className="ditos">
        {n.testar !== undefined && <button type="button" className="dito" disabled={preso} title="Uma vez por conversa. O dado rola na mesa." onClick={aoTestar}>Testar {n.testar}</button>}
        {falas.map(({ fala, nome, dica }) => (
          <button key={fala} type="button" className="dito" disabled={preso} title={fala === 'defeito' && n.defeito !== null ? n.defeito : dica} onClick={() => aoDizer(fala)}>{nome}{fala === 'defeito' && n.defeito !== null && <i className="dito__ponto" title="Você achou um defeito" />}</button>
        ))}
      </div>
      <button type="button" className="bt bt--leve" data-k="largar" onClick={aoLargar}>Deixar no preço da etiqueta</button>
    </>
  )
}
