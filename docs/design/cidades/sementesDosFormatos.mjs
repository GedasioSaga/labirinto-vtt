// As sementes dos formatos de cidade, repartidas em Workers: cada um monta a sua fatia e devolve o que achou de errado.
// Um caso: `{ tipo, semente, jeito, terreno, casas }`; com `casas`, a cidade é a cheia desse tamanho.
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
  const { Blocos, amostrar, caixaDosPontos, comprimento, dentroDoContorno } = await import('./fonte/contas.js')
  const { cenaDoMestre } = await import('./fonte/cena.js')
  const { conferirHoje } = await import('./fonte/hoje/conferirHoje.js')
  const { linhaDaVia } = await import('./fonte/hoje/vias.js')
  const { faltasDoImperio } = await import('./fonte/imperio/conferirImperio.js')
  const { cheiaDoTipo, prontaDoTipo } = await import('./fonte/escolhas/gestosDaCidade.js')
  const { tipoPeloId } = await import('./fonte/tipos.js')
  const { casasDaPronta } = await import('./fonte/formatos/escolhasDoFormato.js')
  const erros = []
  const menores = {}
  let total = 0
  for (const { tipo, semente, jeito, terreno, casas } of casos) {
    const gosto = { jeito, ...(terreno ? { terreno: { qual: terreno } } : null) }
    const errar = (oQue) => erros.push(`${tipo} ${semente} ${JSON.stringify(gosto)} ${casas || ''}: ${oQue}`)
    let estado = null
    try {
      estado = casas ? cheiaDoTipo(tipoPeloId(tipo), semente, casas, gosto) : prontaDoTipo(tipoPeloId(tipo), semente, gosto)
    } catch (erro) {
      errar(erro.stack.split('\n').slice(0, 3).join(' '))
      continue
    }
    total += estado.casas.length
    const nome = `${tipo} ${jeito.formato}${casas ? ' cheia' : ''}`
    menores[nome] = Math.min(menores[nome] ?? Infinity, estado.casas.length)
    if (!casas && !estado.tema && estado.casas.length < casasDaPronta(jeito, tipo) * 0.6) errar(`cidade vazia: ${estado.casas.length} casas`)
    if (casas && estado.casas.length < casas * 0.95) errar(`nasceram ${estado.casas.length} casas`)
    const { casas: _casas, ...faltas } = estado.tema ? conferirHoje(estado).faltas : { ...conferir(estado), ...(estado.monumentos ? faltasDoImperio(estado) : null) }
    for (const [falta, n] of Object.entries(faltas)) if (n) errar(`${falta} = ${n}`)
    const numeros = [...estado.ruas, ...estado.muralhas, ...(estado.bairros || []), ...(estado.elevadas || []), ...(estado.aguas || [])].map((v) => v.id).concat(estado.casas.map((c) => c[0]))
    if (new Set(numeros).size !== numeros.length) errar('duas coisas com o mesmo número')
    const campo = !estado.tema && campoDoEstado(estado)
    // A água de `conferir` olha os traços; esta lê o campo, que é o que se vê pintado.
    if (campo) for (const c of estado.casas) if (cantosDaCasa(c).some(([x, y]) => aguaEm(campo, x, y) > 0)) errar(`casa na água em ${c[1]}, ${c[2]}`)
    // Nas de hoje a árvore do quintal é do lote dela, e o terreno só muda o chão; nas outras, tronco nenhum sai do telhado.
    if (terreno && !estado.tema) {
      const paredes = new Blocos(16)
      for (const c of estado.casas) {
        const p = cantosDaCasa(c)
        paredes.por(caixaDosPontos(p), p)
      }
      const enfeites = cenaDoMestre(estado).enfeites.filter((v) => v.tipo !== 'mureta')
      const dentro = enfeites.filter((e) => paredes.perto([e.x, e.y, e.x, e.y]).some((p) => dentroDoContorno(p, e.x, e.y))).length
      if (dentro) errar(`${dentro} enfeites do campo dentro de casa`)
    }
    const soltas = ruasSoltas(estado, estado.tema ? linhaDaVia : linhaDaRua, amostrar, comprimento)
    if (soltas) errar(`${soltas} ruas da cidade sem caminho até as outras`)
    for (const falta of passeiosNaAgua(estado, estado.tema ? linhaDaVia : linhaDaRua, campo ? (x, y) => aguaEm(campo, x, y) : (x, y) => (estado.aguas || []).reduce((m, a) => Math.max(m, fundoDeHoje(a, x, y)), 0), { amostrar, comprimento })) errar(falta)
  }
  parentPort.postMessage({ erros, casas: total, menores })
}

/** Nas de hoje o mar e o lago são contornos, e o rio é uma linha com largura. */
function fundoDeHoje(a, x, y) {
  const ateALinha = (p, fechada) => p.reduce((m, b, i) => (i || fechada ? Math.min(m, noTrecho(x, y, p.at(i - 1), b)) : m), Infinity)
  if (!a.lago) return a.largura / 2 - ateALinha(a.p, false)
  const aneis = [a.p, ...(a.outros || [])]
  return aneis.reduce((n, p) => n + voltasEm(p, x, y), 0) % 2 ? Math.min(...aneis.map((p) => ateALinha(p, true))) : 0
}
function voltasEm(p, x, y) {
  return p.reduce((n, [bx, by], i) => {
    const [ax, ay] = p.at(i - 1)
    return n + (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay) ? 1 : 0)
  }, 0)
}
function noTrecho(x, y, [ax, ay], [bx, by]) {
  const m = (bx - ax) ** 2 + (by - ay) ** 2
  const t = m ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / m)) : 0
  return Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t)
}

/** Rua só entra na água para atravessá-la: sem volta por cima dela, e sem ponta no meio. O píer e o cais são outra coisa. */
function passeiosNaAgua(estado, linhaDaRua, fundoEm, { amostrar, comprimento }) {
  const faltas = []
  const noMapa = ([x, y]) => x > 0 && y > 0 && x < estado.largura && y < estado.altura
  for (const rua of estado.ruas.filter((r) => !r.feitio)) {
    const p = amostrar(linhaDaRua(rua), 1).filter(noMapa)
    const naBorda = ([x, y]) => Math.min(x, y, estado.largura - x, estado.altura - y) < 2
    for (let i = 0; i < p.length; i += 1) {
      let [ate, fundo] = [i, 0]
      for (let f = fundoEm(...p[ate]); f > 0; f = ate < p.length ? fundoEm(...p[ate]) : 0) {
        fundo = Math.max(fundo, f)
        ate += 1
      }
      if (ate === i) continue
      const onde = `em ${p[i].map(Math.round)}`
      const anda = p.slice(i + 1, ate).reduce((s, v, k) => s + comprimento(v[0] - p[i + k][0], v[1] - p[i + k][1]), 0)
      // Um passo só é o arredondamento da beira.
      if (anda > 1 && ((i === 0 && !naBorda(p[0])) || (ate === p.length && !naBorda(p[ate - 1])))) faltas.push(`rua ${rua.id} acaba na água ${onde}`)
      else if (anda > comprimento(p[ate - 1][0] - p[i][0], p[ate - 1][1] - p[i][1]) * 1.12 + 3) faltas.push(`rua ${rua.id} dá volta por cima da água ${onde}`)
      // A ponte reta e enviesada chega à outra margem; quem volta para a mesma faz curva.
      else if (anda > (anda < comprimento(p[ate - 1][0] - p[i][0], p[ate - 1][1] - p[i][1]) * 1.03 + 1 ? fundo * 5.5 + 8 : fundo * 4 + 6)) faltas.push(`rua ${rua.id} sai da margem e volta para a mesma ${onde}`)
      i = ate
    }
  }
  return faltas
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
  return ruas.length - visto.size
}
