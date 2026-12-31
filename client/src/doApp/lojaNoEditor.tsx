import { lazy, Suspense } from 'react'
import { useTelaDaLojaStore } from '../stores/telaDaLojaStore'

/** A arte e a tela da loja só baixam quando o mestre abre uma. */
const TelaDaLoja = lazy(() => import('../components/loja/TelaDaLoja'))

/** A loja aberta por cima do editor, pela ficha do ponto ou pela População. */
export function LojaNoEditor() {
  const pinId = useTelaDaLojaStore((s) => s.pinId)
  const { fechar } = useTelaDaLojaStore.getState()
  return pinId === null ? null : (
    <Suspense fallback={null}>
      <TelaDaLoja key={pinId} pinId={pinId} aoFechar={fechar} />
    </Suspense>
  )
}
