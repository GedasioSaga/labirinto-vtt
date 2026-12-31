/** OS MODELOS PRONTOS: cada um troca as frases do pino pelas dele. Os da intenção são os que o pino já traz ao nascer. */
import type { EfeitoDaAutomacao } from '../../types/map'
import type { FraseDoPino, QuandoDoPino, RegraDoPino } from '../../types/mapa/pinosDeIntencao'
import { FAZERES, listaDaFrase, type Fazer } from './frases'
import type { ComportamentoDeNascenca, ModeloDoPino } from './intencoes'

const faz = (fazer: Fazer): EfeitoDaAutomacao => ({ ...FAZERES[fazer].novo })
const som = (valor: string): EfeitoDaAutomacao => ({ ligado: true, alvo: '', tipo: 'som', valor })

type Rascunho = Omit<FraseDoPino, 'id'>
const frase = (quando: QuandoDoPino, efeitos: EfeitoDaAutomacao[], { uma = false, paraTodos = false } = {}): Rascunho => ({ ligada: true, quando, ...(paraTodos ? { paraTodos: true } : {}), lista: listaDaFrase(efeitos, uma) })
const aoTocar: QuandoDoPino = { tipo: 'clicar' }

const FRASES: Readonly<Record<ComportamentoDeNascenca, () => Rascunho[]>> = {
  bau: () => [frase(aoTocar, [faz('cartao'), som('moeda'), { ligado: true, alvo: '', tipo: 'darItem', valor: 'Bolsa de moedas' }], { uma: true })],
  armadilha: () => [frase({ tipo: 'perto', casas: 1 }, [faz('aparecer'), som('trovao'), faz('cartao'), faz('batalha'), faz('aviso')], { uma: true, paraTodos: true })],
  carta: () => [frase(aoTocar, [faz('texto'), faz('diario')])],
  placa: () => [frase(aoTocar, [faz('cartao')])],
  conversa: () => [frase(aoTocar, [faz('texto'), faz('aviso')])],
  secreta: () => [frase(aoTocar, [som('porta'), faz('area'), { ...faz('porta'), ligado: false }, faz('cartao')], { uma: true, paraTodos: true })],
  altar: () => [frase(aoTocar, [som('sussurro'), faz('texto')]), frase({ tipo: 'minutos', minutos: 10 }, [faz('aviso')])],
  pista: () => [frase(aoTocar, [faz('cartao'), faz('diario'), som('achou')])],
  perigo: () => [frase({ tipo: 'perto', casas: 3 }, [faz('cartao'), som('sino')], { uma: true }), frase(aoTocar, [faz('cartao')])],
  passagem: () => [frase(aoTocar, [som('porta'), faz('cena')])],
  missao: () => [frase(aoTocar, [faz('texto'), faz('diario')])],
  som: () => [frase({ tipo: 'perto', casas: 3 }, [som('sussurro')])],
}

/** Os sete do botão, na ordem dele. */
export const MODELOS: readonly { id: ModeloDoPino; nome: string; icone: string }[] = [
  { id: 'bau', nome: 'Baú', icone: 'bau' },
  { id: 'armadilha', nome: 'Armadilha', icone: 'armadilha' },
  { id: 'carta', nome: 'Carta', icone: 'carta' },
  { id: 'placa', nome: 'Placa', icone: 'exclamacao' },
  { id: 'conversa', nome: 'NPC com pergunta', icone: 'fala' },
  { id: 'secreta', nome: 'Passagem secreta', icone: 'porta' },
  { id: 'altar', nome: 'Altar', icone: 'altar' },
]

export const frasesDoModelo = (modelo: ComportamentoDeNascenca | null): FraseDoPino[] => (modelo === null ? [] : FRASES[modelo]().map((f, i) => ({ id: `f${i + 1}`, ...f })))

/** O que o modelo muda no pino além das frases: a armadilha nasce escondida, o baú vira lembrança. */
export function regraDoModelo(modelo: ComportamentoDeNascenca | null): Pick<RegraDoPino, 'escondido' | 'depois'> {
  if (modelo === 'bau') return { depois: 'lembranca' }
  if (modelo === 'armadilha') return { escondido: { casas: 0 } }
  if (modelo === 'secreta') return { escondido: { casas: 2 } }
  return {}
}
