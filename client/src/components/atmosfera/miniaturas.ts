import type { NumerosDaAtmosfera } from '../../types/mapa/atmosfera'
import { criarPlacaDasMiniaturas, type PlacaDasMiniaturas, type Recorte } from './placaDasMiniaturas'

/**
 * AS MINIATURAS VIVAS (31/12/2026): atrás da grade fica uma tela comum, que só recebe a CÓPIA do que a placa desenha fora da página
 * (`placaDasMiniaturas.ts`). Se a placa de vídeo cair, a última figura boa continua ali, e a placa tenta voltar. Doze quadros por segundo e só com o
 * cartão à vista; com "menos movimento", um quadro parado. A última folha boa fica na memória: abrir o cartão de novo já mostra as doze desenhadas.
 * Sem placa e sem memória, a figura fica com a cor do cartão.
 */
export interface CelulaDaMiniatura {
  readonly figura: HTMLElement
  readonly n: NumerosDaAtmosfera
  readonly vento: readonly [number, number]
}

export interface MiniaturasDaAtmosfera {
  definir: (celulas: readonly CelulaDaMiniatura[]) => void
  destruir: () => void
}

const QUADRO_MS = 1000 / 12
/** O tempo que a placa tem para voltar sozinha, e quantas telas novas valem depois disso. */
const ESPERA_A_PLACA_MS = 2000
const TELAS_NOVAS = 2
/** Fora da vista por este tempo, a placa se solta: um contexto a menos para o mapa. */
const SOLTA_FORA_DA_VISTA_MS = 4000
const GUARDA_A_FOLHA_A_CADA_MS = 3000

interface FolhaGuardada {
  readonly folha: HTMLCanvasElement
  readonly onde: ReadonlyMap<string, Recorte>
}
/** A última folha boa, do aplicativo inteiro. Mora na memória comum, não na da placa: sobrevive à queda dela. */
let guardada: FolhaGuardada | null = null

const chaveDe = ({ n, vento }: CelulaDaMiniatura): string => JSON.stringify([n, vento])

export function criarMiniaturas(caixa: HTMLElement, semMovimento: () => boolean): MiniaturasDaAtmosfera | null {
  const tela = document.createElement('canvas')
  tela.className = 'lb-atm__tela'
  tela.setAttribute('aria-hidden', 'true')
  const copia = tela.getContext('2d')
  if (copia === null) return null
  caixa.prepend(tela)

  let placa: PlacaDasMiniaturas | null = null
  let celulas: readonly CelulaDaMiniatura[] = []
  let chaves: readonly string[] = []
  let recortes: readonly Recorte[] = []
  let aVista = false
  let relogio = 0
  let espera = 0
  let saindo = 0
  let telasNovas = 0
  let guardadaEm = 0

  /** A figura deixa de mostrar a cor chapada quando já tem desenho por baixo dela. */
  const temDesenho = (indice: number): void => { celulas[indice]?.figura.setAttribute('data-viva', '') }

  function guardar(): void {
    // Cartão dobrado não tem tamanho: a folha boa de antes continua valendo.
    if (recortes.some(({ w, h }) => w * h === 0)) return
    guardadaEm = Date.now()
    const folha = document.createElement('canvas')
    folha.width = tela.width
    folha.height = tela.height
    const nela = folha.getContext('2d', { willReadFrequently: true })
    if (nela === null) return
    nela.drawImage(tela, 0, 0)
    guardada = { folha, onde: new Map(chaves.map((chave, i) => [chave, recortes[i]])) }
  }

  /** Da folha guardada para a tela, cada miniatura no lugar de agora. */
  function pintarDaMemoria(): void {
    if (guardada === null) return
    for (const [i, para] of recortes.entries()) {
      const de = guardada.onde.get(chaves[i])
      if (de === undefined || de.w * de.h * para.w * para.h === 0) continue
      copia?.clearRect(para.x, para.y, para.w, para.h)
      copia?.drawImage(guardada.folha, de.x, de.y, de.w, de.h, para.x, para.y, para.w, para.h)
      temDesenho(i)
    }
  }

  function desenhar(): void {
    if (placa === null || recortes.length === 0) return
    if (!placa.desenhar(celulas.map(({ n, vento }, i) => ({ n, vento, recorte: recortes[i] })), tela.width, tela.height, semMovimento())) return
    copia?.clearRect(0, 0, tela.width, tela.height)
    copia?.drawImage(placa.tela, 0, 0)
    for (const i of celulas.keys()) temDesenho(i)
    if (Date.now() - guardadaEm >= GUARDA_A_FOLHA_A_CADA_MS) guardar()
  }

  function ligarPlaca(): void {
    placa = criarPlacaDasMiniaturas({
      pronta() {
        window.clearTimeout(espera)
        desenhar()
      },
      caiu() {
        // A tela comum também mora na placa em alguns computadores: a memória devolve a figura.
        pintarDaMemoria()
        esperarAPlaca()
      },
      voltou: () => window.clearTimeout(espera),
    })
    if (placa === null) esperarAPlaca()
  }

  function esperarAPlaca(): void {
    window.clearTimeout(espera)
    espera = window.setTimeout(() => {
      soltarPlaca()
      if (telasNovas >= TELAS_NOVAS) return
      telasNovas += 1
      ligarPlaca()
    }, ESPERA_A_PLACA_MS)
  }

  function soltarPlaca(): void {
    window.clearTimeout(espera)
    placa?.soltar()
    placa = null
  }

  function medir(): void {
    const [dela, escala] = [caixa.getBoundingClientRect(), window.devicePixelRatio || 1]
    const [largura, altura] = [Math.max(1, Math.round(dela.width * escala)), Math.max(1, Math.round(dela.height * escala))]
    if (tela.width !== largura || tela.height !== altura) [tela.width, tela.height] = [largura, altura]
    recortes = celulas.map(({ figura }) => {
      const r = figura.getBoundingClientRect()
      return { x: Math.round((r.left - dela.left) * escala), y: Math.round((r.top - dela.top) * escala), w: Math.round(r.width * escala), h: Math.round(r.height * escala) }
    })
    pintarDaMemoria()
    desenhar()
  }

  function andar(): void {
    window.clearInterval(relogio)
    if (aVista && !semMovimento()) relogio = window.setInterval(() => { if (!document.hidden) desenhar() }, QUADRO_MS)
  }

  /** À vista, a placa liga (com as tentativas de novo inteiras); fora dela, espera um pouco e solta. */
  function mudarVista(agora: boolean): void {
    if (agora === aVista) return
    aVista = agora
    window.clearTimeout(saindo)
    if (!agora) saindo = window.setTimeout(soltarPlaca, SOLTA_FORA_DA_VISTA_MS)
    else if (placa === null) {
      telasNovas = 0
      ligarPlaca()
    }
    andar()
  }

  const deTamanho = new ResizeObserver(medir)
  deTamanho.observe(caixa)
  const deVista = new IntersectionObserver((entradas) => mudarVista(entradas.some((e) => e.isIntersecting)))
  deVista.observe(caixa)
  tela.addEventListener('contextrestored', pintarDaMemoria)

  return {
    definir(novas) {
      celulas = novas
      chaves = novas.map(chaveDe)
      medir()
    },
    destruir() {
      if (celulas.length > 0 && celulas.every(({ figura }) => figura.dataset.viva !== undefined)) guardar()
      window.clearInterval(relogio)
      window.clearTimeout(saindo)
      soltarPlaca()
      deTamanho.disconnect()
      deVista.disconnect()
      tela.remove()
      for (const { figura } of celulas) delete figura.dataset.viva
    },
  }
}
