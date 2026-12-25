import type { GestoDaPlanta } from '../bancadaLivre'

/**
 * AS PLANTAS POR DENTRO (docs/design/alquimia/DESENHO.md): a família, o gesto certo, as duas faces e a mania de cada uma. É o que
 * o grupo descobre misturando, então **a página do jogador nunca importa daqui** (`segredo.test.ts`). Planta nova é uma linha aqui
 * e uma em `../tabela.ts`. A ordem da lista decide quem dá o nome ao frasco: a de cima dá o nome, a de baixo o jeito.
 */

export type Familia = 'vida' | 'vigor' | 'mente' | 'limpeza' | 'torpor' | 'reforco'

/** O que cuida. Todo número é o de fábrica; o mestre muda em `ajustes.ts`. */
export interface FaceClara {
  hp?: number
  sp?: number
  /** Condições que saem, pelo nome da lista de fábrica. */
  tira?: readonly string[]
  /** Condição boa que entra. Só existe na batalha. */
  da?: { nome: string; turnos: number }
  /** O que o programa não sabe fazer: vai escrito, e o mestre decide. */
  texto?: { normal: string; forte: string }
}

/** O que derruba: a condição, por quantos turnos, e o teste para escapar. `cd` nulo = quem inala não escapa. */
export interface FaceEscura {
  nome: string
  turnos: number
  cd: number | null
  atributo: 'resistencia' | 'intuicao' | 'percepcao' | 'determinacao'
}

export interface PlantaPorDentro {
  id: string
  familia: Familia
  gesto: GestoDaPlanta
  clara: FaceClara | null
  escura: FaceEscura | null
  mania: string
  /** O frasco dela sozinha. */
  nome: string
  /** O nome que ela dá a uma mistura quando vem primeiro, e o gênero dele. */
  substantivo: readonly [nome: string, genero: 'm' | 'f']
  /** O jeito que ela dá quando vem depois. */
  adjetivo: readonly [masculino: string, feminino: string]
  /** O jeito da face escura: "Gás Cegante". */
  derruba: string
}

export const POR_DENTRO: readonly PlantaPorDentro[] = [
  { id: 'vitalis', familia: 'vida', gesto: 'extrair', clara: { hp: 150 }, escura: { nome: 'Enfraquecido', turnos: 2, cd: 12, atributo: 'resistencia' }, mania: 'Brotam florzinhas no cabelo até o fim do dia.', nome: 'Fórmula de Recuperação', substantivo: ['Seiva', 'f'], adjetivo: ['Vital', 'Vital'], derruba: 'Enfraquecedor' },
  { id: 'rubra', familia: 'vida', gesto: 'extrair', clara: { hp: 60, tira: ['Sangrando'] }, escura: { nome: 'Sangrando', turnos: 3, cd: 12, atributo: 'resistencia' }, mania: 'Fica corado e fala mais alto do que queria.', nome: 'Estanca-Sangue', substantivo: ['Sangue', 'm'], adjetivo: ['Rubro', 'Rubra'], derruba: 'Sangrento' },
  { id: 'cinzas', familia: 'vida', gesto: 'moer', clara: { tira: ['Queimando'], da: { nome: 'Regenerando', turnos: 3 } }, escura: { nome: 'Corroído', turnos: 2, cd: 13, atributo: 'resistencia' }, mania: 'Solta fumacinha pela boca a cada palavra.', nome: 'Renascer das Cinzas', substantivo: ['Brasa', 'f'], adjetivo: ['Cinzento', 'Cinzenta'], derruba: 'Corrosivo' },
  { id: 'solar', familia: 'vigor', gesto: 'moer', clara: { hp: 40, sp: 60 }, escura: { nome: 'Queimando', turnos: 2, cd: 13, atributo: 'resistencia' }, mania: 'Brilha de leve no escuro: não dá para se esconder.', nome: 'Gole de Sol', substantivo: ['Clarão', 'm'], adjetivo: ['Solar', 'Solar'], derruba: 'Incendiário' },
  { id: 'pedra', familia: 'vigor', gesto: 'moer', clara: { da: { nome: 'Protegido', turnos: 3 } }, escura: { nome: 'Lento', turnos: 2, cd: 12, atributo: 'resistencia' }, mania: 'Cada passo faz barulho de pedra.', nome: 'Pele de Pedra', substantivo: ['Couraça', 'f'], adjetivo: ['Pétreo', 'Pétrea'], derruba: 'Pesado' },
  { id: 'despertar', familia: 'vigor', gesto: 'ferver', clara: { tira: ['Dormindo', 'Paralisado', 'Atordoado'] }, escura: null, mania: 'Não consegue ficar parado nem dormir hoje.', nome: 'Chamado da Manhã', substantivo: ['Alvorada', 'f'], adjetivo: ['Desperto', 'Desperta'], derruba: 'Desperto' },
  { id: 'lunar', familia: 'mente', gesto: 'ferver', clara: { tira: ['Confuso', 'Amedrontado', 'Silenciado'] }, escura: { nome: 'Confuso', turnos: 2, cd: 12, atributo: 'intuicao' }, mania: 'Fala tudo em forma de pergunta.', nome: 'Calma da Lua', substantivo: ['Luar', 'm'], adjetivo: ['Lunar', 'Lunar'], derruba: 'Enlouquecedor' },
  { id: 'azul', familia: 'mente', gesto: 'extrair', clara: { da: { nome: 'Focado', turnos: 3 } }, escura: { nome: 'Silenciado', turnos: 2, cd: 13, atributo: 'determinacao' }, mania: 'Fala baixinho e bem devagar.', nome: 'Foco Azul', substantivo: ['Calmaria', 'f'], adjetivo: ['Sereno', 'Serena'], derruba: 'Silenciador' },
  { id: 'olho', familia: 'mente', gesto: 'extrair', clara: { tira: ['Cego'], texto: { normal: 'Enxerga no escuro até o fim da cena: o mestre decide.', forte: 'Enxerga no escuro até o amanhecer: o mestre decide.' } }, escura: { nome: 'Cego', turnos: 2, cd: 13, atributo: 'percepcao' }, mania: 'Os olhos brilham em verde.', nome: 'Olho Aberto', substantivo: ['Olhar', 'm'], adjetivo: ['Atento', 'Atenta'], derruba: 'Cegante' },
  { id: 'purifica', familia: 'limpeza', gesto: 'moer', clara: { tira: ['Infectado', 'Corroído', 'Enfraquecido'] }, escura: { nome: 'Vulnerável', turnos: 2, cd: 13, atributo: 'resistencia' }, mania: 'Tudo tem gosto de sabão até amanhã.', nome: 'Purga da Raiz', substantivo: ['Purga', 'f'], adjetivo: ['Puro', 'Pura'], derruba: 'Fragilizante' },
  { id: 'amarelo', familia: 'limpeza', gesto: 'extrair', clara: { hp: 40, tira: ['Envenenado'] }, escura: { nome: 'Envenenado', turnos: 3, cd: 12, atributo: 'resistencia' }, mania: 'A pele fica amarela até o fim do dia.', nome: 'Contraveneno Amarelo', substantivo: ['Contraveneno', 'm'], adjetivo: ['Dourado', 'Dourada'], derruba: 'Venenoso' },
  { id: 'aquatica', familia: 'limpeza', gesto: 'extrair', clara: { hp: 90, tira: ['Queimando'] }, escura: { nome: 'Congelado', turnos: 1, cd: 13, atributo: 'resistencia' }, mania: 'As mãos pingam água sem parar.', nome: 'Bálsamo de Orvalho', substantivo: ['Orvalho', 'm'], adjetivo: ['Fresco', 'Fresca'], derruba: 'Congelante' },
  { id: 'liana', familia: 'torpor', gesto: 'ferver', clara: null, escura: { nome: 'Paralisado', turnos: 1, cd: null, atributo: 'resistencia' }, mania: 'A língua fica dormente: a fala sai enrolada.', nome: 'Paralisante', substantivo: ['Neblina', 'f'], adjetivo: ['Enevoado', 'Enevoada'], derruba: 'Paralisante' },
  { id: 'sono', familia: 'torpor', gesto: 'ferver', clara: null, escura: { nome: 'Dormindo', turnos: 2, cd: 12, atributo: 'resistencia' }, mania: 'Boceja, e quem está perto boceja junto.', nome: 'Sonífero', substantivo: ['Sonho', 'm'], adjetivo: ['Sonolento', 'Sonolenta'], derruba: 'Sonífero' },
  { id: 'branca', familia: 'reforco', gesto: 'ferver', clara: null, escura: null, mania: 'Flutua um dedo acima do chão por um minuto.', nome: 'Luz Engarrafada', substantivo: ['Luz', 'f'], adjetivo: ['Branco', 'Branca'], derruba: 'Branco' },
]

const PELO_ID: ReadonlyMap<string, PlantaPorDentro> = new Map(POR_DENTRO.map((planta) => [planta.id, planta]))
export const porDentroDe = (id: string): PlantaPorDentro | null => PELO_ID.get(id) ?? null
export const ordemDe = (id: string): number => POR_DENTRO.findIndex((planta) => planta.id === id)

/** Quem não divide o mesmo frasco. As duas somem. */
export const OPOSTAS: readonly (readonly [string, string])[] = [
  ['solar', 'aquatica'],
  ['solar', 'lunar'],
  ['rubra', 'pedra'],
  ['despertar', 'liana'],
  ['despertar', 'sono'],
]
export const saoOpostas = (a: string, b: string): boolean => OPOSTAS.some(([x, y]) => (x === a && y === b) || (x === b && y === a))

/** De frente uma para a outra na roda: somam, mas deixam a mania. */
export const seEstranham = (a: Familia, b: Familia): boolean => {
  const par = new Set([a, b])
  return (par.has('vida') && par.has('mente')) || (par.has('vigor') && par.has('limpeza'))
}
