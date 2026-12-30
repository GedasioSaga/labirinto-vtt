/**
 * A IMAGEM EXPORTADA ESPERA O DESENHO DAS PEÇAS (30/12/2026): a textura de cada móvel nasce na fila de `rasterDosMoveis.ts`, e a da
 * imagem é maior que a da tela. Aqui a cena se ensaia no tamanho da imagem, sem aparecer, para pedir as que faltam; as pedidas ficam
 * seguras até a imagem sair. Quem demora demais não prende a exportação: ela sai, e quem pediu sabe quantas faltaram.
 */
import type { AvisoDaExportacao } from '../../lib/mapImageExport'
import type { RasterDosMoveis } from '../rasterDosMoveis'

const CONFERE_A_CADA_MS = 100
const AVISA_DEPOIS_DE_MS = 3_000
/** Nenhuma imagem nova em tanto tempo: a que falta não vem. */
const DESISTE_PARADO_MS = 15_000
const DESISTE_DE_VEZ_MS = 60_000

const passar = (ms: number): Promise<void> => new Promise((resolver) => setTimeout(resolver, ms))

export interface FonteDasPecas {
  /** O raster da sessão, quando o módulo dos móveis chega. */
  readonly carregar: () => Promise<Pick<RasterDosMoveis, 'segurarPedidas' | 'faltam' | 'soltarDono'>>
  /** Desenha a cena da imagem, chama `noMeio` com ela no palco e devolve a do editor, sem `await`. */
  readonly ensaiar: (noMeio: () => void) => void
  readonly fechou: () => boolean
}

/** Espera as peças e só então desenha a imagem; as texturas ficam seguras até ela acabar. */
export async function comAsPecasProntas<T>(fonte: FonteDasPecas, aviso: AvisoDaExportacao | undefined, desenhar: () => Promise<T>): Promise<T> {
  const dono = {}
  const comeco = Date.now()
  let faltam = 0
  let avisou = false
  const avisarSeDemora = (): void => {
    if (avisou || Date.now() - comeco < AVISA_DEPOIS_DE_MS) return
    avisou = true
    aviso?.esperando()
  }
  // O módulo que ainda não chegou conta como espera; o que não vem deixa os móveis em linhas, como na tela.
  const aCaminho = setInterval(avisarSeDemora, CONFERE_A_CADA_MS)
  const raster = await fonte.carregar().catch(() => null)
  clearInterval(aCaminho)
  if (raster === null) return desenhar()
  const ensaiar = (): number => {
    if (fonte.fechou()) return 0
    fonte.ensaiar(() => raster.segurarPedidas(dono))
    return raster.faltam(dono)
  }
  try {
    faltam = ensaiar()
    let ultimaNova = Date.now()
    while (faltam > 0 && Date.now() - ultimaNova < DESISTE_PARADO_MS && Date.now() - comeco < DESISTE_DE_VEZ_MS) {
      avisarSeDemora()
      await passar(CONFERE_A_CADA_MS)
      // Chegaram todas: ensaia de novo, porque um desenho que esperava outro pede o dele só agora.
      const agora = raster.faltam(dono) === 0 ? ensaiar() : raster.faltam(dono)
      if (agora !== faltam) ultimaNova = Date.now()
      faltam = agora
    }
    const imagem = await desenhar()
    if (faltam > 0) aviso?.faltaram(faltam)
    return imagem
  } finally {
    raster.soltarDono(dono)
  }
}
