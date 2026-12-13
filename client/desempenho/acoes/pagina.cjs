'use strict'
/**
 * O que roda DENTRO da página (coletor, Tauri de mentira) e o que o Node faz com ela (gestos, janelas de tempo, câmera).
 * Veio de `client/desempenho/mapa-grande.spec.ts`, que continua sendo o harness do mapa grande; aqui entrou o que a medida
 * por ação pede: o tempo de cada passo do mouse, as texturas que sobem para a placa e as mensagens que saem do mestre.
 *
 * Só usa os ganchos que os dois builds têm (`src/lib/sondaDeDesempenho.ts`): mapStore, adventureStore, appMestre, appJogador.
 */
const os = require('node:os')
const path = require('node:path')
const { r1, pct, mediana } = require('./comum.cjs')

// ---------------------------------------------------------------- dentro da página

/** Antes de qualquer script: quadros, desenhos, envios de textura, tarefas longas, cliques, canvas e passos do mouse. */
function coletor() {
  const des = { quadros: [], draws: [], longas: [], cliques: [], canvas: [], texturas: [], passos: [], fio: [], vigiarPassos: false }
  window.__des = des
  let draws = 0
  for (const proto of [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype]) {
    for (const nome of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const original = proto[nome]
      if (typeof original !== 'function') continue
      proto[nome] = function (...args) {
        draws++
        return original.apply(this, args)
      }
    }
    // Textura feita no processador (móvel, chão pintado) chega como lista de bytes: [quando, largura, altura].
    const deBytes = { texImage2D: [3, 4], texSubImage2D: [4, 5] }
    for (const [nome, [w, h]] of Object.entries(deBytes)) {
      const original = proto[nome]
      proto[nome] = function (...args) {
        if (args.length >= 9 && ArrayBuffer.isView(args[8])) des.texturas.push([performance.now(), args[w], args[h]])
        return original.apply(this, args)
      }
    }
  }
  const laco = (t) => {
    des.quadros.push(t)
    des.draws.push(draws)
    draws = 0
    requestAnimationFrame(laco)
  }
  requestAnimationFrame(laco)
  new PerformanceObserver((lista) => {
    for (const e of lista.getEntries()) des.longas.push([e.startTime, e.duration])
  }).observe({ type: 'longtask', buffered: true })
  document.addEventListener('click', () => des.cliques.push(performance.now()), true)
  // O PASSO: do movimento do mouse até o quadro que o mostra ter saído (rAF e, depois dele, uma tarefa nova).
  const canal = new MessageChannel()
  const esperando = []
  canal.port1.onmessage = () => {
    const fim = performance.now()
    for (const inicio of esperando.splice(0)) des.passos.push([inicio, fim - inicio])
  }
  window.addEventListener(
    'pointermove',
    () => {
      if (!des.vigiarPassos) return
      const inicio = performance.now()
      requestAnimationFrame(() => {
        esperando.push(inicio)
        canal.port2.postMessage(0)
      })
    },
    true,
  )
  new MutationObserver((mudancas) => {
    for (const m of mudancas) for (const n of m.addedNodes) if (n instanceof HTMLCanvasElement || (n instanceof Element && n.querySelector('canvas'))) des.canvas.push(performance.now())
  }).observe(document, { childList: true, subtree: true })
}

/**
 * O Tauri de mentira do mestre: disco em memória, `net_send` repassado ao Node (`__labParaJogador`) e anotado em `__des.fio`,
 * e `__emitTauri` para entregar ao app o que o jogador mandou. `midia`: de onde o app lê as imagens da pasta do mapa.
 */
function tauriDeMentira({ arquivos, codigo, midia }) {
  const textos = { ...arquivos }
  const pastas = new Set()
  const semBarraFinal = (p) => p.replace(/[/]+$/, '')
  const todos = () => Object.keys(textos).concat(Array.from(pastas))
  const callbacks = new Map()
  const ouvintes = new Map()
  let proximoId = 1
  window.isTauri = true
  window.__emitTauri = (event, payload) => {
    for (const [id, ouvinte] of ouvintes) if (ouvinte.event === event) ouvinte.handler({ event, id, payload })
  }
  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: (_evento, id) => ouvintes.delete(id) }
  window.__TAURI_INTERNALS__ = {
    metadata: { currentWindow: { label: 'main' }, currentWebview: { windowLabel: 'main', label: 'main' } },
    convertFileSrc: (caminho) => `${midia}/${encodeURIComponent(String(caminho).split(/[\\/]/).pop() ?? '')}`,
    transformCallback: (cb) => {
      const id = proximoId++
      callbacks.set(id, cb)
      return id
    },
    invoke: async (cmd, args, opcoes) => {
      const a = args ?? {}
      switch (cmd) {
        case 'net_start_room':
          return { code: codigo, urls: ['http://192.168.0.7:1420/player.html'], qrSvg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' }
        case 'net_send': {
          const texto = JSON.stringify(a.msg)
          window.__des.fio.push([performance.now(), String(a.clientId), String(a.msg?.type ?? '?'), texto.length])
          window.__labParaJogador(String(a.clientId), texto)
          return null
        }
        case 'plugin:event|listen': {
          const id = Number(a.handler)
          const cb = callbacks.get(id)
          if (cb) ouvintes.set(id, { event: String(a.event), handler: cb })
          return id
        }
        case 'plugin:event|unlisten':
          ouvintes.delete(Number(a.eventId))
          return null
        case 'plugin:path|resolve_directory':
          return 'C:/appdata'
        case 'plugin:path|join':
          return a.paths.join('/')
        case 'plugin:path|dirname':
          return String(a.path).slice(0, Math.max(0, String(a.path).lastIndexOf('/')))
        case 'plugin:fs|exists': {
          const c = semBarraFinal(String(a.path))
          return todos().some((p) => p === c || p.indexOf(`${c}/`) === 0)
        }
        case 'plugin:fs|mkdir':
          pastas.add(semBarraFinal(String(a.path)))
          return null
        case 'plugin:fs|write_text_file':
          textos[decodeURIComponent(opcoes?.headers?.path ?? '')] = new TextDecoder().decode(args)
          return null
        case 'plugin:fs|rename':
          if (!(a.oldPath in textos)) throw new Error('arquivo não existe')
          textos[a.newPath] = textos[a.oldPath]
          delete textos[a.oldPath]
          return null
        case 'plugin:fs|remove':
          delete textos[String(a.path)]
          return null
        case 'plugin:fs|read_text_file': {
          const caminho = String(a.path)
          if (!(caminho in textos)) throw new Error('arquivo não existe')
          return Array.from(new TextEncoder().encode(textos[caminho]))
        }
        case 'plugin:fs|read_dir': {
          const prefixo = `${semBarraFinal(String(a.path))}/`
          const filhos = new Map()
          for (const p of todos()) {
            if (p.indexOf(prefixo) !== 0) continue
            const resto = p.slice(prefixo.length)
            if (resto.length === 0) continue
            const corte = resto.indexOf('/')
            const nome = corte === -1 ? resto : resto.slice(0, corte)
            filhos.set(nome, (filhos.get(nome) ?? false) || corte !== -1 || pastas.has(p))
          }
          return Array.from(filhos.entries()).map(([name, isDirectory]) => ({ name, isDirectory, isFile: !isDirectory, isSymlink: false }))
        }
        default:
          return null
      }
    },
  }
}

// ---------------------------------------------------------------- tempo e contagem

const agora = (page) => page.evaluate(() => performance.now())

async function metricas(cdp) {
  const { metrics } = await cdp.send('Performance.getMetrics')
  return new Map(metrics.map((m) => [m.name, m.value]))
}

/** Quadros, desenhos e tarefas longas entre dois instantes do relógio da página. */
async function janela(page, de, ate) {
  const j = await page.evaluate(
    ([a, b]) => {
      const des = window.__des
      const idx = []
      des.quadros.forEach((t, i) => {
        if (t >= a && t <= b) idx.push(i)
      })
      const intervalos = []
      const draws = []
      for (let k = 1; k < idx.length; k++) {
        intervalos.push(des.quadros[idx[k]] - des.quadros[idx[k - 1]])
        draws.push(des.draws[idx[k]])
      }
      return { intervalos, draws, longas: des.longas.filter(([t]) => t >= a && t <= b).map(([, d]) => d) }
    },
    [de, ate],
  )
  return {
    quadro_mediana_ms: r1(mediana(j.intervalos) ?? 0),
    quadro_p95_ms: r1(pct(j.intervalos, 0.95) ?? 0),
    quadro_pior_ms: r1(Math.max(0, ...j.intervalos)),
    maior_tarefa_ms: r1(Math.max(0, ...j.longas)),
    tarefas_longas_ms: r1(j.longas.reduce((s, v) => s + v, 0)),
    desenhos_por_quadro: mediana(j.draws) ?? 0,
  }
}

/**
 * Mede o que acontece em cada página durante `acao`. `paginas`: `{ mestre: { page, cdp }, jogador: ... }`.
 * As medidas saem com o papel na frente (`mestre_quadro_p95_ms`); a CPU é a da thread principal, em ms por segundo.
 */
async function medir(paginas, acao) {
  const inicio = {}
  for (const [papel, p] of Object.entries(paginas)) inicio[papel] = { t: await agora(p.page), m: await metricas(p.cdp) }
  const extra = (await acao()) ?? {}
  const saida = { ...extra }
  for (const [papel, p] of Object.entries(paginas)) {
    const t = await agora(p.page)
    const m = await metricas(p.cdp)
    const duracao = Math.max(1, t - inicio[papel].t)
    const cpu = ((m.get('TaskDuration') ?? 0) - (inicio[papel].m.get('TaskDuration') ?? 0)) * 1000
    for (const [nome, valor] of Object.entries(await janela(p.page, inicio[papel].t, t))) saida[`${papel}_${nome}`] = valor
    saida[`${papel}_cpu_ms_por_s`] = r1((cpu * 1000) / duracao)
    saida[`${papel}_cpu_total_ms`] = r1(cpu)
  }
  return saida
}

/** Depois de `desde`: o primeiro quadro desenhado e o "interativo", 10 quadros seguidos abaixo de 50 ms. `comCanvas`: só vale depois de um canvas novo. */
async function esperarInterativo(page, desde, comCanvas, tetoMs = 60_000) {
  const fim = Date.now() + tetoMs
  for (;;) {
    const r = await page.evaluate(
      ([d, precisaDeCanvas]) => {
        const des = window.__des
        const canvas = precisaDeCanvas ? des.canvas.find((t) => t >= d) : d
        if (canvas === undefined) return null
        let primeiro = null
        let seguidos = 0
        for (let i = 1; i < des.quadros.length; i++) {
          if (des.quadros[i] < canvas) continue
          if (primeiro === null && des.draws[i] > 0) primeiro = des.quadros[i]
          if (primeiro === null) continue
          seguidos = des.quadros[i] - des.quadros[i - 1] < 50 ? seguidos + 1 : 0
          if (seguidos >= 10) return { primeiro_quadro_ms: primeiro - d, interativo_ms: des.quadros[i - 9] - d }
        }
        return null
      },
      [desde, comCanvas],
    )
    if (r !== null) return { primeiro_quadro_ms: r1(r.primeiro_quadro_ms), interativo_ms: r1(r.interativo_ms) }
    if (Date.now() > fim) {
      const visto = await page.evaluate((d) => {
        const des = window.__des
        const idx = des.quadros.flatMap((t, i) => (t >= d ? [i] : []))
        return `canvas novos ${des.canvas.filter((t) => t >= d).length}, quadros ${idx.length}, com desenho ${idx.filter((i) => des.draws[i] > 0).length}`
      }, desde)
      const foto = path.join(os.tmpdir(), 'labirinto-desempenho', 'tela-parada.png')
      await page.screenshot({ path: foto })
      throw new Error(`a tela não ficou interativa em ${tetoMs / 1000} s (${visto}; foto em labirinto-desempenho/${path.basename(foto)}, na pasta temporária)`)
    }
    await page.waitForTimeout(200)
  }
}

/**
 * Espera a tela sossegar: `calmaMs` sem quadro acima de 50 ms e sem textura de bytes nova. Devolve, desde `desde`, o fim
 * do último quadro lento (`assentou_ms`) e a última textura que subiu (`ultima_textura_ms`, `null` se nenhuma).
 */
async function esperarSossego(page, desde, calmaMs = 4000, tetoMs = 90_000) {
  const fim = Date.now() + tetoMs
  for (;;) {
    const r = await page.evaluate((d) => {
      const des = window.__des
      let lento = d
      for (let i = 1; i < des.quadros.length; i++) if (des.quadros[i] > d && des.quadros[i] - Math.max(d, des.quadros[i - 1]) >= 50) lento = des.quadros[i]
      const novas = des.texturas.filter(([t]) => t >= d)
      return { agora: performance.now(), lento, ultima: novas.length === 0 ? null : novas[novas.length - 1][0], texturas: novas.length, pixels: novas.reduce((s, [, w, h]) => s + w * h, 0) }
    }, desde)
    const calmo = r.agora - Math.max(r.lento, r.ultima ?? desde) >= calmaMs
    if (calmo || Date.now() > fim) {
      return { assentou_ms: r1(r.lento - desde), ultima_textura_ms: r.ultima === null ? null : r1(r.ultima - desde), texturas_de_bytes: r.texturas, megapixels_de_textura: r1(r.pixels / 1e6), bateu_no_teto: !calmo }
    }
    await page.waitForTimeout(300)
  }
}

/** Os tempos de cada passo do mouse entre `ligarPassos` e `lerPassos`. */
async function ligarPassos(page) {
  await page.evaluate(() => {
    window.__des.passos.length = 0
    window.__des.vigiarPassos = true
  })
}
async function lerPassos(page) {
  return page.evaluate(() => {
    window.__des.vigiarPassos = false
    return window.__des.passos.splice(0).map(([, ms]) => ms)
  })
}

// ---------------------------------------------------------------- câmera e gestos

/** Onde um ponto do mundo está na tela, pelo `world` do Pixi (o primeiro filho do palco, nas duas telas). */
function naTela(page, chave, ponto) {
  return page.evaluate(
    ({ k, p }) => {
      const app = window.__labSonda[k]
      const mundo = app.stage.children[0]
      const g = mundo.toGlobal(p)
      const r = app.canvas.getBoundingClientRect()
      return { x: r.left + g.x, y: r.top + g.y, escala: mundo.scale.x }
    },
    { k: chave, p: { x: ponto.x, y: ponto.y } },
  )
}

async function centroDoCanvas(page) {
  const caixa = await page.locator('canvas').first().boundingBox()
  if (caixa === null) throw new Error('canvas sem caixa')
  return { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2, w: caixa.width, h: caixa.height }
}

/** Arrasta com `botao` por `caminho(t)`, t de 0 a 1, em `duracao` ms. */
async function arrastar(page, botao, caminho, duracao) {
  const p0 = caminho(0)
  await page.mouse.move(p0.x, p0.y)
  await page.mouse.down({ button: botao })
  const inicio = Date.now()
  for (;;) {
    const t = Math.min(1, (Date.now() - inicio) / duracao)
    const p = caminho(t)
    await page.mouse.move(p.x, p.y)
    if (t >= 1) break
    await page.waitForTimeout(16)
  }
  await page.mouse.up({ button: botao })
}

async function rodarARoda(page, ponto, delta, duracao) {
  await page.mouse.move(ponto.x, ponto.y)
  const inicio = Date.now()
  while (Date.now() - inicio < duracao) {
    await page.mouse.wheel(0, delta)
    await page.waitForTimeout(80)
  }
}

/** Traz o ponto ao centro com o botão do meio e aproxima nele com a roda até uma casa ter ~`alvoPx`. */
async function centrarEAproximar(page, chave, mundo, grade, alvoPx = 40) {
  const c = await centroDoCanvas(page)
  // Cada arrasto leva até 40% da tela: com o mapa grande já de perto, a outra ponta fica a mais de uma dúzia deles.
  let antes = null
  for (let i = 0; i < 40; i++) {
    const p = await naTela(page, chave, mundo)
    if (Math.hypot(c.x - p.x, c.y - p.y) < 40) break
    // A câmera parou na borda do mapa: não chega mais perto do centro.
    if (antes !== null && Math.hypot(antes.x - p.x, antes.y - p.y) < 2) break
    antes = p
    const dx = Math.max(-c.w * 0.4, Math.min(c.w * 0.4, c.x - p.x))
    const dy = Math.max(-c.h * 0.4, Math.min(c.h * 0.4, c.y - p.y))
    await arrastar(page, 'middle', (t) => ({ x: c.x - dx / 2 + dx * t, y: c.y - dy / 2 + dy * t }), 250)
    await page.waitForTimeout(100)
  }
  for (let i = 0; i < 60; i++) {
    const p = await naTela(page, chave, mundo)
    if (grade * p.escala >= alvoPx) return
    await page.mouse.move(p.x, p.y)
    await page.mouse.wheel(0, -100)
    await page.waitForTimeout(60)
  }
}

/** A placa que desenhou. Sem isto, uma medida feita no desenho por software passaria por boa. */
function placaDeVideo(page) {
  return page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '?'
  })
}

/** Texturas na placa e nós na cena, pela sonda. */
function memoriaDaPlaca(page, chave) {
  return page.evaluate((k) => {
    const app = window.__labSonda[k]
    const fontes = app.renderer.texture.managedTextures.filter((s) => s !== null && s !== undefined)
    const px = fontes.reduce((s, f) => s + (f.pixelWidth ?? 0) * (f.pixelHeight ?? 0), 0)
    let nos = 0
    const andar = (n) => {
      nos++
      for (const f of n.children ?? []) andar(f)
    }
    andar(app.stage)
    return { texturas_na_placa: fontes.length, texturas_mb: Math.round((px * 4) / 1048576), nos_na_cena: nos }
  }, chave)
}

module.exports = {
  coletor, tauriDeMentira, agora, metricas, janela, medir, esperarInterativo, esperarSossego, ligarPassos, lerPassos,
  naTela, centroDoCanvas, arrastar, rodarARoda, centrarEAproximar, placaDeVideo, memoriaDaPlaca,
}
