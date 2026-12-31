/** OS PINOS NOVOS NA TELA DO EDITOR: a bandeja, o cartão, o "Experimentar" e a imagem do computador que vira pino. */
import { useEffect, useMemo, type ReactNode, type RefObject } from 'react'
import { BandejaDePinos } from '../components/pinos/BandejaDePinos'
import { CartaoDoPino } from '../components/pinos/CartaoDoPino'
import { AcoesDosPinos } from '../components/pinos/FichaDoPinoAberto'
import type { AcoesDaFicha } from '../components/pinos/FichaDoPinoNovo'
import { LoteDePinos } from '../components/pinos/LoteDePinos'
import { pinImageFromBlob } from '../lib/imageImport'
import type { ItemDoCatalogo } from '../lib/acervoDeItens'
import { pinoDeItem } from '../lib/itemNoMapa'
import type { HostBridge, RoomInfo } from '../net/hostBridge'
import { experimentarPino } from '../net/visaoDeTeste/experimentarPino'
import type { ControladorDaVisao } from '../net/visaoDeTeste/visaoDeTeste'
import type { Bounds } from '../pixi/world'
import { moldeDaIntencao, virarNovo } from '../regras/pinos/molde'
import { comEstilo } from '../regras/pinos/mudar'
import { cravarDaMao } from '../stores/gestosDosPinos'
import { useLivroDoMestreStore } from '../stores/livroDoMestreStore'
import { useMaoDosPinos } from '../stores/maoDosPinosStore'
import { useMapStore } from '../stores/mapStore'
import { cravarPinoPeloGesto } from '../stores/pinoPeloGesto'
import { useToastStore } from '../stores/toastStore'
import type { Pin, PinItem } from '../types/map'

type Ponto = { x: number; y: number }
const NOME_DO_ARQUIVO_MAX = 60
/** Várias imagens soltas juntas caem lado a lado, a esta distância em casas. */
const ENTRE_IMAGENS = 2.4

/** O ponto do mundo debaixo do ponteiro; `null` = ali não é mapa (um painel está por cima). */
function pontoNoMapa(host: HTMLElement | null, clientX: number, clientY: number): Ponto | null {
  const alvo = document.elementFromPoint(clientX, clientY)
  if (host === null || alvo === null || !host.contains(alvo)) return null
  const [quadro, { x, y, scale }] = [host.getBoundingClientRect(), useMapStore.getState().camera]
  return { x: (clientX - quadro.left - x) / scale, y: (clientY - quadro.top - y) / scale }
}

/** Crava um pino pronto e abre o cartão dele. */
function cravarPronto(pin: Pin, abrir: boolean): boolean {
  if (!cravarPinoPeloGesto(pin)) return false
  useMapStore.getState().setSelectedPin(abrir ? pin.id : null)
  useMaoDosPinos.getState().cravou(pin.id, abrir)
  return true
}

/** ITEM DO ACERVO solto no mapa com a ferramenta Pino: nasce um Tesouro com a foto na cabeça, e o item se pega pelo caminho de sempre. */
export function cravarItemComoPino(item: PinItem, original: ItemDoCatalogo, ponto: Ponto): boolean {
  const pino = virarNovo(pinoDeItem(crypto.randomUUID(), ponto, item), 'tesouro')
  return cravarPronto({ ...pino, nome: original.nome }, true)
}

const nomeDoArquivo = (nome: string): string => {
  const limpo = nome.replace(/\.[a-z0-9]+$/i, '').replaceAll('_', ' ').replaceAll('-', ' ').trim().slice(0, NOME_DO_ARQUIVO_MAX)
  return limpo === 'image' ? '' : limpo
}

/** Cada imagem vira um pino de papel com a foto na cabeça e o nome do arquivo. */
async function imagensViramPinos(arquivos: readonly File[], ponto: Ponto): Promise<void> {
  const casa = useMapStore.getState().map.grid.size
  let caiu = 0
  for (const arquivo of arquivos) {
    try {
      const image = await pinImageFromBlob(arquivo)
      const nome = nomeDoArquivo(arquivo.name)
      const base: Pin = { ...moldeDaIntencao('algo'), id: crypto.randomUUID(), x: ponto.x + caiu * ENTRE_IMAGENS * casa, y: ponto.y, image, ...(nome === '' ? {} : { nome }) }
      if (cravarPronto(comEstilo(base, { forma: 'papel', fotoNaCabeca: true }), arquivos.length === 1)) caiu += 1
    } catch {
      // O arquivo não é imagem, ou está estragado: o aviso sai uma vez só, no fim.
    }
  }
  if (caiu === 0) useToastStore.getState().push('error', 'Isso não é uma imagem. Vale foto, desenho ou print.')
}

/** Soltar imagem em cima do mapa, sempre; colar, só com a ferramenta Pino na mão. */
function useImagensNoMapa(canvasRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const host = canvasRef.current
    if (host === null) return
    const passa = (event: DragEvent): void => {
      if (event.defaultPrevented || event.dataTransfer?.types.includes('Files') !== true) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'copy'
    }
    const solta = (event: DragEvent): void => {
      const arquivos = [...(event.dataTransfer?.files ?? [])]
      const ponto = pontoNoMapa(host, event.clientX, event.clientY)
      if (event.defaultPrevented || arquivos.length === 0 || ponto === null) return
      event.preventDefault()
      void imagensViramPinos(arquivos, ponto)
    }
    const cola = (event: ClipboardEvent): void => {
      const arquivos = [...(event.clipboardData?.files ?? [])].filter(({ type }) => type.startsWith('image/'))
      if (event.defaultPrevented || arquivos.length === 0 || useMapStore.getState().activeTool !== 'pin') return
      event.preventDefault()
      const { camera } = useMapStore.getState()
      void imagensViramPinos(arquivos, { x: (host.clientWidth / 2 - camera.x) / camera.scale, y: (host.clientHeight / 2 - camera.y) / camera.scale })
    }
    host.addEventListener('dragover', passa)
    host.addEventListener('drop', solta)
    window.addEventListener('paste', cola)
    return () => {
      host.removeEventListener('dragover', passa)
      host.removeEventListener('drop', solta)
      window.removeEventListener('paste', cola)
    }
  }, [canvasRef])
}

export function BandejaNoEditor({ canvasRef }: { canvasRef: RefObject<HTMLElement | null> }) {
  return (
    <BandejaDePinos
      soltarNoMapa={(x, y) => {
        const ponto = pontoNoMapa(canvasRef.current, x, y)
        return ponto !== null && cravarDaMao(ponto, false)
      }}
      abrirAcervo={() => useLivroDoMestreStore.getState().abrirPagina('acervo', true)}
    />
  )
}

export function CartaoNoEditor({ canvasRef, obstaculos, aoEscolherImagem }: { canvasRef: RefObject<HTMLElement | null>; obstaculos: () => Bounds[]; aoEscolherImagem: (pinId: string) => void }) {
  useImagensNoMapa(canvasRef)
  return (
    <div className="pn pn-palco">
      <CartaoDoPino canvasRef={canvasRef} obstaculos={obstaculos} aoEscolherImagem={aoEscolherImagem} />
      <LoteDePinos />
    </div>
  )
}

export interface PonteDosPinos {
  room: RoomInfo | null
  hostBridgeRef: RefObject<HostBridge | null>
  visaoDeTeste: ControladorDaVisao
}

/** Dá às fichas dos pinos o "Fazer agora" (sala aberta) e o "Experimentar" (sala fechada, na Visão de jogador). */
export function AcoesDosPinosNoEditor({ room, hostBridgeRef, visaoDeTeste, children }: PonteDosPinos & { children: ReactNode }) {
  const salaAberta = room !== null
  const acoes = useMemo((): AcoesDaFicha => {
    const avisar = (texto: string): void => void useToastStore.getState().push('info', texto)
    return {
      salaAberta,
      aoExperimentar: (pinId, frase) => {
        if (salaAberta) {
          if (hostBridgeRef.current?.mandarNoPino(pinId, frase) !== true) avisar('Ninguém nesta cena para receber agora.')
          return
        }
        const { tokens } = useMapStore.getState().map
        const ficha = tokens.find(({ characterId }) => characterId !== null && characterId !== undefined) ?? tokens[0]
        if (ficha === undefined) avisar('Ponha uma ficha no mapa para experimentar.')
        else experimentarPino(visaoDeTeste, pinId, frase, ficha.id)
      },
    }
  }, [salaAberta, hostBridgeRef, visaoDeTeste])
  return <AcoesDosPinos value={acoes}>{children}</AcoesDosPinos>
}
