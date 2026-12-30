// As sementes dos formatos de cidade, repartidas em Workers: cada um monta a sua fatia e devolve o que achou de errado.
// Um caso: `{ tipo, semente, jeito, casas }`; com `casas`, a cidade é a cheia desse tamanho.
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'

const MAOS = Math.min(4, availableParallelism())

export async function conferirFormatos(casos) {
  const fatias = Array.from({ length: MAOS }, (_, k) => casos.filter((_c, i) => i % MAOS === k))
  const partes = await Promise.all(fatias.map((fatia) => new Promise((ok, falhou) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { formatos: fatia } })
    w.once('message', ok)
    w.once('error', falhou)
  })))
  return { erros: partes.flatMap((p) => p.erros), casas: partes.reduce((n, p) => n + p.casas, 0), menores: partes.map((p) => p.menores).reduce((a, b) => { for (const [k, v] of Object.entries(b)) a[k] = Math.min(a[k] ?? Infinity, v); return a }, {}) }
}

if (!isMainThread && workerData && workerData.formatos) await trabalhar(workerData.formatos)

async function trabalhar(casos) {
  const { cantosDaCasa, conferir, linhaDaRua } = await import('./fonte/cidade.js')
  const { aguaEm, campoDoEstado } = await import('./fonte/agua.js')
  const { amostrar, comprimento } = await import('./fonte/contas.js')
  const { cheiaDoTipo, prontaDoTipo } = await import('./fonte/escolhas/gestosDaCidade.js')
  const { tipoPeloId } = await import('./fonte/tipos.js')
  const erros = []
  const menores = {}
  let total = 0
  for (const { tipo, semente, jeito, casas } of casos) {
    const errar = (oQue) => erros.push(`${tipo} ${semente} ${JSON.stringify(jeito)} ${casas || ''}: ${oQue}`)
    let estado = null
    try {
      estado = casas ? cheiaDoTipo(tipoPeloId(tipo), semente, casas, { jeito }) : prontaDoTipo(tipoPeloId(tipo), semente, { jeito })
    } catch (erro) {
      errar(erro.stack.split('\n').slice(0, 3).join(' '))
      continue
    }
    total += estado.casas.length
    const nome = `${tipo} ${jeito.formato}${casas ? ' cheia' : ''}`
    menores[nome] = Math.min(menores[nome] ?? Infinity, estado.casas.length)
    if (casas && estado.casas.length < casas * 0.95) errar(`nasceram ${estado.casas.length} casas`)
    for (const [falta, n] of Object.entries(conferir(estado))) if (falta !== 'casas' && n) errar(`${falta} = ${n}`)
    const campo = campoDoEstado(estado)
    // A água de `conferir` olha os traços; esta lê o campo, que é o que se vê pintado.
    if (campo) for (const c of estado.casas) if (cantosDaCasa(c).some(([x, y]) => aguaEm(campo, x, y) > 0)) errar(`casa na água em ${c[1]}, ${c[2]}`)
    const soltas = ruasSoltas(estado, linhaDaRua, amostrar, comprimento)
    if (soltas) errar(`${soltas} ruas da cidade sem caminho até as outras`)
  }
  parentPort.postMessage({ erros, casas: total, menores })
}

/** Das ruas da cidade sai um caminho para todas as outras? A água só se passa por ponte, e a ponte é rua. */
function ruasSoltas(estado, linhaDaRua, amostrar, comprimento) {
  const ruas = estado.ruas.filter((r) => !r.beco && !r.feitio).map((r) => ({ r: r.largura / 2, p: amostrar(linhaDaRua(r), 1.5) }))
  const blocos = new Map()
  const de = (x, y) => `${Math.floor(x / 6)}|${Math.floor(y / 6)}`
  ruas.forEach((rua, i) => { for (const p of rua.p) blocos.set(de(...p), [...(blocos.get(de(...p)) || []), [i, p]]) })
  const visto = new Set([0])
  const pilha = [0]
  while (pilha.length) {
    const i = pilha.pop()
    for (const [x, y] of ruas[i].p) for (let u = -1; u <= 1; u += 1) for (let v = -1; v <= 1; v += 1) for (const [k, p] of blocos.get(de(x + u * 6, y + v * 6)) || []) {
      if (visto.has(k) || comprimento(p[0] - x, p[1] - y) > ruas[i].r + ruas[k].r + 1.2) continue
      visto.add(k)
      pilha.push(k)
    }
  }
  if (process.env.VER) ruas.forEach((r, i) => { if (!visto.has(i)) console.log('solta', r.r, JSON.stringify([r.p[0], r.p[r.p.length - 1]])) })
  return ruas.length - visto.size
}
