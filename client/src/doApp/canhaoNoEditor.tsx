import { useEffect, useMemo, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { BarraDoCanhao } from '../components/canhao/BarraDoCanhao'
import { CartaDoTiro } from '../components/canhao/CartaDoTiro'
import { PalcoDoCanhao } from '../components/canhao/PalcoDoCanhao'
import { TirosDeAntes } from '../components/canhao/TirosDeAntes'
import * as R from '../components/canhao/rotulosDoCanhao'
import { useMiraDoCanhao, type PecaNaMao, type TiroPedido } from '../components/canhao/useMiraDoCanhao'
import { bocaNoDesenho, canhaoDaPeca, canhaoLigado, esperaDoCanhao, frenteDaPeca, soltarTiro, tremorDaQueda } from '../regras/canhao'
import { acharCanhao } from '../regras/veiculo/canhoesDeBordo'
import { origemDoTiro, paredesDoTiro } from '../regras/paradaDoTiro'
import { tresQuartosAtivo } from '../lib/mobilia/vistaTresQuartos'
import { pisoDe } from '../lib/pisoDaEntidade'
import { useCanhaoStore } from '../stores/canhaoStore'
import { useMapStore } from '../stores/mapStore'
import { useAdventureStore } from '../stores/adventureStore'
import type { HostBridge } from '../net/hostBridge'
import type { MapData } from '../types/map'
import { gastarAAcaoDaVez } from './canhaoNaBatalha'
import { abrirCartaNaQueda, decisoesDaCarta, passaPorCima, trocarParedeDaCarta } from './cartasDoCanhao'

/**
 * O CANHÃO NA MÃO DO MESTRE (ideia 18; protótipo `docs/design/imersao/canhao/`). Com um canhão pego (o "Pegar o canhão"
 * da ficha do objeto), a mira do `useMiraDoCanhao` segue o mouse; o tiro vai à mesa pela ponte, cortado pela luz de cada
 * jogadora (`hostSession.tiroDeCanhao`), e o mestre recebe a carta: o dano só sai no "Aplicar".
 */
const SELETOR_DO_MAPA = '.lb-editor__canvas canvas[data-camera]'

/** O que o canhão da mão pede à ponte da sala. */
type PonteDoCanhao = Pick<HostBridge, 'tiroDeCanhao' | 'quedaDoCanhao' | 'tirarDoCanhao' | 'resultadoDoCanhao' | 'mapaDaBala'>

/** `mapaDaBala`: a mira do mestre para nas mesmas paredes em que a bala dele vai parar. */
function lerPeca(id: string, mapaDaBala: PonteDoCanhao['mapaDaBala']): PecaNaMao | null {
  const { map } = useMapStore.getState()
  const p = acharCanhao(map, id)
  if (p === undefined || !canhaoLigado(p)) return null
  return { canhao: canhaoDaPeca(p), origem: origemDoTiro(map, p), boca: bocaNoDesenho(p, tresQuartosAtivo(p, map.vistaDosMoveis)), frente: frenteDaPeca(p), paredes: paredesDoTiro(mapaDaBala(map, pisoDe(p)), p) }
}

const novoId = () => `canhao-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export function CanhaoNoEditor({ hostBridgeRef }: { hostBridgeRef: RefObject<PonteDoCanhao | null> }) {
  const pegado = useCanhaoStore((s) => s.pegado)
  const pegadoEm = useCanhaoStore((s) => s.pegadoEm)
  const largar = useCanhaoStore((s) => s.largar)
  const tiros = useCanhaoStore((s) => s.tiros)
  const cartas = useCanhaoStore((s) => s.cartas)
  const desfaziveis = useCanhaoStore((s) => s.desfaziveis)
  const disparo = useCanhaoStore((s) => (pegado === null ? undefined : s.disparos[pegado]))
  const grid = useMapStore((s) => s.map.grid)
  const tokens = useMapStore((s) => s.map.tokens)
  const objetos = useMapStore((s) => s.map.props)
  const pisoAtivo = useMapStore((s) => s.pisoAtivo)
  const fichas = useMemo(() => tokens.filter((t) => pisoDe(t) === pisoAtivo), [tokens, pisoAtivo])
  const pecas = useMemo(() => objetos.filter((p) => pisoDe(p) === pisoAtivo), [objetos, pisoAtivo])
  // A carta do tiro de outra cena lê o canhão do mapa de fundo: com uma na tela, ela acompanha as mudanças de lá.
  useAdventureStore((s) => (cartas.some((c) => c.naParede !== undefined && c.onde !== undefined) ? s.cache : null))
  // O de bordo nasce na leitura, guardado por mapa: o mesmo mapa devolve a mesma peça, e a tela não redesenha à toa.
  const canhaoPego = useMapStore((s) => (pegado === null ? undefined : acharCanhao(s.map, pegado)))

  useEffect(() => {
    // O "Tirar" da ficha do objeto e a queda da carta: a tela não fala com a rede, então a ponte entra por aqui.
    useCanhaoStore.setState({ tirar: (peca) => hostBridgeRef.current?.tirarDoCanhao(peca), caiu: (tiroId) => hostBridgeRef.current?.quedaDoCanhao(tiroId) })
  }, [hostBridgeRef])

  /** Sem sala aberta, as paredes do próprio mapa. */
  const mapaDaBala = (map: MapData, piso: number): MapData => hostBridgeRef.current?.mapaDaBala(map, piso) ?? map
  const aoAtirar = ({ canhao, origem, boca, ponto, casas, firmeza, paredes }: TiroPedido) => {
    if (pegado === null) return { ultimaQueda: 0 }
    const solto = soltarTiro(canhao, origem, { ponto, casas }, firmeza, Math.random, grid, paredes)
    const { quedas, miradas, rumos, voo } = solto
    const id = novoId()
    const tremor = tremorDaQueda(canhao.tremor, 0)
    const { map } = useMapStore.getState()
    const mapId = map.id
    const peca = acharCanhao(map, pegado)
    const piso = peca === undefined ? 0 : pisoDe(peca)
    const comum = { id, modelo: canhao.modelo, forma: canhao.forma, voo, area: canhao.area, origem: { x: origem.x, y: origem.y }, boca, quedas, efeitos: canhao.efeitos }
    useCanhaoStore.getState().disparou(pegado, solto.ultimaQueda)
    useCanhaoStore.getState().lancar({ ...comum, inicio: performance.now(), ...(tremor.px > 0 ? { tremor } : {}) })
    hostBridgeRef.current?.tiroDeCanhao({ ...comum, miradas, rumos, peca: pegado, mapId, tremor: canhao.tremor, inimigo: canhao.lado === 'inimigo' })
    abrirCartaNaQueda({ tiro: { id, peca: pegado, mapId, origem, quedas, miradas, rumos }, canhao, mapaDaBala: (m) => mapaDaBala(m, piso), titulo: canhao.lado === 'inimigo' ? R.TIRO_INIMIGO : R.TIRO_DO_MESTRE, ultimaQueda: solto.ultimaQueda, acao: gastarAAcaoDaVez(pegado) })
    return solto
  }
  const naMao = canhaoPego === undefined || !canhaoLigado(canhaoPego) ? null : canhaoDaPeca(canhaoPego)
  const prontoEm = naMao === null || disparo === undefined ? 0 : disparo.em + esperaDoCanhao(naMao, disparo.ultimaQueda) * 1000
  const { miraRef, atirar, leitura, falta } = useMiraDoCanhao({ peca: pegado, seletorDoMapa: SELETOR_DO_MAPA, grid, pegadoEm, lerPeca: (id) => lerPeca(id, mapaDaBala), aoAtirar, aoLargar: largar, prontoEm })

  const { aplicar, naoVale, desfazer } = decisoesDaCarta((tiroId, decisao) => hostBridgeRef.current?.resultadoDoCanhao(tiroId, decisao))
  const casca = document.querySelector<HTMLElement>('.lb-editor__canvas')
  return (
    <>
      <PalcoDoCanhao seletorDoMapa={SELETOR_DO_MAPA} tiros={tiros} grid={grid} miraRef={miraRef} fichas={fichas} pecas={pecas} />
      {casca !== null &&
        (naMao !== null || cartas.length > 0 || desfaziveis.length > 0) &&
        createPortal(
          <div className="lb-canhao-topo">
            {naMao !== null && <BarraDoCanhao key={pegado} nome={naMao.nome} forma={naMao.forma} leitura={leitura} falta={falta} onAtirar={atirar} onLargar={largar} />}
            {cartas.map((carta) => (
              <CartaDoTiro
                key={carta.id}
                carta={carta}
                onAplicar={() => aplicar(carta)}
                onNaoVale={() => naoVale(carta)}
                onDesfazer={() => desfazer(carta)}
                onFechar={() => useCanhaoStore.getState().fecharCarta(carta.id)}
                passaPorCima={passaPorCima(carta)}
                onParede={(passa) => trocarParedeDaCarta(carta, passa)}
              />
            ))}
            {desfaziveis.length > 0 && <TirosDeAntes tiros={desfaziveis} onDesfazer={desfazer} onEsquecer={useCanhaoStore.getState().esquecerDesfaziveis} />}
          </div>,
          casca,
        )}
    </>
  )
}
