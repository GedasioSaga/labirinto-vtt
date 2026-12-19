/**
 * OS NOMES DO CENSO (Cidade viva, B1): só dado, lido por `censo.ts`.
 *
 * O medieval é o do protótipo aprovado (`docs/design/imersao/populacao/censo.js`), NA MESMA ORDEM: com a mesma
 * semente, a pessoa daqui tem o nome, a idade, o jeito e o rosto da do protótipo (a régua de `censo.test.ts`). Trocar
 * a ordem ou o tamanho de uma lista medieval troca o rosto de quem o grupo já viu. O moderno é PALPITE (o protótipo
 * só tem a Vila do Vau).
 */

import type { Epoca } from '../../types/mapa/epoca'
import type { UsoDaZona } from '../../types/populacao'

type PorEpoca = Readonly<Record<Epoca, readonly string[]>>

export const NOMES_DELA: PorEpoca = {
  medieval: ['Ana', 'Benedita', 'Custódia', 'Dalva', 'Eulália', 'Filipa', 'Graça', 'Hortênsia', 'Inês', 'Joana', 'Leocádia', 'Marta', 'Natércia', 'Odete', 'Prudência', 'Quitéria', 'Rosa', 'Sancha', 'Teodora', 'Urraca', 'Violante', 'Zulmira', 'Brites', 'Isaura'],
  moderno: ['Juliana', 'Patrícia', 'Fernanda', 'Camila', 'Aline', 'Vanessa', 'Letícia', 'Bruna', 'Débora', 'Priscila', 'Tatiane', 'Simone', 'Cláudia', 'Renata', 'Sandra', 'Luciana', 'Márcia', 'Viviane', 'Gabriela', 'Larissa', 'Daniela', 'Rita', 'Sônia', 'Kátia'],
}

export const NOMES_DELE: PorEpoca = {
  medieval: ['Abel', 'Bento', 'Caetano', 'Dimas', 'Elói', 'Fausto', 'Gaspar', 'Horácio', 'Inácio', 'Joaquim', 'Lourenço', 'Mateus', 'Nuno', 'Olavo', 'Pascoal', 'Rufino', 'Simão', 'Tomé', 'Valter', 'Xavier', 'Anselmo', 'Belmiro', 'Crispim', 'Duarte'],
  moderno: ['Carlos', 'Marcelo', 'Rodrigo', 'Fábio', 'Anderson', 'Leandro', 'Ricardo', 'Thiago', 'Bruno', 'Diego', 'Eduardo', 'Gustavo', 'Júlio', 'Renato', 'Sérgio', 'Paulo', 'Rogério', 'Wagner', 'Alexandre', 'Márcio', 'Cristiano', 'Robson', 'Wellington', 'Everton'],
}

export const SOBRENOMES: PorEpoca = {
  medieval: ['do Vau', 'Pedreira', 'Salgado', 'Ferraz', 'Moura', 'Cardoso', 'Lobo', 'Rebelo', 'Seixas', 'Barroso', 'Quintela', 'Taveira', 'Coutinho', 'Mourão', 'Valadares', 'Sardinha', 'Borralho', 'Carvoeiro', 'Teles', 'Arruda'],
  moderno: ['Silva', 'Souza', 'Oliveira', 'Santos', 'Pereira', 'Costa', 'Rodrigues', 'Almeida', 'Nascimento', 'Lima', 'Araújo', 'Fernandes', 'Carvalho', 'Gomes', 'Martins', 'Rocha', 'Ribeiro', 'Barbosa', 'Teixeira', 'Moreira'],
}

/**
 * As ruas de cada uso, para a casa da pessoa ("Rua das Bancas, 34"). As medievais de comércio, porto, templo e
 * militar são as do Mercado, Porto, Templo e Quartel do protótipo; as de moradia, as da Nobreza e da Favela juntas.
 * O resto é PALPITE.
 */
export const RUAS_DO_USO: Readonly<Record<UsoDaZona, PorEpoca>> = {
  moradia: {
    medieval: ['Rua de Cima', 'Alameda dos Vaz', 'Largo do Chafariz', 'Morro do Vau', 'Beco das Lavadeiras', 'Escadinha do Rato'],
    moderno: ['Rua das Acácias', 'Travessa São José', 'Conjunto Habitacional Bloco C', 'Rua Projetada 4', 'Vila dos Operários'],
  },
  comercio: {
    medieval: ['Rua das Bancas', 'Beco do Sal', 'Praça do Mercado', 'Rua do Meio'],
    moderno: ['Avenida Central', 'Rua do Comércio', 'Galeria Paulista', 'Calçadão da XV'],
  },
  porto: {
    medieval: ['Cais Velho', 'Rua dos Calafates', 'Travessa das Redes'],
    moderno: ['Avenida Portuária', 'Rua do Armazém 3', 'Cais do Terminal'],
  },
  obra: {
    medieval: ['Rua Nova', 'Largo da Pedreira', 'Beco dos Andaimes'],
    moderno: ['Rua Projetada 9', 'Loteamento Jardim Novo', 'Avenida em Obras'],
  },
  parque: {
    medieval: ['Passeio do Rei', 'Alameda das Tílias', 'Largo do Coreto'],
    moderno: ['Rua do Parque', 'Alameda das Palmeiras', 'Praça da Fonte'],
  },
  industria: {
    medieval: ['Rua dos Curtumes', 'Beco das Forjas', 'Rua do Moinho'],
    moderno: ['Distrito Industrial', 'Rua da Fábrica', 'Avenida das Indústrias'],
  },
  templo: {
    medieval: ['Largo do Sino', 'Escadaria da Fé', 'Rua dos Círios'],
    moderno: ['Rua da Matriz', 'Largo da Igreja', 'Travessa do Convento'],
  },
  militar: {
    medieval: ['Pátio da Guarda', 'Rua da Muralha'],
    moderno: ['Vila Militar', 'Avenida do Quartel'],
  },
  campo: {
    medieval: ['Caminho do Moinho', 'Quinta do Vale', 'Herdade das Oliveiras'],
    moderno: ['Estrada Vicinal 2', 'Sítio Boa Esperança', 'Fazenda Santa Rita'],
  },
  servico: {
    medieval: ['Rua da Câmara', 'Largo do Pelourinho', 'Rua da Botica'],
    moderno: ['Rua da Prefeitura', 'Avenida do Hospital', 'Rua da Delegacia'],
  },
}

/** O jeito de cada um (o do protótipo; vale para as duas épocas). */
export const TRACOS: readonly string[] = [
  'fala alto demais',
  'manca da perna esquerda',
  'deve dinheiro ao dono da taverna',
  'coleciona botões',
  'tem medo de cachorro',
  'ri de tudo',
  'conta a mesma história duas vezes',
  'desconfia de forasteiro',
  'cheira a peixe',
  'canta enquanto trabalha',
  'perdeu um dente na briga do ano passado',
  'sabe ler, e se gaba disso',
  'jura que viu um fantasma no cais',
  'é parente do capitão da guarda',
  'vende fiado e cobra com juros',
  'nunca saiu da cidade',
]
