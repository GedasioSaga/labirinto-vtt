/** OS NOMES: de gente e de bairro. Os de gente são os do censo do programa. */
export const NOMES_DELA = ['Ana', 'Benedita', 'Custódia', 'Dalva', 'Eulália', 'Filipa', 'Graça', 'Hortênsia', 'Inês', 'Joana', 'Leocádia', 'Marta', 'Natércia', 'Odete', 'Prudência', 'Quitéria', 'Rosa', 'Sancha', 'Teodora', 'Urraca', 'Violante', 'Zulmira', 'Brites', 'Isaura']
export const NOMES_DELE = ['Abel', 'Bento', 'Caetano', 'Dimas', 'Elói', 'Fausto', 'Gaspar', 'Horácio', 'Inácio', 'Joaquim', 'Lourenço', 'Mateus', 'Nuno', 'Olavo', 'Pascoal', 'Rufino', 'Simão', 'Tomé', 'Valter', 'Xavier', 'Anselmo', 'Belmiro', 'Crispim', 'Duarte']
export const SOBRENOMES = ['do Vau', 'Pedreira', 'Salgado', 'Ferraz', 'Moura', 'Cardoso', 'Lobo', 'Rebelo', 'Seixas', 'Barroso', 'Quintela', 'Taveira', 'Coutinho', 'Mourão', 'Valadares', 'Sardinha', 'Borralho', 'Carvoeiro', 'Teles', 'Arruda']
export const JEITOS = ['fala alto demais', 'manca da perna esquerda', 'deve dinheiro na taverna', 'coleciona botões', 'tem medo de cachorro', 'ri de tudo', 'não dorme direito', 'guarda um segredo da vizinha', 'canta enquanto trabalha', 'conhece todos os atalhos', 'nunca viu o mar de perto', 'reza antes de sair', 'joga dados às escondidas', 'cria pombos', 'escuta atrás da porta', 'promete e esquece']

const BAIRROS = {
  simples: ['Baixa do Moinho', 'Vila do Poço', 'Campo das Oliveiras', 'Beira do Vau', 'Alto da Lenha', 'Vila Nova', 'Várzea', 'Curral Velho', 'Fonte Fria', 'Cantinho'],
  densas: ['Becos do Meio', 'Escadinhas', 'Rua Funda', 'Viela dos Varais', 'Cortiço Novo', 'Arcos', 'Travessas', 'Bairro do Sino', 'Ladeira Curta'],
  nobre: ['Alto dos Solares', 'Jardins do Conde', 'Colina Dourada', 'Paço de Cima', 'Rua dos Brasões', 'Quinta das Rosas'],
  comercio: ['Rua das Bancas', 'Mercado Velho', 'Praça dos Panos', 'Feira do Meio', 'Rua do Pão', 'Largo das Especiarias'],
  oficina: ['Rua dos Ferreiros', 'Curtumes', 'Fornos', 'Bairro das Bigornas', 'Olaria', 'Rua dos Tanoeiros'],
  porto: ['Cais do Peixe', 'Armazéns do Norte', 'Ribeira', 'Rua das Redes', 'Doca Velha', 'Ponta das Cordas'],
  templo: ['Adro do Templo', 'Largo do Sino', 'Terreiro Santo', 'Claustro'],
}
/** O próximo nome livre para uma zona deste tipo. */
export function nomeParaZona(tipo, usados) {
  const lista = BAIRROS[tipo] || ['Bairro']
  const livre = lista.find((n) => !usados.has(n))
  if (livre) return livre
  for (let k = 2; ; k += 1) for (const n of lista) if (!usados.has(`${n} ${k}`)) return `${n} ${k}`
}
