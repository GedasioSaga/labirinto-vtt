// Mede a versão FINAL da cena "Kirin": o que scripts/gravar-cena.cjs deixou em %USERPROFILE%\Animações\saida\kirin\
// e o protótipo remontado. Grava as provas na mesma pasta (kirin.mp4, kirin.wav, kirin.gif, quadros\, medidas.json e
// aderencia.json ficam intocados; este script só escreve os arquivos da lista abaixo):
//   suavidade.json   luma média de cada quadro do kirin.mp4 (YAVG do signalstats do ffmpeg, levada para 0 a 255) e o
//                    maior salto de um quadro para o outro FORA das JANELAS_DE_CLARAO_DO_KIRIN (limite 7,65)
//   flashes.json     variações da luma média maiores que 20% (51 em 255), clarões de tela cheia por janela de 1 s
//                    (limite 3) e o menor intervalo entre o começo de um clarão e o do seguinte (mínimo 0,34 s)
//   som.json         sobre o kirin.wav: LUFS, pico verdadeiro, cliques e a envoltória. Quem mede é o medir-som.cjs
//   envoltoria.png   (chamado com --pasta na saída final); aqui só entra, como informação, a trilha AAC do MP4
//   prototipo.json   prototipo.html remontado (montar.cjs) e aberto no Edge headless com GPU: tempo de quadro tocando
//                    os 14 s em tempo real (p95 até 20 ms), tarefas longas depois de compilado, erros no console e
//                    rolagem horizontal em 390 px
//   prints\          5 prints de layout (3 em 1920x1080, 2 em 390x844). Cada um é sobrescrito; a pasta nunca é apagada.
// Medir não é assistir nem ouvir: isto confere regra (clarão, volume, travada), não gosto.
// Rodar da raiz do repo, depois de gravar com scripts/gravar-cena.cjs:
//   node docs/design/kirin/medir.cjs [--pasta <pasta>] [--so video|som|prototipo]
// --pasta mede outra gravação (ex.: Animações\saida\bola-de-raio) e grava as provas NELA: nada é lido nem escrito em
// saida\kirin. Sem --pasta, o padrão de antes (saida\kirin, o Kirin aprovado).
// Sai com código 1 se alguma medida reprovar. Uma medida de cada vez (a do protótipo usa a placa de vídeo): se o tempo
// de quadro reprovar, o script repete UMA vez e guarda as duas tentativas em prototipo.json.
'use strict'
const crypto = require('crypto')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { pathToFileURL } = require('url')
const { execFileSync, spawnSync } = require('child_process')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..')
const GOLPE = path.join(RAIZ, 'client', 'src', 'animacoes', 'golpe')
/** A pasta medida (onde estão kirin.mp4 e kirin.wav e para onde vão as provas). Padrão: a do Kirin aprovado. */
const SAIDA_PADRAO = path.join(os.homedir(), 'Animações', 'saida', 'kirin')
const SAIDA = (() => {
  const args = process.argv.slice(2)
  const i = args.indexOf('--pasta')
  if (i < 0) return SAIDA_PADRAO
  if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error('--pasta pede uma pasta')
  return path.resolve(args[i + 1])
})()
const MP4 = path.join(SAIDA, 'kirin.mp4')
const WAV = path.join(SAIDA, 'kirin.wav')
const PRINTS = path.join(SAIDA, 'prints')
const PROTOTIPO = path.join(PASTA, 'prototipo.html')
const FPS = 60
/** Salto máximo da luma média (0 a 255) de um quadro para o outro, fora das janelas de clarão: 3%. */
const LIMITE_SALTO = 7.65
/** Variação da luma média (0 a 255) que conta como meia batida de flash: 20%. */
const LIMIAR_DO_FLASH = 0.2 * 255
const MAX_CLAROES_POR_SEGUNDO = 3
const INTERVALO_MINIMO_S = 0.34
/** 1/6 s: uma variação é rápida se a luma mudou mais que o limiar dentro disto; variações rápidas a até isto uma da outra são o MESMO clarão (o quadro branco e o negativo de um impact frame). É a mesma régua do medir-quadros.cjs. */
const QUADROS_DO_MESMO_CLARAO = 10
const LIMITE_P95_MS = 20
const LIMITE_TAREFA_LONGA_MS = 200
/** Um quadro de 60 fps dura 16,7 ms: acima disto o navegador perdeu pelo menos um. */
const QUADRO_PERDIDO_MS = 25
const ARGS_DO_NAVEGADOR = ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
/** Os únicos JSON que este script escreve na saída. */
const PROVAS_DESTE_SCRIPT = new Set(['suavidade.json', 'flashes.json', 'som.json', 'prototipo.json'])
/** Prints de layout (cabe? vaza?), não de animação: 5 e não mais. */
const PRINTS_DE_LAYOUT = [
  { nome: '1920x1080-02.6s-ramo-na-serra.png', largura: 1920, altura: 1080, t: 2.6 },
  { nome: '1920x1080-06.5s-saida-das-nuvens.png', largura: 1920, altura: 1080, t: 6.5 },
  { nome: '1920x1080-11.1s-anel-do-impacto.png', largura: 1920, altura: 1080, t: 11.1 },
  { nome: '390x844-06.5s-saida-das-nuvens.png', largura: 390, altura: 844, t: 6.5 },
  { nome: '390x844-11.1s-anel-do-impacto.png', largura: 390, altura: 844, t: 11.1 },
]

const rodar = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
/** ffmpeg escreve os relatórios no stderr: devolve stdout + stderr. */
function ffmpegComStderr(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  if (r.status !== 0) throw new Error(`ffmpeg falhou: ${String(r.stderr).slice(-600)}`)
  return `${r.stdout}\n${r.stderr}`
}
function gravarJson(nome, dados) {
  if (!PROVAS_DESTE_SCRIPT.has(nome)) throw new Error(`recusado: ${nome} não é uma prova deste script`)
  fs.writeFileSync(path.join(SAIDA, nome), `${JSON.stringify(dados, null, 2)}\n`)
}
const arred = (v, casas = 2) => (Number.isFinite(v) ? Math.round(v * 10 ** casas) / 10 ** casas : null)
const virgula = (v, casas = 2) => (v === null || v === undefined || !Number.isFinite(v) ? '?' : v.toFixed(casas).replace('.', ','))
function percentil(valores, p) {
  const ordenados = [...valores].sort((a, b) => a - b)
  return ordenados[Math.min(ordenados.length - 1, Math.max(0, Math.ceil((p / 100) * ordenados.length) - 1))]
}

/** ROTEIRO_DO_KIRIN e JANELAS_DE_CLARAO_DO_KIRIN lidos da cena de verdade (empacotada pelo esbuild da raiz). */
function lerCena() {
  const esbuild = require(path.join(RAIZ, 'node_modules', 'esbuild'))
  const pacote = esbuild.buildSync({
    stdin: { contents: `export { ROTEIRO_DO_KIRIN, JANELAS_DE_CLARAO_DO_KIRIN } from '${GOLPE.split(path.sep).join('/')}/kirin.ts'`, resolveDir: RAIZ, sourcefile: 'entrada.js', loader: 'js' },
    bundle: true,
    format: 'cjs',
    platform: 'node',
    target: 'es2020',
    write: false,
  })
  const modulo = { exports: {} }
  new Function('module', 'exports', 'require', pacote.outputFiles[0].text)(modulo, modulo.exports, require)
  return modulo.exports
}

/**
 * A cena do repo (de onde saem as janelas e o protótipo) é a mesma que foi gravada? O gravador guarda uma cópia do
 * fonte em saida\kirin\fonte\: compara os bytes. `null` = não havia cópia para comparar.
 */
function conferirFonte() {
  const sha = (arquivo) => (fs.existsSync(arquivo) ? crypto.createHash('sha256').update(fs.readFileSync(arquivo)).digest('hex') : null)
  const arquivos = ['kirin.ts', 'kirin.json', path.join('kirin', 'traco.json')].map((rel) => {
    const doRepo = sha(path.join(GOLPE, rel))
    const gravado = sha(path.join(SAIDA, 'fonte', rel))
    return { arquivo: rel.split(path.sep).join('/'), igual: doRepo && gravado ? doRepo === gravado : null }
  })
  const igual = arquivos.some((a) => a.igual === false) ? false : arquivos.every((a) => a.igual === true) ? true : null
  return { repoIgualAoQueFoiGravado: igual, arquivos }
}

/**
 * Zigue-zague com histerese (o mesmo de docs/design/mascara-caveira/medir.cjs, que não exporta a função): as variações
 * monótonas da luma maiores que o limiar. Cada uma conta no quadro em que passou do limiar (a batida); o extremo pode
 * chegar bem depois, numa deriva lenta. `rapida` = no quadro da batida a luma já tinha mudado mais que o limiar em
 * 1/6 s (clarão de verdade); sem isso é deriva lenta (o fade, o céu abrindo).
 */
function transicoes(y, limiar) {
  const lista = []
  let dir = 0
  let pivo = y[0]
  let iPivo = 0
  let ext = y[0]
  let iExt = 0
  let iCruza = 0
  let menor = y[0]
  let iMenor = 0
  let maior = y[0]
  let iMaior = 0
  const fechar = () => {
    let emUmSexto = 0
    for (let k = 1; k <= QUADROS_DO_MESMO_CLARAO && iCruza - k >= 0; k++) emUmSexto = Math.max(emUmSexto, Math.abs(y[iCruza] - y[iCruza - k]))
    lista.push({ dir, de: arred(pivo, 1), ate: arred(ext, 1), quadro: iCruza, t: arred(iCruza / FPS, 3), t0: arred(iPivo / FPS, 3), t1: arred(iExt / FPS, 3), rapida: emUmSexto > limiar })
  }
  for (let i = 1; i < y.length; i++) {
    const v = y[i]
    if (dir === 0) {
      if (v < menor) [menor, iMenor] = [v, i]
      if (v > maior) [maior, iMaior] = [v, i]
      if (v - menor > limiar) [dir, pivo, iPivo, ext, iExt, iCruza] = [1, menor, iMenor, v, i, i]
      else if (maior - v > limiar) [dir, pivo, iPivo, ext, iExt, iCruza] = [-1, maior, iMaior, v, i, i]
      continue
    }
    if ((dir === 1 && v > ext) || (dir === -1 && v < ext)) {
      ext = v
      iExt = i
    } else if (Math.abs(ext - v) > limiar) {
      fechar()
      ;[pivo, iPivo, dir, ext, iExt, iCruza] = [ext, iExt, -dir, v, i, i]
    }
  }
  if (dir !== 0 && Math.abs(ext - pivo) > limiar) fechar()
  return lista
}

function ebur128(arquivo, extras = []) {
  const texto = ffmpegComStderr(['-i', arquivo, ...extras, '-af', 'ebur128=peak=true', '-f', 'null', '-'])
  const resumo = texto.slice(texto.lastIndexOf('Summary:'))
  return {
    lufsIntegrado: Number((resumo.match(/I:\s+(-?[0-9.]+) LUFS/) || [])[1]),
    truePeakDbtp: Number((resumo.match(/Peak:\s+(-?[0-9.]+|-inf) dBFS/) || [])[1]),
  }
}

function medirVideo(cena, fonte) {
  const probe = JSON.parse(rodar('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,color_range,sample_rate,channels:format=duration', '-of', 'json', MP4]))
  const video = probe.streams.find((s) => s.codec_type === 'video')
  const audio = probe.streams.find((s) => s.codec_type === 'audio')
  const [n, d] = video.r_frame_rate.split('/').map(Number)
  const fps = n / d
  if (Math.abs(fps - FPS) > 1e-6) throw new Error(`o MP4 está a ${fps} fps; estas medidas são a ${FPS} fps`)
  const ffprobe = {
    largura: video.width,
    altura: video.height,
    fps,
    duracaoS: arred(Number(probe.format.duration), 3),
    video: video.codec_name,
    pixFmt: video.pix_fmt,
    faixaDeCor: video.color_range ?? 'não declarada (tratada como tv, 16 a 235)',
    audio: audio ? audio.codec_name : null,
    taxaDoAudio: audio ? Number(audio.sample_rate) : null,
  }

  // Luma média de cada quadro, direto do MP4 que vai ser entregue. O H.264 em yuv420p guarda a luma de 16 (preto) a
  // 235 (branco): leva para 0 a 255, que é a régua dos limites (7,65 = 3% e 51 = 20% do branco).
  const texto = ffmpegComStderr(['-i', MP4, '-an', '-vf', 'signalstats,metadata=print:key=lavfi.signalstats.YAVG', '-f', 'null', '-'])
  const cru = [...texto.matchAll(/lavfi\.signalstats\.YAVG=([0-9.]+)/g)].map((m) => Number(m[1]))
  if (!cru.length) throw new Error('o ffmpeg não devolveu a luma de nenhum quadro')
  const faixaCheia = video.color_range === 'pc'
  const fator = faixaCheia ? 1 : 255 / 219
  const luma = cru.map((y) => (faixaCheia ? y : (y - 16) * fator))

  const janelas = cena.JANELAS_DE_CLARAO_DO_KIRIN.map((j) => ({ inicio: j.inicio, fim: j.fim }))
  const EPS = 1e-6
  const noInstante = (t) => janelas.some((j) => t >= j.inicio - EPS && t <= j.fim + EPS)
  /** O salto entre os quadros i-1 e i cai numa janela de clarão se qualquer um dos dois cai (a regra do medir-quadros.cjs). */
  const naJanela = (i) => noInstante(i / FPS) || noInstante((i - 1) / FPS)
  let fora = { salto: 0, quadro: 0 }
  let dentro = { salto: 0, quadro: 0 }
  const acima = []
  for (let i = 1; i < luma.length; i++) {
    const s = Math.abs(luma[i] - luma[i - 1])
    if (naJanela(i)) {
      if (s > dentro.salto) dentro = { salto: s, quadro: i }
      continue
    }
    if (s > fora.salto) fora = { salto: s, quadro: i }
    if (s > LIMITE_SALTO) acima.push({ quadro: i, t: arred(i / FPS, 3), salto: arred(s, 3) })
  }
  const suavidade = {
    arquivo: MP4,
    ffprobe,
    fonteDaCena: fonte,
    quadros: luma.length,
    escala: faixaCheia ? 'YAVG do signalstats, já de 0 a 255' : 'YAVG do signalstats levada de 16–235 para 0–255: (Y − 16) × 255 / 219',
    yavgCru: { minimo: arred(Math.min(...cru), 3), maximo: arred(Math.max(...cru), 3) },
    lumaPorQuadro: luma.map((v) => arred(v, 3)),
    janelasDeClaraoS: janelas.map((j) => [arred(j.inicio, 3), arred(j.fim, 3)]),
    maiorSaltoForaDasJanelas: arred(fora.salto, 3),
    ondeMaiorSalto: { quadro: fora.quadro, t: arred(fora.quadro / FPS, 3) },
    maiorSaltoForaDasJanelasNaEscalaCrua: arred(fora.salto / fator, 3),
    saltosAcimaDoLimite: acima,
    maiorSaltoDentroDasJanelas: arred(dentro.salto, 3),
    ondeMaiorSaltoDentro: { quadro: dentro.quadro, t: arred(dentro.quadro / FPS, 3) },
    limite: LIMITE_SALTO,
    passou: fora.salto <= LIMITE_SALTO,
  }
  gravarJson('suavidade.json', suavidade)

  // Flashes. Duas contas, as duas pelo alto:
  //  (a) por pares, como na máscara-caveira: toda variação maior que 20% conta (até a deriva lenta) e duas fazem um flash;
  //  (b) por clarão, a regra da cena: variações RÁPIDAS a até 1/6 s uma da outra são um clarão (o branco e o negativo de
  //      um impact frame); conta os começos em 1 s e o intervalo entre eles.
  const variacoes = transicoes(luma, LIMIAR_DO_FLASH)
  let piorPorPares = { inicioS: 0, variacoes: 0, flashes: 0 }
  for (let i = 0; i < luma.length; i++) {
    const quantas = variacoes.filter((v) => v.quadro >= i && v.quadro < i + FPS).length
    // Uma variação solta no fim da janela já vale meio flash arredondado para cima.
    const flashes = Math.ceil(quantas / 2)
    if (flashes > piorPorPares.flashes || (flashes === piorPorPares.flashes && quantas > piorPorPares.variacoes)) piorPorPares = { inicioS: arred(i / FPS, 3), variacoes: quantas, flashes }
  }
  const grupos = []
  for (const v of variacoes.filter((x) => x.rapida)) {
    const ultimo = grupos[grupos.length - 1]
    if (ultimo && v.quadro - ultimo.fimQuadro <= QUADROS_DO_MESMO_CLARAO) {
      ultimo.fimQuadro = v.quadro
      ultimo.variacoes += 1
    } else grupos.push({ inicioQuadro: v.quadro, fimQuadro: v.quadro, variacoes: 1 })
  }
  const MARGEM_S = 1 / FPS
  const claroes = grupos.map((g) => {
    const inicioS = g.inicioQuadro / FPS
    return { inicioS: arred(inicioS, 3), fimS: arred(g.fimQuadro / FPS, 3), variacoes: g.variacoes, janelaDeclarada: janelas.findIndex((j) => inicioS >= j.inicio - MARGEM_S && inicioS <= j.fim + MARGEM_S) }
  })
  let maximoEm1s = { inicioS: 0, claroes: 0 }
  for (let i = 0; i < luma.length; i++) {
    const quantos = grupos.filter((g) => g.inicioQuadro >= i && g.inicioQuadro < i + FPS).length
    if (quantos > maximoEm1s.claroes) maximoEm1s = { inicioS: arred(i / FPS, 3), claroes: quantos }
  }
  const intervalos = grupos.slice(1).map((g, k) => (g.inicioQuadro - grupos[k].inicioQuadro) / FPS)
  const menorIntervaloS = intervalos.length ? Math.min(...intervalos) : null
  const flashes = {
    arquivo: MP4,
    definicao:
      'Luma média por quadro do MP4, de 0 a 255. Variação = subida ou descida maior que 20% (51), contada no quadro em que passou do limiar. Flash por pares = ceil(variações / 2) na janela de 1 s, contando até a deriva lenta. Clarão = variações rápidas (mais de 51 em 1/6 s) a até 1/6 s uma da outra; vale o começo de cada um.',
    limiar: LIMIAR_DO_FLASH,
    variacoes,
    variacoesRapidas: variacoes.filter((v) => v.rapida).length,
    variacoesLentas: variacoes.filter((v) => !v.rapida).length,
    porPares: { piorJanelaDe1s: piorPorPares, limitePorSegundo: MAX_CLAROES_POR_SEGUNDO, passou: piorPorPares.flashes <= MAX_CLAROES_POR_SEGUNDO },
    claroes: {
      quantos: claroes.length,
      lista: claroes,
      maximoEm1s,
      limitePorSegundo: MAX_CLAROES_POR_SEGUNDO,
      menorIntervaloS: arred(menorIntervaloS, 3),
      intervaloMinimoS: INTERVALO_MINIMO_S,
      foraDasJanelasDeclaradas: claroes.filter((c) => c.janelaDeclarada < 0).length,
      passou: maximoEm1s.claroes <= MAX_CLAROES_POR_SEGUNDO && (menorIntervaloS === null || menorIntervaloS >= INTERVALO_MINIMO_S - 1e-9),
    },
    janelasDeclaradasS: janelas.map((j, k) => ({ inicio: arred(j.inicio, 3), fim: arred(j.fim, 3), claraoMedido: claroes.some((c) => c.janelaDeclarada === k) })),
  }
  flashes.passou = flashes.porPares.passou && flashes.claroes.passou
  gravarJson('flashes.json', flashes)
  return { suavidade, flashes }
}

/** O som: o medir-som.cjs faz a medida inteira sobre o WAV final e grava som.json, envoltoria.png e envoltoria.svg. */
function medirSom() {
  const r = spawnSync(process.execPath, [path.join(PASTA, 'medir-som.cjs'), '--pasta', SAIDA], { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (r.status !== 0) throw new Error(`medir-som.cjs falhou: ${String(r.stderr || r.stdout).slice(-1200)}`)
  const som = JSON.parse(fs.readFileSync(path.join(SAIDA, 'som.json'), 'utf8'))
  // A trilha do MP4 é o mesmo som comprimido em AAC: o pico pode subir um pouco. Informação, não entra em `passou`.
  som.trilhaAacDoMp4 = { ...ebur128(MP4, ['-vn']), nota: 'o som do kirin.mp4 (AAC), medido com o mesmo ebur128; informativo, não entra em passou' }
  gravarJson('som.json', som)
  return som
}

/** Abre o protótipo, espera compilar, deixa tocar a cena inteira em tempo real e devolve o tempo de cada quadro. */
async function tocarEMedir(pagina, url, fim) {
  await pagina.goto(url)
  await pagina.waitForFunction(() => window.__prontoEm !== undefined, null, { timeout: 60000 })
  await pagina.waitForTimeout((fim + 1.5) * 1000)
  const { pronto, quadros, longas } = await pagina.evaluate(() => ({ pronto: window.__prontoEm, quadros: window.__quadros, longas: window.__longas }))
  // Só a primeira passada: do quadro em que a cena ficou pronta até o relógio dela chegar ao fim.
  const desde = Math.max(0, quadros.findIndex((q) => q.agora >= pronto))
  let ate = quadros.findIndex((q, i) => i > desde && q.t >= fim - 1e-6)
  if (ate < 0) ate = quadros.length - 1
  const toque = quadros.slice(desde, ate + 1)
  const deltas = toque.slice(1).map((q, i) => q.agora - toque[i].agora)
  if (deltas.length < FPS) throw new Error(`o protótipo só deu ${deltas.length} quadros; a cena não tocou`)
  const longasDepois = longas.filter((l) => l.inicio > pronto)
  const p95 = percentil(deltas, 95)
  const acimaDoLimite = longasDepois.filter((l) => l.duracao >= LIMITE_TAREFA_LONGA_MS)
  return {
    quadrosMedidos: deltas.length,
    duracaoMedidaS: arred((toque[toque.length - 1].agora - toque[0].agora) / 1000, 3),
    tempoDaCenaNoUltimoQuadroS: arred(toque[toque.length - 1].t, 3),
    quadroMs: { p50: arred(percentil(deltas, 50)), p95: arred(p95), max: arred(Math.max(...deltas)) },
    quadrosAcimaDe25Ms: deltas.filter((v) => v > QUADRO_PERDIDO_MS).length,
    // Onde a cena estava nos 3 quadros mais lentos: soluço no mesmo instante toda vez é da cena; em instante solto é da máquina.
    pioresQuadros: deltas
      .map((ms, i) => ({ ms, t: toque[i + 1].t }))
      .sort((a, b) => b.ms - a.ms)
      .slice(0, 3)
      .map((q) => ({ ms: arred(q.ms), tempoDaCenaS: arred(q.t, 3) })),
    tarefasLongasDepoisDeCompilado: longasDepois.map((l) => ({ emS: arred((l.inicio - pronto) / 1000, 3), duracaoMs: arred(l.duracao, 1) })),
    tarefasLongasAcimaDoLimite: acimaDoLimite.length,
    passou: p95 <= LIMITE_P95_MS && acimaDoLimite.length === 0,
  }
}

async function medirPrototipo(cena, fonte) {
  const montado = require(path.join(PASTA, 'montar.cjs')).montar()
  const { chromium } = require(path.join(RAIZ, 'node_modules', 'playwright'))
  const navegador = await chromium.launch({ channel: 'msedge', headless: true, args: ARGS_DO_NAVEGADOR })
  fs.mkdirSync(PRINTS, { recursive: true })
  const fim = cena.ROTEIRO_DO_KIRIN.fim
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1920, height: 1080 } })
    const erros = []
    const rede = []
    pagina.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`))
    pagina.on('console', (m) => m.type() === 'error' && erros.push(`console: ${m.text()}`))
    pagina.on('requestfailed', (q) => rede.push(`${q.url()} ${q.failure() ? q.failure().errorText : ''}`.trim()))
    // Antes de qualquer script da página: tarefas longas e cada quadro (relógio do rAF e o tempo da cena).
    await pagina.addInitScript(() => {
      window.__longas = []
      new PerformanceObserver((lista) => {
        for (const e of lista.getEntries()) window.__longas.push({ inicio: e.startTime, duracao: e.duration })
      }).observe({ type: 'longtask', buffered: true })
      window.__quadros = []
      const marcar = (agora) => {
        if (window.__prontoEm === undefined && window.kirinPronto === true) window.__prontoEm = agora
        if (typeof window.tempoAtual === 'function') window.__quadros.push({ agora, t: window.tempoAtual() })
        requestAnimationFrame(marcar)
      }
      requestAnimationFrame(marcar)
    })
    const url = pathToFileURL(PROTOTIPO).href
    // Outra tarefa pode estar usando a placa: se o tempo de quadro reprovar, repete uma vez e guarda as duas.
    const tentativas = [await tocarEMedir(pagina, url, fim)]
    if (!tentativas[0].passou) {
      await pagina.waitForTimeout(3000)
      tentativas.push(await tocarEMedir(pagina, url, fim))
    }
    const valendo = tentativas[tentativas.length - 1]
    const info = await pagina.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2')
      const ext = gl && gl.getExtension('WEBGL_debug_renderer_info')
      const canvas = document.getElementById('cena')
      return { gpu: ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'desconhecida', canvas: { largura: canvas.width, altura: canvas.height }, dpr: window.devicePixelRatio }
    })
    const porSoftware = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(info.gpu)

    // Prints de layout: para num instante, espera o quadro chegar à tela e fotografa (cada arquivo é sobrescrito).
    let tela = { largura: 1920, altura: 1080 }
    for (const p of PRINTS_DE_LAYOUT) {
      if (p.largura !== tela.largura || p.altura !== tela.altura) {
        await pagina.setViewportSize({ width: p.largura, height: p.altura })
        await pagina.waitForTimeout(400)
        tela = { largura: p.largura, altura: p.altura }
      }
      await pagina.evaluate(
        (t) =>
          new Promise((ok) => {
            window.irPara(t)
            requestAnimationFrame(() => requestAnimationFrame(() => ok()))
          }),
        p.t,
      )
      await pagina.screenshot({ path: path.join(PRINTS, p.nome), fullPage: p.largura < 1000 })
    }
    // A última tela é a de 390 px: a página não pode rolar de lado.
    const larguras = await pagina.evaluate(() => ({ rolagem: document.documentElement.scrollWidth, janela: window.innerWidth }))
    const semRolagem = larguras.rolagem <= larguras.janela

    const resultado = {
      prototipo: { arquivo: PROTOTIPO, bytes: montado.bytes, esbuild: montado.esbuild },
      fonteDaCena: fonte,
      navegador: `msedge ${navegador.version()}`,
      gpu: info.gpu,
      webglPorSoftware: porSoftware,
      canvasPx: info.canvas,
      devicePixelRatio: info.dpr,
      ...valendo,
      limiteP95Ms: LIMITE_P95_MS,
      limiteTarefaLongaMs: LIMITE_TAREFA_LONGA_MS,
      tentativas: tentativas.length,
      ...(tentativas.length > 1 ? { primeiraTentativa: tentativas[0], nota: 'a primeira tentativa reprovou no tempo de quadro; vale a segunda, e as duas ficam aqui' } : {}),
      errosNoConsole: erros,
      requisicoesQueFalharam: rede,
      paginaEm390: { ...larguras, semRolagemHorizontal: semRolagem },
      prints: PRINTS_DE_LAYOUT.map((p) => p.nome),
    }
    resultado.passou = valendo.passou && !porSoftware && erros.length === 0 && semRolagem
    gravarJson('prototipo.json', resultado)
    return resultado
  } finally {
    await navegador.close()
  }
}

async function principal() {
  const args = process.argv.slice(2)
  const so = args.includes('--so') ? args[args.indexOf('--so') + 1] : null
  if (so !== null && !['video', 'som', 'prototipo'].includes(so)) throw new Error('--so pede video, som ou prototipo')
  // Cada medida pede só o arquivo dela: um MP4 sem som (prévia) mede o vídeo com --so video sem precisar de WAV.
  const precisa = [...(!so || so === 'video' ? [MP4] : []), ...(!so || so === 'som' ? [WAV] : [])]
  for (const arquivo of precisa) if (!fs.existsSync(arquivo)) throw new Error(`não achei ${arquivo}; grave antes com scripts/gravar-cena.cjs`)
  const cena = lerCena()
  const fonte = conferirFonte()
  const linhas = []
  const passou = []
  const veredito = (ok) => (ok ? 'PASSOU' : 'NÃO PASSOU')
  if (fonte.repoIgualAoQueFoiGravado === false) linhas.push('AVISO      a cena do repo mudou depois da gravação: janelas e protótipo são da versão nova, MP4 e WAV da antiga')
  if (!so || so === 'video') {
    const { suavidade: s, flashes: f } = medirVideo(cena, fonte)
    passou.push(s.passou, f.passou)
    linhas.push(`suavidade  ${s.quadros} quadros · maior salto fora das janelas ${virgula(s.maiorSaltoForaDasJanelas)} em ${virgula(s.ondeMaiorSalto.t, 3)} s (limite ${virgula(LIMITE_SALTO)}) · dentro ${virgula(s.maiorSaltoDentroDasJanelas)} · ${veredito(s.passou)}`)
    linhas.push(
      `flashes    ${f.variacoes.length} variações acima de 20% (${f.variacoesRapidas} rápidas) · ${f.claroes.quantos} clarões, no máximo ${f.claroes.maximoEm1s.claroes} em 1 s (limite ${MAX_CLAROES_POR_SEGUNDO}) · menor intervalo ${virgula(f.claroes.menorIntervaloS, 3)} s (mínimo ${virgula(INTERVALO_MINIMO_S)}) · por pares ${f.porPares.piorJanelaDe1s.flashes} em 1 s · ${veredito(f.passou)}`,
    )
  }
  if (!so || so === 'som') {
    const som = medirSom()
    passou.push(som.passou)
    linhas.push(`som        ${virgula(som.ebur128.lufsIntegrado, 1)} LUFS (−23 a −18) · pico ${virgula(som.ebur128.truePeakDbtp, 1)} dBTP (até −1) · ${som.cliques} clique(s) · ${som.criterios.filter((c) => c.passou).length} de ${som.criterios.length} critérios · ${veredito(som.passou)}`)
    for (const c of som.criterios.filter((x) => !x.passou)) linhas.push(`           FALHA ${c.nome}: ${c.valor} (meta ${c.meta})`)
  }
  if (!so || so === 'prototipo') {
    const p = await medirPrototipo(cena, fonte)
    passou.push(p.passou)
    linhas.push(
      `protótipo  quadro p50 ${virgula(p.quadroMs.p50)} · p95 ${virgula(p.quadroMs.p95)} · máx ${virgula(p.quadroMs.max)} ms (limite p95 ${LIMITE_P95_MS}) em ${p.quadrosMedidos} quadros · ${p.tarefasLongasAcimaDoLimite} tarefa(s) longa(s) de ${LIMITE_TAREFA_LONGA_MS} ms ou mais · ${p.errosNoConsole.length} erro(s) no console · 390 px ${p.paginaEm390.semRolagemHorizontal ? 'sem' : 'COM'} rolagem lateral · ${p.tentativas} tentativa(s) · ${veredito(p.passou)}`,
    )
  }
  for (const linha of linhas) console.log(linha)
  console.log(`provas em ${SAIDA}`)
  console.log('medir não é assistir nem ouvir: quem decide é quem vê o MP4 e ouve o WAV.')
  process.exitCode = passou.every(Boolean) ? 0 : 1
}

principal().catch((erro) => {
  console.error(`medir: ${erro.stack || erro.message}`)
  process.exitCode = 1
})
