import type { Epoca } from '../../types/mapa/epoca'
import { EPOCA_PADRAO } from './arranjo'
import { modeloDeInterior, MODELOS_DE_INTERIOR, type ModeloDeInterior } from './modelos'
import type { OpcoesDaSaida } from './saidaDaVez'
import { todasAsVariantes, VARIANTE_DE_BASE } from './variantes'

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
  // Antes do escritório e do quartel: o "Rádio do quartel" é a sala de rádio dele. E a radiologia, antes: ela é do hospital.
  ['radiolog', 'hospital'],
  ['radioter', 'hospital'],
  ['radiogr', 'hospital'],
  ['raio x', 'hospital'],
  ['radio', 'salaDeRadio'],
  ['transmiss', 'salaDeRadio'],
  ['comunicac', 'salaDeRadio'],
  ['telegraf', 'salaDeRadio'],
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
  // Depois do depósito, do celeiro e do jardim: o "Jardim do hospital" é um jardim, e saía com dez leitos. Antes da sala: a
  // "Sala de cirurgia" é do hospital.
  ['hospital', 'hospital'],
  ['enfermaria', 'hospital'],
  ['clinica', 'hospital'],
  ['consultorio', 'hospital'],
  ['cirurgia', 'hospital'],
  ['cirurgic', 'hospital'],
  ['ambulatorio', 'hospital'],
  ['sala', 'salaDeEstar'],
]

/**
 * O modelo que é um prédio, e não uma sala: a palavra do nome e a versão dele. No Hospital cada versão é outra sala, e sem isto a
 * "Sala de cirurgia" saía com oito leitos e nenhuma mesa de cirurgia. O `true` pede a palavra inteira: a "Esperança" não é uma espera.
 */
const PALAVRAS_DA_VERSAO: Readonly<Partial<Record<string, readonly (readonly [string, string, true?])[]>>> = {
  hospital: [
    ['enfermaria', VARIANTE_DE_BASE],
    ['recepcao', 'recepcao'],
    ['espera', 'recepcao', true],
    ['cirurgia', 'cirurgia'],
    ['cirurgic', 'cirurgia'],
    ['consultorio', 'consultorio'],
    ['ambulatorio', 'consultorio'],
  ],
}

/** Com uma destas no nome, a sala não é a de rádio: o "Depósito de rádios" guarda, e o "Laboratório radioativo" não transmite. */
const NAO_E_A_DE_RADIO: readonly string[] = ['deposito', 'armazem', 'despensa', 'porao', 'radioat']

/** O nome sem acento e em minúsculas. */
function semAcento(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

const palavrasDe = (nome: string): string[] => semAcento(nome).split(/[^a-z0-9]+/).filter((p) => p.length > 0)

/** Palavra curta só vale inteira ("bar" não pega "barril"); a longa vale pelo começo ("dormitório", "quartos"). */
const bate = (p: string, chave: string): boolean => p === chave || (chave.length >= PALAVRA_LONGA && p.startsWith(chave))

/** O id do modelo que o nome da sala diz ("Quarto do Tomé", "Taverna"); `undefined` se o nome não diz nenhum. */
export function modeloPeloNome(nomeDaSala: string): string | undefined {
  const palavras = palavrasDe(nomeDaSala)
  const tem = (chave: string): boolean => palavras.some((p) => bate(p, chave))
  for (const [chave, modelo] of PALAVRAS) if (tem(chave) && !(modelo === 'salaDeRadio' && NAO_E_A_DE_RADIO.some(tem))) return modelo
  return undefined
}

/**
 * A versão que o nome da sala diz dentro do modelo e da época; `undefined` se não diz. Vale a primeira palavra conhecida do nome,
 * porque é ela que diz a sala: "Recepção do consultório" é uma recepção.
 */
export function versaoPeloNome(nomeDaSala: string, modeloId: string, epoca: Epoca): string | undefined {
  const modelo = modeloDeInterior(modeloId)
  const chaves = PALAVRAS_DA_VERSAO[modeloId]
  if (modelo === undefined || chaves === undefined) return undefined
  for (const p of palavrasDe(nomeDaSala)) {
    const dita = chaves.find(([chave, , inteira]) => (inteira === true ? p === chave : bate(p, chave)))
    if (dita !== undefined) return todasAsVariantes(modelo).find((v) => v.id === dita[1] && (v.epoca === 'ambas' || v.epoca === epoca))?.id
  }
  return undefined
}

/** As opções do arranjo com a versão que o nome da sala diz (`OpcoesDoArranjo.varianteDoNome`): todo clique que mobilia passa por aqui. */
export function comAVersaoDoNome(opcoes: OpcoesDaSaida, nomeDaSala: string, modeloId: string): OpcoesDaSaida {
  const versao = versaoPeloNome(nomeDaSala, modeloId, opcoes.epoca ?? EPOCA_PADRAO)
  return versao === undefined ? opcoes : { ...opcoes, varianteDoNome: versao }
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
