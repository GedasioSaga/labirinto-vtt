import { useEffect, type RefObject } from 'react'
import { useAdventureStore } from '../../stores/adventureStore'
import { usePainelAoLado } from './estado'

/**
 * O QUE ESTAVA NO MEIO DO MAPA CONTINUA NO MEIO. O painel cobre um lado e os
 * livros saem do outro: sem isto, a cena que o mestre olhava ia parar embaixo
 * do painel. Ao abrir, a vista anda até o meio do que sobrou; ao fechar, volta
 * o mesmo tanto, também se o mestre andou pelo mapa nesse meio tempo.
 *
 * `vao` = um elemento vazio do tamanho do mapa livre, pelas mesmas variáveis
 * dos livros: elas mudam de uma vez, enquanto as páginas ainda deslizam.
 */
export function useMapaNoMeio(vao: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    let andou = 0
    const meio = (): number => {
      const caixa = vao.current?.getBoundingClientRect()
      return caixa === undefined ? 0 : caixa.left + caixa.width / 2
    }
    // A loja avisa antes de o React desenhar: aqui o vão ainda é o de antes.
    return usePainelAoLado.subscribe((agora, antes) => {
      if (agora.aberto === antes.aberto) return
      const era = meio()
      requestAnimationFrame(() => {
        const x = agora.aberto ? Math.round(meio() - era) : -andou
        andou = agora.aberto ? x : 0
        if (x !== 0) useAdventureStore.setState({ cameraRequest: { camera: null, passo: { x, suave: !agora.peloTeclado } } })
      })
    })
  }, [vao])
}
