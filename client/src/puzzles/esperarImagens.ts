import { useEffect, useState } from 'react'

/** Depois disto a tela diz que está demorando. Ela segue esperando: painel pela metade não se joga. */
const DEMORA_MS = 8_000

export interface EsperaDasImagens {
  /** Todas chegaram (ou falharam). */
  pronto: boolean
  demora: boolean
}

/** Espera todas as imagens de um painel: pelo túnel cada uma chega na sua hora, e sem uma delas a pista fica errada. */
export function useImagensProntas(urls: readonly string[]): EsperaDasImagens {
  const chave = urls.join('|')
  const [pronta, setPronta] = useState('')
  const [lenta, setLenta] = useState('')
  useEffect(() => {
    let desistiu = false
    const lista = chave.split('|')
    let faltam = lista.length
    const aviso = window.setTimeout(() => setLenta(chave), DEMORA_MS)
    const respondeu = () => {
      faltam -= 1
      if (faltam > 0 || desistiu) return
      window.clearTimeout(aviso)
      setPronta(chave)
    }
    for (const url of lista) {
      const imagem = new Image()
      // Quem abriu o puzzle olha para ele: estas passam na frente do que o mapa ainda carrega por trás.
      imagem.fetchPriority = 'high'
      imagem.onload = respondeu
      imagem.onerror = respondeu
      imagem.src = url
    }
    return () => {
      desistiu = true
      window.clearTimeout(aviso)
    }
  }, [chave])
  return { pronto: pronta === chave, demora: lenta === chave }
}
