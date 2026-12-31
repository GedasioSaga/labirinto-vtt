import type { LugarDaLoja } from '../../types/mapa/loja'

/** OS LUGARES onde a loja pode estar. O cenário é só o lugar: o balcão, a parede, a luz e a madeira (`loja/arte/cenarios.ts`). `placas`: nomes de sugestão. */
export const CENARIOS: Readonly<Record<LugarDaLoja, { nome: string; placas: readonly string[] }>> = {
  feira: { nome: 'Barraca de feira', placas: ['Banca da Praça', 'Feira de Quinta', 'A Barraca Azul'] },
  liso: { nome: 'Liso', placas: ['A Loja', 'Vitrine', 'Tem de Tudo'] },
  ferreiro: { nome: 'Ferreiro', placas: ['Bigorna Velha', 'Fogo e Ferro', 'A Boa Têmpera'] },
  boticario: { nome: 'Boticário', placas: ['Folha e Raiz', 'O Almofariz', 'Casa das Ervas'] },
  taverna: { nome: 'Taverna', placas: ['O Javali Manso', 'Três Canecas', 'A Lareira'] },
  livraria: { nome: 'Livraria', placas: ['Página Virada', 'O Canto da Traça', 'Tinta Fresca'] },
  joalheiro: { nome: 'Joalheiro', placas: ['O Brilho Certo', 'Prata e Promessa', 'Casa do Sinete'] },
  armazem: { nome: 'Armazém', placas: ['Secos e Molhados', 'Barril Cheio', 'O Entreposto'] },
  viajante: { nome: 'Carroça de viagem', placas: ['A Carroça Listrada', 'Caravana do Sul', 'Estrada Afora'] },
  clandestino: { nome: 'Porão clandestino', placas: ['Sem Placa', 'A Porta dos Fundos', 'Ninguém Viu'] },
  leilao: { nome: 'Palco de leilão', placas: ['Casa do Martelo', 'O Último Lance', 'Salão das Velas'] },
}

export const LUGARES_DA_LOJA: readonly LugarDaLoja[] = ['feira', 'liso', 'ferreiro', 'boticario', 'taverna', 'livraria', 'joalheiro', 'armazem', 'viajante', 'clandestino', 'leilao']
export const LUGAR_DE_FABRICA: LugarDaLoja = 'feira'
