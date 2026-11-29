/// <reference types="vite/client" />
import type * as Three from 'three'
import type { CenaTransicao, CriarCena, KitDeSom, OpcoesDaCena, ThreeModule } from '../../transicoes/tipos'
import { easeInOutSine, easeOutCubic, span } from '../../transicoes/curvas'
import urlDoVideo from './mascara-em-chamas/video.webm'
import urlDoSom from './mascara-em-chamas/som.webm'

/**
 * Máscara em chamas (pedido de 27/11/2026: "faz uma animação dessa máscara
 * pegando fogo, é para uma iniciação de batalha"; rascunho aprovado em
 * `docs/design/mascara-baldwin-fogo/`). A máscara de Balduíno IV sai do
 * preto, os olhos viram brasa, o fogo pega atrás e na borda (1,45 s), cresce,
 * e no clímax (3,5 s) a parede de fogo sobe com clarão e rajada de faíscas.
 *
 * A cena saiu do Blender (simulação de fogo), então aqui ela é um VÍDEO, no
 * formato da `armaduras-despertam`: WebM VP9 1280x720 a 30 fps, 4,2 s, mudo,
 * que o Vite do script do pacote embute em base64 no módulo. O vídeo já abre
 * do preto sozinho (véu até 0,45 s); depois do último quadro a cortina do
 * motor fecha em 0,3 s. Os créditos CC BY 4.0 do modelo ficam num canto
 * (exigência da licença; `mascara-em-chamas/CREDITOS.md`).
 *
 * O som aprovado vem à parte, como no `transicao/portao-de-madeira`
 * (`som.webm`, Opus da `som.wav` aprovada, 4,5 s = vídeo + cortina), e toca
 * no `criarSom`, pelo volume e pelo mudo do motor, preso ao mesmo relógio da
 * imagem. A abertura sempre toca na duração natural (`tocarAberturaDeBatalha`),
 * então o som anda no ritmo 1 e só recomeça quando se afasta do `t` do motor
 * (quem entra atrasado pela largada combinada, aba que voltou).
 *
 * Movimento reduzido: o último quadro parado (a máscara ardendo), a cortina
 * abrindo e fechando, e o som inteiro. O `nome` da batalha é ignorado (o vídeo
 * não tem onde pôr texto, e o app não desenha um).
 */

/** Os créditos exigidos pela CC BY 4.0 (também em mascara-em-chamas/CREDITOS.md). */
export const CREDITOS_DA_ABERTURA: readonly string[] = [
  'Modelo 3D sob CC BY 4.0: “Baldwin IV’s mask”, de ibuki123 (sketchfab.com).',
  'Modificado: cor escurecida e brasa; fogo, luz e som feitos por script.',
]

const DURACAO_DO_VIDEO_S = 4.2
const QUADROS_POR_SEGUNDO = 30
/** O instante do último quadro (o vídeo termina em 4,2 s, e ele começa em 4,2 - 1/30). */
const ULTIMO_QUADRO_S = DURACAO_DO_VIDEO_S - 1 / QUADROS_POR_SEGUNDO
const PROPORCAO_DO_VIDEO = 1280 / 720
/** Só reposiciona o vídeo quando ele se afasta mais que isto do relógio do motor: seek em VP9 engasga. */
const TOLERANCIA_DE_SINCRONIA_S = 0.2
/** A cortina fecha depois do vídeo; a duração natural no .json é o vídeo mais isto. */
const CORTINA_FECHA_S = 0.3
/** O som cobre o vídeo e a cortina (a `som.wav` aprovada tem 4,5 s). */
const DURACAO_DO_SOM_S = DURACAO_DO_VIDEO_S + CORTINA_FECHA_S
/** Movimento reduzido: a cortina abre sobre o quadro parado. */
const CORTINA_ABRE_REDUZIDO_S = 0.3
/** Os créditos entram quando o véu preto do vídeo já abriu (0,45 s). */
const CREDITOS_ENTRAM = { inicio: 0.45, fim: 0.85 }
const CREDITOS_OPACIDADE = 0.85

/** O som só recomeça quando se afasta mais que isto da imagem (≈ 2 quadros e meio). */
const TOLERANCIA_DO_SOM_S = 0.08
/** Depois de (re)começar, o relógio do áudio tem este tanto para assentar antes de a deriva valer. */
const CARENCIA_DO_SOM_S = 0.3
/** Rampa curta de entrada e saída de cada trecho de som: corte seco estala. */
const RAMPA_DO_SOM_S = 0.01

const FOV = 40
const DISTANCIA = 1
/** Altura do bloco de créditos (2 linhas) em fração da altura da tela, e o recuo da borda. */
const CREDITOS_ALTURA = 0.05
const CREDITOS_MARGEM = 0.025
/** O bloco nunca passa desta fração da largura: o botão "Pular" mora no canto direito. */
const CREDITOS_LARGURA_MAX = 0.62
const CREDITOS_FONTE_PX = 30
const CREDITOS_LINHA_PX = 40
const CREDITOS_FOLGA_PX = 8

/** `data:...;base64,...` (o que o build do pacote entrega) vira bytes; outra URL (dev) devolve `null`. */
function bytesDoDataUrl(url: string): Uint8Array<ArrayBuffer> | null {
  const marca = ';base64,'
  const onde = url.startsWith('data:') ? url.indexOf(marca) : -1
  if (onde < 0) return null
  const binario = atob(url.slice(onde + marca.length))
  const bytes = new Uint8Array(binario.length)
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
  return bytes
}

/** Os bytes do som: embutidos no pacote ou, no dev, baixados do servidor do Vite. */
async function bytesDoSom(): Promise<ArrayBuffer> {
  const embutidos = bytesDoDataUrl(urlDoSom)
  if (embutidos) return embutidos.buffer
  const resposta = await fetch(urlDoSom)
  if (!resposta.ok) throw new Error(`o som da máscara não baixou (${resposta.status})`)
  return resposta.arrayBuffer()
}

/** Resolve no próximo `evento` do vídeo; rejeita se ele der erro antes. */
function esperarVideo(video: HTMLVideoElement, evento: 'loadeddata' | 'seeked'): Promise<void> {
  return new Promise((resolver, rejeitar) => {
    const chegou = (): void => {
      video.removeEventListener('error', falhou)
      resolver()
    }
    const falhou = (): void => {
      video.removeEventListener(evento, chegou)
      rejeitar(new Error('o vídeo da máscara não decodificou'))
    }
    video.addEventListener(evento, chegou, { once: true })
    video.addEventListener('error', falhou, { once: true })
  })
}

function desenharCreditos(THREE: ThreeModule): { textura: Three.CanvasTexture; proporcao: number } {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const fonte = `400 ${CREDITOS_FONTE_PX}px system-ui, "Segoe UI", Roboto, sans-serif`
  let largura = 1
  if (ctx) {
    ctx.font = fonte
    largura = Math.max(...CREDITOS_DA_ABERTURA.map((linha) => ctx.measureText(linha).width))
  }
  canvas.width = Math.ceil(largura) + CREDITOS_FOLGA_PX * 2
  canvas.height = CREDITOS_LINHA_PX * CREDITOS_DA_ABERTURA.length + CREDITOS_FOLGA_PX * 2
  if (ctx) {
    // Trocar o tamanho do canvas apaga o estado do contexto: a fonte vem de novo.
    ctx.font = fonte
    ctx.textBaseline = 'top'
    ctx.fillStyle = '#c9c0b4'
    ctx.shadowColor = 'rgba(0, 0, 0, 0.75)'
    ctx.shadowBlur = 6
    CREDITOS_DA_ABERTURA.forEach((linha, i) => ctx.fillText(linha, CREDITOS_FOLGA_PX, CREDITOS_FOLGA_PX + i * CREDITOS_LINHA_PX + 4))
  }
  const textura = new THREE.CanvasTexture(canvas)
  textura.colorSpace = THREE.SRGBColorSpace
  return { textura, proporcao: canvas.width / canvas.height }
}

/** Cortina: 0 = cena à vista, 1 = preto. Fecha depois do vídeo; no reduzido também abre. */
function cortina(t: number, reduzir: boolean): number {
  const fecha = easeInOutSine(span(t, DURACAO_DO_VIDEO_S, DURACAO_DO_VIDEO_S + CORTINA_FECHA_S))
  if (!reduzir) return fecha
  return Math.max(1 - easeOutCubic(span(t, 0, CORTINA_ABRE_REDUZIDO_S)), fecha)
}

/** O som aprovado preso ao `t` do motor, pelo `destino` do kit (volume e mudo do motor). */
function criarSomDaMascara(kit: KitDeSom) {
  let buffer: AudioBuffer | null = null
  void bytesDoSom()
    .then((bytes) => kit.ctx.decodeAudioData(bytes))
    .then((decodificado) => {
      buffer = decodificado
    })
    // Navegador que não decodifica Opus em WebM (ou contexto já fechado): a abertura segue muda.
    .catch(() => undefined)

  /** O trecho tocando: de onde (`offsetS`, em tempo da cena) e quando (`inicioCtx`) ele partiu. */
  let tocando: { fonte: AudioBufferSourceNode; ganho: GainNode; inicioCtx: number; offsetS: number } | null = null

  function parar(): void {
    if (tocando === null) return
    const agora = kit.ctx.currentTime
    const ganho = tocando.ganho.gain
    // A rampa de entrada pode não ter acabado: sai do valor de agora, sem o resto dela.
    ganho.cancelScheduledValues(agora)
    ganho.setValueAtTime(ganho.value, agora)
    ganho.linearRampToValueAtTime(0, agora + RAMPA_DO_SOM_S)
    tocando.fonte.stop(agora + RAMPA_DO_SOM_S * 2)
    tocando = null
  }

  function tocarDe(t: number, som: AudioBuffer): void {
    const agora = kit.ctx.currentTime
    const ganho = kit.ctx.createGain()
    ganho.gain.setValueAtTime(0, agora)
    ganho.gain.linearRampToValueAtTime(1, agora + RAMPA_DO_SOM_S)
    ganho.connect(kit.destino)
    const fonte = kit.ctx.createBufferSource()
    fonte.buffer = som
    fonte.connect(ganho)
    fonte.addEventListener('ended', () => ganho.disconnect(), { once: true })
    fonte.start(agora, t)
    tocando = { fonte, ganho, inicioCtx: agora, offsetS: t }
  }

  return {
    atualizar(t: number) {
      // Contexto ainda suspenso (sem gesto): o relógio dele não anda, e recomeçar a cada quadro só empilharia nós.
      if (buffer === null || kit.ctx.state !== 'running') return
      if (t < 0 || t >= DURACAO_DO_SOM_S) {
        parar()
        return
      }
      if (tocando !== null) {
        const decorrido = kit.ctx.currentTime - tocando.inicioCtx
        const posicao = tocando.offsetS + decorrido
        if (decorrido < CARENCIA_DO_SOM_S || Math.abs(posicao - t) <= TOLERANCIA_DO_SOM_S) return
        parar()
      }
      tocarDe(t, buffer)
    },
    reiniciar: parar,
  }
}

function criar(THREE: ThreeModule, opcoes: OpcoesDaCena): CenaTransicao {
  const reduzir = opcoes.reduzirMovimento

  const bytesDoVideo = bytesDoDataUrl(urlDoVideo)
  const urlLocal = bytesDoVideo ? URL.createObjectURL(new Blob([bytesDoVideo], { type: 'video/webm' })) : null
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  video.src = urlLocal ?? urlDoVideo
  video.load()

  const pronta = (async () => {
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) await esperarVideo(video, 'loadeddata')
    if (!reduzir) return
    // O reduzido não toca o vídeo: fica parado no último quadro, a máscara ardendo.
    const chegou = esperarVideo(video, 'seeked')
    video.currentTime = ULTIMO_QUADRO_S
    await chegou
  })()
  // Quem não espera a `pronta` (pré-compilação) não deixa rejeição solta; o motor ainda recebe a original.
  void pronta.catch(() => undefined)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x000000)
  const camera = new THREE.PerspectiveCamera(FOV, PROPORCAO_DO_VIDEO, 0.1, 10)
  const meiaAltura = DISTANCIA * Math.tan(THREE.MathUtils.degToRad(FOV / 2))

  const texturaDoVideo = new THREE.VideoTexture(video)
  texturaDoVideo.colorSpace = THREE.SRGBColorSpace
  const plano = new THREE.PlaneGeometry(1, 1)
  const materialDoVideo = new THREE.MeshBasicMaterial({ map: texturaDoVideo, toneMapped: false, depthTest: false, depthWrite: false })
  const tela = new THREE.Mesh(plano, materialDoVideo)
  tela.position.z = -DISTANCIA
  scene.add(tela)

  const creditos = desenharCreditos(THREE)
  const materialDosCreditos = new THREE.MeshBasicMaterial({
    map: creditos.textura,
    transparent: true,
    opacity: 0,
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
  })
  const placaDosCreditos = new THREE.Mesh(plano, materialDosCreditos)
  placaDosCreditos.renderOrder = 1
  placaDosCreditos.position.z = -DISTANCIA
  scene.add(placaDosCreditos)

  function sincronizar(t: number): void {
    if (reduzir || video.readyState < HTMLMediaElement.HAVE_METADATA) return
    if (t <= 0) {
      // O quadro escondido do motor (antes do relógio) não pode largar o vídeo adiantado.
      if (!video.paused) video.pause()
      if (video.currentTime !== 0 && !video.seeking) video.currentTime = 0
      return
    }
    const alvo = Math.min(t, ULTIMO_QUADRO_S)
    if (Math.abs(video.currentTime - alvo) > TOLERANCIA_DE_SINCRONIA_S && !video.seeking) video.currentTime = alvo
    if (t >= ULTIMO_QUADRO_S) {
      if (!video.paused) video.pause()
      return
    }
    if (video.paused) void video.play().catch(() => undefined)
  }

  /**
   * A VideoTexture sobe o quadro pelo `requestVideoFrameCallback`, que pode não
   * disparar para vídeo fora do DOM (caso deste); então o quadro novo sobe aqui
   * também, só quando o tempo do vídeo mudou e ele não está no meio de um seek.
   */
  let tempoEnviado = -1
  function subirQuadro(): void {
    if (video.seeking || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.currentTime === tempoEnviado) return
    tempoEnviado = video.currentTime
    texturaDoVideo.needsUpdate = true
  }

  function atualizar(t: number) {
    sincronizar(t)
    subirQuadro()
    materialDosCreditos.opacity = CREDITOS_OPACIDADE * easeOutCubic(span(t, CREDITOS_ENTRAM.inicio, CREDITOS_ENTRAM.fim))
    return { fade: cortina(t, reduzir) }
  }

  function ajustarTela(aspecto: number) {
    const proporcao = Math.max(0.2, aspecto)
    camera.aspect = proporcao
    camera.updateProjectionMatrix()
    const altura = meiaAltura * 2
    const largura = altura * proporcao
    // Cobre a tela: o lado que sobra é cortado igual dos dois lados.
    if (proporcao > PROPORCAO_DO_VIDEO) tela.scale.set(largura, largura / PROPORCAO_DO_VIDEO, 1)
    else tela.scale.set(altura * PROPORCAO_DO_VIDEO, altura, 1)

    const margem = altura * CREDITOS_MARGEM
    const larguraDosCreditos = Math.min(altura * CREDITOS_ALTURA * creditos.proporcao, largura * CREDITOS_LARGURA_MAX)
    const alturaDosCreditos = larguraDosCreditos / creditos.proporcao
    placaDosCreditos.scale.set(larguraDosCreditos, alturaDosCreditos, 1)
    placaDosCreditos.position.x = -largura / 2 + margem + larguraDosCreditos / 2
    placaDosCreditos.position.y = -altura / 2 + margem + alturaDosCreditos / 2
  }

  function descartar() {
    video.pause()
    video.removeAttribute('src')
    video.load()
    if (urlLocal) URL.revokeObjectURL(urlLocal)
    texturaDoVideo.dispose()
    creditos.textura.dispose()
    plano.dispose()
    materialDoVideo.dispose()
    materialDosCreditos.dispose()
  }

  ajustarTela(PROPORCAO_DO_VIDEO)
  atualizar(0)

  return { scene, camera, atualizar, ajustarTela, criarSom: criarSomDaMascara, pronta, descartar }
}

const criarCena: CriarCena = criar
export default criarCena
