/**
 * VIGIA DA GRADE (ideia 8 do dono, 26/12/2026; regra em `regras/abreEFecha/`): sempre montado na tela do editor, sem desenho. A peça em
 * que o mestre ligou o dano fechou em cima de alguém: a Caixa pergunta "A grade pegou Fulano. [Dano 5] [Nada]". O empurrão já saiu
 * com a troca; o dano só sai no clique do mestre, e volta pelo "Desfazer" do aviso da vida.
 *
 * A PONTE QUE ESPERA (29/12/2026): mandada subir com gente em cima, ela avisa quem a segura e sobe sozinha quando esvazia, na cena
 * aberta e nas de fundo, fora do Ctrl+Z (é o mundo que anda, não o mestre). O aviso sai quando a espera acaba, como quer que acabe.
 */
import { useEffect } from 'react'
import { abreEFechaLigado, passagemFechada } from '../regras/abreEFecha/estado'
import { passagemNoComeco } from '../regras/abreEFecha/textos'
import { comEsperasDaPonte, comPassagemNoMapa, fichasSobAFolha, quemEstaNaPonte } from '../regras/abreEFecha/trocar'
import { useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import { mudarVidaDosTokens } from '../stores/vidaPeloMenu'
import type { MapData, Prop, Token } from '../types/map'

const espera = (prop: Prop | undefined): boolean => prop?.abreEFecha?.espera === true

/** Os avisos de espera na tela, pela ponte de cada um. */
type Avisos = Map<string, { id: string; mapaId: string; propId: string }>

const cenaDeFundo = (mapaId: string): { sceneId: string; map: MapData } | null => {
  for (const [sceneId, slot] of Object.entries(useAdventureStore.getState().cache)) if (slot.status === 'ok' && slot.map.id === mapaId) return { sceneId, map: slot.map }
  return null
}

/** Na cena aberta é um clique do mestre (Ctrl+Z); na de fundo, onde ele não está, é o mundo que anda. */
function desistir(mapaId: string, propId: string): void {
  const { map, moverPassagem } = useMapStore.getState()
  if (map.id === mapaId) {
    if (espera(map.props.find((p) => p.id === propId))) moverPassagem(propId)
    return
  }
  const cena = cenaDeFundo(mapaId)
  if (cena !== null) useAdventureStore.getState().applyPlayerChangeToBackgroundScene(cena.sceneId, (m) => (espera(m.props.find((p) => p.id === propId)) ? comPassagemNoMapa(m, propId, true) : m))
}

/** Subiu, o mestre desistiu, a ponte foi baixada ou apagada: o aviso de quem não espera mais sai. A cena fora da memória fica como está. */
function tirarOsVencidos(avisos: Avisos): void {
  if (avisos.size === 0) return
  const { map: aberta } = useMapStore.getState()
  for (const [chave, { id, mapaId, propId }] of avisos) {
    const map = aberta.id === mapaId ? aberta : cenaDeFundo(mapaId)?.map
    if (map === undefined || espera(map.props.find((p) => p.id === propId))) continue
    avisos.delete(chave)
    useToastStore.getState().dismiss(id)
  }
}

function avisarEspera(avisos: Avisos, map: MapData, prop: Prop): void {
  const nomes = quemEstaNaPonte(map, prop).map((ficha) => ficha.name.trim()).filter((nome) => nome !== '')
  const quem = nomes.length === 0 ? 'tem gente em cima' : nomes.length === 1 ? `${nomes[0]} está em cima` : `${nomes[0]} e mais ${nomes.length - 1} estão em cima`
  const chave = `espera:${map.id}:${prop.id}`
  const id = useToastStore.getState().push('info', `${passagemNoComeco(prop)} espera: ${quem}. Sobe sozinha quando ficar vazia.`, null, {
    grupo: 'Grades e jaulas',
    sempreEmCaixa: true,
    chave,
    onDismiss: () => {
      avisos.delete(chave)
    },
    actions: [{ label: 'Desistir', run: () => desistir(map.id, prop.id) }],
  })
  avisos.set(chave, { id, mapaId: map.id, propId: prop.id })
}

/** As pontes que entraram na espera entre os dois mapas. */
const esperasNovas = (antes: MapData, agora: MapData): readonly Prop[] =>
  antes.props === agora.props ? [] : agora.props.filter((prop) => espera(prop) && !espera(antes.props.find((p) => p.id === prop.id)))

function perguntar(prop: Prop, ficha: Token, dano: number, cena: string): void {
  useToastStore.getState().push('info', `${passagemNoComeco(prop)} pegou ${ficha.name}.`, null, {
    grupo: 'Grades e jaulas',
    sempreEmCaixa: true,
    chave: `passagem:${cena}:${prop.id}:${ficha.id}`,
    actions: [
      {
        label: `Dano ${dano}`,
        run: () => {
          // A resposta só vale com a mesma cena aberta e a ficha ainda nela.
          const { map } = useMapStore.getState()
          if (map.id === cena && map.tokens.some((t) => t.id === ficha.id)) mudarVidaDosTokens([ficha.id], 'tirar', dano)
        },
      },
      { label: 'Nada', run: () => {} },
    ],
  })
}

/** Quem estava embaixo de cada peça que fechou entre os dois mapas, com o dano que o mestre ligou nela. */
export function pegosPelaPassagem(antes: Pick<MapData, 'props' | 'tokens' | 'trens' | 'trilhos' | 'grid'>, agora: Pick<MapData, 'props'>): readonly { prop: Prop; ficha: Token; dano: number }[] {
  if (antes.props === agora.props) return []
  return agora.props.flatMap((prop) => {
    const dano = prop.abreEFecha?.dano
    if (dano === undefined || !abreEFechaLigado(prop) || !passagemFechada(prop)) return []
    const anterior = antes.props.find((p) => p.id === prop.id)
    if (anterior === undefined || anterior.mobilia !== prop.mobilia || passagemFechada(anterior)) return []
    return fichasSobAFolha(antes, prop).map((ficha) => ({ prop, ficha, dano }))
  })
}

export function VigiaDaPassagem() {
  useEffect(() => {
    const avisos: Avisos = new Map()
    const paraCena = useMapStore.subscribe(({ map, applyPlayerChange }, { map: antes }) => {
      if (map === antes) return
      if (map.id === antes.id) {
        for (const { prop, ficha, dano } of pegosPelaPassagem(antes, map)) perguntar(prop, ficha, dano, map.id)
        for (const prop of esperasNovas(antes, map)) avisarEspera(avisos, map, prop)
      }
      if (map.tokens !== antes.tokens && comEsperasDaPonte(map) !== map) applyPlayerChange(comEsperasDaPonte)
      tirarOsVencidos(avisos)
    })
    const paraFundo = useAdventureStore.subscribe(({ cache, applyPlayerChangeToBackgroundScene }, { cache: antes }) => {
      if (cache === antes) return
      for (const [sceneId, slot] of Object.entries(cache)) {
        if (slot === antes[sceneId] || slot.status !== 'ok') continue
        if (comEsperasDaPonte(slot.map) !== slot.map) applyPlayerChangeToBackgroundScene(sceneId, comEsperasDaPonte)
      }
      tirarOsVencidos(avisos)
    })
    return () => {
      paraCena()
      paraFundo()
    }
  }, [])
  return null
}
