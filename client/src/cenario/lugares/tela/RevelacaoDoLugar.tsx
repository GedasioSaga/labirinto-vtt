import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cobrirATela } from '../../../lib/telaCoberta'
import { movimentoReduzido } from '../../../lib/movimento'
import type { CenarioDoPino } from '../../catalogo'
import type { IdDoLugar } from '../dados'
import { opcoesDaCena } from '../escolhas'
import { faixaDoTexto } from '../motor/composicao'
import { devolverTela, pegarTela } from './aquecer'
import { carregarFoto } from './carregarFoto'
import { criarPalco, type FaseDoPalco, type Palco } from './palco'
import { TextoDoLugar } from './TextoDoLugar'
import './lugar.css'

/** Passou disto e a cena não ficou pronta: o cartão abre, em vez de a pessoa esperar por nada. */
const ESPERA_DA_CENA_MS = 2500
/** A TV não tem quem a feche. */
const TV_FECHA_DEPOIS_MS = 6000

export interface RevelacaoDoLugarProps {
  imagem: string | null
  cenario: CenarioDoPino
  animacao: IdDoLugar
  nome: string
  /** O texto do pino, quando é escrito na própria animação; '' = sem texto. */
  texto: string
  /** Quem já viu: a versão de 1 segundo. */
  curta?: boolean
  volume: number
  /** Já está sumindo: o mapa volta a se mexer por baixo. */
  saindo?: boolean
  /** A TV da mesa: sem botão, fecha sozinha. */
  sozinha?: boolean
  onFechar: () => void
}

/**
 * A ANIMAÇÃO DE LUGAR em tela cheia. O mapa fica à vista até a cena estar pronta; daí ela toca, para no lugar limpo e espera o Fechar. Clique,
 * "Pular" e Esc vão ao fim num quadro só; depois, fecham. Quem pediu menos movimento vê a imagem chegar na luz, sem câmera nem peças.
 */
export function RevelacaoDoLugar({ imagem, cenario, animacao, nome, texto, curta = false, volume, saindo = false, sozinha = false, onFechar }: RevelacaoDoLugarProps) {
  const raizRef = useRef<HTMLDivElement>(null)
  const botaoRef = useRef<HTMLButtonElement>(null)
  const palcoRef = useRef<Palco | null>(null)
  const [fase, setFase] = useState<FaseDoPalco>('vazio')
  const [calma] = useState(movimentoReduzido)
  const [faixa, setFaixa] = useState(() => faixaDoTexto(window.innerWidth, window.innerHeight))
  const [inteiro, setInteiro] = useState(curta || calma)
  const [escrito, setEscrito] = useState(texto === '')
  const parou = fase === 'repouso' && escrito
  const noAr = fase === 'tocando' || fase === 'repouso'
  const opcoes = opcoesDaCena(cenario, { nome, curta, reduzirMovimento: calma, volume, comTexto: texto !== '' })
  const opcoesRef = useRef(opcoes)
  opcoesRef.current = opcoes
  const onFecharRef = useRef(onFechar)
  onFecharRef.current = onFechar

  // A cena é a de quando abriu: cada abertura é uma montagem nova (`key` de quem chama).
  useLayoutEffect(() => {
    const raiz = raizRef.current
    if (raiz === null) return
    const canvas = pegarTela()
    canvas.className = 'lb-lugar__tela'
    canvas.setAttribute('aria-hidden', 'true')
    raiz.prepend(canvas)
    const palco = criarPalco(canvas, { aoMudar: setFase })
    palcoRef.current = palco
    let vivo = true
    void carregarFoto(imagem).then((foto) => (vivo ? palco.mostrar({ lugar: animacao, imagem: foto, opcoes: opcoesRef.current }) : undefined))
    const desistir = setTimeout(() => {
      if (palco.fase !== 'tocando' && palco.fase !== 'repouso') onFecharRef.current()
    }, ESPERA_DA_CENA_MS)
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
      setFaixa(faixaDoTexto(raiz.clientWidth, raiz.clientHeight))
      void palco.ajustar()
    })
    observador?.observe(raiz)
    return () => {
      vivo = false
      clearTimeout(desistir)
      observador?.disconnect()
      palco.fechar()
      palcoRef.current = null
      devolverTela(canvas)
    }
  }, [animacao, imagem])

  useEffect(() => palcoRef.current?.volume(opcoes.volume), [opcoes.volume])
  useEffect(() => {
    if (fase === 'falhou') onFecharRef.current()
  }, [fase])
  useEffect(() => (noAr && !saindo ? cobrirATela() : undefined), [noAr, saindo])
  useEffect(() => {
    if (!sozinha || !parou) return
    const fim = setTimeout(() => onFecharRef.current(), TV_FECHA_DEPOIS_MS)
    return () => clearTimeout(fim)
  }, [sozinha, parou])

  const pularOuFechar = (): void => {
    if (parou) return onFechar()
    palcoRef.current?.pular()
    setInteiro(true)
  }
  const pularOuFecharRef = useRef(pularOuFechar)
  pularOuFecharRef.current = pularOuFechar

  // O foco entra aqui e volta a quem o tinha; o Tab não sai para o mapa que está por baixo.
  useEffect(() => {
    if (sozinha) return
    const antes = document.activeElement
    botaoRef.current?.focus()
    // Captura na janela: o Esc desta tela não chega ao cartão nem à imagem ampliada, que ouvem também na janela.
    const tecla = (evento: KeyboardEvent): void => {
      if (evento.key === 'Escape') {
        evento.preventDefault()
        evento.stopImmediatePropagation()
        pularOuFecharRef.current()
      } else if (evento.key === 'Tab') {
        evento.preventDefault()
        const papel = raizRef.current?.querySelector<HTMLElement>('.lb-lugar__papel')
        if (papel && document.activeElement !== papel) papel.focus()
        else botaoRef.current?.focus()
      }
    }
    window.addEventListener('keydown', tecla, true)
    return () => {
      window.removeEventListener('keydown', tecla, true)
      if (antes instanceof HTMLElement && antes.isConnected) antes.focus()
    }
  }, [sozinha])

  /** Depois de parada, tocar no texto é ler (rolar, copiar), não fechar. */
  const tocar = ({ target }: { target: EventTarget }): void => {
    if (sozinha || (parou && target instanceof Element && target.closest('.lb-lugar__papel') !== null)) return
    pularOuFechar()
  }
  const linha = cenario.lugar?.linha ?? ''
  return (
    <div ref={raizRef} className="lb-lugar" data-no-ar={noAr} data-parou={parou} onClick={tocar}>
      <p className="lb-lugar__leitor">{[nome, linha].filter((parte) => parte !== '').join('. ')}</p>
      {texto !== '' && <TextoDoLugar texto={texto} faixa={faixa} duracaoS={palcoRef.current?.duracaoS ?? 1} tocando={noAr} inteiro={inteiro && noAr} aoTerminar={() => setEscrito(true)} />}
      {!sozinha && (
        <button
          ref={botaoRef}
          type="button"
          className="lb-lugar__botao"
          onClick={(evento) => {
            evento.stopPropagation()
            pularOuFechar()
          }}
        >
          {parou ? 'Fechar' : 'Pular'}
        </button>
      )}
    </div>
  )
}
