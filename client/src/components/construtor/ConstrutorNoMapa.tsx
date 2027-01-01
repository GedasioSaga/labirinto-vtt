/** O CONSTRUTOR POR CIMA DO MAPA: a tela do traço e das alças, a barrinha do escolhido, a recusa no lugar do clique, o pedido e o convite do mapa vazio. */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useConstrutorStore } from '../../stores/construtor/construtorStore'
import { useMaoDoConstrutor, type PedidoDoConstrutor } from '../../stores/construtor/maoDoConstrutor'
import { pegarACidade } from '../../stores/pegarACidade'
import { BarrinhaDoConstrutor } from './BarrinhaDoConstrutor'
import { PlacarDaCidade } from './gente/NaTela'
import { ligarAoMapa } from './ligarAoMapa'
import { Botao } from './pecas'
import { useCidadeAberta, useOlhar } from './useOlhar'
import { VistasNoCanto } from './vistas/Vistas'
import '../barrinhaNoMapa/barrinha.css'
import './construtor.css'

const MAPA_DO_MESTRE = '.lb-editor__canvas canvas[data-camera]'
/** Tempo de ler uma frase de duas linhas. */
const RECUSA_MS = 4500

/** O canvas do mapa: a ferramenta pode abrir antes de ele existir. */
function useCanvasDoMapa(): HTMLElement | null {
  const [alvo, setAlvo] = useState<HTMLElement | null>(null)
  useEffect(() => {
    let quadro = 0
    const procurar = (): void => {
      const achado = document.querySelector<HTMLElement>(MAPA_DO_MESTRE)
      if (achado === null) quadro = requestAnimationFrame(procurar)
      else setAlvo(achado)
    }
    procurar()
    return () => cancelAnimationFrame(quadro)
  }, [])
  return alvo
}

export default function ConstrutorNoMapa() {
  const alvo = useCanvasDoMapa()
  useCidadeAberta()
  const caixa = alvo?.parentElement ?? null
  return alvo === null || caixa === null ? null : createPortal(<PorCima alvo={alvo} caixa={caixa} />, caixa)
}

function PorCima({ alvo, caixa }: { readonly alvo: HTMLElement; readonly caixa: HTMLElement }) {
  const tela = useRef<HTMLCanvasElement>(null)
  const barrinha = useRef<HTMLDivElement>(null)
  const recusa = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (tela.current === null || barrinha.current === null || recusa.current === null) return undefined
    return ligarAoMapa(alvo, caixa, { tela: tela.current, barrinha: barrinha.current, recusa: recusa.current })
  }, [alvo, caixa])
  return (
    <div className="lb-ctr-por-cima">
      <canvas ref={tela} className="lb-ctr-tela" aria-hidden="true" />
      <div ref={barrinha} className="lb-forma__barra lb-ctr-barrinha"><BarrinhaDoConstrutor /></div>
      <Recusa onde={recusa} />
      <NoAlto />
      <NoCanto />
    </div>
  )
}

function Recusa({ onde }: { readonly onde: React.RefObject<HTMLParagraphElement | null> }) {
  const recado = useConstrutorStore((s) => s.recado)
  useEffect(() => {
    if (recado === null) return undefined
    const relogio = setTimeout(useConstrutorStore.getState().calar, RECUSA_MS)
    return () => clearTimeout(relogio)
  }, [recado])
  return <p ref={onde} className="lb-ctr-recusa" role="status" data-vazia={recado === null || undefined}>{recado?.frase}</p>
}

const FRASE_NO_MURO = {
  por: { torre: 'Clique no muro, onde a torre fica.', portao: 'Clique no muro, onde o portão abre.', canhao: 'Clique no muro, do lado para onde o canhão atira.' },
  tirar: { torre: 'Clique na torre que sai.', portao: 'Clique no portão que sai.', canhao: 'Clique no canhão que sai.' },
}
const FRASE_DO_PEDIDO: Readonly<Record<Exclude<PedidoDoConstrutor['tipo'], 'noMuro'>, string>> = {
  colar: 'Clique onde colar. Com Shift, cola mais de uma vez.',
  mover: 'Clique no lugar novo.',
  dividir: 'Clique no lugar onde a rua vira duas.',
  juntar: 'Clique na rua que se junta a esta. As pontas precisam estar perto.',
  trecho: 'Clique no começo do trecho.',
  levarMorador: 'Clique na casa para onde esta pessoa vai.',
  moverNpc: 'Clique no lugar novo.',
  casaDoNpc: 'Clique na casa em que ele mora.',
}

/** As vistas, quando há casa para colorir. */
function NoCanto() {
  const olhar = useOlhar()
  return olhar === null || olhar.dados.tabelas.casas.length === 0 ? null : <VistasNoCanto />
}

/** O que se lê no alto do mapa, um de cada vez: a cidade abrindo, o pedido à espera do clique, o convite de quem ainda não tem cidade e o placar. */
function NoAlto() {
  const abrindo = useConstrutorStore((s) => s.abrindo)
  const pedido = useMaoDoConstrutor((s) => s.pedido)
  const pedir = useMaoDoConstrutor((s) => s.pedir)
  const olhar = useOlhar()
  if (abrindo) return <p className="lb-ctr-abrindo" role="status">Abrindo a cidade</p>
  if (pedido !== null) {
    return (
      <div className="lb-ctr-pedido" role="status">
        <span>{pedido.tipo === 'trecho' && pedido.de !== null ? 'Agora clique no fim do trecho.' : pedido.tipo === 'noMuro' ? FRASE_NO_MURO[pedido.faz][pedido.oQue] : FRASE_DO_PEDIDO[pedido.tipo]}</span>
        <Botao texto={pedido.tipo === 'noMuro' ? 'Pronto' : 'Cancelar'} titulo="Esc" ao={() => pedir(null)} />
      </div>
    )
  }
  if (olhar === null) return null
  const { ruas, zonas, casas } = olhar.dados.tabelas
  return ruas.length + zonas.length + casas.length === 0 ? <Convite /> : <PlacarDaCidade />
}

function Convite() {
  const gaveta = useMaoDoConstrutor((s) => s.gaveta)
  const abrir = useMaoDoConstrutor((s) => s.abrir)
  return (
    <section className="lb-ctr-convite">
      <h2>Desenhe o primeiro bairro</h2>
      <p>Arraste no mapa dando a volta num pedaço de terra e solte. As ruas e as casas nascem dentro dele.</p>
      <div className="lb-ctr-linha">
        {gaveta !== 'zonas' && <button type="button" className="lb-btn lb-btn--primary" onClick={() => abrir('zonas')}>Desenhar um bairro</button>}
        <button type="button" className="lb-btn" onClick={pegarACidade}>Começar com uma cidade pronta</button>
      </div>
    </section>
  )
}
