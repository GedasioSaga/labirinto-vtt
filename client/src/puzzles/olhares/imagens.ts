import { useEffect, useState } from 'react'
import type { CorDosOlhares, MaterialDosOlhares } from '../tipos'
import { CORES_DOS_OLHARES } from '../tipos'
import { PARTES_DA_PORTA } from './geometria'

/** As peças de "Cada um vê uma parte", feitas no estúdio (Blender, por código) e levadas dentro do app pelo Vite. */
const URLS = import.meta.glob<string>('./imagens/*/*.webp', { eager: true, query: '?url', import: 'default' })

export function urlDosOlhares(material: MaterialDosOlhares, peca: string): string {
  return URLS[`./imagens/${material}/${peca}.webp`] ?? ''
}

export const pecaDaTecla = (cor: CorDosOlhares | undefined): string => `tecla-${cor ?? 'neutra'}`
/** A ficha da placa: coberta para quem não vê nada dela, sem esmalte para quem só vê as marcas. */
export const pecaDaEtapa = (cor: CorDosOlhares | undefined, marcas: number | undefined): string => `etapa-${cor ?? (marcas === undefined ? 'fechada' : 'nua')}`

function pecasDoMaterial(material: MaterialDosOlhares): string[] {
  const cores = CORES_DOS_OLHARES.flatMap((cor) => [`tecla-${cor}`, `etapa-${cor}`])
  return ['base', 'luz', 'soquete', 'marca', 'visor', 'simbolos', 'tecla-neutra', 'etapa-fechada', 'etapa-nua', ...cores, ...PARTES_DA_PORTA[material].map((parte) => parte.id)]
}

/**
 * `true` quando todas as peças do material chegaram (ou falharam). Antes disso o
 * painel fica escondido: pelo túnel cada imagem chega na sua hora, e a cor de
 * uma tecla que demora entregaria um painel pela metade.
 */
export function useImagensDosOlhares(material: MaterialDosOlhares): boolean {
  const [pronto, setPronto] = useState<MaterialDosOlhares | null>(null)
  useEffect(() => {
    let desistiu = false
    const pecas = pecasDoMaterial(material)
    let faltam = pecas.length
    const respondeu = () => {
      faltam -= 1
      if (faltam === 0 && !desistiu) setPronto(material)
    }
    for (const peca of pecas) {
      const imagem = new Image()
      imagem.onload = respondeu
      imagem.onerror = respondeu
      imagem.src = urlDosOlhares(material, peca)
    }
    return () => {
      desistiu = true
    }
  }, [material])
  return pronto === material
}
