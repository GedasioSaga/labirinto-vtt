'use strict'
/**
 * AS AÇÕES medidas, uma função cada. Cada chamada é UMA rodada: abre o navegador, monta a cena, faz a ação com o mouse de
 * verdade e devolve `{ medidas, notas, placa, erros }`. Medida é número ou lista de números (uma amostra por passo).
 *
 * `r` (a rodada): `lado`, `paredes`, `map` (nome neutro), `outroMapa` (só em `trocar`), `comJanela`, `memoria` (dividida pelas
 * rodadas do mesmo mapa: o ponto que funcionou na primeira vale para todas, nos dois lados), `comecou(cdp)` no fim da
 * preparação e `terminou()` no fim da ação (entre os dois é que o `--perfil` liga o perfil de CPU).
 *
 * Quem roda: `medir-acoes.cjs`, que tem os comandos no cabeçalho.
 */
const { r1 } = require('./comum.cjs')
const p = require('./pagina.cjs')
const m = require('./mesa.cjs')

const CASAS_DO_ARRASTO = 12
const IDAS_E_VOLTAS = 3
const PASSOS_DOS_JOGADORES = 16
const JOGADORES = 4
const CASA_PERTO_PX = 40

const comPrefixo = (prefixo, medidas) => Object.fromEntries(Object.entries(medidas).map(([nome, valor]) => [`${prefixo}_${nome}`, valor]))
const semOPapel = (medidas) => Object.fromEntries(Object.entries(medidas).map(([nome, valor]) => [nome.replace(/^mestre_/, ''), valor]))

async function fechando(r, mesa, acao) {
  try {
    const saida = await acao()
    await r.terminou()
    return { notas: {}, ...saida, placa: await p.placaDeVideo(mesa.page), erros: [...mesa.erros] }
  } finally {
    await mesa.fechar()
  }
}

/** Abre o mapa e espera a tela sossegar: o começo de toda ação que não mede a abertura. */
async function mestreAberto(r, mapas) {
  const mesa = await m.mestreNaLista({ lado: r.lado, mapas, paredes: r.paredes, comJanela: r.comJanela })
  try {
    const clique = await mesa.clicarNoMapa()
    await p.esperarInterativo(mesa.page, clique, true)
    await p.esperarSossego(mesa.page, clique, 2500, 60_000)
    await m.ferramentaSelecionar(mesa.page)
    return mesa
  } catch (erro) {
    await mesa.fechar()
    throw erro
  }
}

// ---------------------------------------------------------------- abrir, objetos, câmera e troca de cena

/** Do clique no mapa até a tela responder (`interativo`), sossegar (`assentou`) e a última textura subir (`objetos_prontos`). */
async function abrir(r) {
  const mesa = await m.mestreNaLista({ lado: r.lado, mapas: [r.map], paredes: r.paredes, comJanela: r.comJanela })
  return fechando(r, mesa, async () => {
    await r.comecou(mesa.cdp)
    const antes = await p.metricas(mesa.cdp)
    const clique = await mesa.clicarNoMapa()
    const aberto = await p.esperarInterativo(mesa.page, clique, true)
    const sossego = await p.esperarSossego(mesa.page, clique)
    const depois = await p.metricas(mesa.cdp)
    const { maior_tarefa_ms, tarefas_longas_ms } = await p.janela(mesa.page, clique, clique + sossego.assentou_ms + 1)
    const { texturas_mb, nos_na_cena } = await p.memoriaDaPlaca(mesa.page, 'appMestre')
    return {
      medidas: {
        ...aberto, assentou_ms: sossego.assentou_ms, objetos_prontos_ms: sossego.ultima_textura_ms, maior_tarefa_ms, tarefas_longas_ms,
        cpu_ate_sossegar_ms: r1((depois.get('TaskDuration') - antes.get('TaskDuration')) * 1000),
        texturas_de_bytes: sossego.texturas_de_bytes, megapixels_de_textura: sossego.megapixels_de_textura, texturas_na_placa_mb: texturas_mb, nos_na_cena,
      },
      notas: sossego.bateu_no_teto ? { a_tela_nao_sossegou_no_teto: true } : {},
    }
  })
}

/** O ponto com mais objetos em volta (8 casas): é onde a aproximação refaz mais imagens. */
function pontoCheioDeObjetos(map) {
  const perto = (o) => map.props.filter((q) => Math.hypot(q.x - o.x, q.y - o.y) <= 8 * map.grid).length
  const [melhor] = map.props.map((o) => ({ o, n: perto(o) })).sort((a, b) => b.n - a.n)
  return melhor === undefined ? null : { x: melhor.o.x, y: melhor.o.y, quantos: melhor.n }
}

/** Objetos todos prontos: ao abrir, e de novo ao chegar perto (a imagem de cada um é refeita no nível do zoom). */
async function objetos(r) {
  const alvo = pontoCheioDeObjetos(r.map)
  if (alvo === null) throw new Error('este mapa não tem objeto')
  const mesa = await m.mestreNaLista({ lado: r.lado, mapas: [r.map], paredes: r.paredes, comJanela: r.comJanela })
  return fechando(r, mesa, async () => {
    await r.comecou(mesa.cdp)
    const clique = await mesa.clicarNoMapa()
    await p.esperarInterativo(mesa.page, clique, true)
    const aoAbrir = await p.esperarSossego(mesa.page, clique, 5000, 120_000)
    await m.ferramentaSelecionar(mesa.page)
    const t0 = await p.agora(mesa.page)
    await p.centrarEAproximar(mesa.page, 'appMestre', alvo, r.map.grid, 60)
    const fimDoGesto = await p.agora(mesa.page)
    const perto = await p.esperarSossego(mesa.page, t0, 5000, 120_000)
    const { maior_tarefa_ms } = await p.janela(mesa.page, t0, await p.agora(mesa.page))
    return {
      medidas: {
        abrir_objetos_prontos_ms: aoAbrir.ultima_textura_ms, abrir_texturas_de_bytes: aoAbrir.texturas_de_bytes, abrir_megapixels_de_textura: aoAbrir.megapixels_de_textura,
        perto_objetos_prontos_depois_do_gesto_ms: perto.ultima_textura_ms === null ? null : Math.max(0, r1(perto.ultima_textura_ms - (fimDoGesto - t0))),
        perto_texturas_de_bytes: perto.texturas_de_bytes, perto_megapixels_de_textura: perto.megapixels_de_textura, perto_maior_tarefa_ms: maior_tarefa_ms,
      },
      notas: { objetos_perto_do_ponto: alvo.quantos, ...(aoAbrir.bateu_no_teto || perto.bateu_no_teto ? { a_tela_nao_sossegou_no_teto: true } : {}) },
    }
  })
}

/** Arrastar o mapa inteiro, aproximar e afastar com a roda, e arrastar de perto. */
async function camera(r) {
  const { ancora } = m.postosDoGrupo(r.map, 1)
  const mesa = await mestreAberto(r, [r.map])
  return fechando(r, mesa, async () => {
    const paginas = { mestre: { page: mesa.page, cdp: mesa.cdp } }
    const c = await p.centroDoCanvas(mesa.page)
    const circulo = (t) => ({ x: c.x + 200 * Math.cos(t * Math.PI * 3), y: c.y + 200 * Math.sin(t * Math.PI * 3) })
    await r.comecou(mesa.cdp)
    const longe = await p.medir(paginas, () => p.arrastar(mesa.page, 'middle', circulo, 3000))
    await mesa.page.waitForTimeout(800)
    const zoom = await p.medir(paginas, async () => {
      await p.rodarARoda(mesa.page, c, -100, 2000)
      await p.rodarARoda(mesa.page, c, 100, 2000)
    })
    await p.centrarEAproximar(mesa.page, 'appMestre', ancora, r.map.grid, CASA_PERTO_PX)
    await p.esperarSossego(mesa.page, await p.agora(mesa.page), 1500, 30_000)
    const perto = await p.medir(paginas, () => p.arrastar(mesa.page, 'middle', circulo, 3000))
    return { medidas: { ...comPrefixo('pan_longe', semOPapel(longe)), ...comPrefixo('zoom', semOPapel(zoom)), ...comPrefixo('pan_perto', semOPapel(perto)) } }
  })
}

/** Uma troca de cena pela store (`switchScene`, o que o clique na lista de Cenas chama): a parte parada, a volta e o sossego. */
async function trocarPara(page, cena) {
  const troca = await page.evaluate((id) => {
    const t0 = performance.now()
    const trocou = window.__labSonda.adventureStore.getState().switchScene(id)
    return { t0, trocou, parado: performance.now() - t0 }
  }, cena)
  if (!troca.trocou) throw new Error('a cena não trocou')
  const { interativo_ms } = await p.esperarInterativo(page, troca.t0, false)
  const sossego = await p.esperarSossego(page, troca.t0, 2500, 60_000)
  const { maior_tarefa_ms, tarefas_longas_ms } = await p.janela(page, troca.t0, troca.t0 + sossego.assentou_ms + 1)
  return { parado_ms: r1(troca.parado), interativo_ms, assentou_ms: sossego.assentou_ms, objetos_prontos_ms: sossego.ultima_textura_ms, maior_tarefa_ms, tarefas_longas_ms }
}

/** Ir à outra cena e voltar, 3 vezes. A primeira ida (cena nunca vista) sai à parte das seguintes. */
async function trocar(r) {
  const mesa = await mestreAberto(r, [r.map, r.outroMapa])
  return fechando(r, mesa, async () => {
    const [grande, pequena] = mesa.cenas
    await mesa.page.waitForFunction((id) => window.__labSonda.adventureStore.getState().cache[id]?.status === 'ok', pequena)
    await r.comecou(mesa.cdp)
    const medidas = {}
    const somar = (prefixo, troca) => {
      for (const [nome, valor] of Object.entries(comPrefixo(prefixo, troca))) medidas[nome] = [...(medidas[nome] ?? []), valor]
    }
    for (let i = 0; i < IDAS_E_VOLTAS; i++) {
      somar(i === 0 ? 'primeira_ida' : 'ida', await trocarPara(mesa.page, pequena))
      somar('volta', await trocarPara(mesa.page, grande))
    }
    return { medidas, notas: { a_ida_abre_o_mapa_de_paredes: r.outroMapa.walls.length } }
  })
}

// ---------------------------------------------------------------- arrastar parede, sala e chão

const LISTA_DO_TIPO = { parede: 'walls', sala: 'regions', chao: 'floor' }
const ACAO_DO_TIPO = { parede: 'moveWallLive', sala: 'moveRegionLive', chao: 'moveFloorPieceLive' }
const { noTerreo } = m
const meioDaParede = (w) => ({ x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 })
const tamanhoDaParede = (w) => Math.hypot(w.x2 - w.x1, w.y2 - w.y1)

function dentroDoPoligono(pontos, q) {
  let dentro = false
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i++) {
    const a = pontos[i]
    const b = pontos[j]
    if (a.y > q.y !== b.y > q.y && q.x < ((b.x - a.x) * (q.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro
  }
  return dentro
}

/** Tudo o que pode estar por cima do chão num ponto e tem posição própria. */
const soltosDoMapa = (map) => [...map.tokens, ...(map.props ?? []), ...(map.pins ?? []), ...(map.lights ?? []), ...(map.markers ?? []), ...(map.stairs ?? []), ...(map.carimbos ?? [])].filter((o) => typeof o.x === 'number')

/** Onde apertar para pegar cada coisa, do mais provável ao menos: `[{ id, ponto }]`. Quem decide é o teste na tela. */
function candidatos(tipo, map) {
  const soltos = soltosDoMapa(map)
  const folga = (q, menos) => Math.min(...soltos.map((o) => Math.hypot(o.x - q.x, o.y - q.y)), ...map.walls.filter((w) => w !== menos).map((w) => m.distanciaAteParede(q, w)), 1e6)
  if (tipo === 'parede') {
    return map.walls
      .filter((w) => w.regionId === undefined && w.desenhoId === undefined && !w.door && w.locked !== true && w.hidden !== true && noTerreo(w) && tamanhoDaParede(w) >= map.grid)
      .map((w) => ({ id: w.id, ponto: meioDaParede(w), folga: folga(meioDaParede(w), w) }))
      .sort((a, b) => b.folga - a.folga)
      .slice(0, 12)
  }
  if (tipo === 'sala') {
    const paredesDe = (sala) => map.walls.filter((w) => w.regionId === sala.id && !w.door && w.hidden !== true)
    return map.regions
      .filter((s) => s.locked !== true && noTerreo(s))
      .map((s) => ({ s, paredes: paredesDe(s) }))
      .filter(({ paredes }) => paredes.length > 0)
      .sort((a, b) => b.paredes.length - a.paredes.length)
      .slice(0, 12)
      .map(({ s, paredes }) => {
        const [w] = [...paredes].sort((a, b) => tamanhoDaParede(b) - tamanhoDaParede(a))
        return { id: s.id, ponto: meioDaParede(w) }
      })
  }
  const pontos = []
  for (const peca of map.floor.filter((f) => f.locked !== true && f.hidden !== true && f.op === 'add' && f.shape.kind === 'rect' && noTerreo(f))) {
    const { cx, cy, w, h } = peca.shape
    for (let i = 1; i < 24; i++) {
      for (let j = 1; j < 24; j++) {
        const q = { x: cx - w / 2 + (w * i) / 24, y: cy - h / 2 + (h * j) / 24 }
        if (map.regions.some((s) => dentroDoPoligono(s.points, q))) continue
        pontos.push({ id: peca.id, ponto: q, area: w * h, folga: folga(q) })
      }
    }
  }
  // A maior peça primeiro (é o contorno que mais custa), no ponto mais longe de tudo.
  return pontos.sort((a, b) => b.area - a.area || b.folga - a.folga).slice(0, 30)
}

const formaNaStore = (page, tipo, id) =>
  page.evaluate(
    ({ lista, tipo: t, id: alvo }) => {
      const item = window.__labSonda.mapStore.getState().map[lista].find((i) => i.id === alvo)
      if (item === undefined) return null
      return JSON.stringify(t === 'parede' ? [item.x1, item.y1, item.x2, item.y2] : t === 'sala' ? item.points : item.shape)
    },
    { lista: LISTA_DO_TIPO[tipo], tipo, id },
  )

/**
 * Desfaz o arrasto, solta a escolha (o painel da peça escolhida cobre o mapa) e espera a tela voltar. Sem passo novo no
 * desfazer (nada andou), não desfaz.
 */
async function desfazer(page, passosAntes) {
  await page.evaluate((antes) => {
    const s = window.__labSonda.mapStore.getState()
    if (s.past.length > antes) s.undo()
    window.__labSonda.mapStore.getState().setSelection([])
    window.__labSonda.mapStore.getState().setActiveTool('select')
  }, passosAntes)
  await p.esperarSossego(page, await p.agora(page), 800, 20_000)
}
const passosNoDesfazer = (page) => page.evaluate(() => window.__labSonda.mapStore.getState().past.length)

/**
 * Um arrasto com o mouse, uma casa por vez, do ponto até `CASAS_DO_ARRASTO` casas para o lado, e o soltar. `null` se a coisa
 * não andou (o ponto pegou outro item, um painel estava na frente...). Deixa o mapa como estava.
 */
async function arrastarComOMouse(mesa, tipo, alvo, grade, rumo) {
  const { page } = mesa
  await m.ferramentaSelecionar(page)
  const a = await p.naTela(page, 'appMestre', alvo.ponto)
  const noMapa = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y) instanceof HTMLCanvasElement, a)
  const naoPegou = (porque) => {
    mesa.porqueNaoPegou = porque
    return null
  }
  if (!noMapa) return naoPegou('há um painel em cima do ponto')
  const antes = await formaNaStore(page, tipo, alvo.id)
  const passosAntes = await passosNoDesfazer(page)
  const casaPx = grade * a.escala
  await page.mouse.move(a.x, a.y)
  // Longe do aperto anterior no tempo: dois apertos seguidos viram duplo clique (renomear a sala).
  await page.waitForTimeout(600)
  await page.mouse.down()
  // Sai da folga do clique antes de medir: o primeiro movimento também levanta as guias.
  await page.mouse.move(a.x + rumo * 8, a.y)
  await page.waitForTimeout(300)
  // Uma casa de prova e de volta: o ponto que pegou outra coisa sai já, sem pagar o arrasto inteiro (no chão, segundos).
  await page.mouse.move(a.x + rumo * casaPx, a.y)
  await page.waitForTimeout(400)
  if ((await formaNaStore(page, tipo, alvo.id)) === antes) {
    const escolhidos = await page.evaluate((id) => {
      const { selection } = window.__labSonda.mapStore.getState()
      return JSON.stringify(selection)?.replaceAll(id, 'o alvo').slice(0, 200)
    }, alvo.id)
    await page.mouse.up()
    await desfazer(page, passosAntes)
    return naoPegou(`não andou uma casa (escolhido: ${escolhidos})`)
  }
  await page.mouse.move(a.x + rumo * 8, a.y)
  await page.waitForTimeout(400)
  await p.ligarPassos(page)
  const medidas = await p.medir({ mestre: { page, cdp: mesa.cdp } }, async () => {
    for (let i = 1; i <= CASAS_DO_ARRASTO; i++) {
      await page.mouse.move(a.x + rumo * casaPx * i, a.y)
      await page.waitForTimeout(40)
    }
  })
  await page.waitForTimeout(300)
  const passos = await p.lerPassos(page)
  const andou = (await formaNaStore(page, tipo, alvo.id)) !== antes
  const t0 = await p.agora(page)
  await page.mouse.up()
  const soltar = await p.esperarSossego(page, t0, 1000, 30_000)
  await desfazer(page, passosAntes)
  if (!andou) return naoPegou('voltou ao lugar antes de soltar')
  if ((await formaNaStore(page, tipo, alvo.id)) !== antes) return naoPegou('o desfazer não devolveu a forma')
  return { passo_ms: passos.map(r1), ...semOPapel(medidas), cpu_por_passo_ms: r1(medidas.mestre_cpu_total_ms / CASAS_DO_ARRASTO), soltar_assentou_ms: soltar.assentou_ms }
}

/** Sem ponto livre para o mouse: os mesmos passos pelas ações que o arrasto chama na store. Fica anotado no JSON. */
async function arrastarPelaStore(mesa, tipo, alvo, grade, rumo) {
  const { page } = mesa
  const antes = await formaNaStore(page, tipo, alvo.id)
  const passosAntes = await passosNoDesfazer(page)
  let passos = []
  const medidas = await p.medir({ mestre: { page, cdp: mesa.cdp } }, async () => {
    passos = await page.evaluate(
      async ({ acao, id, dx, casas }) => {
        const store = window.__labSonda.mapStore
        const inicial = store.getState().map
        const tempos = []
        for (let i = 0; i < casas; i++) {
          const t0 = performance.now()
          store.getState()[acao](id, dx, 0)
          await new Promise((resolver) => requestAnimationFrame(() => setTimeout(resolver, 0)))
          tempos.push(performance.now() - t0)
          await new Promise((resolver) => setTimeout(resolver, 40))
        }
        store.getState().commitDragHistory(inicial)
        return tempos
      },
      { acao: ACAO_DO_TIPO[tipo], id: alvo.id, dx: rumo * grade, casas: CASAS_DO_ARRASTO },
    )
  })
  const andou = (await formaNaStore(page, tipo, alvo.id)) !== antes
  await desfazer(page, passosAntes)
  return andou ? { passo_ms: passos.map(r1), ...semOPapel(medidas), cpu_por_passo_ms: r1(medidas.mestre_cpu_total_ms / CASAS_DO_ARRASTO), soltar_assentou_ms: null } : null
}

/**
 * Arrasta uma coisa do `tipo`. A primeira rodada procura um ponto que pegue; as outras usam o mesmo, e os dois lados também.
 * `perto`: aproxima até a casa ter 40 px (parede e sala); o chão é arrastado com o mapa inteiro na tela.
 */
async function arrastarUm(r, mesa, tipo, perto) {
  const rumoDe = (alvo) => (alvo.ponto.x + (CASAS_DO_ARRASTO + 1) * r.map.grid < r.map.width * r.map.grid ? 1 : -1)
  if (r.memoria[tipo]?.como === 'nada andou') return { medidas: {}, como: 'nada andou' }
  const lista = r.memoria[tipo] === undefined ? candidatos(tipo, r.map).map((alvo) => ({ alvo, como: 'mouse' })) : [r.memoria[tipo]]
  for (const { alvo, como } of lista) {
    if (como !== 'mouse') break
    if (perto) await p.centrarEAproximar(mesa.page, 'appMestre', alvo.ponto, r.map.grid, CASA_PERTO_PX)
    let medidas = await arrastarComOMouse(mesa, tipo, alvo, r.map.grid, rumoDe(alvo))
    // O ponto que já pegou numa rodada ganha mais duas tentativas: um aviso na tela ou uma tarefa no meio do aperto passa logo.
    for (let vez = 1; medidas === null && r.memoria[tipo] !== undefined && vez < 3; vez++) {
      await mesa.page.waitForTimeout(3000)
      medidas = await arrastarComOMouse(mesa, tipo, alvo, r.map.grid, rumoDe(alvo))
    }
    if (medidas === null) continue
    r.memoria[tipo] = { alvo, como: 'mouse' }
    return { medidas, como: 'mouse' }
  }
  // Pela store só se o mouse nunca pegou: trocar de jeito entre as rodadas misturaria duas medidas.
  if (r.memoria[tipo]?.como === 'mouse') throw new Error(`o ponto que pegava (${tipo}) deixou de pegar nesta rodada: ${mesa.porqueNaoPegou}`)
  for (const { alvo } of lista) {
    const medidas = await arrastarPelaStore(mesa, tipo, alvo, r.map.grid, rumoDe(alvo))
    if (medidas === null) continue
    r.memoria[tipo] = { alvo, como: 'store' }
    return { medidas, como: 'store' }
  }
  r.memoria[tipo] = { alvo: null, como: 'nada andou' }
  return { medidas: {}, como: 'nada andou' }
}

/** A cópia sem camada travada: no mapa do dono, travada, ninguém arrasta. Vale igual nos dois lados. */
const destravado = (map) => ({ ...map, lockedLayers: [] })

async function arrastarTipos(r, tipos, perto) {
  const mesa = await mestreAberto(r, [destravado(r.map)])
  return fechando(r, mesa, async () => {
    await r.comecou(mesa.cdp)
    const medidas = {}
    const notas = {}
    for (const tipo of tipos) {
      const arrasto = await arrastarUm(r, mesa, tipo, perto)
      Object.assign(medidas, comPrefixo(tipo, arrasto.medidas))
      notas[`${tipo}_pelo`] = arrasto.como
    }
    return { medidas, notas }
  })
}

const arrastar = (r) => arrastarTipos(r, ['parede', 'sala'], true)
const chao = (r) => arrastarTipos(r, ['chao'], false)

// ---------------------------------------------------------------- mesa com jogadores

const RUMOS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]]

/** O passo de um jogador, medido dentro da página do mestre: o que roda na hora e quando sai a tela do último jogador. */
function passoDoJogador(page, pedido) {
  return page.evaluate(async ({ clientId, tokenId, dx, dy, reqId }) => {
    const ficha = () => window.__labSonda.mapStore.getState().map.tokens.find((t) => t.id === tokenId)
    const antes = ficha()
    const { fio } = window.__des
    const desde = fio.length
    const telas = () => fio.slice(desde).filter(([, , tipo]) => /^(snapshot|delta|patch)$/.test(tipo))
    const t0 = performance.now()
    window.__emitTauri('net:message', { clientId, msg: { type: 'token.move', reqId, tokenId, x: antes.x + dx, y: antes.y + dy } })
    const naHora = performance.now() - t0
    // 400 ms sem tela nova: as dos colegas saem uma por tarefa, logo atrás.
    for (;;) {
      await new Promise((resolver) => setTimeout(resolver, 50))
      const ultima = telas().at(-1)?.[0] ?? t0
      if (performance.now() - Math.max(ultima, t0 + naHora) >= 400) break
    }
    const depois = ficha()
    const mandadas = telas()
    return {
      andou: depois.x !== antes.x || depois.y !== antes.y, na_hora_ms: naHora, ultima_tela_ms: mandadas.length === 0 ? null : mandadas.at(-1)[0] - t0,
      telas: new Set(mandadas.map(([, c]) => c)).size, bytes: mandadas.reduce((s, [, , , b]) => s + b, 0),
    }
  }, pedido)
}

/** Ímpar: a ficha é solta fora da casa de onde saiu, e dá para conferir que o arrasto andou. */
const CASAS_DO_MESTRE = 9

/** Aperta em cima de uma ficha de jogador e acha um rumo em que ela vai uma casa e volta. Devolve com o botão ainda apertado. */
async function pegarFichaQueAnda(mesa, grade) {
  const { page } = mesa
  const tentativas = []
  for (let ficha = 0; ficha < JOGADORES; ficha++) {
    const ondeEsta = () => page.evaluate((id) => {
      const { x, y } = window.__labSonda.mapStore.getState().map.tokens.find((t) => t.id === id)
      return { x, y }
    }, m.idDaFicha(ficha))
    const onde = await ondeEsta()
    await p.centrarEAproximar(page, 'appMestre', onde, grade, CASA_PERTO_PX)
    const a = await p.naTela(page, 'appMestre', onde)
    const casasAndadas = async () => {
      const q = await ondeEsta()
      return Math.hypot(q.x - onde.x, q.y - onde.y) / grade
    }
    await page.mouse.move(a.x, a.y)
    await page.waitForTimeout(600)
    await page.mouse.down()
    for (const [dx, dy] of RUMOS) {
      const levar = (casas) => page.mouse.move(a.x + dx * grade * a.escala * casas, a.y + dy * grade * a.escala * casas)
      await levar(1)
      await page.waitForTimeout(700)
      const ida = await casasAndadas()
      await levar(0)
      await page.waitForTimeout(700)
      const volta = await casasAndadas()
      if (ida >= 0.9 && volta < 0.5) return { ficha, levar, andou: async () => (await casasAndadas()) >= 0.5 }
      tentativas.push(`ficha ${ficha + 1} rumo ${dx},${dy}: foi ${r1(ida)}, voltou a ${r1(volta)}`)
    }
    await page.mouse.up()
    await page.waitForTimeout(700)
  }
  throw new Error(`nenhuma ficha anda uma casa no arrasto do mestre (${tentativas.join('; ')})`)
}

/** Mesa online com 4 jogadores (1 com tela): o passo de cada um e, depois, o mestre arrastando a ficha do primeiro. */
async function andar(r) {
  const grupo = m.postosDoGrupo(r.map, JOGADORES)
  const mesa = await mestreAberto(r, [m.comFichas(r.map, grupo.postos)])
  return fechando(r, mesa, async () => {
    await p.centrarEAproximar(mesa.page, 'appMestre', grupo.ancora, r.map.grid, CASA_PERTO_PX)
    await m.abrirMesaOnline(mesa)
    const comTela = await m.jogadorComTela(mesa, 0)
    const jogadores = [comTela]
    for (let i = 1; i < JOGADORES; i++) jogadores.push(await m.jogadorSemTela(mesa, i))
    const antesDeAtribuir = await p.agora(comTela.page)
    for (let i = 0; i < JOGADORES; i++) await m.atribuir(mesa, i)
    await p.esperarInterativo(comTela.page, antesDeAtribuir, true)
    await p.esperarSossego(mesa.page, await p.agora(mesa.page), 2500, 60_000)

    const paginas = { mestre: { page: mesa.page, cdp: mesa.cdp }, jogador: { page: comTela.page, cdp: comTela.cdp } }
    await r.comecou(mesa.cdp)
    const passos = []
    let recusados = 0
    const rumoDe = jogadores.map((_, i) => i)
    const doJogador = await p.medir(paginas, async () => {
      for (let n = 0; n < PASSOS_DOS_JOGADORES; n++) {
        const i = n % JOGADORES
        // Parede no caminho: o mestre recusa, e a ficha tenta o rumo seguinte. As mesmas regras dão o mesmo trajeto nos dois lados.
        for (let tentativa = 0; tentativa < RUMOS.length; tentativa++) {
          const [dx, dy] = RUMOS[rumoDe[i] % RUMOS.length]
          const passo = await passoDoJogador(mesa.page, { clientId: jogadores[i].clientId, tokenId: m.idDaFicha(i), dx: dx * r.map.grid, dy: dy * r.map.grid, reqId: `medida-${n}-${tentativa}` })
          if (passo.andou) {
            passos.push(passo)
            break
          }
          recusados += 1
          rumoDe[i] += 1
        }
      }
    })

    // O mestre leva uma ficha com o mouse para uma casa vizinha livre e de volta: o arrasto também para na parede e no
    // barranco, e num mapa cheio deles uma linha reta de 8 casas não anda. A do jogador que tem tela primeiro.
    await m.ferramentaSelecionar(mesa.page)
    const arrasto = await pegarFichaQueAnda(mesa, r.map.grid)
    await p.ligarPassos(mesa.page)
    const doMestre = await p.medir(paginas, async () => {
      for (let i = 1; i <= CASAS_DO_MESTRE; i++) {
        await arrasto.levar(i % 2)
        await mesa.page.waitForTimeout(80)
      }
    })
    await mesa.page.waitForTimeout(300)
    const passosDoMestre = await p.lerPassos(mesa.page)
    // Soltar não entra na conta: cada casa do arrasto já saiu para os jogadores, e o soltar mediu 0 ms de trava.
    await mesa.page.mouse.up()
    if (!(await arrasto.andou())) throw new Error('o arrasto do mestre não andou com a ficha')

    return {
      medidas: {
        passo_na_hora_ms: passos.map((x) => r1(x.na_hora_ms)), passo_ultima_tela_ms: passos.filter((x) => x.ultima_tela_ms !== null).map((x) => r1(x.ultima_tela_ms)), passo_bytes: passos.map((x) => x.bytes),
        ...comPrefixo('passos', doJogador), mestre_arrasta_passo_ms: passosDoMestre.map(r1), ...comPrefixo('mestre_arrasta', doMestre),
      },
      notas: { mestre_arrasta_a_ficha_do_jogador: arrasto.ficha + 1, paredes_ao_alcance_da_visao: grupo.paredes_ao_alcance, passos_aceitos: passos.length, pedidos_recusados: recusados, telas_por_passo_max: Math.max(0, ...passos.map((x) => x.telas)) },
    }
  })
}

/** Do clique em "Atribuir" até a tela do jogador responder e sossegar, com o recorte inteiro saindo do mestre. */
async function jogador(r) {
  const grupo = m.postosDoGrupo(r.map, 1)
  const mesa = await mestreAberto(r, [m.comFichas(r.map, grupo.postos)])
  return fechando(r, mesa, async () => {
    await m.abrirMesaOnline(mesa)
    const j = await m.jogadorComTela(mesa, 0)
    await p.esperarSossego(mesa.page, await p.agora(mesa.page), 1500, 30_000)
    await r.comecou(j.cdp)
    const t0 = await p.agora(j.page)
    const clique = await m.atribuir(mesa, 0)
    // Mestre parado por mais tempo que o jogador espera (`SILENCE_DEAD_AFTER_MS`): a conexão dele cai e, com o servidor de
    // mentira, a volta é recusada. A medida do mestre continua valendo, e a da tela sai vazia com o motivo na nota.
    let naoAbriu = null
    const aberto = await p.esperarInterativo(j.page, t0, true, 40_000).catch((erro) => {
      naoAbriu = erro.message
      return { primeiro_quadro_ms: null, interativo_ms: null }
    })
    const sossego = naoAbriu === null ? await p.esperarSossego(j.page, t0) : { assentou_ms: null, ultima_textura_ms: null }
    const { maior_tarefa_ms, tarefas_longas_ms } = naoAbriu === null ? await p.janela(j.page, t0, t0 + sossego.assentou_ms + 1) : { maior_tarefa_ms: null, tarefas_longas_ms: null }
    const tela = await mesa.page.evaluate((d) => window.__des.fio.find(([t, , tipo]) => t >= d && tipo === 'snapshot') ?? null, clique)
    // A tarefa que atende o clique começa antes da hora que o próprio clique anota: sem a folga ela ficava de fora.
    const doMestre = await p.janela(mesa.page, clique - 100, clique + 40_000)
    return {
      medidas: {
        ...aberto, assentou_ms: sossego.assentou_ms, objetos_prontos_ms: sossego.ultima_textura_ms, maior_tarefa_ms, tarefas_longas_ms,
        mestre_mandou_a_tela_ms: tela === null ? null : r1(tela[0] - clique), tela_bytes: tela === null ? null : tela[3], mestre_maior_tarefa_ms: doMestre.maior_tarefa_ms,
      },
      notas: { paredes_ao_alcance_da_visao: grupo.paredes_ao_alcance, ...(naoAbriu === null ? {} : { a_tela_nao_abriu: naoAbriu }) },
    }
  })
}

/** `mapas`: os que a ação mede sem `--mapas`. `outro`: a segunda cena. */
const ACOES = {
  andar: { rodar: andar, mapas: [1321, 442, 240], oQue: 'passo de jogador com 4 na mesa, e o mestre arrastando a ficha de um' },
  arrastar: { rodar: arrastar, mapas: [1321, 442], oQue: 'arrastar uma parede solta e uma sala, 12 casas' },
  chao: { rodar: chao, mapas: [1321, 124], oQue: 'arrastar a maior peça de chão, 12 casas, com o mapa inteiro na tela' },
  abrir: { rodar: abrir, mapas: [1321, 442, 240, 152, 124], oQue: 'do clique no mapa até a tela responder e sossegar' },
  trocar: { rodar: trocar, mapas: [1321], outro: 152, oQue: 'ir a outra cena e voltar, 3 vezes' },
  jogador: { rodar: jogador, mapas: [1321, 442, 124], oQue: 'do Atribuir até a tela do jogador responder' },
  objetos: { rodar: objetos, mapas: [240, 152], oQue: 'até a última imagem de objeto subir, ao abrir e de perto' },
  camera: { rodar: camera, mapas: [1321, 240], oQue: 'arrastar o mapa, aproximar e afastar' },
}

module.exports = { ACOES }
