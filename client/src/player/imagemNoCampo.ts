import { useEffect, useRef, useState } from 'react'
import { useAnexosDeImagem, type Anexo } from '../components/chat/anexosDeImagem'
import { fraseDaRecusa, type DestinoDaImagem } from '../regras/imagemDoChat'
import type { EnvioDeImagem, ImagensDoChatNoEstado } from './conexao/envioDeImagem'

/** O que a página entrega ao chat para ele mandar imagem. */
export interface ImagemNoChat extends ImagensDoChatNoEstado {
  semConexao: boolean
  onMandar: (destino: DestinoDaImagem, legenda: string, imagem: Blob) => boolean
  onLargar: () => void
}

export interface ImagemNoCampo {
  /** A prévia: o que espera o Enter, ou o que está indo. */
  anexo?: Anexo
  /** De 0 a 1, com a imagem a caminho. */
  andamento?: number
  aviso: string | null
  /** Ausente = este campo não recebe imagem agora. */
  anexar?: (arquivo: Blob) => void
  tirar: () => void
  /** O Enter: `true` = era da imagem (ela saiu com a legenda, ou o aviso diz por que não). `false` = é uma mensagem comum. */
  mandar: (legenda: string) => boolean
}

const JA_VAI_UMA = 'Outra imagem ainda está indo. Espere ela chegar.'

/**
 * A imagem no campo de um dos destinos (`destinos` = os que este campo atende; `destino` = o de agora). Saiu, o campo fica
 * livre para escrever; recusada, a imagem e a legenda voltam para ele com o motivo. `trocarTexto` com texto = a legenda de
 * volta, que não passa por cima do que a pessoa já escreveu.
 */
export function useImagemNoCampo(imagem: ImagemNoChat | undefined, destinos: readonly DestinoDaImagem[], destino: DestinoDaImagem, trocarTexto: (texto: string) => void): ImagemNoCampo {
  const { de, anexar, tirar } = useAnexosDeImagem()
  const [aviso, setAviso] = useState<{ destino: DestinoDaImagem; texto: string } | null>(null)
  const legendaRef = useRef('')
  const envio = imagem?.envio
  const daqui = (qual: EnvioDeImagem | undefined): qual is EnvioDeImagem => qual !== undefined && destinos.includes(qual.destino)
  const indo = envio?.phase === 'sending'

  const devolverLegenda = (): void => {
    if (legendaRef.current !== '') trocarTexto(legendaRef.current)
    legendaRef.current = ''
  }

  const aoResponder = useRef<(respondido: EnvioDeImagem) => void>(() => undefined)
  aoResponder.current = (respondido) => {
    if (respondido.phase === 'ok') {
      tirar(respondido.destino)
      legendaRef.current = ''
    } else if (respondido.phase !== 'sending') {
      setAviso({ destino: respondido.destino, texto: fraseDaRecusa(respondido.phase, respondido.esperaMs) })
      devolverLegenda()
    }
    imagem?.onLargar()
  }
  const respondido = daqui(envio) && envio.phase !== 'sending' ? envio : undefined
  useEffect(() => {
    if (respondido !== undefined) aoResponder.current(respondido)
  }, [respondido])

  const indoDaqui = indo && envio.destino === destino
  return {
    anexo: de(destino),
    ...(indoDaqui ? { andamento: envio.feitos / envio.pedacos } : {}),
    aviso: aviso?.destino === destino ? aviso.texto : null,
    ...(imagem === undefined
      ? {}
      : {
          anexar: (arquivo: Blob) => {
            if (!imagem.podem || indoDaqui) return setAviso({ destino, texto: imagem.podem ? JA_VAI_UMA : fraseDaRecusa('desligado') })
            setAviso(null)
            anexar(destino, arquivo)
          },
        }),
    tirar: () => {
      setAviso(null)
      if (indoDaqui) {
        devolverLegenda()
        imagem?.onLargar()
      }
      tirar(destino)
    },
    mandar: (legenda) => {
      const anexo = de(destino)
      if (imagem === undefined || anexo === undefined || indoDaqui || anexo.fase === 'recusada') return false
      if (anexo.imagem === undefined) return true
      if (!imagem.podem || indo) setAviso({ destino, texto: indo ? JA_VAI_UMA : fraseDaRecusa('desligado') })
      else if (!imagem.onMandar(destino, legenda, anexo.imagem.grande)) setAviso({ destino, texto: fraseDaRecusa('sem_ficha') })
      else {
        setAviso(null)
        legendaRef.current = legenda
        trocarTexto('')
      }
      return true
    },
  }
}
