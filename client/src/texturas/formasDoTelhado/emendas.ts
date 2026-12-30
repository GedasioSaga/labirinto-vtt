/**
 * AS EMENDAS QUE SE LEEM no zoom 100%: a cumeeira é uma capa clara com um fio escuro de cada lado, o rincão é um vale escuro,
 * a quebra tem luz em cima e sombra embaixo, e o degrau joga sombra no telhado de baixo, comprida só do lado oposto à luz.
 * Sem contorno preto: tudo é a própria cor do telhado, mais clara ou mais escura. Puro.
 */
import { LUZ_X, LUZ_Y, type AmostraDoTelhado } from '../../regras/telhado/amostra'
import { passoSuave } from '../ruido'

const MEIA_CAPA_DA_CUMEEIRA_PX = 1.6
const FIO_DA_CUMEEIRA_PX = 1.1
const MEIA_CAPA_DO_ESPIGAO_PX = 1.2
const RINCAO_PX = 2.4
/** A sombra do degrau: curta do lado da luz, comprida do outro. */
const SOMBRA_CURTA_PX = 2.5
const SOMBRA_COMPRIDA_PX = 9

/** Longe disto de qualquer emenda o ponto é só material. */
export const ALCANCE_DA_EMENDA_PX = SOMBRA_COMPRIDA_PX

function capa(ate: number, meia: number, luz: number, sombra: number): number {
  if (ate < meia) return luz
  return ate < meia + FIO_DA_CUMEEIRA_PX ? -sombra : 0
}

/** O quanto a emenda mais perto clareia ou escurece o ponto. */
export function luzDaEmenda(a: AmostraDoTelhado): number {
  const { ate, forca } = a
  if (ate >= ALCANCE_DA_EMENDA_PX) return 0
  switch (a.emenda) {
    case 'cumeeira':
      return forca * capa(ate, MEIA_CAPA_DA_CUMEEIRA_PX, 0.2, 0.2)
    case 'espigao':
      return forca * capa(ate, MEIA_CAPA_DO_ESPIGAO_PX, 0.15, 0.13)
    case 'rincao':
      return -0.34 * forca * (1 - passoSuave(0.7, RINCAO_PX, ate))
    case 'calha':
      return ate < 2.2 ? -0.38 : ate < 3.3 ? 0.1 : -0.1 * (1 - passoSuave(3.3, 7, ate))
    case 'quebra':
      if (a.acima) return ate < 1.5 ? 0.17 : 0
      return -0.26 * (1 - passoSuave(0.6, 2.6, ate))
    case 'degrau': {
      if (forca === 0) return 0
      if (a.acima) return ate < 1.5 ? 0.16 : 0
      // Quanto mais deitada a água, mais curta a sombra: no alto da abóbada os dois lados se encontram sem degrau.
      const longeDaLuz = Math.max(0, -(a.dx * LUZ_X + a.dy * LUZ_Y)) * Math.min(1, a.tan * 3)
      const comprida = SOMBRA_CURTA_PX + (SOMBRA_COMPRIDA_PX - SOMBRA_CURTA_PX) * longeDaLuz
      return -0.38 * (1 - passoSuave(comprida * 0.35, comprida, ate))
    }
    default:
      return 0
  }
}

const PASSO_DAS_CONTAS_PX = 9

/** A cumeeira enfeitada: contas claras a cada 9 px, uma fina entre duas grossas. Zero fora delas. */
export function luzDasContas(a: AmostraDoTelhado): number {
  if ((a.emenda !== 'cumeeira' && a.emenda !== 'espigao') || a.forca < 0.4 || a.ate > 4) return 0
  const passo = a.emenda === 'cumeeira' ? PASSO_DAS_CONTAS_PX : PASSO_DAS_CONTAS_PX * 1.4
  const n = Math.round(a.aoLongo / passo)
  const x = a.aoLongo - n * passo
  const raio = n % 2 === 0 ? 3.1 : 2.1
  const d = Math.sqrt(x * x + a.ate * a.ate)
  if (d < raio) return 0.34
  return d < raio + 1 ? -0.26 : 0
}
