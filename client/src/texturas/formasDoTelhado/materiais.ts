/**
 * O MATERIAL EM CADA FACE do telhado de forma: as mesmas contas de luz da telha, da madeira, da palha, da ardósia, do metal e
 * das tabuinhas do telhado de fábrica, mais o que só a laje tem (o ladrilho, o canteiro). Puro, sem sorteio solto: o mesmo
 * ponto dá sempre a mesma cor.
 */
import { jaEAForma, type ModeloDoTeto, type ModeloQueEForma } from '../../lib/telhado/paletas'
import { hash } from '../ruido'
import { luzDaMadeira, luzDaPalha, luzDaTelha } from '../telhado'
import { luzDaArdosia, luzDasTabuinhas, luzDoMetal, SAIDA_DO_MATERIAL, S_PARA_O_NEUTRO, type LuzDoMaterial } from '../telhadoMateriais'

const LADRILHO_PX = 15
const SEMENTE_DO_LADRILHO = 6121
const SEMENTE_DO_GRAO = 3313

/** O ladrilho de barro do terraço: quadrado, cada um de um tom, com o rejunte escuro e fino. */
const luzDoLadrilho: LuzDoMaterial = (v, u) => {
  const [a, b] = [u / LADRILHO_PX, v / LADRILHO_PX]
  const [i, j] = [Math.floor(a), Math.floor(b)]
  const [fx, fy] = [(a - i) * LADRILHO_PX, (b - j) * LADRILHO_PX]
  const daBorda = Math.min(fx, LADRILHO_PX - fx, fy, LADRILHO_PX - fy)
  return (hash(i, j, SEMENTE_DO_LADRILHO) - 0.5) * 0.16 + (daBorda < 0.9 ? -0.24 : 0.03) + (daBorda >= 0.9 && Math.min(fx, fy) < 2.2 ? 0.05 : 0)
}

/** Telha, madeira e palha não escrevem a saída do material (elas nasceram antes dela): aqui ela é zerada. */
const semNeutro =
  (luz: LuzDoMaterial): LuzDoMaterial =>
  (v, u, ao) => {
    SAIDA_DO_MATERIAL[S_PARA_O_NEUTRO] = 0
    return luz(v, u, ao)
  }

const INCLINADO: Readonly<Record<Exclude<ModeloDoTeto, ModeloQueEForma>, LuzDoMaterial>> = {
  telhas: semNeutro(luzDaTelha),
  madeira: semNeutro(luzDaMadeira),
  palha: semNeutro(luzDaPalha),
  ardosia: luzDaArdosia,
  metal: luzDoMetal,
  tabuinhas: luzDasTabuinhas,
}

/** O material nas faces inclinadas, ou no piso da laje (lá a telha é ladrilho). */
export function materialNaFace(modelo: ModeloDoTeto, noPiso: boolean): LuzDoMaterial {
  if (jaEAForma(modelo) || (noPiso && modelo === 'telhas')) return semNeutro(luzDoLadrilho)
  return INCLINADO[modelo]
}

/** O grão fininho de sempre, meio px do mapa por célula. */
export const graoNoPonto = (x: number, y: number): number => (hash(Math.floor(x * 2) & 63, Math.floor(y * 2) & 63, SEMENTE_DO_GRAO) - 0.5) * 0.03

/** A franja da palha na beira: as pontas recuam até 1,6 px, em meias-luas. */
export const franjaNaBeira = (u: number): number => 0.8 + 0.8 * Math.sin(u * 1.366 + 0.9 * Math.sin(u * 0.83))

const SEMENTE_DO_CANTEIRO = 4447
/** Uma moita a cada tantos px do mapa, em média. */
const CELULA_DA_MOITA_PX = 26
const PASSO_DA_FLOR_PX = 3.6

/** O canteiro do teto-jardim no ponto: a luz, e quanto dele é folha (0 = grama, 1 = moita) e flor. */
export interface NoCanteiro {
  luz: number
  folha: number
  flor: number
  /** 0 a 1: o sorteio da moita, que escolhe a cor da flor. */
  sorteio: number
}

/** Uma moita: o meio, o raio e o sorteio dela. */
interface Moita {
  readonly x: number
  readonly y: number
  readonly r: number
  readonly sorte: number
}

/** As moitas que alcançam uma célula. Pixels vizinhos caem na mesma, então a última lista fica guardada: só lembra, não muda o desenho. */
let ultimaCelula = Number.NaN
let moitasDela: readonly Moita[] = []
function moitasPerto(ci: number, cj: number): readonly Moita[] {
  const chave = ci * 65536 + cj
  if (chave === ultimaCelula) return moitasDela
  const lista: Moita[] = []
  for (let j = cj - 1; j <= cj + 1; j += 1)
    for (let i = ci - 1; i <= ci + 1; i += 1) {
      const sorte = hash(i, j, SEMENTE_DO_CANTEIRO + 1)
      if (sorte < 0.3) continue
      lista.push({
        x: (i + 0.25 + 0.5 * hash(i, j, SEMENTE_DO_CANTEIRO + 3)) * CELULA_DA_MOITA_PX,
        y: (j + 0.25 + 0.5 * hash(i, j, SEMENTE_DO_CANTEIRO + 4)) * CELULA_DA_MOITA_PX,
        r: 6 + 6 * hash(i, j, SEMENTE_DO_CANTEIRO + 2),
        sorte,
      })
    }
  ultimaCelula = chave
  moitasDela = lista
  return lista
}

/** A grama com manchas largas, moitas redondas com luz de um lado e sombra do outro, e florzinhas em algumas. */
export function canteiroNoPonto(u: number, v: number, luzU: number, luzV: number, saida: NoCanteiro): void {
  const mancha = Math.sin(u * 0.07 + 1.3 * Math.sin(v * 0.05)) * Math.sin(v * 0.09 + 0.8 * Math.sin(u * 0.06 + 2))
  saida.luz = mancha * 0.07 + (hash(Math.floor(u / 1.6), Math.floor(v / 1.6), SEMENTE_DO_CANTEIRO) - 0.5) * 0.1
  saida.folha = 0
  saida.flor = 0
  let naSombra = false
  for (const m of moitasPerto(Math.floor(u / CELULA_DA_MOITA_PX), Math.floor(v / CELULA_DA_MOITA_PX))) {
    const x = u - m.x
    const y = v - m.y
    const longe = x * x + y * y
    if (longe > (m.r + 4) * (m.r + 4)) continue
    const beira = m.r * (0.9 + 0.1 * Math.sin(Math.atan2(y, x) * 5 + m.sorte * 20))
    if (longe < beira * beira) {
      saida.folha = 1
      saida.sorteio = m.sorte
      // O lado da luz clareia, o outro escurece: a moita é uma bola.
      saida.luz = (0.24 * (x * luzU + y * luzV)) / m.r - (0.1 * longe) / (m.r * m.r) + (hash(Math.floor(u / 2), Math.floor(v / 2), SEMENTE_DO_CANTEIRO + 5) - 0.5) * 0.16
      if (m.sorte > 0.62) {
        // Florzinhas redondas, uma em cada cinco células de 3,6 px.
        const cu = Math.floor(u / PASSO_DA_FLOR_PX)
        const cv = Math.floor(v / PASSO_DA_FLOR_PX)
        const fu = u - (cu + 0.5) * PASSO_DA_FLOR_PX
        const fv = v - (cv + 0.5) * PASSO_DA_FLOR_PX
        if (fu * fu + fv * fv < 2.1 && hash(cu, cv, SEMENTE_DO_CANTEIRO + 6) > 0.76) saida.flor = 1
      }
      return
    }
    // A sombra da moita na grama cai para o lado oposto da luz.
    const sx = x + luzU * 3.5
    const sy = y + luzV * 3.5
    if (sx * sx + sy * sy < beira * beira) naSombra = true
  }
  if (naSombra) saida.luz -= 0.22
}
