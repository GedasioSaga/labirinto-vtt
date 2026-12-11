// Mede a gravação e o protótipo da logo "Pistola e girassol" e grava as provas em
// %USERPROFILE%\Animações\saida\pistola-girassol\ (o que gravar-cena.cjs gerou fica intocado):
//   ffprobe            1920x1080, 60 fps, h264 + aac
//   suavidade.json     luminância média por quadro (YAVG do signalstats) e o maior salto entre vizinhos,
//                      e a diferença do loop (quadro de t = 7,0 contra o último)
//   som.json           ebur128 (LUFS integrado e true peak), detectarCliques de scripts/som/medidas.cjs,
//                      e a emenda do loop: o trecho de 7,0 a 10,0 s colado duas vezes, sem clique na costura
//   protótipo.json     Edge headless com GPU: p95 do quadro, tarefas longas depois de compilado, saltos
//                      do relógio no começo, e 7,0 s contra 10,0 s renderizados no próprio protótipo
//   prints/            1920x1080 (balde, pintura no tema escuro, logo) e 390x844 (impacto, poça virando alvo)
// Rodar da raiz do repo, depois de montar.cjs e de gravar-cena.cjs:
//   node docs/design/pistola-girassol/medir.cjs [--so video|som|prototipo]
'use strict'
const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFileSync, spawnSync } = require('child_process')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..')
const SAIDA = path.join(os.homedir(), 'Animações', 'saida', 'pistola-girassol')
const MP4 = path.join(SAIDA, 'pistola-girassol.mp4')
const WAV = path.join(SAIDA, 'pistola-girassol.wav')
const QUADROS = path.join(SAIDA, 'quadros')
const PROTOTIPO = path.join(PASTA, 'prototipo.html')
const FPS = 60
const LOOP_INICIO_S = 7
const LIMITE_SALTO_YAVG = 7.65
const LIMITE_LOOP = 0.02
const LIMITE_P95_MS = 20
const LIMITE_TAREFA_LONGA_MS = 200
const LOOP_FIM_S = 10
/** Na costura do loop, o salto entre a última amostra (10,0 s) e a primeira (7,0 s) não passa disto vezes o maior salto entre amostras vizinhas no próprio trecho. */
const LIMITE_SALTO_NA_COSTURA = 1

const rodar = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
/** ffmpeg escreve os relatórios no stderr: devolve stdout + stderr. */
function ffmpegComStderr(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  if (r.status !== 0) throw new Error(`ffmpeg falhou: ${String(r.stderr).slice(-600)}`)
  return `${r.stdout}\n${r.stderr}`
}
const gravarJson = (nome, dados) => fs.writeFileSync(path.join(SAIDA, nome), JSON.stringify(dados, null, 2) + '\n')
const arred = (v, casas = 2) => Math.round(v * 10 ** casas) / 10 ** casas
const percentil = (lista, p) => {
  const ord = [...lista].sort((a, b) => a - b)
  return ord[Math.min(ord.length - 1, Math.floor((p / 100) * ord.length))]
}

function medirVideo() {
  const probe = JSON.parse(rodar('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels', '-of', 'json', MP4]))
  const video = probe.streams.find((s) => s.codec_type === 'video')
  const audio = probe.streams.find((s) => s.codec_type === 'audio')
  const [n, d] = video.r_frame_rate.split('/').map(Number)
  const ffprobe = { largura: video.width, altura: video.height, fps: n / d, video: video.codec_name, audio: audio ? audio.codec_name : null, taxaDoAudio: audio ? Number(audio.sample_rate) : null }

  // Luminância média de cada quadro (Y de 0 a 255), direto do MP4 que vai ser entregue.
  const texto = ffmpegComStderr(['-i', MP4, '-vf', 'signalstats,metadata=print:key=lavfi.signalstats.YAVG', '-f', 'null', '-'])
  const yavg = [...texto.matchAll(/lavfi\.signalstats\.YAVG=([0-9.]+)/g)].map((m) => Number(m[1]))
  let maiorSalto = 0
  let onde = 0
  for (let i = 1; i < yavg.length; i++) {
    const s = Math.abs(yavg[i] - yavg[i - 1])
    if (s > maiorSalto) {
      maiorSalto = s
      onde = i
    }
  }

  // O loop: o quadro de t = 7,0 contra o último quadro gravado (a diferença média por pixel, de 0 a 1).
  const ultimo = fs.readdirSync(QUADROS).filter((f) => f.endsWith('.png')).sort().pop()
  const doLoop = path.join(QUADROS, `${String(Math.round(LOOP_INICIO_S * FPS)).padStart(4, '0')}.png`)
  const diff = ffmpegComStderr(['-i', doLoop, '-i', path.join(QUADROS, ultimo), '-lavfi', '[0][1]blend=all_mode=difference,format=gray,signalstats,metadata=print:key=lavfi.signalstats.YAVG', '-f', 'null', '-'])
  const dif = Number((diff.match(/lavfi\.signalstats\.YAVG=([0-9.]+)/) || [])[1]) / 255
  const suavidade = {
    quadros: yavg.length,
    yavgPorQuadro: yavg.map((v) => arred(v, 3)),
    maiorSaltoEntreVizinhos: arred(maiorSalto, 3),
    ondeMaiorSalto: { quadro: onde, t: arred(onde / FPS, 3) },
    limite: LIMITE_SALTO_YAVG,
    passou: maiorSalto <= LIMITE_SALTO_YAVG,
    loop: { quadroDoLoop: path.basename(doLoop), ultimoQuadro: ultimo, diferencaMedia: arred(dif, 5), limite: LIMITE_LOOP, passou: dif < LIMITE_LOOP },
  }
  gravarJson('suavidade.json', suavidade)
  return { ffprobe, suavidade: { ...suavidade, yavgPorQuadro: undefined } }
}

/** Lê um WAV PCM 16 bits ou float 32 (o que o gravador escreve) em canais Float32. */
function lerWav(arquivo) {
  const b = fs.readFileSync(arquivo)
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') throw new Error('não é WAV')
  let pos = 12
  let formato = null
  let dados = null
  while (pos + 8 <= b.length) {
    const id = b.toString('ascii', pos, pos + 4)
    const tam = b.readUInt32LE(pos + 4)
    if (id === 'fmt ') formato = { codigo: b.readUInt16LE(pos + 8), canais: b.readUInt16LE(pos + 10), taxa: b.readUInt32LE(pos + 12), bits: b.readUInt16LE(pos + 22) }
    if (id === 'data') dados = b.subarray(pos + 8, pos + 8 + tam)
    pos += 8 + tam + (tam % 2)
  }
  if (!formato || !dados) throw new Error('WAV sem fmt ou data')
  const bytes = formato.bits / 8
  const n = Math.floor(dados.length / (bytes * formato.canais))
  const canais = Array.from({ length: formato.canais }, () => new Float32Array(n))
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < formato.canais; c++) {
      const o = (i * formato.canais + c) * bytes
      canais[c][i] = formato.codigo === 3 ? dados.readFloatLE(o) : dados.readInt16LE(o) / 32768
    }
  }
  return { canais, taxa: formato.taxa, formato }
}

function medirSom() {
  const medidas = require(path.join(RAIZ, 'scripts', 'som', 'medidas.cjs'))
  const r128 = ffmpegComStderr(['-i', WAV, '-af', 'ebur128=peak=true', '-f', 'null', '-'])
  const resumo = r128.slice(r128.lastIndexOf('Summary:'))
  const lufs = Number((resumo.match(/I:\s+(-?[0-9.]+) LUFS/) || [])[1])
  const pico = Number((resumo.match(/Peak:\s+(-?[0-9.]+|-inf) dBFS/) || [])[1])
  const { canais, taxa, formato } = lerWav(WAV)
  const eventos = medidas.detectarCliques(canais, taxa)
  const cliques = eventos.filter((e) => e.tipo === 'clique')
  // A emenda do loop: o trecho [7,0; 10,0) colado duas vezes tem que soar como um só (o som também fecha em 3 s).
  const a = Math.round(LOOP_INICIO_S * taxa)
  const b = Math.min(canais[0].length, Math.round(LOOP_FIM_S * taxa))
  const colado = canais.map((c) => {
    const trecho = c.subarray(a, b)
    const dobro = new Float32Array(trecho.length * 2)
    dobro.set(trecho, 0)
    dobro.set(trecho, trecho.length)
    return dobro
  })
  const cliquesNaCostura = medidas.detectarCliques(colado, taxa).filter((e) => e.tipo === 'clique')
  let saltoNaCostura = 0
  let maiorSaltoNoTrecho = 0
  for (const c of canais) {
    saltoNaCostura = Math.max(saltoNaCostura, Math.abs(c[a] - c[b - 1]))
    for (let i = a + 1; i < b; i++) maiorSaltoNoTrecho = Math.max(maiorSaltoNoTrecho, Math.abs(c[i] - c[i - 1]))
  }
  const costuraLimpa = cliquesNaCostura.length === 0 && saltoNaCostura <= LIMITE_SALTO_NA_COSTURA * maiorSaltoNoTrecho
  const som = {
    wav: { taxa, canais: formato.canais, bits: formato.bits, duracaoS: arred(canais[0].length / taxa, 3) },
    ebur128: { lufsIntegrado: lufs, truePeakDbtp: pico, metaLufs: [-22, -18], metaTruePeak: -1.5 },
    lufsIntegradoMedidas: arred(medidas.lufsIntegrado(canais, taxa), 2),
    cliques: cliques.length,
    eventosDeAtaque: eventos.filter((e) => e.tipo === 'ataque').length,
    eventosDeTrem: eventos.filter((e) => e.tipo === 'trem').length,
    cliquesDetalhe: cliques.slice(0, 20),
    costuraDoLoop: {
      trechoS: [LOOP_INICIO_S, LOOP_FIM_S],
      amostras: b - a,
      cliquesColandoDuasVezes: cliquesNaCostura.length,
      saltoNaCostura: arred(saltoNaCostura, 6),
      maiorSaltoEntreVizinhasNoTrecho: arred(maiorSaltoNoTrecho, 6),
      passou: costuraLimpa,
    },
    passou: lufs >= -22 && lufs <= -18 && pico <= -1.5 && cliques.length === 0 && costuraLimpa,
  }
  gravarJson('som.json', som)
  return som
}

async function medirPrototipo() {
  const { chromium } = require(path.join(RAIZ, 'node_modules', 'playwright'))
  const navegador = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] })
  const prints = path.join(SAIDA, 'prints')
  fs.mkdirSync(prints, { recursive: true })
  const url = 'file:///' + PROTOTIPO.split(path.sep).join('/')
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1920, height: 1080 } })
    // Antes de qualquer script da página: tarefas longas e cada quadro (relógio do rAF e o tempo da cena).
    await pagina.addInitScript(() => {
      window.__longas = []
      new PerformanceObserver((lista) => {
        for (const e of lista.getEntries()) window.__longas.push({ inicio: e.startTime, duracao: e.duration })
      }).observe({ type: 'longtask', buffered: true })
      window.__quadros = []
      const marcar = (agora) => {
        // O instante em que a página se declarou pronta (compilou e ligou o relógio), no relógio da própria página.
        if (window.__prontoEm === undefined && window.pistolaPronta === true) window.__prontoEm = agora
        if (typeof window.tempoAtual === 'function') window.__quadros.push({ agora, t: window.tempoAtual() })
        requestAnimationFrame(marcar)
      }
      requestAnimationFrame(marcar)
    })
    await pagina.goto(url)
    await pagina.waitForFunction(() => window.__prontoEm !== undefined, null, { timeout: 60000 })
    const pronto = await pagina.evaluate(() => window.__prontoEm)
    const gpu = await pagina.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2')
      const ext = gl && gl.getExtension('WEBGL_debug_renderer_info')
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'desconhecida'
    })
    // Toca a pintura inteira e 2 voltas do loop.
    await pagina.waitForTimeout(16500)
    const { quadros, longas } = await pagina.evaluate(() => ({ quadros: window.__quadros, longas: window.__longas }))
    const depois = quadros.filter((q) => q.agora >= pronto)
    const deltas = depois.slice(1).map((q, i) => q.agora - depois[i].agora)
    const primeiroSegundo = depois.filter((q) => q.t <= 1.0)
    const saltosDoRelogio = primeiroSegundo.slice(1).map((q, i) => q.t - primeiroSegundo[i].t)
    const voltas = depois.slice(1).filter((q, i) => q.t < depois[i].t).length
    const longasDepois = longas.filter((l) => l.inicio > pronto)

    // O loop no próprio protótipo: 7,0 s e 10,0 s renderizados e comparados pixel a pixel.
    const loop = await pagina.evaluate(() => {
      const canvas = document.getElementById('cena')
      const ler = (t) => {
        window.irPara(t)
        const c = document.createElement('canvas')
        c.width = canvas.width
        c.height = canvas.height
        const g = c.getContext('2d')
        g.drawImage(canvas, 0, 0)
        return g.getImageData(0, 0, c.width, c.height).data
      }
      const a = ler(7.0)
      const b = ler(10.0)
      let soma = 0
      let maior = 0
      for (let i = 0; i < a.length; i += 4) {
        for (let k = 0; k < 3; k++) {
          const d = Math.abs(a[i + k] - b[i + k])
          soma += d
          maior = Math.max(maior, d)
        }
      }
      return { diferencaMedia: soma / ((a.length / 4) * 3 * 255), maiorDiferenca: maior }
    })

    // Prints (layout): o protótipo inteiro em 1920x1080 e 390x844 (os da versão anterior saem antes).
    fs.rmSync(prints, { recursive: true, force: true })
    fs.mkdirSync(prints, { recursive: true })
    for (const [nome, t] of [
      ['1920x1080-0.95s-balde.png', 0.95],
      ['1920x1080-7.0s-logo.png', 7.0],
    ]) {
      await pagina.evaluate((tt) => window.irPara(tt), t)
      await pagina.screenshot({ path: path.join(prints, nome) })
    }
    // O protótipo tem tema claro e escuro (prefers-color-scheme): um print no escuro.
    await pagina.emulateMedia({ colorScheme: 'dark' })
    await pagina.evaluate(() => window.irPara(3.0))
    await pagina.screenshot({ path: path.join(prints, '1920x1080-3.0s-pintura-tema-escuro.png') })
    await pagina.emulateMedia({ colorScheme: 'light' })
    await pagina.setViewportSize({ width: 390, height: 844 })
    await pagina.waitForTimeout(300)
    for (const [nome, t] of [
      ['390x844-1.5s-impacto.png', 1.5],
      ['390x844-5.4s-poca-vira-alvo.png', 5.4],
    ]) {
      await pagina.evaluate((tt) => window.irPara(tt), t)
      await pagina.screenshot({ path: path.join(prints, nome), fullPage: true })
    }
    const larguraDaPagina = await pagina.evaluate(() => ({ rolagem: document.documentElement.scrollWidth, janela: window.innerWidth }))

    const p95 = percentil(deltas, 95)
    const resultado = {
      gpu,
      quadrosMedidos: deltas.length,
      quadroMs: { p50: arred(percentil(deltas, 50), 2), p95: arred(p95, 2), max: arred(Math.max(...deltas), 2) },
      limiteP95Ms: LIMITE_P95_MS,
      tarefasLongasDepoisDeCompilado: longasDepois.map((l) => arred(l.duracao, 1)),
      tarefasLongasAcimaDoLimite: longasDepois.filter((l) => l.duracao >= LIMITE_TAREFA_LONGA_MS).length,
      relogioNoPrimeiroSegundo: {
        quadros: primeiroSegundo.length,
        primeiroT: primeiroSegundo.length ? arred(primeiroSegundo[0].t, 4) : null,
        maiorSaltoS: arred(Math.max(0, ...saltosDoRelogio), 4),
        // Onde o relógio da cena andou mais de um quadro: o tempo da cena e o intervalo real do rAF ali.
        saltosMaioresQue20ms: primeiroSegundo
          .slice(1)
          .map((q, i) => ({ t: arred(q.t, 4), passoS: arred(q.t - primeiroSegundo[i].t, 4), intervaloMs: arred(q.agora - primeiroSegundo[i].agora, 2) }))
          .filter((s) => s.passoS > 0.02),
      },
      voltasDoLoop: voltas,
      loopNoPrototipo: { diferencaMedia: arred(loop.diferencaMedia, 6), maiorDiferenca: loop.maiorDiferenca },
      paginaEm390: larguraDaPagina,
      passou: p95 <= LIMITE_P95_MS && longasDepois.every((l) => l.duracao < LIMITE_TAREFA_LONGA_MS) && Math.max(0, ...saltosDoRelogio) <= 0.1 && loop.diferencaMedia < LIMITE_LOOP,
    }
    gravarJson('prototipo.json', resultado)
    return resultado
  } finally {
    await navegador.close()
  }
}

async function main() {
  const iSo = process.argv.indexOf('--so')
  const so = iSo > 0 ? process.argv[iSo + 1] : null
  const saida = {}
  if (!so || so === 'video') saida.video = medirVideo()
  if (!so || so === 'som') saida.som = medirSom()
  if (!so || so === 'prototipo') saida.prototipo = await medirPrototipo()
  console.log(JSON.stringify(saida, (k, v) => (k === 'cliquesDetalhe' && Array.isArray(v) && v.length === 0 ? undefined : v), 2))
}

main().catch((erro) => {
  console.error(erro)
  process.exit(1)
})
