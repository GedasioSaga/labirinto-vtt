/**
 * O QUE SEGURA O VEÍCULO COM CORPO NO CAMINHO (F1, 26/12/2026): parede, barranco, objeto e abismo pelo corpo inteiro; a borda do
 * mapa, o chão, a água e o poço da plataforma pelo meio dele. A mesma conta na mão de quem dirige (`volante.ts`, com o que a tela dela conhece) e
 * no mestre, que confere pose por pose (`trilha.ts`). Pura.
 */
import { provaDaAguaDoRecorte, provaDaAguaQueBarra, type ProvaDaAgua } from '../../lib/agua/regra'
import { moveCrossesWall, wallBlocksToken } from '../../lib/collision'
import { compileFloor } from '../../lib/floorSdf'
import { ehParedeDeAbismo } from '../../lib/abismo'
import { ehParedeDeCarimbo } from '../../lib/carimbosQueBarram'
import { distanciaAoTrecho } from '../../lib/linhaDeVisao'
import { ehParedeDeObjeto } from '../../lib/obstaculosDeObjeto'
import type { QuemVe } from '../../lib/nevoa/salaSecreta'
import { chaoQueLimita } from '../../lib/offFloor'
import { mapaDoPiso, pisoDe } from '../../lib/pisos'
import type { Agua, MapData, RegionPoint, Token, Wall } from '../../types/map'
import type { PlataformaVista } from '../../types/mapa/plataformas'
import { bordaDoMapa, dentroDaBorda, noMapaMaisPerto, trechosNaBorda } from '../bordaDoMapa'
import { atravessaAAgua, atravessaOBuraco } from '../movimento/jeito'
import { paredesParaAndarDaFicha } from '../movimento/paredes'
import { vaoQueBarra, vaoVistoQueBarra } from '../plataforma'
import { alturaDaFichaNoMapa, ponteDepoisDoPasso, sobrePonteDoRelevo } from '../relevo/altura'
import { relevoDoAndar } from '../relevo/dePe'
import { medidasDoCorpo, type FichaComCorpo } from './corpo'
import { ondeBoia, type EscondidosDoVeiculo } from './naAgua'
import { corpoCabe, corpoNoMapa, semParedeNoCorpo } from './passoDoCorpo'

/** O lugar e o giro do veículo num ponto do caminho. O giro é o de `Token.rotation`. */
export interface Pose {
  x: number
  y: number
  rotation: number
}

/** Por que o veículo não passa. São motivos que a recusa do passo já conhece (`TokenMoveRejection`). */
export type OQueSegura = 'wall' | 'objeto' | 'agua' | 'abismo' | 'outside_floor' | 'outside_map' | 'fora_da_agua'

export interface QuemPergunta {
  /** O que o recorte nunca entrega à jogadora não segura (no mestre): a parada contaria que existe. */
  escondidos?: EscondidosDoVeiculo
  /** Na tela dela: o ponto que ela não conhece não tem beira de chão nem margem que segure. Ausente = conhece tudo (o mestre). */
  conhece?: (p: RegionPoint) => boolean
  /** Na tela dela: o recorte não leva os dados do veículo, e "Só anda na água" vem na marca da ficha (`TokenAboard.soNaAgua`). */
  soNaAgua?: boolean
  /** No mestre: o que está na tela de quem pediu. Ausente = tudo está. */
  naTela?: NaTelaDeQuemDirige
  /**
   * No mestre, que anda de novo o que a tela dela já deixou passar: quanto, em casas, a parede e a beira cedem. O barranco que
   * ela conhece vem cortado, e a curva dele sai a poucos px da do mapa inteiro: sem isto, o carro encostado ali passava na mão e
   * perdia o resto do caminho ao soltar. Ausente = nada, a conta da mão.
   */
  sobra?: number
}

/** O que ela não vê segura igual, e responde como a parede que ela não vê: "O bote não sai da água" contaria que ali há margem, e "Objeto no caminho", que há uma pedra. */
export interface NaTelaDeQuemDirige {
  agua: (agua: Agua) => boolean
  /** Os vãos de plataforma da tela dela: o outro responde como a parede. */
  vaos: readonly PlataformaVista[]
  /** O lado de um objeto, de um carimbo ou de um abismo (a parede que ele vira) está na tela dela. */
  peca: (lado: Wall) => boolean
  lugar: (p: RegionPoint) => boolean
  /** As salas secretas que ela já descobriu: o barranco de dentro delas está na tela dela, e segura. */
  salasAbertas?: ReadonlySet<string>
  /** As fichas dela (`QuemVe.dela`): o túnel tapado em que uma pisa segue aberto na tela, e a rocha dele segura. */
  dela?: QuemVe['dela']
}

/** O que segura o veículo de uma pose à seguinte, vizinha dela; `null` = passa. */
export type Estrada = (de: Pose, para: Pose) => OQueSegura | null

/** Entre duas poses vizinhas, em casas e em graus: mais que isso o meio do caminho entre elas também é conferido. */
const VAO_MAXIMO = 0.35
const GIRO_MAXIMO = 20

/** O que segura o veículo de uma pose a outra, com os pedaços do meio: um salto não pula parede. `null` = passa. */
export function noTrechoInteiro(estrada: Estrada, de: Pose, para: Pose, grid: number): OQueSegura | null {
  const giro = ((para.rotation - de.rotation + 540) % 360) - 180
  const partes = Math.max(1, Math.ceil(Math.hypot(para.x - de.x, para.y - de.y) / (VAO_MAXIMO * grid)), Math.ceil(Math.abs(giro) / GIRO_MAXIMO))
  let aqui = de
  for (let i = 1; i <= partes; i += 1) {
    const t = i / partes
    const ali = i === partes ? para : { x: de.x + (para.x - de.x) * t, y: de.y + (para.y - de.y) * t, rotation: de.rotation + giro * t }
    const segura = estrada(aqui, ali)
    if (segura !== null) return segura
    aqui = ali
  }
  return null
}

/**
 * Até quanto de parede para dentro, em casas, ele só está encostado, e não preso: o barranco recortado muda alguns décimos de px
 * a cada tela, e o carro parado rente a ele não pode, por isso, ganhar passe livre pela terra adentro.
 */
const ENCOSTADO = 0.03
/** Preso, só o meio dele segura, e na mão ele não chega a menos disto, em casas, de uma parede: rente a ela, um lado achava que passou e o outro não. */
const MEIO_LONGE = 0.06
/** De quantas casas em volta do veículo as paredes ficam à mão: o arrasto não passa pelas do mapa inteiro a cada pedacinho. */
const PAREDES_EM_VOLTA = 3

/** As paredes perto do ponto, recolhidas de novo só quando ele sai de perto. */
function paredesEmVolta(paredes: readonly Wall[], raio: number, grid: number): (p: RegionPoint) => readonly Wall[] {
  let meio: RegionPoint | null = null
  let perto: readonly Wall[] = []
  const alcance = raio + PAREDES_EM_VOLTA * grid
  return (p) => {
    if (meio !== null && Math.hypot(p.x - meio.x, p.y - meio.y) <= (PAREDES_EM_VOLTA - 1) * grid) return perto
    const centro = { x: p.x, y: p.y }
    meio = centro
    perto = paredes.filter(
      (w) =>
        Math.max(w.x1, w.x2) >= centro.x - alcance && Math.min(w.x1, w.x2) <= centro.x + alcance && Math.max(w.y1, w.y2) >= centro.y - alcance && Math.min(w.y1, w.y2) <= centro.y + alcance,
    )
    return perto
  }
}

type EmVolta = (p: RegionPoint) => readonly Wall[]

/** De quanto em quanto da altura as paredes do relevo são refeitas: na rampa ela muda a cada pedacinho. */
const PASSO_DA_ALTURA = 0.5

/**
 * NO RELEVO (31/12/2026) o que segura o veículo muda no caminho: a ponte só se abre para quem chega na altura dela, e em cima dela o rio e a beira de
 * baixo não contam. Guarda onde ele está, com a ponte em que pisa, e as paredes de cada altura.
 */
function ondeEleEsta(map: MapData, veiculo: Token, paredesDe: (ali: Token) => EmVolta) {
  let eu = veiculo
  const prontas = new Map<string, EmVolta>()
  let sobreAPonte = sobrePonteDoRelevo(map, eu)
  return {
    estaEm({ x, y }: RegionPoint): void {
      if (x === eu.x && y === eu.y) return
      const naPonte = ponteDepoisDoPasso(map, eu, { x, y })
      eu = { ...eu, x, y, naPonte }
      sobreAPonte = sobrePonteDoRelevo(map, eu)
    },
    naPonte: (p: RegionPoint): boolean => sobreAPonte?.(p) === true,
    paredes(): EmVolta {
      const chave = `${eu.naPonte ?? ''}|${Math.round(alturaDaFichaNoMapa(map, eu) / PASSO_DA_ALTURA)}`
      let daqui = prontas.get(chave)
      if (daqui === undefined) {
        daqui = paredesDe(eu)
        prontas.set(chave, daqui)
      }
      return daqui
    },
  }
}

/**
 * A estrada do veículo a partir de onde ele está. Quem já está com um canto na parede, ou em terra com "Só anda na água", sai
 * dali: no primeiro meio comprimento dele a parede só segura o meio, e a margem só segura depois que ele boiou.
 */
export function estradaDoVeiculo(map: MapData, veiculo: Token & FichaComCorpo, { escondidos = {}, conhece = () => true, soNaAgua, naTela, sobra = 0 }: QuemPergunta = {}): Estrada {
  const { grid } = map
  const piso = pisoDe(veiculo)
  const andar = mapaDoPiso(map, piso)
  const { comprimento, largura } = medidasDoCorpo(veiculo, grid)
  // O mapa diminuiu, ou o mestre o deixou do lado de fora: ele volta, e enquanto o corpo atravessa a borda só parede o segura. Do que
  // está além dela, nada: nem o relevo, nem a água.
  const borda = bordaDoMapa(map)
  const nasceuFora = !dentroDaBorda(borda, veiculo)
  const paredesDe = (ali: Token): EmVolta => {
    const paredesDele = paredesParaAndarDaFicha(andar.walls, andar, ali, escondidos).filter(wallBlocksToken)
    return paredesEmVolta(nasceuFora ? trechosNaBorda(borda, paredesDele) : paredesDele, Math.hypot(comprimento, largura) / 2, grid)
  }
  const noRelevo = relevoDoAndar(andar, piso) === undefined ? null : ondeEleEsta(andar, veiculo, paredesDe)
  const daSaida = noRelevo === null ? paredesDe(veiculo) : null
  const emVolta: EmVolta = (p) => daSaida?.(p) ?? noRelevo?.paredes()(p) ?? []
  const chao = compileFloor(chaoQueLimita(andar))
  const aguaEscondida = (agua: Agua, p: RegionPoint): boolean => noRelevo?.naPonte(p) === true || (nasceuFora && !dentroDaBorda(borda, p)) || atravessaAAgua(veiculo, agua) || escondidos.agua?.(agua, p) === true
  // As duas águas: a inteira (mestre) e a cortada do recorte (a tela dela). Cada mapa só tem uma delas.
  const aguas = [provaDaAguaQueBarra(andar, piso, aguaEscondida, escondidos.ponte), provaDaAguaDoRecorte(andar, piso, (agua) => atravessaAAgua(veiculo, agua))].filter((prova): prova is ProvaDaAgua => prova !== null)
  const eAguaDaTela = (de: RegionPoint, para: RegionPoint): boolean => {
    if (naTela === undefined) return true
    const daTela = provaDaAguaQueBarra(andar, piso, (agua, p) => !naTela.agua(agua) || aguaEscondida(agua, p), escondidos.ponte)
    return daTela !== null && daTela(de, para) !== null
  }
  const boia = ondeBoia(andar, veiculo, escondidos, soNaAgua)
  const boiaComSobra = sobra === 0 ? boia : ondeBoia(andar, veiculo, escondidos, soNaAgua, sobra)
  // Com sobra, quase não caber já conta como preso: na tela dela ele pode ter nascido preso, e sair dali é livre.
  const nasceuPreso = !corpoCabe(veiculo, map, emVolta(veiculo), (ENCOSTADO - sobra) * grid)
  const cede = Math.max(sobra, corpoCabe(veiculo, map, emVolta(veiculo)) ? 0 : ENCOSTADO) * grid
  const nasceuEmTerra = boia !== null && !boia(veiculo)
  const longeDoMapa = (p: RegionPoint): number => {
    const beira = noMapaMaisPerto(borda, p)
    return Math.hypot(beira.x - p.x, beira.y - p.y)
  }
  const poco = atravessaOBuraco(veiculo) ? () => false : (de: RegionPoint, para: RegionPoint): boolean => (vaoQueBarra(map.plataformas, piso, de, para, grid) ?? vaoVistoQueBarra(map.plataformasVistas, de, para, grid)) !== null

  /**
   * A pedra, a árvore e o buraco dizem o que são, como a quem vai a pé; com uma parede do mapa no mesmo lugar, é a parede.
   */
  const oQueSao = (barram: readonly Wall[]): OQueSegura => {
    let motivo: OQueSegura = 'wall'
    for (const lado of barram) {
      const { id } = lado
      const peca = ehParedeDeAbismo(id) ? 'abismo' : ehParedeDeObjeto(id) || ehParedeDeCarimbo(id) ? 'objeto' : null
      if (peca === null) return 'wall'
      if (naTela === undefined || naTela.peca(lado)) motivo = peca
    }
    return motivo
  }

  const encostaOMeio = (de: RegionPoint, para: RegionPoint, w: Wall): boolean => {
    const perto = distanciaAoTrecho(para.x, para.y, w)
    return perto < MEIO_LONGE * grid && perto < distanciaAoTrecho(de.x, de.y, w)
  }

  const doPasso: Estrada = (de, para) => {
    if (!dentroDaBorda(borda, para)) {
      // Do lado de fora ele anda só para mais perto do mapa. Virar no lugar vale sempre: parado de lado para a borda, sem virar ele
      // nunca apontaria para dentro.
      const viraNoLugar = para.x === de.x && para.y === de.y
      return nasceuFora && (viraNoLugar || longeDoMapa(para) < longeDoMapa(de)) ? null : 'outside_map'
    }
    const paredes = emVolta(para)
    const cruza = paredes.filter((w) => moveCrossesWall(de, para, w))
    if (cruza.length > 0) return oQueSao(cruza)
    const saindo = nasceuPreso && Math.hypot(para.x - veiculo.x, para.y - veiculo.y) <= comprimento / 2
    const encosta = saindo && sobra === 0 ? paredes.filter((w) => encostaOMeio(de, para, w)) : []
    if (encosta.length > 0) return oQueSao(encosta)
    const ali = { ...veiculo, ...para }
    const atravessaABorda = nasceuFora && !corpoNoMapa(ali, map)
    if (!saindo && !(atravessaABorda ? semParedeNoCorpo(ali, map, paredes, cede) : corpoCabe(ali, map, paredes, cede))) return corpoCabe(ali, map, [], cede) ? oQueSao(paredes.filter((w) => !corpoCabe(ali, map, [w], cede))) : corpoNoMapa(ali, map) ? 'wall' : 'outside_map'
    if (chao.bounds && chao.sample(para.x, para.y) > sobra * grid && conhece(para)) return 'outside_floor'
    if (aguas.some((prova) => prova(de, para) !== null)) return eAguaDaTela(de, para) ? 'agua' : 'wall'
    if (poco(de, para)) return naTela === undefined || vaoVistoQueBarra(naTela.vaos, de, para, grid) !== null ? 'abismo' : 'wall'
    // Em terra desde o começo, ele procura a água; quem confere se chegou é `trilha.ts`, no fim.
    if (boia !== null && boiaComSobra?.(para) === false && conhece(para) && !(nasceuEmTerra && !boia(de))) return naTela?.lugar(para) === false ? 'wall' : 'fora_da_agua'
    return null
  }
  if (noRelevo === null) return doPasso
  return (de, para) => {
    noRelevo.estaEm(de)
    const segura = doPasso(de, para)
    if (segura === null) noRelevo.estaEm(para)
    return segura
  }
}
