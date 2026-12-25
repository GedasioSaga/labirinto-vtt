import { useEffect, useState } from 'react'
import { tingirImagem } from '../../texturas/moveisDeImagem/tingir'
import { useImagensProntas, type EsperaDasImagens } from '../esperarImagens'
import { MATERIAIS_DO_BARCO, type DesenhoDoBarco, type MaterialDoBarco } from '../tipos'

/** As peças do estaleiro, feitas no estúdio (Blender, por código) e levadas dentro do app pelo Vite. */
const URLS = import.meta.glob<string>('./imagens/*/*.webp', { eager: true, query: '?url', import: 'default' })

export const urlDoBarco = (pasta: DesenhoDoBarco | 'fundo', peca: string): string => URLS[`./imagens/${pasta}/${peca}.webp`] ?? ''
export const urlDoMaterial = (material: MaterialDoBarco | 'cabecaDoPrego'): string => URLS[`./imagens/materiais/${material}.webp`] ?? ''

/** Guardadas, e não só pedidas: com a imagem viva na memória, a mesma URL aparece no primeiro quadro, sem voltar à rede. */
const NA_MEMORIA: HTMLImageElement[] = []
export function trazerDesenhosDosMateriais(): void {
  if (NA_MEMORIA.length > 0) return
  for (const material of MATERIAIS_DO_BARCO) {
    const imagem = new Image()
    imagem.src = urlDoMaterial(material)
    NA_MEMORIA.push(imagem)
  }
}

/** `pronto` quando as imagens que este barco mostra chegaram (ou falharam): um casco sem mastro não se entende. */
export function useImagensDoBarco(barco: DesenhoDoBarco, camadas: readonly string[]): EsperaDasImagens {
  const [vistas, setVistas] = useState(camadas)
  // Só as da primeira tela seguram o painel; o que o conserto trouxer depois já vem do cache do navegador.
  const [de, setDe] = useState(barco)
  if (de !== barco) {
    setDe(barco)
    setVistas(camadas)
  }
  return useImagensProntas([urlDoBarco('fundo', 'base'), urlDoBarco('fundo', 'agua'), ...vistas.map((camada) => urlDoBarco(barco, camada))])
}

// ------------------------------------------------------------------ o casco na cor escolhida

const PINTADOS = new Map<string, HTMLCanvasElement>()
/** Trocar de cor muitas vezes no editor não pode guardar todas. */
const PINTADOS_MAX = 8

function carregar(url: string): Promise<HTMLImageElement> {
  return new Promise((certo, errado) => {
    const imagem = new Image()
    imagem.onload = () => certo(imagem)
    imagem.onerror = () => errado(new Error('não foi possível abrir a imagem do casco'))
    imagem.src = url
  })
}

function pontosDe(imagem: HTMLImageElement): { w: number; h: number; px: Uint8ClampedArray<ArrayBuffer> } | null {
  const tela = document.createElement('canvas')
  tela.width = imagem.naturalWidth
  tela.height = imagem.naturalHeight
  const lapis = tela.getContext('2d', { willReadFrequently: true })
  if (lapis === null) return null
  lapis.drawImage(imagem, 0, 0)
  return { w: tela.width, h: tela.height, px: lapis.getImageData(0, 0, tela.width, tela.height).data }
}

async function pintar(barco: DesenhoDoBarco, corpo: string, faixa: string): Promise<HTMLCanvasElement | null> {
  const [neutra, mascara] = (await Promise.all([carregar(urlDoBarco(barco, 'casco')), carregar(urlDoBarco(barco, 'casco-mascara'))])).map(pontosDe)
  if (neutra === null || mascara === null) return null
  const pintada = tingirImagem(neutra, mascara, { corpo, faixa })
  const tela = document.createElement('canvas')
  tela.width = pintada.w
  tela.height = pintada.h
  tela.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(pintada.px), pintada.w, pintada.h), 0, 0)
  return tela
}

/** O casco pintado, ou `null` enquanto a tinta não fica pronta. Se a pintura falhar, `falhou`: o casco neutro serve. */
export function useCascoPintado(barco: DesenhoDoBarco, corpo: string, faixa: string): { tela: HTMLCanvasElement | null; falhou: boolean } {
  const chave = `${barco}|${corpo}|${faixa}`
  const [pronta, setPronta] = useState<{ chave: string; tela: HTMLCanvasElement | null } | null>(null)
  useEffect(() => {
    if (PINTADOS.has(chave)) return
    let saiu = false
    const acabou = (tela: HTMLCanvasElement | null) => {
      if (tela !== null) {
        PINTADOS.set(chave, tela)
        const antiga = PINTADOS.size > PINTADOS_MAX ? PINTADOS.keys().next().value : undefined
        if (antiga !== undefined) PINTADOS.delete(antiga)
      }
      if (!saiu) setPronta({ chave, tela })
    }
    pintar(barco, corpo, faixa).then(acabou, () => acabou(null))
    return () => {
      saiu = true
    }
  }, [chave, barco, corpo, faixa])
  const guardada = PINTADOS.get(chave) ?? null
  return { tela: guardada, falhou: guardada === null && pronta?.chave === chave && pronta.tela === null }
}
