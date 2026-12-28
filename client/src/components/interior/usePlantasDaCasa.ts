import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { JeitoDeRefazer } from '../../stores/mapa/plantaNaCasa'
import { objetosDoComodo } from '../../regras/interior/citados'
import type { AjustesDoAcabamento } from '../../regras/interior/meusArranjos'
import { mobiliarAosPoucos, type PedidoDeAplicar } from '../../regras/interior/planta/aplicarPlanta'
import type { PlantaGerada, RecusaDaPlanta } from '../../regras/interior/planta/gerador'
import { PLANTAS_PARA_ESCOLHER, type OQueCabe } from '../../regras/interior/planta/oQueCabe'
import { useMapStore } from '../../stores/mapStore'
import { listasDeFora } from './apoioDaEscolha'
import { comAsPortasFechadasNoTracado, desenhoDaPlanta, plantaDaSala, tracadoDaPlanta, type DesenhoDaMiniatura, type PlantaDaSala, type TracadoDaPlanta } from './desenhoDaMiniatura'
import { fraseDaPlanta } from './fraseDaPlanta'
import { gerarNaCasa, oQueCabeDoFio, oQueCabeNaCasa, respostaDoFio, type PedidoDasPlantas } from './geracaoDasPlantas'
import { assinaturaDaCasa, casaDaPlanta, type CasaDaPlanta, type EscolhaDaPlanta } from './plantasDaCasa'
import { cancelar, quandoOcioso, type Alca } from './useMiniaturas'

/*
 * AS PLANTAS NA TELA (P7a): o conjunto sai do worker (`plantas.worker.ts`; meio a um segundo e meio na casa grande) e
 * os móveis de cada miniatura saem um CÔMODO por quadro ocioso (a casa inteira de uma vez travava a tela). O chão, as
 * paredes e as portas aparecem assim que o conjunto chega (são só a grade); os móveis entram depois.
 *
 * A casa é a da store sem a planta (`casaDaPlanta`): pôr, trocar ou tirar a planta não muda a assinatura dela, então
 * nada é gerado de novo a cada clique. Mudou a forma da casa, a porta da rua, o tipo, a época, a riqueza ou a vez: o
 * pedido é outro, e o de antes, se ainda corre, é cancelado com o worker dele.
 *
 * O worker fica aberto enquanto a tela das plantas está aberta (24/12/2026). Um worker novo a cada "Mais plantas" lia o
 * gerador inteiro de novo e começava frio: numa máquina ocupada o botão passava de 5 s em "Fazendo plantas…".
 */

export interface ConjuntoDePlantas {
  /** A casa e a escolha que geraram o conjunto: a planta posta só é marcada no conjunto dela. */
  readonly chave: string
  readonly chaveDaCasa: string
  readonly escolha: EscolhaDaPlanta
  readonly plantas: readonly PlantaGerada[]
  /** O chão, as paredes e as portas de cada planta, na ordem de `plantas`. */
  readonly tracados: readonly TracadoDaPlanta[]
  /** O que cada planta é, em palavras (`fraseDaPlanta.ts`), na ordem de `plantas`. */
  readonly frases: readonly string[]
  readonly recusa: RecusaDaPlanta | null
}

export interface PlantasNaTela {
  readonly casa: CasaDaPlanta | null
  /** A assinatura da casa de agora: muda com a forma, o tamanho e a porta da rua. */
  readonly chaveDaCasa: string
  /** O chão e a porta da rua da casa sem a planta: o fundo de toda miniatura. */
  readonly sala: PlantaDaSala | null
  /** O conjunto à vista; durante um pedido novo da mesma casa, o de antes. */
  readonly conjunto: ConjuntoDePlantas | null
  /** Um pedido em curso: o conjunto à vista é o de antes, ou falta. */
  readonly desenhando: boolean
  /** Os móveis de cada planta do conjunto à vista, pelo índice; o que a fila ociosa ainda não fez falta. */
  readonly moveis: ReadonlyMap<number, DesenhoDaMiniatura>
  /** Esta planta passa na frente da fila dos móveis: o mestre clicou nela antes de ela ficar pronta. */
  readonly adiantar: (indice: number) => void
  /** O tamanho e o tipo que cabem, quando a casa deu nenhuma ou uma planta só; `null` = há o que escolher, ou a conta corre. */
  readonly cabe: OQueCabe | null
}

/** O worker de verdade; `null` sem `Worker` (teste) ou com o navegador recusando. */
function abrirWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null
  try {
    // O `new URL(..., import.meta.url)` é o que o Vite reconhece para empacotar o worker à parte.
    return new Worker(new URL('./plantas.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    return null
  }
}

/** O worker aberto desta tela; `null` = nenhum (o próximo pedido abre). */
interface FioDasPlantas {
  worker: Worker | null
}

function fecharOFio(fio: FioDasPlantas): void {
  if (fio.worker === null) return
  fio.worker.onmessage = null
  fio.worker.onerror = null
  fio.worker.terminate()
  fio.worker = null
}

/** O que se pede ao worker: a conta (a mesma nos dois lados) e a leitura da resposta que vem do fio. */
interface ContaNoFio<T> {
  readonly conta: (pedido: PedidoDasPlantas) => T
  readonly ler: (dado: unknown) => T | null
}
const AS_PLANTAS = { conta: (pedido: PedidoDasPlantas) => gerarNaCasa(pedido, () => performance.now()), ler: respostaDoFio }
const O_QUE_CABE = { conta: oQueCabeNaCasa, ler: oQueCabeDoFio }

/** Faz a conta no worker da tela ou, sem ele, num quadro ocioso. Devolve o cancelar: só o pedido ainda em curso fecha o worker. */
function pedirAoFio<T>(fio: FioDasPlantas, pedido: PedidoDasPlantas, { conta, ler }: ContaNoFio<T>, entregar: (resposta: T | null) => void): () => void {
  let alca: Alca | null = null
  const naTela = (): void => {
    alca = quandoOcioso(() => {
      alca = null
      entregar(conta(pedido))
    })
  }
  fio.worker ??= abrirWorker()
  const { worker } = fio
  if (worker === null) {
    naTela()
    return () => {
      if (alca !== null) cancelar(alca)
    }
  }
  let emCurso = true
  worker.onmessage = (evento) => {
    if (!emCurso) return
    emCurso = false
    entregar(ler(evento.data))
  }
  worker.onerror = (evento) => {
    // O worker que não carrega não cala a tela: a mesma geração roda aqui (mais lenta, mas sai).
    evento.preventDefault()
    if (!emCurso) return
    emCurso = false
    fecharOFio(fio)
    naTela()
  }
  worker.postMessage(pedido)
  return () => {
    if (emCurso) fecharOFio(fio)
    emCurso = false
    if (alca !== null) cancelar(alca)
  }
}

/** Quanto uma fatia dos móveis segura a tela antes de devolver a vez. */
const FATIA_MS = 12

/** Anda a conta até a fatia acabar; `true` = terminou. */
function andarUmaFatia(conta: Generator<undefined, void>): boolean {
  const ate = performance.now() + FATIA_MS
  do {
    if (conta.next().done === true) return true
  } while (performance.now() < ate)
  return false
}

/**
 * Mobilia a planta uma fatia por quadro ocioso e chama `pronto`: dali em diante a store põe os móveis sem refazer a
 * conta (com ela no clique, "Outros móveis" travava a casa grande por mais de um segundo). Devolve o cancelar.
 */
export function mobiliarEmFatias(salaId: string, planta: PlantaGerada, pedido: PedidoDeAplicar, pronto: () => void): () => void {
  const casa = casaDaPlanta(useMapStore.getState().map, salaId, listasDeFora())
  const comodos = casa === null ? null : mobiliarAosPoucos(casa.base, casa.grade, planta, pedido)
  let alca: Alca | null = null
  const passo = (): void => {
    alca = null
    // Pôr no mapa redesenha a tela: vai num quadro só dele.
    alca = quandoOcioso(comodos === null || andarUmaFatia(comodos) ? pronto : passo)
  }
  alca = quandoOcioso(passo)
  return () => {
    if (alca !== null) cancelar(alca)
  }
}

interface MoveisDoConjunto {
  readonly chave: string
  readonly porIndice: ReadonlyMap<number, DesenhoDaMiniatura>
}

const SEM_MOVEIS: ReadonlyMap<number, DesenhoDaMiniatura> = new Map()

/** A casa sem a planta é a mesma antes e depois de pôr uma: a mesma referência, para as miniaturas não se refazerem. */
function useMesmoDesenho(sala: PlantaDaSala | null): PlantaDaSala | null {
  const guardada = useRef(sala)
  if (guardada.current !== sala && JSON.stringify(guardada.current) !== JSON.stringify(sala)) guardada.current = sala
  return guardada.current
}

/** `refazer`: as plantas nascem na casa sem as paredes do dono, a mesma em que a store as põe. A referência tem de ser estável. */
export function usePlantasDaCasa(salaId: string, escolha: EscolhaDaPlanta, vez: number, acabamento: AjustesDoAcabamento, portasAbertas: boolean, portao: boolean, refazer: JeitoDeRefazer): PlantasNaTela {
  const props = useMapStore((s) => s.map.props)
  const regions = useMapStore((s) => s.map.regions)
  const walls = useMapStore((s) => s.map.walls)
  const grid = useMapStore((s) => s.map.grid)
  // O mapa entra pelas referências da casa: a ficha que anda não refaz nada.
  const casa = useMemo(() => casaDaPlanta(useMapStore.getState().map, salaId, listasDeFora(), refazer), [salaId, props, regions, walls, grid, refazer])
  const sala = useMesmoDesenho(useMemo(() => (casa === null ? null : plantaDaSala(casa.base, salaId)), [casa, salaId]))
  const chaveDaCasa = casa === null ? '' : assinaturaDaCasa(casa)
  const chave = `${chaveDaCasa}|${escolha.tipo}|${escolha.epoca}|${escolha.padrao}|${vez}`
  // Os móveis que ficam na casa (os da planta saem na `base`): só eles mudam o que a miniatura mobilia.
  const daCasa = useMemo(() => {
    const regiao = casa?.base.regions.find((r) => r.id === salaId)
    return casa === null || regiao === undefined ? '' : objetosDoComodo(casa.base, regiao).map((p) => `${p.id}@${Math.round(p.x)},${Math.round(p.y)},${p.rotation ?? 0}`).join('|')
  }, [casa, salaId])

  const [conjunto, setConjunto] = useState<ConjuntoDePlantas | null>(null)
  const [moveis, setMoveis] = useState<MoveisDoConjunto>({ chave: '', porIndice: SEM_MOVEIS })
  const [cabe, setCabe] = useState<{ readonly chave: string; readonly valor: OQueCabe } | null>(null)
  const naFrente = useRef<number | null>(null)
  const adiantar = useCallback((indice: number): void => {
    naFrente.current = indice
  }, [])

  const fio = useRef<FioDasPlantas>({ worker: null })
  useEffect(() => {
    const daTela = fio.current
    return () => fecharOFio(daTela)
  }, [])

  // O pedido: só quando a casa ou a escolha mudam (pôr a planta não muda `chave`).
  useEffect(() => {
    const agora = casaDaPlanta(useMapStore.getState().map, salaId, listasDeFora(), refazer)
    if (agora === null || agora.entrada === null || !agora.retangular) return undefined
    const { grade, entrada } = agora
    const pedido: PedidoDasPlantas = { colunas: grade.colunas, linhas: grade.linhas, dentro: grade.dentro, entrada, tipo: escolha.tipo, epoca: escolha.epoca, padrao: escolha.padrao, casas: agora.casas, vez }
    let semResposta = pedirAoFio(fio.current, pedido, AS_PLANTAS, (resposta) => {
      const plantas = resposta?.plantas ?? []
      setConjunto({
        chave,
        chaveDaCasa: assinaturaDaCasa(agora),
        escolha,
        plantas,
        tracados: plantas.map((p) => tracadoDaPlanta(grade, p, agora.base)),
        frases: plantas.map((p) => fraseDaPlanta(p, grade.colunas, entrada)),
        // Resposta torta (pacote velho): para a tela, nenhuma planta saiu.
        recusa: resposta === null ? 'semArrumacao' : resposta.recusa,
      })
      // As plantas já estão na tela: a conta do que cabe corre depois delas, no mesmo worker.
      if (plantas.length >= PLANTAS_PARA_ESCOLHER || (resposta?.recusa ?? 'semArrumacao') !== 'semArrumacao') return
      semResposta = pedirAoFio(fio.current, { ...pedido, oQueCabe: true }, O_QUE_CABE, (valor) => {
        if (valor !== null) setCabe({ chave, valor })
      })
    })
    return () => semResposta()
    // `chave` resume a casa e a escolha; o resto é lido na hora em que o pedido sai.
  }, [chave])

  // Os móveis: uma fatia por quadro ocioso, na casa sem a planta de agora.
  useEffect(() => {
    if (conjunto === null || casa === null || conjunto.chaveDaCasa !== chaveDaCasa || conjunto.plantas.length === 0) return undefined
    const { base, grade } = casa
    naFrente.current = null
    const pedido = { epoca: conjunto.escolha.epoca, padrao: conjunto.escolha.padrao, ajustes: acabamento }
    const fila = conjunto.plantas.map((planta, indice) => ({ planta, indice, comodos: mobiliarAosPoucos(base, grade, planta, pedido) }))
    let viva = true
    let alca: Alca | null = null
    const passo = (): void => {
      alca = null
      const item = fila.find((i) => i.indice === naFrente.current) ?? fila[0]
      if (!viva || item === undefined) return
      // O desenho da planta pronta vai num quadro só dele: junto do último pedaço, a tela parava pelos dois.
      alca = quandoOcioso(andarUmaFatia(item.comodos) ? () => desenhar(item) : passo)
    }
    const desenhar = (item: (typeof fila)[number]): void => {
      alca = null
      fila.splice(fila.indexOf(item), 1)
      const desenho = desenhoDaPlanta(base, grade, item.planta, pedido)
      setMoveis((antes) => ({ chave: conjunto.chave, porIndice: new Map(antes.chave === conjunto.chave ? antes.porIndice : SEM_MOVEIS).set(item.indice, desenho) }))
      if (fila.length > 0) alca = quandoOcioso(passo)
    }
    alca = quandoOcioso(passo)
    return () => {
      viva = false
      if (alca !== null) cancelar(alca)
    }
    // A casa entra pela assinatura e pelos móveis que ficam nela: pôr a planta não refaz as miniaturas. As coisas em cima
    // dos móveis refazem só os móveis: a planta (o worker) é a mesma.
  }, [conjunto, chaveDaCasa, daCasa, acabamento])

  // O conjunto de outra casa não aparece (os índices das casas não valem nela). A chave das portas só troca a cor delas.
  const aVista = useMemo(() => {
    if (conjunto === null || conjunto.chaveDaCasa !== chaveDaCasa) return null
    const comPortao = conjunto.tracados.map((t) => (portao ? t : { ...t, portao: '' }))
    return { ...conjunto, tracados: portasAbertas ? comPortao : comPortao.map(comAsPortasFechadasNoTracado) }
  }, [conjunto, chaveDaCasa, portasAbertas, portao])
  return {
    casa,
    chaveDaCasa,
    sala,
    conjunto: aVista,
    desenhando: casa !== null && casa.entrada !== null && casa.retangular && (aVista === null || aVista.chave !== chave),
    moveis: aVista !== null && moveis.chave === aVista.chave ? moveis.porIndice : SEM_MOVEIS,
    adiantar,
    cabe: aVista !== null && cabe !== null && cabe.chave === chave && aVista.chave === chave ? cabe.valor : null,
  }
}
