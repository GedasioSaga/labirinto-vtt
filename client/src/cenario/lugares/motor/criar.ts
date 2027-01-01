// UMA ANIMAÇÃO NUMA TELA: monta (`pronto`), pinta o segundo que pedirem (`atualizar`), refaz no tamanho novo (`ajustarTela`) e solta tudo
// (`descartar`). A placa de vídeo compila ao lado: quem espera por `pronto` não vê a primeira imagem atrasar.
import { corDe, prende, suave } from './curvas'
import { encenar } from './encenar'
import { motorDe, respiro, type Textura } from './motor'
import { LADO, pixelsSemImagem, planosDaImagem, quadroDeSorteio, type Planos } from './planos'
import { CALMA_S, type OpcoesDaCena } from '../dados'
import { escreverLetra, folhaDe, fonteDaLetra } from '../pintura/letra'
import { tocarLugar, type SomNoAr } from '../som/tocar'
import type { Encenacao, Estilo, Passo, Valor } from './tipos'

/** A imagem do mestre, já carregada. */
export type FotoDoLugar = HTMLImageElement | HTMLCanvasElement | ImageBitmap

export interface LugarNaTela {
  readonly duracaoS: number
  /** Cumprida quando dá para pintar; troca a cada remontagem. Falha se a placa recusar um desenho. */
  readonly pronto: Promise<void>
  atualizar(tS: number): void
  ajustarTela(w: number, h: number): Promise<void>
  /** O volume mudou com ela no ar. */
  volume(v: number): void
  descartar(): void
}

const COMUNS_DE_TEXTURA: Record<string, string> = { uImg: 'foto', uPlanos: 'planos', uBorrada: 'borrada', uRuido: 'ruido', uBranco: 'branco' }
const LADO_MAIOR_DA_FOTO = 2400
const INSTANTES_DE_AQUECER = [0.04, 0.2, 0.36, 0.5, 0.62, 0.78, 1]
/** Um salto maior que isto no relógio é um pulo: o som sai de cena. */
const PULO_S = 0.4
const TONS_NEUTROS = { sombra: [0.1, 0.1, 0.1], luz: [0.8, 0.8, 0.8], vivo: [0.6, 0.5, 0.4], brilho: 0.5 }

const tamanhoDa = (img: FotoDoLugar): [number, number] => ('naturalWidth' in img && img.naturalWidth > 0 ? [img.naturalWidth, img.naturalHeight] : [img.width, img.height])
const proporcaoDa = (img: FotoDoLugar | null): number | null => {
  if (img === null) return null
  const [w, h] = tamanhoDa(img)
  return w > 0 && h > 0 ? w / h : null
}

/** A profundidade de uma imagem é a mesma em todas as animações: a conta fica guardada enquanto a imagem viver. */
const planosJaFeitos = new WeakMap<FotoDoLugar, Planos>()
function planosDe(imagem: FotoDoLugar | null, cor: readonly number[]): Planos {
  if (!imagem) return planosDaImagem(pixelsSemImagem(cor))
  const feitos = planosJaFeitos.get(imagem)
  if (feitos !== undefined) return feitos
  const { pincel } = folhaDe(LADO, LADO)
  pincel.drawImage(imagem, 0, 0, LADO, LADO)
  const novos = planosDaImagem(pincel.getImageData(0, 0, LADO, LADO).data)
  planosJaFeitos.set(imagem, novos)
  return novos
}
function fotoParaAPlaca(imagem: FotoDoLugar): TexImageSource {
  const [w, h] = tamanhoDa(imagem)
  const k = LADO_MAIOR_DA_FOTO / Math.max(w, h)
  if (k >= 1) return imagem
  const { tela, pincel } = folhaDe(Math.round(w * k), Math.round(h * k))
  pincel.drawImage(imagem, 0, 0, tela.width, tela.height)
  return tela
}

export function criarLugar(estilo: Estilo, canvas: HTMLCanvasElement, foto: FotoDoLugar | null, opcoes: OpcoesDaCena): LugarNaTela {
  const proporcao = proporcaoDa(foto)
  // Imagem que não abriu (arquivo torto) vale como lugar sem imagem.
  const imagem = proporcao === null ? null : foto
  const motor = motorDe(canvas)
  if (!motor) return passagemSimples(estilo, canvas, imagem, opcoes)
  motor.segura()
  let texturas: Record<string, Textura> = {}
  let cena: Encenacao | null = null
  let vez = 0
  let vivo = true
  let pintavel = false
  let ultimo: number | null = null
  let som: SomNoAr | null = null
  let volume = opcoes.volume

  const apagarTudo = (): void => { for (const t of Object.values(texturas)) motor.apagar(t); texturas = {} }
  const pintar = (passos: readonly Passo[], comuns: Record<string, Valor>, em?: Textura): void => motor.pintar(passos, { comuns, comunsDeTextura: COMUNS_DE_TEXTURA, texturas, tela: [canvas.width, canvas.height], em })

  /** Um pedaço por quadro: a foto, os planos, a letra, cada material assado, e por fim cada desenho usado uma vez fora da tela. */
  async function montar(): Promise<void> {
    if (!motor) return
    const minha = ++vez
    const vale = (): boolean => vivo && minha === vez
    pintavel = false
    apagarTudo()
    const cor = corDe(opcoes.cor ?? estilo.info.cor)
    const plano = planosDe(imagem, cor)
    const nova = encenar(estilo, { W: canvas.width, H: canvas.height, proporcao, tons: plano, opcoes })
    const ensaio = INSTANTES_DE_AQUECER.map((u) => nova.quadro(u * nova.duracaoS))
    const { letra } = nova
    const tarefas: (() => void)[] = [
      () => { texturas.foto = imagem ? motor.textura({ fonte: fotoParaAPlaca(imagem), mip: true, espelha: true }) : motor.textura({ w: LADO, h: LADO, dados: new Uint8Array(pixelsSemImagem(cor)), espelha: true }) },
      () => { texturas.planos = motor.textura({ w: LADO, h: LADO, dados: plano.planos, espelha: true }); texturas.borrada = motor.textura({ w: LADO, h: LADO, dados: plano.borrada, espelha: true }); texturas.branco = motor.textura({ w: 256, h: 256, dados: quadroDeSorteio() }) },
      () => { for (const [id, a] of Object.entries(nova.alvos)) texturas[id] = motor.textura(a) },
      ...(letra ? [() => { texturas.letra = motor.textura({ w: letra.w, h: letra.h, dados: escreverLetra(letra), mip: true }) }] : []),
      ...nova.assados.map((passo) => () => pintar([passo], nova.comuns)),
      () => { texturas.ensaio = motor.textura({ w: 64, h: 36 }) },
      ...ensaio.map((q) => () => pintar(q.passos, q.comuns, texturas.ensaio)),
    ]
    await fonteDaLetra(letra)
    if (vale()) await motor.preparar([...nova.assados, ...ensaio.flatMap((q) => q.passos)], vale)
    for (const tarefa of tarefas) { if (!vale()) return; tarefa(); await respiro() }
    if (!vale()) return
    cena = nova
    pintavel = true
    if (ultimo !== null) desenhar(ultimo)
  }
  function desenhar(tS: number): void {
    if (cena === null) return
    const q = cena.quadro(tS)
    pintar(q.passos, q.comuns)
  }
  const { duracaoS } = encenar(estilo, { W: 160, H: 90, proporcao, tons: TONS_NEUTROS, opcoes })
  let pronto: Promise<void>
  const remontar = (): Promise<void> => { pronto = montar(); return pronto }
  // A placa de vídeo saiu e voltou: as texturas antigas morreram com ela.
  const voltou = (): void => { void remontar().catch(() => undefined) }
  canvas.addEventListener('webglcontextrestored', voltou)
  pronto = montar()

  return {
    duracaoS,
    get pronto() { return pronto },
    atualizar(tS) {
      if (!vivo) return
      if (pintavel && volume > 0 && som === null && tS < PULO_S && (ultimo === null || tS < ultimo || ultimo === 0)) som = tocarLugar(estilo, { ...opcoes, volume, duracaoS }, tS)
      else if (som !== null && ultimo !== null && (tS - ultimo > PULO_S || tS < ultimo)) { som.calar(); som = null }
      ultimo = tS
      if (pintavel) desenhar(tS)
    },
    ajustarTela(w, h) {
      if (!vivo || (canvas.width === Math.round(w) && canvas.height === Math.round(h))) return pronto
      canvas.width = Math.round(w)
      canvas.height = Math.round(h)
      return remontar()
    },
    volume(v) { volume = v; som?.volume(v) },
    descartar() {
      if (!vivo) return
      vivo = false
      canvas.removeEventListener('webglcontextrestored', voltou)
      som?.calar()
      apagarTudo()
      motor.solta()
    },
  }
}

/** Sem placa de vídeo: a imagem sai da sombra e o nome acende. Simples, mas conta o lugar. */
function passagemSimples(estilo: Estilo, canvas: HTMLCanvasElement, imagem: FotoDoLugar | null, opcoes: OpcoesDaCena): LugarNaTela {
  const c = canvas.getContext('2d')
  const proporcao = proporcaoDa(imagem)
  const calma: OpcoesDaCena = { ...opcoes, reduzirMovimento: true }
  let ultimo = 0
  const escrever = (texto: string, y: number, alto: number, x: number, largo: number): void => { if (c) { c.font = `400 ${alto}px Constantia, Georgia, serif`; c.fillText(texto, x, y, largo) } }
  function atualizar(tS: number): void {
    ultimo = tS
    if (!c) return
    const { k } = encenar(estilo, { W: canvas.width, H: canvas.height, proporcao, tons: TONS_NEUTROS, opcoes: calma })
    c.fillStyle = '#100c08'
    c.fillRect(0, 0, k.W, k.H)
    c.globalAlpha = suave(prende(tS / CALMA_S))
    if (imagem) c.drawImage(imagem, ...k.I)
    if (k.L) {
      const [x, y, w, h] = k.L
      c.fillStyle = '#efe3c6'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      escrever(opcoes.nome, y + h * 0.4, h * 0.42, x + w / 2, w)
      escrever(opcoes.linha, y + h * 0.8, h * 0.16, x + w / 2, w)
    }
    c.globalAlpha = 1
  }
  return {
    duracaoS: CALMA_S,
    pronto: Promise.resolve(),
    atualizar,
    ajustarTela(w, h) { canvas.width = Math.round(w); canvas.height = Math.round(h); atualizar(ultimo); return Promise.resolve() },
    volume: () => undefined,
    descartar() { c?.clearRect(0, 0, canvas.width, canvas.height) },
  }
}
