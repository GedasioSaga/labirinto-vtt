import { limparTextoDaMarca } from '../../lib/marcas'
import { BILHETES_DELAS_MAX } from '../../regras/quadro/leitura'
import { BILHETES_POR_JOGADORA_MAX, chaveDoNome, ehBilheteDela, quadroLigado, vagaLivre } from '../../regras/quadro/estado'
import { comCoisa, semCoisa } from '../../regras/quadro/mudar'
import type { RecusaNoQuadro } from '../../regras/quadro/textos'
import { vistaDoQuadro, type VistaDoQuadro } from '../../regras/quadro/vista'
import type { PreludioDaMesa } from '../../regras/reveladoNoPino'
import type { MapData, Prop } from '../../types/map'
import type { BilheteDoQuadro, QuadroDaPeca } from '../../types/mapa/quadro'
import type { PecaDeUsoHostMessage, PecaDeUsoPlayerMessage } from '../protocoloDasPecasDeUso'
import type { HostWorld } from './mundoDaSessao'
import { fichasLivres, type ContextoDasPecasDeUso, type MaoDaJogadora } from './pecasDeUsoNaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { Outbound } from './tiposDosPedidos'

// O QUADRO DE INVESTIGAÇÃO NA SESSÃO (29/12/2026). Tudo o que sai é de `vistaDoQuadro`, montado para quem olha: o que está escondido
// não vai nem em número. Olhar vale também em pausa e no meio da batalha; prender bilhete não vale em pausa.

/** Dois bilhetes seguidos esperam isto. */
const ENTRE_BILHETES_MS = 1000

type PedidoDoQuadro = Extract<PecaDeUsoPlayerMessage, { type: `quadro.${string}` }>

/** O que uma conexão já viu. */
export interface QuadrosDaConexao {
  /** O quadro aberto na tela dela, e a última vista que saiu para ele. */
  aberto: { propId: string; mapId: string; enviada: string } | null
  /** Por mapa e peça: os ids que já eram dela, e com que quadro e que Prelúdio foi essa conta. */
  bases: Map<string, { quadro: QuadroDaPeca; preludio: PreludioDaMesa | null; ids: ReadonlySet<string> }>
  ultimoBilhete: number
}

const novaConexao = (): QuadrosDaConexao => ({ aberto: null, bases: new Map(), ultimoBilhete: Number.NEGATIVE_INFINITY })

/** Os quadros que se olham, por lista de objetos: a difusão roda várias vezes por segundo, e quase nenhuma cena tem um. */
const porLista = new WeakMap<readonly Prop[], readonly Prop[]>()

function quadrosDe(props: readonly Prop[]): readonly Prop[] {
  const prontos = porLista.get(props)
  if (prontos !== undefined) return prontos
  const achados = props.filter((prop) => quadroLigado(prop) !== null)
  porLista.set(props, achados)
  return achados
}

/** O mapa com o quadro desta peça mudado; reaplicável em cada passo do desfazer do mestre. */
const comQuadroNaPeca = (map: MapData, propId: string, mudar: (quadro: QuadroDaPeca) => QuadroDaPeca): MapData => ({
  ...map,
  props: map.props.map((prop) => (prop.id === propId && prop.quadro !== undefined ? { ...prop, quadro: mudar(prop.quadro) } : prop)),
})

export function criarQuadroNaSessao(ctx: ContextoDasPecasDeUso, mao: MaoDaJogadora) {
  const { options, players, byClient, statusOf, sceneFor, backgroundSceneId, reply, now, randomId, quadrosPorConexao } = ctx

  const daConexao = (clientId: string): QuadrosDaConexao => {
    const guardado = quadrosPorConexao.get(clientId) ?? novaConexao()
    quadrosPorConexao.set(clientId, guardado)
    return guardado
  }
  const nomeDela = (playerId: string): string => players.get(playerId)?.name ?? ''

  const vistaDela = (playerId: string, quadro: QuadroDaPeca): VistaDoQuadro => {
    const mesa = options.getPreludio?.() ?? null
    const conta = players.get(playerId)?.conta?.id ?? null
    return vistaDoQuadro(quadro, { chave: chaveDoNome(nomeDela(playerId)), le: mesa?.leitorDe(conta), cartoes: new Set(mesa?.reveladosPara(conta).map(({ id }) => id) ?? []) })
  }
  const mensagem = (propId: string, quadro: QuadroDaPeca, vista: VistaDoQuadro): PecaDeUsoHostMessage => ({
    type: 'quadro.vista',
    propId,
    vista,
    ...(quadro.bilhetesDelas === true ? { podePrender: true } : {}),
  })
  const guardarBase = (dela: QuadrosDaConexao, map: MapData, propId: string, quadro: QuadroDaPeca, vista: VistaDoQuadro): void => {
    dela.bases.set(`${map.id}|${propId}`, { quadro, preludio: options.getPreludio?.() ?? null, ids: new Set(vista.coisas.map(({ id }) => id)) })
  }

  function handleQuadro(clientId: string, playerId: string, msg: PedidoDoQuadro, world: HostWorld): HostResult {
    const { propId } = msg
    const dela = daConexao(clientId)
    if (msg.type === 'quadro.fechar') {
      if (dela.aberto?.propId === propId) dela.aberto = null
      return { outbound: [] }
    }
    const recusa = (motivo: RecusaNoQuadro): HostResult => reply(clientId, { type: 'quadro.recusado', propId, motivo })
    const peca = mao.alcancar(playerId, propId, world, (p) => p.quadroNaTela === true, { naPausa: msg.type === 'quadro.olhar' })
    if (typeof peca === 'string') return recusa(peca)
    const { scene, prop } = peca
    const quadro = quadroLigado(prop)
    if (quadro === null) return recusa('indisponivel')
    const vista = vistaDela(playerId, quadro)
    if (msg.type === 'quadro.olhar') {
      const resposta = mensagem(propId, quadro, vista)
      dela.aberto = { propId, mapId: scene.map.id, enviada: JSON.stringify(resposta) }
      guardarBase(dela, scene.map, propId, quadro, vista)
      return reply(clientId, resposta)
    }
    if (fichasLivres(scene.map, peca.fichas).length === 0) return recusa('parado')
    const nome = nomeDela(playerId)
    if (msg.type === 'quadro.tirar') {
      // Só o dela, e só o que ela ainda vê: o que o mestre escondeu responde como o que não existe.
      if (!vista.coisas.some((coisa) => coisa.id === msg.itemId && coisa.tipo === 'bilhete' && coisa.meu === true)) return recusa('indisponivel')
      return { outbound: [], applyNaPeca: { ...backgroundSceneId(scene, world), mudar: (map) => comQuadroNaPeca(map, propId, (q) => semCoisa(q, msg.itemId)) } }
    }
    if (quadro.bilhetesDelas !== true) return recusa('indisponivel')
    const texto = limparTextoDaMarca(msg.texto)
    if (texto === '') return recusa('indisponivel')
    if (now() - dela.ultimoBilhete < ENTRE_BILHETES_MS) return recusa('cedo')
    const bilhetes = quadro.itens.filter(ehBilheteDela)
    if (bilhetes.filter(({ de }) => chaveDoNome(de) === chaveDoNome(nome)).length >= BILHETES_POR_JOGADORA_MAX) return recusa('seusBilhetes')
    // Só os bilhetes delas entram neste teto: o quadro cheio de coisas do mestre não responde "cheio".
    if (bilhetes.length >= BILHETES_DELAS_MAX) return recusa('cheio')
    dela.ultimoBilhete = now()
    // O lugar sai só do que ELA vê: desviar do que está escondido contaria onde ele está.
    const bilhete: BilheteDoQuadro = { id: randomId(), tipo: 'bilhete', ...vagaLivre(vista.coisas), texto, de: nome, vistoPor: 'todos' }
    return {
      outbound: [],
      applyNaPeca: { ...backgroundSceneId(scene, world), mudar: (map) => comQuadroNaPeca(map, propId, (q) => comCoisa(q, bilhete)), aviso: `${nome} prendeu um bilhete no quadro de investigação.` },
    }
  }

  /**
   * A cada difusão. Quem está com o quadro aberto e ainda encosta nele recebe a vista nova, só se mudou para ela. Quem não está, e tem
   * a peça na última tela, recebe um aviso sem número. A primeira vez que o quadro aparece para ela só guarda a base.
   */
  function syncQuadros(world: HostWorld): Outbound[] {
    const outbound: Outbound[] = []
    const preludio = options.getPreludio?.() ?? null
    for (const [clientId, playerId] of byClient) {
      const map = statusOf(playerId) === 'playing' ? sceneFor(playerId, world)?.map : undefined
      if (map === undefined) continue
      const quadros = quadrosDe(map.props)
      if (quadros.length === 0) continue
      const dela = daConexao(clientId)
      for (const prop of quadros) {
        const { quadro } = prop
        if (quadro === undefined || mao.naTela(playerId, map, prop.id)?.quadroNaTela !== true) continue
        const base = dela.bases.get(`${map.id}|${prop.id}`)
        if (base?.quadro === quadro && base.preludio === preludio) continue
        const vista = vistaDela(playerId, quadro)
        guardarBase(dela, map, prop.id, quadro, vista)
        if (dela.aberto?.propId === prop.id && dela.aberto.mapId === map.id) {
          const msg = mensagem(prop.id, quadro, vista)
          const enviada = JSON.stringify(msg)
          if (enviada === dela.aberto.enviada) continue
          if (mao.encosta(playerId, map, prop)) {
            dela.aberto.enviada = enviada
            outbound.push({ clientId, msg })
            continue
          }
          dela.aberto = null
        }
        // O bilhete que ela mesma prendeu não é novidade para ela.
        if (base !== undefined && vista.coisas.some((coisa) => !base.ids.has(coisa.id) && !(coisa.tipo === 'bilhete' && coisa.meu === true))) {
          outbound.push({ clientId, msg: { type: 'quadro.novidade', propId: prop.id } })
        }
      }
    }
    return outbound
  }

  return { handleQuadro, syncQuadros }
}
