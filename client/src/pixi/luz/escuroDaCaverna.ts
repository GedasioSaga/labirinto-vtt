/**
 * O ESCURO DA CAVERNA NO MAPA DE LUZ (29/12/2026; a conta é `regras/caverna/escuro.ts`): uma textura de um pixel por célula, tingida da cor
 * do escuro, por cima da tinta e por baixo dos claros.
 *
 * A caverna é escura a qualquer hora, e a luz que nasce nela entra INTEIRA a qualquer hora: o que a tarde e o tema tiram das luzes
 * (`Tinta.fatorDaLuz`) vale só para as de fora. O que a luz de dentro derrama para fora volta a valer o que a hora manda: de dia, nada; à
 * tarde, um tanto; à noite, tudo.
 *
 * De dia não há tinta: o mapa de luz liga com tinta branca, só com as luzes de dentro, e o lado de fora volta ao branco. Branco no multiply
 * não muda nada: fora da caverna a cena sai pixel a pixel a de antes.
 *
 * O mestre vê a hora só em parte (`Tinta.alfa`), e o escuro da caverna inteiro: com o mapa de luz todo pela metade, a caverna clareava justo de
 * tarde e de noite. Com ela o mapa dele sai cheio, e o véu branco devolve ao lado de fora a mesma parte de sempre.
 */
import { Container, Graphics, type Sprite } from 'pixi.js'
import { mudouNoEscuro, noEscuroDaCaverna, type CelulasDoEscuro, type EscuroDaCaverna } from '../../regras/caverna/escuro'
import { CELULAS } from '../../regras/caverna/malha'
import type { RegionPoint } from '../../types/map'
import { criarManchaDeCelulas, type TintaDasCelulas } from '../manchaDeCelulas'
import type { Tinta } from './partePura'

/** A tinta de quando é dia lá fora: branca, e nenhuma luz de fora aparece. */
export const TINTA_SO_DA_CAVERNA: Tinta = { periodo: 'dia', rgb: 0xffffff, alfa: 1, fatorDaLuz: 0 }

export interface CamadaDoEscuro {
  /** Entra por cima da tinta e por baixo dos claros: os filtros das luzes de dentro, o lado de fora de volta à tinta e o escuro. */
  readonly no: Container
  /** Onde entram os filtros da cor das luzes de dentro. */
  readonly filtros: Container
  /** Os claros das luzes de dentro e o que apaga o derrame deles. Vem antes dos outros claros: o apagador pega tudo o que já está na folha. */
  readonly folha: Container
  /** Onde entram os claros das luzes de dentro. */
  readonly claros: Container
  /** Devolve o que entra na chave do desenho. */
  readonly atualizar: (escuro: EscuroDaCaverna | null, tinta: Tinta) => string
  /** Por cima de tudo, luzes e telhados: o véu do lado de fora. */
  readonly veu: Container
  /** Há derrame a apagar: os claros precisam de uma folha só deles. */
  readonly apaga: () => boolean
  readonly nasceDentro: (p: RegionPoint) => boolean
  /** De dia, a luz que nasce fora da caverna não aparece. */
  readonly aparece: (p: RegionPoint) => boolean
  /** Quanto da força da luz que nasce aqui entra. */
  readonly fatorDaLuz: (p: RegionPoint) => number
  readonly destruir: () => void
}

/** Branco já vezes a opacidade: a cor vem do `tint`. */
const BRANCO = 0x01010101

const tintaDoValor = ({ L, valor }: CelulasDoEscuro, avesso: boolean): TintaDasCelulas => ({
  umaSo([i0, j0, i1, j1]) {
    const v = valor[j0 * L + i0]
    for (let j = j0; j < j1; j += 1) for (let q = j * L + i0; q < j * L + i1; q += 1) if (valor[q] !== v) return null
    return (avesso ? 255 - v : v) * BRANCO
  },
  pintar(px, [i0, j0, i1, j1]) {
    for (let j = j0, o = 0; j < j1; j += 1) for (let q = j * L + i0; q < j * L + i1; q += 1, o += 1) px[o] = (avesso ? 255 - valor[q] : valor[q]) * BRANCO
  },
})

/** `brilhos`: onde mora a névoa das chamas. `alem`: até onde a tinta passa da borda do mapa, em px. */
export function criarEscuroDaCaverna(brilhos: Container, alem: number): CamadaDoEscuro {
  const no = new Container()
  const filtros = new Container()
  // A cor e a força de agora: cada telha que nasce se veste com elas.
  let agora = { cor: '#ffffff', forca: 0, rgb: 0xffffff, alfa: 1, tira: 0 }
  const vestirDentro = (sprite: Sprite, copia: number): void => {
    sprite.alpha = copia === 0 ? 1 - agora.alfa : agora.forca
    if (copia === 1) sprite.tint = agora.cor
  }
  const vestirFora = (sprite: Sprite, copia: number): void => {
    // A última cópia é a do véu, que tem a força dele no próprio nó.
    if (copia === 3) return
    sprite.visible = agora.tira > 0
    if (copia === 0) sprite.tint = agora.rgb
    else sprite.blendMode = 'erase'
    if (copia < 2) sprite.alpha = agora.tira
  }
  const dentro = criarManchaDeCelulas(2, vestirDentro)
  const fora = criarManchaDeCelulas(4, vestirFora)
  // A parte da hora que o mestre não vê: dentro da caverna sai antes do escuro dela; lá fora, depois de tudo.
  const [clareiaDentro, escurece] = dentro.nos
  const [devolve, apagaOClaro, apagaOBrilho, clareiaFora] = fora.nos
  no.visible = false
  const veu = new Container()
  const alemDoMapa = new Graphics()
  veu.visible = false
  veu.addChild(clareiaFora, alemDoMapa)
  no.addChild(clareiaDentro, filtros, devolve, escurece)
  const folha = new Container()
  const claros = new Container()
  folha.addChild(claros, apagaOClaro)
  // Sempre o último desenho dali: a névoa que entra depois dele também se apaga lá fora.
  apagaOBrilho.zIndex = 1
  for (const copia of [devolve, apagaOClaro, apagaOBrilho]) copia.visible = false
  let feitas: CelulasDoEscuro | null = null
  let versao = 0
  let fatorLaFora = 1

  function largar(): void {
    if (feitas === null) return
    dentro.limpar()
    fora.limpar()
    feitas = null
  }

  function cobrirAlemDoMapa(largura: number, altura: number): void {
    alemDoMapa.clear()
    for (const [x, y, w, h] of [[-alem, -alem, largura + alem * 2, alem], [-alem, altura, largura + alem * 2, alem], [-alem, 0, alem, altura], [largura, 0, alem, altura]]) alemDoMapa.rect(x, y, w, h)
    alemDoMapa.fill({ color: 0xffffff })
  }

  const nasceDentro = (p: RegionPoint): boolean => feitas !== null && noEscuroDaCaverna(feitas, p.x, p.y)

  return {
    no,
    filtros,
    folha,
    claros,
    veu,
    atualizar(escuro, { rgb, alfa, fatorDaLuz }) {
      no.visible = escuro !== null
      veu.visible = escuro !== null && alfa < 1
      clareiaDentro.visible = alfa < 1
      veu.alpha = 1 - alfa
      fatorLaFora = fatorDaLuz
      // Quanto tirar da luz de dentro, lá fora, para ela valer ali o que a hora manda.
      const tira = escuro === null ? 0 : 1 - fatorDaLuz
      devolve.visible = tira > 0
      apagaOClaro.visible = tira > 0
      // A névoa das chamas de fora mora junto com a das de dentro: só de dia, quando não há nenhuma de fora, dá para apagar o derrame.
      apagaOBrilho.visible = tira === 1
      if (!apagaOBrilho.visible) apagaOBrilho.removeFromParent()
      else if (apagaOBrilho.parent !== brilhos) brilhos.addChild(apagaOBrilho)
      if (escuro === null) {
        largar()
        return ''
      }
      const { celulas, forca, cor } = escuro
      agora = { cor, forca, rgb, alfa, tira }
      if (feitas !== celulas) {
        const mudou = feitas === null ? null : mudouNoEscuro(feitas, celulas)
        const lado = celulas.grade / CELULAS
        if (mudou === null) cobrirAlemDoMapa(celulas.L * lado, celulas.A * lado)
        feitas = celulas
        dentro.pintar(celulas, lado, mudou, tintaDoValor(celulas, false))
        fora.pintar(celulas, lado, mudou, tintaDoValor(celulas, true))
        versao += 1
      }
      dentro.vestir()
      fora.vestir()
      return `${versao}|${forca}|${cor}|${alfa}`
    },
    apaga: () => apagaOClaro.visible,
    nasceDentro,
    aparece: (p) => fatorLaFora > 0 || nasceDentro(p),
    fatorDaLuz: (p) => (nasceDentro(p) ? 1 : fatorLaFora),
    destruir() {
      largar()
      apagaOBrilho.destroy({ children: true })
      no.destroy({ children: true })
      veu.destroy({ children: true })
      folha.destroy({ children: true })
    },
  }
}
