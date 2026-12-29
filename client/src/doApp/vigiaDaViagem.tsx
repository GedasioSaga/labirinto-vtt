/**
 * VIGIA DA VIAGEM (27/12/2026, `regras/veiculo/viagem.ts`): sempre montado na tela do editor, sem desenho. Olha a posição dos
 * veículos com mapa de dentro, em todas as cenas da aventura, e escreve no `viagemStore` quais andam e o que as cenas de
 * dentro sentem. Pega o arrasto do mestre, o passo da jogadora e a patrulha: todos chegam aqui pela posição da ficha.
 *
 * Desfazer, refazer, trocar de cena e atravessar uma passagem mudam a posição sem viagem: só anotam o lugar novo.
 *
 * O METRÔ não é medido: o relógio dele já sabe a velocidade (`stores/trem/viagemDosTrens.ts`), e aqui as duas listas viram uma.
 */
import { useEffect } from 'react'
import { criarSomDaViagem } from '../lib/sons/viagem/somDaViagem'
import { criarMedidorDasViagens, type ViagensMedidas } from '../lib/veiculo/medidorDasViagens'
import { familiaDoFundo } from '../regras/fundoDaCena'
import { useAdventureStore } from '../stores/adventureStore'
import { cenasCarregadas } from '../stores/aventura/seletores'
import { mapChangeCause, useMapStore } from '../stores/mapStore'
import { viagemDosTrens } from '../stores/trem/viagemDosTrens'
import { useTrensStore } from '../stores/trensStore'
import { useViagemStore, viagemDaCenaAberta } from '../stores/viagemStore'

export function vigiarViagens(): () => void {
  const medidor = criarMedidorDasViagens()
  let espera: ReturnType<typeof setTimeout> | null = null
  let medidas: Pick<ViagensMedidas, 'ritmos' | 'porCena'> = { ritmos: new Map(), porCena: new Map() }
  // A store só avisa quem ouve quando a lista mudou de verdade: chamar a cada tique do trem sai barato.
  const contar = (): void => useViagemStore.getState().definir(medidas.ritmos, new Map([...medidas.porCena, ...viagemDosTrens()]))

  /** `contaPassos`: a diferença de posição desde a última olhada é viagem. */
  function olhar(contaPassos: boolean): void {
    if (espera !== null) clearTimeout(espera)
    espera = null
    const { activeSceneId, cache } = useAdventureStore.getState()
    const cenas = activeSceneId === null ? [] : cenasCarregadas(activeSceneId, useMapStore.getState().map, cache)
    const agora = Date.now()
    const { ritmos, porCena, conferirEm } = medidor.olhar(cenas, agora, () => contaPassos)
    medidas = { ritmos, porCena }
    contar()
    if (conferirEm !== null) espera = setTimeout(() => olhar(false), Math.max(0, conferirEm - agora))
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
  const soltarTrens = useTrensStore.subscribe((estado, antes) => {
    if (estado.trens !== antes.trens) contar()
  })
  olhar(false)
  return () => {
    soltarMapa()
    soltarAventura()
    soltarTrens()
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
