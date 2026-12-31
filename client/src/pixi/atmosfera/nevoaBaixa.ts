import { CanvasSource, Container, type Renderer, type Ticker } from 'pixi.js'
import { alturaDoObjetoQueBarra } from '../../regras/movimento/alturaDoQueBarra'
import type { MapData, Periodo } from '../../types/map'
import type { NumerosDaAtmosfera } from '../../types/mapa/atmosfera'
import { createNeblinaRenderer } from '../drawNeblina'
import { canais, corDoHex } from '../luz/partePura'

/**
 * A NÉVOA DA ATMOSFERA (31/12/2026): outra neblina, com a mesma tinta, que não mexe na do mestre. Na cintura ou no chão ela mora embaixo dos
 * telhados e das fichas, e as torres e as árvores altas saem dela (`mascara`); "por cima" ela vai para junto da neblina de sempre.
 */

/** Do alto disto para cima, em casas, o objeto sai da névoa. */
const ALTURA_QUE_SAI = 2.4
/** Quanto a névoa afina em volta do que é alto. */
const AFINA = 0.88
const TEXELS_POR_CASA = 4
const LADO_MAXIMO = 1024
/** No chão a névoa é rala: a mesma força, com mais buraco. */
const DENSIDADE_NO_CHAO = 0.6
/** A neblina do mestre para antes da metade, para a ficha ficar legível. Esta fica embaixo das fichas e dos telhados: pode fechar bem mais. */
const FORCA_EMBAIXO = 1.75
/** Por cima de tudo (nevasca, areia) ela só passa um pouco do teto: a ficha continua legível. */
const FORCA_EM_CIMA = 1.25

export interface AltoNaNevoa {
  readonly x: number
  readonly y: number
  readonly raio: number
}

const altosDe = new WeakMap<MapData['props'], readonly AltoNaNevoa[]>()
/** O que sai da névoa nesta tela, em px de mundo: só os objetos que ela desenha. */
export function altosDaNevoa({ props }: Pick<MapData, 'props'>): readonly AltoNaNevoa[] {
  const antes = altosDe.get(props)
  if (antes !== undefined) return antes
  const altos = props.flatMap((p) => (p.hidden !== true && alturaDoObjetoQueBarra(p) >= ALTURA_QUE_SAI ? [{ x: p.x, y: p.y, raio: Math.max(p.width, p.height) * 0.62 }] : []))
  altosDe.set(props, altos)
  return altos
}

/** Opaca onde a névoa não entra: dentro de casa, na caverna, e quase toda em volta do que é alto. */
function pintarMascara(seco: CanvasSource | null, altos: readonly AltoNaNevoa[], { largura, altura, grid }: { largura: number; altura: number; grid: number }): HTMLCanvasElement | null {
  const escala = Math.min(TEXELS_POR_CASA / Math.max(1, grid), LADO_MAXIMO / Math.max(1, largura, altura))
  const tela = document.createElement('canvas')
  tela.width = Math.max(1, Math.ceil(largura * escala))
  tela.height = Math.max(1, Math.ceil(altura * escala))
  const g = tela.getContext('2d')
  if (g === null) return null
  const doSeco: unknown = seco?.resource
  if (doSeco instanceof HTMLCanvasElement) g.drawImage(doSeco, 0, 0, tela.width, tela.height)
  g.setTransform(escala, 0, 0, escala, 0, 0)
  for (const { x, y, raio } of altos) {
    const degrade = g.createRadialGradient(x, y, raio * 0.55, x, y, raio * 1.35)
    degrade.addColorStop(0, `rgba(255,255,255,${AFINA})`)
    degrade.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = degrade
    g.fillRect(x - raio * 1.4, y - raio * 1.4, raio * 2.8, raio * 2.8)
  }
  return tela
}

/** A névoa baixa fica embaixo da tinta da cena: a cor sobe o que a tinta vai tirar, para chegar aos olhos como o mestre a escolheu. */
function corSobATinta({ corDaNevoa, corDaLuz, luz }: Pick<NumerosDaAtmosfera, 'corDaNevoa' | 'corDaLuz' | 'luz'>, alfa: number): string {
  const daTinta = canais(corDoHex(corDaLuz)).map((v) => 1 + (v / 255 - 1) * luz * alfa)
  return `#${canais(corDoHex(corDaNevoa)).map((v, i) => Math.round(Math.min(255, (v * 0.94) / Math.max(0.3, daTinta[i]))).toString(16).padStart(2, '0')).join('')}`
}

interface MascaraDaNevoa {
  readonly seco: CanvasSource | null
  readonly altos: readonly AltoNaNevoa[]
  readonly cena: { readonly largura: number; readonly altura: number; readonly grid: number }
}

/** O seco é um só enquanto o abrigo não muda (`drawAmbiente.ts`); os altos chegam em lista nova a cada recorte, quase sempre iguais. */
function mesmaMascara(a: MascaraDaNevoa, b: MascaraDaNevoa): boolean {
  if (a.seco !== b.seco || a.cena.largura !== b.cena.largura || a.cena.altura !== b.cena.altura || a.cena.grid !== b.cena.grid || a.altos.length !== b.altos.length) return false
  return a.altos.every((alto, i) => alto.x === b.altos[i].x && alto.y === b.altos[i].y && alto.raio === b.altos[i].raio)
}

export interface NevoaDaAtmosfera {
  /** A faixa `nevoaBaixa` da pilha: quem monta a tela a põe embaixo dos telhados. */
  readonly baixa: Container
  definir: (n: NumerosDaAtmosfera | null, cena: { largura: number; altura: number; grid: number }, animar: boolean) => void
  setMascara: (seco: CanvasSource | null, altos: readonly AltoNaNevoa[], cena: { largura: number; altura: number; grid: number }) => void
  setPeriodo: (periodo: Periodo | null) => void
  destruir: () => void
}

/** `deCima` = onde a névoa "por cima" mora; `alfaDaTinta` = quanto da luz da atmosfera esta tela mostra. */
export function criarNevoaDaAtmosfera(renderer: Renderer, dep: { ticker: Pick<Ticker, 'add' | 'remove'>; reducedMotion: () => boolean }, deCima: Container, alfaDaTinta: number): NevoaDaAtmosfera {
  const neblina = createNeblinaRenderer(renderer, dep)
  const baixa = new Container({ label: 'nevoaBaixa', eventMode: 'none', interactiveChildren: false })
  baixa.addChild(neblina.camada)
  let mascara: CanvasSource | null = null
  let temNevoa = false
  let pedida: MascaraDaNevoa | null = null
  let pintada: MascaraDaNevoa | null = null

  /** Pinta a máscara só com névoa à vista e só quando o que ela mostra mudou: o recorte da jogadora chega a cada passo de ficha. */
  function porMascara(): void {
    if (!temNevoa || pedida === null || (pintada !== null && mesmaMascara(pintada, pedida))) return
    pintada = pedida
    const { seco, altos, cena } = pedida
    const velha = mascara
    const tela = seco === null && altos.length === 0 ? null : pintarMascara(seco, altos, cena)
    mascara = tela === null ? null : new CanvasSource({ resource: tela, scaleMode: 'linear', addressMode: 'clamp-to-edge' })
    neblina.setAbrigo(mascara, cena.largura, cena.altura)
    // O shader ainda lê a velha até o próximo desenho.
    if (velha !== null) setTimeout(() => velha.destroy(), 0)
  }

  return {
    baixa,
    definir(n, { largura, altura, grid }, animar) {
      temNevoa = n !== null && n.nevoa > 0
      if (n === null || !temNevoa) {
        neblina.atualizar(null)
        return
      }
      porMascara()
      const acima = n.alturaDaNevoa === 'acima'
      const casa = acima ? deCima : baixa
      if (neblina.camada.parent !== casa) casa.addChild(neblina.camada)
      neblina.atualizar({
        largura, altura, grid, animar,
        inteira: n.nevoa,
        reforco: acima ? FORCA_EM_CIMA : FORCA_EMBAIXO,
        densidade: n.densidadeDaNevoa * (n.alturaDaNevoa === 'chao' ? DENSIDADE_NO_CHAO : 1),
        cor: acima ? n.corDaNevoa : corSobATinta(n, alfaDaTinta),
        pintada: undefined,
      })
    },
    setMascara(seco, altos, cena) {
      pedida = { seco, altos, cena }
      porMascara()
    },
    setPeriodo: neblina.setPeriodo,
    destruir() {
      neblina.destruir()
      mascara?.destroy()
      mascara = null
    },
  }
}
