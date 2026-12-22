/**
 * OS MÓVEIS DA ARTE NOVA (22/12/2026, item 16 do goal): caixas, sacos, tapetes, papéis, teias e miudezas de mesa, todos
 * desenhados por código (`texturas/meioTermo/moveis/<tipo>.ts`). Tudo o que o CATÁLOGO precisa de cada um mora nesta
 * tabela: a ficha, o grupo e as palavras da busca, a época, as versões, se fica no chão ou em cima da mesa e os riscos
 * do desenho provisório, de onde sai também o ícone do painel (`components/glifoDaArteNova.tsx`). Quem lê são as
 * tabelas de sempre: `pecasNovas.ts`, `doGrupoDoObjeto/`, `epocaDoObjeto.ts`, `versoes.ts` e `lib/doMobilia/catalogo.ts`.
 *
 * Só `import type`, fora os ids e os riscos ao lado: qualquer módulo do catálogo a lê sem ciclo.
 *
 * DECISÕES DO CLAUDE (22/12/2026): o grupo é o do lugar onde o mestre procura, sem passar de 30 peças por grupo (por
 * isso o caixote aberto e o fardo estão na Feira e as ferramentas, na Obra); o desabamento de pedra barra a passagem de
 * fábrica, porque existe para fechar o corredor (a chave do painel o deixa atravessável).
 */
import type { IdDoGrupoDeObjeto } from '../doGrupoDoObjeto/grupos'
import type { EpocaDoObjeto } from '../epocaDoObjeto'
import type { FichaDaPecaNova } from '../pecasNovas'
import type { VersoesDoMovel } from '../versoes'
import type { IdDaArteNova } from './ids'
import { anel, linha, type Risco } from './riscos'

export interface MovelDaArteNova extends FichaDaPecaNova {
  readonly grupo: IdDoGrupoDeObjeto
  readonly epoca: EpocaDoObjeto
  /** Quanto a peça sobe do chão, em casas: é o que estica a sombra (`regras/sombra/alturas.ts`). 0 = rente, sem sombra. */
  readonly alturaDaSombra: number
  /** `chao` = a ficha e os móveis ficam por cima (o tapete); `cima` = mora em cima da mesa. Ausente = um móvel comum. */
  readonly mora?: 'chao' | 'cima'
  /** Barra a passagem da ficha do jogador de fábrica. */
  readonly barra?: true
  /** As palavras do dia a dia que a busca do painel acha, além do nome e do grupo. */
  readonly palavras: readonly string[]
  /** A 1ª é a de partida, o desenho de `moveis/<tipo>.ts`; as outras, os de `moveis/versoes/<tipo>Versoes.ts`. */
  readonly versoes: VersoesDoMovel['opcoes']
  /** O desenho provisório, enquanto a imagem não fica pronta, em frações da meia pegada. */
  readonly riscos: readonly Risco[]
}

export const MOVEIS_DA_ARTE_NOVA: Readonly<Record<IdDaArteNova, MovelDaArteNova>> = {
  caixaReforcada: {
    rotulo: 'Caixa com cantoneiras de ferro',
    artigo: 'uma caixa com cantoneiras de ferro',
    tamanho: { largura: 0.9, altura: 0.9 },
    redonda: false,
    alturaDaSombra: 0.5,
    grupo: 'armazenagem',
    epoca: 'medieval',
    palavras: ['caixa', 'caixote', 'baú', 'carga', 'cantoneira', 'ferro', 'armazém', 'cais', 'mercadoria'],
    versoes: [{ id: 'fechada', nome: 'Fechada' }, { id: 'aberta', nome: 'Aberta' }, { id: 'comCarga', nome: 'Aberta com carga' }, { id: 'pilha', nome: 'Pilha de três' }],
    riscos: [linha(-0.9, -0.9, 0.9, -0.9, 0.9, 0.9, -0.9, 0.9, -0.9, -0.9), linha(-0.45, -0.66, 0.45, -0.66, 0.66, -0.45, 0.66, 0.45, 0.45, 0.66, -0.45, 0.66, -0.66, 0.45, -0.66, -0.45, -0.45, -0.66)],
  },
  pilhaTortaDeCaixotes: {
    rotulo: 'Pilha torta de caixotes',
    artigo: 'uma pilha torta de caixotes',
    tamanho: { largura: 1.8, altura: 1.6 },
    redonda: false,
    alturaDaSombra: 1,
    grupo: 'armazenagem',
    epoca: 'ambas',
    palavras: ['caixa', 'caixote', 'pilha', 'monte', 'carga', 'armazém', 'cais', 'beco', 'barril'],
    versoes: [{ id: 'trio', nome: 'Trio em estrela' }, { id: 'quina', nome: 'Monte de quina' }, { id: 'torre', nome: 'Torre torta' }, { id: 'comBarris', nome: 'Com dois barris' }, { id: 'saqueada', nome: 'Saqueada' }],
    riscos: [linha(-0.95, -0.35, -0.2, -0.95, 0.3, -0.3, -0.45, 0.3, -0.95, -0.35), linha(0.1, -0.55, 0.9, -0.4, 0.75, 0.4, -0.05, 0.25, 0.1, -0.55), linha(-0.5, 0.1, 0.3, 0.15, 0.25, 0.95, -0.55, 0.9, -0.5, 0.1)],
  },
  caixoteNevado: {
    rotulo: 'Caixote e barril com neve',
    artigo: 'um caixote com neve',
    tamanho: { largura: 0.9, altura: 0.9 },
    redonda: false,
    alturaDaSombra: 0.5,
    grupo: 'armazenagem',
    epoca: 'ambas',
    palavras: ['caixa', 'caixote', 'barril', 'neve', 'inverno', 'gelo', 'frio', 'carga'],
    versoes: [{ id: 'caixote', nome: 'Caixote' }, { id: 'quebrado', nome: 'Caixote quebrado' }, { id: 'barril', nome: 'Barril' }, { id: 'trio', nome: 'Dois caixotes e um barril' }],
    riscos: [linha(-0.9, -0.9, 0.9, -0.9, 0.9, 0.9, -0.9, 0.9, -0.9, -0.9), linha(-0.9, 0.35, -0.45, 0.2, -0.15, -0.2, 0.3, -0.35, 0.6, -0.9)],
  },
  sacosEmPilha: {
    rotulo: 'Sacos em pilha',
    artigo: 'uma pilha de sacos',
    tamanho: { largura: 1.3, altura: 1 },
    redonda: false,
    alturaDaSombra: 0.5,
    grupo: 'armazenagem',
    epoca: 'ambas',
    palavras: ['saco', 'sacos', 'grão', 'farinha', 'mantimento', 'estopa', 'trincheira', 'moinho', 'carga'],
    versoes: [{ id: 'monte', nome: 'Monte de sete' }, { id: 'dupla', nome: 'Dupla' }, { id: 'avulso', nome: 'Um avulso' }, { id: 'abertos', nome: 'Abertos, com mantimento' }, { id: 'trincheira', nome: 'Trincheira em fila' }],
    riscos: [anel(-0.5, -0.55, 0.45, 0.38), anel(0.45, -0.5, 0.48, 0.4), anel(-0.05, 0.05, 0.5, 0.4), anel(-0.5, 0.6, 0.45, 0.36), anel(0.5, 0.6, 0.45, 0.36)],
  },
  vasosDeBarro: {
    rotulo: 'Vaso de barro',
    artigo: 'um vaso de barro',
    tamanho: { largura: 0.7, altura: 0.7 },
    redonda: false,
    alturaDaSombra: 0.4,
    grupo: 'armazenagem',
    epoca: 'ambas',
    palavras: ['vaso', 'jarro', 'ânfora', 'pote', 'cerâmica', 'barro', 'urna', 'cacos', 'adega'],
    versoes: [{ id: 'emPe', nome: 'Em pé' }, { id: 'par', nome: 'Par' }, { id: 'tombado', nome: 'Tombado' }, { id: 'quebrado', nome: 'Quebrado, com cacos' }, { id: 'urna', nome: 'Urna de tampa raiada' }],
    riscos: [anel(0, 0, 0.9, 0.9), anel(0, 0, 0.5, 0.5), anel(0, 0, 0.3, 0.3)],
  },
  caixoteAberto: {
    rotulo: 'Caixote aberto',
    artigo: 'um caixote aberto',
    tamanho: { largura: 0.8, altura: 0.8 },
    redonda: false,
    alturaDaSombra: 0.35,
    grupo: 'feira',
    epoca: 'ambas',
    palavras: ['caixa', 'caixote', 'maçã', 'laranja', 'verdura', 'fruta', 'garrafa', 'corda', 'pano', 'mercadoria', 'ripas'],
    versoes: [{ id: 'vazio', nome: 'Vazio' }, { id: 'maca', nome: 'Maçã' }, { id: 'laranja', nome: 'Laranja' }, { id: 'verdura', nome: 'Verdura' }, { id: 'garrafas', nome: 'Garrafas na palha' }, { id: 'corda', nome: 'Rolo de corda' }, { id: 'pano', nome: 'Pano saindo' }],
    riscos: [linha(-0.9, -0.9, 0.9, -0.9, 0.9, 0.9, -0.9, 0.9, -0.9, -0.9), linha(-0.65, -0.65, 0.65, -0.65, 0.65, 0.65, -0.65, 0.65, -0.65, -0.65), linha(-0.65, -0.22, 0.65, -0.22), linha(-0.65, 0.22, 0.65, 0.22)],
  },
  fardoAmarrado: {
    rotulo: 'Fardo amarrado',
    artigo: 'um fardo amarrado',
    tamanho: { largura: 0.8, altura: 0.8 },
    redonda: false,
    alturaDaSombra: 0.3,
    grupo: 'feira',
    epoca: 'medieval',
    palavras: ['fardo', 'embrulho', 'pacote', 'lona', 'pano', 'corda', 'carga', 'mercadoria', 'porto', 'caravana'],
    versoes: [{ id: 'cintas', nome: 'Cintas em cruz' }, { id: 'corda', nome: 'Corda com nó' }, { id: 'doisEncostados', nome: 'Dois encostados' }, { id: 'tresEmPilha', nome: 'Três em pilha' }, { id: 'rasgado', nome: 'Com um rasgo' }],
    riscos: [linha(-0.7, -0.95, 0.7, -0.95, 0.95, -0.7, 0.95, 0.7, 0.7, 0.95, -0.7, 0.95, -0.95, 0.7, -0.95, -0.7, -0.7, -0.95), linha(0, -0.95, 0, 0.95), linha(-0.95, 0, 0.95, 0)],
  },
  tapeteRedondo: {
    rotulo: 'Tapete redondo com franja',
    artigo: 'um tapete redondo com franja',
    tamanho: { largura: 2.2, altura: 2.2 },
    redonda: true,
    alturaDaSombra: 0,
    grupo: 'sala',
    epoca: 'ambas',
    mora: 'chao',
    palavras: ['tapete', 'franja', 'trança', 'sol', 'lua', 'pano', 'carpete'],
    versoes: [{ id: 'liso', nome: 'Liso' }, { id: 'tranca', nome: 'De trança' }, { id: 'sol', nome: 'Com o sol' }, { id: 'lua', nome: 'Com a lua' }],
    riscos: [anel(0, 0, 0.95, 0.95), anel(0, 0, 0.76, 0.76)],
  },
  tapeteLiso: {
    rotulo: 'Tapete liso',
    artigo: 'um tapete liso',
    tamanho: { largura: 2.6, altura: 1.8 },
    redonda: false,
    alturaDaSombra: 0,
    grupo: 'sala',
    epoca: 'ambas',
    mora: 'chao',
    palavras: ['tapete', 'passadeira', 'losango', 'pano', 'carpete', 'corredor'],
    versoes: [{ id: 'filete', nome: 'Com filete' }, { id: 'losangos', nome: 'Losangos' }, { id: 'passadeira', nome: 'Passadeira' }, { id: 'cantoDobrado', nome: 'Canto dobrado' }],
    riscos: [linha(-0.95, -0.95, 0.95, -0.95, 0.95, 0.95, -0.95, 0.95, -0.95, -0.95), linha(-0.8, -0.76, 0.8, -0.76, 0.8, 0.76, -0.8, 0.76, -0.8, -0.76)],
  },
  tapeteRasgado: {
    rotulo: 'Tapete rasgado',
    artigo: 'um tapete rasgado',
    tamanho: { largura: 2.6, altura: 1.8 },
    redonda: false,
    alturaDaSombra: 0,
    grupo: 'sala',
    epoca: 'ambas',
    mora: 'chao',
    palavras: ['tapete', 'velho', 'furado', 'queimado', 'trapo', 'abandonado', 'saqueado', 'ruína'],
    versoes: [{ id: 'retangular', nome: 'Retangular' }, { id: 'redondo', nome: 'Redondo' }, { id: 'passadeiraPartida', nome: 'Passadeira partida' }, { id: 'pontaQueimada', nome: 'Ponta queimada' }],
    riscos: [linha(-0.95, -0.9, 0.4, -0.9, 0.5, -0.5, 0.7, -0.6, 0.95, -0.35, 0.95, 0.9, -0.3, 0.9, -0.45, 0.6, -0.6, 0.9, -0.95, 0.9, -0.95, -0.9), anel(-0.2, -0.1, 0.22, 0.25)],
  },
  peleDeAnimal: {
    rotulo: 'Pele de animal',
    artigo: 'uma pele de animal',
    tamanho: { largura: 1.9, altura: 1.5 },
    redonda: false,
    alturaDaSombra: 0,
    grupo: 'sala',
    epoca: 'ambas',
    mora: 'chao',
    palavras: ['pele', 'couro', 'urso', 'lobo', 'vaca', 'ovelha', 'tapete', 'caçador', 'bárbaro'],
    versoes: [{ id: 'urso', nome: 'Urso' }, { id: 'lobo', nome: 'Lobo' }, { id: 'malhada', nome: 'Malhada' }, { id: 'felpuda', nome: 'Felpuda' }, { id: 'couro', nome: 'Couro curtido' }],
    riscos: [linha(-0.35, -0.7, -0.95, -0.95, -0.7, -0.4, -0.75, 0.4, -0.95, 0.95, -0.35, 0.7, 0.35, 0.7, 0.95, 0.95, 0.7, 0.4, 0.7, -0.4, 0.95, -0.95, 0.35, -0.7, -0.35, -0.7), linha(-0.5, 0, 0.5, 0)],
  },
  lampiaoDeMesa: {
    rotulo: 'Lampião de mesa',
    artigo: 'um lampião de mesa',
    tamanho: { largura: 0.35, altura: 0.35 },
    redonda: false,
    alturaDaSombra: 0.2,
    grupo: 'mesasEAssentos',
    epoca: 'ambas',
    mora: 'cima',
    palavras: ['lampião', 'lanterna', 'lamparina', 'candeeiro', 'óleo', 'querosene', 'vela', 'navio', 'luz'],
    versoes: [{ id: 'aceso', nome: 'Aceso' }, { id: 'apagado', nome: 'Apagado', semLuz: true }, { id: 'navio', nome: 'De ferro, de navio' }, { id: 'vela', nome: 'De vela, com quatro vidros' }],
    riscos: [anel(0, 0.15, 0.75, 0.75), anel(0, 0.15, 0.4, 0.4), linha(-0.75, 0.15, -0.6, -0.8, 0.6, -0.8, 0.75, 0.15), linha(0, -0.05, 0, 0.3)],
  },
  garrafas: {
    rotulo: 'Garrafas',
    artigo: 'umas garrafas',
    tamanho: { largura: 0.4, altura: 0.35 },
    redonda: false,
    alturaDaSombra: 0.15,
    grupo: 'cozinha',
    epoca: 'ambas',
    mora: 'cima',
    palavras: ['garrafa', 'vinho', 'bebida', 'taverna', 'adega', 'caneca', 'cerveja', 'vidro', 'rolha'],
    versoes: [{ id: 'emPe', nome: 'Três em pé' }, { id: 'deitada', nome: 'Deitada' }, { id: 'quebrada', nome: 'Quebrada' }, { id: 'caneca', nome: 'Com caneca' }, { id: 'monte', nome: 'Montinho' }],
    riscos: [anel(-0.48, -0.4, 0.42, 0.48), anel(-0.48, -0.4, 0.13, 0.15), anel(0.5, -0.3, 0.42, 0.48), anel(0.5, -0.3, 0.13, 0.15), anel(-0.02, 0.5, 0.4, 0.45), anel(-0.02, 0.5, 0.13, 0.15)],
  },
  cestaDePao: {
    rotulo: 'Cesta de pão',
    artigo: 'uma cesta de pão',
    tamanho: { largura: 0.45, altura: 0.4 },
    redonda: false,
    alturaDaSombra: 0.1,
    grupo: 'cozinha',
    epoca: 'ambas',
    mora: 'cima',
    palavras: ['cesta', 'pão', 'queijo', 'maçã', 'uva', 'pera', 'vime', 'comida', 'taverna'],
    versoes: [{ id: 'paes', nome: 'Pães' }, { id: 'queijo', nome: 'Queijo' }, { id: 'macas', nome: 'Maçãs' }, { id: 'uvas', nome: 'Uvas' }],
    riscos: [anel(0, 0, 0.95, 0.9), anel(0, 0, 0.72, 0.64), linha(-0.45, -0.1, -0.05, -0.35), linha(-0.15, 0.15, 0.25, -0.1), linha(0.1, 0.4, 0.5, 0.15)],
  },
  papeisETinteiro: {
    rotulo: 'Papéis e tinteiro',
    artigo: 'uns papéis com tinteiro',
    tamanho: { largura: 0.6, altura: 0.4 },
    redonda: false,
    alturaDaSombra: 0,
    grupo: 'escritorioEDelegacia',
    epoca: 'medieval',
    mora: 'cima',
    palavras: ['papel', 'papéis', 'carta', 'pena', 'tinta', 'lacre', 'sinete', 'pergaminho', 'escrivão', 'documento'],
    versoes: [{ id: 'folhas', nome: 'Três folhas e pena' }, { id: 'lacre', nome: 'Carta lacrada e sinete' }, { id: 'espalhadas', nome: 'Folhas espalhadas' }, { id: 'pergaminho', nome: 'Rolo de pergaminho' }],
    riscos: [linha(-0.95, -0.6, 0.15, -0.85, 0.4, 0.6, -0.7, 0.85, -0.95, -0.6), linha(-0.6, -0.3, 0, -0.42), linha(-0.52, 0.05, 0.08, -0.07), anel(0.72, -0.4, 0.2, 0.3), linha(-0.15, 0.5, 0.95, 0.3)],
  },
  pilhaDeLivros: {
    rotulo: 'Pilha de livros',
    artigo: 'uma pilha de livros',
    tamanho: { largura: 0.5, altura: 0.4 },
    redonda: false,
    alturaDaSombra: 0.15,
    grupo: 'escritorioEDelegacia',
    epoca: 'ambas',
    mora: 'cima',
    palavras: ['livro', 'livros', 'biblioteca', 'tomo', 'estudo', 'vela', 'leitura'],
    versoes: [{ id: 'tres', nome: 'Três livros' }, { id: 'cinco', nome: 'Cinco livros' }, { id: 'leque', nome: 'Caída em leque' }, { id: 'vela', nome: 'Com vela em cima' }],
    riscos: [linha(-0.75, -0.75, 0.75, -0.95, 0.92, 0.5, -0.6, 0.72, -0.75, -0.75), linha(-0.5, -0.78, -0.35, 0.68), linha(-0.92, -0.35, -0.92, 0.95, 0.55, 0.95, 0.55, 0.62), linha(-0.05, -0.38, 0.5, -0.46, 0.58, 0.1, 0.02, 0.18, -0.05, -0.38)],
  },
  livroAberto: {
    rotulo: 'Livro aberto',
    artigo: 'um livro aberto',
    tamanho: { largura: 0.5, altura: 0.4 },
    redonda: false,
    alturaDaSombra: 0.05,
    grupo: 'escritorioEDelegacia',
    epoca: 'ambas',
    mora: 'cima',
    palavras: ['livro', 'grimório', 'tomo', 'diário', 'herbário', 'feitiço', 'óculos', 'leitura', 'magia'],
    versoes: [{ id: 'texto', nome: 'De texto' }, { id: 'mapa', nome: 'Com um mapa' }, { id: 'grimorio', nome: 'Grimório' }, { id: 'oculos', nome: 'Com óculos em cima' }],
    riscos: [linha(-0.95, -0.75, 0, -0.55, 0.95, -0.75, 0.95, 0.72, 0, 0.92, -0.95, 0.72, -0.95, -0.75), linha(0, -0.55, 0, 0.92), linha(-0.75, -0.3, -0.25, -0.2), linha(-0.75, 0.12, -0.25, 0.22), linha(0.25, -0.2, 0.75, -0.3), linha(0.25, 0.22, 0.75, 0.12)],
  },
  mapaAberto: {
    rotulo: 'Mapa aberto',
    artigo: 'um mapa aberto',
    tamanho: { largura: 0.7, altura: 0.4 },
    redonda: false,
    alturaDaSombra: 0,
    grupo: 'escritorioEDelegacia',
    epoca: 'ambas',
    mora: 'cima',
    palavras: ['mapa', 'tesouro', 'carta náutica', 'compasso', 'planta', 'pirata', 'rota', 'pergaminho'],
    versoes: [{ id: 'ilha', nome: 'Mapa de ilha' }, { id: 'nautica', nome: 'Carta náutica' }, { id: 'castelo', nome: 'Planta de castelo' }, { id: 'enrolado', nome: 'Enrolado, com fita' }],
    riscos: [linha(-0.82, -0.8, 0.82, -0.8, 0.82, 0.8, -0.82, 0.8, -0.82, -0.8), linha(-0.95, -0.95, -0.95, 0.95), linha(0.95, -0.95, 0.95, 0.95), linha(-0.5, 0.35, -0.2, -0.1, 0.1, 0.2, 0.35, -0.15), linha(0.35, -0.5, 0.6, -0.1), linha(0.6, -0.5, 0.35, -0.1)],
  },
  ferramentasSoltas: {
    rotulo: 'Ferramentas de bancada',
    artigo: 'umas ferramentas de bancada',
    tamanho: { largura: 0.6, altura: 0.4 },
    redonda: false,
    alturaDaSombra: 0.05,
    grupo: 'obra',
    epoca: 'ambas',
    mora: 'cima',
    palavras: ['ferramenta', 'martelo', 'serrote', 'tenaz', 'alicate', 'formão', 'prego', 'plaina', 'esquadro', 'marreta', 'ferradura', 'serra', 'cirurgião', 'faca', 'cepo', 'colher de pau'],
    versoes: [{ id: 'bancada', nome: 'De bancada' }, { id: 'ferreiro', nome: 'De ferreiro' }, { id: 'carpinteiro', nome: 'De carpinteiro' }, { id: 'cirurgiao', nome: 'De cirurgião' }, { id: 'cozinha', nome: 'De cozinha' }],
    riscos: [linha(-0.9, -0.4, -0.45, -0.9, -0.25, -0.7, -0.7, -0.2, -0.9, -0.4), linha(-0.5, -0.5, 0.25, 0.75), linha(0.1, -0.9, 0.95, -0.3, 0.8, 0.05, 0, -0.6, 0.1, -0.9), linha(-0.95, 0.75, 0.35, 0.9), linha(0.45, 0.6, 0.9, 0.7, 0.88, 0.95, 0.42, 0.85, 0.45, 0.6)],
  },
  moedasEmPilha: {
    rotulo: 'Moedas em pilha',
    artigo: 'umas moedas em pilha',
    tamanho: { largura: 0.4, altura: 0.3 },
    redonda: false,
    alturaDaSombra: 0.05,
    grupo: 'tesouro',
    epoca: 'ambas',
    mora: 'cima',
    palavras: ['moeda', 'dinheiro', 'ouro', 'prata', 'cobre', 'troco', 'saquinho', 'bolsa', 'aposta', 'cartas', 'baralho', 'dados'],
    versoes: [{ id: 'ouro', nome: 'Ouro' }, { id: 'prata', nome: 'Prata e cobre' }, { id: 'saquinho', nome: 'Com saquinho' }, { id: 'jogo', nome: 'Com dados e cartas' }],
    riscos: [anel(-0.5, -0.25, 0.4, 0.52), anel(-0.42, -0.36, 0.4, 0.52), anel(0.42, -0.42, 0.4, 0.52), anel(0.5, -0.5, 0.36, 0.46), anel(0.1, 0.55, 0.34, 0.42)],
  },
  pedraDesabada: {
    rotulo: 'Desabamento de pedra',
    artigo: 'um desabamento de pedra',
    tamanho: { largura: 3, altura: 2.4 },
    redonda: false,
    alturaDaSombra: 1,
    grupo: 'destrocosESucata',
    epoca: 'ambas',
    barra: true,
    palavras: ['desabamento', 'desmoronamento', 'entulho', 'pedra', 'rocha', 'corredor', 'bloqueio', 'ruína', 'mina', 'escombros'],
    versoes: [{ id: 'rocha', nome: 'Rocha' }, { id: 'blocos', nome: 'Blocos de parede' }, { id: 'tabuas', nome: 'Com tábuas' }, { id: 'neve', nome: 'Com neve' }],
    riscos: [linha(-0.95, -0.5, -0.4, -0.9, 0.05, -0.5, -0.1, 0.1, -0.7, 0.2, -0.95, -0.5), linha(0.05, -0.5, 0.6, -0.85, 0.95, -0.3, 0.7, 0.25, -0.1, 0.1), linha(-0.7, 0.2, -0.95, 0.7, -0.2, 0.9, 0.2, 0.5, -0.1, 0.1), linha(0.2, 0.5, 0.7, 0.25, 0.95, 0.7, 0.4, 0.95, -0.2, 0.9)],
  },
  teiaEsticada: {
    rotulo: 'Fios de teia esticados',
    artigo: 'uns fios de teia esticados',
    tamanho: { largura: 3, altura: 0.8 },
    redonda: false,
    alturaDaSombra: 0,
    grupo: 'masmorraEArmadilha',
    epoca: 'ambas',
    palavras: ['teia', 'teias', 'aranha', 'seda', 'corredor'],
    versoes: [{ id: 'inteira', nome: 'Inteira' }, { id: 'partida', nome: 'Metade dos fios partidos' }, { id: 'veu', nome: 'Véu que cobre o chão' }],
    riscos: [linha(-1, -0.9, 0.95, 0), linha(-1, -0.3, 0.95, 0), linha(-1, 0.3, 0.95, 0), linha(-1, 0.9, 0.95, 0), linha(-0.7, -0.76, -0.62, -0.24, -0.62, 0.24, -0.7, 0.76), linha(-0.3, -0.58, -0.22, -0.18, -0.22, 0.18, -0.3, 0.58)],
  },
  casuloDeTeia: {
    rotulo: 'Casulo de teia',
    artigo: 'um casulo de teia',
    tamanho: { largura: 1.6, altura: 0.7 },
    redonda: false,
    alturaDaSombra: 0.4,
    grupo: 'masmorraEArmadilha',
    epoca: 'ambas',
    palavras: ['casulo', 'teia', 'teias', 'aranha', 'seda', 'múmia', 'presa'],
    versoes: [{ id: 'grande', nome: 'Do tamanho de gente' }, { id: 'trio', nome: 'Trio pequeno' }, { id: 'rasgado', nome: 'Rasgado, com osso' }],
    riscos: [linha(-0.95, 0, -0.6, -0.6, -0.1, -0.75, 0.5, -0.4, 0.95, 0, 0.5, 0.4, -0.1, 0.75, -0.6, 0.6, -0.95, 0), linha(-0.5, -0.64, -0.3, 0.7), linha(-0.05, -0.74, 0.15, 0.64), linha(0.4, -0.48, 0.55, 0.36)],
  },
  frascosDeRemedio: {
    rotulo: 'Frascos de poção',
    artigo: 'uns frascos de poção',
    tamanho: { largura: 0.45, altura: 0.35 },
    redonda: false,
    alturaDaSombra: 0.1,
    grupo: 'magiaEAlquimia',
    epoca: 'ambas',
    mora: 'cima',
    palavras: ['poção', 'remédio', 'frasco', 'vidro', 'alquimia', 'enfermaria', 'bruxa', 'veneno', 'elixir'],
    versoes: [{ id: 'pocoes', nome: 'Quatro cores' }, { id: 'enfermaria', nome: 'De enfermaria' }, { id: 'bruxa', nome: 'Da bruxa' }, { id: 'tombado', nome: 'Um tombado' }],
    riscos: [anel(-0.5, -0.35, 0.4, 0.52), anel(-0.5, -0.35, 0.13, 0.17), linha(0.1, -0.85, 0.78, -0.85, 0.78, 0, 0.1, 0, 0.1, -0.85), anel(0.44, -0.42, 0.13, 0.17), anel(-0.1, 0.58, 0.28, 0.36), anel(0.62, 0.52, 0.22, 0.28)],
  },
  bocaDeCaverna: {
    rotulo: 'Boca de caverna',
    artigo: 'uma boca de caverna',
    tamanho: { largura: 3.5, altura: 2.6 },
    redonda: false,
    alturaDaSombra: 1.6,
    grupo: 'masmorraEArmadilha',
    epoca: 'ambas',
    palavras: ['caverna', 'gruta', 'mina', 'entrada', 'túnel', 'toca', 'buraco', 'rocha', 'pedra', 'montanha', 'encosta', 'trilho'],
    versoes: [{ id: 'lisa', nome: 'De rocha lisa' }, { id: 'arco', nome: 'Com arco de pedras' }, { id: 'mina', nome: 'De mina, com trilho' }, { id: 'tapada', nome: 'De mina, tapada com tábuas' }, { id: 'toca', nome: 'Toca de bicho' }],
    riscos: [linha(-0.95, 0.75, -0.85, -0.3, -0.35, -0.92, 0.35, -0.92, 0.85, -0.3, 0.95, 0.75), linha(-0.42, 0.95, -0.24, 0.1, 0, -0.4, 0.24, 0.1, 0.42, 0.95), linha(-0.95, 0.75, -0.36, 0.7), linha(0.95, 0.75, 0.36, 0.7), linha(-0.35, -0.92, 0, -0.4, 0.35, -0.92)],
  },
  troncoComprido: {
    rotulo: 'Tronco caído comprido',
    artigo: 'um tronco caído comprido',
    tamanho: { largura: 4.5, altura: 0.9 },
    redonda: false,
    alturaDaSombra: 0.6,
    grupo: 'ruaEJardim',
    epoca: 'ambas',
    palavras: ['tronco', 'tora', 'árvore', 'caída', 'caído', 'ponte', 'mata', 'floresta', 'trilha', 'musgo', 'raiz', 'neve', 'madeira'],
    versoes: [{ id: 'comTocos', nome: 'Com tocos de galho' }, { id: 'liso', nome: 'Liso' }, { id: 'raizArrancada', nome: 'De raiz arrancada' }, { id: 'musgo', nome: 'Com musgo' }, { id: 'nevado', nome: 'Com neve' }],
    riscos: [linha(-0.9, -0.6, 0.8, -0.6, 0.98, -0.2, 0.84, 0.1, 0.96, 0.6, -0.9, 0.6), anel(-0.92, 0, 0.07, 0.6), linha(-0.8, -0.18, 0.72, -0.18), linha(-0.8, 0.22, 0.72, 0.22), linha(-0.42, -0.6, -0.34, -0.98), linha(0.34, 0.6, 0.42, 0.98)],
  },
}

export function ehMovelDaArteNova(tipo: string | undefined): tipo is IdDaArteNova {
  return tipo !== undefined && Object.hasOwn(MOVEIS_DA_ARTE_NOVA, tipo)
}

/** Onde o móvel da arte nova mora (`undefined` = um móvel comum, ou de outra leva). */
export function moradaDaArteNova(tipo: string | undefined): MovelDaArteNova['mora'] {
  return ehMovelDaArteNova(tipo) ? MOVEIS_DA_ARTE_NOVA[tipo].mora : undefined
}

/** Um valor por móvel da arte nova, com a chave exata de cada um (para juntar às tabelas que cobrem todo tipo). */
export function porMovelDaArteNova<T>(valor: (movel: MovelDaArteNova) => T): Readonly<Record<IdDaArteNova, T>> {
  const m = MOVEIS_DA_ARTE_NOVA
  return {
    caixaReforcada: valor(m.caixaReforcada),
    pilhaTortaDeCaixotes: valor(m.pilhaTortaDeCaixotes),
    caixoteNevado: valor(m.caixoteNevado),
    sacosEmPilha: valor(m.sacosEmPilha),
    vasosDeBarro: valor(m.vasosDeBarro),
    caixoteAberto: valor(m.caixoteAberto),
    fardoAmarrado: valor(m.fardoAmarrado),
    tapeteRedondo: valor(m.tapeteRedondo),
    tapeteLiso: valor(m.tapeteLiso),
    tapeteRasgado: valor(m.tapeteRasgado),
    peleDeAnimal: valor(m.peleDeAnimal),
    lampiaoDeMesa: valor(m.lampiaoDeMesa),
    garrafas: valor(m.garrafas),
    cestaDePao: valor(m.cestaDePao),
    papeisETinteiro: valor(m.papeisETinteiro),
    pilhaDeLivros: valor(m.pilhaDeLivros),
    livroAberto: valor(m.livroAberto),
    mapaAberto: valor(m.mapaAberto),
    ferramentasSoltas: valor(m.ferramentasSoltas),
    moedasEmPilha: valor(m.moedasEmPilha),
    pedraDesabada: valor(m.pedraDesabada),
    teiaEsticada: valor(m.teiaEsticada),
    casuloDeTeia: valor(m.casuloDeTeia),
    frascosDeRemedio: valor(m.frascosDeRemedio),
    bocaDeCaverna: valor(m.bocaDeCaverna),
    troncoComprido: valor(m.troncoComprido),
  }
}
