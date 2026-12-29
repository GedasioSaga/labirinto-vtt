// As sementes da montanhosa e da subterrânea, repartidas em Workers: cada um confere a sua fatia e devolve só o que achou
// de errado. Em cada semente: a cidade pronta, o que o tipo promete ter e os gestos do mestre um em cima do outro.
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'

const MAOS = Math.min(4, availableParallelism())

export async function conferirAltas(tipo, sementes) {
  const fatias = Array.from({ length: MAOS }, (_, k) => sementes.filter((_s, i) => i % MAOS === k))
  const partes = await Promise.all(fatias.map((fatia) => new Promise((ok, falhou) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { tipoAlto: tipo, fatia } })
    w.once('message', ok)
    w.once('error', falhou)
  })))
  return partes.flat()
}

if (!isMainThread && workerData && workerData.tipoAlto) await trabalhar(workerData)

async function trabalhar({ tipoAlto: tipo, fatia }) {
  const { tipoPeloId } = await import('./fonte/tipos.js')
  const { conferir, ehEscavada, lugarDaCasa } = await import('./fonte/cidade.js')
  const { fazerGesto } = await import('./fonte/conta.js')
  const { sorte } = await import('./fonte/contas.js')
  const { quintaisDoEstado, cenaDoMestre } = await import('./fonte/cena.js')
  const { partesDaRua } = await import('./fonte/ruas.js')
  const { andaresDoEstado, lerAndar, sePisa } = await import('./fonte/altas/andares.js')
  const montanha = tipo === 'montanhosa'
  const erros = []

  for (const semente of fatia) {
    const errar = (onde, oQue) => erros.push(`${tipo} ${semente}, ${onde}: ${oQue}`)
    /** `menos`: o que o gesto pode deixar, desde que o aviso diga. */
    const limpa = (estado, onde, menos = []) => {
      const { casas: _, ...faltas } = conferir(estado)
      for (const [qual, quantos] of Object.entries(faltas)) if (quantos && !menos.includes(qual)) errar(onde, `${quantos} ${qual}`)
      return faltas
    }
    const e = tipoPeloId(tipo).pronta(semente)
    limpa(e, 'pronta')

    const partes = e.ruas.map((r) => partesDaRua(e, r))
    const marcos = (e.marcos || []).map((m) => m.tipo)
    const enfeites = quintaisDoEstado(e).map((v) => v.peca || v.tipo)
    const { relevo } = cenaDoMestre(e)
    const deveTer = (vale, oQue) => { if (!vale) errar('pronta', `sem ${oQue}`) }
    const temPeca = (qual) => enfeites.some((v) => qual.test(v))
    const tipos = (lista, qual) => partes.some((p) => p[lista].some((v) => v.tipo === qual))
    if (montanha) {
      const andares = new Map()
      for (const b of e.bairros) andares.set(b.andar, (andares.get(b.andar) || 0) + e.casas.filter((c) => lugarDaCasa(c).bairro === b.id).length)
      const cheios = [...andares].filter(([, casas]) => casas >= 3).length
      deveTer(cheios >= 3 && cheios <= 5, `3 a 5 terraços com casas (tem ${cheios})`)
      deveTer(tipos('lances', 'ladeira'), 'ladeira')
      deveTer(tipos('lances', 'escadaria'), 'escadaria')
      deveTer(tipos('pontes', 'pedra'), 'ponte de pedra')
      deveTer(tipos('pontes', 'corda'), 'ponte de corda')
      deveTer(relevo.quedas.length > 0, 'cachoeira')
      deveTer(marcos.includes('menagem') || marcos.includes('sineira'), 'castelo ou mosteiro')
      deveTer(marcos.filter((m) => m === 'vigia').length >= 2, 'torres de vigia')
      deveTer(temPeca(/pinheiro/), 'pinheiros')
      deveTer(temPeca(/ovelha|feno/), 'pasto')
    } else {
      deveTer(e.casas.filter(ehEscavada).length >= 20, 'casas escavadas')
      deveTer(e.casas.filter((c) => !ehEscavada(c)).length >= 50, 'casas soltas')
      deveTer(partes.some((p) => p.pontes.length), 'ponte')
      deveTer(e.relevo.liquido.formas.length > 0, 'lago ou lava')
      for (const m of ['claraboia', 'fornalha']) deveTer(marcos.includes(m), m)
      deveTer(temPeca(/cristal/), 'cristais')
      deveTer(temPeca(/cogumelo/), 'cogumelos')
    }
    deveTer(marcos.includes('mina'), 'mina')
    deveTer(e.muralhas.length, 'portão')

    // Os gestos do mestre, um em cima do outro, em lugares que saem da semente.
    const q = (...k) => sorte(semente, 970, ...k)
    /** Um ponto que serve para o gesto, e outro a `longe` dele. */
    const procurar = (agora, k, serve, longe = 18) => {
      const campo = andaresDoEstado(agora)
      for (let n = 0; n < 900; n += 1) {
        const a = [14 + q(k, n, 1) * (agora.largura - 28), 14 + q(k, n, 2) * (agora.altura - 28)]
        const giro = q(k, n, 3) * Math.PI * 2
        const b = [a[0] + Math.cos(giro) * longe, a[1] + Math.sin(giro) * longe]
        if (serve({ ...lerAndar(campo, ...a) }, { ...lerAndar(campo, ...b) })) return [a, b]
      }
      return [[40, 40], [40 + longe, 40]]
    }
    const daBeira = (a) => sePisa(a.nivel) && Math.min(a.desce, a.sobe) < 3
    const noChao = (a, b) => sePisa(a.nivel) && sePisa(b.nivel)
    const quadro = ([[x, y]], l, a) => [[x, y], [x + l, y + 3], [x + l - 3, y + a], [x - 3, y + a - 3]]
    const terreno = (faz, traco, tamanho) => ['porTerreno', traco, { faz, tamanho }]
    const gestos = [
      ...(montanha ? [
        (agora) => terreno('puxar', procurar(agora, 1, daBeira), 12),
        (agora) => terreno('puxar', procurar(agora, 2, daBeira), 22),
        (agora) => terreno('subir', procurar(agora, 3, noChao), 18),
        (agora) => terreno('descer', procurar(agora, 4, noChao), 14),
        (agora) => terreno('novo', quadro(procurar(agora, 5, noChao), 28, 24)),
      ] : [
        (agora) => terreno('alargar', procurar(agora, 1, (a, b) => sePisa(a.nivel) && a.sobe < 6 && !sePisa(b.nivel)), 20),
        (agora) => terreno('tunel', procurar(agora, 2, (a, b) => sePisa(a.nivel) && !sePisa(b.nivel), 34), 9),
        (agora) => terreno('tapar', procurar(agora, 3, noChao), 14),
        (agora) => terreno('alargar', procurar(agora, 4, (a, b) => sePisa(a.nivel) && !sePisa(b.nivel)), 28),
      ]),
      (agora) => ['porRua', procurar(agora, 6, noChao, 46), { largura: semente % 2 ? 3 : 2, chao: 'paralelepipedo' }],
      (agora) => ['porBairro', quadro(procurar(agora, 7, noChao), 40, 34), { semente, paleta: montanha ? 'serra' : 'laje' }],
      (agora) => ['sortearDeNovo', agora.bairros[semente % agora.bairros.length].id, semente + 50],
      (agora) => ['apagar', { tipo: 'rua', id: agora.ruas[semente % agora.ruas.length].id }],
      (agora) => ['abrirCasa', agora.casas[(semente * 7) % agora.casas.length][0]],
      (agora) => terreno(montanha ? 'puxar' : 'alargar', procurar(agora, 8, daBeira), 16),
    ]
    let agora = e
    for (const [i, gesto] of gestos.entries()) {
      const [nome, ...args] = gesto(agora)
      const r = fazerGesto(agora, nome, args)
      // O gesto pode cortar um caminho do mestre; o que ele não pode é calar.
      const { semCaminho } = limpa(r.estado, `gesto ${i + 1}, ${args[1] && args[1].faz ? args[1].faz : nome}`, ['semCaminho'])
      if (nome === 'porTerreno' && semCaminho > conferir(agora).semCaminho && !/sem caminho até o portão/.test(r.avisos.join(' '))) errar(`gesto ${i + 1}`, 'casas ilhadas sem aviso')
      agora = r.estado
    }
  }
  parentPort.postMessage(erros)
}
