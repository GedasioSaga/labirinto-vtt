/**
 * A IMAGEM QUE O MESTRE MOSTROU, na tela de quem joga (28/12/2026): abre grande na hora. Com um cartão, outra imagem ou um
 * jogo aberto, quem lê continua lendo, e vem um aviso com "Ver". Cada uma tenta abrir uma vez só, ao chegar: fechar o cartão
 * depois não faz nada pular na tela. Ela está no chat de qualquer jeito.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { VisorDeImagem } from '../../components/chat/VisorDeImagem'
import { useImagemDaMesa } from '../../components/ImagemDaMesa'
import type { ImagemMostrada as Mostrada } from '../conexao/imagemMostrada'
import type { PlayerConnection } from '../playerConnection'
import { haCartaoAberto } from './cartaoAberto'
import './imagemMostrada.css'

/** O tempo de ler o aviso e de chegar ao botão. Só conta com a página à vista e nada aberto por cima. */
const NA_TELA_MS = 9000
const CONFERE_MS = 500

const NENHUMA: readonly Mostrada[] = []

interface ImagemMostradaProps {
  mostradas: readonly Mostrada[] | undefined
  /** Um jogo por cima do mapa: o aviso não pega clique, para a jogada seguir. */
  comJogo: boolean
  /** Na Bolha e no Fogo o placar mora no meio do alto: o aviso desce para baixo dele, como o da conexão que caiu. */
  abaixoDoPlacar?: boolean
  /** O "Ver" fecha a revelação do local antes: ela cobre a tela toda. */
  antesDeVer: () => void
  acoes: Pick<PlayerConnection, 'largarImagemMostrada'>
}

export function ImagemMostrada({ mostradas = NENHUMA, comJogo, abaixoDoPlacar = false, antesDeVer, acoes }: ImagemMostradaProps) {
  const resolver = useImagemDaMesa()
  const chegaram = useRef(new Set<string>())
  const [aberta, setAberta] = useState<string | null>(null)
  const naTela = mostradas.find(({ id }) => id === aberta)
  const esperando = mostradas.filter((uma) => uma !== naTela)
  const ultima = esperando.at(-1)?.id

  // Antes de pintar: a que abre na hora não pisca o aviso.
  useLayoutEffect(() => {
    const novas = mostradas.filter(({ id }) => !chegaram.current.has(id))
    novas.forEach(({ id }) => chegaram.current.add(id))
    if (novas[0] !== undefined && !comJogo && !haCartaoAberto()) setAberta(novas[0].id)
  }, [mostradas, comJogo])

  // O jogo que começa toma a tela e o teclado: a imagem volta para o aviso.
  useLayoutEffect(() => {
    if (comJogo) setAberta(null)
  }, [comJogo])

  const fechar = useCallback(() => {
    if (aberta !== null) acoes.largarImagemMostrada(aberta)
    setAberta(null)
  }, [aberta, acoes])

  // Uma nova recomeça o prazo. Vencido, as que esperam ficam só no chat.
  const vencer = useRef(() => {})
  vencer.current = () => esperando.forEach(({ id }) => acoes.largarImagemMostrada(id))
  useEffect(() => {
    if (ultima === undefined) return
    let falta = NA_TELA_MS
    const relogio = window.setInterval(() => {
      if (comJogo || document.hidden || haCartaoAberto()) return
      falta -= CONFERE_MS
      if (falta <= 0) vencer.current()
    }, CONFERE_MS)
    return () => window.clearInterval(relogio)
  }, [ultima, comJogo])

  const [primeira] = esperando
  const classeNoJogo = abaixoDoPlacar ? 'pp-notice pp-notice--por-cima pp-notice--abaixo-do-placar' : 'pp-notice pp-notice--por-cima'
  return (
    <>
      {naTela !== undefined && <NoVisor key={naTela.id} mostrada={naTela} resolver={resolver} onFechar={fechar} />}
      {primeira !== undefined && (
        // Por cima do jogo o CSS apaga o aviso depois de lido: cada imagem nova monta outro, senão só a primeira avisaria.
        <div key={comJogo ? ultima : 'no-pe'} className={comJogo ? classeNoJogo : 'im-aviso'} role="status" aria-live="polite">
          <span>
            {esperando.length === 1 ? 'O mestre mostrou uma imagem' : `O mestre mostrou ${esperando.length} imagens`}
            {comJogo && (esperando.length === 1 ? '. Ela está no chat.' : '. Elas estão no chat.')}
          </span>
          {!comJogo && (
            <button
              type="button"
              className="pp-notice__action"
              onClick={() => {
                if (naTela !== undefined) acoes.largarImagemMostrada(naTela.id)
                antesDeVer()
                setAberta(primeira.id)
              }}
            >
              Ver
            </button>
          )}
        </div>
      )}
    </>
  )
}

interface NoVisorProps {
  mostrada: Mostrada
  resolver: ReturnType<typeof useImagemDaMesa>
  onFechar: () => void
}

function NoVisor({ mostrada: { imagem, de }, resolver, onFechar }: NoVisorProps) {
  const [mini, grande] = [resolver(imagem.mini), resolver(imagem.grande)]
  if (mini === null || grande === null) return null
  return <VisorDeImagem grande={grande} mini={mini} largura={imagem.largura} altura={imagem.altura} legenda={null} de={de} instantaneo={false} semPedir onFechar={onFechar} />
}
