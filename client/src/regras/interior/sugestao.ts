import { MODELOS_DE_INTERIOR, type ModeloDeInterior } from './modelos'

/*
 * A SUGESTÃO DO MODELO (PARTE-4, decisão 8): pelo nome da sala e, sem nome que diga, pelo tamanho. A função do
 * estabelecimento (parte 2, B6) entra na frente na I6. O sugerido é o primeiro cartão da escolha.
 */

/** Até quantas casas a sala sem nome que diga vira Quarto; acima, Sala de estar. */
export const CASAS_DO_QUARTO = 9

/** A partir de quantas letras a palavra vale pelo começo. */
const PALAVRA_LONGA = 5

/** Palavras do nome da sala (sem acento, minúsculas) e o modelo de cada uma, na ordem de conferir. */
const PALAVRAS: readonly (readonly [string, string])[] = [
  ['quarto', 'quarto'],
  ['dormit', 'quarto'],
  ['cozinha', 'cozinha'],
  ['banheiro', 'banheiro'],
  ['latrina', 'banheiro'],
  ['banho', 'banheiro'],
  ['taverna', 'taverna'],
  ['estalagem', 'taverna'],
  ['pousada', 'taverna'],
  ['bar', 'taverna'],
  ['loja', 'loja'],
  ['mercado', 'loja'],
  ['peixaria', 'loja'],
  ['ferraria', 'ferraria'],
  ['forja', 'ferraria'],
  ['escritorio', 'escritorio'],
  ['delegacia', 'delegacia'],
  ['quartel', 'delegacia'],
  ['guarda', 'delegacia'],
  ['cela', 'cela'],
  ['prisao', 'cela'],
  ['cadeia', 'cela'],
  ['masmorra', 'cela'],
  ['templo', 'templo'],
  ['capela', 'templo'],
  ['igreja', 'templo'],
  ['santuario', 'templo'],
  ['hospital', 'hospital'],
  ['enfermaria', 'hospital'],
  ['clinica', 'hospital'],
  ['consultorio', 'hospital'],
  ['cirurgia', 'hospital'],
  ['ambulatorio', 'hospital'],
  ['deposito', 'deposito'],
  ['armazem', 'deposito'],
  ['despensa', 'deposito'],
  ['porao', 'deposito'],
  // Os anexos da casa grande (P4b da parte 5, 18/12/2026).
  ['estabulo', 'estabulo'],
  ['cocheira', 'estabulo'],
  ['cavalarica', 'estabulo'],
  ['paiol', 'paiol'],
  ['celeiro', 'paiol'],
  ['quintal', 'quintal'],
  ['jardim', 'quintal'],
  ['patio', 'quintal'],
  ['sala', 'salaDeEstar'],
]

/** O nome sem acento e em minúsculas. */
function semAcento(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/** O id do modelo que o nome da sala diz ("Quarto do Tomé", "Taverna"); `undefined` se o nome não diz nenhum. */
export function modeloPeloNome(nomeDaSala: string): string | undefined {
  const palavras = semAcento(nomeDaSala).split(/[^a-z0-9]+/).filter((p) => p.length > 0)
  // Palavra curta só vale inteira ("bar" não pega "barril"); a longa vale pelo começo ("dormitório", "quartos").
  const bate = (p: string, chave: string): boolean => p === chave || (chave.length >= PALAVRA_LONGA && p.startsWith(chave))
  for (const [chave, modelo] of PALAVRAS) if (palavras.some((p) => bate(p, chave))) return modelo
  return undefined
}

/** O id do modelo sugerido para a sala: pelo nome; sem palavra conhecida, pelo tamanho em casas. */
export function modeloSugerido(nomeDaSala: string, casas: number): string {
  return modeloPeloNome(nomeDaSala) ?? (casas <= CASAS_DO_QUARTO ? 'quarto' : 'salaDeEstar')
}

/** Os modelos na ordem dos cartões: o sugerido primeiro, depois os outros na ordem do registro. */
export function modelosNaOrdem(sugerido: string): ModeloDeInterior[] {
  const primeiro = MODELOS_DE_INTERIOR.filter((m) => m.id === sugerido)
  return [...primeiro, ...MODELOS_DE_INTERIOR.filter((m) => m.id !== sugerido)]
}
