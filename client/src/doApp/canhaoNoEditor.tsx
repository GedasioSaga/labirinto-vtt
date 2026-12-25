import { useEffect, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { BarraDoCanhao } from '../components/canhao/BarraDoCanhao'
import { CartaDoTiro } from '../components/canhao/CartaDoTiro'
import { PalcoDoCanhao } from '../components/canhao/PalcoDoCanhao'
import * as R from '../components/canhao/rotulosDoCanhao'
import { useMiraDoCanhao, type PecaNaMao, type TiroPedido } from '../components/canhao/useMiraDoCanhao'
import { atingidos, bocaDoCanhao, canhaoLigado, frenteDaPeca, resolverCanhao, soltarTiro, tremorDaQueda } from '../regras/canhao'
import { useCanhaoStore, type CartaDoTiro as Carta } from '../stores/canhaoStore'
import { useMapStore } from '../stores/mapStore'
import type { HostBridge } from '../net/hostBridge'

/**
 * O CANHÃO NA MÃO DO MESTRE (ideia 18; protótipo `docs/design/imersao/canhao/`). Com um canhão pego (o "Pegar o canhão"
 * da ficha do objeto), a mira do `useMiraDoCanhao` segue o mouse; o tiro vai à mesa pela ponte, cortado pela luz de cada
 * jogadora (`hostSession.tiroDeCanhao`), e o mestre recebe a carta: o dano só sai no "Aplicar".
 */
const SELETOR_DO_MAPA = '.lb-editor__canvas canvas[data-camera]'

function lerPeca(id: string): PecaNaMao | null {
  const p = useMapStore.getState().map.props.find((x) => x.id === id)
  return p === undefined || !canhaoLigado(p) ? null : { canhao: resolverCanhao(p.canhao), origem: bocaDoCanhao(p), frente: frenteDaPeca(p) }
}

const novoId = () => `canhao-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export function CanhaoNoEditor({ hostBridgeRef }: { hostBridgeRef: RefObject<Pick<HostBridge, 'tiroDeCanhao' | 'tirarDoCanhao'> | null> }) {
  const pegado = useCanhaoStore((s) => s.pegado)
  const pegadoEm = useCanhaoStore((s) => s.pegadoEm)
  const largar = useCanhaoStore((s) => s.largar)
  const tiros = useCanhaoStore((s) => s.tiros)
  const cartas = useCanhaoStore((s) => s.cartas)
  const grid = useMapStore((s) => s.map.grid)
  const canhaoPego = useMapStore((s) => (pegado === null ? undefined : s.map.props.find((x) => x.id === pegado)?.canhao))

  useEffect(() => {
    // O "Tirar" da ficha do objeto: a tela não fala com a rede, então a ponte entra por aqui.
    useCanhaoStore.setState({ tirar: (peca) => hostBridgeRef.current?.tirarDoCanhao(peca) })
  }, [hostBridgeRef])

  const aoAtirar = ({ canhao, origem, ponto, casas, firmeza }: TiroPedido) => {
    if (pegado === null) return { espera: 0, ultimaQueda: 0 }
    const solto = soltarTiro(canhao, origem, { ponto, casas }, firmeza, Math.random, grid)
    const { quedas, voo } = solto
    const id = novoId()
    const tremor = tremorDaQueda(canhao.tremor, 0)
    const comum = { id, modelo: canhao.modelo, forma: canhao.forma, voo, area: canhao.area, origem, quedas }
    useCanhaoStore.getState().lancar({ ...comum, inicio: performance.now(), ...(tremor.px > 0 ? { tremor } : {}) })
    hostBridgeRef.current?.tiroDeCanhao({ ...comum, peca: pegado, mapId: useMapStore.getState().map.id, tremor: canhao.tremor })
    window.setTimeout(() => {
      const { tokens } = useMapStore.getState().map
      const pegos = atingidos(canhao, origem, quedas, tokens, grid)
      useCanhaoStore.getState().abrirCarta({
        id,
        titulo: R.TIRO_DO_MESTRE,
        estado: 'pendente',
        atingidos: pegos.map((a) => {
          const t = tokens.find((x) => x.id === a.id)
          return { id: a.id, nome: t?.name ?? '?', dano: a.dano, semBarra: t?.health == null }
        }),
      })
    }, solto.ultimaQueda * 1000)
    return solto
  }
  const { miraRef, atirar, leitura } = useMiraDoCanhao({ peca: pegado, seletorDoMapa: SELETOR_DO_MAPA, grid, pegadoEm, lerPeca, aoAtirar, aoLargar: largar })

  const aplicar = (carta: Carta, sinal: 1 | -1) =>
    useMapStore.getState().aplicarDanoDoCanhao(carta.atingidos.filter((a) => !a.semBarra).map((a) => ({ id: a.id, dano: a.dano * sinal })))
  const casca = document.querySelector<HTMLElement>('.lb-editor__canvas')
  const naMao = canhaoPego === undefined ? null : resolverCanhao(canhaoPego)
  return (
    <>
      <PalcoDoCanhao seletorDoMapa={SELETOR_DO_MAPA} tiros={tiros} grid={grid} miraRef={miraRef} />
      {casca !== null &&
        (naMao !== null || cartas.length > 0) &&
        createPortal(
          <div className="lb-canhao-topo">
            {naMao !== null && <BarraDoCanhao key={pegado} nome={naMao.nome} forma={naMao.forma} leitura={leitura} onAtirar={atirar} onLargar={largar} />}
            {cartas.map((carta) => (
              <CartaDoTiro
                key={carta.id}
                carta={carta}
                onAplicar={() => {
                  aplicar(carta, 1)
                  useCanhaoStore.getState().marcarCarta(carta.id, 'aplicado')
                }}
                onNaoVale={() => useCanhaoStore.getState().marcarCarta(carta.id, 'nao-vale')}
                onDesfazer={() => {
                  aplicar(carta, -1)
                  useCanhaoStore.getState().fecharCarta(carta.id)
                }}
                onFechar={() => useCanhaoStore.getState().fecharCarta(carta.id)}
              />
            ))}
          </div>,
          casca,
        )}
    </>
  )
}
