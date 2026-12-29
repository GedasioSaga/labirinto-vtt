import { carriedItemsOf } from '../../lib/items'
import { mapaDoPiso, pisoDe } from '../../lib/pisos'
import { passagensPeloPortico, porticosLigados } from '../../regras/detectorDeMetais'
import { ehDeMetal, levaMetal } from '../../regras/metalNaMochila'
import type { MapData, Prop, Token } from '../../types/map'
import type { HostWorld } from './mundoDaSessao'
import type { ContextoDasPecasDeUso } from './pecasDeUsoNaSessao'
import type { Outbound } from './tiposDosPedidos'

// O PÓRTICO QUE SÓ APITA COM METAL (29/12/2026). Os outros cada tela decide com as fichas que mostra; este só o mestre sabe, porque
// a conta é com a mochila. O apito vai a quem tem na última tela o pórtico E a ficha que passou: a tela dela já conta os dois.

/** Os pórticos ligados com "Só apita com metal", por lista de objetos: a difusão roda várias vezes por segundo, e quase nenhuma cena tem um. */
const porLista = new WeakMap<readonly Prop[], readonly Prop[]>()

function porticosDeMetal(props: readonly Prop[]): readonly Prop[] {
  const prontos = porLista.get(props)
  if (prontos !== undefined) return prontos
  const achados = porticosLigados(props).filter(({ detector }) => detector?.soMetal === true)
  porLista.set(props, achados)
  return achados
}

export function criarDetectorNaSessao({ options, byClient, statusOf, sceneFor, telaDoJogador }: ContextoDasPecasDeUso): (world: HostWorld) => Outbound[] {
  /** Onde as fichas estavam na difusão de antes, por mapa. */
  const fotos = new Map<string, readonly Token[]>()

  return (world) => {
    const cenas = new Map<string, { map: MapData; porticos: readonly Prop[]; quem: [clientId: string, playerId: string][] }>()
    for (const [clientId, playerId] of byClient) {
      const map = statusOf(playerId) === 'playing' ? sceneFor(playerId, world)?.map : undefined
      if (map === undefined) continue
      const porticos = porticosDeMetal(map.props)
      if (porticos.length === 0) continue
      const cena = cenas.get(map.id) ?? { map, porticos, quem: [] }
      cena.quem.push([clientId, playerId])
      cenas.set(map.id, cena)
    }
    for (const id of fotos.keys()) if (!cenas.has(id)) fotos.delete(id)
    const outbound: Outbound[] = []
    for (const { map, porticos, quem } of cenas.values()) {
      const antes = fotos.get(map.id)
      fotos.set(map.id, map.tokens)
      if (antes === undefined || antes === map.tokens) continue
      const passagens = [...new Set(porticos.map(pisoDe))].flatMap((piso) =>
        passagensPeloPortico(porticos.filter((p) => pisoDe(p) === piso), antes.filter((t) => pisoDe(t) === piso), mapaDoPiso(map, piso).tokens),
      )
      if (passagens.length === 0) continue
      const acervo = options.acervoDaMochila?.()
      const comMetal = passagens.filter(({ ficha }) => levaMetal(carriedItemsOf(ficha), (itemId) => ehDeMetal(acervo?.item(itemId) ?? {})))
      for (const [clientId, playerId] of quem) {
        const tela = telaDoJogador.get(playerId)
        if (tela === undefined || tela.id !== map.id) continue
        const vistos = comMetal.filter(({ portico, ficha }) => tela.props.some(({ id }) => id === portico.id) && tela.tokens.some(({ id }) => id === ficha.id))
        for (const propId of new Set(vistos.map(({ portico }) => portico.id))) outbound.push({ clientId, msg: { type: 'detector.apitou', propId } })
      }
    }
    return outbound
  }
}
