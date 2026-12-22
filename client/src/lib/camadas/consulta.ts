/**
 * UM PONTO SÓ para perguntar sobre camadas (`docs/planos/camadas-fase3-2026-10-22.md`,
 * "Interação, jogador e rede"): em que camada está o item, o mestre vê, os
 * jogadores veem, está travada, que opacidade tem, em que ordem vêm, e se o
 * item pode ser mexido. Render, hit-test, recorte do jogador e painel
 * perguntam aqui em vez de ler `hiddenLayers` e cia. cada um do seu jeito.
 *
 * Mapa de antes (sem `versaoDasCamadas`): Chão segue o olho e o cadeado de
 * Salas e Desenhos segue os de Anotações — é o que a tela já fazia
 * (`PixiCanvas`: chão some com 'salas'; `drawingLayer` põe todo desenho em
 * 'anotacoes'). `ocultasDoJogador` ausente = igual a `hiddenLayers`;
 * opacidade ausente = 1.
 */
import type { CamadaId, MapData } from '../../types/map'
import { canInteract, type Lockable } from '../itemTransform'
import { CAMADAS_PADRAO, camadaEscolhidaDe, camadaPadraoDe, ehCamadaId, ehCamadaPadrao, pareceCamadaLivre, type ItemPorTipo, type TipoDeObjeto } from './padrao'

export interface ContextoDeCamadas {
  /** A camada do item: a escolhida, se existe; senão a padrão do tipo. */
  camadaDe<K extends TipoDeObjeto>(tipo: K, item: ItemPorTipo[K]): CamadaId
  /** O olho "Mestre vê". */
  mestreVe(id: CamadaId): boolean
  /** O olho "Jogadores veem". */
  jogadorVe(id: CamadaId): boolean
  /**
   * O olho "Jogadores veem" do ITEM: o da camada dele (`camadaDe`), MAS a
   * camada livre bem formada que está em `ocultasDoJogador` fica escondida
   * mesmo sem o modelo no mapa (ninguém copia ainda o modelo da aventura para
   * o mapa, e sem ele `camadaDe` cairia na padrão do tipo: falharia aberta).
   */
  jogadorVeItem<K extends TipoDeObjeto>(tipo: K, item: ItemPorTipo[K]): boolean
  travada(id: CamadaId): boolean
  /** Opacidade de 0 a 1, a mesma para mestre e jogadores. */
  alfa(id: CamadaId): number
  /**
   * A camada aparece para o mestre: o olho ligado e a opacidade acima de 0%.
   * Para quem desenha a partir da camada FORA do nó dela (a silhueta do piso
   * que recorta a grade): o alfa da pilha não chega lá, e a 0% ela tem de
   * sumir como se oculta.
   */
  aparece(id: CamadaId): boolean
  /** A lista de camadas, de baixo para cima (a ordem das faixas sai de `ordemDeRender`). */
  readonly ordem: readonly CamadaId[]
  /**
   * Pode selecionar/mover: o item não está travado E a camada dele não está. A parede de Sala com o cadeado conta como
   * travada (22/12/2026): mexer nela mexe na Sala, e o laço a pegava e levava, ou apagava, por baixo do cadeado.
   */
  podeMexer<K extends TipoDeObjeto>(tipo: K, item: ItemPorTipo[K]): boolean
  /**
   * A camada cujo olho e cadeado valem para `id`: ela mesma, mas no mapa de
   * antes Chão responde por Salas e Desenhos por Anotações. É a que o aviso
   * nomeia e o "Destravar" solta — a que o mestre travou de fato.
   */
  camadaQueManda(id: CamadaId): CamadaId
}

/**
 * Só os campos do mapa que respondem sobre camadas (quem tem só um pedaço do mapa também pergunta). `regions` entra
 * pelo cadeado da Sala, que segura as paredes dela; sem elas, a parede responde só por si.
 */
export type CamposDeCamadas = Pick<MapData, 'hiddenLayers' | 'lockedLayers' | 'ocultasDoJogador' | 'opacidadeDasCamadas' | 'versaoDasCamadas' | 'modeloCamadas'> & {
  readonly regions?: readonly { readonly id: string; readonly locked?: boolean }[]
}

const memo = new WeakMap<CamposDeCamadas, ContextoDeCamadas>()

/** Memorizado pela referência do mapa: a store é imutável, então mapa novo = contexto novo. */
export function contextoDeCamadas(map: CamposDeCamadas): ContextoDeCamadas {
  const pronto = memo.get(map)
  if (pronto !== undefined) return pronto
  const novo = criarContexto(map)
  memo.set(map, novo)
  return novo
}

/** Só o que `canInteract` olha. Carimbo, linha e marcador não têm `locked`: contam como destravados. */
function trancaDoItem(item: object): Lockable {
  return 'locked' in item && typeof item.locked === 'boolean' ? { locked: item.locked } : {}
}

function criarContexto(map: CamposDeCamadas): ContextoDeCamadas {
  const legado = map.versaoDasCamadas !== 2
  // Mapa de antes: Chão e Desenhos não tinham estado próprio, seguiam Salas e Anotações.
  const efetiva = (id: CamadaId): CamadaId => {
    if (!legado) return id
    if (id === 'chao') return 'salas'
    if (id === 'desenhos') return 'anotacoes'
    return id
  }
  const ocultasDoMestre: ReadonlySet<string> = new Set<string>(map.hiddenLayers)
  const ocultasDoJogador: ReadonlySet<string> = map.ocultasDoJogador === undefined ? ocultasDoMestre : new Set<string>(map.ocultasDoJogador)
  const travadas: ReadonlySet<string> = new Set<string>(map.lockedLayers)
  const ordem: readonly CamadaId[] = map.modeloCamadas === undefined ? CAMADAS_PADRAO : map.modeloCamadas.ordem.map((c) => c.id)
  const livres: ReadonlySet<string> = new Set(ordem.filter((id) => !ehCamadaPadrao(id)))

  function camadaDe<K extends TipoDeObjeto>(tipo: K, item: ItemPorTipo[K]): CamadaId {
    const escolhida: unknown = camadaEscolhidaDe(tipo, item)
    // O arquivo pode trazer lixo no campo; camada livre apagada cai na padrão do tipo.
    if (ehCamadaId(escolhida) && (ehCamadaPadrao(escolhida) || livres.has(escolhida))) return escolhida
    return camadaPadraoDe(tipo, item)
  }

  function travada(id: CamadaId): boolean {
    return travadas.has(efetiva(id))
  }

  function mestreVe(id: CamadaId): boolean {
    return !ocultasDoMestre.has(efetiva(id))
  }

  function alfa(id: CamadaId): number {
    const valor = map.opacidadeDasCamadas?.[id]
    return valor === undefined || !Number.isFinite(valor) ? 1 : Math.min(1, Math.max(0, valor))
  }

  function jogadorVe(id: CamadaId): boolean {
    return !ocultasDoJogador.has(efetiva(id))
  }

  function jogadorVeItem<K extends TipoDeObjeto>(tipo: K, item: ItemPorTipo[K]): boolean {
    const escolhida: unknown = camadaEscolhidaDe(tipo, item)
    // Livre escondida dos jogadores falha FECHADA, mesmo apagada do modelo ou com id fora do formato
    // (fatia 7); a desconhecida que não está escondida segue a padrão do tipo.
    if (pareceCamadaLivre(escolhida) && ocultasDoJogador.has(escolhida)) return false
    return jogadorVe(camadaDe(tipo, item))
  }

  let salasTravadas: ReadonlySet<string> | null = null
  function daSalaTravada(item: object): boolean {
    if (!('regionId' in item) || typeof item.regionId !== 'string') return false
    salasTravadas ??= new Set((map.regions ?? []).filter((r) => !canInteract(r)).map((r) => r.id))
    return salasTravadas.has(item.regionId)
  }

  return {
    camadaDe,
    mestreVe,
    jogadorVe,
    jogadorVeItem,
    travada,
    alfa,
    aparece: (id) => mestreVe(id) && alfa(id) > 0,
    ordem,
    podeMexer: (tipo, item) => canInteract(trancaDoItem(item)) && !travada(camadaDe(tipo, item)) && !(tipo === 'parede' && daSalaTravada(item)),
    camadaQueManda: efetiva,
  }
}
