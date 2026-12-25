/** O nome de um oculto dentro de um texto já pronto. Nomes inventados (repositório público). */
import { expect, it } from 'vitest'
import { verbeteNovo } from './enciclopedia'
import { semOsNomesOcultos } from './nomesNoTexto'
import type { TipoDeVerbete, Verbete } from './tipos'

const verbete = (tipo: TipoDeVerbete, id: string, titulo: string): [string, Verbete] => [id, { ...verbeteNovo(tipo, id, { campanhas: ['camp'], ordem: 1 }), id, titulo }]
const PRELUDIO = new Map([
  verbete('personagem', 'balta', 'Baltazar'),
  verbete('personagem', 'bento', 'Capitão Bento Lima'),
  verbete('lugar', 'cais', 'Cais'),
  verbete('lugar', 'porto', 'Porto de Baltazar'),
  verbete('personagem', 'ana', 'Ana Prado'),
  verbete('personagem', 'ana-2', 'Ana Torres'),
])
const conhecidos = new Set(['porto', 'ana'])
const sem = (texto: string) => semOsNomesOcultos(texto, PRELUDIO, (id) => conhecidos.has(id), new Map([['balta', ['Barbarruiva']], ['porto', ['Vila Queimada']]]))

it.each([
  ['Baltazar partiu.', 'alguém partiu.'],
  // Em caixa alta é o mesmo nome; em minúscula, "o cais" é o cais do texto.
  ['BALTAZAR partiu do Cais; o cais ficou vazio.', 'alguém partiu do um lugar; o cais ficou vazio.'],
  // O nome composto pelo primeiro nome; o tratamento sozinho não diz quem é.
  ['Bento sorriu. O Capitão de outro navio, não.', 'alguém sorriu. O Capitão de outro navio, não.'],
  // O nome que elas conhecem fica inteiro, em qualquer caixa, mesmo com o de um oculto dentro.
  ['O Porto de Baltazar é de Baltazar. PORTO DE BALTAZAR.', 'O Porto de Baltazar é de alguém. PORTO DE BALTAZAR.'],
  // Duas Anas, e uma elas conhecem: "Ana" já não é segredo, "Ana Torres" é.
  ['Ana viu Ana Torres.', 'Ana viu alguém.'],
  // O título de antes, que nenhuma menção guarda: o oculto some, o conhecido leva o de agora.
  ['Barbarruiva veio de Vila Queimada.', 'alguém veio de Porto de Baltazar.'],
])('%s', (texto, limpo) => expect(sem(texto)).toBe(limpo))
