import { useEffect, useState } from 'react'
import type { ModeloDeMaquina } from '../tipos'
import { imagensDoVisual, urlDaMaquina } from './imagens'

/** Todas as imagens já responderam; as que não vieram estão em `falharam`. */
export interface ImagensQueChegaram {
  modelo: ModeloDeMaquina
  falharam: ReadonlySet<string>
}

/**
 * Espera TODAS as imagens do visual (a base, as partes, os bocais e o que só aparece no fim) e diz quais falharam. Pelo
 * túnel cada uma chega na sua hora: mostrar a base antes deixava um buraco preto no lugar da parte que demorava.
 * `null` = ainda falta alguma.
 */
export function useImagensDaMaquina(modelo: ModeloDeMaquina): ImagensQueChegaram | null {
  const [chegada, setChegada] = useState<ImagensQueChegaram | null>(null)
  useEffect(() => {
    const ids = imagensDoVisual(modelo)
    const falharam = new Set<string>()
    let faltam = ids.length
    let desistiu = false
    const respondeu = (id: string, veio: boolean) => {
      if (desistiu) return
      if (!veio) falharam.add(id)
      faltam -= 1
      if (faltam === 0) setChegada({ modelo, falharam })
    }
    for (const id of ids) {
      const imagem = new Image()
      imagem.onload = () => respondeu(id, true)
      imagem.onerror = () => respondeu(id, false)
      imagem.src = urlDaMaquina(modelo, id) ?? ''
    }
    return () => {
      desistiu = true
    }
  }, [modelo])
  // A espera de outro modelo não conta: trocar o visual no editor volta a esperar.
  return chegada?.modelo === modelo ? chegada : null
}
