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
  const { conferir, ehEscavada, lugarDaCasa, noPonto, partesDaMuralha } = await import('./fonte/cidade.js')
  const { fazerGesto } = await import('./fonte/conta.js')
  const { sorte } = await import('./fonte/contas.js')
  const { quintaisDoEstado, cenaDoMestre } = await import('./fonte/cena.js')
  const { partesDaRua } = await import('./fonte/ruas.js')
  const { NENHUM, andaresDoEstado, larguraDaFace, lerAndar, quedaEntre, sePisa } = await import('./fonte/altas/andares.js')
  const { casasSemCaminho } = await import('./fonte/altas/conferirAlto.js')
  const montanha = tipo === 'montanhosa'
  const erros = []
  const terreno = (faz, traco, tamanho) => ['porTerreno', traco, { faz, tamanho }]
  const SEM_CAMINHO = /sem caminho até/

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

    // Clicar na porta, na janela ou no batente da fachada é clicar na casa. No canto da parede a janela pode ficar por baixo
    // da fachada vizinha, e aí responde a vizinha; a porta é sempre da dona.
    const donas = e.casas.filter(ehEscavada)
    const surdas = relevo.fachadas.filter((f, k) => [[0, 0.3], [-0.32, 0.5], [0.32, 0.5], [0, 0.9]].some(([lado, alto]) => {
      const [u, t] = [lado * f.w, alto * f.face]
      const coisa = noPonto(e, f.x - f.nx * t - f.ny * u, f.y - f.ny * t + f.nx * u)
      return !coisa || coisa.tipo !== 'casa' || (!lado && coisa.id !== lugarDaCasa(donas[k]).n)
    }))
    if (surdas.length) errar('pronta', `${surdas.length} de ${donas.length} fachadas em que o clique não acha a casa`)
    // Aberta, a casa não perde a frente: os dois cliques que a abriram, no mesmo lugar, fecham.
    if (donas.length) {
      const f = relevo.fachadas[semente % donas.length]
      const { n } = lugarDaCasa(donas[semente % donas.length])
      const aberta = fazerGesto(e, 'abrirCasa', [n]).estado
      const coisa = noPonto(aberta, f.x - f.nx * f.face * 0.3, f.y - f.ny * f.face * 0.3)
      if (cenaDoMestre(aberta).relevo.fachadas.length !== donas.length || !coisa || coisa.id !== n) errar('casa aberta', 'a casa escavada perdeu a porta, ou o clique nela não acha mais a casa')
    }

    // Quem tapa a praça do poço de luz e o portão leva a abertura do teto, a luz dela e a muralha.
    if (!montanha) {
      const tapar = ({ x, y }) => fazerGesto(e, 'porTerreno', [[[x - 5, y], [x + 5, y]], { faz: 'tapar', tamanho: 30 }])
      const poco = e.marcos.find((m) => m.tipo === 'claraboia')
      const semPoco = tapar(poco)
      if (semPoco.estado.marcos.some((m) => m.tipo === 'claraboia') || cenaDoMestre(semPoco.estado).relevo.luzes.some((l) => l.x === poco.x && l.y === poco.y)) errar('tapar a praça', 'o poço de luz ficou aceso na rocha')
      if (!/poço de luz/.test(semPoco.avisos.join(' '))) errar('tapar a praça', 'o poço de luz saiu sem aviso')
      const semPortao = tapar(partesDaMuralha(e, e.muralhas[0]).portoes[0])
      if (semPortao.estado.muralhas.length >= e.muralhas.length || !/muralha/.test(semPortao.avisos.join(' '))) errar('tapar o portão', 'a muralha ficou na rocha, ou saiu sem aviso')
    }

    // No mapa vazio não há portão nem dois lados: nenhum gesto tem caminho a cortar.
    if (semente % 5 === 0) {
      let nova = fazerGesto(e, 'vazia', [semente]).estado
      const [cx, cy] = [nova.largura / 2, nova.altura / 2]
      nova = fazerGesto(nova, 'porRua', [[[cx - 26, cy], [cx + 26, cy + 4]], { largura: 3, chao: 'paralelepipedo' }]).estado
      nova = fazerGesto(nova, 'porBairro', [[[cx - 34, cy - 26], [cx + 34, cy - 26], [cx + 34, cy + 26], [cx - 34, cy + 26]], { semente }]).estado
      for (const [k, faz] of (montanha ? ['subir', 'descer', 'puxar'] : ['tapar', 'alargar', 'tunel']).entries()) {
        const a = [cx - 20 + sorte(semente, 971, k) * 40, cy - 14 + sorte(semente, 972, k) * 28]
        const r = fazerGesto(nova, 'porTerreno', [[a, [a[0] + 18, a[1] + 9]], { faz, tamanho: 14 }])
        if (SEM_CAMINHO.test(r.avisos.join(' '))) errar(`mapa vazio, ${faz}`, 'avisa de caminho cortado, e não há portão')
        nova = r.estado
      }
    }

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
    /** Onde não se pisa, bem para dentro. */
    const fundoFora = (v) => !sePisa(v.nivel) && Math.min(v.desce, v.sobe) > 4
    const daBeira = (a) => sePisa(a.nivel) && Math.min(a.desce, a.sobe) < 3
    const noChao = (a, b) => sePisa(a.nivel) && sePisa(b.nivel)
    const quadro = ([[x, y]], l, a) => [[x, y], [x + l, y + 3], [x + l - 3, y + a], [x - 3, y + a - 3]]
    const paraDentro = (agora) => ['porRua', procurar(agora, 9, (a, b) => sePisa(a.nivel) && a.sobe > 5 && fundoFora(b), 16), { largura: 3, chao: 'paralelepipedo' }]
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
      // Do chão para dentro da rocha, da serra ou do vão; e toda lá dentro.
      paraDentro,
      (agora) => ['porRua', procurar(agora, 10, (a, b) => fundoFora(a) && fundoFora(b) && a.nivel === b.nivel, 9), { largura: 3, chao: 'paralelepipedo' }],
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
      limpa(r.estado, `gesto ${i + 1}, ${args[1] && args[1].faz ? args[1].faz : nome}`, ['semCaminho'])
      const semAntes = new Set(casasSemCaminho(agora))
      const tinha = new Set(agora.casas.filter((c) => !semAntes.has(c)))
      if (nome === 'porTerreno' && casasSemCaminho(r.estado).some((c) => tinha.has(c)) && !SEM_CAMINHO.test(r.avisos.join(' '))) errar(`gesto ${i + 1}`, 'casas ilhadas sem aviso')
      if (nome === 'porRua') {
        const rua = r.estado.ruas.find((v) => v.id === r.id)
        if (!rua && !r.avisos.length) errar(`gesto ${i + 1}`, 'rua recusada sem dizer por quê')
        if (rua && !partesDaRua(r.estado, rua).chao.length) errar(`gesto ${i + 1}`, 'rua guardada que não aparece em lugar nenhum')
        const campo = andaresDoEstado(r.estado)
        // A rua que para na rocha ou na serra para no pé da parede: o calçamento não sobe por ela.
        if (rua && gesto === paraDentro && /parou na (rocha|serra)/.test(r.nota)) {
          const fim = lerAndar(campo, ...partesDaRua(r.estado, rua).chao.at(-1).at(-1))
          if (fim.acima !== NENHUM && fim.sobe < larguraDaFace(quedaEntre(campo, fim.acima, fim.nivel)) - 0.3) errar(`gesto ${i + 1}`, 'a rua sobe pela parede da rocha')
        }
        if (rua && [rua.p[0], rua.p.at(-1)].some((p) => fundoFora({ ...lerAndar(campo, ...p) })) && !/parou/.test(r.nota)) errar(`gesto ${i + 1}`, 'a rua acaba onde não se pisa e ninguém diz')
      }
      agora = r.estado
    }
  }
  parentPort.postMessage(erros)
}
