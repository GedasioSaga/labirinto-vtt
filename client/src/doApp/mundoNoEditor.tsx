/** O MAPA DO MUNDO NO EDITOR: o que entra no lugar do canvas, da barra, do zoom e das páginas Cena e Ficha. Só baixa numa cena de mundo. */
import { lazy, type RefObject, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { BarraDoLugar, type DaBarraDoLugar } from '../components/mundo/BarraDoLugar'
import type { CenaComMundo } from '../components/mundo/MundoSemSair'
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
import type { MundoDaCena } from '../types/mapa/mundo'
import { abrirLugarDoMundo, fundarCidade, guardarACidade, origemNoMundo, receitaDoLugar, sortearOutraCidade, trazerTodos, irAoMundo, voltarAoMundo } from './lugarDoMundo'

const Mapa = lazy(() => import('../components/mundo/MapaDoMundo'))
const Zoom = lazy(() => import('../components/mundo/MapaDoMundo').then((m) => ({ default: m.ZoomDoMundo })))
const Barra = lazy(() => import('../components/mundo/BarraDoMundo').then((m) => ({ default: m.BarraDoMundo })))
const Painel = lazy(() => import('../components/mundo/PainelDoMundo').then((m) => ({ default: m.PainelDoMundo })))
const Cartao = lazy(() => import('../components/mundo/CartaoDoMundo').then((m) => ({ default: m.CartaoDoMundo })))
const MundoSemSair = lazy(() => import('../components/mundo/MundoSemSair'))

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

/** A receita da cidade que devia estar aqui e não está. Só pergunta ao mundo enquanto ela falta. */
function useCidadeQueFalta(mundo: MundoDaCena | undefined, lugarId: string | null): string | null {
  const [achada, setAchada] = useState<{ lugarId: string; receita: string | null } | null>(null)
  useEffect(() => {
    if (!mundo || lugarId === null) return
    let valendo = true
    receitaDoLugar(mundo, lugarId).then((receita) => { if (valendo) setAchada({ lugarId, receita }) }).catch(() => { if (valendo) setAchada(null) })
    return () => { valendo = false }
  }, [mundo, lugarId])
  return mundo && achada?.lugarId === lugarId ? achada.receita : null
}

/** A barra da cena com um mapa do mundo na campanha. Sem nenhum, e no próprio mapa, não há nada aqui. */
export function BarraDoLugarNoEditor({ ponte, salaAberta }: Pick<DoLivro, 'ponte' | 'salaAberta'>) {
  const map = useMapStore((s) => s.map), aventura = useAdventureStore(useShallow(({ cache, adventure, activeSceneId }) => ({ cache, adventure, activeSceneId }))), erguendo = useObraDaCidade((s) => s.obra !== null)
  const origem = origemNoMundo(map, aventura), vaga = origem && aventura.cache[origem.mundoId], mundo = vaga?.status === 'ok' ? vaga.map.mundo : undefined
  const pronta = map.cidade?.pronta, lugarId = origem?.lugarId ?? null, falta = useCidadeQueFalta(pronta || erguendo ? undefined : mundo, lugarId)
  const [olhando, setOlhando] = useState(false), nomes = aventura.adventure?.scenes, deOnde = origem?.mundoId
  // O mundo de onde a cena veio é o que abre primeiro.
  const mundos = useMemo((): CenaComMundo[] => (nomes ?? []).flatMap(({ id, name }) => { const v = aventura.cache[id]; return v?.status === 'ok' && v.map.mundo ? [{ id, nome: name, mundo: v.map.mundo }] : [] }).sort((a, b) => Number(b.id === deOnde) - Number(a.id === deOnde)), [nomes, aventura.cache, deOnde])
  if ((map.mundo && !origem) || mundos.length === 0) return null
  const aoOlhar = (): void => setOlhando(true)
  const props: DaBarraDoLugar = !origem || !mundo ? { mundo: null, cidade: null, erguendo, aoOlhar } : {
    mundo: origem.nomeDoMundo, aoOlhar, cidade: pronta ? { guardada: lugarId === null ? null : mundo.sementesDasCidades?.[lugarId] === pronta.semente } : null, erguendo, aoErguer: falta === null ? undefined : () => fundarCidade(falta, true),
    aoVoltar: () => voltarAoMundo(origem), aoSortear: sortearOutraCidade, aoGuardar: () => guardarACidade(origem),
    aoTrazer: salaAberta ? () => { if (ponte.current) trazerTodos(ponte.current, origem.chegada) } : undefined,
  }
  return (
    <>
      <BarraDoLugar {...props} />
      {olhando && <Suspense fallback={null}><MundoSemSair cenas={mundos} aoIr={(id) => { setOlhando(false); irAoMundo(id) }} aoFechar={() => setOlhando(false)} /></Suspense>}
    </>
  )
}
