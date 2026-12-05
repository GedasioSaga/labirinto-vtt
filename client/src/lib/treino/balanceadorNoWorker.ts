import { pedidoDoAchar } from './atendimentoDoBalanceador'
import { buscarNumeros, type BuscaDoAchar, type LutaDaMedida, type LutaDoBalanco, type PedidoDeMedida } from './balanceador'
import type { BalancoDaSerie, PropostaDoAchar } from './balanceadorComum'
import { dividirLutas, juntarLutas, quantosWorkers, WORKERS_DO_ACHAR_NO_MAXIMO, WORKERS_NO_MAXIMO, type ParteDasLutas } from './divisaoDasLutas'
import type { SaidaDasLutas } from './lutasNoWorker'
import { respostaDoBalanceador, type PedidoAoBalanceador, type RespostaDoBalanceador } from './protocoloDoBalanceador'

/**
 * O LADO DA PÁGINA DO BALANCEADOR: abre o(s) worker(s), manda o pedido, repassa o
 * progresso e entrega a saída. A promessa nunca rejeita (como
 * `lutasNoWorker.ts`): diz se deu certo, se foi cancelada ou se falhou.
 *
 * B2 (lutas em paralelo): com K > 1 workers (`workersDaMaquina`), o "Testar"
 * divide as N lutas por índice em K partes (`divisaoDasLutas.ts`), junta na
 * ordem do índice e UM worker soma (`fecharBalanco`: a mesma soma de 1 worker,
 * então o mesmo balanço); o "Achar os números" conduz a busca aqui
 * (`buscarNumeros`) e divide cada medida (as 40 lutas de cada tentativa e as
 * da conferência) nos K. Fim, erro de qualquer um ou Cancelar fecham todos.
 */

export interface CanalDoBalanceador {
  postMessage(pedido: PedidoAoBalanceador): void
  terminate(): void
  onmessage: ((evento: MessageEvent) => void) | null
  onerror: ((evento: ErrorEvent) => void) | null
}

export type ProgressoDoBalanceador = (feitas: number, total: number, fase: string) => void

export interface BalanceadorNoWorker<T> {
  saida: Promise<SaidaDasLutas<T>>
  cancelar(): void
}

type PedidoDoTestar = Extract<PedidoAoBalanceador, { tipo: 'balanco' }>
type PedidoDoAcharAoWorker = Extract<PedidoAoBalanceador, { tipo: 'achar' }>

export function abrirWorkerDoBalanceador(): CanalDoBalanceador {
  return new Worker(new URL('./balanceador.worker.ts', import.meta.url), { type: 'module' })
}

/** K desta máquina: os núcleos e, só no Chromium (a WebView2 do app), a memória em GB (`navigator.deviceMemory`). */
export function workersDaMaquina(maximo = WORKERS_NO_MAXIMO): number {
  if (typeof navigator === 'undefined') return 1
  const memoria = 'deviceMemory' in navigator && typeof navigator.deviceMemory === 'number' ? navigator.deviceMemory : undefined
  return quantosWorkers(navigator.hardwareConcurrency, memoria, maximo)
}

function textoDoErro(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro)
}

function somar(lista: readonly number[]): number {
  return lista.reduce((soma, valor) => soma + valor, 0)
}

function executar<T>(
  pedido: PedidoAoBalanceador,
  valorDa: (resposta: RespostaDoBalanceador) => T | null,
  progresso: ProgressoDoBalanceador,
  abrir: () => CanalDoBalanceador,
): BalanceadorNoWorker<T> {
  let encerrar: (fim: SaidaDasLutas<T>) => void = () => undefined
  const saida = new Promise<SaidaDasLutas<T>>((resolver) => {
    let canal: CanalDoBalanceador
    try {
      canal = abrir()
    } catch (erro) {
      resolver({ ok: false, motivo: 'falhou', detalhe: textoDoErro(erro) })
      return
    }
    let aberto = true
    encerrar = (fim) => {
      if (!aberto) return
      aberto = false
      canal.onmessage = null
      canal.onerror = null
      canal.terminate()
      resolver(fim)
    }
    canal.onmessage = (evento) => {
      const resposta = respostaDoBalanceador(evento.data)
      if (resposta === null) return encerrar({ ok: false, motivo: 'falhou', detalhe: 'resposta do balanceador com forma inválida' })
      if (resposta.tipo === 'progresso') return progresso(resposta.feitas, resposta.total, resposta.fase)
      if (resposta.tipo === 'erro') return encerrar({ ok: false, motivo: 'falhou', detalhe: resposta.motivo })
      const valor = valorDa(resposta)
      const ms = resposta.ms
      encerrar(valor === null ? { ok: false, motivo: 'falhou', detalhe: `resposta "${resposta.tipo}" ao pedido "${pedido.tipo}"` } : { ok: true, valor, ms })
    }
    canal.onerror = (evento) => {
      evento.preventDefault()
      encerrar({ ok: false, motivo: 'falhou', detalhe: evento.message || 'o worker do balanceador parou com erro' })
    }
    canal.postMessage(pedido)
  })
  return { saida, cancelar: () => encerrar({ ok: false, motivo: 'cancelado', detalhe: 'cancelado' }) }
}

/** Os K workers de um pedido dividido. */
interface Turma<T> {
  enviar(indice: number, pedido: PedidoAoBalanceador): void
  /** Fecha um worker que não tem mais o que fazer: a memória dele volta antes do fim. */
  dispensar(indice: number): void
  encerrar(fim: SaidaDasLutas<T>): void
}

/** As respostas que seguem o pedido (o erro de qualquer worker encerra a turma antes). */
type RespostaDaParte = Exclude<RespostaDoBalanceador, { tipo: 'erro' }>

/**
 * Abre K workers, ouve todos e fecha todos no fim, no erro de qualquer um (ou exceção ao tratar a resposta) e no
 * Cancelar. Worker que não abre = falha, com os já abertos fechados.
 */
function emTurma<T>(k: number, abrir: () => CanalDoBalanceador, comecar: (turma: Turma<T>) => void, aoResponder: (indice: number, resposta: RespostaDaParte, turma: Turma<T>) => void): BalanceadorNoWorker<T> {
  let encerrar: (fim: SaidaDasLutas<T>) => void = () => undefined
  const saida = new Promise<SaidaDasLutas<T>>((resolver) => {
    const canais: (CanalDoBalanceador | null)[] = []
    let aberta = true
    const dispensar = (indice: number): void => {
      const canal = canais[indice] ?? null
      if (canal === null) return
      canais[indice] = null
      canal.onmessage = null
      canal.onerror = null
      canal.terminate()
    }
    encerrar = (fim) => {
      if (!aberta) return
      aberta = false
      canais.forEach((_, indice) => dispensar(indice))
      resolver(fim)
    }
    const falhar = (detalhe: string): void => encerrar({ ok: false, motivo: 'falhou', detalhe })
    // O canal dispensado não recebe mais pedido: `?.` é o worker que já saiu, caso do domínio.
    const turma: Turma<T> = { enviar: (indice, pedido) => canais[indice]?.postMessage(pedido), dispensar, encerrar: (fim) => encerrar(fim) }
    try {
      for (let indice = 0; indice < k; indice += 1) {
        const canal = abrir()
        canais.push(canal)
        canal.onmessage = (evento) => {
          const resposta = respostaDoBalanceador(evento.data)
          if (resposta === null) return falhar('resposta do balanceador com forma inválida')
          if (resposta.tipo === 'erro') return falhar(resposta.motivo)
          try {
            aoResponder(indice, resposta, turma)
          } catch (erro) {
            falhar(textoDoErro(erro))
          }
        }
        canal.onerror = (evento) => {
          evento.preventDefault()
          falhar(evento.message || 'o worker do balanceador parou com erro')
        }
      }
      comecar(turma)
    } catch (erro) {
      falhar(textoDoErro(erro))
    }
  })
  return { saida, cancelar: () => encerrar({ ok: false, motivo: 'cancelado', detalhe: 'cancelado' }) }
}

/** As partes que já voltaram, juntadas na ordem do índice quando todas chegam (`null` = ainda falta alguma). */
function juntarSeCompleto<L>(partes: readonly ParteDasLutas[], recebidas: ReadonlyMap<number, readonly L[]>, n: number): L[] | null {
  if (recebidas.size < partes.length) return null
  // Com todas as partes recebidas nenhuma falta; uma lista vazia no lugar faria o `juntarLutas` recusar (RangeError).
  return juntarLutas(partes.map((parte, indice) => ({ parte, lutas: recebidas.get(indice) ?? [] })), n)
}

/** O "Testar" em K workers: cada um luta uma parte; o worker 0 soma a lista juntada. */
function testarEmPartes(pedido: PedidoDoTestar, progresso: ProgressoDoBalanceador, abrir: () => CanalDoBalanceador, k: number): BalanceadorNoWorker<BalancoDaSerie> {
  const inicio = performance.now()
  const partes = dividirLutas(pedido.n, k)
  const recebidas = new Map<number, readonly LutaDoBalanco[]>()
  const feitas = partes.map(() => 0)
  const robo = { opcoes: pedido.opcoes, catalogo: pedido.catalogo }
  return emTurma<BalancoDaSerie>(
    partes.length,
    abrir,
    (turma) => partes.forEach((parte, indice) => turma.enviar(indice, { tipo: 'lutas', serie: pedido.serie, ...parte, ...robo })),
    (indice, resposta, turma) => {
      if (resposta.tipo === 'progresso') {
        feitas[indice] = resposta.feitas
        progresso(somar(feitas), pedido.n, resposta.fase)
        return
      }
      if (resposta.tipo === 'balanco') return turma.encerrar({ ok: true, valor: resposta.balanco, ms: performance.now() - inicio })
      if (resposta.tipo !== 'lutas') throw new Error(`resposta "${resposta.tipo}" ao pedido "lutas"`)
      recebidas.set(indice, resposta.lutas)
      feitas[indice] = resposta.lutas.length
      progresso(somar(feitas), pedido.n, 'Lutando')
      // O worker 0 fica para somar; os outros saem assim que entregam.
      if (indice !== 0) turma.dispensar(indice)
      const lutas = juntarSeCompleto(partes, recebidas, pedido.n)
      if (lutas !== null) turma.enviar(0, { tipo: 'fecharBalanco', serie: pedido.serie, n: pedido.n, lutas, ...robo })
    },
  )
}

/** A medida em curso do "Achar os números" em K workers. */
interface MedidaEmPartes {
  pedido: PedidoDeMedida
  partes: ParteDasLutas[]
  recebidas: Map<number, readonly LutaDaMedida[]>
  feitas: number[]
}

/** O "Achar os números" em K workers: a busca roda aqui; cada medida vai dividida, e as lutas voltam na ordem do índice. */
function acharEmPartes(pedido: PedidoDoAcharAoWorker, progresso: ProgressoDoBalanceador, abrir: () => CanalDoBalanceador, k: number): BalanceadorNoWorker<PropostaDoAchar> {
  const inicio = performance.now()
  const robo = { opcoes: pedido.opcoes, catalogo: pedido.catalogo }
  // Num objeto, e não em `let`: as respostas mudam os dois, e o tsc não vê mudança feita dentro de função.
  const estado: { busca: BuscaDoAchar | null; medida: MedidaEmPartes | null } = { busca: null, medida: null }
  const seguir = (turma: Turma<PropostaDoAchar>, passo: IteratorResult<PedidoDeMedida, PropostaDoAchar>): void => {
    if (passo.done === true) return turma.encerrar({ ok: true, valor: passo.value, ms: performance.now() - inicio })
    const medida = passo.value
    const partes = dividirLutas(medida.n, k)
    estado.medida = { pedido: medida, partes, recebidas: new Map(), feitas: partes.map(() => 0) }
    partes.forEach((parte, indice) => turma.enviar(indice, { tipo: 'medida', serie: pedido.serie, alvos: pedido.alvos, ajuste: medida.ajuste, semente: medida.semente, contar: medida.contar, ...parte, ...robo }))
  }
  return emTurma<PropostaDoAchar>(
    k,
    abrir,
    (turma) => {
      // O mesmo pedido relido que o worker de 1 lê (`pedidoDoAchar`): torto = a mesma mensagem de erro.
      const busca = buscarNumeros(pedidoDoAchar(pedido), progresso)
      estado.busca = busca
      seguir(turma, busca.next())
    },
    (indice, resposta, turma) => {
      const { busca, medida } = estado
      if (busca === null || medida === null) throw new Error(`resposta "${resposta.tipo}" fora de uma medida`)
      if (resposta.tipo === 'progresso') {
        medida.feitas[indice] = resposta.feitas
        const feitas = medida.pedido.feitas + somar(medida.feitas)
        progresso(feitas, Math.max(medida.pedido.total, feitas + 1), medida.pedido.fase)
        return
      }
      if (resposta.tipo !== 'medida') throw new Error(`resposta "${resposta.tipo}" ao pedido "medida"`)
      medida.recebidas.set(indice, resposta.lutas)
      medida.feitas[indice] = resposta.lutas.length
      const lutas = juntarSeCompleto(medida.partes, medida.recebidas, medida.pedido.n)
      if (lutas === null) return
      estado.medida = null
      seguir(turma, busca.next(lutas))
    },
  )
}

/** O "Testar": N lutas com os contadores; K > 1 divide as lutas em K workers (B2). */
export function testarNoWorker(
  pedido: PedidoDoTestar,
  progresso: ProgressoDoBalanceador,
  abrir: () => CanalDoBalanceador = abrirWorkerDoBalanceador,
  k: number = workersDaMaquina(),
): BalanceadorNoWorker<BalancoDaSerie> {
  if (k > 1) return testarEmPartes(pedido, progresso, abrir, k)
  return executar(pedido, (resposta) => (resposta.tipo === 'balanco' ? resposta.balanco : null), progresso, abrir)
}

/** O "Achar os números"; K > 1 divide cada medida em K workers (B2), até 8 (`WORKERS_DO_ACHAR_NO_MAXIMO`, bloco 18). */
export function acharNoWorker(
  pedido: PedidoDoAcharAoWorker,
  progresso: ProgressoDoBalanceador,
  abrir: () => CanalDoBalanceador = abrirWorkerDoBalanceador,
  k: number = workersDaMaquina(WORKERS_DO_ACHAR_NO_MAXIMO),
): BalanceadorNoWorker<PropostaDoAchar> {
  if (k > 1) return acharEmPartes(pedido, progresso, abrir, k)
  return executar(pedido, (resposta) => (resposta.tipo === 'achar' ? resposta.proposta : null), progresso, abrir)
}
