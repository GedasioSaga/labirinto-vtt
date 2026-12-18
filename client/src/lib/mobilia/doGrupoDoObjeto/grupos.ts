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
  { id: 'salaEQuarto', titulo: 'Sala e quarto' },
  // A cozinha e o banheiro se separaram em 15/11/2026, quando chegou o banheiro moderno (12 peças): juntos davam 27.
  { id: 'cozinha', titulo: 'Cozinha' },
  { id: 'banheiro', titulo: 'Banheiro' },
  { id: 'armazenagem', titulo: 'Armazenagem' },
  { id: 'ruaEJardim', titulo: 'Rua e jardim' },
  { id: 'cemiterio', titulo: 'Cemitério' },
  { id: 'feira', titulo: 'Feira' },
  { id: 'oficina', titulo: 'Oficina' },
  { id: 'fazenda', titulo: 'Fazenda' },
  { id: 'destrocosESucata', titulo: 'Destroços e sucata' },
  { id: 'esporteELazer', titulo: 'Esporte e lazer' },
  { id: 'portoENavio', titulo: 'Porto e navio' },
  { id: 'temploEMasmorra', titulo: 'Templo e masmorra' },
  { id: 'salaDeTortura', titulo: 'Sala de tortura' },
  { id: 'magiaEAlquimia', titulo: 'Magia e alquimia' },
  // O necrotério e o laboratório (16/11/2026, lote L1 das referências), vizinho da alquimia de fantasia.
  { id: 'necroterioELaboratorio', titulo: 'Necrotério e laboratório' },
  { id: 'tesouro', titulo: 'Tesouro' },
  // Os grupos dos objetos de 14/11/2026 entram aqui, cada um quando chega o primeiro item dele, na ordem da lista
  // do dia (castelo, cerco e defesa, base militar, mar e piratas, taverna e festa, descanso e brincadeira, cidade
  // e vila).
  { id: 'castelo', titulo: 'Castelo' },
  { id: 'cercoEDefesa', titulo: 'Cerco e defesa' },
  { id: 'baseMilitar', titulo: 'Base militar' },
  { id: 'marEPiratas', titulo: 'Mar e piratas' },
  { id: 'tavernaEFesta', titulo: 'Taverna e festa' },
  { id: 'descansoEBrincadeira', titulo: 'Descanso e brincadeira' },
  { id: 'cidadeEVila', titulo: 'Cidade e vila' },
  // Os grupos da ferramenta Construção (4 de 12/11/2026 e 5 de 14/11/2026) moram em `construcoes.ts`; entram aqui
  // para a ficha e o cantinho da barra arrumarem os dois catálogos com a mesma conta (`partesDoObjeto`). Nenhum tipo
  // do Objeto cai neles, nenhuma construção cai nos de cima.
  ...GRUPOS_DE_CONSTRUCAO,
  { id: 'outros', titulo: 'Outros' },
] as const

export type IdDoGrupoDeObjeto = (typeof GRUPOS_DE_OBJETO)[number]['id']

/** Onde cai o tipo do catálogo que ainda não tem linha em `GRUPO_DO_OBJETO`. */
export const GRUPO_PADRAO: IdDoGrupoDeObjeto = 'outros'
