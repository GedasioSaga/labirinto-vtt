/**
 * O LEILÃO na tela dela, por cima da loja ou do mapa: a peça sozinha na luz, uma plaquinha para cada um que deu lance e a vela que diz quanto
 * falta para o martelo. Ela só manda o lance; o preço, quem está na frente e o fim vêm da mesa. O desenho é o do protótipo aprovado.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ResolverDeImagem } from '../../lib/midia'
import { lerGuardado } from '../../lib/movimento'
import type { LeilaoParaEla } from '../../tipos/rede'
import { FotoDaCoisa } from '../FotoDaCoisa'
import { Icone, Moedas } from '../Icone'
import '../loja.css'
import '../casa.css'
import { SEM_SOM, usePalco } from '../usePalco'

/** Onde cada plaquinha fica, na régua do palco. A do meio é de quem chegou por último. */
const LUGARES_DAS_PLAQUINHAS = [510, 680, 850]
const SOBE = [5, 10, 25] as const // as const: três passos fixos de botão, não uma lista que cresce
const TIQUE_MS = 100
/** Que parte da vela resta quando a loja canta "dou-lhe uma" e "dou-lhe duas". */
const CANTA: readonly [number, number] = [0.5, 0.25]
const LANCES_LIDOS = 4
const SEM_PRATELEIRA = { chave: 'leilao', fazer: () => null }

export interface PropsDoLeilao {
  pinId: string
  leilao: LeilaoParaEla
  /** Quando `leilao.falta` foi contado, no relógio desta página (`performance.now`). */
  chegouEm: number
  recusa?: { n: number; texto: string }
  resolver: ResolverDeImagem
  /** `false` = sem ligação, o lance não saiu. */
  aoLance: (valor: number) => boolean
  aoRecolher: () => void
  aoAcabar: () => void
}

/** Quem deu lance, na ordem em que apareceu, com o maior de cada um. Os três últimos cabem na tela. */
function plaquinhasDe({ lances }: Pick<LeilaoParaEla, 'lances'>): { nome: string; valor: number; naFrente: boolean }[] {
  const maiores = new Map<string, number>()
  for (const { nome, valor } of lances) maiores.set(nome, valor)
  const naFrente = lances.at(-1)?.nome
  return [...maiores].slice(-LUGARES_DAS_PLAQUINHAS.length).map(([nome, valor]) => ({ nome, valor, naFrente: nome === naFrente }))
}
export function comoEsta({ lances, meu, fim }: Pick<LeilaoParaEla, 'lances' | 'meu' | 'fim'>): string {
  const quem = lances.at(-1)?.nome
  if (fim === 'voce') return 'É seu!'
  if (fim === 'outro') return `Levou: ${quem ?? 'outra pessoa'}`
  if (fim === 'ninguem') return 'Ninguém levou.'
  return quem === undefined ? 'preço de saída' : meu ? 'o seu lance está na frente' : `de ${quem}`
}

export function TelaDoLeilao({ pinId, leilao, chegouEm, recusa, resolver, aoLance, aoRecolher, aoAcabar }: PropsDoLeilao) {
  const host = useRef<HTMLDivElement>(null)
  const [mudo] = useState(() => lerGuardado(SEM_SOM) === '1')
  const { palco, versao } = usePalco(host, { tela: 'jogadora', resolver, pinId: `${pinId}|leilao`, mudo })
  const { id, peca, minimo, lances, meu, bolsa, falta, silencio, fim, pausa = false, disputa = false } = leilao
  const [escolhido, setEscolhido] = useState<number | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [semLigacao, setSemLigacao] = useState(false)
  const [cantou, setCantou] = useState(0)
  const proximo = Math.max(minimo, escolhido ?? minimo)
  const preco = lances.at(-1)?.valor ?? minimo
  const acabou = fim !== undefined

  useEffect(() => {
    setEnviando(false)
    setEscolhido(null)
  }, [lances.length, preco, fim, recusa?.n])

  useLayoutEffect(() => {
    if (palco === null) return
    Object.assign(palco.cena.dataset, { modo: 'lance', lista: 'false', animo: 'calma' })
    palco.vitrine.mostrar({ prateleiras: [], porPagina: 1, soComVarias: true, pecas: [], convite: SEM_PRATELEIRA })
    palco.vestir('leilao', undefined)
  }, [palco, versao])

  // A vela desce com o tempo que falta. Só o "dou-lhe" passa pelo React: o resto é um risco no palco dez vezes por segundo.
  useEffect(() => {
    if (palco === null) return
    const mostrar = (): void => {
      const resta = pausa ? falta : Math.max(0, falta - (performance.now() - chegouEm))
      const parte = acabou || silencio <= 0 ? 0 : resta / silencio
      palco.acender(!acabou, parte)
      setCantou(acabou || lances.length === 0 ? 0 : parte < CANTA[1] ? 2 : parte < CANTA[0] ? 1 : 0)
    }
    mostrar()
    if (acabou || pausa) return
    const tique = window.setInterval(mostrar, TIQUE_MS)
    return () => window.clearInterval(tique)
  }, [palco, versao, falta, silencio, chegouEm, pausa, acabou, lances.length])

  useEffect(() => {
    if (palco === null) return
    if (fim === undefined) return palco.carimbar(null)
    palco.som.tocar('martelo')
    palco.carimbar(fim === 'ninguem' ? 'Sem lance' : 'Vendido', fim === 'ninguem' ? 'ruim' : 'bom')
  }, [palco, fim])
  const lancesOuvidos = useRef(lances.length)
  useEffect(() => {
    if (preco > 0 && lances.length !== lancesOuvidos.current) palco?.som.tocar('moeda', 0.7)
    lancesOuvidos.current = lances.length
  }, [palco, lances.length, preco])

  useEffect(() => {
    const tecla = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      e.preventDefault()
      e.stopPropagation()
      if (acabou) aoAcabar()
      else aoRecolher()
    }
    window.addEventListener('keydown', tecla, { capture: true })
    return () => window.removeEventListener('keydown', tecla, { capture: true })
  }, [acabou, aoAcabar, aoRecolher])

  const dar = (): void => {
    const saiu = aoLance(proximo)
    setSemLigacao(!saiu)
    setEnviando(saiu)
  }
  const canto = cantou === 2 ? 'Dou-lhe duas...' : cantou === 1 ? 'Dou-lhe uma...' : ''
  const aviso = semLigacao ? 'Sem ligação com a mesa. Tente de novo.' : pausa ? 'A mesa parou, e a vela também.' : bolsa < minimo && !meu ? 'Sua bolsa não alcança o próximo lance.' : canto !== '' ? canto : 'Quando a vela apagar, leva quem deu o maior.'
  return (
    <div className="lj loja-dela leilao-dela" data-tela="jogadora" role="dialog" aria-modal="true" aria-label={`${disputa ? 'Disputa' : 'Leilão'}: ${peca.nome}`}>
      <header className="topo">
        <h1>{disputa ? 'Disputa pela última' : 'Leilão'}{leilao.loja === '' ? '' : `, ${leilao.loja}`}</h1>
        <span className="topo__vao" />
        <button type="button" className="gr-bt gr-bt--mini" onClick={acabou ? aoAcabar : aoRecolher}><Icone nome={acabou ? 'fechar' : 'menos'} />{acabou ? 'Fechar' : 'Recolher'}</button>
      </header>
      <div className="loja-dela__palco" ref={host} />
      <div key={recusa?.n} className="recado" role="status" data-visivel={recusa !== undefined && !acabou} data-tom="ruim">{recusa?.texto}</div>
      {palco !== null && createPortal(
        <>
          <div className="lote" key={id}>
            <i className="lote__luz" />
            <FotoDaCoisa fotos={palco.fotos} coisa={peca} lado={330} modo="livre" />
          </div>
          {plaquinhasDe(leilao).map(({ nome, valor, naFrente }, i) => (
            <div key={nome} className="plaquinha" data-ergue={naFrente} style={{ left: LUGARES_DAS_PLAQUINHAS[i] }}><b>{valor}</b><span>{nome}</span></div>
          ))}
        </>, palco.cena)}
      {palco !== null && createPortal(
        <div className="faixa faixa--lance">
          <section className="lance" data-meu={meu || fim === 'voce'} aria-live="polite">
            <h2>{peca.nome}</h2>
            <p className="lance__preco"><Moedas valor={preco} grande /><span>{comoEsta(leilao)}</span></p>
            <ol className="lance__antes">{lances.slice(-LANCES_LIDOS - 1, -1).reverse().map((l, i) => <li key={`${l.valor}-${i}`}>{l.nome}, {l.valor}</li>)}</ol>
          </section>
          <section className="fazeres">
            {acabou
              ? <button type="button" className="bt bt--forte bt--alto" onClick={aoAcabar}>{fim === 'voce' ? 'Guardar na mochila' : 'Fechar'}</button>
              : (
                <>
                  <button type="button" className="bt bt--forte bt--alto fazeres__inteiro" disabled={meu || enviando || pausa || proximo > bolsa} onClick={dar}>{meu ? 'O maior lance é seu' : <>Dar lance de <Moedas valor={proximo} /></>}</button>
                  {!meu && (
                    <div className="fazeres__pe">
                      {SOBE.map((mais) => <button key={mais} type="button" className="bt bt--leve" disabled={enviando || pausa || proximo + mais > bolsa} onClick={() => setEscolhido(proximo + mais)}>+{mais}</button>)}
                      {proximo > minimo && <button type="button" className="bt bt--leve" onClick={() => setEscolhido(null)}>Voltar a {minimo}</button>}
                    </div>
                  )}
                  <p className="fazeres__fila" data-canto={canto !== '' && !pausa}>{aviso} {!meu && <>Você tem {bolsa}.</>}</p>
                </>
              )}
          </section>
        </div>, palco.frente)}
    </div>
  )
}
