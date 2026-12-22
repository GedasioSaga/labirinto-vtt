/**
 * PÔR, TIRAR E TROCAR NA BARRA (22/12/2026, item 45), com o aviso e o "Desfazer". Um lugar só para o arrasto nativo, o
 * arrasto de ponteiro (cenas e personagens), o "Pôr aqui" e o "Levar à barra" dos dados.
 */
import { alvoDaCasa } from '../../lib/barraDoMestre/alvo'
import { comACena, type ArrastoLido, type ItemDaBarra } from '../../lib/barraDoMestre/arrasto'
import { CASAS_DA_PAGINA, type CasaDaBarra, type LugarNaBarra } from '../../lib/barraDoMestre/tipos'
import { useAdventureStore } from '../../stores/adventureStore'
import { useBarraDoMestreStore, type AlvoDoGesto } from '../../stores/barraDoMestreStore'
import { useToastStore } from '../../stores/toastStore'
import { mundoDeAgora } from './mundoDaBarra'

const AVISO_COM_DESFAZER_MS = 6000

const casasDaAventura = (): readonly CasaDaBarra[] => useAdventureStore.getState().adventure?.barra ?? []
const naCasa = (lugar: LugarNaBarra): CasaDaBarra | undefined => casasDaAventura().find((c) => c.pagina === lugar.pagina && c.casa === lugar.casa)

const nomeAtual = (item: ItemDaBarra): string => alvoDaCasa(item, mundoDeAgora()).nome

function primeiraVazia(pagina: number): number | null {
  const ocupadas = new Set(casasDaAventura().filter((c) => c.pagina === pagina).map((c) => c.casa))
  for (let casa = 0; casa < CASAS_DA_PAGINA; casa += 1) if (!ocupadas.has(casa)) return casa
  return null
}

function avisar(texto: string, desfazer?: () => void): void {
  useToastStore.getState().push('info', texto, desfazer === undefined ? undefined : AVISO_COM_DESFAZER_MS, {
    chave: 'barra:mudou',
    ...(desfazer === undefined ? {} : { actions: [{ label: 'Desfazer', run: desfazer }] }),
  })
}

/** O id da cena aberta; o mapa que ainda não é aventura vira uma, porque a barra mora nela. */
export function cenaDaBarra(): string {
  if (useAdventureStore.getState().activeSceneId === null) useAdventureStore.getState().virarAventura(null)
  return useAdventureStore.getState().activeSceneId ?? ''
}

export function porNaCasa(levado: ItemDaBarra, alvo: AlvoDoGesto): void {
  if (alvo.tipo === 'pagina') return
  const item: ItemDaBarra = { nome: levado.nome, acao: comACena(levado.acao, cenaDaBarra()) }
  const { pagina, ligada, travada, mudar } = useBarraDoMestreStore.getState()
  if (travada) {
    useToastStore.getState().push('info', 'A barra de atalhos está travada.', AVISO_COM_DESFAZER_MS, { chave: 'barra:mudou', actions: [{ label: 'Destravar', run: () => mudar({ travada: false }) }] })
    return
  }
  const casa = alvo.tipo === 'casa' ? alvo.casa : primeiraVazia(pagina)
  if (casa === null) {
    avisar('Esta página da barra está cheia. Solte em cima de uma casa para trocar, ou vire a página.')
    return
  }
  const antes = naCasa({ pagina, casa })
  const nome = nomeAtual(item)
  if (!useAdventureStore.getState().porNaBarra({ pagina, casa, nome, acao: item.acao })) return
  if (!ligada) {
    mudar({ ligada: true })
    avisar(`${nome} está na barra. Clique na casa ou aperte Shift+${teclaDaCasa(casa)}.`)
  } else if (antes !== undefined) {
    avisar(`${nome} entrou no lugar de ${nomeAtual(antes)}.`, () => void useAdventureStore.getState().porNaBarra(antes))
  }
}

/** O que caiu do arrasto nativo: algo novo, uma casa mudando de lugar, ou o que não cabe. */
export function soltarNaCasa(lido: ArrastoLido, alvo: AlvoDoGesto): void {
  if (lido.tipo === 'recusa') avisar(lido.aviso)
  else if (lido.tipo === 'item') porNaCasa(lido.item, alvo)
  else if (alvo.tipo === 'casa') useAdventureStore.getState().trocarNaBarra(lido.de, { pagina: useBarraDoMestreStore.getState().pagina, casa: alvo.casa })
}

export function tirarDaCasa(lugar: LugarNaBarra): void {
  const saiu = useAdventureStore.getState().tirarDaBarra(lugar.pagina, lugar.casa)
  if (saiu === null) return
  const nome = nomeAtual(saiu)
  avisar(`${nome} saiu da barra.`, () => {
    // Outro atalho pode ter entrado ali enquanto o aviso esperava: quem volta não o derruba.
    const casa = naCasa(saiu) === undefined ? saiu.casa : primeiraVazia(saiu.pagina)
    if (casa === null) avisar(`${nome} não voltou: a página está cheia.`)
    else useAdventureStore.getState().porNaBarra({ ...saiu, casa })
  })
}

/** A tecla da casa: 1 a 9 e o 0 na décima, como na fileira do teclado. */
export function teclaDaCasa(casa: number): string {
  return String((casa + 1) % CASAS_DA_PAGINA)
}
