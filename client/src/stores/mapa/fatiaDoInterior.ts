/**
 * Fatia da store do mapa: os INTERIORES PRONTOS (Cidade viva, parte 4, I3). O mestre escolhe um modelo e a sala se
 * enche; "Outro" sorteia outro arranjo; trocar de modelo na mesma escolha refaz. Tudo isso é UM passo do Ctrl+Z: cada
 * clique passa pelo `withHistory` com a mesma `typingKey` da escolha (`interior:<sala>:<vez>`), o molde do
 * `setRoomLabelStyle` (`fatiaDasSalasEPinos.ts`). A regra é `regras/interior/aplicar.ts` (pura); a escolha aberta
 * (a vez, os móveis do último clique) é estado da tela, que os passa a cada pedido.
 *
 * A PLANTA DA CASA (parte 5, P6): `porPlanta`, `outrosMoveis` e `tirarAPlanta`, pelo adaptador puro `plantaNaCasa.ts`.
 * Cada planta aplicada é um passo próprio (a tela muda a chave a cada planta, `planta:<sala>:<n>`), "Outros móveis"
 * emenda no passo da planta (a mesma chave) e "Tirar a planta" é um passo sem chave.
 */
import { pisoDe } from '../../lib/pisos'
import { mobiliarSala, type PedidoDoInterior, type ResultadoDoInterior } from '../../regras/interior/aplicar'
import { mobiliarComodoAchado, type PedidoDoComodo } from '../../regras/interior/mobiliarComodoAchado'
import type { PadraoDaZona } from '../../types/mapa/epoca'
import type { ListasDeFora } from '../../regras/interior/citados'
import { aplicarEstado, voltarAoArrumado, type PedidoDoEstado } from '../../regras/interior/estado/indice'
import { fecharAsParedes } from '../../regras/interior/planta/fecharAsParedes'
import { comAsMarcasNoLugar } from '../../regras/interior/planta/oQueOMestreMudou'
import type { LayerId, MapData } from '../../types/map'
import { camadaRecusa as recusaDasCamadas } from './ajudantes'
import { avisarDoSegredo } from './apagar'
import { lembrarOndeOMobiliarPos, ondeOMobiliarPos } from '../ondeOMobiliarPos'
import type { ContextoDaStore } from './contexto'
import { oQueAMesaViu } from './oQueAMesaViu'
import {
  comAPlanta,
  comAsPortasDaPlanta,
  comOChaoPorComodo,
  comOPortao,
  comOutrosMoveis,
  semAPlanta,
  type MoveisDaPlanta,
  type OpcoesDoTirar,
  type PedidoDaPlantaNaCasa,
  type PedidoDosOutrosMoveis,
  type PlantaNaCasa,
  type PlantaTirada,
} from './plantaNaCasa'
import type { PlantaGerada } from '../../regras/interior/planta/gerador'

/** O que a tela recebe de cada sala mobiliada (o mapa fica na store). */
export type ResultadoDaEscolha = Omit<ResultadoDoInterior, 'map'>
/** O que a tela recebe da planta posta, dos outros móveis e da planta tirada (o mapa fica na store). */
export type ResultadoDaPlanta = Omit<PlantaNaCasa, 'map'>
export type ResultadoDosOutrosMoveis = Omit<MoveisDaPlanta, 'map'>
export type ResultadoDoTirar = Omit<PlantaTirada, 'map'>

/** Os cômodos achados sendo mobiliados aos poucos: a conta anda num rascunho, e o mapa só muda no `gravar`. */
export interface ObraDosComodos {
  /** Mobilia o próximo cômodo no rascunho. `false` = já foram todos. */
  readonly proximo: () => boolean
  /**
   * Põe no mapa tudo o que o rascunho tem, num passo só do Ctrl+Z; devolve um resultado por cômodo. `parou` = as paredes, as
   * salas ou os objetos mudaram no meio da conta; `recusou` = a camada Objetos foi travada no meio. Nos dois, nada entra.
   */
  readonly gravar: () => readonly ResultadoDaEscolha[] | 'parou' | 'recusou'
}

export interface AcoesDoInterior {
  /**
   * Mobilia a sala com o modelo (ou sorteia outro arranjo, no `outro`). `chave` é a `typingKey` da escolha: o clique
   * seguinte com a mesma chave emenda no mesmo passo do Ctrl+Z. `null` = a camada Objetos recusou (travada ou oculta).
   */
  mobiliarSala: (pedido: PedidoDoInterior, chave: string) => ResultadoDaEscolha | null
  /** "Mobiliar a casa" e "Mobiliar todos os pisos": um cômodo por pedido, todos num passo só do Ctrl+Z. */
  mobiliarComodos: (pedidos: readonly PedidoDoInterior[], chave: string) => ResultadoDaEscolha[] | null
  /**
   * MOBILIAR OS CÔMODOS QUE A CASA JÁ TEM (27/12/2026): os cômodos achados entre as paredes do dono, um pedido cada, todos num
   * passo próprio do Ctrl+Z, que não emenda em nada. As regiões do mapa não mudam. `null` = a camada Objetos recusou.
   */
  abrirObraDosComodos: (pedidos: readonly PedidoDoComodo[]) => ObraDosComodos | null
  /**
   * PLANTA DA CASA: põe a planta escolhida (paredes, portas, móveis e a marca da sala), tirando antes a planta de antes
   * (todas as paredes marcadas e os móveis marcados soltos). `chave` = `planta:<sala>:<n>`, uma por planta: cada planta
   * é um passo do Ctrl+Z, e o Ctrl+Z volta à planta anterior (na 1ª, à casa vazia). `null` = a camada Paredes, Portas
   * ou Objetos recusou (travada ou oculta), com o aviso; `recusa` no resultado = a sala sumiu ou não vira grade.
   */
  porPlanta: (pedido: PedidoDaPlantaNaCasa, chave: string) => ResultadoDaPlanta | null
  /**
   * "Outros móveis": as paredes ficam, os móveis da planta saem (o citado fica) e voltam na `vez` pedida. `chave` = a
   * da planta atual: emenda no passo dela. `null` = a camada Objetos recusou.
   */
  outrosMoveis: (pedido: PedidoDosOutrosMoveis, chave: string) => ResultadoDosOutrosMoveis | null
  /**
   * "Tirar a planta", em qualquer dia, num passo: as paredes marcadas com assinatura que confere, os móveis marcados
   * soltos e a marca da sala. O que ficou (a parede mudada, o móvel citado) volta no resultado, para o aviso. Com
   * `todas`, tira também as paredes mudadas ("Escolher outra planta (refaz as paredes)"). Nada a tirar = sem passo.
   * `null` = a camada Paredes, Portas ou Objetos recusou.
   */
  tirarAPlanta: (salaId: string, opcoes?: OpcoesDoTirar) => ResultadoDoTirar | null
  /**
   * "FECHAR AS PAREDES" (24/12/2026): leva até a parede de fora as pontas soltas da planta desta casa, num passo só do
   * Ctrl+Z (`regras/interior/planta/fecharAsParedes.ts`). `false` = nada a fechar, ou a camada Paredes ou Portas recusou.
   */
  fecharAsParedesDaCasa: (salaId: string) => boolean
  /**
   * Abre ou fecha as portas de dentro da planta: as de `quais` ou todas. Com a `chave` da planta atual, emenda no passo
   * dela. `false` = nada mudou, ou a camada Portas recusou.
   */
  abrirPortasDaPlanta: (salaId: string, quais: readonly string[] | 'todas', aberta: boolean, chave?: string) => boolean
  /** Põe ou tira o portão do muro do quintal da planta posta, como `abrirPortasDaPlanta`. */
  porPortaoDaPlanta: (salaId: string, planta: PlantaGerada, ligado: boolean, chave?: string) => boolean
  /** Põe ou tira o chão da cozinha e do banheiro da planta posta, como `porPortaoDaPlanta`. */
  porChaoDosComodos: (salaId: string, planta: PlantaGerada, padrao: PadraoDaZona, ligado: boolean, chave?: string) => boolean
  /**
   * ESTADO DA SALA (22/12/2026, item 19): abandonada, saqueada ou queimada. `chave` = `estado:<sala>:<n>`: a força e "Outro
   * jeito" emendam no passo da escolha. `recusado` = a camada Objetos está travada ou oculta, com o aviso.
   */
  mudarEstadoDaSala: (pedido: PedidoDoEstado, chave: string) => ResultadoDoEstado
  /** Volta a sala ao arrumado, num passo. `false` = nada mudou. */
  arrumarDeNovo: (salaId: string) => boolean
}
export type ResultadoDoEstado = 'ok' | 'nada' | 'recusado'

/** Onde os móveis nascem: a camada dos objetos, a mesma do móvel posto à mão (`stores/mobiliaNoPonto.ts`). */
const CAMADA_DO_MOVEL: LayerId = 'objetos'
/** O que a planta põe e tira: as paredes lisas, as portas (`layerOf`, `lib/layers.ts`) e os móveis. */
const CAMADAS_DA_PLANTA: readonly LayerId[] = ['paredes', 'portas', CAMADA_DO_MOVEL]

const novoId = (): string => crypto.randomUUID()

function semMapa<R extends { readonly map: unknown }>(resultado: R): Omit<R, 'map'> {
  const { map: _mapa, ...resto } = resultado
  return resto
}

export function criarFatiaDoInterior(ctx: ContextoDaStore) {
  const camadaRecusa = (camadas: readonly LayerId[]): boolean => recusaDasCamadas(ctx.get().map, camadas)

  /** O pedido com as salas secretas que algum jogador já achou (o prato que ele vê não some com a mesa trocada) e o lugar de cada móvel posto. */
  const comOQueJaViram = <P extends { readonly fora?: ListasDeFora }>(pedido: P): P => ({ ...pedido, fora: { ...pedido.fora, descobertas: oQueAMesaViu(ctx.get().map).descobertas, lugares: ondeOMobiliarPos() } })

  /** Um cômodo: o resultado entra no passo da `chave`, com os móveis no piso da sala (não no piso em edição). */
  const umComodo = (pedido: PedidoDoInterior, chave: string): ResultadoDaEscolha => {
    const resultado = mobiliarSala(ctx.get().map, comOQueJaViram(pedido), novoId)
    if (resultado.map !== ctx.get().map) ctx.withHistory(() => resultado.map, chave, resultado.piso)
    lembrarOndeOMobiliarPos(ctx.get().map, resultado.salaId, resultado.postos)
    return semMapa(resultado)
  }

  /** Faz o passo e diz o que virou secreto com os móveis que saíram: o prato travado da mesa que os jogadores não viam. */
  const avisandoDoSegredo = <R>(fazer: () => R): R => {
    const antes = ctx.get().map
    const viu = oQueAMesaViu(antes)
    const resultado = fazer()
    avisarDoSegredo(antes, ctx.get().map, viu)
    return resultado
  }

  /** O que saiu do mapa sai da seleção: o Delete seguinte não apagaria o que o mestre já não vê. */
  const limparSelecao = (): void => {
    const { map, selection, setSelection } = ctx.get()
    const props = new Set(map.props.map((p) => p.id))
    const walls = new Set(map.walls.map((w) => w.id))
    const existe = (item: (typeof selection)[number]): boolean => {
      if (item.kind === 'prop') return props.has(item.id)
      if (item.kind === 'wall') return walls.has(item.id)
      return true
    }
    const fica = selection.filter(existe)
    if (fica.length !== selection.length) setSelection(fica)
  }

  /** A planta e os outros móveis: o mapa novo entra no passo da `chave`, com o que nasce no piso da casa. */
  const noPassoDaChave = <R extends { readonly map: MapData; readonly piso: number }>(resultado: R, chave: string): Omit<R, 'map'> => {
    avisandoDoSegredo(() => {
      if (resultado.map !== ctx.get().map) ctx.withHistory(() => resultado.map, chave, resultado.piso)
    })
    limparSelecao()
    return semMapa(resultado)
  }

  return {
    mobiliarSala: (pedido: PedidoDoInterior, chave: string) => {
      if (camadaRecusa([CAMADA_DO_MOVEL])) return null
      const resultado = avisandoDoSegredo(() => umComodo(pedido, chave))
      limparSelecao()
      return resultado
    },
    mobiliarComodos: (pedidos: readonly PedidoDoInterior[], chave: string) => {
      if (camadaRecusa([CAMADA_DO_MOVEL])) return null
      // Cada cômodo é um `withHistory` com a mesma chave: o primeiro abre o passo, os outros emendam nele, cada um
      // com o piso da sua sala (um `withHistory` só poria todos os móveis num piso).
      const resultados = avisandoDoSegredo(() => pedidos.map((pedido) => umComodo(pedido, chave)))
      limparSelecao()
      return resultados
    },
    abrirObraDosComodos: (pedidos: readonly PedidoDoComodo[]): ObraDosComodos | null => {
      if (camadaRecusa([CAMADA_DO_MOVEL])) return null
      const antes = ctx.get().map
      let rascunho = antes
      const resultados: ResultadoDaEscolha[] = []
      return {
        proximo: () => {
          const pedido = pedidos[resultados.length]
          if (pedido === undefined) return false
          const resultado = mobiliarComodoAchado(rascunho, comOQueJaViram(pedido), novoId)
          rascunho = resultado.map
          resultados.push(semMapa(resultado))
          return true
        },
        gravar: () => {
          // A ficha que andou no meio não conta: só o que a conta leu da casa.
          const { map } = ctx.get()
          if (map.props !== antes.props || map.walls !== antes.walls || map.regions !== antes.regions || map.grid !== antes.grid) return 'parou'
          if (camadaRecusa([CAMADA_DO_MOVEL])) return 'recusou'
          const { props } = rascunho
          // Nenhum móvel coube e nenhum saiu: um passo vazio faria o Ctrl+Z seguinte não desfazer nada.
          const mudou = props.length !== antes.props.length || resultados.some((r) => r.postos.length > 0)
          avisandoDoSegredo(() => {
            // A casa é de um piso só: todos os móveis nascem nele.
            if (mudou) ctx.withHistory((agora) => ({ ...agora, props }), undefined, resultados[0]?.piso)
          })
          for (const { salaId, postos } of resultados) lembrarOndeOMobiliarPos(ctx.get().map, salaId, postos)
          limparSelecao()
          return resultados
        },
      }
    },
    porPlanta: (pedido: PedidoDaPlantaNaCasa, chave: string) => {
      if (camadaRecusa(CAMADAS_DA_PLANTA)) return null
      return noPassoDaChave(comAPlanta(ctx.get().map, comOQueJaViram(pedido), novoId), chave)
    },
    outrosMoveis: (pedido: PedidoDosOutrosMoveis, chave: string) => {
      // Só os móveis mudam: as camadas das paredes não seguram este clique.
      if (camadaRecusa([CAMADA_DO_MOVEL])) return null
      return noPassoDaChave(comOutrosMoveis(ctx.get().map, comOQueJaViram(pedido), novoId), chave)
    },
    tirarAPlanta: (salaId: string, opcoes?: OpcoesDoTirar) => {
      if (camadaRecusa(CAMADAS_DA_PLANTA)) return null
      const resultado = semAPlanta(ctx.get().map, salaId, comOQueJaViram(opcoes ?? {}))
      // Sem chave: um passo próprio, que não emenda em nada (nem na planta da escolha aberta).
      avisandoDoSegredo(() => {
        if (resultado.map !== ctx.get().map) ctx.withHistory(() => resultado.map)
      })
      limparSelecao()
      return semMapa(resultado)
    },
    fecharAsParedesDaCasa: (salaId: string): boolean => {
      if (camadaRecusa(['paredes', 'portas'])) return false
      const emDia = comAsMarcasNoLugar(ctx.get().map, salaId)
      const depois = fecharAsParedes(emDia, salaId)
      if (depois === emDia) return false
      ctx.withHistory(() => depois)
      return true
    },
    abrirPortasDaPlanta: (salaId: string, quais: readonly string[] | 'todas', aberta: boolean, chave?: string): boolean => {
      if (camadaRecusa(['portas'])) return false
      const { map } = ctx.get()
      const depois = comAsPortasDaPlanta(map, salaId, quais, aberta)
      if (depois === map) return false
      ctx.withHistory(() => depois, chave)
      return true
    },
    porPortaoDaPlanta: (salaId: string, planta: PlantaGerada, ligado: boolean, chave?: string): boolean => {
      if (camadaRecusa(['paredes', 'portas'])) return false
      const { map } = ctx.get()
      const depois = comOPortao(map, salaId, planta, ligado, novoId)
      if (depois === map) return false
      ctx.withHistory(() => depois, chave)
      return true
    },
    porChaoDosComodos: (salaId: string, planta: PlantaGerada, padrao: PadraoDaZona, ligado: boolean, chave?: string): boolean => {
      const { map } = ctx.get()
      const depois = comOChaoPorComodo(map, salaId, planta, padrao, ligado, novoId)
      if (depois === map) return false
      ctx.withHistory(() => depois, chave)
      return true
    },
    mudarEstadoDaSala: (pedido: PedidoDoEstado, chave: string): ResultadoDoEstado => {
      if (camadaRecusa([CAMADA_DO_MOVEL])) return 'recusado'
      const { map } = ctx.get()
      const depois = aplicarEstado(map, pedido, novoId)
      if (depois === map) return 'nada'
      const sala = map.regions.find((r) => r.id === pedido.salaId)
      ctx.withHistory(() => depois, chave, sala === undefined ? undefined : pisoDe(sala))
      limparSelecao()
      return 'ok'
    },
    arrumarDeNovo: (salaId: string): boolean => {
      if (camadaRecusa([CAMADA_DO_MOVEL])) return false
      const { map } = ctx.get()
      const depois = voltarAoArrumado(map, salaId)
      if (depois === map) return false
      ctx.withHistory(() => depois)
      limparSelecao()
      return true
    },
  } satisfies AcoesDoInterior
}
