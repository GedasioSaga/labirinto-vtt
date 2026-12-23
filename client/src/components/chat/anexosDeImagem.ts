import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { ErroDaImagem, reduzirImagemDoChat, type ImagemReduzida } from '../../lib/imagem/oficinaDaImagemDoChat'
import type { RecusaDaImagem } from '../../regras/imagemDoChat'
import { ehCampoDeTexto } from '../CampoQueColaImagem'
import { ATRIBUTO_COLA_IMAGEM, imagemDaTransferencia } from '../PinImageDrop'

/**
 * A IMAGEM QUE ESPERA O ENTER (23/12/2026), igual no campo do mestre e no da jogadora: colar, soltar ou escolher deixa uma
 * prévia presa ao canal em que ela nasceu. Trocar de canal não a leva junto: a foto de uma cena só não vai parar no Global.
 */

export interface Anexo {
  fase: 'preparando' | 'pronta' | 'recusada'
  /** Pronta: as duas cópias já reduzidas, sem os dados que a câmera escreveu no arquivo. */
  imagem?: ImagemReduzida
  /** Pronta: o endereço da miniatura, só nesta página. */
  url?: string
  /** Recusada: por quê. */
  recusa?: RecusaDaImagem
}

export interface AnexosDeImagem {
  de: (canal: string) => Anexo | undefined
  anexar: (canal: string, arquivo: Blob) => void
  tirar: (canal: string) => void
}

export function useAnexosDeImagem(): AnexosDeImagem {
  const [anexos, setAnexos] = useState<ReadonlyMap<string, Anexo>>(() => new Map())
  // A última imagem pedida em cada canal: a que terminou de reduzir depois de "Tirar", ou de outra colada, não volta.
  const pedidos = useRef(new Map<string, symbol>())
  const enderecos = useRef(new Map<string, string>())

  const guardar = useCallback((canal: string, anexo: Anexo | null): void => {
    const velho = enderecos.current.get(canal)
    if (velho !== undefined) URL.revokeObjectURL(velho)
    enderecos.current.delete(canal)
    if (anexo?.url !== undefined) enderecos.current.set(canal, anexo.url)
    setAnexos((antes) => {
      const agora = new Map(antes)
      if (anexo === null) agora.delete(canal)
      else agora.set(canal, anexo)
      return agora
    })
  }, [])

  const anexar = useCallback(
    (canal: string, arquivo: Blob): void => {
      const pedido = Symbol(canal)
      pedidos.current.set(canal, pedido)
      const vale = (): boolean => pedidos.current.get(canal) === pedido
      guardar(canal, { fase: 'preparando' })
      reduzirImagemDoChat(arquivo).then(
        (imagem) => {
          if (vale()) guardar(canal, { fase: 'pronta', imagem, url: URL.createObjectURL(imagem.mini) })
        },
        (erro: unknown) => {
          if (vale()) guardar(canal, { fase: 'recusada', recusa: erro instanceof ErroDaImagem ? erro.recusa : 'estragada' })
        },
      )
    },
    [guardar],
  )

  const tirar = useCallback(
    (canal: string): void => {
      pedidos.current.delete(canal)
      guardar(canal, null)
    },
    [guardar],
  )

  useEffect(() => {
    const [daVez, abertos] = [pedidos.current, enderecos.current]
    return () => {
      daVez.clear()
      for (const url of abertos.values()) URL.revokeObjectURL(url)
      abertos.clear()
    }
  }, [])

  return useMemo(() => ({ de: (canal: string) => anexos.get(canal), anexar, tirar }), [anexos, anexar, tirar])
}

/** O que a área solta ou colada traz para o chat; `null` = é texto, e o campo o recebe como sempre. */
function arquivoColado(data: DataTransfer | null): File | null {
  if (data === null) return null
  // Planilha e editor de texto copiam o texto E uma figura dele: quem colou queria o texto.
  if (data.getData('text/plain').trim() !== '') return null
  // Arquivo que não é imagem segue adiante, para a pessoa ler por que não entrou.
  return imagemDaTransferencia(data) ?? data.files.item(0)
}

/** Marca o chat inteiro do mestre: os canais e os ajustes em volta da conversa também são dele. */
export const ATRIBUTO_DO_CHAT = 'data-chat-da-mesa'

/** Quem escolheu o canal, ou acabou de abrir a aba, e colou está falando com o chat: o foco ficou no botão, e não na conversa. */
function ehDoChat(area: HTMLElement, alvo: EventTarget | null): boolean {
  if (!(alvo instanceof Element)) return false
  if ((area.closest(`[${ATRIBUTO_DO_CHAT}]`) ?? area).contains(alvo)) return true
  const painelDaAba = alvo.closest('[role="tab"]')?.getAttribute('aria-controls') ?? null
  return painelDaAba !== null && document.getElementById(painelDaAba)?.contains(area) === true
}

export interface AreaQueRecebeImagem {
  /** Um arquivo está em cima, esperando ser solto. */
  soltando: boolean
  /** Vai no elemento que envolve a conversa e o campo. */
  alvo: {
    ref: (elemento: HTMLElement | null) => void
    onDragOver: (event: DragEvent<HTMLElement>) => void
    onDragLeave: (event: DragEvent<HTMLElement>) => void
    onDrop: (event: DragEvent<HTMLElement>) => void
  }
}

/**
 * Soltar em qualquer lugar da conversa, e colar em qualquer lugar do chat (`ehDoChat`). `onArquivo` ausente = a área não
 * recebe agora. `foraTambem`: o Ctrl+V sem campo nenhum focado também vale (a página da jogadora; no app do mestre, ali ele
 * cola os itens do mapa).
 */
export function useAreaQueRecebeImagem(onArquivo: ((arquivo: Blob) => void) | undefined, foraTambem = false): AreaQueRecebeImagem {
  const [area, setArea] = useState<HTMLElement | null>(null)
  const [soltando, setSoltando] = useState(false)
  const recebe = onArquivo !== undefined
  const onArquivoRef = useRef(onArquivo)
  onArquivoRef.current = onArquivo

  useEffect(() => {
    if (!recebe || area === null) return
    const colar = (event: ClipboardEvent): void => {
      const alvo = event.target
      if (event.defaultPrevented) return
      if (!ehDoChat(area, alvo) && (!foraTambem || ehCampoDeTexto(alvo) || (alvo instanceof Element && alvo.closest(`[${ATRIBUTO_COLA_IMAGEM}]`) !== null))) return
      const arquivo = arquivoColado(event.clipboardData)
      if (arquivo === null) return
      event.preventDefault()
      onArquivoRef.current?.(arquivo)
    }
    // O mapa ouve o Ctrl+V na janela e, com itens copiados dele, cola os itens e cancela o `paste`. Falando com o chat, a
    // tecla para aqui; as outras seguem para o mapa.
    const segurarOCtrlV = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'v' && ehDoChat(area, event.target)) event.stopPropagation()
    }
    document.addEventListener('paste', colar)
    document.addEventListener('keydown', segurarOCtrlV)
    return () => {
      document.removeEventListener('paste', colar)
      document.removeEventListener('keydown', segurarOCtrlV)
    }
  }, [recebe, area, foraTambem])

  return {
    soltando: soltando && recebe,
    alvo: {
      ref: setArea,
      onDragOver: (event) => {
        if (!recebe || !event.dataTransfer.types.includes('Files')) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
        setSoltando(true)
      },
      onDragLeave: (event) => {
        // Passar de um filho para outro também dispara o `leave`.
        if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setSoltando(false)
      },
      onDrop: (event) => {
        setSoltando(false)
        const arquivo = imagemDaTransferencia(event.dataTransfer) ?? event.dataTransfer.files.item(0)
        if (!recebe || arquivo === null) return
        event.preventDefault()
        onArquivo(arquivo)
      },
    },
  }
}
