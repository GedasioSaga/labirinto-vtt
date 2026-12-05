// @vitest-environment node
/**
 * AS LUTAS EM PARALELO (B2 do balanceador completo, docs/design/balanceador-completo/PLANO.md §6): o "Testar" e o
 * "Achar os números" divididos em 3 workers dão o MESMO balanço e a MESMA proposta que 1 worker, byte a byte (as lutas
 * por índice, juntadas e somadas na ordem do índice). Os "workers" são canais na mesma thread que copiam o pedido e
 * cada resposta com `structuredClone`, como o `postMessage` (o molde de `lutasNoWorker.test.ts`); o tempo com workers
 * de verdade é o `e2e/b2-lutas-em-paralelo.spec.ts`.
 */
import { describe, expect, it } from 'vitest'
import { atenderBalanceador } from './atendimentoDoBalanceador'
import { acharNoWorker, testarNoWorker, type CanalDoBalanceador } from './balanceadorNoWorker'
import { dividirLutas, juntarLutas, quantosWorkers, WORKERS_DO_ACHAR_NO_MAXIMO } from './divisaoDasLutas'
import { doisContraUm, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import type { PedidoAoBalanceador } from './protocoloDoBalanceador'

/** Canais que atendem na volta do laço de eventos e param de responder no `terminate`; contam os abertos e os fechados. */
function canaisNaMesmaThread(): { abrir: () => CanalDoBalanceador; abertos: () => number; fechados: () => number } {
  let abertos = 0
  let fechados = 0
  const abrir = (): CanalDoBalanceador => {
    abertos += 1
    let vivo = true
    const canal: CanalDoBalanceador = {
      onmessage: null,
      onerror: null,
      terminate: () => {
        if (vivo) fechados += 1
        vivo = false
      },
      postMessage: (pedido: PedidoAoBalanceador) => {
        const copia = structuredClone(pedido)
        setTimeout(() => {
          if (!vivo) return
          atenderBalanceador(copia, (resposta) => (vivo ? canal.onmessage?.(new MessageEvent('message', { data: structuredClone(resposta) })) : undefined), () => performance.now())
        }, 0)
      },
    }
    return canal
  }
  return { abrir, abertos: () => abertos, fechados: () => fechados }
}

const SERIE = { sistema: SISTEMA_DO_TESTE, lutadores: doisContraUm(), semente: 7 }
/** 2 x 100 lutas 2x1 no Testar e ~2 x 560 no Achar: alguns segundos; o teto evita reprovar pela máquina no grupo 'rapido'. */
const TETO_DO_TESTE_MS = 60_000

describe('as lutas divididas em K workers (B2)', () => {
  it('o Testar em 3 workers dá o mesmo balanço que 1 worker; dividir e juntar cobrem as 100 lutas; Cancelar fecha os 3', { timeout: TETO_DO_TESTE_MS }, async () => {
    expect(dividirLutas(100, 3)).toEqual([{ inicio: 0, fim: 34 }, { inicio: 34, fim: 67 }, { inicio: 67, fim: 100 }])
    expect(juntarLutas([{ parte: { inicio: 2, fim: 4 }, lutas: ['c', 'd'] }, { parte: { inicio: 0, fim: 2 }, lutas: ['a', 'b'] }], 4)).toEqual(['a', 'b', 'c', 'd'])
    expect(() => juntarLutas([{ parte: { inicio: 0, fim: 2 }, lutas: ['a', 'b'] }], 4)).toThrow(RangeError)
    // K: o menor entre 4 e os núcleos - 1; 1 com 4 GB ou menos; sem saber a memória (fora do Chromium), pelos núcleos.
    expect([quantosWorkers(20, 8), quantosWorkers(20, 4), quantosWorkers(3, 8), quantosWorkers(8, undefined), quantosWorkers(undefined, 8)]).toEqual([4, 1, 2, 4, 1])

    const pedido = { tipo: 'balanco', serie: SERIE, n: 100 } as const // `as const`: o literal 'balanco' e o 100 de LUTAS_POR_TESTE, não é cast
    const um = canaisNaMesmaThread()
    const tres = canaisNaMesmaThread()
    const avisos: number[] = []
    const deUm = await testarNoWorker(pedido, () => undefined, um.abrir, 1).saida
    const deTres = await testarNoWorker(pedido, (feitas) => avisos.push(feitas), tres.abrir, 3).saida
    if (!deUm.ok || !deTres.ok) throw new Error(`o Testar falhou: ${JSON.stringify([deUm, deTres])}`)
    expect(JSON.stringify(deTres.valor)).toBe(JSON.stringify(deUm.valor))
    expect([um.abertos(), tres.abertos(), tres.fechados()]).toEqual([1, 3, 3])
    expect(Math.max(...avisos)).toBe(100)

    const cancelados = canaisNaMesmaThread()
    const execucao = testarNoWorker(pedido, () => undefined, cancelados.abrir, 3)
    execucao.cancelar()
    expect(await execucao.saida).toEqual({ ok: false, motivo: 'cancelado', detalhe: 'cancelado' })
    expect([cancelados.abertos(), cancelados.fechados()]).toEqual([3, 3])
  })

  it('o Achar os números em 3 workers (cada tentativa de 40 lutas dividida) dá a mesma proposta que 1 worker', { timeout: TETO_DO_TESTE_MS }, async () => {
    const pedido = { tipo: 'achar', serie: SERIE, alvos: [SERIE.lutadores.vagas[2].origem], meta: { turnos: 6, vitoria: null }, botoes: { hp: true, escudo: false, dano: false, atributos: false, tecnicas: false } } as const // `as const`: o literal 'achar', não é cast
    const um = canaisNaMesmaThread()
    const tres = canaisNaMesmaThread()
    const deUm = await acharNoWorker(pedido, () => undefined, um.abrir, 1).saida
    const deTres = await acharNoWorker(pedido, () => undefined, tres.abrir, 3).saida
    if (!deUm.ok || !deTres.ok) throw new Error(`o Achar falhou: ${JSON.stringify([deUm, deTres])}`)
    expect(deUm.valor.tentativas.length).toBeGreaterThan(1)
    expect(JSON.stringify(deTres.valor)).toBe(JSON.stringify(deUm.valor))
    expect([tres.abertos(), tres.fechados()]).toEqual([3, 3])
  })
  // Bloco 18 (o 3×3 do "Achar" abaixo de 60 s na tela): o "Achar" usa até 8 workers (o "Testar" segue com até 4), e a
  // proposta em 8 workers é a mesma de 1, byte a byte (as lutas por índice, juntadas na ordem do índice).
  it('o Achar os números usa até 8 workers e em 8 dá a mesma proposta que 1 worker (o Testar segue com até 4)', { timeout: TETO_DO_TESTE_MS }, async () => {
    expect([quantosWorkers(20, 8, WORKERS_DO_ACHAR_NO_MAXIMO), quantosWorkers(6, 8, WORKERS_DO_ACHAR_NO_MAXIMO), quantosWorkers(20, 4, WORKERS_DO_ACHAR_NO_MAXIMO), quantosWorkers(20, 8)]).toEqual([8, 5, 1, 4])
    const pedido = { tipo: 'achar', serie: SERIE, alvos: [SERIE.lutadores.vagas[2].origem], meta: { turnos: 6, vitoria: null }, botoes: { hp: true, escudo: false, dano: false, atributos: false, tecnicas: false } } as const // `as const`: o literal 'achar', não é cast
    const um = canaisNaMesmaThread()
    const oito = canaisNaMesmaThread()
    const deUm = await acharNoWorker(pedido, () => undefined, um.abrir, 1).saida
    const deOito = await acharNoWorker(pedido, () => undefined, oito.abrir, 8).saida
    if (!deUm.ok || !deOito.ok) throw new Error(`o Achar falhou: ${JSON.stringify([deUm, deOito])}`)
    expect(JSON.stringify(deOito.valor)).toBe(JSON.stringify(deUm.valor))
    expect([oito.abertos(), oito.fechados()]).toEqual([8, 8])
  })
})
