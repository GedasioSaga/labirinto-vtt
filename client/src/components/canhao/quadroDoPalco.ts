/**
 * UM QUADRO DO PALCO DO CANHÃO: o que `PalcoDoCanhao.tsx` desenha a cada vez, com o que ele guarda de um quadro para o
 * outro (o tiro que já deu o coice, a queda que já tremeu, a peça que ainda volta ao lugar). Sem React.
 *
 * Segredo: tudo aqui sai do que a tela já tem. Sem `origem` não há coice nem peça; a queda que ela não vê estoura no lugar em
 * que ELA mirou (`lib/canhao/quedaNoEscuro.ts`), e o tremor chega na hora em que a queda seria.
 */
import { desenharAlcance } from '../../lib/canhao/alcanceDoCanhao'
import { desenharTiro, duracaoDoTiro, type Camera, type MiraNaTela, type TiroNaTela } from '../../lib/canhao/desenhoDoTiro'
import { desenharClarao } from '../../lib/canhao/estouroDoTiro'
import type { Caixa } from '../../lib/canhao/lugarDaPilula'
import { desenharMira } from '../../lib/canhao/miraDoCanhao'
import { acharPeca, criarMovimentoDasPecas, girarEmVolta, giroPara, meioDasBalas, rumoAte } from '../../lib/canhao/movimentoDasPecas'
import { coiceNaTela, type Tremor } from '../../lib/canhao/pesoDoCanhao'
import { desenharOndas, desenharQuedaNoEscuro } from '../../lib/canhao/quedaNoEscuro'
import { espalhamento, type FichaNoChao, type Ponto } from '../../regras/canhao'
import type { Prop } from '../../types/map'
import * as R from './rotulosDoCanhao'

/** O tiro que chega com mais atraso que isto (a aba escondida, a volta da queda) já não dá coice nem clarão. */
const COICE_ATRASADO_S = 0.4
/** Dois clarões seguidos ficam a isto um do outro, no mínimo: a tela nunca pisca. */
const ENTRE_CLAROES_MS = 400
/** O baque que caiu fora da vista: as ondas duram isto, em s. */
const ONDAS_S = 1.1
/** O alcance abre deste tanto até o tamanho inteiro, nesta parte da entrada da mira. */
const ALCANCE_NASCE = 0.86
const ALCANCE_ABRE_EM = 0.55
/** Com a bala no ar ou o canhão recarregando, o alcance apaga até aqui, e na volta acende neste tempo, em s. */
const ALCANCE_RECOLHIDO = 0.35
const ALCANCE_MUDA_S = 0.12
/** Largou: o alcance some em vez de sumir de uma vez. */
const ALCANCE_SAI_S = 0.16
/** A barra e as cartas por cima do mapa são medidas a cada tanto, e não a cada quadro. */
const CAIXAS_VALEM_MS = 400

/** O que o palco já fez com um tiro, contado da primeira vez que o viu. */
interface VidaDoTiro {
  /** O tiro com a boca no lugar da peça virada. */
  readonly tiro: TiroNaTela
  readonly peca: Prop | undefined
  readonly giro: number
  readonly meu: boolean
  readonly mirou: Ponto | undefined
  readonly semClarao: boolean
  readonly coice: Tremor | null
  tremeu: boolean
  visto: boolean
}

export interface EntradaDoQuadro {
  readonly c: CanvasRenderingContext2D
  readonly cam: Camera
  readonly grid: number
  readonly agora: number
  readonly tela: { readonly largura: number; readonly altura: number }
  readonly tiros: readonly TiroNaTela[]
  readonly mira: MiraNaTela | null
  readonly fichas: readonly FichaNoChao[] | undefined
  readonly pecas: readonly Prop[]
  /** Movimento reduzido. */
  readonly calmo: boolean
  readonly caixas: () => readonly Caixa[]
  readonly tremer: (tremor: Tremor) => void
}

export interface ProvaDoQuadro {
  readonly vistos: number
  readonly saindo: number
  readonly ultimaQueda: Ponto | null
  /** "giro da peça em graus, recuo em casas, abertura da mira em casas, coice em px", para o gráfico do movimento. */
  readonly movimento: string
}

export interface QuadroDoPalco {
  /** Há o que desenhar? */
  vivo(tiros: readonly TiroNaTela[], mira: MiraNaTela | null, agora: number): boolean
  desenhar(e: EntradaDoQuadro): ProvaDoQuadro
  soltar(): void
}

const emVoo = (t: TiroNaTela, agora: number): boolean => (agora - t.inicio) / 1000 < duracaoDoTiro(t)

export function criarQuadroDoPalco(): QuadroDoPalco {
  const vidas = new Map<string, VidaDoTiro>()
  const pecasVivas = criarMovimentoDasPecas()
  let antes = 0
  let ultimoClarao = -Infinity
  let vistos = 0
  let saindo = 0
  let ultimaQueda: Ponto | null = null
  let forcaDoAlcance = 1
  let largada: { readonly mira: MiraNaTela; readonly em: number } | null = null
  let ultimaMira: MiraNaTela | null = null
  let medidas: { readonly em: number; readonly caixas: readonly Caixa[] } = { em: -Infinity, caixas: [] }

  function nascer(tiro: TiroNaTela, { mira, pecas, agora, calmo }: EntradaDoQuadro): VidaDoTiro {
    const peca = acharPeca(pecas, tiro.origem)
    const meio = meioDasBalas(tiro)
    const giro = peca === undefined || meio === null ? 0 : giroPara(peca, meio)
    const { origem } = tiro
    const meu = mira !== null && origem !== undefined && Math.hypot(origem.x - mira.origem.x, origem.y - mira.origem.y) <= 2
    const noTempo = (agora - tiro.inicio) / 1000 < COICE_ATRASADO_S
    const semClarao = !noTempo || agora - ultimoClarao < ENTRE_CLAROES_MS
    if (!semClarao) ultimoClarao = agora
    const boca = tiro.boca ?? origem
    return {
      tiro: peca === undefined || boca === undefined ? tiro : { ...tiro, boca: girarEmVolta(boca, peca, giro) },
      peca, giro, meu, semClarao,
      // Até onde a bala iria pelo mapa que ela conhece: nunca o lugar em que ela parou de verdade.
      mirou: meu ? (mira.marcadoCai ?? mira.cai) : undefined,
      coice: calmo || !noTempo || origem === undefined || meio === null ? null : coiceNaTela(tiro.modelo, meu, tiro.efeitos?.coice ?? 1, rumoAte(origem, meio)),
      tremeu: false,
      visto: false,
    }
  }

  function alcance({ c, cam, grid, agora, mira, calmo }: EntradaDoQuadro, dt: number): void {
    if (mira !== null) {
      ultimaMira = mira
      largada = null
      const quer = mira.recolhida === undefined ? 1 : ALCANCE_RECOLHIDO
      forcaDoAlcance += (quer - forcaDoAlcance) * (1 - Math.exp(-dt / ALCANCE_MUDA_S))
      const u = calmo ? 1 : Math.min(mira.entrada / ALCANCE_ABRE_EM, 1)
      desenharAlcance(c, cam, mira, grid, { cresce: u >= 1 ? 1 : ALCANCE_NASCE + (1 - ALCANCE_NASCE) * (1 - (1 - u) ** 3), forca: forcaDoAlcance * Math.min(1, mira.entrada * 5), t: calmo ? 0 : agora / 1000 })
      return
    }
    if (ultimaMira !== null) largada = { mira: ultimaMira, em: agora }
    ultimaMira = null
    if (largada === null) return
    const resta = 1 - (agora - largada.em) / 1000 / ALCANCE_SAI_S
    if (resta <= 0) {
      largada = null
      forcaDoAlcance = 1
    } else desenharAlcance(c, cam, largada.mira, grid, { cresce: 1, forca: forcaDoAlcance * resta, t: agora / 1000 })
  }

  return {
    vivo: (tiros, mira, agora) => mira !== null || ultimaMira !== null || largada !== null || pecasVivas.temVivas() || tiros.some((t) => emVoo(t, agora)),
    desenhar(e) {
      const { c, cam, grid, agora, tela, mira, calmo } = e
      const dt = Math.min((agora - antes) / 1000, 0.1)
      antes = agora
      const vivos = e.tiros.filter((t) => emVoo(t, agora)).map((t) => {
        let vida = vidas.get(t.id)
        if (vida === undefined) {
          vidas.set(t.id, (vida = nascer(t, e)))
          if (vida.coice !== null) e.tremer(vida.coice)
        }
        return { vida, t: (agora - t.inicio) / 1000 }
      })
      for (const id of vidas.keys()) if (!e.tiros.some((t) => t.id === id)) vidas.delete(id)
      const naMao = mira === null ? undefined : acharPeca(e.pecas, mira.origem)
      const atirando = vivos.flatMap(({ vida: { peca, giro, tiro }, t }) => (peca === undefined ? [] : [{ peca, giro, modelo: tiro.modelo, t, voo: tiro.voo, coice: tiro.efeitos?.coice ?? 1 }]))
      pecasVivas.passo(dt, mira === null || naMao === undefined ? null : { peca: naMao, giro: giroPara(naMao, mira.ponto) }, atirando, grid, calmo)

      alcance(e, dt)
      for (const { vida, t } of vivos) {
        const { tiro } = vida
        const caidas = desenharTiro(c, cam, tiro, grid, t, mira === null ? R.VAI_CAIR_CORRA : R.ESC_E_CORRA, e.fichas, { calmo })
        if (caidas > 0 && !vida.visto) {
          vida.visto = true
          vistos += 1
          ultimaQueda = tiro.quedas[0]
        }
        if (tiro.quedas.length > 0) {
          if (caidas > 0) tremerNaQueda(vida, e)
          continue
        }
        if (tiro.saidas !== undefined && !vida.visto) {
          vida.visto = true
          saindo += 1
        }
        if (t < tiro.voo) continue
        // A queda fora da luz dela não chega: o chão treme e o estouro sai na hora em que ela seria.
        tremerNaQueda(vida, e)
      }
      // O fogo da queda cobre a mira apagada; a mira que já voltou fica por cima da fumaça, à vista para o próximo tiro.
      const miraApagada = mira?.recolhida !== undefined
      if (!miraApagada) quedasNoEscuro(vivos, e)
      const movida = naMao === undefined ? (atirando[0] === undefined ? undefined : atirando[0].peca.id) : naMao.id
      const pose = movida === undefined ? { giro: 0, recuo: 0 } : pecasVivas.de(movida)
      if (mira !== null) {
        if (agora - medidas.em > CAIXAS_VALEM_MS) medidas = { em: agora, caixas: e.caixas() }
        const boca = naMao === undefined ? mira.boca : girarEmVolta(mira.boca, naMao, pose.giro)
        desenharMira(c, cam, { ...mira, boca }, grid, agora / 1000, tela, medidas.caixas)
      }
      if (miraApagada) quedasNoEscuro(vivos, e)
      // O clarão por último: por um instante ele lava tudo o que está na tela.
      for (const { vida, t } of vivos) desenharClarao(c, cam, vida.tiro, t, grid, tela, { calmo, semClarao: vida.semClarao, noEscuro: vida.mirou })
      return {
        vistos, saindo, ultimaQueda,
        movimento: [(pose.giro * 180) / Math.PI, pose.recuo / grid, mira === null ? 0 : espalhamento(mira.canhao, mira.casas, mira.firmeza), Math.max(0, ...vivos.map(({ vida, t }) => (vida.coice !== null && t < vida.coice.s ? vida.coice.px * (1 - t / vida.coice.s) : 0)))].map((v) => v.toFixed(2)).join(' '),
      }
    },
    soltar: () => pecasVivas.soltar(),
  }

  function quedasNoEscuro(vivos: readonly { readonly vida: VidaDoTiro; readonly t: number }[], { c, cam, grid, calmo }: EntradaDoQuadro): void {
    for (const { vida: { tiro, mirou }, t } of vivos) {
      const s = t - tiro.voo
      if (mirou === undefined || tiro.quedas.length > 0 || s < 0) continue
      desenharQuedaNoEscuro(c, cam, tiro, mirou, s, grid, calmo)
      if ((calmo || tiro.efeitos?.clarao === 0) && s < ONDAS_S) desenharOndas(c, cam, mirou, s, calmo)
    }
  }

  function tremerNaQueda(vida: VidaDoTiro, e: EntradaDoQuadro): void {
    if (vida.tremeu) return
    vida.tremeu = true
    if (vida.tiro.tremor !== undefined && !e.calmo) e.tremer(vida.tiro.tremor)
  }
}
