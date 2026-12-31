/**
 * OS GRUPOS: a lista, na ordem do painel Objeto e do cantinho da barra, e o grupo de quem não tem linha.
 * Saiu de `lib/mobilia/gruposDoObjeto.ts` sem mudar comportamento (etapa 1 da parte 3 da Cidade viva, 17/12/2026).
 */
import { GRUPOS_DE_CONSTRUCAO } from '../construcoes'

/**
 * OS GRUPOS DO OBJETO (pedido do mestre de 10/11/2026: "organizar essa parte",
 * a grade comprida da ficha da ferramenta Objeto). Um lugar só para os dois
 * caminhos até a mesma escolha: a ficha (`components/livro/EscolhaDoObjeto.tsx`)
 * e o cantinho da barra (`PARTES_DO_MENU_DE_OBJETO` em `lib/toolVariants.ts`,
 * que sai daqui).
 *
 * PEÇA NOVA NO CATÁLOGO: uma linha em `GRUPO_DO_OBJETO` (`tipo: 'idDoGrupo'`),
 * no bloco do grupo dela. A ordem das linhas é a ordem da peça dentro do grupo.
 * Sem a linha ela não some: cai em "Outros" (`GRUPO_PADRAO`), no fim, na ordem
 * do catálogo. Grupo sem peça não aparece em lugar nenhum.
 *
 * Só a ARRUMAÇÃO muda: o id de cada tipo (`lib/mobilia/tipos.ts`) é o que o
 * mapa salvo guarda e continua igual.
 */
export const GRUPOS_DE_OBJETO = [
  // AS CATEGORIAS DE 18/12/2026 (etapa 2 da parte 3 da Cidade viva, pedido do mestre: "da para melhorar essas
  // categorias"). Categoria = o lugar ou a função onde o mestre procuraria, nunca a época (a época é etiqueta à parte,
  // `epocaDoObjeto.ts`). Na ordem das seções da PARTE-3, sem título de seção: Casa, Cidade, Trabalho, Aventura e
  // Mistério. Saíram "Sala e quarto", "Cidade e vila" e "Descanso e brincadeira"; os ids que ficaram com título novo
  // (`ruaEJardim`, `feira`, `esporteELazer`, `necroterioELaboratorio`, `oficina`, `temploEMasmorra`) guardam o
  // aberto/fechado do painel. O título de antes ainda acha pela busca (`nomesDeAntes.ts`).
  // Casa. A cozinha e o banheiro se separaram em 15/11/2026, quando chegou o banheiro moderno.
  { id: 'mesasEAssentos', titulo: 'Mesas e assentos' },
  { id: 'sala', titulo: 'Sala' },
  // Entrou em 28/12/2026, com o lote M4: a sala passaria das 30 peças, e o que é de pôr em qualquer cômodo saiu dela.
  { id: 'enfeites', titulo: 'Tapetes, luz e enfeites' },
  { id: 'quarto', titulo: 'Quarto' },
  { id: 'cozinha', titulo: 'Cozinha' },
  { id: 'banheiro', titulo: 'Banheiro' },
  // Cidade. "Loja e mercado" (`lojaEMercado`) entrou entre o esgoto e a feira em 20/12/2026, com a loja do estúdio
  // (os móveis de imagem, `../doMovelDeImagem/loja.ts`).
  { id: 'ruaECalcada', titulo: 'Rua e calçada' },
  { id: 'veiculos', titulo: 'Veículos e transporte' },
  { id: 'ruaEJardim', titulo: 'Jardim e quintal' },
  { id: 'esgotoECanal', titulo: 'Esgoto e canal' },
  { id: 'lojaEMercado', titulo: 'Loja e mercado' },
  // Entrou em 28/12/2026, com o lote M2: a cabine, a máquina de café e o balcão de soda, que estava na loja.
  { id: 'lanchonete', titulo: 'Lanchonete e café' },
  { id: 'feira', titulo: 'Feira e barraca' },
  { id: 'tavernaEFesta', titulo: 'Taverna e festa' },
  { id: 'esporteELazer', titulo: 'Lazer, jogo e esporte' },
  // Entrou em 30/12/2026 (pedido do dono): o parque, o circo, o teatro e o jardim. As peças de festa de antes aparecem também aqui (`TAMBEM_NO_GRUPO`).
  { id: 'diversao', titulo: 'Diversão e passeio' },
  // Entrou em 26/12/2026 (pedido do dono): o salão de jogos, ao lado do lazer.
  { id: 'cassino', titulo: 'Cassino' },
  { id: 'armazenagem', titulo: 'Armazenagem' },
  // Trabalho. "Aparelhos e eletrônicos" (`eletronicos`) entrou entre a perícia e a obra em 28/12/2026, com o lote M9.
  { id: 'escritorioEDelegacia', titulo: 'Escritório e delegacia' },
  // Entrou em 29/12/2026 (pedido do dono): a bancada, o radar, as antenas e a sala em volta deles, ao lado do escritório.
  { id: 'radioETransmissao', titulo: 'Rádio e transmissão' },
  // Entrou em 30/12/2026 (pedido do dono): a casca da sala de rádio, com o que já existia de antena, cerca e luz aparecendo também aqui.
  { id: 'baseDeTransmissao', titulo: 'Base de transmissão' },
  { id: 'necroterioELaboratorio', titulo: 'Hospital e necrotério' },
  { id: 'periciaELaboratorio', titulo: 'Perícia e laboratório' },
  { id: 'eletronicos', titulo: 'Aparelhos e eletrônicos' },
  { id: 'obra', titulo: 'Obra e canteiro' },
  { id: 'oficina', titulo: 'Ferraria e oficina' },
  // Entraram em 29/12/2026 (pedido do dono): a mina saiu da ferraria, que passou a se chamar "Ferraria e oficina", e a gruta
  // ganhou o grupo dela. As peças de antes que servem aos dois aparecem também aqui (`TAMBEM_NO_GRUPO`, em `grupoPorTipo.ts`).
  { id: 'mina', titulo: 'Mina' },
  { id: 'caverna', titulo: 'Caverna e gruta' },
  // Entrou em 30/12/2026 (pedido do dono). O respiradouro, a ponte de rochas e a fornalha de antes aparecem também aqui.
  { id: 'vulcao', titulo: 'Vulcão e lava' },
  { id: 'fabricaEUsina', titulo: 'Fábrica e usina' },
  // Entraram em 29/12/2026 (pedido do dono, o céu steampunk). As peças de vapor de antes aparecem também aqui (`TAMBEM_NO_GRUPO`).
  { id: 'maquinasAVapor', titulo: 'Máquinas a vapor' },
  // Entrou em 31/12/2026 (pedido do dono, os outros punks). A fábrica, a usina, o óleo e a guerra de antes aparecem também aqui (`TAMBEM_NO_GRUPO`).
  { id: 'dieselpunk', titulo: 'Dieselpunk' },
  // Entrou em 31/12/2026, o outro punk: o frio, o gerador e o que se agasalha em volta dele. O que já existia aparece também aqui (`TAMBEM_NO_GRUPO`).
  { id: 'frostpunk', titulo: 'Frostpunk' },
  // Entrou em 31/12/2026 (pedido do dono): as peças das estruturas colossais em que se entra. As de antes que servem a elas aparecem também aqui.
  { id: 'megaestruturas', titulo: 'Peças de megaestrutura' },
  { id: 'canosEEngrenagens', titulo: 'Canos e engrenagens' },
  // Entrou em 30/12/2026 (pedido do dono): os dirigíveis, o balão, o planador e as peças deles.
  { id: 'ceu', titulo: 'Céu e dirigíveis' },
  { id: 'fazenda', titulo: 'Fazenda' },
  { id: 'portoENavio', titulo: 'Porto e navio' },
  // Aventura.
  { id: 'castelo', titulo: 'Castelo' },
  { id: 'cercoEDefesa', titulo: 'Cerco e defesa' },
  { id: 'baseMilitar', titulo: 'Base militar' },
  { id: 'marEPiratas', titulo: 'Mar e piratas' },
  // Entrou em 25/12/2026 (pedido do dono): a base da Marinha, com as peças do mar que moram em outros grupos aparecendo
  // também aqui (`TAMBEM_NO_GRUPO`, em `grupoPorTipo.ts`).
  { id: 'marinha', titulo: 'Marinha' },
  { id: 'tesouro', titulo: 'Tesouro' },
  { id: 'destrocosESucata', titulo: 'Destroços e sucata' },
  // Mistério.
  { id: 'temploEMasmorra', titulo: 'Templo e ruína' },
  { id: 'prisaoECela', titulo: 'Prisão e cela' },
  { id: 'masmorraEArmadilha', titulo: 'Masmorra e armadilha' },
  { id: 'salaDeTortura', titulo: 'Sala de tortura' },
  { id: 'cemiterio', titulo: 'Cemitério' },
  { id: 'magiaEAlquimia', titulo: 'Magia e alquimia' },
  // Os grupos da ferramenta Construção (4 de 12/11/2026 e 5 de 14/11/2026) moram em `construcoes.ts`; entram aqui
  // para a ficha e o cantinho da barra arrumarem os dois catálogos com a mesma conta (`partesDoObjeto`). Nenhum tipo
  // do Objeto cai neles, nenhuma construção cai nos de cima.
  ...GRUPOS_DE_CONSTRUCAO,
  { id: 'outros', titulo: 'Outros' },
] as const

export type IdDoGrupoDeObjeto = (typeof GRUPOS_DE_OBJETO)[number]['id']

/** Onde cai o tipo do catálogo que ainda não tem linha em `GRUPO_DO_OBJETO`. */
export const GRUPO_PADRAO: IdDoGrupoDeObjeto = 'outros'

const TITULO_DO_GRUPO: ReadonlyMap<IdDoGrupoDeObjeto, string> = new Map(GRUPOS_DE_OBJETO.map((grupo) => [grupo.id, grupo.titulo]))

/** O título que a tela mostra para o grupo. Quem marca um grupo (o atalho da árvore) guarda o id, que não muda de nome. */
export function tituloDoGrupo(id: IdDoGrupoDeObjeto): string {
  // Todo id do tipo vem da própria lista, então o mapa sempre tem a chave; o `?? id` só satisfaz o `Map.get`.
  return TITULO_DO_GRUPO.get(id) ?? id
}
