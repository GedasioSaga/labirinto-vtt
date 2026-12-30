import { Container, Graphics, type GraphicsContext, type Texture } from 'pixi.js'
import { parteDoEfeito } from '../../lib/mobilia/efeitosDaPeca'
import { sobeNaTela } from '../../lib/mobilia/vistaTresQuartos'
import { DIRECAO_DA_SOMBRA, solDaCenaAgora } from '../../lib/sombra'
import type { MapData, Prop } from '../../types/map'
import { carregarMoveisDoMeioTermo, drawPropSilhouettes, moduloDosMoveisCarregado, type ModuloDoRaster } from '../drawPropSilhouettes'
import { criarImagemNaPintura, destruirImagemNaPintura, encaixarImagemNaPintura, imagemMostradaNaPintura, trocarMidiaDaPintura, type ImagemNaPintura } from '../imagemDaPintura'
import { criarLuzesDasMaquinas } from '../maquinas/luzesDaMaquina'
import { andaAlgo, aplicarPoseDoMovel, criarFormaDaNuvem, criarMovelQueMexe, montarPecas, podeMexer, type MovelQueMexeNoPalco } from '../pecasQueMexem'
import type { RelogioDasLuzes } from './luzesDoCorpo'

/**
 * O VEÍCULO QUE VOA, NA TELA (30/12/2026): o que o dirigível, o balão e o planador têm além da arte de todo veículo. No invólucro da ficha,
 * de baixo para cima:
 *
 *   a SOMBRA no chão, que se afasta e fica mais rala com a altura
 *   a arte (`corpoDoVeiculo.ts`)
 *   as PEÇAS: o emblema do mestre, as hélices, a bandeira, o vapor ou a fumaça e as lanternas, as mesmas do objeto parado
 *
 * A sombra é a silhueta da própria arte tingida de preto, em quatro cópias deslocadas um pouco para cada lado: a soma delas esfuma a borda sem
 * filtro, que custaria um alvo de desenho por veículo. Ela cai para onde cai a do sol da cena. Pousado não há sombra solta: vale a do desenho.
 *
 * PARADO NO AR ele balança de leve, e só no desenho: a ficha e quem vai nele ficam no lugar que a regra diz. Com "menos movimento" as hélices
 * param no repouso, não há balanço, e a sombra muda de lugar de uma vez.
 *
 * O relógio é o das luzes do veículo (`luzesDoCorpo.ts`), com a mesma regra: entra quando algo anda, sai quando nada anda ou o nó morre.
 */
export interface TelaDoVoo {
  readonly escala: number
  readonly resolucao: number
  readonly vistaDosMoveis?: MapData['vistaDosMoveis']
  readonly movimento?: RelogioDasLuzes
  /** De onde vem a imagem do mestre no emblema; ausente = ficam os lugares dela vazios. */
  readonly imagem?: (midia: string) => Promise<Texture>
}

export interface VooDoCorpo {
  /** Em dia com o objeto como ele está agora (no meio do invólucro) e com a altura, em casas. */
  por: (objeto: Prop, altura: number, grid: number, tela: TelaDoVoo) => void
  /** O resto do giro em curso, o mesmo da arte. */
  virar: (giro: number) => void
  /** Larga o relógio; o próximo `por` o põe de volta. */
  parar: () => void
  destruir: () => void
}

const CONFERIR_MOVIMENTO_MS = 1000

/** Sai devagar, chega devagar. */
const suave = (parte: number): number => parte * parte * (3 - 2 * parte)

/** Quantas casas a sombra anda por casa de altura. */
const SOMBRA_POR_CASA = 0.42
const COPIAS: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]]
/** O escuro de cada cópia no baixo e no alto, e o quanto elas se afastam, em casas. */
const ESCURO = { perto: 0.13, longe: 0.095 }
const BORDA = { perto: 0.05, longe: 0.22 }
/** Daqui para cima a sombra já está o mais rala que fica. */
const ALTURA_DA_MAIS_RALA = 8
/** Subir ou descer: um tempo fixo mais um tanto por casa. */
const SUBIR_MS = 500
const SUBIR_POR_CASA_MS = 110

/** O balanço de quem está parado no ar: duas voltas lentas que não se encontram, em casas. */
const BALANCO = { x: 0.035, y: 0.055, voltaX: 5300, voltaY: 3700 }
/** Do chão até esta altura o balanço cresce. */
const ALTURA_DO_BALANCO_CHEIO = 2

export interface Sombra { readonly x: number; readonly y: number; readonly borda: number; readonly escuro: number }

/** Onde a sombra cai para esta altura, em casas, para o lado do sol `sol`. */
export function sombraNaAltura(altura: number, sol: { readonly x: number; readonly y: number }): Sombra {
  const quanto = Math.min(1, Math.max(0, altura) / ALTURA_DA_MAIS_RALA)
  const entre = ({ perto, longe }: { perto: number; longe: number }): number => perto + (longe - perto) * quanto
  // Rente ao chão a sombra solta ainda não se separou da do desenho: ela aparece aos poucos na primeira casa.
  return { x: sol.x * altura * SOMBRA_POR_CASA, y: sol.y * altura * SOMBRA_POR_CASA, borda: entre(BORDA), escuro: entre(ESCURO) * Math.min(1, Math.max(0, altura)) }
}

/** O balanço no instante, em casas. `forca` 1 = a de fábrica. */
export function balancoNoAr(tempoMs: number, altura: number, forca: number): { x: number; y: number } {
  const quanto = forca * Math.min(1, Math.max(0, altura) / ALTURA_DO_BALANCO_CHEIO)
  const onda = (volta: number): number => Math.sin((2 * Math.PI * tempoMs) / volta)
  return { x: BALANCO.x * quanto * onda(BALANCO.voltaX), y: BALANCO.y * quanto * onda(BALANCO.voltaY) }
}

/** `aoBalancar` leva o desenho e as luzes do corpo junto, em px do mapa. */
export function criarVooDoCorpo(arte: Graphics, aoBalancar: (x: number, y: number) => void): VooDoCorpo {
  const sombra = new Container({ label: 'sombra-do-voo', eventMode: 'none' })
  const silhueta = new Graphics()
  // As outras três dividem a pintura com a primeira: a imagem que chega depois aparece nas quatro.
  const copias = [silhueta, new Graphics(silhueta.context), new Graphics(silhueta.context), new Graphics(silhueta.context)]
  for (const copia of copias) copia.tint = 0x000000
  sombra.addChild(...copias)
  const pecas = new Container({ label: 'pecas-do-voo', eventMode: 'none' })
  const pai = arte.parent
  pai?.addChildAt(pecas, pai.getChildIndex(arte) + 1)
  pai?.addChildAt(sombra, pai.getChildIndex(arte))

  const luzes = criarLuzesDasMaquinas(() => 0)
  let movel: MovelQueMexeNoPalco | null = null
  let emblema: ImagemNaPintura | null = null
  let nuvem: GraphicsContext | null = null
  let objeto: Prop | null = null
  let grid = 1
  let tela: TelaDoVoo | null = null
  let subida = { de: 0, ate: 0, desde: 0, ms: 0 }
  let pintada = ''
  let noRelogio = false
  let conferidoEm = 0
  let morto = false

  const relogio = (): RelogioDasLuzes | undefined => tela?.movimento
  const agora = (): number => (relogio()?.now ?? (() => performance.now()))()
  const parada = (): boolean => relogio()?.reducedMotion() !== false
  const alturaEm = (t: number): number => (subida.ms === 0 ? subida.ate : subida.de + (subida.ate - subida.de) * suave(Math.min(1, (t - subida.desde) / subida.ms)))
  const daNuvem = (): GraphicsContext => (nuvem ??= criarFormaDaNuvem())

  function posar(t: number, quieto: boolean): void {
    if (objeto === null) return
    const altura = quieto ? subida.ate : alturaEm(t)
    const { x, y, borda, escuro } = sombraNaAltura(altura, solDaCenaAgora() ?? DIRECAO_DA_SOMBRA)
    sombra.visible = escuro > 0
    sombra.position.set(x * grid, y * grid)
    copias.forEach((copia, i) => {
      copia.position.set(COPIAS[i][0] * borda * grid, COPIAS[i][1] * borda * grid)
      copia.alpha = escuro
    })
    const no = quieto ? { x: 0, y: 0 } : balancoNoAr(t, altura, parteDoEfeito(objeto, 'balanco'))
    pecas.position.set(no.x * grid, no.y * grid)
    aoBalancar(no.x * grid, no.y * grid)
    if (movel !== null && !movel.no.destroyed) aplicarPoseDoMovel(movel, t, quieto)
    if (quieto) luzes.parar()
    else luzes.passo(t)
  }

  /** Algo pede o próximo quadro? */
  function anda(t: number): boolean {
    if (objeto === null) return false
    const subindo = subida.ms > 0 && t < subida.desde + subida.ms
    return subindo || (subida.ate > 0 && parteDoEfeito(objeto, 'balanco') > 0) || (movel !== null && andaAlgo(movel)) || luzes.anda()
  }

  function sair(): void {
    if (!noRelogio) return
    noRelogio = false
    relogio()?.ticker.remove(passo)
  }

  function passo(): void {
    const t = agora()
    if (Math.abs(t - conferidoEm) >= CONFERIR_MOVIMENTO_MS) {
      conferidoEm = t
      if (parada()) {
        posar(t, true)
        sair()
        return
      }
    }
    posar(t, false)
    if (!anda(t)) sair()
  }

  function acertarRelogio(): void {
    const t = agora()
    const quieto = parada()
    posar(t, quieto)
    if (quieto || !anda(t)) {
      sair()
      return
    }
    if (noRelogio) return
    noRelogio = true
    conferidoEm = t
    relogio()?.ticker.add(passo)
  }

  /** As mesmas peças do objeto parado; sem o módulo dos móveis, entram quando ele chegar. */
  function porPecas(prop: Prop, { escala, resolucao, vistaDosMoveis }: TelaDoVoo): void {
    const daTela = { cameraScale: escala, rendererResolution: resolucao, vistaDosMoveis }
    if (!podeMexer(prop, vistaDosMoveis)) {
      if (movel !== null && !movel.no.destroyed) movel.no.destroy({ children: true })
      movel = null
    } else {
      movel ??= criarMovelQueMexe(prop, daTela, 0)
      movel.prop = prop
      movel.tela = daTela
      const esperando = movel
      const montar = (modulo: ModuloDoRaster): void => montarPecas(esperando, modulo, daNuvem)
      const modulo = moduloDosMoveisCarregado()
      if (modulo !== null) montar(modulo)
      else {
        carregarMoveisDoMeioTermo().then(
          (chegou) => {
            if (morto || movel !== esperando) return
            montar(chegou)
            acertarRelogio()
          },
          // A falha já avisa em `drawPropSilhouettes`: o veículo fica com o desenho de linhas, sem peça que mexe.
          () => undefined,
        )
      }
    }
    const no = luzes.juntar(prop, movel?.no ?? null, null, agora(), true, sobeNaTela(prop, vistaDosMoveis))
    if (no !== null && no.parent !== pecas) pecas.addChild(no)
  }

  function porEmblema(prop: Prop, daTela: TelaDoVoo): void {
    const imagem = imagemMostradaNaPintura(prop)
    if (imagem === undefined || daTela.imagem === undefined) {
      if (emblema !== null) destruirImagemNaPintura(emblema)
      emblema = null
      return
    }
    if (emblema === null || emblema.midia !== imagem.midia) {
      if (emblema === null) {
        emblema = criarImagemNaPintura(imagem.midia)
        pecas.addChildAt(emblema.raiz, 0)
      } else trocarMidiaDaPintura(emblema, imagem.midia)
      const esperando = emblema
      daTela.imagem(imagem.midia).then(
        (textura) => {
          if (morto || emblema !== esperando || esperando.midia !== imagem.midia || objeto === null) return
          esperando.base = textura
          const deAgora = imagemMostradaNaPintura(objeto)
          if (deAgora !== undefined) encaixarImagemNaPintura(esperando, objeto, deAgora, grid, tela?.vistaDosMoveis)
        },
        // A imagem que não abre deixa os lugares dela vazios.
        () => undefined,
      )
    }
    encaixarImagemNaPintura(emblema, prop, imagem, grid, daTela.vistaDosMoveis)
  }

  function destruir(): void {
    if (morto) return
    morto = true
    sair()
    if (emblema !== null) destruirImagemNaPintura(emblema)
    // As luzes devolvem o nó das peças inteiro: ele é daqui.
    luzes.destruir()
    for (const no of [movel?.no, pecas, sombra]) if (no !== undefined && !no.destroyed) no.destroy({ children: true })
    nuvem?.destroy()
  }
  // Quem tira a ficha do palco destrói o invólucro inteiro, sem passar por aqui.
  pecas.on('destroyed', destruir)

  return {
    por(novo, altura, novaGrade, novaTela) {
      const nasceu = objeto === null
      const t = agora()
      if (nasceu) subida = { de: altura, ate: altura, desde: t, ms: 0 }
      else if (altura !== subida.ate) subida = { de: alturaEm(t), ate: altura, desde: t, ms: SUBIR_MS + SUBIR_POR_CASA_MS * Math.abs(altura - alturaEm(t)) }
      objeto = novo
      grid = novaGrade
      tela = novaTela
      const noAr = altura > 0 || subida.ms > 0
      const { escala, resolucao, vistaDosMoveis } = novaTela
      const pintura = JSON.stringify([novo, novaGrade, escala, resolucao, vistaDosMoveis, noAr])
      if (pintura !== pintada) {
        pintada = pintura
        if (noAr) drawPropSilhouettes(silhueta, [{ ...novo, viraParaTodoLado: true }], escala, resolucao, vistaDosMoveis, novaGrade)
        porPecas(novo, novaTela)
        porEmblema(novo, novaTela)
      }
      acertarRelogio()
    },
    virar(giro) {
      for (const copia of copias) copia.rotation = giro
      pecas.rotation = giro
    },
    parar: sair,
    destruir,
  }
}
