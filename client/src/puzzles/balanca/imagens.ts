import type { MaterialDaBalanca, ModoDaBalanca } from '../tipos'
import type { EsperaDasImagens } from '../esperarImagens'
import { useImagensProntas } from '../esperarImagens'

/** As peças da Balança, feitas no estúdio (Blender, por código) e levadas dentro do app pelo Vite. */
const URLS = import.meta.glob<string>('./imagens/*/*.webp', { eager: true, query: '?url', import: 'default' })

export function urlDaBalanca(material: MaterialDaBalanca, peca: string): string {
  return URLS[`./imagens/${material}/${peca}.webp`] ?? ''
}

/** `pronto` quando a balança inteira chegou (ou falhou): pelo túnel cada imagem chega na sua hora, e um prato sem travessão não se entende. */
export function useImagensDaBalanca(material: MaterialDaBalanca, modo: ModoDaBalanca): EsperaDasImagens {
  const pecas = ['base', 'luz', 'prato', 'travessao', 'alavanca', 'tampa', ...(modo === 'falsa' ? ['peca'] : ['peso', 'carga'])]
  return useImagensProntas(pecas.map((peca) => urlDaBalanca(material, peca)))
}
