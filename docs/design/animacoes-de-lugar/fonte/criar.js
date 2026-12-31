// O CONTRATO: criar(canvas, imagem, opções) devolve { atualizar(tS), ajustarTela(w, h), descartar() }, igual aos estilos que o programa já carrega.
// A mais: `pronto`, uma promessa (a placa compila ao lado, sem travar), e `duracaoS`, porque a versão curta e a calma têm duração própria.
import { LADO, pixelsSemImagem, planosDaImagem, quadroDeSorteio } from './conta/planos.js'
import { encenar } from './conta/encenar.js'
import { corDe, prende, suave } from './conta/curvas.js'
import { ESTILOS } from './estilos/indice.js'
import { escreverLetra, fonteDaLetra } from './pintura/letra.js'
import { motorDe, respiro } from './motor.js'
import { tocarLugar } from './som/tocar.js'

const COMUNS_DE_TEXTURA = { uImg: 'foto', uPlanos: 'planos', uBorrada: 'borrada', uRuido: 'ruido', uBranco: 'branco' }
const LADO_MAIOR_DA_FOTO = 2400
const INSTANTES_DE_AQUECER = [0.04, 0.2, 0.36, 0.5, 0.62, 0.78, 1]
/** Um salto maior que isto no relógio é um pulo: o som sai de cena. */
const PULO_S = 0.4

const telinha = (w, h) => { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
const tamanhoDa = (img) => [img.naturalWidth || img.videoWidth || img.width, img.naturalHeight || img.videoHeight || img.height]

const planosJaFeitos = new WeakMap()
function planosDe(imagem, cor) {
  if (!imagem) return planosDaImagem(pixelsSemImagem(cor))
  if (!planosJaFeitos.has(imagem)) {
    const c = telinha(LADO, LADO).getContext('2d', { willReadFrequently: true })
    c.drawImage(imagem, 0, 0, LADO, LADO)
    planosJaFeitos.set(imagem, planosDaImagem(c.getImageData(0, 0, LADO, LADO).data))
  }
  return planosJaFeitos.get(imagem)
}
function fotoParaAPlaca(imagem) {
  const [w, h] = tamanhoDa(imagem)
  const k = LADO_MAIOR_DA_FOTO / Math.max(w, h)
  if (k >= 1) return imagem
  const c = telinha(Math.round(w * k), Math.round(h * k))
  c.getContext('2d').drawImage(imagem, 0, 0, c.width, c.height)
  return c
}

export function criarLugar(estilo, canvas, imagem, opcoes = {}) {
  const motor = motorDe(canvas)
  if (!motor) return passagemSimples(estilo, canvas, imagem, opcoes)
  motor.segura()
  const proporcao = imagem ? tamanhoDa(imagem)[0] / tamanhoDa(imagem)[1] : null
  let texturas = {}
  let cena = null
  let vez = 0
  let vivo = true
  let pintavel = false
  let ultimo = null
  let som = null

  const apagarTudo = () => { for (const t of Object.values(texturas)) motor.apagar(t); texturas = {} }
  const pintar = (passos, comuns, em) => motor.pintar(passos, { comuns, comunsDeTextura: COMUNS_DE_TEXTURA, texturas, tela: [canvas.width, canvas.height], em })

  /** Um pedaço por quadro: a foto, os planos, a letra, cada material assado, e por fim cada programa usado uma vez fora da tela. */
  async function montar() {
    const minha = ++vez
    const vale = () => vivo && minha === vez
    pintavel = false
    apagarTudo()
    const cor = corDe(opcoes.cor ?? estilo.info.cor)
    const plano = planosDe(imagem, cor)
    const nova = encenar(estilo, { W: canvas.width, H: canvas.height, proporcao, tons: plano, opcoes })
    const ensaio = INSTANTES_DE_AQUECER.map((u) => nova.quadro(u * nova.duracaoS))
    const tarefas = [
      () => { texturas.foto = imagem ? motor.textura({ fonte: fotoParaAPlaca(imagem), mip: true, espelha: true }) : motor.textura({ w: LADO, h: LADO, dados: new Uint8Array(pixelsSemImagem(cor)), espelha: true }) },
      () => { texturas.planos = motor.textura({ w: LADO, h: LADO, dados: plano.planos, espelha: true }); texturas.borrada = motor.textura({ w: LADO, h: LADO, dados: plano.borrada, espelha: true }); texturas.branco = motor.textura({ w: 256, h: 256, dados: quadroDeSorteio() }) },
      () => { for (const [id, a] of Object.entries(nova.alvos)) texturas[id] = motor.textura(a) },
      ...(nova.letra ? [() => { texturas.letra = motor.textura({ w: nova.letra.w, h: nova.letra.h, dados: escreverLetra(nova.letra, telinha), mip: true }) }] : []),
      ...nova.assados.map((passo) => () => pintar([passo], nova.comuns)),
      () => { texturas.ensaio = motor.textura({ w: 64, h: 36 }) },
      ...ensaio.map((q) => () => pintar(q.passos, q.comuns, texturas.ensaio)),
    ]
    await fonteDaLetra(nova.letra)
    if (vale()) await motor.preparar([...nova.assados, ...ensaio.flatMap((q) => q.passos)], vale)
    for (const tarefa of tarefas) { if (!vale()) return; tarefa(); await respiro() }
    if (!vale()) return
    cena = nova
    pintavel = true
    if (ultimo !== null) desenhar(ultimo)
  }
  function desenhar(tS) {
    const q = cena.quadro(tS)
    pintar(q.passos, q.comuns)
  }
  const voltou = () => { apagarTudo(); lugar.pronto = montar() }
  canvas.addEventListener?.('webglcontextrestored', voltou)

  const lugar = {
    duracaoS: encenar(estilo, { W: 160, H: 90, proporcao, tons: TONS_NEUTROS, opcoes }).duracaoS,
    pronto: null,
    atualizar(tS) {
      if (!vivo) return
      if (pintavel && opcoes.volume > 0 && !som && tS < PULO_S && (ultimo === null || tS < ultimo || ultimo === 0)) som = tocarLugar(estilo, { ...opcoes, duracaoS: lugar.duracaoS, desde: tS })
      else if (som && (tS - ultimo > PULO_S || tS < ultimo)) { som.calar(); som = null }
      ultimo = tS
      if (pintavel) desenhar(tS)
    },
    ajustarTela(w, h) {
      if (!vivo || (canvas.width === Math.round(w) && canvas.height === Math.round(h))) return lugar.pronto
      canvas.width = Math.round(w)
      canvas.height = Math.round(h)
      lugar.pronto = montar()
      return lugar.pronto
    },
    descartar() {
      if (!vivo) return
      vivo = false
      canvas.removeEventListener?.('webglcontextrestored', voltou)
      som?.calar()
      apagarTudo()
      motor.solta()
    },
  }
  lugar.pronto = montar()
  return lugar
}
const TONS_NEUTROS = { sombra: [0.1, 0.1, 0.1], luz: [0.8, 0.8, 0.8], vivo: [0.6, 0.5, 0.4], brilho: 0.5 }

/** Sem placa de vídeo: a imagem sai da sombra e o nome acende. Simples, mas conta o lugar. */
function passagemSimples(estilo, canvas, imagem, opcoes) {
  const c = canvas.getContext('2d')
  const proporcao = imagem ? tamanhoDa(imagem)[0] / tamanhoDa(imagem)[1] : null
  const calma = { ...opcoes, reduzirMovimento: true }
  let ultimo = 0
  const lugar = {
    duracaoS: 2.2, pronto: Promise.resolve(),
    atualizar(tS) {
      ultimo = tS
      const { k } = encenar(estilo, { W: canvas.width, H: canvas.height, proporcao, tons: TONS_NEUTROS, opcoes: calma })
      const u = suave(prende(tS / lugar.duracaoS))
      c.fillStyle = '#100c08'
      c.fillRect(0, 0, k.W, k.H)
      c.globalAlpha = u
      if (imagem) c.drawImage(imagem, ...k.I)
      if (k.L) { c.fillStyle = '#efe3c6'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `400 ${k.L[3] * 0.42}px Constantia, Georgia, serif`; c.fillText(opcoes.nome, k.L[0] + k.L[2] / 2, k.L[1] + k.L[3] * 0.4, k.L[2]); c.font = `400 ${k.L[3] * 0.16}px Constantia, Georgia, serif`; c.fillText(opcoes.linha ?? '', k.L[0] + k.L[2] / 2, k.L[1] + k.L[3] * 0.8, k.L[2]) }
      c.globalAlpha = 1
    },
    ajustarTela(w, h) { canvas.width = Math.round(w); canvas.height = Math.round(h); lugar.atualizar(ultimo) },
    descartar() { c.clearRect(0, 0, canvas.width, canvas.height) },
  }
  return lugar
}

/** Os catorze no formato que o programa carrega. */
export const ESTILOS_DO_PROGRAMA = ESTILOS.map((e) => ({ id: e.info.id, nome: e.info.nome, duracaoNaturalS: e.info.duracaoS, quadroDaMiniaturaS: Number((e.info.forte * e.info.duracaoS).toFixed(2)), criar: (canvas, imagem, opcoes) => criarLugar(e, canvas, imagem, opcoes) }))
