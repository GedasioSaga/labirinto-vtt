/**
 * O RELEVO COM ALTURA NA TELA DA JOGADORA: só as células e os pedaços de passagem que o recorte trouxe, sob a máscara do que ela
 * conhece. O que ela não conhece é pintado como a célula vista mais perto, e a pedra continua até sumir na névoa.
 *
 * De baixo, a névoa corta na beira do chão de cima; `faixasDaBeira` descobre um palmo do outro lado, onde passa a borda clara.
 */
import { Container, Graphics } from 'pixi.js'
import type { Cortina } from '../../lib/agua/cachoeira'
import { quedasDoAndar } from '../../lib/agua/cachoeiraNoRelevo'
import { tokenRadiusOf } from '../../lib/doorReach'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { Caixa } from '../../lib/texturas'
import { LATAO } from '../../pixi/bairro/riscos'
import { criarPonteSobreAFicha } from '../../pixi/caverna/ponteSobreAFicha'
import { criarPlacas } from '../../pixi/relevo/placasDoRelevo'
import { doQueOChaoDepende, quemPassaEmbaixo, reservasDoAndar } from '../../pixi/relevo/relevoDoMapa'
import { criarRelevoNoPalco, type RelevoNoPalco } from '../../pixi/relevo/relevoNoPalco'
import { SEM_ROCHA_SOZINHA } from '../../regras/caverna/gestos'
import { cadaCelula, medidaDaMalha, type MedidaDaMalha } from '../../regras/caverna/malha'
import { lerBlocoDeTrilhos } from '../../regras/ferrovia/blocoDeTrilhos'
import { quedaPerto } from '../../regras/relevo/altura'
import { pecasDoRelevo, relevosDoMapa, soORelevo, type RelevoDePe } from '../../regras/relevo/dePe'
import { celulaEm } from '../../regras/relevo/malha'
import { dizerQueda, NAO_DA_PARA_VER_O_FUNDO } from '../../regras/relevo/medidas'
import { comOVoo } from '../../regras/veiculo/noAr'
import type { RelevoParaPintar } from '../../texturas/relevo/cenaDaPintura'
import { materialDoChaoPintado, relevoParaPintar } from '../../texturas/relevo/daMalha'
import type { MapData, RegionPoint } from '../../types/map'
import { faixaDaCaverna } from './cavernaNaCena'
import { prefersReducedMotion } from './constantes'
import { faixasDasParedes, SEM_FAIXAS, type FaixaDaRocha } from './facesDaRocha'

/** Quanto do chão de cima aparece para quem está embaixo, em quadrados: a borda clara. Do lado de baixo, só um fio. */
const BEIRA_A_VISTA = 0.75
const DO_LADO_DE_BAIXO = 0.06
/** A que distância da linha se pergunta qual lado é o alto: dentro da célula encostada nela. */
const NA_CELULA = 0.24
/** A placa fica acima da que conta os quadrados do arrasto, em px da tela. */
const ACIMA_DA_FICHA_PX = 46

export interface AlturasNaCena {
  atualizar: (map: MapData) => void
  ajustarAVista: (vista: Caixa | null) => void
  /** O tamanho da queda ao lado da ficha que ela arrasta. `null` = soltou. */
  dizerAQueda: (map: MapData, arrasto: (RegionPoint & { readonly tokenId: string }) | null, escala: number) => void
  /** As faixas da beira que a última névoa descobriu. */
  naNevoa: readonly FaixaDaRocha[]
}

const deCadaRelevo = new WeakMap<RelevoDePe, readonly FaixaDaRocha[]>()

const relevoDela = (map: MapData): RelevoDePe | undefined => (map.alturasVistas === undefined ? undefined : relevosDoMapa(soORelevo(map)).at(0))

/** As quedas dos rios do recorte, no relevo que ela já viu: a que ela não conhece não existe aqui. */
export const quedasDela = (map: MapData): readonly Cortina[] => quedasDoAndar(relevoDela(map), map.grid, map.aguas)

/** O mesmo, com os níveis da caverna: é por ele que ela anda e olha. */
const alturasDela = (map: MapData): RelevoDePe | undefined => (map.alturasVistas === undefined && map.cavernaVista === undefined ? undefined : relevosDoMapa(map).at(0))

/** O palmo de chão alto junto de cada beira que ela conhece, do relevo e da caverna, sem vão na quina. O mesmo relevo devolve a MESMA lista. */
export function faixasDaBeira(map: MapData): readonly FaixaDaRocha[] {
  const r = alturasDela(map)
  if (r === undefined) return SEM_FAIXAS
  const prontas = deCadaRelevo.get(r)
  if (prontas !== undefined) return prontas
  const { malha: M, grade } = r
  const altura = (x: number, y: number): number => {
    const q = celulaEm(M, x / grade, y / grade)
    return q < 0 ? 0 : M.H[q]
  }
  const naEscada = ({ x, y }: RegionPoint): boolean => [-NA_CELULA, NA_CELULA].some((dy) => [-NA_CELULA, NA_CELULA].some((dx) => {
    const q = celulaEm(M, x / grade + dx, y / grade + dy)
    return q >= 0 && M.pass[q] !== 0
  }))
  // Com o alto à direita, como a rocha.
  const viradas = r.linhas.olhar.flatMap(({ x1, y1, x2, y2 }) => {
    const comprido = Math.hypot(x2 - x1, y2 - y1)
    if (comprido < 1e-6) return []
    const [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2]
    const [nx, ny] = [(-(y2 - y1) / comprido) * grade, ((x2 - x1) / comprido) * grade]
    const [deUm, doOutro] = [altura(mx + nx * NA_CELULA, my + ny * NA_CELULA), altura(mx - nx * NA_CELULA, my - ny * NA_CELULA)]
    if (deUm === doOutro) return []
    return [deUm > doOutro ? { x1, y1, x2, y2 } : { x1: x2, y1: y2, x2: x1, y2: y1 }]
  })
  const faixas = faixasDasParedes(viradas, grade, { fundo: BEIRA_A_VISTA, aberto: DO_LADO_DE_BAIXO, firme: naEscada })
  deCadaRelevo.set(r, faixas)
  return faixas
}

/** Ela recebe o trilho pronto, e não a linha: o mato do relevo sai do leito pelos dormentes. */
function semMatoNoTrilho(reservas: Uint8Array, { trilhosVistos = [], grid }: MapData, grade: number, medida: MedidaDaMalha): Uint8Array {
  if (trilhosVistos.length === 0) return reservas
  const bits = reservas.slice()
  for (const { x, y, comp } of trilhosVistos.flatMap((b) => lerBlocoDeTrilhos(b, grid).dormentes)) {
    const [cx, cy, meio] = [x / grade, y / grade, (comp * grid) / grade / 2]
    cadaCelula(medida, [cx - meio, cy - meio, cx + meio, cy + meio], (q) => { if (bits[q] === 0) bits[q] = SEM_ROCHA_SOZINHA })
  }
  return bits
}

function relevoDoRecorte(map: MapData): RelevoParaPintar | null {
  const { caraDasAlturas } = map
  const r = relevoDela(map)
  if (r === undefined || caraDasAlturas === undefined) return null
  const { grade, base, cara, nevoaDe, passagens } = caraDasAlturas
  // O recorte é de um andar só, e cada peça diz qual: vale o da primeira.
  const piso = pisoDe(map.regions[0] ?? map.floor[0] ?? map.walls[0] ?? map.tokens[0] ?? {})
  const medida = medidaDaMalha(map, grade)
  return relevoParaPintar(r.malha, { grade, base, cara, nevoaDe, reservas: semMatoNoTrilho(reservasDoAndar(map, piso, grade, medida), map, grade, medida), chaoPintado: materialDoChaoPintado(map), trechos: passagens })
}

export type FaixaDasAlturas =
  | 'relevoBaseMask' | 'relevoBase' | 'relevoChaoMask' | 'relevoChao' | 'relevoPedraMask' | 'relevoPedra'
  | 'relevoPontesMask' | 'relevoPontes' | 'relevoPontesPorCimaMask' | 'relevoPontesPorCima'

/** O pintor só nasce na primeira célula: a cena sem relevo não paga. */
export function montarAlturasNaCena(el: HTMLElement, mascaras: { readonly conhecido: Graphics; readonly visao: Graphics }, pedir: () => void): { readonly faixas: Readonly<Record<FaixaDasAlturas, Container>>; readonly alturas: AlturasNaCena } {
  const [base, chao, pedra, pontes] = ['relevoBase', 'relevoChao', 'relevoPedra', 'relevoPontes'].map((nome) => faixaDaCaverna(nome, mascaras.conhecido))
  const porCima = faixaDaCaverna('relevoPontesPorCima', mascaras.visao)
  // A placa é da ficha dela: fica fora da máscara.
  const placa = criarPlacas()
  const acimaDasFichas = new Container({ label: 'relevoPontesPorCima' })
  acimaDasFichas.eventMode = 'none'
  acimaDasFichas.interactiveChildren = false
  acimaDasFichas.addChild(porCima.no, placa.camada)
  const daCaverna = criarPonteSobreAFicha()
  porCima.no.addChild(daCaverna.no)
  let comRelevo = false
  let naCaverna: readonly unknown[] = []
  let palco: RelevoNoPalco | null = null
  let vista: Caixa | null = null
  let desenhado: readonly unknown[] = []
  let fichas: MapData['tokens'] | null = null
  let comPlaca = false
  const contar = (): void => {
    const conta = palco?.conta()
    el.dataset.azulejosDoRelevo = String(conta?.naVista ?? 0)
    el.dataset.relevoFaltam = String(conta?.faltam ?? 0)
  }
  function nascer(): RelevoNoPalco {
    const novo = criarRelevoNoPalco({
      semMovimento: prefersReducedMotion,
      aoMudar: () => {
        contar()
        pedir()
      },
    })
    novo.ajustarAVista(vista)
    base.no.addChild(novo.base)
    chao.no.addChild(novo.chao)
    pedra.no.addChild(novo.pedra)
    pontes.no.addChild(novo.pontes)
    porCima.no.addChild(novo.pontesPorCima)
    return novo
  }
  pedra.no.on('destroyed', () => palco?.destruir())
  return {
    faixas: {
      relevoBaseMask: base.mascara,
      relevoBase: base.no,
      relevoChaoMask: chao.mascara,
      relevoChao: chao.no,
      relevoPedraMask: pedra.mascara,
      relevoPedra: pedra.no,
      relevoPontesMask: pontes.mascara,
      relevoPontes: pontes.no,
      relevoPontesPorCimaMask: porCima.mascara,
      relevoPontesPorCima: acimaDasFichas,
    },
    alturas: {
      atualizar(map) {
        const { caraDaCaverna } = map
        const daVez = [map.id, map.tokens, map.cavernaVista, caraDaCaverna, map.regions]
        if (daVez.some((v, i) => v !== naCaverna[i])) {
          naCaverna = daVez
          if (daCaverna.atualizar(map, null, caraDaCaverna === undefined ? null : { ...caraDaCaverna, passagens: caraDaCaverna.passagens ?? [] })) pedir()
          porCima.no.visible = comRelevo || daCaverna.no.children.length > 0
        }
        const agora = [map.id, ...pecasDoRelevo(soORelevo(map)), ...(map.alturasVistas === undefined ? [] : [map.texturas, map.trilhosVistos, ...doQueOChaoDepende(map)])]
        if (agora.length !== desenhado.length || !agora.every((v, i) => v === desenhado[i])) {
          desenhado = agora
          fichas = null
          const relevo = relevoDoRecorte(map)
          if (relevo !== null) palco ??= nascer()
          comRelevo = relevo !== null
          for (const { no } of [base, chao, pedra, pontes]) no.visible = comRelevo
          porCima.no.visible = comRelevo || daCaverna.no.children.length > 0
          palco?.atualizar(relevo, map.id)
          contar()
        }
        if (palco === null || fichas === map.tokens) return
        fichas = map.tokens
        const r = relevoDela(map)
        palco.quemEstaEmbaixo(r === undefined ? [] : quemPassaEmbaixo(map, r, null))
      },
      ajustarAVista(nova) {
        vista = nova
        palco?.ajustarAVista(nova)
      },
      dizerAQueda(map, arrasto, escala) {
        if (arrasto === null && !comPlaca) return
        const ficha = arrasto === null ? undefined : map.tokens.find((t) => t.id === arrasto.tokenId)
        const queda = ficha === undefined || arrasto === null ? null : quedaPerto(map, { ...comOVoo(map, ficha), x: arrasto.x, y: arrasto.y })
        comPlaca = queda !== null
        if (ficha === undefined || arrasto === null || queda === null) placa.mostrar([], escala)
        else placa.mostrar([{ x: arrasto.x, y: arrasto.y, texto: queda === 'semFundo' ? NAO_DA_PARA_VER_O_FUNDO : dizerQueda(queda), cor: LATAO, acima: tokenRadiusOf(ficha, map.grid) * escala + ACIMA_DA_FICHA_PX }], escala)
        pedir()
      },
      naNevoa: SEM_FAIXAS,
    },
  }
}
