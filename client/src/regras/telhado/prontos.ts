/**
 * OS TELHADOS PRONTOS e o Sortear: um toque veste a sala inteira (a forma, o material, a cor e os enfeites), num passo só do
 * desfazer. Tudo o que eles põem o mestre muda depois, no mesmo painel. Puro.
 */
import type { TelhadoPronto } from '../../lib/telhado/telhadoDaSala'
import { PALETA_DO_TETO } from '../../lib/telhado/paletas'
import { FORMAS_DO_TELHADO, type TelhadoDaSala } from '../../types/mapa/telhados'
import { ehLaje, formaQueCabe, MATERIAIS_DA_FORMA, temCumeeira, temDescida, temLadoDaCumeeira } from './catalogo'
import type { PlantaDoTelhado } from './planta'

export const TELHADOS_PRONTOS = ['casaDeVila', 'celeiro', 'templo', 'fabrica', 'torre', 'casarao'] as const

export type NomeDoPronto = (typeof TELHADOS_PRONTOS)[number]

const corDe = (modelo: keyof typeof PALETA_DO_TETO, id: string): string | null => PALETA_DO_TETO[modelo].find((c) => c.id === id)?.hex ?? null

/** O telhado pronto para esta sala. A Torre é a única que olha a planta: cone na redonda, pirâmide na de cantos. */
export function telhadoPronto(nome: NomeDoPronto, planta: PlantaDoTelhado | null): TelhadoPronto {
  switch (nome) {
    case 'casaDeVila':
      return { telhado: { forma: 'duasAguas', inclinacao: 35, fumaca: true, lucarnas: 2 }, modelo: 'telhas', cor: null, chamine: true }
    case 'celeiro':
      return { telhado: { forma: 'celeiro', cataVento: true }, modelo: 'madeira', cor: corDe('madeira', 'vermelho-celeiro'), chamine: false }
    case 'templo':
      return { telhado: { forma: 'pagode', beiral: 12, cumeeiraEnfeitada: true }, modelo: 'ardosia', cor: null, chamine: false }
    case 'fabrica':
      return { telhado: { forma: 'dentesDeSerra', quantasChamines: 2, fumaca: true }, modelo: 'metal', cor: corDe('metal', 'zinco-claro'), chamine: true }
    case 'torre':
      return { telhado: { forma: planta?.tipo === 'redonda' ? 'cone' : 'piramide', inclinacao: 50 }, modelo: 'ardosia', cor: corDe('ardosia', 'grafite'), chamine: false }
    case 'casarao':
      return { telhado: { forma: 'mansarda', quantasChamines: 2, lucarnas: 4, calha: true }, modelo: 'ardosia', cor: null, chamine: true }
  }
}

/** Um telhado sorteado que cabe nesta sala, com material que a forma aceita. `sorte` devolve de 0 a 1 (sem chegar a 1). */
export function sortearTelhado(planta: PlantaDoTelhado, grade: number, sorte: () => number): TelhadoPronto {
  const um = <T>(lista: readonly T[]): T => lista[Math.min(lista.length - 1, Math.floor(sorte() * lista.length))]
  const chance = (parte: number): boolean => sorte() < parte
  const forma = um(FORMAS_DO_TELHADO.filter((f) => formaQueCabe(f, planta, grade).motivo === undefined))
  const modelo = um(MATERIAIS_DA_FORMA[forma])
  const inclinado = !ehLaje(forma)
  const chamine = chance(0.5)
  const telhado: TelhadoDaSala = { forma }
  if (inclinado) {
    telhado.inclinacao = um([20, 25, 30, 35, 40, 45, 50])
    telhado.beiral = um([4, 6, 8, 10, 12])
    if (chance(0.35)) telhado.lucarnas = um([1, 2, 3, 4])
    if (chance(0.3)) telhado.calha = true
    if (chance(0.15)) telhado.torrinha = um([1, 2, 3, 4] as const)
    if (temCumeeira(forma) && chance(0.3)) telhado.cumeeiraEnfeitada = true
  }
  if (temLadoDaCumeeira(forma, planta) && chance(0.35)) telhado.atravessada = true
  if (temDescida(forma) && chance(0.5)) telhado.descida = um([1, 2, 3] as const)
  if (forma !== 'jardim' && chance(0.2)) telhado.claraboias = um([1, 2])
  if (chance(0.2)) telhado.cataVento = true
  if (chamine && chance(0.7)) telhado.fumaca = true
  if (chamine && chance(0.3)) telhado.quantasChamines = 2
  return { telhado, modelo, cor: um(PALETA_DO_TETO[modelo]).hex, chamine }
}
