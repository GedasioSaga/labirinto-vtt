/** OS NOMES DOS LUGARES DO FROSTPUNK, por semente: lugar, número e ofício, sem marca de ninguém. O mestre troca na placa. */
import type { TipoDoFrostpunk } from '../../types/mapa/lugares'

export const NOME_DO_FRIO: Readonly<Record<TipoDoFrostpunk, string>> = {
  pracaDoGerador: 'Praça do gerador',
  minaDeCarvao: 'Mina de carvão',
  estufaERefeitorio: 'Estufa e refeitório',
  casaDasCaldeiras: 'Casa das caldeiras',
  postoNaNevasca: 'Posto na nevasca',
  portaoDaCidade: 'Portão da cidade',
}

export const NOMES_DO_FRIO: Readonly<Record<TipoDoFrostpunk, readonly string[]>> = {
  pracaDoGerador: ['Praça da Brasa', 'Largo do Calor', 'Praça do Meio', 'Largo da Fornalha', 'Praça dos Anéis', 'Largo do Vapor'],
  minaDeCarvao: ['Mina Funda', 'Mina do Veio Preto', 'Poço Dois', 'Mina da Encosta', 'Mina Lanterna', 'Poço Velho'],
  estufaERefeitorio: ['Horta de Vidro', 'Mesa Comum', 'Estufa do Leste', 'Cozinha Geral', 'Estufa Verde', 'Refeitório Três'],
  casaDasCaldeiras: ['Caldeiras do Norte', 'Casa do Vapor', 'Caldeiras Gerais', 'Casa das Válvulas', 'Vapor e Ferro', 'Casa da Pressão'],
  postoNaNevasca: ['Posto Avançado', 'Posto do Vento', 'Abrigo Branco', 'Posto da Geleira', 'Última Parada', 'Posto Bússola'],
  portaoDaCidade: ['Portão Norte', 'Portão das Rodas', 'Portão do Gelo', 'Porta do Vale', 'Portão Velho', 'Portão da Muralha'],
}
