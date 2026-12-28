/**
 * VIGIA DA VIAGEM (27/12/2026, `regras/veiculo/viagem.ts`): sempre montado na tela do editor, sem desenho. Olha a posição dos
 * veículos com mapa de dentro, em todas as cenas da aventura, e escreve no `viagemStore` quais andam e o que as cenas de
 * dentro sentem. Pega o arrasto do mestre, o passo da jogadora e a patrulha: todos chegam aqui pela posição da ficha.
 *
 * Desfazer, refazer, trocar de cena e atravessar uma passagem mudam a posição sem viagem: só anotam o lugar novo.
 */
import { useEffect } from 'react'
import { criarSomDaViagem } from '../lib/sons/viagem/somDaViagem'
import { cenasDeDentro, veiculosComPorta } from '../lib/veiculo/mapaDeDentro'
import { familiaDoFundo } from '../regras/fundoDaCena'
import { comPasso, medir, ritmoQueVale, VEICULO_PARADO, viagemDaCena, viagemDe, type MedidaDoVeiculo, type RitmoDoVeiculo, type ViagemDaCena } from '../regras/veiculo/viagem'
import { useAdventureStore } from '../stores/adventureStore'
import { cenasCarregadas } from '../stores/aventura/seletores'
import { mapChangeCause, useMapStore } from '../stores/mapStore'
import { useViagemStore, viagemDaCenaAberta } from '../stores/viagemStore'

interface VeiculoVisto {
  readonly cena: string
  readonly x: number
  readonly y: number
  readonly medida: MedidaDoVeiculo
}

export function vigiarViagens(): () => void {
  let vistos = new Map<string, VeiculoVisto>()
  let espera: ReturnType<typeof setTimeout> | null = null

  /** `contaPassos`: a diferença de posição desde a última olhada é viagem. */
  function olhar(contaPassos: boolean): void {
    if (espera !== null) clearTimeout(espera)
    espera = null
    const { activeSceneId, cache } = useAdventureStore.getState()
    const cenas = activeSceneId === null ? [] : cenasCarregadas(activeSceneId, useMapStore.getState().map, cache)
    const agora = Date.now()
    const deAgora = new Map<string, VeiculoVisto>()
    const ritmos = new Map<string, RitmoDoVeiculo>()
    const porCena = new Map<string, ViagemDaCena>()
    let conferirEm = Number.POSITIVE_INFINITY
    for (const { cena, token } of veiculosComPorta(cenas)) {
      if (cena.sceneId === null) continue
      const antes = vistos.get(token.id)
      const casas = contaPassos && antes?.cena === cena.sceneId ? Math.hypot(token.x - antes.x, token.y - antes.y) / cena.map.grid : 0
      const comOPasso = casas > 0 ? comPasso(antes?.medida ?? VEICULO_PARADO, casas, agora) : (antes?.medida ?? VEICULO_PARADO)
      const { medida, conferirEm: volta } = medir(comOPasso, agora)
      if (volta !== null) conferirEm = Math.min(conferirEm, volta)
      deAgora.set(token.id, { cena: cena.sceneId, x: token.x, y: token.y, medida })
      const viagem = token.veiculo?.viagem
      const ritmo = ritmoQueVale(viagemDe(viagem).modo, medida.ritmo)
      if (ritmo === 0) continue
      ritmos.set(token.id, ritmo)
      const sente = viagemDaCena(viagem, medida.ritmo)
      if (sente !== null) for (const dentro of cenasDeDentro(cenas, cena.sceneId, token)) porCena.set(dentro, sente)
    }
    vistos = deAgora
    useViagemStore.getState().definir(ritmos, porCena)
    if (conferirEm < Number.POSITIVE_INFINITY) espera = setTimeout(() => olhar(false), Math.max(0, conferirEm - agora))
  }

  /** O mapa e a cena aberta trocam em duas gravações: no meio delas a conta juntaria o mapa de uma com o nome da outra. */
  function olharDepois(): void {
    if (espera !== null) clearTimeout(espera)
    espera = setTimeout(() => olhar(false), 0)
  }

  const soltarMapa = useMapStore.subscribe((estado, antes) => {
    if (estado.map.id !== antes.map.id) return olharDepois()
    if (estado.map.tokens === antes.map.tokens && estado.map.pins === antes.map.pins) return
    olhar(mapChangeCause(estado, antes) === 'edit')
  })
  const soltarAventura = useAdventureStore.subscribe((estado, antes) => {
    if (estado.activeSceneId !== antes.activeSceneId) return olharDepois()
    if (estado.cache !== antes.cache) olhar(true)
  })
  olhar(false)
  return () => {
    soltarMapa()
    soltarAventura()
    if (espera !== null) clearTimeout(espera)
    useViagemStore.getState().reset()
  }
}

/** O mestre ouve a viagem da cena que tem aberta, como quem está lá dentro. */
function ouvirAViagem(): () => void {
  const som = criarSomDaViagem()
  const acertar = () => {
    const { ladoDeFora } = useMapStore.getState().map
    som.atualizar(viagemDaCenaAberta(), familiaDoFundo(ladoDeFora?.desligado === true ? undefined : ladoDeFora?.paisagem))
  }
  const soltar = [
    useViagemStore.subscribe(acertar),
    useMapStore.subscribe((estado, antes) => {
      if (estado.map.ladoDeFora !== antes.map.ladoDeFora || estado.map.id !== antes.map.id) acertar()
    }),
    useAdventureStore.subscribe((estado, antes) => {
      if (estado.activeSceneId !== antes.activeSceneId) acertar()
    }),
  ]
  acertar()
  return () => {
    for (const parar of soltar) parar()
    som.destruir()
  }
}

export function VigiaDaViagem() {
  useEffect(() => vigiarViagens(), [])
  useEffect(() => ouvirAViagem(), [])
  return null
}
