import { useEffect, useRef } from 'react'
import { TODA_A_MESA } from '../../../lib/sons/aoVivo/naoTocouNaMesa'
import { useSonsNaMesaStore } from '../../../stores/sonsNaMesaStore'

/**
 * Quanto o "Não tocou para N" ainda fica depois que o som acabou. Não some junto com ele: o efeito curto dura 1 ou 2 s,
 * a tela que esperava o clique só desiste aos 2 s, e o aviso nunca daria para ler.
 */
export const AVISO_DO_SOM_QUE_ACABOU_MS = 8_000

/**
 * O AVISO DO SOM QUE ACABOU VENCE (24/12/2026): sem nada tocando, a linha não segue dizendo quem não ouviu. `soando` são
 * os toques do motor do mestre, que toca o mesmo que a mesa. O vídeo que o YouTube recusa fica: ele não vai tocar mesmo.
 * `esquecer` nulo (a janela dos sons) = quem vence os avisos é a página do app.
 */
export function useAvisosQueVencem(soando: ReadonlyMap<string, unknown>, esquecer: ((somId: string) => void) | null): void {
  const naoTocou = useSonsNaMesaStore((estado) => estado.naoTocou)
  const relogios = useRef(new Map<string, number>())
  useEffect(() => {
    if (esquecer === null) return
    const acabaram = new Set(Object.entries(naoTocou).flatMap(([somId, falhas]) => (soando.has(somId) || falhas.some(({ quem }) => quem === TODA_A_MESA) ? [] : [somId])))
    for (const [somId, relogio] of relogios.current) {
      if (acabaram.has(somId)) continue
      window.clearTimeout(relogio)
      relogios.current.delete(somId)
    }
    for (const somId of acabaram) {
      if (relogios.current.has(somId)) continue
      const vencer = () => {
        relogios.current.delete(somId)
        esquecer(somId)
      }
      relogios.current.set(somId, window.setTimeout(vencer, AVISO_DO_SOM_QUE_ACABOU_MS))
    }
  }, [naoTocou, soando, esquecer])
  useEffect(() => {
    const vivos = relogios.current
    return () => {
      for (const relogio of vivos.values()) window.clearTimeout(relogio)
      vivos.clear()
    }
  }, [])
}
