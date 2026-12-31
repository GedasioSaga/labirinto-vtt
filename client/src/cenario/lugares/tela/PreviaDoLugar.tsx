import { useEffect, useRef, useState } from 'react'
import { Botao } from '../../../components/grimorio/Botao'
import { IconeDoLivro } from '../../../components/livro/icones'
import { movimentoReduzido } from '../../../lib/movimento'
import { useVolumeDoCanal } from '../../../stores/somStore'
import type { CenarioDoPino } from '../../catalogo'
import { CenarioOverlay } from '../../CenarioOverlay'
import { aquecerNaFolga } from '../aquecerNaFolga'
import { DURACAO_MAX_S, DURACAO_MIN_S, infoDoLugar, type IdDoLugar } from '../dados'
import { opcoesDaCena } from '../escolhas'
import type { FaseDoPalco, Palco } from './palco'
import { ocuparAPlaca } from './placaOcupada'
import { TextoDoLugar } from './TextoDoLugar'
import './escolhas.css'
import './lugar.css'

/** Enquanto o mestre arrasta ou digita, a prévia espera ele parar. */
const ASSENTA_MS = 350
const FAIXA_DA_PREVIA = { onde: 'direita', parte: 0.32 } as const

export interface PreviaDoLugarProps {
  imagem: string | null
  cenario: CenarioDoPino
  animacao: IdDoLugar
  nome: string
  descricao: string
}

/**
 * A PRÉVIA na ficha: um palco 16:9 com a mesma animação da mesa. Parada, mostra o fim; mudar uma escolha toca de novo, mudar só o que está escrito
 * troca a placa sem tocar. "Tela cheia" é a mesma tela que a jogadora vê.
 */
export function PreviaDoLugar({ imagem, cenario, animacao, nome, descricao }: PreviaDoLugarProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [palco, setPalco] = useState<Palco | null>(null)
  const [fase, setFase] = useState<FaseDoPalco>('vazio')
  const [cheia, setCheia] = useState(false)
  const volume = useVolumeDoCanal('efeitos')
  const escrito = cenario.lugar?.texto === true ? descricao.trim() : ''
  const tocando = fase === 'tocando'

  useEffect(() => {
    aquecerNaFolga()
    let vivo = true
    let feito: Palco | null = null
    void import('./palco').then(
      ({ criarPalco }) => {
        const canvas = canvasRef.current
        if (!vivo || canvas === null) return
        feito = criarPalco(canvas, { aoMudar: (nova) => (vivo ? setFase(nova) : undefined) })
        setPalco(feito)
      },
      () => (vivo ? setFase('falhou') : undefined),
    )
    return () => {
      vivo = false
      feito?.fechar()
    }
  }, [])

  const vez = useRef(0)
  const mostrar = (tocar: boolean, curta = false): void => {
    const minha = ++vez.current
    void import('./carregarFoto')
      .then(({ carregarFoto }) => carregarFoto(imagem))
      .then((foto) => {
        if (minha !== vez.current || palco === null) return undefined
        const opcoes = opcoesDaCena(cenario, { nome: nome.trim(), curta, reduzirMovimento: movimentoReduzido(), volume, comTexto: escrito !== '' })
        return palco.mostrar({ lugar: animacao, imagem: foto, opcoes, tocar })
      })
  }
  const mostrarRef = useRef(mostrar)
  mostrarRef.current = mostrar

  const { linha = '', volta: _volta, volume: _volume, ...jeito } = cenario.lugar ?? {}
  const cena = JSON.stringify([animacao, cenario.duracaoS, jeito, imagem?.length, imagem?.slice(-24)])
  const letra = `${nome}|${linha}`
  const cenaAntes = useRef(cena)
  useEffect(() => {
    if (palco === null) return
    const assentou = setTimeout(() => {
      mostrarRef.current(cenaAntes.current !== cena)
      cenaAntes.current = cena
    }, ASSENTA_MS)
    return () => clearTimeout(assentou)
  }, [palco, cena, letra])

  useEffect(() => (fase === 'montando' || tocando ? ocuparAPlaca() : undefined), [fase, tocando])
  useEffect(() => () => void (vez.current += 1), [])

  // Fora de vista (rolou a ficha, recolheu o livro) não gasta quadro nem som.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!tocando || palco === null || canvas === null || typeof IntersectionObserver === 'undefined') return
    const observador = new IntersectionObserver((entradas) => {
      if (entradas.at(-1)?.isIntersecting === false) palco.pular()
    })
    observador.observe(canvas)
    return () => observador.disconnect()
  }, [tocando, palco])

  const { nome: chama, duracaoS } = infoDoLugar(animacao)
  const dura = Math.min(DURACAO_MAX_S, Math.max(DURACAO_MIN_S, cenario.duracaoS ?? duracaoS))
  return (
    <div className="lb-previa-lugar">
      <div className="lb-previa-lugar__palco" role="img" aria-label={`Prévia da animação ${chama}`}>
        <canvas ref={canvasRef} className="lb-previa-lugar__tela" data-no-ar={fase === 'tocando' || fase === 'repouso'} />
        {escrito !== '' && palco !== null && fase !== 'falhou' && (
          <div inert>
            <TextoDoLugar texto={escrito} faixa={FAIXA_DA_PREVIA} duracaoS={palco.duracaoS} tocando={tocando} inteiro={!tocando} aoTerminar={() => undefined} />
          </div>
        )}
      </div>
      {fase === 'falhou' && <p className="gr-nota">A prévia não abriu nesta máquina. Na mesa, quem não consegue tocar a animação vê o cartão direto.</p>}
      <div className="lb-previa-lugar__acoes">
        <Botao variante="latao" tamanho="p" disabled={palco === null || fase === 'falhou'} onClick={() => (tocando ? palco?.pular() : mostrar(true))}>
          <IconeDoLivro nome={tocando ? 'pausa' : 'play'} />
          {tocando ? 'Parar' : 'Assistir'}
        </Botao>
        {cenario.lugar?.volta === undefined && (
          <Botao variante="fantasma" tamanho="p" disabled={palco === null || fase === 'falhou'} onClick={() => mostrar(true, true)}>
            Versão de 1 s
          </Botao>
        )}
        <Botao
          variante="fantasma"
          tamanho="p"
          onClick={() => {
            palco?.pular()
            setCheia(true)
          }}
        >
          Tela cheia
        </Botao>
        <span className="lb-previa-lugar__dura">{dura.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s</span>
      </div>
      {cheia && <CenarioOverlay imagem={null} nome={nome} descricao={descricao} lugar={{ src: imagem, cenario: { ...cenario, lugar: { ...cenario.lugar, animacao } } }} onFim={() => setCheia(false)} />}
    </div>
  )
}
