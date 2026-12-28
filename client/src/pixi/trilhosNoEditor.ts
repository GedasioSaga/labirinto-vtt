import type { Graphics } from 'pixi.js'
import type { RegionPoint, Trilho } from '../types/map'
import { useMapStore } from '../stores/mapStore'
import { useFerramentaDosTrilhos, type ModoDosTrilhos } from '../stores/ferramentaDosTrilhos'
import { apagarOTrilho, trocarOsTrilhos } from '../stores/mudarOsTrilhos'
import { mapaDoPiso } from '../lib/pisos'
import { avisarCamadaTravada } from '../lib/avisoCamadaTravada'
import { camadaTravada } from '../lib/camadas/trava'
import { abismoNoPonto } from '../lib/abismo'
import { abismosDoMapa } from '../lib/abismoPintado'
import { pontoNaAgua } from '../lib/agua/forma'
import { apertoNaLinha, bolinhaNaLinha, meiosDasBolinhas, moverForma, pontoDoMeio, pontoNoMeio, tirarBolinha } from '../lib/agua/bolinhas'
import { tracoComReta } from '../lib/agua/formasRapidas'
import { naBordaDoMapa } from '../lib/agua/pincel'
import { findNearestVertexHandleAt, VERTEX_HANDLE_TOLERANCE } from '../lib/handleHitArea'
import { abismoEscondidoDosJogadores, aguaEscondidaDosJogadores } from '../lib/nevoa/escondidoDosJogadores'
import { CAMADA_DOS_TRILHOS, trilhoNoPonto } from '../lib/trilhosNaSelecao'
import { bolinhasDoTrilho, puxarLinha } from '../regras/ferrovia/ajuste'
import { ALCANCE_DO_ENCAIXE, comPonteSozinha, linhaDoTraco, type LinhaDoTraco, type TracoDoMestre } from '../regras/ferrovia/ligarTraco'
import { curvasFechadas, ehVolta, linhaDoTrilho, lugarNaLinha, maisPerto, naLinha, posDoS, sDaPos, type LinhaDoTrilho } from '../regras/ferrovia/linha'
import { comPontasLigadas, encaixeNoPonto } from '../regras/ferrovia/malha'
import { raioPedidoNaLinha } from '../regras/ferrovia/raio'
import { LARGURA_DO_ACO, larguraDoLeito } from '../regras/ferrovia/tabelas'
import { cortarTrecho, marcarTrecho, remapearTrechos } from '../regras/ferrovia/trechos'
import { FECHAMENTO_DOIS_TOQUES_JANELA_MS, FECHAMENTO_DOIS_TOQUES_TOLERANCIA_PX } from './canvas/ponteiro/folgas'
import { mapBoundsRect } from './drawMapBounds'
import { CORNER_HANDLE_KEYLINE_COLOR, CORNER_HANDLE_KEYLINE_WIDTH, HANDLE_MIDPOINT_RADIUS, HANDLE_VISUAL_RADIUS, SELECTION_COLOR, STROKE_WEIGHT } from './constants'

/**
 * TRILHOS no editor (28/12/2026): os gestos da ferramenta. O painel diz o que o arrasto faz: traçar a linha (à mão ou ponto a ponto),
 * ajustar os pontos da escolhida, ou marcar o pedaço por onde o mouse passa (ponte, túnel, chão, apagar). Clicar sem arrastar escolhe a
 * linha em qualquer modo; ponto a ponto, o clique na que já está escolhida começa o ramal. Cada arrasto é UM passo do desfazer, e o mapa muda no máximo uma vez por quadro.
 */

/** Arrasto menor que isto (casas) é clique. */
const CLIQUE_ATE = 0.3
const PASSO_DA_MAO = 0.08
const PASSO_DA_RETA = 0.25
/** Dois cliques mais perto que isto (px de TELA) são um só: o duplo clique repete o último. */
const PONTOS_JUNTOS_PX = 8
/** Até onde fora da linha o arrasto que marca um pedaço ainda a segura, em casas. */
const ALCANCE_DO_TRECHO = 2.5
/** Latão, como o contorno da água escolhida. */
const COR_DA_ESCOLHIDA = 0xf3ba66
/** A curva que o trem não faz, e o pedaço que vai sumir. */
const COR_DO_APERTO = 0xe0533d
const COR_DO_LEITO = 0x857c70
const COR_DO_ACO = 0x4d4744
const COR_DO_TRECHO: Readonly<Record<ModoDeTrecho, number>> = { ponte: 0xd9a860, tunel: 0x3d3a44, chao: 0xb3ac9f, apagar: COR_DO_APERTO }

type ModoDeTrecho = Exclude<ModoDosTrilhos, 'desenhar' | 'ajustar'>

export interface GestoDosTrilhos {
  /** `alt`: no Ajustar, tira a bolinha. */
  comecar: (p: RegionPoint, alt: boolean) => void
  /** `reto`: o Ctrl segurado; o traço à mão sai reto dali. */
  mover: (p: RegionPoint, reto: boolean) => void
  /** `null` = soltou fora do palco: o que já foi traçado vale. */
  soltar: (p: RegionPoint | null, reto: boolean) => void
  /** O ponteiro sem botão: a prévia do ponto a ponto segue ele. */
  pairar: (p: RegionPoint) => void
  /** Pontos do ponto a ponto aberto (0 = nenhum). */
  pontosDoTracado: () => number
  /** Enter ou duplo clique: o ponto a ponto vira linha. */
  terminar: () => void
  tirarUltimoPonto: () => void
  /** Esc, troca de ferramenta: o gesto aberto some sem mudar o mapa. */
  cancelar: () => void
  redesenhar: () => void
  /** `false` = nenhuma linha escolhida. */
  apagarEscolhido: () => boolean
  soltarEscolhido: () => boolean
  destruir: () => void
}

type Gesto =
  | { tipo: 'nenhum' }
  | { tipo: 'mao'; bruto: RegionPoint[]; reta: number | null }
  /** Um clique do ponto a ponto: já entrou no apertar. */
  | { tipo: 'ponto' }
  | { tipo: 'escolher'; em: RegionPoint }
  | { tipo: 'bolinha'; id: string; todos: readonly Trilho[]; pontos: RegionPoint[]; marcadas: number[]; k: number }
  | { tipo: 'mover'; id: string; todos: readonly Trilho[]; de: RegionPoint; mexeu: boolean }
  /** `andado`: px ao longo da linha desde `de`, com sinal. */
  | { tipo: 'trecho'; modo: ModoDeTrecho; id: string; em: RegionPoint; de: number; andado: number; ultimo: RegionPoint }
  /** O apertar já fez tudo. */
  | { tipo: 'feito' }
  /** Ponto a ponto: o apertar escolheu uma linha, e nenhum traçado começou. */
  | { tipo: 'escolheu'; em: RegionPoint }

/** Os pontos que têm bolinha, pela identidade: assim elas não pulam de lugar depois de um arrasto nem de um Ctrl+Z. */
const comBolinha = new WeakSet<RegionPoint>()

function marcar(pontos: readonly RegionPoint[], marcadas: readonly number[]): void {
  for (const i of marcadas) if (pontos[i] !== undefined) comBolinha.add(pontos[i])
}

function bolinhasDo(trilho: Trilho, grid: number): number[] {
  const { pontos } = trilho
  const fechada = ehVolta(trilho)
  const marcadas = pontos.flatMap((p, i) => (comBolinha.has(p) ? [i] : []))
  if (marcadas.length >= (fechada ? 3 : 2) && (fechada || (marcadas[0] === 0 && marcadas[marcadas.length - 1] === pontos.length - 1))) return marcadas
  const novas = bolinhasDoTrilho(trilho, grid)
  marcar(pontos, novas)
  return novas
}

export interface DependenciasDoGesto {
  rascunho: Graphics
  avisar: (texto: string) => void
  /** As linhas a mostrar no lugar das do mapa enquanto o arrasto dura; `null` = as do mapa. */
  prever: (trilhos: readonly Trilho[] | null) => void
}

export function criarGestoDosTrilhos(dep: DependenciasDoGesto): GestoDosTrilhos {
  let gesto: Gesto = { tipo: 'nenhum' }
  /** A mudança que espera o próximo quadro; a mais nova troca a que esperava. */
  let pendente: (() => void) | null = null
  let quadro: number | null = null
  /**
   * As linhas no meio do arrasto. O mapa só muda no soltar: uma mudança dele por quadro refaria o painel e o app inteiro, e no mapa
   * grande o arrasto engasgava. De quebra, o arrasto é um passo só do desfazer, e o Esc não deixa rastro.
   */
  let previa: readonly Trilho[] | null = null
  let cliques: RegionPoint[] = []
  let cursor: RegionPoint | null = null
  /** O toque que acabou de escolher uma linha: o segundo do duplo clique, no mesmo lugar, não começa um traçado. */
  let escolheu: { em: RegionPoint; quando: number } | null = null

  const grid = (): number => useMapStore.getState().map.grid
  const escala = (): number => {
    const s = useMapStore.getState().camera.scale
    return Number.isFinite(s) && s > 0 ? s : 1
  }
  const naBorda = (p: RegionPoint): RegionPoint => naBordaDoMapa(p, mapBoundsRect(useMapStore.getState().map))
  const doPiso = (): readonly Trilho[] => {
    const { map, pisoAtivo } = useMapStore.getState()
    return map.trilhos === undefined ? [] : (mapaDoPiso(map, pisoAtivo).trilhos ?? [])
  }
  const escolhido = (): Trilho | undefined => {
    const { escolhido: id } = useFerramentaDosTrilhos.getState()
    return id === null ? undefined : (previa ?? doPiso()).find((t) => t.id === id)
  }
  const linhaNoPonto = (p: RegionPoint): Trilho | null => trilhoNoPonto(doPiso(), useMapStore.getState().pisoAtivo, grid(), p)
  const escolherNoPonto = (p: RegionPoint): void => useFerramentaDosTrilhos.getState().escolher(linhaNoPonto(p))
  const temRascunho = (): boolean => cliques.length > 0 || gesto.tipo === 'mao' || gesto.tipo === 'ponto' || gesto.tipo === 'trecho'

  function descarregar(): void {
    if (quadro !== null) cancelAnimationFrame(quadro)
    quadro = null
    const mudar = pendente
    pendente = null
    mudar?.()
  }

  function noQuadro(mudar: () => void): void {
    pendente = mudar
    quadro ??= requestAnimationFrame(() => {
      quadro = null
      descarregar()
    })
  }

  /** A linha do jeito que o traço de agora a faria. */
  function doTraco(pontos: readonly RegionPoint[], aMao: boolean, id: string): LinhaDoTraco | null {
    const f = useFerramentaDosTrilhos.getState()
    const { pisoAtivo } = useMapStore.getState()
    // Com uma linha escolhida o painel mostra o tipo DELA (que o Ctrl+Z pode ter mudado): é o que nasce.
    const { tipo, bitola } = escolhido() ?? f
    const traco: TracoDoMestre = { pontos: pontos.map(naBorda), aMao, tipo, bitola, suavidade: f.suavidade / 100, ...(pisoAtivo === 0 ? {} : { piso: pisoAtivo }) }
    return linhaDoTraco(doPiso(), traco, id, grid())
  }

  /** Água e abismo que os jogadores conhecem ou podem conhecer: a ponte em cima de um escondido contaria que ele está ali. */
  function vazioDaCena(): (x: number, y: number) => boolean {
    const { map, pisoAtivo } = useMapStore.getState()
    const cena = mapaDoPiso(map, pisoAtivo)
    const [aguaEscondida, abismoEscondido] = [aguaEscondidaDosJogadores(cena), abismoEscondidoDosJogadores(cena)]
    const aguas = (cena.aguas ?? []).filter((a) => a.secret !== true && a.pontos.length > 1 && !aguaEscondida(a))
    const abismos = (abismosDoMapa(cena) ?? []).filter((a) => !abismoEscondido(a))
    return (x, y) => aguas.some((a) => pontoNaAgua(a, map.grid, x, y)) || abismoNoPonto(abismos, pisoAtivo, { x, y }) !== null
  }

  function criar(pontos: readonly RegionPoint[], aMao: boolean): void {
    const nova = doTraco(pontos, aMao, crypto.randomUUID())
    if (nova === null) {
      dep.avisar('Arraste um pouco mais para traçar o trilho.')
      return
    }
    const trilho = useFerramentaDosTrilhos.getState().ponteSozinha ? comPonteSozinha(nova, vazioDaCena(), grid()) : nova.trilho
    if (!aMao) marcar(trilho.pontos, trilho.pontos.map((_, i) => i))
    const entrou = trocarOsTrilhos((trilhos) => (nova.continua ? trilhos.map((t) => (t.id === trilho.id ? trilho : t)) : [...trilhos, trilho]))
    if (entrou) useFerramentaDosTrilhos.getState().escolher(trilho)
  }

  /** A linha `trilho` no lugar da de antes, com as pontas que estavam ligadas a ela indo junto. */
  function trocar(todos: readonly Trilho[], trilho: Trilho): Trilho[] {
    const depois = todos.map((t) => (t.id === trilho.id ? trilho : t))
    return comPontasLigadas(todos, depois, new Set([trilho.id]), grid())
  }

  function mostrarPrevia(trilhos: readonly Trilho[]): void {
    previa = trilhos
    dep.prever(trilhos)
    desenharEscolhido()
  }

  /** O fim do arrasto: a prévia entra no mapa, ou some. */
  function largarPrevia(valeu: boolean): void {
    if (previa === null) return
    const depois = [...previa]
    previa = null
    if (valeu) trocarOsTrilhos(() => depois)
    dep.prever(null)
  }

  /** Uma faixa da linha no rascunho, `lado` px ao lado do meio, de `de` a `ate` px ao longo dela. */
  function tracar(linha: LinhaDoTrilho, de: number, ate: number, lado: number, estilo: { width: number; color: number; alpha: number }): void {
    const g = dep.rascunho
    const passo = grid() / 4
    const vaos = Math.max(1, Math.ceil((ate - de) / passo))
    for (let i = 0; i <= vaos; i += 1) {
      const { x, y, ang } = lugarNaLinha(linha, naLinha(linha, de + ((ate - de) * i) / vaos))
      const [px, py] = [x - Math.sin(ang) * lado, y + Math.cos(ang) * lado]
      if (i === 0) g.moveTo(px, py)
      else g.lineTo(px, py)
    }
    // Os pontos estão a um quarto de casa: a quina não aparece, e a redonda custa o triplo de triângulos na linha comprida.
    g.stroke({ ...estilo, cap: 'round', join: 'miter' })
  }

  /** Pelo mapa, e nunca pela prévia: o trem está na linha guardada, e o caminho dele só muda no soltar. */
  const raioDaLinha = (trilho: Trilho): number => raioPedidoNaLinha(useMapStore.getState().map, trilho)

  function marcarCurvasFechadas(trilho: Trilho, linha: LinhaDoTrilho): void {
    for (const { de, ate } of curvasFechadas(linha, raioDaLinha(trilho), grid())) {
      tracar(linha, de, ate, 0, { width: larguraDoLeito(trilho.bitola) * grid(), color: COR_DO_APERTO, alpha: 0.28 })
    }
  }

  function desenharBolinhas(trilho: Trilho): void {
    const g = dep.rascunho
    const s = escala()
    const { pontos } = trilho
    const marcadas = bolinhasDo(trilho, grid())
    const [faixa, raio, raioDoMeio, anel] = [CORNER_HANDLE_KEYLINE_WIDTH / s, HANDLE_VISUAL_RADIUS / s, HANDLE_MIDPOINT_RADIUS / s, STROKE_WEIGHT.thin / s]
    for (const p of meiosDasBolinhas(pontos, marcadas, ehVolta(trilho), false)) {
      g.circle(p.x, p.y, raioDoMeio + anel / 2 + faixa).fill({ color: CORNER_HANDLE_KEYLINE_COLOR })
      g.circle(p.x, p.y, raioDoMeio).stroke({ width: anel, color: SELECTION_COLOR })
    }
    for (const i of marcadas) {
      g.circle(pontos[i].x, pontos[i].y, raio + faixa).fill({ color: CORNER_HANDLE_KEYLINE_COLOR })
      g.circle(pontos[i].x, pontos[i].y, raio).fill({ color: SELECTION_COLOR })
    }
  }

  /** O rascunho é o mesmo das outras ferramentas: com outra na mão, o que está nele é dela. Quem o limpa na troca é o `clearDrafts`. */
  function desenharEscolhido(): void {
    if (useMapStore.getState().activeTool !== 'trilhos') return
    dep.rascunho.clear()
    const trilho = escolhido()
    if (trilho === undefined) return
    const linha = linhaDoTrilho(trilho, grid())
    marcarCurvasFechadas(trilho, linha)
    const beira = (larguraDoLeito(trilho.bitola) * grid()) / 2
    const estilo = { width: Math.max(1.5 / escala(), grid() * 0.035), color: COR_DA_ESCOLHIDA, alpha: 0.95 }
    for (const lado of [-beira, beira]) tracar(linha, 0, linha.total, lado, estilo)
    if (useFerramentaDosTrilhos.getState().modo === 'ajustar') desenharBolinhas(trilho)
  }

  /** A linha que vai nascer, já com a curva, o encaixe e o aviso da curva fechada. */
  function desenharTraco(pontos: readonly RegionPoint[], aMao: boolean): void {
    const g = dep.rascunho
    g.clear()
    const nova = doTraco(pontos, aMao, 'rascunho')
    if (nova !== null) {
      const { trilho } = nova
      const linha = linhaDoTrilho(trilho, grid())
      const { bitola } = trilho
      // Só o pedaço novo: o resto da linha já está no mapa.
      const [de, ate] = nova.continua ? [sDaPos(linha, nova.de), sDaPos(linha, nova.ate)] : [0, linha.total]
      tracar(linha, de, ate, 0, { width: larguraDoLeito(bitola) * grid(), color: COR_DO_LEITO, alpha: 0.42 })
      marcarCurvasFechadas(trilho, linha)
      for (const lado of [-0.5, 0.5]) tracar(linha, de, ate, lado * bitola * grid(), { width: LARGURA_DO_ACO * grid(), color: COR_DO_ACO, alpha: 0.9 })
    }
    if (aMao) return
    const raio = 3.5 / escala()
    for (const p of cliques) {
      g.circle(p.x, p.y, raio + 1.5 / escala()).fill({ color: CORNER_HANDLE_KEYLINE_COLOR })
      g.circle(p.x, p.y, raio).fill({ color: SELECTION_COLOR })
    }
  }

  const desenharCliques = (): void => desenharTraco(cursor === null ? cliques : [...cliques, cursor], false)

  function desenharTrecho(g: Extract<Gesto, { tipo: 'trecho' }>): void {
    desenharEscolhido()
    const trilho = doPiso().find((t) => t.id === g.id)
    if (trilho === undefined) return
    const linha = linhaDoTrilho(trilho, grid())
    const [de, ate] = g.andado < 0 ? [g.de + g.andado, g.de] : [g.de, g.de + g.andado]
    tracar(linha, de, ate, 0, { width: larguraDoLeito(trilho.bitola) * grid(), color: COR_DO_TRECHO[g.modo], alpha: 0.55 })
  }

  function aplicarTrecho({ modo, id, de, andado }: Extract<Gesto, { tipo: 'trecho' }>): void {
    const trilho = doPiso().find((t) => t.id === id)
    if (trilho === undefined) return
    const linha = linhaDoTrilho(trilho, grid())
    const [a, b] = andado < 0 ? [de + andado, de] : [de, de + andado]
    const inteira = b - a >= linha.total - 1
    const posA = inteira ? 0 : posDoS(linha, naLinha(linha, a))
    const fimDaFaixa = inteira ? linha.fim : posDoS(linha, naLinha(linha, b))
    // Na volta fechada a faixa pode passar pelo começo: o fim dela vem uma volta depois.
    const posB = linha.fechada && fimDaFaixa < posA ? fimDaFaixa + linha.fim : fimDaFaixa
    if (modo === 'apagar') {
      trocarOsTrilhos((trilhos) => trilhos.flatMap((t) => (t.id === id ? cortarTrecho(trilho, posA, posB, grid(), () => crypto.randomUUID()) : [t])))
      return
    }
    trocarOsTrilhos((trilhos) => trilhos.map((t) => (t.id === id ? marcarTrecho(trilho, posA, posB, modo === 'chao' ? null : modo, grid()) : t)))
  }

  /** No Ajustar, com a escolhida: a bolinha (Alt tira), o meio ou a própria linha (nasce uma bolinha), o leito (move tudo). */
  function comecarNoAjuste(p: RegionPoint, alt: boolean): boolean {
    const trilho = escolhido()
    if (trilho === undefined) return false
    const { pontos, id } = trilho
    const fechada = ehVolta(trilho)
    const marcadas = bolinhasDo(trilho, grid())
    const todos = useMapStore.getState().map.trilhos ?? []
    const comum = { id, todos }
    const naBolinha = findNearestVertexHandleAt(marcadas.map((i) => pontos[i]), p, escala())
    if (naBolinha !== null) {
      if (!alt) {
        gesto = { tipo: 'bolinha', ...comum, pontos, marcadas, k: naBolinha }
        return true
      }
      const minimo = fechada ? 3 : 2
      const sem = tirarBolinha(pontos, marcadas, naBolinha, fechada, minimo)
      if (sem === null) dep.avisar(`O trilho precisa de pelo menos ${minimo} pontos.`)
      else {
        marcar(sem.pontos, sem.marcadas)
        trocarOsTrilhos(() => trocar(todos, remapearTrechos(trilho, sem.pontos, grid())))
      }
      gesto = { tipo: 'feito' }
      return true
    }
    if (alt) return false
    const noMeio = findNearestVertexHandleAt(meiosDasBolinhas(pontos, marcadas, fechada, false), p, escala())
    if (noMeio !== null) {
      const meio = pontoDoMeio(pontos, marcadas, noMeio, fechada)
      if (meio !== null) {
        gesto = { tipo: 'bolinha', ...comum, pontos, marcadas: [...marcadas.slice(0, noMeio + 1), meio, ...marcadas.slice(noMeio + 1)], k: noMeio + 1 }
        return true
      }
      const depoisDe = marcadas[noMeio]
      const deslocadas = marcadas.map((i) => (i > depoisDe ? i + 1 : i))
      gesto = {
        tipo: 'bolinha',
        ...comum,
        pontos: [...pontos.slice(0, depoisDe + 1), pontoNoMeio(pontos, depoisDe, fechada, false), ...pontos.slice(depoisDe + 1)],
        marcadas: [...deslocadas.slice(0, noMeio + 1), depoisDe + 1, ...deslocadas.slice(noMeio + 1)],
        k: noMeio + 1,
      }
      return true
    }
    const aperto = apertoNaLinha(pontos, fechada, false, p, VERTEX_HANDLE_TOLERANCE / escala())
    if (aperto !== null) {
      gesto = { tipo: 'bolinha', ...comum, ...bolinhaNaLinha(pontos, marcadas, aperto, fechada) }
      return true
    }
    if (trilhoNoPonto([trilho], useMapStore.getState().pisoAtivo, grid(), p) === null) return false
    gesto = { tipo: 'mover', ...comum, de: { x: p.x, y: p.y }, mexeu: false }
    return true
  }

  /** O lugar da bolinha: a da ponta encosta na linha que estiver perto. */
  function lugarDaBolinha(g: Extract<Gesto, { tipo: 'bolinha' }>, p: RegionPoint): RegionPoint {
    const trilho = g.todos.find((t) => t.id === g.id)
    const naPonta = g.k === 0 || g.k === g.marcadas.length - 1
    const livre = naBorda(p)
    if (trilho === undefined || ehVolta(trilho) || !naPonta) return livre
    const outros = g.todos.filter((t) => t.id !== g.id && Math.abs(t.bitola - trilho.bitola) < 0.05)
    return encaixeNoPonto(outros, livre, trilho, ALCANCE_DO_ENCAIXE * grid(), grid())?.em ?? livre
  }

  /** Ponto a ponto, sem traçado aberto: `true` = este toque foi para escolher uma linha. */
  function escolherAntesDoTracado(em: RegionPoint): boolean {
    const antes = escolheu
    escolheu = null
    const deNovo = antes !== null && performance.now() - antes.quando <= FECHAMENTO_DOIS_TOQUES_JANELA_MS && Math.hypot(em.x - antes.em.x, em.y - antes.em.y) * escala() <= FECHAMENTO_DOIS_TOQUES_TOLERANCIA_PX
    if (deNovo) {
      gesto = { tipo: 'feito' }
      return true
    }
    const linha = linhaNoPonto(em)
    if (linha === null || linha.id === useFerramentaDosTrilhos.getState().escolhido) return false
    useFerramentaDosTrilhos.getState().escolher(linha)
    gesto = { tipo: 'escolheu', em }
    return true
  }

  function andarNoTrecho(g: Extract<Gesto, { tipo: 'trecho' }>, p: RegionPoint): void {
    const trilho = doPiso().find((t) => t.id === g.id)
    if (trilho === undefined) return
    const linha = linhaDoTrilho(trilho, grid())
    const perto = maisPerto(linha, p)
    const passo = Math.hypot(p.x - g.ultimo.x, p.y - g.ultimo.y)
    g.ultimo = { x: p.x, y: p.y }
    if (perto === null || perto.distancia > ALCANCE_DO_TRECHO * grid()) return
    let anda = perto.s - naLinha(linha, g.de + g.andado)
    if (linha.fechada) anda -= Math.round(anda / linha.total) * linha.total
    // Num cruzamento da linha com ela mesma o mais perto pula para o outro braço: o mouse não andou tanto assim.
    if (Math.abs(anda) > Math.max(3 * grid(), passo * 3)) return
    g.andado = Math.min(linha.total, Math.max(-linha.total, g.andado + anda))
    if (!linha.fechada) g.andado = Math.min(linha.total - g.de, Math.max(-g.de, g.andado))
  }

  const soltarMapa = useMapStore.subscribe((s, antes) => {
    if (temRascunho() || s.activeTool !== 'trilhos') return
    // As bolinhas têm tamanho fixo na tela: o zoom as muda no mundo.
    const zoom = s.camera.scale !== antes.camera.scale && useFerramentaDosTrilhos.getState().escolhido !== null
    if (zoom || s.map !== antes.map || s.pisoAtivo !== antes.pisoAtivo || s.activeTool !== antes.activeTool) desenharEscolhido()
  })
  const soltarEscolha = useFerramentaDosTrilhos.subscribe((s, antes) => {
    if (s.modo !== antes.modo || s.traco !== antes.traco) cliques = []
    if (cliques.length > 0) desenharCliques()
    else if (!temRascunho()) desenharEscolhido()
  })

  return {
    comecar(p, alt) {
      const travada = camadaTravada(useMapStore.getState().map, CAMADA_DOS_TRILHOS)
      if (travada !== null) {
        avisarCamadaTravada(travada)
        return
      }
      const em = { x: p.x, y: p.y }
      const { modo, traco } = useFerramentaDosTrilhos.getState()
      if (modo === 'ajustar') {
        if (!comecarNoAjuste(em, alt)) gesto = { tipo: 'escolher', em }
        return
      }
      if (modo !== 'desenhar') {
        const trilho = linhaNoPonto(em)
        if (trilho === null) {
          gesto = { tipo: 'escolher', em }
          return
        }
        useFerramentaDosTrilhos.getState().escolher(trilho)
        gesto = { tipo: 'trecho', modo, id: trilho.id, em, de: maisPerto(linhaDoTrilho(trilho, grid()), em)?.s ?? 0, andado: 0, ultimo: em }
        return
      }
      if (traco === 'pontos') {
        if (cliques.length === 0 && escolherAntesDoTracado(em)) return
        cliques = [...cliques, em]
        cursor = em
        gesto = { tipo: 'ponto' }
        desenharCliques()
        return
      }
      gesto = { tipo: 'mao', bruto: [em], reta: null }
    },
    mover(p, reto) {
      const g = gesto
      if (g.tipo === 'mao') {
        if (reto) {
          g.reta ??= g.bruto.length - 1
          g.bruto = tracoComReta(g.bruto, g.reta, p, grid() * PASSO_DA_RETA)
        } else {
          g.reta = null
          const u = g.bruto[g.bruto.length - 1]
          if (Math.hypot(p.x - u.x, p.y - u.y) < grid() * PASSO_DA_MAO) return
          g.bruto.push({ x: p.x, y: p.y })
        }
        // A curva inteira muda a cada ponto: uma vez por quadro basta.
        noQuadro(() => {
          if (gesto === g) desenharTraco(g.bruto, true)
        })
      } else if (g.tipo === 'ponto') {
        cursor = { x: p.x, y: p.y }
        desenharCliques()
      } else if (g.tipo === 'trecho') {
        andarNoTrecho(g, p)
        desenharTrecho(g)
      } else if (g.tipo === 'bolinha') {
        const alvo = lugarDaBolinha(g, p)
        noQuadro(() => {
          const trilho = g.todos.find((t) => t.id === g.id)
          if (trilho === undefined) return
          const pontos = puxarLinha(g.pontos, g.marcadas, g.k, alvo, ehVolta(trilho), raioDaLinha(trilho), grid())
          marcar(pontos, g.marcadas)
          mostrarPrevia(trocar(g.todos, remapearTrechos(trilho, pontos, grid())))
        })
      } else if (g.tipo === 'mover') {
        const [dx, dy] = [p.x - g.de.x, p.y - g.de.y]
        if (!g.mexeu && Math.hypot(dx, dy) < grid() * CLIQUE_ATE) return
        g.mexeu = true
        noQuadro(() => {
          const trilho = g.todos.find((t) => t.id === g.id)
          if (trilho === undefined) return
          const pontos = moverForma(trilho.pontos, dx, dy)
          marcar(pontos, bolinhasDo(trilho, grid()))
          mostrarPrevia(trocar(g.todos, { ...trilho, pontos }))
        })
      }
    },
    soltar(p, reto) {
      const g = gesto
      if (g.tipo === 'ponto') {
        gesto = { tipo: 'nenhum' }
        desenharCliques()
        return
      }
      descarregar()
      gesto = { tipo: 'nenhum' }
      // A pausa do duplo clique conta do soltar do primeiro toque.
      if (g.tipo === 'escolheu') escolheu = { em: g.em, quando: performance.now() }
      largarPrevia(true)
      if (g.tipo === 'mao') {
        if (p !== null) {
          if (reto) g.bruto = tracoComReta(g.bruto, g.reta ?? g.bruto.length - 1, p, grid() * PASSO_DA_RETA)
          else g.bruto.push({ x: p.x, y: p.y })
        }
        const [primeiro] = g.bruto
        if (g.bruto.every((q) => Math.hypot(q.x - primeiro.x, q.y - primeiro.y) < grid() * CLIQUE_ATE)) escolherNoPonto(primeiro)
        else criar(g.bruto, true)
      } else if (g.tipo === 'escolher') escolherNoPonto(g.em)
      else if (g.tipo === 'mover' && !g.mexeu) escolherNoPonto(g.de)
      else if (g.tipo === 'trecho') {
        if (Math.abs(g.andado) >= grid() * CLIQUE_ATE) aplicarTrecho(g)
        else dep.avisar('Arraste ao longo do trilho para marcar o pedaço.')
      }
      desenharEscolhido()
    },
    pairar(p) {
      cursor = { x: p.x, y: p.y }
      if (cliques.length > 0) desenharCliques()
    },
    pontosDoTracado: () => semRepetir(cliques, PONTOS_JUNTOS_PX / escala()).length,
    terminar() {
      const pontos = semRepetir(cliques, PONTOS_JUNTOS_PX / escala())
      cliques = []
      gesto = { tipo: 'nenhum' }
      if (pontos.length > 1) criar(pontos, false)
      desenharEscolhido()
    },
    tirarUltimoPonto() {
      if (cliques.length === 0) return
      cliques = cliques.slice(0, -1)
      if (cliques.length > 0) desenharCliques()
      else desenharEscolhido()
    },
    cancelar() {
      const g = gesto
      if (g.tipo === 'nenhum' && cliques.length === 0) return
      pendente = null
      descarregar()
      largarPrevia(false)
      gesto = { tipo: 'nenhum' }
      cliques = []
      desenharEscolhido()
    },
    redesenhar() {
      if (cliques.length > 0) desenharCliques()
      else if (gesto.tipo === 'nenhum') desenharEscolhido()
    },
    apagarEscolhido() {
      const trilho = escolhido()
      if (trilho === undefined) return false
      apagarOTrilho(trilho.id)
      useFerramentaDosTrilhos.getState().escolher(null)
      return true
    },
    soltarEscolhido() {
      if (useFerramentaDosTrilhos.getState().escolhido === null) return false
      useFerramentaDosTrilhos.getState().escolher(null)
      return true
    },
    destruir() {
      pendente = null
      descarregar()
      previa = null
      soltarMapa()
      soltarEscolha()
      gesto = { tipo: 'nenhum' }
      cliques = []
    },
  }
}

/** Sem os cliques repetidos em seguida no mesmo lugar (o segundo do duplo clique). */
function semRepetir(pontos: readonly RegionPoint[], perto: number): RegionPoint[] {
  return pontos.filter((p, i) => i === 0 || Math.hypot(p.x - pontos[i - 1].x, p.y - pontos[i - 1].y) >= perto)
}
