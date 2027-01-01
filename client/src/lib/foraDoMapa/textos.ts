import type { TipoDeFora } from './semSelecao'

/** Como o mestre chama cada tipo, no singular e no plural. A ORDEM é a da frase: o que ele procura primeiro vem primeiro. */
const NOMES: Readonly<Record<TipoDeFora, readonly [string, string]>> = {
  pin: ['pino', 'pinos'],
  token: ['ficha', 'fichas'],
  region: ['sala', 'salas'],
  prop: ['móvel', 'móveis'],
  wall: ['parede', 'paredes'],
  light: ['luz', 'luzes'],
  stair: ['escada', 'escadas'],
  drawing: ['desenho', 'desenhos'],
  carimbo: ['carimbo', 'carimbos'],
  zone: ['zona oculta', 'zonas ocultas'],
  agua: ['água', 'águas'],
  trilho: ['trilho', 'trilhos'],
  abismo: ['abismo', 'abismos'],
  barranco: ['barranco', 'barrancos'],
  floor: ['peça de chão', 'peças de chão'],
  poca: ['poça', 'poças'],
  plataforma: ['plataforma', 'plataformas'],
  gente: ['área de gente', 'áreas de gente'],
  gas: ['gás', 'gases'],
  papel: ['papel', 'papéis'],
  selo: ['selo de jogo', 'selos de jogo'],
}

/** "3 pinos, 1 ficha, 12 móveis". Sem nada: texto vazio. */
export function contaDasPecas(tipos: readonly TipoDeFora[]): string {
  const quantos = new Map<string, number>()
  for (const tipo of tipos) quantos.set(tipo, (quantos.get(tipo) ?? 0) + 1)
  return Object.entries(NOMES)
    .flatMap(([tipo, [um, varios]]) => {
      const n = quantos.get(tipo) ?? 0
      return n === 0 ? [] : [`${n} ${n === 1 ? um : varios}`]
    })
    .join(', ')
}

/** "ficha": o que é a peça que já aparece pelo nome. */
export const nomeDoTipo = (tipo: TipoDeFora): string => NOMES[tipo][0]

/** O que o programa diz da peça maior que o mapa: trazida, ela encosta no canto e ainda passa da outra borda. */
export const MAIOR_QUE_O_MAPA = 'maior que o mapa: uma parte segue fora'
