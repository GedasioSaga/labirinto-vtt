// As sementes da capital, repartidas em Workers: cada um monta a sua fatia e devolve o que achou de errado.
// Um caso: `{ estilo, semente, jeito, casas }`; com `casas`, a cidade é a cheia desse tamanho.
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'

const MAOS = Math.min(4, availableParallelism())

export async function conferirCapitais(casos) {
  const fatias = Array.from({ length: MAOS }, (_, k) => casos.filter((_c, i) => i % MAOS === k))
  const partes = await Promise.all(fatias.map((fatia) => new Promise((ok, falhou) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { capitais: fatia } })
    w.once('message', ok)
    w.once('error', falhou)
  })))
  return { erros: partes.flatMap((p) => p.erros), casas: partes.reduce((n, p) => n + p.casas, 0), monumentos: partes.reduce((n, p) => n + p.monumentos, 0) }
}

if (!isMainThread && workerData && workerData.capitais) await trabalhar(workerData.capitais)

async function trabalhar(casos) {
  const { tipoPeloId } = await import('./fonte/tipos.js')
  const { cheiaDoTipo, prontaDoTipo } = await import('./fonte/escolhas/gestosDaCidade.js')
  const { conferir, partesDaMuralha } = await import('./fonte/cidade.js')
  const { aguaEm, campoDoEstado } = await import('./fonte/agua.js')
  const { pilaresDoAqueduto } = await import('./fonte/imperio/aqueduto.js')
  const { jeitoCompleto } = await import('./fonte/imperio/estilos.js')
  const capital = tipoPeloId('imperio')
  const erros = []
  const total = { casas: 0, monumentos: 0 }
  for (const { estilo, semente, jeito, casas: pedidas } of casos) {
    const errar = (oQue) => erros.push(`${estilo} ${semente} ${pedidas || ''} ${JSON.stringify(jeito)}: ${oQue}`)
    const gosto = { jeito: { ...jeito, estilo } }
    const e = pedidas ? cheiaDoTipo(capital, semente, pedidas, gosto) : prontaDoTipo(capital, semente, gosto)
    const { casas, ...faltas } = conferir(e)
    total.casas += casas
    total.monumentos += e.monumentos.length
    for (const [qual, quantos] of Object.entries(faltas)) if (quantos) errar(`${quantos} ${qual}`)
    if (casas < 200) errar(`só ${casas} casas`)
    if (pedidas && (casas < pedidas * 0.95 || casas > pedidas * 1.08)) errar(`nasceram ${casas}`)
    const E = jeitoCompleto(gosto.jeito)
    // Cada escolha está mesmo no mapa.
    if (e.muralhas.length !== E.muralhas) errar(`${e.muralhas.length} muralhas`)
    if (Boolean(e.agua) !== E.canal) errar('canal')
    if (e.aquedutos.length !== (E.aqueduto ? 1 : 0)) errar(`${e.aquedutos.length} aquedutos`)
    if (E.aqueduto && pilaresDoAqueduto(e, e.aquedutos[0]).length < 8) errar('aqueduto sem pilar')
    if (e.monumentos.filter((m) => m.tipo === 'palacio').length !== 1) errar('palácio')
    const quais = new Set(['palacio', ...E.quais.split('+')])
    if (e.monumentos.some((m) => !quais.has(m.tipo))) errar('monumento desligado')
    if (!pedidas && e.monumentos.length < Math.min(E.monumentos, 3)) errar(`${e.monumentos.length} monumentos`)
    if (e.ruas.filter((r) => r.avenida).length < { uma: 1, cruz: 2, estrela: 3 }[E.avenida]) errar(`avenida ${E.avenida}`)
    // Toda travessia do canal é uma ponte de pedra, e o portão da avenida é o maior do muro dele.
    if (e.agua && e.ruas.some((r) => r.travessia !== 'pedra' && !r.beco)) errar('rua sem ponte de pedra')
    const campo = campoDoEstado(e)
    if (campo && e.casas.some((c) => aguaEm(campo, c[1], c[2]) > 0)) errar('casa na água')
    for (const m of e.muralhas) {
      const vaos = partesDaMuralha(e, m).portoes.map((p) => p.vao)
      if (Math.max(...vaos) < 11) errar('muro sem portão monumental')
    }
  }
  parentPort.postMessage({ erros, ...total })
}
