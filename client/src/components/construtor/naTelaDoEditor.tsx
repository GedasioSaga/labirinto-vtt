/** A PORTA DO CONSTRUTOR: a barra, a ficha e o que fica por cima do mapa só baixam na primeira vez em que o botão Cidade entra na mão. */
import { lazy, Suspense, type ComponentType } from 'react'
import { useMapStore } from '../../stores/mapStore'

const Barra = lazy(() => import('./BarraDoConstrutor'))
const Mapa = lazy(() => import('./ConstrutorNoMapa'))
const Ficha = lazy(() => import('./FichaDoConstrutor'))

function ComACidadeNaMao({ de: De }: { readonly de: ComponentType }) {
  const naMao = useMapStore((s) => s.activeTool === 'construtor')
  return naMao ? <Suspense fallback={null}><De /></Suspense> : null
}
export const BarraNoEditor = () => <ComACidadeNaMao de={Barra} />
export const ConstrutorNoMapa = () => <ComACidadeNaMao de={Mapa} />
export const FichaNoPainel = () => <ComACidadeNaMao de={Ficha} />
