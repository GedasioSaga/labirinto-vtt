/**
 * AS PASSAGENS QUE ANDAM (26/12/2026, ideia 8): por tipo, o desenho sem a folha (a parte parada) e a folha sozinha, na pose
 * fechada. Só servem enquanto a grade sobe ou a porta gira (`pixi/passagens/`): parada, a peça é a imagem inteira da versão dela,
 * uma só, sem nada por cima. Por isso não mora em `MOVEIS_QUE_MEXEM`, que divide a imagem o tempo todo.
 * A que prende numa casa só tem ainda a parte `porCima`: as barras que a tela cola sobre a ficha de dentro (`barrasPorCima.ts`).
 */
import type { TipoMobilia } from '../../../lib/mobilia/tipos'
import type { MontarMovel } from './contexto'
import { tuboPorCima } from './frostpunk/calor'
import { doPortaoDeEngrenagem } from './frostpunk/portao'
import { montarFolhaDoPortaoDaBase, montarPortaoDaBaseSemFolha } from './basePorFora/patio'
import { montarBracoDaCancela, montarCancelaSemBraco } from './cancelaListrada'
import { montarCelaModernaSemPorta, montarPortaDaCelaModerna } from './celaModerna'
import { montarFolhaDaGradeDeCorredor, montarGradeSemFolha } from './gradeDeCorredor'
import { montarFerroDaJaula, montarJaulaSemPorta, montarPortaDaJaula } from './jaulaDeChao'
import type { Cena } from './motor'
import { montarFolhaDaGradeDoPortao, montarPortaoSemGrade } from './portaoComGradeLevadica'
import { montarLajeDoPortao, montarPortaoDeRochaSemLaje } from './portaoDeRocha'
import { montarPonteSemTabuleiro, montarTabuleiroDaPonte } from './ponteLevadica'
import { montarFolhaDoPortaoDeJaula, montarPortaoDeJaulaSemFolha } from './portaoDeJaula'
import { montarCelaSemPorta, montarPortaDaCela } from './versoes/celaComGradeVersoes'
import { montarGaiolaSemPorta, montarGradesDaGaiola, montarPortaDaGaiola } from './versoes/gaiolaSuspensaVersoes'

export interface PassagemDesenhada {
  readonly parada: MontarMovel
  readonly folha: MontarMovel
  /** As barras por cima da ficha, na versão pedida (ausente = a 1ª do tipo). */
  readonly porCima?: (versao: string | undefined) => MontarMovel
}

/** O chão já tem a sombra da peça inteira: a parte de cima só guarda a altura de cada coisa, que é o que a 3/4 lê. */
const semSombra = (montar: MontarMovel): MontarMovel => (c, cena) => {
  const base: Cena = { partes: [], sombras: [] }
  montar(c, base)
  if (base.corDoPiso !== undefined) cena.corDoPiso = base.corDoPiso
  cena.partes.push(...base.partes)
  cena.sombras.push(...base.sombras.filter((s) => s.z > 0).map((s) => ({ ...s, forca: 0 })))
}

const PASSAGENS: Readonly<Partial<Record<TipoMobilia, PassagemDesenhada>>> = {
  portaoComGradeLevadica: { parada: montarPortaoSemGrade, folha: montarFolhaDaGradeDoPortao },
  jaulaDeChao: {
    parada: montarJaulaSemPorta,
    folha: montarPortaDaJaula,
    porCima: (versao) => semSombra(montarFerroDaJaula(versao === undefined ? 'preso' : versao === 'aberta' ? 'semPorta' : 'vazia')),
  },
  gaiolaSuspensa: { parada: montarGaiolaSemPorta, folha: montarPortaDaGaiola, porCima: (versao) => semSombra(montarGradesDaGaiola(versao === 'abertaVazia')) },
  celaComGrade: { parada: montarCelaSemPorta, folha: montarPortaDaCela },
  celaModerna: { parada: montarCelaModernaSemPorta, folha: montarPortaDaCelaModerna },
  portaoDeJaula: { parada: montarPortaoDeJaulaSemFolha, folha: montarFolhaDoPortaoDeJaula },
  portaoDeRocha: { parada: montarPortaoDeRochaSemLaje, folha: montarLajeDoPortao },
  portaoDaBase: { parada: montarPortaoDaBaseSemFolha, folha: montarFolhaDoPortaoDaBase },
  portaoDeEngrenagem: { parada: doPortaoDeEngrenagem.guarda.inteira, folha: doPortaoDeEngrenagem.folha.inteira },
  gradeDeCorredor: { parada: montarGradeSemFolha, folha: montarFolhaDaGradeDeCorredor },
  cancelaListrada: { parada: montarCancelaSemBraco(false), folha: montarBracoDaCancela },
  ponteLevadica: { parada: montarPonteSemTabuleiro, folha: montarTabuleiroDaPonte },
}

/** O feitio que tem a parte parada ou a folha diferentes das do tipo, pela versão com que a tela a pede (a aberta: `comoNoPasso`). */
const DO_FEITIO: Readonly<Partial<Record<TipoMobilia, Readonly<Partial<Record<string, PassagemDesenhada>>>>>> = {
  cancelaListrada: { deTremErguida: { parada: montarCancelaSemBraco(true), folha: montarBracoDaCancela } },
}

/** O tubo não abre nem fecha: só cobre a ficha que passa embaixo dele. */
export const cobreAFicha = (tipo: TipoMobilia, versao: string | undefined): MontarMovel | null =>
  tipo === 'tuboGigante' ? semSombra(tuboPorCima(versao)) : (passagemDesenhada(tipo, versao)?.porCima?.(versao) ?? null)

export function passagemDesenhada(tipo: TipoMobilia, versao?: string): PassagemDesenhada | null {
  if (!Object.hasOwn(PASSAGENS, tipo)) return null
  return (versao === undefined ? undefined : DO_FEITIO[tipo]?.[versao]) ?? PASSAGENS[tipo] ?? null
}
