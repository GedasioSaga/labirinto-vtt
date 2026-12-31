/**
 * OS MONUMENTOS: nome, tamanho e lugar de cada um. O desenho por partes de cada estilo mora em `obras.js` e nos
 * `obras*.js`; no estado só ficam o tipo, o lugar, o giro e o tamanho.
 */
import type { CidadeDoMapa } from '../../../types/mapa/cidade'
import type { MonumentoDoMapa, TipoDoMonumento } from '../../../types/mapa/imperio'
import type { EscolhasCompletas } from './estilos'

/** `w` é a frente e `d` o fundo, em quadrados. */
export const MONUMENTOS: Readonly<Record<TipoDoMonumento, { readonly nome: string; readonly w: number; readonly d: number }>> = {
  palacio: { nome: 'Palácio', w: 84, d: 80 },
  forum: { nome: 'Fórum', w: 40, d: 38 },
  templo: { nome: 'Templo', w: 26, d: 38 },
  termas: { nome: 'Termas', w: 40, d: 38 },
  arena: { nome: 'Arena', w: 41, d: 36 },
  circo: { nome: 'Circo', w: 133, d: 36 },
  mercado: { nome: 'Mercado', w: 40, d: 30 },
  quartel: { nome: 'Quartel', w: 40, d: 38 },
  biblioteca: { nome: 'Biblioteca', w: 32, d: 26 },
  jardim: { nome: 'Jardim', w: 40, d: 38 },
  porto: { nome: 'Porto de rio', w: 38, d: 16 },
  cemiterio: { nome: 'Cemitério', w: 34, d: 26 },
  acampamento: { nome: 'Acampamento', w: 40, d: 34 },
  castelo: { nome: 'Castelo', w: 36, d: 36 },
}
/** Os que ficam de pé: numa capital, todos; fora dela só o castelo da murada, como no arquivo. Sem nenhum a tirar, a mesma lista. */
export const monumentosDePe = ({ imperio, monumentos = [] }: Pick<CidadeDoMapa, 'imperio' | 'monumentos'>): readonly MonumentoDoMapa[] =>
  (imperio !== undefined || monumentos.every((m) => m.tipo === 'castelo') ? monumentos : monumentos.filter((m) => m.tipo === 'castelo'))

export const ESCALAS: readonly number[] = [1, 0.9, 0.8, 0.7]
/** Quem entra primeiro quando ele pede poucos; depois do último, os que a cidade grande repete. */
export const ORDEM: readonly TipoDoMonumento[] = ['palacio', 'forum', 'templo', 'termas', 'arena', 'mercado', 'quartel', 'jardim', 'porto', 'circo', 'biblioteca', 'cemiterio', 'acampamento']
export const REPETEM: readonly TipoDoMonumento[] = ['templo', 'jardim', 'mercado', 'biblioteca', 'quartel', 'forum', 'termas']
/**
 * Os que a cidade pede, na ordem em que entram: o palácio, os tipos ligados e, até fechar a conta, os que se repetem. Sem
 * canal o porto não entra na fila: não haveria água na frente dele, e a vaga ficaria vazia.
 */
export function filaDosMonumentos({ quais, monumentos, canal }: Pick<EscolhasCompletas, 'quais' | 'monumentos' | 'canal'>): TipoDoMonumento[] {
  const ligados = new Set<string>(['palacio', ...quais.split('+')])
  if (!canal) ligados.delete('porto')
  const repetem = REPETEM.filter((t) => ligados.has(t))
  return [...ORDEM.filter((t) => ligados.has(t)), ...(repetem.length ? Array.from({ length: monumentos }, (_, k) => repetem[k % repetem.length]) : [])].slice(0, monumentos)
}
/** Fora dos muros, junto da estrada. */
export const DE_FORA: readonly TipoDoMonumento[] = ['cemiterio', 'acampamento']
/** Só estes dois pedem lugar próprio: o circo é três quadras de comprido, o porto precisa da água na frente. */
export const temAguaNaFrente = (tipo: TipoDoMonumento): boolean => tipo === 'porto'
