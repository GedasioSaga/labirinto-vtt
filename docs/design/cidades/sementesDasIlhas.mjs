// As sementes das ilhas e das cidades com escolhas, repartidas em Workers: cada um monta a sua fatia e devolve o que
// achou de errado e quantas casas têm a frente longe da rua. Um caso: `{ tipo, semente, gosto, ligacao }`.
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'

const MAOS = Math.min(4, availableParallelism())

export async function conferirCasos(casos) {
  const fatias = Array.from({ length: MAOS }, (_, k) => casos.filter((_c, i) => i % MAOS === k))
  const partes = await Promise.all(fatias.map((fatia) => new Promise((ok, falhou) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { casosDasIlhas: fatia } })
    w.once('message', ok)
    w.once('error', falhou)
  })))
  const soma = (qual) => partes.reduce((n, p) => n + p[qual], 0)
  return { erros: partes.flatMap((p) => p.erros), casas: soma('casas'), longe: soma('longe') }
}

if (!isMainThread && workerData && workerData.casosDasIlhas) await trabalhar(workerData.casosDasIlhas)

async function trabalhar(casos) {
  const { tipoPeloId } = await import('./fonte/tipos.js')
  const { prontaDoTipo } = await import('./fonte/escolhas/gestosDaCidade.js')
  const { conferir, linhaDaRua, cantosDaCasa } = await import('./fonte/cidade.js')
  const { cenaDoMestre, quintaisDoEstado } = await import('./fonte/cena.js')
  const { dentroDoContorno, distanciaAoTrecho } = await import('./fonte/contas.js')
  const { PONTES, ligacoesDoEstado } = await import('./fonte/ilhas/ligacao.js')
  const { oQueHaNaIlha, terrasDoEstado } = await import('./fonte/ilhas/terras.js')
  const { ESCOLHAS } = await import('./fonte/escolhas/escolhas.js')
  const valorDosArmazens = ESCOLHAS.costeira.find((i) => i.id === 'armazens').ler
  const erros = []
  const total = { casas: 0, longe: 0 }

  for (const { tipo, semente, gosto, ligacao } of casos) {
    const errar = (oQue) => erros.push(`${tipo} ${semente} ${JSON.stringify(gosto.jeito)}: ${oQue}`)
    const e = prontaDoTipo(tipoPeloId(tipo), semente, gosto)
    const { casas, longeDaRua, ...faltas } = conferir(e)
    total.casas += casas
    total.longe += longeDaRua
    if (!casas) errar('nenhuma casa')
    for (const [qual, quantos] of Object.entries(faltas)) if (quantos) errar(`${quantos} ${qual}`)
    const { armazens } = gosto.jeito
    if (tipo === 'costeira' && armazens !== undefined && valorDosArmazens(e) !== armazens) errar(`${valorDosArmazens(e)} armazéns`)
    if (tipo === 'arquipelago') asIlhas(e, gosto.jeito.quantas, ligacao, errar)
    // O anexo branco se lê como casa: também não pode estar na rua nem em cima de outra. A beira da rua é irregular, e a
    // quina dele pode encostar nela.
    if (gosto.estilo && semente % 8 === 0) {
      const linhas = e.ruas.map((r) => [linhaDaRua(r), r.largura / 2 - 0.4])
      const cantos = e.casas.map((casa) => cantosDaCasa(casa))
      for (const { cantos: P } of quintaisDoEstado(e).filter((v) => v.tipo === 'puxado')) {
        const meio = [(P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2]
        if (linhas.some(([linha, meia]) => P.some(([x, y]) => linha.some((p, k) => k && distanciaAoTrecho(x, y, ...linha[k - 1], ...p) < meia)))) errar(`anexo na rua em ${meio}`)
        if (cantos.some((c) => dentroDoContorno(c, ...meio))) errar(`anexo em cima de casa em ${meio}`)
      }
    }
  }
  parentPort.postMessage({ erros, ...total })

  function asIlhas(e, quantas, ligacao, errar) {
    const terras = terrasDoEstado(e)
    if (terras.ilhas.size < quantas) errar(`${terras.ilhas.size} ilhas`)
    const comCasa = [...terras.ilhas.keys()].filter((id) => oQueHaNaIlha(e, id).casas)
    if (comCasa.length < 2 || !ligacao) return
    const ligacoes = ligacoesDoEstado(e)
    const tocadas = (pontos, folga) => [...new Set(pontos.map((p) => terras.quem(...p, folga)))].filter((id) => id > 0)
    if (ligacao === 'barco') {
      const pontes = ligacoes.filter((l) => l.tipos.some((t) => PONTES.includes(t))).length
      if (pontes) errar(`${pontes} pontes`)
      const comCais = new Set(cenaDoMestre(e, { semQuintal: true }).obras.filter((o) => o.tipo === 'pier' || o.tipo === 'cais').flatMap((o) => tocadas(o.linha, 4)))
      for (const id of comCasa) if (!comCais.has(id)) errar(`ilha ${id} com casa e sem cais`)
      return
    }
    // De ponte em ponte, da primeira ilha com casa se chega a todas as outras.
    const chegou = new Set([comCasa[0]])
    const pontes = ligacoes.filter((l) => l.tipos.every((t) => PONTES.includes(t))).map((l) => tocadas(linhaDaRua(l.rua), 3))
    for (let antes = 0; antes < chegou.size;) {
      antes = chegou.size
      for (const pontas of pontes) if (pontas.some((id) => chegou.has(id))) for (const id of pontas) chegou.add(id)
    }
    for (const id of comCasa) if (!chegou.has(id)) errar(`ilha ${id} com casa e sem ponte até ela`)
  }
}
