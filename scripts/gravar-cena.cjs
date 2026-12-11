'use strict'
/**
 * GRAVAR UMA CENA DO PACOTE QUADRO A QUADRO (vídeo, GIF e som para trailer).
 *
 *   node scripts/gravar-cena.cjs logo/dragao-chamas-negras
 *   node scripts/gravar-cena.cjs batalha/espadas-cruzadas --saida C:/algum/lugar
 *   node scripts/gravar-cena.cjs client/src/animacoes/batalha/espadas-cruzadas.ts --fps 30 --largura 1280 --altura 720
 *
 * Alvo = <tipo>/<id> (vira client/src/animacoes/<tipo>/<id>.ts) ou o caminho do
 * .ts. O <id>.json ao lado dá duracaoNaturalS e, se a cena fica em loop,
 * loopInicioS e loopPeriodoS (os dois juntos).
 *
 * Opções:
 *   --saida <pasta>        padrão client/dist-cena/<id>/
 *   --fps <n>              padrão 60
 *   --largura <px>         padrão 1920 (par: o H.264 em yuv420p divide a cor por 2)
 *   --altura <px>          padrão 1080 (par)
 *   --duracao <s>          padrão: com loop, loopInicioS + 2 x loopPeriodoS; sem loop, duracaoNaturalS
 *   --sem-som              não renderiza o som (MP4 sem áudio, sem .wav)
 *   --reduzir-movimento    a versão de movimento reduzido da cena
 *   --nome <texto>         o nome que a cena mostra (abertura de batalha); vazio = sem nome
 *   --permitir-software    grava mesmo se o WebGL vier por software (avisa; o padrão é parar)
 *
 * Como grava: o esbuild da raiz empacota a cena + three (do node_modules, sem
 * CDN) numa página local; o Edge headless abre a página com WebGL na GPU e,
 * para cada quadro i, chama cena.atualizar(i / fps), aplica o fade como a
 * cortina preta do app (opacidade = fade), renderiza e devolve o PNG. Não há
 * relógio real nem requestAnimationFrame: nenhum quadro se perde, e o
 * Math.random da página tem semente fixa (a mesma cena grava os mesmos quadros).
 * O som sai OFFLINE: OfflineAudioContext estéreo a 48 kHz, o mesmo kit do
 * motor, volume 1, pistas a 60 por segundo. Cada pulso das pistas roda com o
 * render PARADO no seu instante (suspend/resume), como no motor em tempo real:
 * o que a cena cancela ou agenda ali não reescreve o som que já tocou.
 *
 * Navegador e GPU (medido em 04/11/2026 nesta máquina: Windows 11, RTX 3050
 * Laptop + Intel UHD): o Edge 156 headless (Playwright, channel 'msedge') já
 * sai com "ANGLE (NVIDIA ... Direct3D11 ...)". Passamos mesmo assim
 * --use-angle=d3d11 e --ignore-gpu-blocklist, para a lista de bloqueio de
 * driver não jogar o WebGL no SwiftShader sem aviso. O Chromium do Playwright
 * (chromium-1234) não está instalado aqui; o Chrome (channel 'chrome') fica
 * como segunda tentativa. WebGL por software (SwiftShader, llvmpipe) PARA com
 * erro, a não ser com --permitir-software.
 *
 * GIF: gifski de LINHA DE COMANDO (PATH, C:/Program Files/gifski ou
 * ~/.cargo/bin). O pacote do winget "ImageOptim.gifski" 1.14.4 instala o app de
 * janela (Tauri), sem opções de linha de comando: rodá-lo abre uma janela e
 * trava o script. Ele é reconhecido sem ser executado e pulado; sem o gifski de
 * linha de comando, o GIF sai pelo ffmpeg (paleta própria), com AVISO.
 *
 * Saída (em --saida):
 *   quadros/0000.png ...       cada quadro, no tamanho pedido
 *   <id>.mp4                   H.264 yuv420p crf 18 (BT.709) + áudio AAC
 *   <id>.gif                   960 px, 30 fps; com loop no .json, só um período
 *   <id>.wav                   som 48 kHz 16 bits estéreo
 *   folha-de-contato.png       16 quadros espaçados com o tempo embaixo
 *   medidas.json               quadros, duração, render por quadro, pico do som
 *
 * Precisa de ffmpeg no PATH. Erro sai com código 1; sem alvo, código 2.
 */
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { pathToFileURL } = require('node:url')
const medidasDoSom = require('./som/medidas.cjs')

const RAIZ = path.resolve(__dirname, '..')
const CLIENT = path.join(RAIZ, 'client')
const ANIMACOES = path.join(CLIENT, 'src', 'animacoes')
const SAIDA_PADRAO = path.join(CLIENT, 'dist-cena')

const FPS_PADRAO = 60
const LARGURA_PADRAO = 1920
const ALTURA_PADRAO = 1080
const DURACAO_MAX_S = 120 // 2 min a 60 fps já são 7200 PNGs em 1080p (vários GB)
const GIF_LARGURA = 960
const GIF_FPS = 30
const QUADROS_NA_FOLHA = 16
// Semente do Math.random da página: duas gravações da mesma cena saem iguais.
const SEMENTE = 20261104
// Mesmo formato de id do pacote (README de client/src/animacoes); vale também para a pasta do tipo.
const NOME_VALIDO = /^[a-z0-9-]{1,40}$/
const CANAIS_DO_NAVEGADOR = ['msedge', 'chrome']
const ARGS_DO_NAVEGADOR = ['--use-angle=d3d11', '--ignore-gpu-blocklist']
const GIFSKI_CONHECIDOS = ['C:/Program Files/gifski/gifski.exe', path.join(os.homedir(), '.cargo', 'bin', 'gifski.exe')]
// Marca do app de janela: o executável do Tauri serve a interface por esse endereço.
const MARCA_DO_APP_DE_JANELA = 'tauri://localhost'

const FLAGS_COM_VALOR = new Set(['--saida', '--fps', '--largura', '--altura', '--duracao', '--nome'])
const FLAGS_SEM_VALOR = new Set(['--sem-som', '--reduzir-movimento', '--permitir-software'])

const barra = (p) => p.split(path.sep).join('/')
/** Caminho a partir da raiz do repo; fora dele, o caminho inteiro ("../../Users/..." não ajuda ninguém). */
const relativo = (p) => {
  const r = path.relative(RAIZ, p)
  return barra(r.startsWith('..') || path.isAbsolute(r) ? path.resolve(p) : r)
}
const virgula = (v, casas) => v.toFixed(casas).replace('.', ',')
const arred = (v, casas) => (Number.isFinite(v) ? Math.round(v * 10 ** casas) / 10 ** casas : null)
const megas = (arquivo) => `${virgula(fs.statSync(arquivo).size / 1024 / 1024, 1)} MB`

// --- Argumentos -------------------------------------------------------------

function inteiroEntre(texto, flag, min, max) {
  const n = Number(texto)
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${flag} pede um inteiro entre ${min} e ${max} (veio "${texto}")`)
  return n
}

/** null = mostrar o uso (sem alvo ou --help). */
function lerArgumentos(argv) {
  let alvo = null
  const valores = {}
  const ligadas = new Set()
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '-h' || a === '--help') return null
    if (FLAGS_SEM_VALOR.has(a)) ligadas.add(a)
    else if (FLAGS_COM_VALOR.has(a)) {
      const v = argv[++i]
      if (v === undefined || v.startsWith('--')) throw new Error(`${a} pede um valor`)
      valores[a] = v
    } else if (a.startsWith('--')) throw new Error(`opção desconhecida: ${a} (veja --help)`)
    else if (alvo === null) alvo = a
    else throw new Error(`uma cena por vez (veio "${alvo}" e "${a}")`)
  }
  if (alvo === null) return null
  const largura = valores['--largura'] === undefined ? LARGURA_PADRAO : inteiroEntre(valores['--largura'], '--largura', 16, 7680)
  const altura = valores['--altura'] === undefined ? ALTURA_PADRAO : inteiroEntre(valores['--altura'], '--altura', 16, 4320)
  if (largura % 2 !== 0 || altura % 2 !== 0) throw new Error(`largura e altura precisam ser pares (veio ${largura}x${altura}): o H.264 em yuv420p divide a cor por 2`)
  let duracaoS = null
  if (valores['--duracao'] !== undefined) {
    duracaoS = Number(valores['--duracao'].replace(',', '.'))
    if (!(duracaoS > 0 && duracaoS <= DURACAO_MAX_S)) throw new Error(`--duracao pede segundos entre 0 e ${DURACAO_MAX_S} (veio "${valores['--duracao']}")`)
  }
  return {
    alvo,
    saida: valores['--saida'] === undefined ? null : path.resolve(valores['--saida']),
    fps: valores['--fps'] === undefined ? FPS_PADRAO : inteiroEntre(valores['--fps'], '--fps', 1, 240),
    largura,
    altura,
    duracaoS,
    semSom: ligadas.has('--sem-som'),
    reduzirMovimento: ligadas.has('--reduzir-movimento'),
    nome: valores['--nome'],
    permitirSoftware: ligadas.has('--permitir-software'),
  }
}

// --- Alvo -------------------------------------------------------------------

/** As cenas de uma pasta de tipo, para a mensagem de "não achei". */
function cenasDaPasta(pasta) {
  if (!fs.existsSync(pasta)) return []
  return fs.readdirSync(pasta).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && !f.startsWith('_')).map((f) => f.slice(0, -3))
}

function lerLoop(meta, onde) {
  const temInicio = meta.loopInicioS !== undefined
  const temPeriodo = meta.loopPeriodoS !== undefined
  if (!temInicio && !temPeriodo) return null
  if (temInicio !== temPeriodo) throw new Error(`${onde}: loopInicioS e loopPeriodoS andam juntos (veio só um)`)
  if (!(Number.isFinite(meta.loopInicioS) && meta.loopInicioS >= 0)) throw new Error(`${onde}: loopInicioS precisa ser um número >= 0`)
  if (!(Number.isFinite(meta.loopPeriodoS) && meta.loopPeriodoS > 0)) throw new Error(`${onde}: loopPeriodoS precisa ser um número > 0`)
  return { inicioS: meta.loopInicioS, periodoS: meta.loopPeriodoS }
}

/** <tipo>/<id> ou caminho do .ts -> a fonte, o .json lido e o loop. */
function resolverAlvo(alvo) {
  let fonte
  if (alvo.endsWith('.ts')) fonte = path.resolve(alvo)
  else {
    const partes = alvo.split('/')
    if (partes.length !== 2 || !partes.every((p) => NOME_VALIDO.test(p))) {
      throw new Error(`"${alvo}" não é <tipo>/<id> (minúsculas, números e "-") nem o caminho de um .ts`)
    }
    fonte = path.join(ANIMACOES, partes[0], `${partes[1]}.ts`)
  }
  if (!fs.existsSync(fonte)) {
    const vizinhas = cenasDaPasta(path.dirname(fonte))
    const dica = vizinhas.length ? `; nessa pasta há: ${vizinhas.join(', ')}` : ''
    throw new Error(`não achei ${relativo(fonte)}${dica}`)
  }
  const json = fonte.replace(/\.ts$/, '.json')
  if (!fs.existsSync(json)) throw new Error(`falta ${relativo(json)} (com duracaoNaturalS) ao lado da cena`)
  let meta
  try {
    meta = JSON.parse(fs.readFileSync(json, 'utf8'))
  } catch (e) {
    throw new Error(`${relativo(json)} não é JSON válido: ${e.message}`)
  }
  if (!(Number.isFinite(meta.duracaoNaturalS) && meta.duracaoNaturalS > 0)) throw new Error(`${relativo(json)} sem duracaoNaturalS válida (número > 0)`)
  return {
    id: path.basename(fonte, '.ts'),
    tipo: path.basename(path.dirname(fonte)),
    fonte,
    duracaoNaturalS: meta.duracaoNaturalS,
    loop: lerLoop(meta, relativo(json)),
  }
}

function planejar(opcoes, cena) {
  const { loop } = cena
  const pedida = opcoes.duracaoS ?? (loop ? loop.inicioS + 2 * loop.periodoS : cena.duracaoNaturalS)
  const quadros = Math.max(1, Math.round(pedida * opcoes.fps))
  return { fps: opcoes.fps, largura: opcoes.largura, altura: opcoes.altura, quadros, duracaoS: quadros / opcoes.fps, digitos: Math.max(4, String(quadros - 1).length) }
}

// --- Programas de fora ------------------------------------------------------

function rodar(exe, args, extras = {}) {
  const r = spawnSync(exe, args, { encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024, ...extras })
  if (r.error) throw new Error(`${path.basename(exe)} não rodou: ${r.error.message}`)
  if (r.status !== 0) {
    const fim = `${r.stderr || ''}${r.stdout || ''}`.trim().split(/\r?\n/).slice(-6).join(' | ')
    throw new Error(`${path.basename(exe)} saiu com código ${r.status}: ${fim}`)
  }
  return r
}

function conferirFfmpeg() {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-version'], { encoding: 'utf8', windowsHide: true })
  if (r.error || r.status !== 0) throw new Error('ffmpeg não está no PATH (instale com "winget install Gyan.FFmpeg" e abra um terminal novo)')
  return r.stdout.split(/\r?\n/)[0].trim()
}

function ehArquivo(p) {
  try {
    return fs.statSync(p).isFile()
  } catch {
    return false
  }
}

function noPath(nome) {
  const extensoes = process.platform === 'win32' ? ['.exe', ''] : ['']
  return (process.env.PATH || '').split(path.delimiter).filter(Boolean).flatMap((pasta) => extensoes.map((e) => path.join(pasta, nome + e)))
}

/** O app de janela não pode ser executado (abre janela e trava): reconhecido pelo conteúdo, sem rodar. */
function ehAppDeJanela(exe) {
  try {
    return fs.readFileSync(exe).includes(MARCA_DO_APP_DE_JANELA)
  } catch {
    return false
  }
}

/** O gifski de linha de comando, ou { exe: null } com o porquê de cada candidato recusado. */
function acharGifski() {
  const vistos = new Set()
  const recusados = []
  for (const exe of [...noPath('gifski'), ...GIFSKI_CONHECIDOS]) {
    const chave = path.resolve(exe).toLowerCase()
    if (vistos.has(chave) || !ehArquivo(exe)) continue
    vistos.add(chave)
    if (ehAppDeJanela(exe)) {
      recusados.push(`${barra(exe)} é o app de janela, sem linha de comando`)
      continue
    }
    const r = spawnSync(exe, ['--version'], { encoding: 'utf8', timeout: 10000, windowsHide: true })
    if (r.status === 0 && /gifski/i.test(r.stdout)) return { exe, versao: r.stdout.trim(), recusados }
    recusados.push(`${barra(exe)} não respondeu a --version`)
  }
  return { exe: null, versao: null, recusados }
}

/** Acha um módulo do workspace (o npm içou tudo para a raiz, mas pode estar em client/). */
function acharModulo(relativoAoNodeModules) {
  for (const base of [path.join(CLIENT, 'node_modules'), path.join(RAIZ, 'node_modules')]) {
    const p = path.join(base, relativoAoNodeModules)
    if (fs.existsSync(p)) return p
  }
  throw new Error(`não achei ${relativoAoNodeModules} em client/node_modules nem em node_modules (rode npm install)`)
}

// --- A página (roda no navegador; o esbuild embute esta função no pacote) ---

// window, document e OfflineAudioContext daqui são os da página: esta função
// nunca roda no Node, só vai como texto (toString) para o pacote.
function paginaDoGravador(THREE, criarCena) {
  // Espelho de carregarThree (client/src/transicoes/motor.ts): as cenas foram
  // afinadas com o gerenciamento de cor desligado. Mudou lá, mude aqui.
  THREE.ColorManagement.enabled = false
  // Espelho de FATOR_LUZ_PONTUAL (motor.ts): luzes afinadas no three r128.
  const FATOR_LUZ_PONTUAL = Math.PI * 3.5
  const TAXA_DO_SOM = 48000
  // O motor chama pistas.atualizar(t) a cada requestAnimationFrame (~60 por segundo).
  const PULSOS_DO_SOM_POR_S = 60
  // Bloco de render do Web Audio (amostras): o suspend do contexto offline só para nas bordas dele.
  const BLOCO_DO_RENDER = 128
  const ESPERA_DOS_SHADERS_MAX_MS = 15000
  const ESPERA_DA_CENA_MAX_MS = 30000
  const RENDER_POR_SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i
  const FONTE = 'system-ui, "Segoe UI", sans-serif'
  const FOLHA = { colunas: 4, larguraDoQuadro: 480, margem: 16, cabecalho: 70, rotulo: 30 }
  let estado = null

  // mulberry32: Math.random com semente, para a gravação se repetir igual.
  function semear(semente) {
    let a = semente >>> 0
    Math.random = () => {
      a = (a + 0x6d2b79f5) >>> 0
      let t = a
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }

  function montarCena({ reduzirMovimento, nome, semente }) {
    if (typeof criarCena !== 'function') throw new Error('o export default da cena não é uma função (contrato CriarCena de client/src/transicoes/tipos.ts)')
    semear(semente)
    const cena = criarCena(THREE, nome === undefined ? { reduzirMovimento } : { reduzirMovimento, nome })
    const ok = cena && cena.scene && cena.scene.isScene && cena.camera && cena.camera.isCamera && typeof cena.atualizar === 'function' && typeof cena.ajustarTela === 'function'
    if (!ok) throw new Error('a cena não devolveu { scene, camera, atualizar, ajustarTela } (contrato CriarCena de client/src/transicoes/tipos.ts)')
    return cena
  }

  function nomeDaGpu(gl) {
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))
  }

  // Como o motor (aguardarCenaPronta): a cena que carrega imagens avisa por
  // `pronta`. Aqui não há "seguir sem": quadro gravado sem a imagem é vídeo errado.
  async function esperarPronta(cena) {
    if (!cena.pronta) return
    let teto
    try {
      await Promise.race([
        cena.pronta,
        new Promise((_, falhar) => (teto = setTimeout(() => falhar(new Error(`a cena não ficou pronta em ${ESPERA_DA_CENA_MAX_MS} ms (imagens?)`)), ESPERA_DA_CENA_MAX_MS))),
      ])
    } finally {
      clearTimeout(teto)
    }
  }

  // Como o motor (compilarAntesDoRelogio): os shaders compilam antes do 1º
  // quadro, para o tempo de render medido não carregar a compilação.
  async function compilar(renderer, cena) {
    let teto
    try {
      await Promise.race([renderer.compileAsync(cena.scene, cena.camera), new Promise((ok) => (teto = setTimeout(ok, ESPERA_DOS_SHADERS_MAX_MS)))])
    } catch {
      // O primeiro quadro compila do jeito antigo.
    } finally {
      clearTimeout(teto)
    }
  }

  function prepararFolha({ titulo, subtitulo, vagas }, largura, altura) {
    const f = FOLHA
    const alturaDoQuadro = Math.round((f.larguraDoQuadro * altura) / largura)
    const linhas = Math.ceil(vagas / f.colunas)
    const canvas = document.createElement('canvas')
    canvas.width = f.margem + f.colunas * (f.larguraDoQuadro + f.margem)
    canvas.height = f.cabecalho + linhas * (alturaDoQuadro + f.rotulo + f.margem) + f.margem
    const g = canvas.getContext('2d', { alpha: false })
    g.fillStyle = '#101317'
    g.fillRect(0, 0, canvas.width, canvas.height)
    g.fillStyle = '#eef0f3'
    g.font = `bold 20px ${FONTE}`
    g.fillText(titulo, f.margem, 32)
    g.fillStyle = '#9aa3af'
    g.font = `13px ${FONTE}`
    g.fillText(subtitulo, f.margem, 54)
    return { canvas, g, alturaDoQuadro }
  }

  async function preparar(o) {
    const canvas = document.createElement('canvas')
    canvas.width = o.largura
    canvas.height = o.altura
    let renderer
    try {
      // Mesmas opções do criarRenderer do motor, com o quadro guardado para a cópia.
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
    } catch (e) {
      throw new Error(`WebGL indisponível neste navegador (${e.message}); sem WebGL não há gravação`)
    }
    const gl = renderer.getContext()
    const gpu = nomeDaGpu(gl)
    const software = RENDER_POR_SOFTWARE.test(gpu)
    if (software && !o.permitirSoftware) {
      renderer.dispose()
      throw new Error(`o WebGL veio POR SOFTWARE (${gpu}), não pela placa de vídeo; confira o driver, ou grave assim mesmo com --permitir-software`)
    }
    renderer.setClearColor(0x000000, 1)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.setPixelRatio(1)
    renderer.setSize(o.largura, o.altura, false)
    const cena = montarCena(o)
    cena.scene.traverse((obj) => {
      if (obj.isSpotLight || obj.isPointLight) obj.intensity *= FATOR_LUZ_PONTUAL
    })
    cena.ajustarTela(o.largura / o.altura)
    await esperarPronta(cena)
    await compilar(renderer, cena)
    const tela = document.createElement('canvas')
    tela.width = o.largura
    tela.height = o.altura
    // A cortina do app começa preta (opacidade 1 no CSS) e ignora valor inválido.
    estado = { renderer, gl, cena, tela, g: tela.getContext('2d', { alpha: false }), pixel: new Uint8Array(4), cortina: 1, folha: prepararFolha(o.folha, o.largura, o.altura) }
    return { gpu, software, temSom: typeof cena.criarSom === 'function' }
  }

  function desenharNaFolha(vaga, t, indice) {
    const f = FOLHA
    const { canvas, g, alturaDoQuadro } = estado.folha
    const x = f.margem + (vaga % f.colunas) * (f.larguraDoQuadro + f.margem)
    const y = f.cabecalho + Math.floor(vaga / f.colunas) * (alturaDoQuadro + f.rotulo + f.margem)
    g.imageSmoothingQuality = 'high'
    g.drawImage(estado.tela, x, y, f.larguraDoQuadro, alturaDoQuadro)
    g.textBaseline = 'middle'
    g.textAlign = 'left'
    g.fillStyle = '#eef0f3'
    g.font = `bold 15px ${FONTE}`
    g.fillText(`${t.toFixed(2).replace('.', ',')} s`, x, y + alturaDoQuadro + f.rotulo / 2)
    g.textAlign = 'right'
    g.fillStyle = '#7d8896'
    g.font = `12px ${FONTE}`
    g.fillText(`quadro ${indice}`, x + f.larguraDoQuadro, y + alturaDoQuadro + f.rotulo / 2)
    return canvas
  }

  function quadro({ t, indice, vaga }) {
    const { renderer, gl, cena, tela, g } = estado
    const inicio = performance.now()
    const { fade } = cena.atualizar(t)
    renderer.render(cena.scene, cena.camera)
    // Ler 1 pixel espera a GPU terminar: o tempo medido é o do desenho de verdade.
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, estado.pixel)
    const renderMs = performance.now() - inicio
    const fadeValido = typeof fade === 'number' && Number.isFinite(fade)
    if (fadeValido) estado.cortina = Math.min(1, Math.max(0, fade))
    g.globalAlpha = 1
    g.drawImage(renderer.domElement, 0, 0)
    if (estado.cortina > 0) {
      g.fillStyle = `rgba(0,0,0,${estado.cortina})`
      g.fillRect(0, 0, tela.width, tela.height)
    }
    if (vaga !== undefined) desenharNaFolha(vaga, t, indice)
    const antesDaCaptura = performance.now()
    const url = tela.toDataURL('image/png')
    return { fadeValido, renderMs, capturaMs: performance.now() - antesDaCaptura, png: url.slice(url.indexOf(',') + 1) }
  }

  function folhaPng() {
    const url = estado.folha.canvas.toDataURL('image/png')
    return url.slice(url.indexOf(',') + 1)
  }

  function emBase64(f32) {
    const u8 = new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength)
    let s = ''
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000))
    return btoa(s)
  }

  /**
   * Kit do motor (ganho no meio, ruído reaproveitado), volume 1. Cena própria
   * (mesma semente), sem renderer: o som não depende do quadro.
   *
   * Cada pulso espera o render chegar no seu instante (offline.suspend) e só
   * então chama as pistas, que leem o ctx.currentTime de verdade. Agendar tudo
   * antes de renderizar, com um relógio fingido, NÃO é o que o motor faz: um
   * cancelScheduledValues(agora) que pega uma rampa terminando em `agora`
   * apagava a rampa inteira do passado (medido em 04/11/2026 no
   * logo/dragao-chamas-negras: o ronco ficava parado de 6,5 a 8,5 s e caía de
   * uma vez em 8,5 s, com um clique). Em tempo real o passado já tocou.
   */
  async function som(o) {
    const amostras = Math.max(1, Math.round(TAXA_DO_SOM * o.duracaoS))
    const offline = new OfflineAudioContext(2, amostras, TAXA_DO_SOM)
    const volume = offline.createGain()
    volume.gain.value = 1
    volume.connect(offline.destination)
    const ruidos = new Map()
    const kit = {
      ctx: offline,
      destino: volume,
      ruido: (segundos) => {
        const pronto = ruidos.get(segundos)
        if (pronto) return pronto
        const buffer = offline.createBuffer(1, Math.ceil(TAXA_DO_SOM * segundos), TAXA_DO_SOM)
        const dados = buffer.getChannelData(0)
        for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1
        ruidos.set(segundos, buffer)
        return buffer
      },
    }
    const cena = montarCena(o)
    try {
      if (typeof cena.criarSom !== 'function') return { semSom: true }
      const pistas = cena.criarSom(kit)
      // Mesma ordem do tick do motor: a cena anda, depois as pistas.
      const pulso = (t) => {
        cena.atualizar(t)
        pistas.atualizar(t)
      }
      let falha = null
      pulso(0) // t = 0: o render ainda não começou, currentTime já é 0
      for (let i = 1; i / PULSOS_DO_SOM_POR_S < o.duracaoS; i++) {
        const t = i / PULSOS_DO_SOM_POR_S
        // O suspend cai num múltiplo do bloco de render; no último bloco ele é recusado, e o pulso dali não teria som a agendar.
        if (Math.ceil((t * TAXA_DO_SOM) / BLOCO_DO_RENDER) * BLOCO_DO_RENDER >= amostras) break
        offline.suspend(t).then(
          () => {
            try {
              pulso(t)
            } catch (e) {
              falha = falha ?? e
            }
            // Sempre retoma: sem o resume o startRendering nunca termina.
            return offline.resume().catch((e) => {
              falha = falha ?? e
            })
          },
          (e) => {
            falha = falha ?? e
          },
        )
      }
      const buffer = await offline.startRendering()
      if (falha) throw falha
      return { semSom: false, taxa: TAXA_DO_SOM, canais: [0, 1].map((c) => emBase64(buffer.getChannelData(c))) }
    } finally {
      cena.descartar()
    }
  }

  window.__gravador = { preparar, quadro, folhaPng, som }
}

const HTML = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>gravar-cena</title><link rel="icon" href="data:,"></head><body style="margin:0;background:#000"><script src="./gravador.js"></script></body></html>\n'

/** Cena + three + a página num IIFE só (como o montar.cjs dos protótipos), sem CDN. */
function empacotarPagina(cena, pasta) {
  const esbuild = require(acharModulo('esbuild'))
  const entrada = [
    `import * as THREE from 'three'`,
    `import criarCena from ${JSON.stringify(barra(cena.fonte))}`,
    `;(${paginaDoGravador.toString()})(THREE, criarCena)`,
  ].join('\n')
  let pacote
  try {
    pacote = esbuild.buildSync({
      stdin: { contents: entrada, resolveDir: CLIENT, sourcefile: 'gravador.js', loader: 'js' },
      bundle: true,
      format: 'iife',
      target: 'es2022',
      charset: 'utf8',
      legalComments: 'none',
      logLevel: 'silent',
      // Imagem importada pela cena (como no Vite, `import url from './x.webp'`) vira data URL: a página é um arquivo local só.
      loader: { '.webp': 'dataurl', '.png': 'dataurl' },
      write: false,
    })
  } catch (e) {
    const erros = (e.errors || []).map((x) => `${x.location ? `${barra(x.location.file)}:${x.location.line}: ` : ''}${x.text}`)
    throw new Error(`a cena não empacotou: ${erros.join(' | ') || e.message}`)
  }
  fs.writeFileSync(path.join(pasta, 'gravador.js'), pacote.outputFiles[0].text)
  fs.writeFileSync(path.join(pasta, 'index.html'), HTML)
  return esbuild.version
}

// --- Gravação ---------------------------------------------------------------

async function abrirNavegador(chromium) {
  const falhas = []
  for (const channel of CANAIS_DO_NAVEGADOR) {
    try {
      return { navegador: await chromium.launch({ channel, headless: true, args: ARGS_DO_NAVEGADOR }), canal: channel }
    } catch (e) {
      falhas.push(`${channel}: ${e.message.split('\n')[0]}`)
    }
  }
  throw new Error(`não abri nenhum navegador (${falhas.join(' | ')})`)
}

/** Quadro -> vaga na folha: 16 espaçados por igual, do primeiro ao último. */
function vagasDaFolha(quadros) {
  const vagas = new Map()
  const n = Math.min(QUADROS_NA_FOLHA, quadros)
  for (let k = 0; k < n; k++) vagas.set(n === 1 ? 0 : Math.round((k * (quadros - 1)) / (n - 1)), k)
  return vagas
}

function percentil(valores, p) {
  const ordenados = [...valores].sort((a, b) => a - b)
  return ordenados[Math.min(ordenados.length - 1, Math.max(0, Math.ceil((p / 100) * ordenados.length) - 1))]
}

function deBase64(b64) {
  const buf = Buffer.from(b64, 'base64')
  // Cópia: o Float32Array exige deslocamento múltiplo de 4, e o Buffer pode vir de um pool.
  return new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
}

/** Grava o .wav e mede o que o trailer precisa saber: pico e corte. */
function salvarSom(r, destino) {
  const canais = r.canais.map(deBase64)
  fs.writeFileSync(destino, medidasDoSom.wav16(canais, r.taxa))
  const cortadas = medidasDoSom.contarCortes(canais)
  return {
    taxa: r.taxa,
    duracaoS: arred(canais[0].length / r.taxa, 3),
    picoDbfs: arred(medidasDoSom.db(medidasDoSom.picoDeAmostra(canais)), 2),
    picoVerdadeiroDbtp: arred(medidasDoSom.db(medidasDoSom.picoVerdadeiro(canais)), 2),
    lufsIntegrado: arred(medidasDoSom.lufsIntegrado(canais, r.taxa), 1),
    amostrasCortadas: cortadas,
    houveCorte: cortadas > 0,
  }
}

/** Apaga só os PNGs numerados de uma gravação anterior (o ffmpeg leria os que sobrassem além do fim). */
function limparQuadrosAntigos(pasta) {
  for (const f of fs.readdirSync(pasta)) if (/^\d+\.png$/.test(f)) fs.rmSync(path.join(pasta, f))
}

async function gravarNoNavegador(cena, opcoes, plano, pastas) {
  const { chromium } = require(acharModulo('playwright'))
  const { navegador, canal } = await abrirNavegador(chromium)
  const errosDaPagina = []
  // O erro do evaluate vem como "page.evaluate: Error: <msg>\n<pilha>": fica só a <msg> e o console.
  const comErros = (e, onde = '') => new Error(`${onde}${e.message.replace(/^page\.evaluate: (Error: )?/, '').split('\n')[0]}${errosDaPagina.length ? ` (console: ${errosDaPagina.join(' | ')})` : ''}`)
  try {
    const pagina = await navegador.newPage({ viewport: { width: 640, height: 360 } })
    pagina.on('pageerror', (e) => errosDaPagina.push(e.message))
    pagina.on('console', (m) => m.type() === 'error' && errosDaPagina.push(m.text()))
    await pagina.goto(pathToFileURL(path.join(pastas.pagina, 'index.html')).href)
    await pagina.waitForFunction(() => window.__gravador !== undefined, null, { timeout: 60000 }).catch(() => {
      throw new Error(`a página não montou: ${errosDaPagina.join(' | ') || 'sem erro no console'}`)
    })
    const base = { reduzirMovimento: opcoes.reduzirMovimento, nome: opcoes.nome, semente: SEMENTE }
    const subtitulo = [`${plano.quadros} quadros`, `${virgula(plano.duracaoS, 2)} s`, opcoes.reduzirMovimento ? 'movimento reduzido' : null, opcoes.nome === undefined ? null : `nome: "${opcoes.nome}"`, 'tempo da cena embaixo de cada quadro'].filter(Boolean).join(' · ')
    const folha = { titulo: `${cena.tipo}/${cena.id} · ${plano.largura}x${plano.altura} · ${plano.fps} fps`, subtitulo, vagas: Math.min(QUADROS_NA_FOLHA, plano.quadros) }
    const preparo = await pagina.evaluate((o) => window.__gravador.preparar(o), { ...base, largura: plano.largura, altura: plano.altura, permitirSoftware: opcoes.permitirSoftware, folha }).catch((e) => {
      throw comErros(e)
    })
    if (preparo.software) console.log(`AVISO: gravando com WebGL POR SOFTWARE (${preparo.gpu}), como pedido em --permitir-software`)
    console.log(`navegador ${canal} ${navegador.version()} · GPU: ${preparo.gpu}`)

    let som = null
    if (!opcoes.semSom && preparo.temSom) {
      console.log('renderizando o som offline...')
      const r = await pagina.evaluate((o) => window.__gravador.som(o), { ...base, duracaoS: plano.duracaoS }).catch((e) => {
        throw comErros(e)
      })
      som = salvarSom(r, pastas.wav)
    }

    const vagas = vagasDaFolha(plano.quadros)
    const renderMs = []
    const capturaMs = []
    let fadeInvalido = 0
    const passoDoAviso = Math.max(1, Math.round(plano.quadros / 10))
    for (let i = 0; i < plano.quadros; i++) {
      const r = await pagina.evaluate((p) => window.__gravador.quadro(p), { t: i / plano.fps, indice: i, vaga: vagas.get(i) }).catch((e) => {
        throw comErros(e, `quadro ${i} (t = ${virgula(i / plano.fps, 3)} s): `)
      })
      fs.writeFileSync(path.join(pastas.quadros, `${String(i).padStart(plano.digitos, '0')}.png`), Buffer.from(r.png, 'base64'))
      renderMs.push(r.renderMs)
      capturaMs.push(r.capturaMs)
      if (!r.fadeValido) fadeInvalido++
      if ((i + 1) % passoDoAviso === 0 || i + 1 === plano.quadros) console.log(`  quadro ${i + 1}/${plano.quadros}`)
    }
    fs.writeFileSync(pastas.folha, Buffer.from(await pagina.evaluate(() => window.__gravador.folhaPng()), 'base64'))
    if (errosDaPagina.length) console.log(`avisos do navegador: ${errosDaPagina.join(' | ')}`)
    return { navegador: `${canal} ${navegador.version()}`, gpu: preparo.gpu, software: preparo.software, temSom: preparo.temSom, som, renderMs, capturaMs, fadeInvalido }
  } finally {
    await navegador.close()
  }
}

// --- Montagem do vídeo e do GIF ----------------------------------------------

function montarMp4(plano, pastas, comSom, destino) {
  const args = ['-hide_banner', '-loglevel', 'error', '-y', '-framerate', String(plano.fps), '-start_number', '0', '-i', path.join(pastas.quadros, `%0${plano.digitos}d.png`)]
  if (comSom) args.push('-i', pastas.wav)
  args.push('-map', '0:v:0')
  if (comSom) args.push('-map', '1:a:0')
  // RGB -> YUV pela matriz BT.709 e marcado como tal: sem isso o swscale usa a
  // BT.601 e o player desbota/esverdeia as cores. As marcas vão no próprio
  // quadro (setparams): no ffmpeg 8, -color_primaries/-color_trc na saída
  // saíam "unknown" no ffprobe (medido em 04/11/2026).
  args.push('-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv')
  args.push('-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(plano.fps))
  if (comSom) args.push('-c:a', 'aac', '-b:a', '192k')
  args.push('-movflags', '+faststart', destino)
  rodar('ffmpeg', args)
}

/**
 * Os quadros do GIF a 30 fps. Com loop no .json, só [loopInicioS,
 * loopInicioS + loopPeriodoS): o último quadro emenda no primeiro sem tranco.
 */
function planejarGif(plano, loop, avisos) {
  const fps = Math.min(GIF_FPS, plano.fps)
  let inicioS = 0
  let fimS = plano.duracaoS
  let trecho = 'cena inteira'
  if (loop) {
    const fimDoLoop = loop.inicioS + loop.periodoS
    if (fimDoLoop <= plano.duracaoS + 1e-9) {
      inicioS = loop.inicioS
      fimS = fimDoLoop
      trecho = 'um período do loop'
      const passos = loop.periodoS * fps
      if (Math.abs(passos - Math.round(passos)) > 1e-6) avisos.push(`loopPeriodoS x ${fps} = ${virgula(passos, 2)} não é inteiro: a emenda do GIF pode dar um tranco de até meio quadro`)
    } else avisos.push(`a gravação (${virgula(plano.duracaoS, 2)} s) não cobre o loop até ${virgula(fimDoLoop, 2)} s: o GIF leva a cena inteira`)
  }
  const indices = []
  for (let k = 0; inicioS + k / fps < fimS - 1e-9; k++) indices.push(Math.min(plano.quadros - 1, Math.round((inicioS + k / fps) * plano.fps)))
  return { fps, inicioS, fimS, trecho, indices, largura: Math.min(GIF_LARGURA, plano.largura) }
}

/** Cópia (ou link) dos quadros escolhidos com nome curto: a lista inteira cabe na linha de comando do Windows. */
function separarQuadrosDoGif(gif, plano, pastas, temporaria) {
  return gif.indices.map((i, k) => {
    const origem = path.join(pastas.quadros, `${String(i).padStart(plano.digitos, '0')}.png`)
    const nome = `g${String(k).padStart(5, '0')}.png`
    try {
      fs.linkSync(origem, path.join(temporaria, nome))
    } catch {
      fs.copyFileSync(origem, path.join(temporaria, nome))
    }
    return nome
  })
}

function montarGif(gif, gifski, plano, pastas, destino) {
  const temporaria = fs.mkdtempSync(path.join(os.tmpdir(), 'gravar-cena-gif-'))
  try {
    const nomes = separarQuadrosDoGif(gif, plano, pastas, temporaria)
    if (gifski.exe) {
      rodar(gifski.exe, ['--quiet', '--fps', String(gif.fps), '--width', String(gif.largura), '-o', destino, ...nomes], { cwd: temporaria })
      return `gifski (${gifski.versao})`
    }
    const filtro = `scale=${gif.largura}:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=sierra2_4a`
    rodar('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-framerate', String(gif.fps), '-i', path.join(temporaria, 'g%05d.png'), '-vf', filtro, '-loop', '0', destino])
    return 'ffmpeg (palettegen/paletteuse), sem o gifski de linha de comando'
  } finally {
    fs.rmSync(temporaria, { recursive: true, force: true })
  }
}

// --- Principal --------------------------------------------------------------

function mostrarUso() {
  console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^'use strict'\r?\n\/\*\*\r?\n?/, '').replace(/^ \* ?/gm, ''))
}

async function main() {
  const argv = process.argv.slice(2)
  const opcoes = lerArgumentos(argv)
  if (!opcoes) {
    mostrarUso()
    return argv.includes('-h') || argv.includes('--help') ? 0 : 2
  }
  const cena = resolverAlvo(opcoes.alvo)
  const plano = planejar(opcoes, cena)
  const ffmpeg = conferirFfmpeg()
  const gifski = acharGifski()
  const avisos = []
  if (!gifski.exe) avisos.push(`gifski de linha de comando não encontrado (${gifski.recusados.join('; ') || 'nada no PATH nem em C:/Program Files/gifski'}): o GIF sai pelo ffmpeg, com paleta pior. Instale o CLI do gifski (zip em github.com/ImageOptim/gifski/releases, ou "cargo install gifski") e deixe no PATH.`)
  for (const a of avisos) console.log(`AVISO: ${a}`)

  const saida = opcoes.saida ?? path.join(SAIDA_PADRAO, cena.id)
  const pastas = {
    quadros: path.join(saida, 'quadros'),
    wav: path.join(saida, `${cena.id}.wav`),
    mp4: path.join(saida, `${cena.id}.mp4`),
    gif: path.join(saida, `${cena.id}.gif`),
    folha: path.join(saida, 'folha-de-contato.png'),
    medidas: path.join(saida, 'medidas.json'),
    pagina: fs.mkdtempSync(path.join(os.tmpdir(), 'gravar-cena-pagina-')),
  }
  fs.mkdirSync(pastas.quadros, { recursive: true })
  limparQuadrosAntigos(pastas.quadros)
  fs.rmSync(pastas.wav, { force: true }) // um .wav de gravação anterior não pode passar por desta

  console.log(`gravar-cena: ${cena.tipo}/${cena.id} · ${plano.largura}x${plano.altura} · ${plano.fps} fps · ${plano.quadros} quadros (${virgula(plano.duracaoS, 2)} s)${opcoes.reduzirMovimento ? ' · movimento reduzido' : ''}`)
  let gravacao
  try {
    const versaoEsbuild = empacotarPagina(cena, pastas.pagina)
    console.log(`página empacotada (esbuild ${versaoEsbuild})`)
    gravacao = await gravarNoNavegador(cena, opcoes, plano, pastas)
  } finally {
    fs.rmSync(pastas.pagina, { recursive: true, force: true })
  }

  console.log('montando o MP4...')
  montarMp4(plano, pastas, gravacao.som !== null, pastas.mp4)
  const gif = planejarGif(plano, cena.loop, avisos)
  console.log(`montando o GIF (${gif.indices.length} quadros, ${gif.trecho})...`)
  const ferramentaDoGif = montarGif(gif, gifski, plano, pastas, pastas.gif)

  const motivoSemSom = opcoes.semSom ? '--sem-som' : gravacao.temSom ? null : 'a cena não tem criarSom'
  const medidas = {
    id: cena.id,
    tipo: cena.tipo,
    fonte: relativo(cena.fonte),
    geradoEm: new Date().toISOString(),
    opcoes: { fps: plano.fps, largura: plano.largura, altura: plano.altura, reduzirMovimento: opcoes.reduzirMovimento, nome: opcoes.nome ?? null, semente: SEMENTE },
    quadros: plano.quadros,
    duracaoS: arred(plano.duracaoS, 4),
    duracaoNaturalS: cena.duracaoNaturalS,
    loop: cena.loop,
    navegador: gravacao.navegador,
    gpu: gravacao.gpu,
    webglPorSoftware: gravacao.software,
    renderPorQuadroMs: { p50: arred(percentil(gravacao.renderMs, 50), 2), p95: arred(percentil(gravacao.renderMs, 95), 2), max: arred(Math.max(...gravacao.renderMs), 2) },
    capturaPngPorQuadroMs: { p50: arred(percentil(gravacao.capturaMs, 50), 2), p95: arred(percentil(gravacao.capturaMs, 95), 2) },
    quadrosComFadeInvalido: gravacao.fadeInvalido,
    som: gravacao.som ?? { semSom: true, motivo: motivoSemSom },
    gif: { ferramenta: ferramentaDoGif, fps: gif.fps, largura: gif.largura, quadros: gif.indices.length, trecho: gif.trecho, inicioS: arred(gif.inicioS, 4), fimS: arred(gif.fimS, 4) },
    ferramentas: { ffmpeg, gifski: gifski.versao },
    avisos,
  }
  fs.writeFileSync(pastas.medidas, `${JSON.stringify(medidas, null, 2)}\n`)

  const r = medidas.renderPorQuadroMs
  console.log(`\nrender por quadro: p50 ${virgula(r.p50, 1)} ms · p95 ${virgula(r.p95, 1)} ms · máx ${virgula(r.max, 1)} ms`)
  if (gravacao.som) {
    const { picoDbfs, houveCorte, amostrasCortadas } = gravacao.som
    console.log(`som: ${picoDbfs === null ? 'silêncio total' : `pico ${virgula(picoDbfs, 1)} dBFS`} · ${houveCorte ? `${amostrasCortadas} amostras CORTADAS` : 'sem corte'}`)
  }
  else console.log(`som: nenhum (${motivoSemSom})`)
  if (gravacao.fadeInvalido) console.log(`AVISO: ${gravacao.fadeInvalido} quadros com fade inválido (não numérico); a cortina ficou como estava, como no app`)
  for (const a of avisos) console.log(`AVISO: ${a}`)
  console.log(`\nsaída em ${barra(saida)}:`)
  for (const arquivo of [pastas.mp4, pastas.gif, gravacao.som ? pastas.wav : null, pastas.folha, pastas.medidas].filter(Boolean)) console.log(`  ${path.basename(arquivo).padEnd(24)} ${megas(arquivo)}`)
  console.log(`  quadros/                 ${plano.quadros} PNGs`)
  return 0
}

main().then(
  (codigo) => process.exit(codigo),
  (erro) => {
    console.error(`gravar-cena: ${erro.message}`)
    process.exit(1)
  },
)
