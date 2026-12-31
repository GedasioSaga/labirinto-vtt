/**
 * O PINO NA PONTA DO MOUSE, no editor: segue a mão (`stores/maoDosPinosStore.ts`) enquanto ela segura um pino, cresce o que está debaixo do mouse e
 * balança o que acabou de cravar. O ouvinte é da janela, porque o pino pode sair da bandeja arrastado, antes de o mouse entrar no mapa.
 */
import { pinoSolto } from '../../regras/pinos/vista'
import { useMaoDosPinos } from '../../stores/maoDosPinosStore'
import { useMapStore } from '../../stores/mapStore'
import type { Point } from '../world'
import type { CamadaDePinos } from './camadaDePinos'

export function ligarAMaoDosPinos(canvas: HTMLElement, camada: CamadaDePinos): void {
  let ultimo: Point | null = null
  const noMundo = ({ clientX, clientY }: PointerEvent): Point | null => {
    const quadro = canvas.getBoundingClientRect()
    if (clientX < quadro.left || clientY < quadro.top || clientX > quadro.right || clientY > quadro.bottom) return null
    const { x, y, scale } = useMapStore.getState().camera
    return { x: (clientX - quadro.left - x) / scale, y: (clientY - quadro.top - y) / scale }
  }
  const mostrar = (): void => {
    const { mao } = useMaoDosPinos.getState()
    camada.porNaMao(mao === null ? null : pinoSolto({ ...mao.molde, id: 'mao', x: 0, y: 0 }), ultimo)
  }
  const mexer = (event: PointerEvent): void => {
    ultimo = noMundo(event)
    if (useMaoDosPinos.getState().mao !== null) mostrar()
    else if (event.target === canvas || ultimo === null) camada.apontar(ultimo)
    else camada.apontar(null)
  }
  const parar = useMaoDosPinos.subscribe((agora, antes) => {
    if (agora.mao !== antes.mao) mostrar()
    // O pino entra na lista e só depois é pintado: a cravada espera a pintura dele.
    if (agora.cravado !== null && agora.cravado !== antes.cravado) {
      const { id } = agora.cravado
      requestAnimationFrame(() => camada.animar(id, 'crava'))
    }
  })
  window.addEventListener('pointermove', mexer)
  camada.no.once('destroyed', () => {
    window.removeEventListener('pointermove', mexer)
    parar()
  })
  mostrar()
}
