/** O MAPA DO MUNDO NO EDITOR: o que entra no lugar do canvas, da barra, do zoom e das páginas Cena e Ficha. Só baixa numa cena de mundo. */
import { type ComponentProps, lazy, type RefObject, Suspense, useEffect, useRef } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { BarraDoLugar } from '../components/mundo/BarraDoLugar'
import { motivoDaFalhaDeArquivo, temPonteDoApp } from '../lib/foraDoApp'
import { imageExportFileName } from '../lib/mapImageExport'
import { saveMapImage } from '../lib/mapImageSave'
import type { HostBridge } from '../net/hostBridge'
import type { Bounds } from '../pixi/world'
import { useAdventureStore } from '../stores/adventureStore'
import { useObraDaCidade } from '../stores/cidade/obra'
import type { SoarAlarme } from '../stores/eventosDaAgenda'
import { useMapStore } from '../stores/mapStore'
import { useTelaDoMundo } from '../stores/mundo/telaDoMundo'
import { ligarTempoDaViagem } from '../stores/mundo/tempoDaViagem'
import { useToastStore } from '../stores/toastStore'
import { abrirLugarDoMundo, guardarACidade, origemNoMundo, sortearOutraCidade, trazerTodos, voltarAoMundo } from './lugarDoMundo'

const Mapa = lazy(() => import('../components/mundo/MapaDoMundo'))
const Zoom = lazy(() => import('../components/mundo/MapaDoMundo').then((m) => ({ default: m.ZoomDoMundo })))
const Barra = lazy(() => import('../components/mundo/BarraDoMundo').then((m) => ({ default: m.BarraDoMundo })))
const Painel = lazy(() => import('../components/mundo/PainelDoMundo').then((m) => ({ default: m.PainelDoMundo })))
const Cartao = lazy(() => import('../components/mundo/CartaoDoMundo').then((m) => ({ default: m.CartaoDoMundo })))

export function MapaDoMundoNoEditor({ obstaculos, soarAlarme }: { obstaculos: () => Bounds[]; soarAlarme: SoarAlarme | undefined }) {
  const alarme = useRef(soarAlarme)
  alarme.current = soarAlarme
  useEffect(() => ligarTempoDaViagem(() => alarme.current), [])
  return <Suspense fallback={null}><Mapa obstaculos={obstaculos} /></Suspense>
}
export const BarraDoMundoNoEditor = () => <Suspense fallback={null}><Barra /></Suspense>
export const ZoomDoMundoNoEditor = () => <Suspense fallback={null}><Zoom /></Suspense>

/** "Exportar imagem" do menu e o botão do painel: a folha inteira, com 4096 px de largura. */
export async function baixarImagemDoMundo(): Promise<void> {
  const { palco } = useTelaDoMundo.getState(), { push } = useToastStore.getState()
  if (!palco) return
  try {
    const salva = await saveMapImage(await palco.exportar(), imageExportFileName(useMapStore.getState().map.name))
    if (salva !== null) push('info', `Imagem exportada: ${salva}`)
  } catch (e) {
    palco.recado('A imagem não saiu.', true)
    push('error', `Não foi possível exportar a imagem: ${motivoDaFalhaDeArquivo(e, temPonteDoApp())}`)
  }
}

interface DoLivro { caminhoDoMapa: string | null; ponte: RefObject<HostBridge | null>; salaAberta: boolean }
/** As páginas do livro numa cena de mundo. */
export function paginasDoMundo({ caminhoDoMapa, ponte, salaAberta }: DoLivro) {
  const trazer = (): void => {
    const { mundo } = useTelaDoMundo.getState(), cena = useMapStore.getState().map.mundo, l = mundo?.lugares.find((q) => q.tipo === 'capital') ?? mundo?.lugares[0], onde = cena?.grupo ?? l
    if (ponte.current && onde) trazerTodos(ponte.current, { x: onde.x, y: onde.y })
  }
  const levar = (id: string): void => {
    if (!abrirLugarDoMundo(id, caminhoDoMapa) || !ponte.current) return
    const origem = origemNoMundo(useMapStore.getState().map, useAdventureStore.getState())
    if (origem) trazerTodos(ponte.current, origem.chegada)
  }
  return {
    cena: <Suspense fallback={null}><Painel aoBaixarImagem={() => void baixarImagemDoMundo()} aoTrazerGrupo={salaAberta ? trazer : undefined} /></Suspense>,
    ficha: <Suspense fallback={null}><Cartao aoAbrirLugar={(id) => void abrirLugarDoMundo(id, caminhoDoMapa)} aoLevarGrupo={salaAberta ? levar : undefined} /></Suspense>,
  }
}

/** A barra da cena que nasceu de um lugar do mundo. Nas outras não há nada aqui. */
export function BarraDoLugarNoEditor({ ponte, salaAberta }: Pick<DoLivro, 'ponte' | 'salaAberta'>) {
  const map = useMapStore((s) => s.map), aventura = useAdventureStore(useShallow(({ cache, adventure }) => ({ cache, adventure }))), erguendo = useObraDaCidade((s) => s.obra !== null)
  const origem = origemNoMundo(map, aventura), vaga = origem && aventura.cache[origem.mundoId], mundo = vaga?.status === 'ok' ? vaga.map.mundo : undefined
  if (!origem || !mundo) return null
  const props: ComponentProps<typeof BarraDoLugar> = {
    mundo: origem.nomeDoMundo, cidade: map.cidade ? { guardada: mundo.sementesDasCidades?.[origem.lugarId] === map.cidade.semente, erguendo } : null,
    aoVoltar: () => voltarAoMundo(origem), aoSortear: sortearOutraCidade, aoGuardar: () => guardarACidade(origem),
    aoTrazer: salaAberta ? () => { if (ponte.current) trazerTodos(ponte.current, origem.chegada) } : undefined,
  }
  return <BarraDoLugar {...props} />
}
