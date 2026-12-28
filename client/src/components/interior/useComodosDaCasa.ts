import { useMemo, useRef, useState } from 'react'
import type { ModoDoInterior } from '../../regras/interior/aplicar'
import { objetosDoComodo, type CitadoQueFicou } from '../../regras/interior/citados'
import type { PedidoDoComodo } from '../../regras/interior/mobiliarComodoAchado'
import type { ModeloDeInterior } from '../../regras/interior/modelos'
import { comodosDoLugar, type ComodoAchado, type LugarDosComodos } from '../../regras/interior/planta/comodosAchados'
import { oQueParecem, type PorqueParece } from '../../regras/interior/planta/oQueParece'
import { PRIMEIRA_VEZ } from '../../regras/interior/saidaDaVez'
import { modelosNaOrdem } from '../../regras/interior/sugestao'
import { useMapStore } from '../../stores/mapStore'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { listasDeFora, modeloDaEpoca, novaChave, passoDosMoveisNoTopo } from './apoioDaEscolha'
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
 * OS CÔMODOS DA CASA NA TELA (27/12/2026): o que cada um parece, o que o dono escolheu e o que já foi posto. Cada linha tem
 * a sua chave do Ctrl+Z, e "todos" tem a dela: desfazer um cômodo não leva os outros.
 */
export function useComodosDaCasa(lugar: LugarDosComodos, jeito: JeitoDosComodos): ComodosNaTela {
  const { epoca, padrao, ajustes, modo, janelasLivres, vaoSepara } = jeito
  const grid = useMapStore((s) => s.map.grid)
  const regions = useMapStore((s) => s.map.regions)
  const walls = useMapStore((s) => s.map.walls)
  const props = useMapStore((s) => s.map.props)
  const { comodos, passagens } = useMemo(() => comodosDoLugar({ grid, regions, walls }, lugar, { vaoSepara }), [grid, regions, walls, lugar, vaoSepara])
  // Com os móveis da hora em que a casa foi lida: os que a tela põe não mudam o palpite dos outros cômodos.
  const palpites = useMemo(() => oQueParecem(useMapStore.getState().map, comodos, epoca), [comodos, epoca])
  const modelos = useMemo(() => modelosNaOrdem('').filter((m) => modeloDaEpoca(m, epoca)), [epoca])

  const [escolhidos, setEscolhidos] = useState<Readonly<Record<string, string | null>>>({})
  /** O que a tela pôs em cada cômodo, o último por cima: o Ctrl+Z tira o de cima e o de baixo volta a valer. */
  const [pilhas, setPilhas] = useState<Readonly<Record<string, readonly Feito[]>>>({})
  const [rodando, setRodando] = useState(false)
  const [nota, setNota] = useState<string | null>(null)
  const [ficaram, setFicaram] = useState<readonly CitadoQueFicou[]>([])
  const [ultimos, setUltimos] = useState<readonly string[]>([])
  const podeDesfazer = useMapStore((s) => passoDosMoveisNoTopo(s.past, s.map, ultimos))
  const [chaveDeTodos] = useState(() => novaChave('comodos'))
  const chaves = useRef(new Map<string, string>())

  const noMapa = useMemo(() => new Set(props.map((p) => p.id)), [props])
  const feitoDe = (id: string): Feito | undefined => [...(pilhas[id] ?? [])].reverse().find((f, n) => (f.postos.length === 0 ? n === 0 : f.postos.some((p) => noMapa.has(p))))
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
      falta: modelo !== null && (feito === undefined || feito.modelo !== modelo || feito.jeito !== oJeito),
    }
  })

  const temMoveis = useMemo(() => {
    const daTela = new Set(Object.values(pilhas).flatMap((pilha) => pilha.flatMap((f) => f.postos)))
    return comodos.some((c) => objetosDoComodo({ regions, props }, c.regiao).some((p) => p.mobilia !== undefined && !daTela.has(p.id)))
  }, [comodos, regions, props, pilhas])

  const mobiliar = (quais: readonly LinhaDoComodo[], outro: boolean, chave: string): void => {
    if (rodando) return
    const pedidos = quais.flatMap((linha): PedidoDoComodo[] => {
      if (linha.modelo === null) return []
      const feito = feitoDe(linha.comodo.id)
      // Dois quartos iguais não saem gêmeos: cada um começa numa vez.
      const gemeos = linhas.filter((l) => l.numero < linha.numero && l.modelo === linha.modelo).length
      const vez = feito === undefined || feito.modelo !== linha.modelo ? PRIMEIRA_VEZ + gemeos : feito.vez + (outro ? 1 : 0)
      return [{ comodo: linha.comodo, daCasa: comodos, modeloId: linha.modelo, modo: feito?.modo ?? modo, vez, outro: outro && feito !== undefined, tirarAntes: feito?.postos, opcoes: opcoesDaSaida(epoca, padrao, ajustes), fora: listasDeFora(), janelasLivres }]
    })
    const postos: string[] = []
    const citados: CitadoQueFicou[] = []
    let semMovel = 0
    let prontos = 0
    setRodando(true)
    setNota(null)
    // O modelo mobiliado fica na linha: um palpite refeito depois já veria os móveis novos.
    setEscolhidos((antes) => ({ ...antes, ...Object.fromEntries(pedidos.map((p) => [p.comodo.id, p.modeloId])) }))
    mobiliarEmFila(
      pedidos,
      chave,
      ({ comodo, modeloId, modo: usado }, r) => {
        postos.push(...r.postos)
        citados.push(...r.ficaram)
        prontos += 1
        if (r.postos.length === 0) semMovel += 1
        setPilhas((antes) => ({ ...antes, [comodo.id]: [...(antes[comodo.id] ?? []), { modelo: modeloId, vez: r.vez, modo: usado, postos: r.postos, jeito: oJeito }] }))
      },
      (fim) => {
        setRodando(false)
        setUltimos(postos)
        setFicaram(citados)
        setNota(fim === 'recusou' ? CAMADA_RECUSOU : prontos === 0 ? null : textoDosFeitos(prontos, semMovel))
      },
    )
  }

  // O Ctrl+Z do teclado levou o que o aviso conta: ele sai junto.
  const vale = ultimos.length === 0 || ultimos.some((id) => noMapa.has(id))
  const chaveDe = (id: string): string => {
    const chave = chaves.current.get(id) ?? novaChave(id)
    chaves.current.set(id, chave)
    return chave
  }

  return {
    comodos,
    passagens,
    modelos,
    linhas,
    temMoveis,
    rodando,
    nota: vale ? nota : null,
    ficaram: vale ? ficaram : [],
    podeDesfazer,
    escolher: (id, modelo) => setEscolhidos((antes) => ({ ...antes, [id]: modelo })),
    mobiliarUm: (linha) => mobiliar([linha], !linha.falta, chaveDe(linha.comodo.id)),
    mobiliarTodos: () => {
      const faltam = linhas.filter((l) => l.falta)
      mobiliar(faltam.length > 0 ? faltam : linhas, faltam.length === 0, chaveDeTodos)
    },
    desfazer: () => {
      if (podeDesfazer) useMapStore.getState().undo()
    },
  }
}
