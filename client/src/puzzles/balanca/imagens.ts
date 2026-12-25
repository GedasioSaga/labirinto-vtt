import { useEffect, useState } from 'react'
import type { MaterialDaBalanca, ModoDaBalanca } from '../tipos'
import { esperarImagens } from '../esperarImagens'

/** As peças da Balança, feitas no estúdio (Blender, por código) e levadas dentro do app pelo Vite. */
const URLS = import.meta.glob<string>('./imagens/*/*.webp', { eager: true, query: '?url', import: 'default' })

export function urlDaBalanca(material: MaterialDaBalanca, peca: string): string {
  return URLS[`./imagens/${material}/${peca}.webp`] ?? ''
}

/** `true` quando a balança inteira chegou (ou a espera acabou): pelo túnel cada imagem chega na sua hora, e um prato sem travessão não se entende. */
export function useImagensDaBalanca(material: MaterialDaBalanca, modo: ModoDaBalanca): boolean {
  const chave = `${material}|${modo}`
  const [pronta, setPronta] = useState('')
  useEffect(() => {
    const pecas = ['base', 'luz', 'prato', 'travessao', 'alavanca', 'tampa', ...(modo === 'falsa' ? ['peca'] : ['peso', 'carga'])]
    return esperarImagens(pecas.map((peca) => urlDaBalanca(material, peca)), () => setPronta(chave))
  }, [chave, material, modo])
  return pronta === chave
}
