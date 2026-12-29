import { useMemo, useState } from 'react'
import type { ModoDoInterior } from '../../regras/interior/aplicar'
import type { CitadoQueFicou } from '../../regras/interior/citados'
import { objetosDoComodoAchado, type PedidoDoComodo } from '../../regras/interior/mobiliarComodoAchado'
import type { ModeloDeInterior } from '../../regras/interior/modelos'
import { comodosDoLugar, type ComodoAchado, type LugarDosComodos } from '../../regras/interior/planta/comodosAchados'
import { oEscritoDoComodo, oQueParecem, type PorqueParece } from '../../regras/interior/planta/oQueParece'
import { PRIMEIRA_VEZ } from '../../regras/interior/saidaDaVez'
import { comAVersaoDoNome, modelosNaOrdem } from '../../regras/interior/sugestao'
import { useMapStore } from '../../stores/mapStore'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { listasDeFora, modeloDaEpoca, passoDosMoveisNoTopo } from './apoioDaEscolha'
import { opcoesDaSaida, type AjustesDoArranjo } from './escolhaLembrada'
import { mobiliarEmFila } from './filaDosComodos'
import { CAMADA_RECUSOU } from './rotulosDoInterior'
import { feitos as textoDosFeitos } from './rotulosDosComodos'

/** O que a tela escolheu e vale para todos os cômodos. */
export interface JeitoDosComodos {
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly ajustes: AjustesDoArranjo
  readonly modo: ModoDoInterior
  readonly janelasLivres: boolean
  readonly vaoSepara: boolean
}

const SEM_POSTOS: readonly string[] = []

/** O que um clique pôs num cômodo. */
interface Feito {
  readonly modelo: string
  readonly vez: number
  readonly modo: ModoDoInterior
  readonly postos: readonly string[]
  /** A época, a riqueza e as chaves do clique: mudou alguma, o cômodo volta a faltar. */
  readonly jeito: string
}

/** Uma linha da tela. */
export interface LinhaDoComodo {
  readonly comodo: ComodoAchado
  readonly numero: number
  /** O modelo do seletor; `null` = deixar como está. */
  readonly modelo: string | null
  readonly palpite: { readonly modelo: string | null; readonly porque: PorqueParece }
  /** Quantos móveis o clique pôs; `null` = ainda não mobiliado nesta tela, ou o Ctrl+Z os levou. */
  readonly moveis: number | null
  /** Tem modelo e ainda não foi mobiliado assim. */
  readonly falta: boolean
}

export interface ComodosNaTela {
  readonly comodos: readonly ComodoAchado[]
  readonly passagens: number
  readonly modelos: readonly ModeloDeInterior[]
  readonly linhas: readonly LinhaDoComodo[]
  /** Há móvel dentro que esta tela não pôs: a escolha entre Somar e Trocar faz sentido. */
  readonly temMoveis: boolean
  readonly rodando: boolean
  readonly nota: string | null
  readonly ficaram: readonly CitadoQueFicou[]
  readonly podeDesfazer: boolean
  readonly escolher: (comodoId: string, modelo: string | null) => void
  readonly mobiliarUm: (linha: LinhaDoComodo) => void
  readonly mobiliarTodos: () => void
  readonly desfazer: () => void
}

/**
 * OS CÔMODOS DA CASA NA TELA (27/12/2026): o que cada um parece, o que o dono escolheu e o que já foi posto. Cada clique, num
 * cômodo ou em todos, é um passo próprio do Ctrl+Z: desfazer o último não leva o cômodo de que ele já gostou.
 */
export function useComodosDaCasa(lugar: LugarDosComodos, jeito: JeitoDosComodos): ComodosNaTela {
  const { epoca, padrao, ajustes, modo, janelasLivres, vaoSepara } = jeito
  const grid = useMapStore((s) => s.map.grid)
  const regions = useMapStore((s) => s.map.regions)
  const walls = useMapStore((s) => s.map.walls)
  const props = useMapStore((s) => s.map.props)
  const { comodos, passagens } = useMemo(() => comodosDoLugar({ grid, regions, walls }, lugar, { vaoSepara }), [grid, regions, walls, lugar, vaoSepara])
  const [escolhidos, setEscolhidos] = useState<Readonly<Record<string, string | null>>>({})
  /** O que a tela pôs em cada cômodo, o último por cima: o Ctrl+Z tira o de cima e o de baixo volta a valer. */
  const [pilhas, setPilhas] = useState<Readonly<Record<string, readonly Feito[]>>>({})
  const daTela = useMemo(() => new Set(Object.values(pilhas).flatMap((pilha) => pilha.flatMap((f) => f.postos))), [pilhas])
  const nomeDaCasa = lugar.tipo === 'sala' ? (regions.find((r) => r.id === lugar.salaId)?.room?.name ?? '') : ''
  // Só com os móveis do dono, os da hora em que a casa foi lida: os que a tela põe não mudam o palpite de cômodo nenhum.
  const palpites = useMemo(() => {
    const { map } = useMapStore.getState()
    return oQueParecem({ ...map, props: map.props.filter((p) => !daTela.has(p.id)) }, comodos, epoca, nomeDaCasa)
  }, [comodos, epoca, nomeDaCasa])
  const modelos = useMemo(() => modelosNaOrdem('').filter((m) => modeloDaEpoca(m, epoca)), [epoca])
  const [rodando, setRodando] = useState(false)
  const [nota, setNota] = useState<string | null>(null)
  const [ficaram, setFicaram] = useState<readonly CitadoQueFicou[]>([])
  /** Os móveis de cada clique, o último no fim: o Desfazer segue para o clique de antes. */
  const [cliques, setCliques] = useState<readonly (readonly string[])[]>([])
  const podeDesfazer = useMapStore((s) => cliques.some((postos) => passoDosMoveisNoTopo(s.past, s.map, postos)))

  const noMapa = useMemo(() => new Set(props.map((p) => p.id)), [props])
  const feitoDe = (id: string): Feito | undefined => {
    const pilha = [...(pilhas[id] ?? [])].reverse()
    // Sem nenhum da pilha no mapa, vale o clique em que nenhum móvel coube, se foi o último.
    return pilha.find((f) => f.postos.some((p) => noMapa.has(p))) ?? pilha.slice(0, 1).find((f) => f.postos.length === 0)
  }
  /** Os cômodos com móvel que esta tela não pôs: só neles Somar e Trocar dão coisas diferentes. */
  const comMoveis = useMemo(
    () => new Set(comodos.filter((c) => objetosDoComodoAchado({ regions, props }, c).some((p) => p.mobilia !== undefined && !daTela.has(p.id))).map((c) => c.id)),
    [comodos, regions, props, daTela],
  )
  const oJeito = JSON.stringify([epoca, padrao, ajustes, janelasLivres])
  const serve = (modelo: string): boolean => modelos.some((m) => m.id === modelo)

  const linhas = comodos.map((comodo, i): LinhaDoComodo => {
    const { modelo: parece, porque } = palpites[i]
    const feito = feitoDe(comodo.id)
    const escolhido = escolhidos[comodo.id]
    // O modelo que não é da época nova (a Ferraria no Moderno) dá lugar ao palpite.
    const modelo = escolhido === undefined || (escolhido !== null && !serve(escolhido)) ? parece : escolhido
    return {
      comodo,
      numero: i + 1,
      modelo,
      palpite: { modelo: parece, porque },
      moveis: feito === undefined ? null : feito.postos.length,
      falta: modelo !== null && (feito === undefined || feito.modelo !== modelo || feito.jeito !== oJeito || (feito.modo !== modo && comMoveis.has(comodo.id))),
    }
  })

  /**
   * Os móveis que esta tela pôs num cômodo que não existe mais (a chave da passagem juntou dois, ou os separou de novo) e que
   * estão neste: saem com o clique nele, senão um jogo de móveis cairia por cima do outro.
   */
  const semComodo = (c: ComodoAchado): string[] => {
    const deAgora = new Set(comodos.map((o) => o.id))
    const orfaos = new Set(Object.entries(pilhas).flatMap(([id, pilha]) => (deAgora.has(id) ? [] : pilha.flatMap((f) => f.postos))))
    return orfaos.size === 0 ? [] : objetosDoComodoAchado({ regions, props }, c).flatMap((p) => (orfaos.has(p.id) ? [p.id] : []))
  }

  const mobiliar = (quais: readonly LinhaDoComodo[], outro: boolean): void => {
    if (rodando) return
    const pedidos = quais.flatMap((linha): PedidoDoComodo[] => {
      if (linha.modelo === null) return []
      const feito = feitoDe(linha.comodo.id)
      // Dois quartos iguais não saem gêmeos: cada um começa numa vez.
      const gemeos = linhas.filter((l) => l.numero < linha.numero && l.modelo === linha.modelo).length
      const vez = feito === undefined || feito.modelo !== linha.modelo ? PRIMEIRA_VEZ + gemeos : feito.vez + (outro ? 1 : 0)
      return [{ comodo: linha.comodo, daCasa: comodos, modeloId: linha.modelo, modo, vez, outro: outro && feito !== undefined, tirarAntes: [...(feito?.postos ?? []), ...semComodo(linha.comodo)], opcoes: comAVersaoDoNome(opcoesDaSaida(epoca, padrao, ajustes), oEscritoDoComodo(linha.palpite.porque, linha.comodo), linha.modelo), fora: listasDeFora(), janelasLivres }]
    })
    if (pedidos.length === 0) return
    setRodando(true)
    setNota(null)
    // O modelo mobiliado fica na linha: a época nova refaz o palpite, e não o que já está posto.
    setEscolhidos((antes) => ({ ...antes, ...Object.fromEntries(pedidos.map((p) => [p.comodo.id, p.modeloId])) }))
    mobiliarEmFila(pedidos, (fim) => {
      setRodando(false)
      if (fim === 'parou') return
      if (fim === 'recusou') return setNota(CAMADA_RECUSOU)
      setPilhas((antes) => ({
        ...antes,
        ...Object.fromEntries(pedidos.map(({ comodo, modeloId }, k): [string, readonly Feito[]] => [comodo.id, [...(antes[comodo.id] ?? []), { modelo: modeloId, vez: fim[k].vez, modo, postos: fim[k].postos, jeito: oJeito }]])),
      }))
      setCliques((antes) => [...antes, fim.flatMap((r) => r.postos)])
      setFicaram(fim.flatMap((r) => r.ficaram))
      setNota(textoDosFeitos(fim.length, fim.filter((r) => r.postos.length === 0).length))
    })
  }

  // O Ctrl+Z do teclado levou o que o aviso conta: ele sai junto.
  const ultimos = cliques.length === 0 ? SEM_POSTOS : cliques[cliques.length - 1]
  const vale = ultimos.length === 0 || ultimos.some((id) => noMapa.has(id))

  return {
    comodos,
    passagens,
    modelos,
    linhas,
    temMoveis: comMoveis.size > 0,
    rodando,
    nota: vale ? nota : null,
    ficaram: vale ? ficaram : [],
    podeDesfazer,
    escolher: (id, modelo) => setEscolhidos((antes) => ({ ...antes, [id]: modelo })),
    mobiliarUm: (linha) => mobiliar([linha], !linha.falta),
    mobiliarTodos: () => {
      const faltam = linhas.filter((l) => l.falta)
      mobiliar(faltam.length > 0 ? faltam : linhas, faltam.length === 0)
    },
    desfazer: () => {
      if (podeDesfazer) useMapStore.getState().undo()
    },
  }
}
