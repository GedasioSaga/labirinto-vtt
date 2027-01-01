import type { Graphics } from 'pixi.js'
import type { Agua, RegionPoint } from '../types/map'
import { useMapStore } from '../stores/mapStore'
import { useFerramentaDaAgua, type FormaDaAgua } from '../stores/ferramentaDaAgua'
import { mapaDoPiso } from '../lib/pisos'
import { avisarCamadaTravada } from '../lib/avisoCamadaTravada'
import { camadaTravada } from '../lib/camadas/trava'
import { areiaMovida, CAMADA_DA_AGUA, ehOMarDaCidade } from '../lib/terrenoNaSelecao'
import { bancosComPincel, bancosMovidos } from '../lib/agua/bancos'
import { ehCorProntaDaAgua, larguraDoRio, pontosMinimos, PONTOS_MAX } from '../lib/agua/dados'
import { curvaDaAgua, curvaGuardada, curvaPelosPontos, decimarTraco, AMOSTRA_DA_CURVA } from '../lib/agua/forma'
import { aguaComPincel, cantosDoPontoAPonto, naBordaDoMapa, retanguloDaAgua, type RetanguloDoMapa } from '../lib/agua/pincel'
import { apertoNaLinha, arrastarBolinha, bolinhaNaLinha, bolinhasDaForma, meiosDasBolinhas, moverForma, pontoDoMeio, pontoNoMeio, tirarBolinha } from '../lib/agua/bolinhas'
import { aguaRedonda, anelDoRio, raioMinimoDoAnel, tracoComReta } from '../lib/agua/formasRapidas'
import { escolhaParaGravar, matoDaAguaNova } from '../regras/bordas/escolhaDoMato'
import { ehOCanal, marComTerra } from '../regras/cidade/obstaculos'
import { CANTOS_SEM_PAREDE, contornoQueCabe, TRACO_COMPRIDO } from '../regras/formaDoTraco/contorno'
import { fazerNaCidade } from '../stores/cidade/fazerACidade'
import { findNearestVertexHandleAt, VERTEX_HANDLE_TOLERANCE } from '../lib/handleHitArea'
import { aguaOuAreiaNoPonto, marDebaixo, pintandoOFundo, pintarAreia, tracoAoVivo, type AreiaAoVivo, type MarDoTraco } from './areiaNoEditor'
import { mapBoundsRect } from './drawMapBounds'
import { CORNER_HANDLE_KEYLINE_COLOR, CORNER_HANDLE_KEYLINE_WIDTH, HANDLE_MIDPOINT_RADIUS, HANDLE_VISUAL_RADIUS, SELECTION_COLOR, STROKE_WEIGHT } from './constants'

/**
 * ÁGUA no editor: os gestos da ferramenta (pedido de 12/11/2026, protótipo
 * `docs/design/agua/`). O rio segue o traço da mão, no sentido da correnteza.
 * O lago e o mar nascem pela FORMA do painel (pedido "MAR MAIS FÁCIL",
 * 13/11/2026): à mão (o arrasto fecha a área ao soltar), retângulo (de canto
 * a canto) ou ponto a ponto (um clique por canto; duplo clique ou Enter fecha,
 * Esc cancela). O ponto que passa da borda do mapa fica na borda. Um clique
 * (sem arrastar) escolhe a água de cima no ponto, ou solta a escolhida. Delete
 * apaga a escolhida e Esc a solta.
 *
 * Na água escolhida (lago, mar e rio), BOLINHAS no contorno (no rio, no
 * traço): arrastar a bolinha muda a forma, arrastar o meio da linha cria uma
 * bolinha e já a arrasta, Alt+clique tira, arrastar dentro da água move a água
 * inteira (`lib/agua/bolinhas.ts`). Cada arrasto é UM passo do desfazer, e o
 * mapa muda no máximo uma vez por quadro durante ele.
 *
 * Com o pincel "Mais água / Menos água" do painel (lago e mar escolhidos), o
 * traço junta ou come área da escolhida ao soltar (`aguaComPincel`): a forma
 * volta a ser curva suave, sem buraco, e, se partir, fica o pedaço maior. Alt
 * troca o modo só no traço.
 *
 * Com o PINCEL DE AREIA (28/12/2026, `pixi/areiaNoEditor.ts`), no mar escolhido ou
 * no mar do fundo da cena, o traço põe areia em qualquer lugar (ou a tira) ao
 * soltar, um passo do desfazer. A prévia é a própria água desenhando a areia.
 * Alt troca o modo só no traço.
 *
 * CÍRCULO (pedido de 08/12/2026, "fazer um círculo com água, fácil"): no lago
 * e no mar, arrastar de um canto ao outro nasce a água oval (Shift: redonda);
 * no rio, arrastar do centro para fora nasce o ANEL (`lib/agua/formasRapidas.ts`).
 * RIO RETO: segurar Ctrl no traço à mão faz o traço sair reto do ponto onde o
 * Ctrl foi apertado até o cursor; soltar o Ctrl volta à mão livre.
 *
 * O rascunho e o contorno da escolhida vão no `draftGraphics` do palco (fora
 * da imagem exportada), só com a ferramenta Água na mão.
 */

/** Distância entre os pontos de controle guardados, em casas (a curva suave sai deles). */
const PASSO_DOS_PONTOS = 0.5
/** Arrasto menor que isto (casas) é clique. */
const CLIQUE_ATE = 0.3
/** Entre dois pontos da reta do Ctrl, em casas: mais fino que o passo dos pontos, para a curva não encurvar a reta. */
const PASSO_DA_RETA = 0.25
/** Dois cantos do ponto a ponto mais perto que isto (px de TELA) são um só: o duplo clique repete o último. */
const CANTOS_JUNTOS_PX = 8
/** O contorno da água escolhida: latão, como no protótipo. */
const COR_DA_ESCOLHIDA = 0xf3ba66
/** O rascunho do "Menos água": o escuro que come. */
const COR_DO_MENOS = 0x1b2a33
/** O rascunho do "Tirar areia" (a grama que encosta na água) e do "Pôr areia". */
const COR_DO_TIRAR_AREIA = 0x5f7a3a
const COR_DO_POR_AREIA = 0xd9c08c

/** As teclas seguradas no movimento: Shift deixa o círculo redondo; Ctrl endireita o traço à mão. */
export interface TeclasDoGesto {
  shift?: boolean
  ctrl?: boolean
}

export interface GestoDaAgua {
  /** `alt`: o Alt segurado no começo do gesto. */
  comecar: (p: RegionPoint, alt: boolean) => void
  mover: (p: RegionPoint, teclas?: TeclasDoGesto) => void
  /** `null` = soltou fora do palco: o que já foi traçado vale. */
  soltar: (p: RegionPoint | null, teclas?: TeclasDoGesto) => void
  /**
   * Ctrl ou Shift apertado ou solto com o mouse parado (09/12/2026): o traço à
   * mão e o círculo refazem a prévia na hora, no último ponto do ponteiro.
   */
  teclas: (teclas: TeclasDoGesto) => void
  /** O ponteiro parado (sem botão): a prévia do ponto a ponto segue ele. */
  pairar: (p: RegionPoint) => void
  /** Cantos do ponto a ponto em construção (0 = nenhum traçado aberto). */
  cantosDoTracado: () => number
  /** Duplo clique ou Enter: fecha o ponto a ponto. Com menos de 3 cantos avisa e deixa o traçado aberto. */
  fecharPontoAPonto: () => void
  /** Ctrl+Z/Backspace no ponto a ponto: tira o último canto. */
  tirarUltimoCanto: () => void
  /** Esc, troca de ferramenta: o gesto e o ponto a ponto abertos somem sem virar água. */
  cancelar: () => void
  emGesto: () => boolean
  /** Desenha de novo o contorno da escolhida (quem limpou o rascunho por fora chama). */
  redesenhar: () => void
  /** Delete com a ferramenta Água: apaga a escolhida. `false` = nenhuma escolhida. */
  apagarEscolhida: () => boolean
  /** Esc com a ferramenta Água: solta a escolhida. `false` = nenhuma. */
  soltarEscolhida: () => boolean
  /** O raio (px de mundo) do pincel na mão, para o anel em volta do ponteiro; `null` = sem pincel. */
  raioDoPincel: () => number | null
  destruir: () => void
}

/** A areia de uma água, a da beira e a pintada: só o que ela tem. */
type AreiaDaAgua = Pick<Agua, 'areia' | 'bancos' | 'ilhas'>

/** O gesto do botão apertado. */
type Gesto =
  | { tipo: 'nenhum' }
  /** `reta`: o índice do ponto onde o Ctrl foi apertado (dali o traço sai reto); `null` = mão livre. */
  | { tipo: 'mao'; bruto: RegionPoint[]; reta: number | null }
  | { tipo: 'retangulo'; de: RegionPoint; ate: RegionPoint }
  /** Lago e mar: a caixa de canto a canto (Shift: redonda). Rio: do centro (`de`) ao raio (`ate`). */
  | { tipo: 'circulo'; de: RegionPoint; ate: RegionPoint; redonda: boolean }
  /** Um clique do ponto a ponto: o canto já entrou no apertar; o soltar só termina o toque. */
  | { tipo: 'canto' }
  /** O ponto a ponto sem traçado aberto, apertado numa água (ou com uma escolhida): o soltar escolhe ou solta. */
  | { tipo: 'escolher'; em: RegionPoint }
  /** Uma bolinha da escolhida na mão (`base` = os pontos do começo do arrasto, já com a bolinha nova do meio). */
  /** `anel`: o anel de rio, cuja forma volta ao mapa com o primeiro ponto repetido no fim (`comAnelFechado`). */
  | { tipo: 'bolinha'; id: string; base: RegionPoint[]; antes: RegionPoint[]; marcadas: number[]; k: number; fechada: boolean; anel: boolean; chave: string; mexeu: boolean }
  /**
   * A escolhida inteira na mão; sem mexer, o soltar é um clique (escolhe no ponto).
   * `areia` e `bancos`: a areia do começo, que anda junto (a mesma regra do arrasto do conjunto, `moverAguas`).
   */
  | { tipo: 'mover'; id: string; base: RegionPoint[]; antes: RegionPoint[]; areia: AreiaDaAgua; marcadas: number[]; de: RegionPoint; chave: string; mexeu: boolean }
  /** O pincel que faz um lago ou um mar novo. */
  | { tipo: 'pincel-novo'; raio: number; traco: RegionPoint[] }
  /** O apertar já fez o que tinha de fazer (Alt+clique tirou a bolinha): o soltar não faz nada. */
  | { tipo: 'feito' }
  /** O traço do pincel "Mais água / Menos água" na escolhida. */
  | { tipo: 'pincel-agua'; id: string; mais: boolean; raio: number; traco: RegionPoint[] }
  /** O traço do pincel de areia no mar desenhado (o id) ou no mar do fundo (`null`). */
  /** `mancha`: a prévia lisa está na tela, à espera da água de verdade. */
  | { tipo: 'pincel-areia'; mar: MarDoTraco; modo: 'tirar' | 'por'; raio: number; traco: RegionPoint[]; mancha: boolean }

function corEmNumero(hex: string): number {
  const v = Number.parseInt(hex.slice(1, 7), 16)
  return Number.isFinite(v) ? v : 0x4b87a8
}

/** O canto de chegada com o Shift: o retângulo de lados iguais, no lado maior do arrasto. */
function deLadosIguais(de: RegionPoint, p: RegionPoint): RegionPoint {
  const lado = Math.max(Math.abs(p.x - de.x), Math.abs(p.y - de.y))
  return { x: de.x + Math.sign(p.x - de.x || 1) * lado, y: de.y + Math.sign(p.y - de.y || 1) * lado }
}

/** O retângulo e o ponto a ponto nascem de linhas retas: a curva suave de 4 pontos viraria uma bolha. */
const FORMA_RETA: Partial<Agua> = { reto: true }

/**
 * Os pontos que têm bolinha, pela identidade do objeto: o arrasto troca só os
 * pontos que mexeu, e o desfazer devolve os objetos de antes, então as
 * bolinhas não pulam de lugar depois de um arrasto nem de um Ctrl+Z.
 */
const comBolinha = new WeakSet<RegionPoint>()

/**
 * ANEL DE RIO NAS BOLINHAS (09/12/2026): o último ponto do anel repete o
 * primeiro (`Agua.anel`). Para mexer na forma, o anel vira um contorno fechado
 * sem a repetição: uma bolinha só no encontro das pontas, e a forma volta ao
 * mapa com a repetição de novo (`comAnelFechado`), então arrastar não abre o
 * anel. Anel que já abriu (o último longe do primeiro) segue como rio aberto.
 */
function ehAnelFechado(agua: Agua): boolean {
  const n = agua.pontos.length
  if (agua.tipo !== 'rio' || agua.anel !== true || n < 4) return false
  const a = agua.pontos[0]
  const z = agua.pontos[n - 1]
  return Math.hypot(a.x - z.x, a.y - z.y) < 1
}

/** Os pontos que as bolinhas mexem: no anel fechado, sem o último (a repetição do primeiro). Os mesmos objetos: as marcas das bolinhas valem. */
function pontosDaEdicao(agua: Agua): RegionPoint[] {
  return ehAnelFechado(agua) ? agua.pontos.slice(0, -1) : agua.pontos
}

/** O contorno das bolinhas fecha (lago, mar e o anel de rio)? */
function fechadaNaEdicao(agua: Agua): boolean {
  return agua.tipo !== 'rio' || ehAnelFechado(agua)
}

/** A forma editada de volta ao mapa: no anel, com o primeiro repetido no fim. */
function comAnelFechado(pontos: RegionPoint[], anel: boolean): RegionPoint[] {
  const primeiro = pontos[0]
  return anel && primeiro !== undefined ? [...pontos, { x: primeiro.x, y: primeiro.y }] : pontos
}

/** Quais pontos da água têm bolinha, na ordem do contorno. Só olhar não muda ponto nenhum. */
function bolinhasDa(agua: Agua, grid: number): number[] {
  const fechada = fechadaNaEdicao(agua)
  const pontos = pontosDaEdicao(agua)
  if (agua.reto === true) return pontos.map((_, i) => i)
  const marcadas: number[] = []
  pontos.forEach((p, i) => {
    if (comBolinha.has(p)) marcadas.push(i)
  })
  const ultimo = pontos.length - 1
  if (marcadas.length >= (fechada ? 3 : 2) && (fechada || (marcadas[0] === 0 && marcadas[marcadas.length - 1] === ultimo))) return marcadas
  const novas = bolinhasDaForma(pontos, fechada, grid, false)
  marcarBolinhas(pontos, novas)
  return novas
}

/** Lembra quais pontos da lista nova têm bolinha. */
function marcarBolinhas(pontos: readonly RegionPoint[], marcadas: readonly number[]): void {
  for (const i of marcadas) {
    const p = pontos[i]
    if (p !== undefined) comBolinha.add(p)
  }
}

/** O pincel do painel que vale nesta água: o de água no lago e no mar, o de areia só no mar de água (a lava não tem areia). `null` = bolinhas. */
function pincelDa(agua: Agua): 'agua' | 'areia' | null {
  const pincel = useFerramentaDaAgua.getState().pincel
  if (pincel === 'agua' && agua.tipo !== 'rio') return 'agua'
  if (pincel === 'areia' && agua.tipo === 'mar' && agua.liquido !== 'lava') return 'areia'
  return null
}

const areiaDa = (agua: Agua): AreiaDaAgua => ({ ...(agua.areia === undefined ? {} : { areia: agua.areia }), ...(agua.bancos === undefined ? {} : { bancos: agua.bancos }), ...(agua.ilhas === undefined ? {} : { ilhas: agua.ilhas }) })

/** A areia deslocada, sempre a partir da do começo (o arrasto não acumula erro). */
const areiaAndando = ({ areia, bancos, ilhas }: AreiaDaAgua, dx: number, dy: number): AreiaDaAgua => ({
  ...(areia === undefined ? {} : { areia: areiaMovida(areia, dx, dy) }),
  ...(bancos === undefined ? {} : { bancos: bancosMovidos(bancos, dx, dy) }),
  ...(ilhas === undefined ? {} : { ilhas: bancosMovidos(ilhas, dx, dy) }),
})

export function criarGestoDaAgua(dep: { rascunho: Graphics; avisar: (texto: string) => void; areiaAoVivo?: AreiaAoVivo }): GestoDaAgua {
  let gesto: Gesto = { tipo: 'nenhum' }
  /** A forma que espera o próximo quadro para entrar no mapa (no máximo uma mudança por quadro); `areia` só no mover. */
  let pendente: { id: string; pontos: RegionPoint[]; chave: string; areia: AreiaDaAgua | undefined } | null = null
  let quadro: number | null = null
  /** Cada arrasto tem a sua chave: é um passo só do desfazer, separado do arrasto seguinte. */
  let arrastos = 0
  /** Os cantos do ponto a ponto em construção (fica entre um clique e outro). */
  let cantos: RegionPoint[] = []
  /** Onde o ponteiro estava por último: a prévia do ponto a ponto vai até ele. */
  let cursor: RegionPoint | null = null
  /** Onde o ponteiro estava no último movimento com o botão apertado: o Ctrl e o Shift refazem a prévia ali (`teclas`). */
  let ultimoDoPonteiro: RegionPoint | null = null

  const grid = (): number => useMapStore.getState().map.grid
  const escala = (): number => {
    const s = useMapStore.getState().camera.scale
    return Number.isFinite(s) && s > 0 ? s : 1
  }
  const borda = (): RetanguloDoMapa | null => mapBoundsRect(useMapStore.getState().map)
  const aguasDoPiso = (): readonly Agua[] => {
    const { map, pisoAtivo } = useMapStore.getState()
    return mapaDoPiso(map, pisoAtivo).aguas ?? []
  }
  const formaDoTipo = (): FormaDaAgua => {
    const f = useFerramentaDaAgua.getState()
    // O rio é à mão ou ponto a ponto (pedido de 13/11/2026); o retângulo e o pincel são só do lago e do mar.
    return f.tipo === 'rio' && (f.forma === 'retangulo' || f.forma === 'pincel') ? 'mao' : f.forma
  }
  /** O rascunho é do gesto (traço, retângulo, cantos): o contorno da escolhida espera. A bolinha e o mover desenham a escolhida. */
  const temRascunho = (): boolean =>
    cantos.length > 0 ||
    gesto.tipo === 'mao' ||
    gesto.tipo === 'retangulo' ||
    gesto.tipo === 'circulo' ||
    gesto.tipo === 'canto' ||
    gesto.tipo === 'pincel-novo' ||
    gesto.tipo === 'pincel-agua' ||
    gesto.tipo === 'pincel-areia'

  const escolhidaNoPiso = (): Agua | undefined => {
    const id = useFerramentaDaAgua.getState().escolhida
    return id === null ? undefined : aguasDoPiso().find((a) => a.id === id)
  }

  /** O pincel do painel vale para esta água? Sem ele (ou no rio), a água mostra as bolinhas. */
  const comBolinhas = (agua: Agua): boolean => pincelDa(agua) === null

  const nomeDoTipo = (agua: Agua): string => (agua.tipo === 'rio' ? 'O rio' : agua.tipo === 'mar' ? 'O mar' : 'O lago')

  function descarregar(): void {
    if (quadro !== null) {
      cancelAnimationFrame(quadro)
      quadro = null
    }
    const x = pendente
    pendente = null
    if (x !== null) useMapStore.getState().mudarAgua(x.id, { ...x.areia, pontos: x.pontos }, x.chave)
  }

  /**
   * A forma nova entra no mapa no próximo quadro (a de antes, ainda esperando, é trocada por esta).
   * `areia`: a areia deslocada do mover; sem ela, a areia do mapa fica como está (a bolinha muda só o contorno).
   */
  function mudarNoQuadro(id: string, pontos: RegionPoint[], chave: string, areia?: AreiaDaAgua): void {
    pendente = { id, pontos, chave, areia }
    if (quadro === null)
      quadro = requestAnimationFrame(() => {
        quadro = null
        descarregar()
      })
  }

  function desenharBolinhas(agua: Agua): void {
    const g = dep.rascunho
    const s = escala()
    const marcadas = bolinhasDa(agua, grid())
    const fechada = fechadaNaEdicao(agua)
    const pontos = pontosDaEdicao(agua)
    const faixa = CORNER_HANDLE_KEYLINE_WIDTH / s
    const raio = HANDLE_VISUAL_RADIUS / s
    const raioDoMeio = HANDLE_MIDPOINT_RADIUS / s
    const anel = STROKE_WEIGHT.thin / s
    for (const p of meiosDasBolinhas(pontos, marcadas, fechada, agua.reto === true)) {
      g.circle(p.x, p.y, raioDoMeio + anel / 2 + faixa).fill({ color: CORNER_HANDLE_KEYLINE_COLOR })
      g.circle(p.x, p.y, raioDoMeio).stroke({ width: anel, color: SELECTION_COLOR })
    }
    for (const i of marcadas) {
      const p = pontos[i]
      g.circle(p.x, p.y, raio + faixa).fill({ color: CORNER_HANDLE_KEYLINE_COLOR })
      g.circle(p.x, p.y, raio).fill({ color: SELECTION_COLOR })
    }
  }

  /**
   * Com a escolhida: a bolinha (Alt tira), o meio da linha (cria e arrasta) ou
   * o miolo da água (move tudo). `false` = o apertar não foi em nada dela.
   */
  function comecarNaEscolhida(p: RegionPoint, alt: boolean): boolean {
    const agua = escolhidaNoPiso()
    if (agua === undefined || !comBolinhas(agua)) return false
    const fechada = fechadaNaEdicao(agua)
    const anel = ehAnelFechado(agua)
    const pontos = pontosDaEdicao(agua)
    const reto = agua.reto === true
    const marcadas = bolinhasDa(agua, grid())
    arrastos += 1
    const chave = `forma-${arrastos}`
    const naBolinha = findNearestVertexHandleAt(
      marcadas.map((i) => pontos[i]),
      p,
      escala(),
    )
    if (naBolinha !== null) {
      if (alt) {
        // O anel é contorno fechado: como o lago, precisa de 3 bolinhas para continuar anel.
        const minimo = anel ? 3 : pontosMinimos(agua.tipo)
        const sem = tirarBolinha(pontos, marcadas, naBolinha, fechada, minimo)
        if (sem === null) dep.avisar(`${nomeDoTipo(agua)} precisa de pelo menos ${minimo} bolinhas.`)
        else {
          marcarBolinhas(sem.pontos, sem.marcadas)
          useMapStore.getState().mudarAgua(agua.id, { pontos: comAnelFechado(sem.pontos, anel) })
        }
        gesto = { tipo: 'feito' }
        return true
      }
      gesto = { tipo: 'bolinha', id: agua.id, base: pontos, antes: agua.pontos, marcadas, k: naBolinha, fechada, anel, chave, mexeu: false }
      return true
    }
    const naLinha = alt ? null : findNearestVertexHandleAt(meiosDasBolinhas(pontos, marcadas, fechada, reto), p, escala())
    if (naLinha !== null) {
      const meio = pontoDoMeio(pontos, marcadas, naLinha, fechada)
      if (meio !== null) {
        // Um ponto sem bolinha no meio do caminho: ele ganha a bolinha.
        const novas = [...marcadas.slice(0, naLinha + 1), meio, ...marcadas.slice(naLinha + 1)]
        gesto = { tipo: 'bolinha', id: agua.id, base: pontos, antes: agua.pontos, marcadas: novas, k: naLinha + 1, fechada, anel, chave, mexeu: false }
      } else {
        // As duas bolinhas são vizinhas na lista: um ponto novo entre elas (só entra no mapa se arrastar).
        const depoisDe = marcadas[naLinha]
        const novo = pontoNoMeio(pontos, depoisDe, fechada, reto)
        const base = [...pontos.slice(0, depoisDe + 1), novo, ...pontos.slice(depoisDe + 1)]
        const deslocadas = marcadas.map((i) => (i > depoisDe ? i + 1 : i))
        const novas = [...deslocadas.slice(0, naLinha + 1), depoisDe + 1, ...deslocadas.slice(naLinha + 1)]
        gesto = { tipo: 'bolinha', id: agua.id, base, antes: agua.pontos, marcadas: novas, k: naLinha + 1, fechada, anel, chave, mexeu: false }
      }
      return true
    }
    // Em cima da linha, longe das bolinhas (a costa reta tem bolinhas a até ~14 casas, Floresta 13/11): nasce
    // a bolinha ali, no trecho certo da curva, e já arrasta. A mesma folga de clique da bolinha.
    const aperto = alt ? null : apertoNaLinha(pontos, fechada, reto, p, VERTEX_HANDLE_TOLERANCE / escala())
    if (aperto !== null) {
      const nova = bolinhaNaLinha(pontos, marcadas, aperto, fechada)
      gesto = { tipo: 'bolinha', id: agua.id, base: nova.pontos, antes: agua.pontos, marcadas: nova.marcadas, k: nova.k, fechada, anel, chave, mexeu: false }
      return true
    }
    if (aguaOuAreiaNoPonto([agua], grid(), p.x, p.y) !== null) {
      if (ehOMarDaCidade(useMapStore.getState().map, agua.id)) {
        dep.avisar('O mar da cidade fica no lugar: as casas e as ruas estão nele.')
        gesto = { tipo: 'feito' }
        return true
      }
      gesto = { tipo: 'mover', id: agua.id, base: agua.pontos, antes: agua.pontos, areia: areiaDa(agua), marcadas, de: { x: p.x, y: p.y }, chave, mexeu: false }
      return true
    }
    return false
  }

  /** O contorno da água escolhida (com a ferramenta Água na mão e sem gesto). */
  function desenharEscolhida(): void {
    const g = dep.rascunho
    g.clear()
    if (useMapStore.getState().activeTool !== 'agua') return
    const id = useFerramentaDaAgua.getState().escolhida
    const agua = id === null ? undefined : aguasDoPiso().find((a) => a.id === id)
    if (agua === undefined) return
    const xy = curvaGuardada(agua, grid())
    if (xy.length < 4) return
    g.moveTo(xy[0], xy[1])
    for (let i = 2; i + 1 < xy.length; i += 2) g.lineTo(xy[i], xy[i + 1])
    if (agua.tipo === 'rio') {
      g.stroke({ width: larguraDoRio(agua) * grid(), color: COR_DA_ESCOLHIDA, alpha: 0.18, cap: 'round', join: 'round' })
      g.moveTo(xy[0], xy[1])
      for (let i = 2; i + 1 < xy.length; i += 2) g.lineTo(xy[i], xy[i + 1])
    } else g.closePath()
    g.stroke({ width: Math.max(1.5, grid() * 0.04), color: COR_DA_ESCOLHIDA, alpha: 0.95, join: 'round' })
    if (comBolinhas(agua)) desenharBolinhas(agua)
  }

  /** A área do rascunho (lago e mar): preenchida e contornada na cor do painel. */
  function desenharArea(pts: readonly number[], fechar: boolean): void {
    const g = dep.rascunho
    const cor = corEmNumero(useFerramentaDaAgua.getState().cor)
    g.moveTo(pts[0], pts[1])
    for (let i = 2; i + 1 < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
    if (fechar) {
      g.closePath()
      g.fill({ color: cor, alpha: 0.4 })
    }
    g.stroke({ width: Math.max(1.5, grid() * 0.04), color: cor, alpha: 0.9, join: 'round' })
  }

  function desenharTraco(bruto: readonly RegionPoint[]): void {
    const g = dep.rascunho
    g.clear()
    if (bruto.length === 0) return
    const f = useFerramentaDaAgua.getState()
    const cor = corEmNumero(f.cor)
    const pts = curvaPelosPontos(decimarTraco(bruto, grid() * PASSO_DOS_PONTOS), f.tipo !== 'rio', grid() * AMOSTRA_DA_CURVA)
    if (pts.length < 4) {
      g.circle(bruto[0].x, bruto[0].y, f.tipo === 'rio' ? (f.largura * grid()) / 2 : grid() * 0.1).fill({ color: cor, alpha: 0.5 })
      return
    }
    if (f.tipo === 'rio') {
      g.moveTo(pts[0], pts[1])
      for (let i = 2; i + 1 < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
      g.stroke({ width: f.largura * grid(), color: cor, alpha: 0.55, cap: 'round', join: 'round' })
      return
    }
    desenharArea(pts, true)
  }

  function desenharRetangulo(de: RegionPoint, ate: RegionPoint): void {
    dep.rascunho.clear()
    const r = retanguloDaAgua(de, ate, borda())
    desenharArea(r.flatMap((p) => [p.x, p.y]), true)
  }

  /** O círculo em construção: a água oval (ou redonda) do lago e do mar, ou o anel do rio. */
  function desenharCirculo(de: RegionPoint, ate: RegionPoint, redonda: boolean): void {
    const g = dep.rascunho
    g.clear()
    const f = useFerramentaDaAgua.getState()
    if (f.tipo === 'rio') {
      const anel = anelDoRio(de, ate, 0, borda())
      if (anel === null) return
      const cor = corEmNumero(f.cor)
      g.moveTo(anel[0].x, anel[0].y)
      for (const q of anel.slice(1)) g.lineTo(q.x, q.y)
      g.closePath()
      g.stroke({ width: f.largura * grid(), color: cor, alpha: 0.55, cap: 'round', join: 'round' })
      return
    }
    const contorno = aguaRedonda(de, ate, redonda, 0, borda())
    if (contorno === null) return
    desenharArea(curvaPelosPontos(contorno, true, grid() * AMOSTRA_DA_CURVA), true)
  }

  /** O ponto a ponto aberto: os cantos, a linha até o cursor e a volta ao primeiro (tracejo leve). */
  function desenharCantos(): void {
    const g = dep.rascunho
    g.clear()
    if (cantos.length === 0) return
    const b = borda()
    const pts = cantos.map((c) => naBordaDoMapa(c, b))
    if (cursor !== null) pts.push(naBordaDoMapa(cursor, b))
    const f = useFerramentaDaAgua.getState()
    const cor = corEmNumero(f.cor)
    if (f.tipo === 'rio') {
      // O rio ponto a ponto sai em curva suave pelos pontos, na largura do painel.
      const curva = curvaPelosPontos(pts, false, grid() * AMOSTRA_DA_CURVA)
      if (curva.length >= 4) {
        g.moveTo(curva[0], curva[1])
        for (let i = 2; i + 1 < curva.length; i += 2) g.lineTo(curva[i], curva[i + 1])
        g.stroke({ width: f.largura * grid(), color: cor, alpha: 0.55, cap: 'round', join: 'round' })
      }
    } else {
      const xy = pts.flatMap((p) => [p.x, p.y])
      if (pts.length >= 3) desenharArea(xy, true)
      else if (pts.length === 2) desenharArea(xy, false)
    }
    const raio = 3.5 / escala()
    for (const c of cantos) {
      const p = naBordaDoMapa(c, b)
      g.circle(p.x, p.y, raio + 1.5 / escala()).fill({ color: 0x1e1e1e, alpha: 0.85 })
      g.circle(p.x, p.y, raio).fill({ color: cor })
    }
  }

  const raioDoPainel = (): number => (useFerramentaDaAgua.getState().tamanho * grid()) / 2

  /** O pincel do painel: na água escolhida (o id) ou no mar do fundo (`null`), e o raio em px de mundo. `null` = bolinhas (ou o rio). */
  function pincelNaMao(): { qual: 'agua' | 'areia'; mar: MarDoTraco; raio: number } | null {
    const raio = raioDoPainel()
    const agua = escolhidaNoPiso()
    if (agua === undefined) return pintandoOFundo() ? { qual: 'areia', mar: null, raio } : null
    const qual = pincelDa(agua)
    return qual === null ? null : { qual, mar: agua.id, raio }
  }

  /** A cor do rascunho de cada pincel: a água que cresce, o escuro que come, a grama e a areia. */
  function corDoGesto(g: Gesto): number {
    if (g.tipo === 'pincel-areia') return g.modo === 'tirar' ? COR_DO_TIRAR_AREIA : COR_DO_POR_AREIA
    if (g.tipo === 'pincel-agua' && !g.mais) return COR_DO_MENOS
    const agua = escolhidaNoPiso()
    return corEmNumero(agua === undefined ? useFerramentaDaAgua.getState().cor : agua.cor)
  }

  /** A escolhida e, por cima, o traço do pincel. */
  function desenharPincelada(traco: readonly RegionPoint[], raio: number, cor: number, alpha = 0.5): void {
    desenharEscolhida()
    const g = dep.rascunho
    if (traco.length === 1) {
      g.circle(traco[0].x, traco[0].y, raio).fill({ color: cor, alpha })
      return
    }
    g.moveTo(traco[0].x, traco[0].y)
    for (const q of traco.slice(1)) g.lineTo(q.x, q.y)
    g.stroke({ width: raio * 2, color: cor, alpha, cap: 'round', join: 'round' })
  }

  /** O traço do pincel de areia: a própria água o desenha como areia pronta; enquanto ela não chega à placa, uma mancha lisa. */
  function desenharAreia(g: Extract<Gesto, { tipo: 'pincel-areia' }>): void {
    const agua = aguasDoPiso().find((a) => a.id === g.mar)
    if (dep.areiaAoVivo?.mostrar(g.mar, tracoAoVivo(agua, g.modo, g.raio, g.traco, grid())) !== true) {
      desenharPincelada(g.traco, g.raio, corDoGesto(g), g.modo === 'por' ? 1 : 0.5)
      g.mancha = true
    } else if (g.mancha) {
      desenharEscolhida()
      g.mancha = false
    }
  }

  /** O traço solto: a forma nova da escolhida, num passo do desfazer, com o porquê quando algo não ficou. */
  function aplicarPincelDeAgua(id: string, mais: boolean, raio: number, traco: readonly RegionPoint[]): void {
    const agua = aguasDoPiso().find((a) => a.id === id)
    if (agua === undefined) return
    const { map } = useMapStore.getState()
    if (ehOCanal(map, agua)) {
      dep.avisar('O canal da capital fica como nasceu: as pontes e as ruas estão nele.')
      return
    }
    if (marComTerra(map)?.id === id) {
      // O mar da cidade é o mapa inteiro com as terras dentro: o traço muda a margem, e a cidade se acerta com ela.
      const casa = map.cidade?.grade ?? map.grid
      fazerNaCidade({ tipo: 'puxarABeira', traco: traco.map((p): readonly [number, number] => [p.x / casa, p.y / casa]), faz: mais ? 'agua' : 'terra', jeito: 'pincel', tamanho: (raio * 2) / casa, beira: 'praia' })
      return
    }
    const nome = agua.tipo === 'mar' ? 'O mar' : 'O lago'
    const r = aguaComPincel(curvaDaAgua(agua, grid()), traco, raio, mais, grid(), borda(), PONTOS_MAX)
    if (r.pontos === null) {
      dep.avisar(`${nome} sumiria inteiro. Para tirar a água, use Apagar.`)
      return
    }
    // Mais água também cobre a areia pintada por onde passou.
    const bancos = mais ? bancosComPincel(agua.bancos, traco, raio, false, grid()).bancos : agua.bancos
    useMapStore.getState().mudarAgua(id, { pontos: r.pontos, reto: undefined, bancos })
    if (r.partiu) dep.avisar(`${nome} partiu em pedaços: ficou o maior.`)
    else if (r.buraco && agua.tipo === 'mar' && agua.liquido !== 'lava') dep.avisar('O mar não fica com buraco no meio. Para fazer uma ilha, use o Pincel de areia.')
    else if (r.buraco) dep.avisar(`${nome} não fica com buraco no meio: o furo foi fechado.`)
  }

  function escolherNoPonto(p: RegionPoint): void {
    const agua = aguaOuAreiaNoPonto(aguasDoPiso(), grid(), p.x, p.y)
    useFerramentaDaAgua.getState().escolher(agua === null ? null : agua.id)
  }

  /** O mato que o painel mostra para a próxima água; igual ao da cena, ou desligado nela, não vai no dado. */
  function matoDaNova(escolha: Agua['mato'], corPronta: string | null): Pick<Agua, 'mato'> {
    const { bordas } = useMapStore.getState().map
    const vale = matoDaAguaNova(bordas, escolha, corPronta)
    const mato = vale === null ? undefined : escolhaParaGravar(bordas, vale)
    return mato === undefined ? {} : { mato }
  }

  /**
   * A água nova, com o que o painel diz, no mapa e escolhida. A LAVA nasce
   * barrando a passagem (decisão do mestre de 15/11/2026; ele desliga no painel)
   * e sem `corPronta` (o arquivo só guarda a da água; a da lava é a própria cor).
   */
  function porAguaNova(pontos: RegionPoint[], extra: Partial<Agua>): void {
    const f = useFerramentaDaAgua.getState()
    const agua: Agua = {
      id: crypto.randomUUID(),
      tipo: f.tipo,
      pontos: pontos.map((p) => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 })),
      cor: f.cor,
      ...(f.liquido === 'lava' ? { liquido: 'lava' as const, barra: true as const } : {}),
      ...(f.liquido !== 'lava' && f.corPronta !== null && ehCorProntaDaAgua(f.corPronta) ? { corPronta: f.corPronta } : {}),
      ...(f.tipo === 'rio' ? { largura: f.largura } : {}),
      velocidade: f.velocidade,
      ondas: f.ondas,
      espuma: f.espuma,
      ...f.viva,
      ...(f.liquido === 'lava' && f.dano !== undefined ? { dano: f.dano } : {}),
      ...(f.liquido === 'lava' ? {} : matoDaNova(f.mato, f.corPronta)),
      ...extra,
    }
    useMapStore.getState().porAgua(agua)
    f.escolher(agua.id)
  }

  function criarDaMao(bruto: readonly RegionPoint[]): void {
    const f = useFerramentaDaAgua.getState()
    const b = borda()
    const pontos = decimarTraco(
      bruto.map((p) => naBordaDoMapa(p, b)),
      grid() * PASSO_DOS_PONTOS,
    )
    if (pontos.length < pontosMinimos(f.tipo)) {
      dep.avisar(f.tipo === 'rio' ? 'Arraste um pouco mais para traçar o rio.' : 'Arraste o contorno em volta da área para fechar o lago ou o mar.')
      return
    }
    porAguaNova(pontos, {})
  }

  /** A área pintada vira o contorno do lago ou do mar novo. */
  function criarDoPincel(traco: readonly RegionPoint[], raio: number): void {
    const casa = grid()
    const area = { tipo: 'pincel', traco: traco.map((p) => [p.x / casa, p.y / casa] as const), tamanho: (raio * 2) / casa } as const
    const contorno = contornoQueCabe(area, casa, CANTOS_SEM_PAREDE)
    if (contorno === null) dep.avisar(TRACO_COMPRIDO)
    else criarDaMao(contorno)
  }

  function criarRetangulo(de: RegionPoint, ate: RegionPoint): void {
    const r = retanguloDaAgua(de, ate, borda())
    const minimo = grid() * CLIQUE_ATE
    if (r[1].x - r[0].x < minimo || r[2].y - r[1].y < minimo) {
      dep.avisar('O retângulo ficou fino demais: arraste de um canto ao outro.')
      return
    }
    porAguaNova(r, FORMA_RETA)
  }

  /** O círculo solto: o lago ou o mar redondo, ou o anel do rio, com o porquê quando ficou pequeno demais. */
  function criarCirculo(de: RegionPoint, ate: RegionPoint, redonda: boolean): void {
    const f = useFerramentaDaAgua.getState()
    if (f.tipo === 'rio') {
      const anel = anelDoRio(de, ate, raioMinimoDoAnel(f.largura * grid(), grid()), borda())
      if (anel === null) {
        dep.avisar('O anel ficou pequeno para a largura do rio: arraste do centro mais para fora.')
        return
      }
      porAguaNova(anel, { anel: true })
      return
    }
    const contorno = aguaRedonda(de, ate, redonda, grid() * CLIQUE_ATE, borda())
    if (contorno === null) {
      dep.avisar('O círculo ficou fino demais: arraste de um canto ao outro.')
      return
    }
    porAguaNova(contorno, {})
  }

  function extensao(pts: readonly RegionPoint[]): number {
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    for (const p of pts) {
      x0 = Math.min(x0, p.x)
      y0 = Math.min(y0, p.y)
      x1 = Math.max(x1, p.x)
      y1 = Math.max(y1, p.y)
    }
    return Math.max(x1 - x0, y1 - y0)
  }

  const cantosFechados = (): RegionPoint[] =>
    cantosDoPontoAPonto(cantos, borda(), CANTOS_JUNTOS_PX / escala(), useFerramentaDaAgua.getState().tipo !== 'rio')

  function fecharPontoAPonto(): void {
    if (cantos.length === 0) return
    const pontos = cantosFechados()
    const f = useFerramentaDaAgua.getState()
    const minimo = pontosMinimos(f.tipo)
    if (pontos.length < minimo) {
      const faltam = minimo - pontos.length
      const oQue = f.tipo === 'rio' ? 'O rio precisa de 2 pontos para terminar' : `O ${f.tipo === 'mar' ? 'mar' : 'lago'} precisa de 3 cantos para fechar`
      dep.avisar(`${oQue}: ${faltam === 1 ? 'falta 1' : `faltam ${faltam}`}.`)
      return
    }
    cantos = []
    gesto = { tipo: 'nenhum' }
    // O rio segue a ordem dos cliques (a correnteza) e é curva suave; o lago e o mar de cantos são retos.
    porAguaNova(pontos, f.tipo === 'rio' ? {} : FORMA_RETA)
    desenharEscolhida()
  }

  // O contorno da escolhida segue o mapa, a escolha e a ferramenta.
  const soltarMapa = useMapStore.subscribe((s, antes) => {
    if (temRascunho()) return
    // O zoom muda o tamanho das bolinhas no mundo (elas têm tamanho fixo na tela).
    const zoom = s.camera.scale !== antes.camera.scale && s.activeTool === 'agua' && useFerramentaDaAgua.getState().escolhida !== null
    if (zoom || s.map !== antes.map || s.pisoAtivo !== antes.pisoAtivo || s.activeTool !== antes.activeTool) {
      if (s.activeTool === 'agua' || antes.activeTool === 'agua') desenharEscolhida()
    }
  })
  const soltarEscolha = useFerramentaDaAgua.subscribe((s, antes) => {
    if (s.areiaNoFundo !== antes.areiaNoFundo) dep.areiaAoVivo?.avisarDoPincel()
    if (!temRascunho() && (s.escolhida !== antes.escolhida || s.pincel !== antes.pincel)) desenharEscolhida()
  })

  const api: GestoDaAgua = {
    comecar(p, alt) {
      ultimoDoPonteiro = { x: p.x, y: p.y }
      // Fase 4: Chão travado segura a água desde o aperto (nada de prévia que volta ao soltar).
      const travada = camadaTravada(useMapStore.getState().map, CAMADA_DA_AGUA)
      if (travada !== null) {
        avisarCamadaTravada(travada)
        return
      }
      const pincel = cantos.length === 0 ? pincelNaMao() : null
      if (pincel !== null) {
        // Alt troca o modo do painel só neste traço, lido no começo.
        const f = useFerramentaDaAgua.getState()
        const traco = [{ x: p.x, y: p.y }]
        if (pincel.qual === 'agua' && pincel.mar !== null) {
          gesto = { tipo: 'pincel-agua', id: pincel.mar, mais: (f.modoDaAgua === 'mais') !== alt, raio: pincel.raio, traco }
          desenharPincelada(traco, pincel.raio, corDoGesto(gesto))
          return
        }
        const mar = pincel.mar ?? marDebaixo(aguasDoPiso(), grid(), p)
        gesto = { tipo: 'pincel-areia', mar, modo: (f.modoDaAreia === 'tirar') !== alt ? 'tirar' : 'por', raio: pincel.raio, traco, mancha: false }
        desenharAreia(gesto)
        return
      }
      if (cantos.length === 0 && comecarNaEscolhida(p, alt)) return
      const forma = formaDoTipo()
      if (forma === 'pontos') {
        if (cantos.length === 0) {
          // Sem traçado aberto, o clique numa água a escolhe (e com uma escolhida, o clique fora a solta).
          const naAgua = aguaOuAreiaNoPonto(aguasDoPiso(), grid(), p.x, p.y)
          if (naAgua !== null || useFerramentaDaAgua.getState().escolhida !== null) {
            gesto = { tipo: 'escolher', em: { x: p.x, y: p.y } }
            return
          }
        }
        cantos = [...cantos, { x: p.x, y: p.y }]
        cursor = { x: p.x, y: p.y }
        gesto = { tipo: 'canto' }
        desenharCantos()
        return
      }
      if (forma === 'pincel') {
        gesto = { tipo: 'pincel-novo', raio: raioDoPainel(), traco: [{ x: p.x, y: p.y }] }
        desenharPincelada(gesto.traco, gesto.raio, corDoGesto(gesto))
        return
      }
      if (forma === 'retangulo') {
        gesto = { tipo: 'retangulo', de: { x: p.x, y: p.y }, ate: { x: p.x, y: p.y } }
        desenharRetangulo(gesto.de, gesto.ate)
        return
      }
      if (forma === 'circulo') {
        gesto = { tipo: 'circulo', de: { x: p.x, y: p.y }, ate: { x: p.x, y: p.y }, redonda: false }
        return
      }
      gesto = { tipo: 'mao', bruto: [{ x: p.x, y: p.y }], reta: null }
      desenharTraco(gesto.bruto)
    },
    mover(p, teclas = {}) {
      ultimoDoPonteiro = { x: p.x, y: p.y }
      if (gesto.tipo === 'mao' && teclas.ctrl === true) {
        // RIO RETO: o Ctrl prende o ponto de agora; dali até o cursor, reta.
        if (gesto.reta === null) gesto.reta = gesto.bruto.length - 1
        gesto.bruto = tracoComReta(gesto.bruto, gesto.reta, p, grid() * PASSO_DA_RETA)
        desenharTraco(gesto.bruto)
      } else if (gesto.tipo === 'mao') {
        // Soltou o Ctrl: a reta fica, e o traço segue à mão dali.
        gesto.reta = null
        const u = gesto.bruto[gesto.bruto.length - 1]
        if (Math.hypot(p.x - u.x, p.y - u.y) < grid() * 0.08) return
        gesto.bruto.push({ x: p.x, y: p.y })
        desenharTraco(gesto.bruto)
      } else if (gesto.tipo === 'retangulo') {
        gesto.ate = teclas.shift === true ? deLadosIguais(gesto.de, p) : { x: p.x, y: p.y }
        desenharRetangulo(gesto.de, gesto.ate)
      } else if (gesto.tipo === 'circulo') {
        gesto.ate = { x: p.x, y: p.y }
        gesto.redonda = teclas.shift === true
        desenharCirculo(gesto.de, gesto.ate, gesto.redonda)
      } else if (gesto.tipo === 'canto') {
        cursor = { x: p.x, y: p.y }
        desenharCantos()
      } else if (gesto.tipo === 'bolinha') {
        gesto.mexeu = true
        // A bolinha para na borda do mapa, como o ponto do traço novo.
        const pontos = arrastarBolinha(gesto.base, gesto.marcadas, gesto.k, naBordaDoMapa(p, borda()), gesto.fechada)
        marcarBolinhas(pontos, gesto.marcadas)
        mudarNoQuadro(gesto.id, comAnelFechado(pontos, gesto.anel), gesto.chave)
      } else if (gesto.tipo === 'pincel-agua' || gesto.tipo === 'pincel-areia' || gesto.tipo === 'pincel-novo') {
        const u = gesto.traco[gesto.traco.length - 1]
        // Um ponto a cada quarto de raio: o traço não guarda cada passo do mouse.
        if (Math.hypot(p.x - u.x, p.y - u.y) < gesto.raio / 4) return
        gesto.traco.push({ x: p.x, y: p.y })
        if (gesto.tipo === 'pincel-areia') desenharAreia(gesto)
        else desenharPincelada(gesto.traco, gesto.raio, corDoGesto(gesto))
      } else if (gesto.tipo === 'mover') {
        if (!gesto.mexeu && Math.hypot(p.x - gesto.de.x, p.y - gesto.de.y) < grid() * CLIQUE_ATE) return
        gesto.mexeu = true
        const dx = p.x - gesto.de.x
        const dy = p.y - gesto.de.y
        const pontos = moverForma(gesto.base, dx, dy)
        marcarBolinhas(pontos, gesto.marcadas)
        mudarNoQuadro(gesto.id, pontos, gesto.chave, areiaAndando(gesto.areia, dx, dy))
      }
    },
    soltar(p, teclas = {}) {
      const g = gesto
      gesto = { tipo: 'nenhum' }
      if (g.tipo === 'canto') {
        // O clique no primeiro canto do lago e do mar fecha, como no Polígono de toda ferramenta. O rio é aberto.
        const ultimo = cantos[cantos.length - 1]
        const noPrimeiro = cantos.length > pontosMinimos('lago') && Math.hypot(ultimo.x - cantos[0].x, ultimo.y - cantos[0].y) * escala() <= CANTOS_JUNTOS_PX
        if (noPrimeiro && useFerramentaDaAgua.getState().tipo !== 'rio') fecharPontoAPonto()
        else desenharCantos()
        return
      }
      if (g.tipo === 'bolinha' || g.tipo === 'mover') {
        descarregar()
        // O mover sem mexer é um clique: escolhe a água de cima no ponto (pode ser outra).
        if (g.tipo === 'mover' && !g.mexeu) escolherNoPonto(g.de)
        desenharEscolhida()
        return
      }
      if (g.tipo === 'pincel-agua' || g.tipo === 'pincel-areia') {
        if (p !== null) g.traco.push({ x: p.x, y: p.y })
        if (g.tipo === 'pincel-agua') aplicarPincelDeAgua(g.id, g.mais, g.raio, g.traco)
        else {
          const mudou = pintarAreia(g.mar, g.modo, g.raio, g.traco, dep.avisar)
          dep.areiaAoVivo?.soltar(g.mar, mudou)
        }
        desenharEscolhida()
        return
      }
      if (g.tipo === 'feito') {
        desenharEscolhida()
        return
      }
      if (g.tipo === 'mao') {
        if (p !== null && teclas.ctrl === true) g.bruto = tracoComReta(g.bruto, g.reta ?? g.bruto.length - 1, p, grid() * PASSO_DA_RETA)
        else if (p !== null) g.bruto.push({ x: p.x, y: p.y })
        if (extensao(g.bruto) < grid() * CLIQUE_ATE) escolherNoPonto(g.bruto[0])
        else criarDaMao(g.bruto)
      } else if (g.tipo === 'escolher') {
        escolherNoPonto(g.em)
      } else if (g.tipo === 'pincel-novo') {
        if (p !== null) g.traco.push({ x: p.x, y: p.y })
        // Um clique numa água a escolhe, e com uma escolhida a solta; no chão, pinta uma poça do tamanho do pincel.
        const clique = extensao(g.traco) < grid() * CLIQUE_ATE
        if (clique && (useFerramentaDaAgua.getState().escolhida !== null || aguaOuAreiaNoPonto(aguasDoPiso(), grid(), g.traco[0].x, g.traco[0].y) !== null)) escolherNoPonto(g.traco[0])
        else criarDoPincel(g.traco, g.raio)
      } else if (g.tipo === 'retangulo') {
        const ate = p === null ? g.ate : teclas.shift === true ? deLadosIguais(g.de, p) : p
        if (extensao([g.de, ate]) < grid() * CLIQUE_ATE) escolherNoPonto(g.de)
        else criarRetangulo(g.de, ate)
      } else if (g.tipo === 'circulo') {
        const ate = p ?? g.ate
        if (extensao([g.de, ate]) < grid() * CLIQUE_ATE) escolherNoPonto(g.de)
        else criarCirculo(g.de, ate, p === null ? g.redonda : teclas.shift === true)
      }
      desenharEscolhida()
    },
    teclas(teclas) {
      // Só o traço à mão (Ctrl), o círculo e o retângulo (Shift) leem as teclas; o resto espera o mouse andar.
      if (ultimoDoPonteiro === null || (gesto.tipo !== 'mao' && gesto.tipo !== 'circulo' && gesto.tipo !== 'retangulo')) return
      api.mover(ultimoDoPonteiro, teclas)
    },
    pairar(p) {
      cursor = { x: p.x, y: p.y }
      if (cantos.length > 0) desenharCantos()
    },
    cantosDoTracado: () => (cantos.length === 0 ? 0 : cantosFechados().length),
    fecharPontoAPonto,
    tirarUltimoCanto() {
      if (cantos.length === 0) return
      cantos = cantos.slice(0, -1)
      if (cantos.length > 0) desenharCantos()
      else desenharEscolhida()
    },
    cancelar() {
      const g = gesto
      if (g.tipo === 'bolinha' || g.tipo === 'mover') {
        // Esc no meio do arrasto: a forma volta à do começo, no mesmo passo do desfazer.
        pendente = null
        descarregar()
        // O mover devolve também a areia do começo.
        if (g.mexeu) useMapStore.getState().mudarAgua(g.id, { ...(g.tipo === 'mover' ? g.areia : {}), pontos: g.antes }, g.chave)
      }
      if (g.tipo === 'pincel-areia') dep.areiaAoVivo?.soltar(g.mar, false)
      if (!temRascunho() && g.tipo === 'nenhum') return
      gesto = { tipo: 'nenhum' }
      cantos = []
      desenharEscolhida()
    },
    emGesto: () => gesto.tipo !== 'nenhum',
    redesenhar() {
      if (cantos.length > 0) desenharCantos()
      else if (gesto.tipo === 'nenhum') desenharEscolhida()
    },
    apagarEscolhida() {
      const id = useFerramentaDaAgua.getState().escolhida
      if (id === null || !aguasDoPiso().some((a) => a.id === id)) return false
      useMapStore.getState().apagarAgua(id)
      useFerramentaDaAgua.getState().escolher(null)
      return true
    },
    raioDoPincel() {
      const pincel = pincelNaMao()
      if (pincel !== null) return pincel.raio
      return escolhidaNoPiso() === undefined && formaDoTipo() === 'pincel' ? raioDoPainel() : null
    },
    soltarEscolhida() {
      const f = useFerramentaDaAgua.getState()
      // Sem água escolhida, o Esc guarda o pincel do mar do fundo.
      if (f.escolhida === null && !pintandoOFundo()) return false
      if (f.escolhida === null) f.setAreiaNoFundo(false)
      else f.escolher(null)
      return true
    },
    destruir() {
      if (quadro !== null) cancelAnimationFrame(quadro)
      quadro = null
      pendente = null
      soltarMapa()
      soltarEscolha()
      gesto = { tipo: 'nenhum' }
      cantos = []
    },
  }
  return api
}
