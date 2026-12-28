/**
 * OS AVISOS DE USO NO MAPA (23/12/2026, `regras/avisoDeUso.ts`): a camada do contorno de luz e da seta, a mesma no editor e
 * no jogador. Quem chama diz quais peças avisam; aqui se desenha, se anima e se recorta pela vista.
 *
 * Mora no palco, logo acima do mundo: a luz se lê por cima do escuro e fica fora da imagem exportada. Segue a câmera pelo
 * `onRender`, no mesmo quadro. A geometria só se refaz quando a peça, a cor ou o degrau de zoom mudam; por quadro mudam só
 * alfa e posição, até 30 vezes por segundo e só com aviso na vista. Com movimento reduzido, parado e fora do relógio.
 * `data-avisos-*` no host do canvas diz o que está na tela, para a prova.
 */
import { Container, type Application } from 'pixi.js'
import type { PecaComAviso } from '../../regras/avisoDeUso'
import type { AvisoNaTela } from '../../types/mapa/avisoDeUso'
import { faseDoId } from '../mapaDeLuz'
import { assinarSilhuetas, carregarSilhuetas } from '../sombra/pecasDaSombra'
import { apagarContorno, corDoAviso, desenharContorno, desenharSeta, escalaDaSeta, espessuraDoAviso, formaDoAviso, type FormaDoAviso } from './formaDoAviso'
import { ENTRADA_MS, poseDoAviso, poseQuieta, presencaDoAviso, type Passagem } from './movimento'

const QUADRO_MS = 1000 / 30
/** Aceita o quadro um pouco antes da hora: a 60 Hz, o de 16,6 ms às vezes pularia para o terceiro. */
const FOLGA_DO_QUADRO = 0.85
const CONFERIR_MOVIMENTO_MS = 1000
/** A linha se refaz quando a espessura dela muda mais que isto (em fração): o zoom de longe não refaz a cada passo da roda. */
const PASSO_DA_ESPESSURA = 0.18
/** No editor, o aviso que só aparece de perto e não tem ninguém perto. */
const ALFA_APAGADO = 0.35
/** O que não muda o desenho da peça fica fora da chave (a imagem embutida é grande). */
const FORA_DA_CHAVE: ReadonlySet<string> = new Set(['playerImage', 'src', 'item', 'conteudo', 'automacao', 'mudaOMundo', 'avisoDeUso', 'avisoUsado', 'avisoNaTela', 'image', 'description', 'secret', 'locked'])

export interface AvisoNoMapa {
  alvo: PecaComAviso
  aviso: AvisoNaTela
  /** Só no editor: o jogador não o vê agora (ninguém perto). */
  apagado?: boolean
  /** Fica aceso sem respirar, e fora do relógio depois de entrar: dura muito tempo na tela. */
  quieto?: true
}

export interface AvisosNoMapa {
  /** Fora da imagem exportada (`pixi/canvas/imagemDaCena.ts`). */
  readonly camada: Container
  mostrar(avisos: readonly AvisoNoMapa[], grid: number): void
  destruir(): void
}

interface NoDoAviso {
  id: string
  item: AvisoNoMapa
  no: Container
  contorno: Container
  seta: Container
  forma: FormaDoAviso
  /** O que foi desenhado por último: igual, a geometria fica. A peça da mesma referência nem se compara. */
  desenhado: string
  desenhadaDe: PecaComAviso['peca'] | null
  tracoDesenhado: string
  fase: number
  passagem: Passagem
  naVista: boolean
}

export interface ContextoDosAvisos {
  app: Pick<Application, 'stage' | 'screen' | 'ticker'>
  world: Container
  el: HTMLElement
  reducedMotion: () => boolean
}

export function criarAvisosNoMapa({ app, world, el, reducedMotion }: ContextoDosAvisos): AvisosNoMapa {
  const camada = new Container({ label: 'avisosDeUso', eventMode: 'none' })
  // Um grupo de desenho só deles: a pose que muda não refaz a lista do mundo inteiro.
  const folha = new Container({ isRenderGroup: true })
  camada.addChild(folha)
  app.stage.addChildAt(camada, app.stage.getChildIndex(world) + 1)

  const nos = new Map<string, NoDoAviso>()
  let grid = 1
  let parado = reducedMotion()
  let noRelogio = false
  let conferidoEm = 0
  let ultimoQuadro = 0
  let camera = ''
  let publicado = ''

  const escala = (): number => world.scale.x || 1
  const idDe = ({ alvo }: AvisoNoMapa): string => `${alvo.tipo}:${alvo.peca.id}`

  /** O degrau de espessura: muda aos saltos, para o zoom não refazer a linha a cada passo. */
  function degrau(): number {
    return Math.round(Math.log(espessuraDoAviso(grid, escala())) / Math.log(1 + PASSO_DA_ESPESSURA))
  }

  function desenhar(n: NoDoAviso): void {
    const { alvo, aviso } = n.item
    const passo = degrau()
    // O pino cresce de longe com a câmera (`pinSizeScale`): a forma dele entra no degrau.
    const traco = `${passo}|${grid}|${aviso.jeito}|${aviso.cor ?? ''}`
    if (n.desenhadaDe === alvo.peca && n.tracoDesenhado === traco) return
    const chave = `${traco}|${JSON.stringify(alvo.peca, (campo, valor: unknown) => (FORA_DA_CHAVE.has(campo) ? undefined : valor))}`
    n.tracoDesenhado = traco
    n.desenhadaDe = alvo.peca
    if (chave === n.desenhado) return
    const esperava = n.forma.provisoria
    n.forma = formaDoAviso(alvo, grid, escala())
    // A silhueta do móvel ainda não chegou: nada de caixa no lugar dela. O acerto que o aviso dela pede desenha, e ele entra ali.
    if (n.forma.provisoria) {
      n.desenhadaDe = null
      return
    }
    n.desenhado = chave
    if (esperava) n.passagem = { ...n.passagem, desde: performance.now() }
    const cor = corDoAviso(aviso.cor)
    n.contorno.visible = aviso.jeito !== 'seta'
    n.seta.visible = aviso.jeito !== 'contorno'
    if (n.contorno.visible) desenharContorno(n.contorno, n.forma, cor, (1 + PASSO_DA_ESPESSURA) ** passo, grid)
    if (n.seta.visible) desenharSeta(n.seta, cor, grid)
  }

  /** A pose de agora; `false` = saiu inteiro. */
  function posar(n: NoDoAviso, agora: number): boolean {
    const presenca = parado ? Number(n.passagem.entrando) : presencaDoAviso(agora, n.passagem)
    if (!n.passagem.entrando && presenca <= 0) return false
    const pose = parado || n.item.quieto === true ? poseQuieta(presenca) : poseDoAviso(agora, n.fase, presenca)
    const forca = n.item.apagado === true ? ALFA_APAGADO : 1
    n.contorno.alpha = pose.contorno * forca
    n.seta.alpha = pose.seta * forca
    const cresce = escalaDaSeta(grid, escala())
    n.seta.scale.set(cresce)
    n.seta.position.set(n.forma.topo.x, n.forma.topo.y - pose.alto * grid * cresce)
    return true
  }

  function soltar(n: NoDoAviso): void {
    nos.delete(n.id)
    apagarContorno(n.contorno)
    n.no.destroy({ children: true })
  }

  /** Quem cruza a tela (com uma casa de folga, por causa da seta). */
  function recortar(): void {
    const s = escala()
    const folga = grid
    const [x0, y0] = [-world.position.x / s - folga, -world.position.y / s - folga]
    const [x1, y1] = [x0 + app.screen.width / s + folga * 2, y0 + app.screen.height / s + folga * 2]
    for (const n of nos.values()) {
      const { caixa } = n.forma
      n.naVista = caixa.x1 >= x0 && caixa.x0 <= x1 && caixa.y1 >= y0 && caixa.y0 <= y1
      n.no.visible = n.naVista && !n.forma.provisoria
    }
  }

  function publicar(): void {
    const vivos = [...nos.values()].filter((n) => n.passagem.entrando)
    const texto = vivos.map((n) => `${n.id.slice(n.id.indexOf(':') + 1)}:${n.item.aviso.jeito}${n.item.apagado === true ? ':apagado' : ''}`).sort().join(' ')
    const chave = `${texto}|${vivos.filter((n) => n.naVista).length}|${noRelogio}`
    if (chave === publicado) return
    publicado = chave
    el.dataset.avisosDeUso = texto
    el.dataset.avisosNaVista = String(vivos.filter((n) => n.naVista).length)
    el.dataset.avisosAnimando = String(noRelogio)
  }

  function passo(): void {
    const agora = performance.now()
    if (agora - ultimoQuadro < QUADRO_MS * FOLGA_DO_QUADRO) return
    ultimoQuadro = agora
    if (agora - conferidoEm >= CONFERIR_MOVIMENTO_MS) {
      conferidoEm = agora
      if (reducedMotion() !== parado) {
        acertar()
        return
      }
    }
    for (const n of nos.values()) if ((n.naVista || !n.passagem.entrando) && !posar(n, agora)) soltar(n)
    acertarRelogio(agora)
  }

  /** Está mudando de pose: saindo, entrando, ou à vista e respirando. */
  const seMexe = (n: NoDoAviso, agora: number): boolean => !n.passagem.entrando || (n.naVista && (n.item.quieto !== true || agora - n.passagem.desde < ENTRADA_MS))

  function acertarRelogio(agora: number): void {
    const precisa = !parado && [...nos.values()].some((n) => seMexe(n, agora))
    if (precisa !== noRelogio) {
      noRelogio = precisa
      if (precisa) app.ticker.add(passo)
      else app.ticker.remove(passo)
    }
    publicar()
  }

  /** Tudo de novo com o que há: a forma, o recorte, a pose e o relógio. */
  function acertar(): void {
    parado = reducedMotion()
    const agora = performance.now()
    for (const n of nos.values()) desenhar(n)
    recortar()
    for (const n of nos.values()) if (!posar(n, agora)) soltar(n)
    acertarRelogio(agora)
  }

  // A câmera: a camada copia o mundo no mesmo quadro, e o que o zoom muda (a linha mínima, a vista) segue logo depois.
  camada.onRender = () => {
    const { position, scale, pivot, rotation } = world
    const agora = `${position.x}|${position.y}|${scale.x}|${rotation}|${app.screen.width}|${app.screen.height}`
    if (agora === camera) return
    camera = agora
    camada.position.copyFrom(position)
    camada.scale.copyFrom(scale)
    camada.pivot.copyFrom(pivot)
    camada.rotation = rotation
    if (nos.size > 0) queueMicrotask(acertarSeVivo)
  }

  let destruido = false
  const acertarSeVivo = (): void => {
    if (!destruido) acertar()
  }
  const pararDeOuvir = assinarSilhuetas(acertarSeVivo)

  function criarNo(item: AvisoNoMapa, agora: number): NoDoAviso {
    const [no, contorno, seta] = [new Container(), new Container(), new Container()]
    no.addChild(contorno, seta)
    folha.addChild(no)
    const id = idDe(item)
    return { id, item, no, contorno, seta, forma: { aneis: [], topo: { x: 0, y: 0 }, caixa: { x0: 0, y0: 0, x1: 0, y1: 0 }, provisoria: true }, desenhado: '', desenhadaDe: null, tracoDesenhado: '', fase: faseDoId(item.alvo.peca.id), passagem: { entrando: true, de: 0, desde: agora }, naVista: false }
  }

  return {
    camada,
    mostrar(avisos, casa) {
      if (avisos.length === 0 && nos.size === 0) {
        publicar()
        return
      }
      if (avisos.length > 0) carregarSilhuetas()
      grid = casa
      const agora = performance.now()
      const ficam = new Set(avisos.map(idDe))
      const virar = (n: NoDoAviso, entrando: boolean): void => {
        if (n.passagem.entrando !== entrando) n.passagem = { entrando, de: presencaDoAviso(agora, n.passagem), desde: agora }
      }
      for (const n of nos.values()) virar(n, ficam.has(n.id))
      for (const item of avisos) {
        const id = idDe(item)
        const n = nos.get(id) ?? criarNo(item, agora)
        n.item = item
        nos.set(id, n)
      }
      acertar()
    },
    destruir() {
      destruido = true
      pararDeOuvir()
      app.ticker.remove(passo)
      camada.onRender = null
      for (const n of [...nos.values()]) soltar(n)
      camada.destroy({ children: true })
      for (const dado of ['avisosDeUso', 'avisosNaVista', 'avisosAnimando']) delete el.dataset[dado]
    },
  }
}
