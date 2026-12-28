/**
 * A LOJA, O MERCADO E A LANCHONETE (28/12/2026, lote M2 da Cidade viva): as fichas das dez peças novas, no molde das de
 * `delegacia.ts`. Medidas e fontes em `docs/planos/cidade-viva/lote-M2/LISTA.md`, que também diz onde estão as quatro do lote que
 * já existiam (a gôndola, a geladeira de porta de vidro, o balcão-vitrine e a banqueta de lanchonete são móveis de imagem).
 *
 * DECISÕES DO CLAUDE (28/12/2026): nenhuma barra a passagem de fábrica, como os outros móveis de sala; a mesa de lanchonete é
 * sempre a cabine com os dois bancos desenhados; o letreiro é pintado apagado, e quem o acende é a luz do objeto
 * (`../luzesDosModernos.ts`), com o texto do mestre por cima (`../letreiros.ts`).
 */
import type { IdDaLojaEMercado } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DA_LOJA = { redonda: false, grupo: 'lojaEMercado', epoca: 'moderno' } as const
const DA_LANCHONETE = { redonda: false, grupo: 'lanchonete', epoca: 'moderno' } as const

export const FICHAS_DA_LOJA_E_MERCADO: Readonly<Record<IdDaLojaEMercado, MovelDaArteNova>> = {
  balcaoComCaixa: {
    ...DA_LOJA,
    rotulo: 'Balcão com caixa',
    artigo: 'um balcão com caixa',
    tamanho: { largura: 2, altura: 0.6 },
    alturaDaSombra: 0.6,
    palavras: ['balcão', 'caixa', 'registradora', 'caixa registradora', 'dinheiro', 'gaveta', 'roubo', 'esteira', 'supermercado', 'mercado', 'loja', 'atendente'],
    versoes: [{ id: 'registradora', nome: 'Registradora' }, { id: 'gavetaAberta', nome: 'Gaveta aberta' }, { id: 'comEsteira', nome: 'Com esteira', tamanho: { largura: 2.4, altura: 1 } }, { id: 'tampoLivre', nome: 'Tampo livre' }],
    riscos: [linha(-0.98, -0.9, 0.98, -0.9, 0.98, 0.9, -0.98, 0.9, -0.98, -0.9), linha(-0.3, -0.7, 0.3, -0.7, 0.3, 0.6, -0.3, 0.6, -0.3, -0.7), linha(-0.2, -0.5, 0.2, -0.5), linha(-0.3, 0, 0.3, 0), linha(-0.12, 0, -0.12, 0.6), linha(0.1, 0, 0.1, 0.6)],
  },
  freezerHorizontal: {
    ...DA_LOJA,
    rotulo: 'Freezer horizontal',
    artigo: 'um freezer horizontal',
    tamanho: { largura: 1.6, altura: 0.7 },
    alturaDaSombra: 0.6,
    palavras: ['freezer', 'congelador', 'sorvete', 'picolé', 'congelado', 'gelo', 'frio', 'mercado', 'loja', 'corpo'],
    versoes: [{ id: 'sorvetes', nome: 'Com sorvetes' }, { id: 'tampaAberta', nome: 'Tampa aberta' }, { id: 'fechado', nome: 'Tampa cega' }, { id: 'vazio', nome: 'Vazio' }],
    riscos: [linha(-0.97, -0.92, 0.97, -0.92, 0.97, 0.92, -0.97, 0.92, -0.97, -0.92), linha(-0.86, -0.7, 0.04, -0.7, 0.04, 0.7, -0.86, 0.7, -0.86, -0.7), linha(-0.04, -0.7, 0.86, -0.7, 0.86, 0.7, -0.04, 0.7, -0.04, -0.7), linha(-0.6, 0.3, -0.3, -0.4), linha(0.3, 0.3, 0.6, -0.4)],
  },
  carrinhoDeCompras: {
    ...DA_LOJA,
    rotulo: 'Carrinho de compras',
    artigo: 'um carrinho de compras',
    tamanho: { largura: 1, altura: 0.6 },
    alturaDaSombra: 0.5,
    palavras: ['carrinho', 'compras', 'supermercado', 'mercado', 'cesto', 'grade', 'loja', 'estacionamento'],
    versoes: [{ id: 'vazio', nome: 'Vazio' }, { id: 'cheio', nome: 'Cheio' }, { id: 'tombado', nome: 'Tombado', tamanho: { largura: 1.1, altura: 0.9 } }, { id: 'fileira', nome: 'Fileira', tamanho: { largura: 2.2, altura: 0.6 } }],
    riscos: [linha(-0.6, -0.82, 0.94, -0.62, 0.94, 0.62, -0.6, 0.82, -0.6, -0.82), linha(-0.92, -0.8, -0.92, 0.8), linha(-0.6, -0.7, -0.92, -0.7), linha(-0.6, 0.7, -0.92, 0.7), linha(-0.2, -0.76, -0.2, 0.76), linha(0.2, -0.7, 0.2, 0.7), linha(0.6, -0.66, 0.6, 0.66), linha(-0.6, 0, 0.94, 0)],
  },
  prateleiraDeLoja: {
    ...DA_LOJA,
    rotulo: 'Prateleira de loja',
    artigo: 'uma prateleira de loja',
    tamanho: { largura: 2, altura: 0.45 },
    alturaDaSombra: 1,
    palavras: ['prateleira', 'estante', 'mercadoria', 'produtos', 'mercearia', 'revistas', 'conveniência', 'mercado', 'loja', 'saque'],
    versoes: [{ id: 'mercearia', nome: 'Mercearia' }, { id: 'revistas', nome: 'Revistas' }, { id: 'vazia', nome: 'Vazia' }, { id: 'revirada', nome: 'Revirada', tamanho: { largura: 2, altura: 0.9 } }],
    riscos: [linha(-0.98, -0.9, 0.98, -0.9, 0.98, 0.9, -0.98, 0.9, -0.98, -0.9), linha(-0.98, -0.3, 0.98, -0.3), linha(-0.98, 0.3, 0.98, 0.3), linha(-0.5, -0.9, -0.5, 0.9), linha(0, -0.9, 0, 0.9), linha(0.5, -0.9, 0.5, 0.9), anel(-0.75, 0.6, 0.06, 0.2), anel(0.25, 0, 0.06, 0.2)],
  },
  araraDeRoupas: {
    ...DA_LOJA,
    rotulo: 'Arara de roupas',
    artigo: 'uma arara de roupas',
    tamanho: { largura: 1.5, altura: 0.6 },
    alturaDaSombra: 0.8,
    palavras: ['arara', 'roupa', 'roupas', 'cabide', 'casaco', 'vestido', 'moda', 'butique', 'loja', 'camarim', 'disfarce'],
    versoes: [{ id: 'cheia', nome: 'Cheia' }, { id: 'poucas', nome: 'Poucas peças' }, { id: 'redonda', nome: 'Redonda', tamanho: { largura: 1.2, altura: 1.2 } }, { id: 'vazia', nome: 'Só os cabides' }],
    riscos: [linha(-0.96, 0, 0.96, 0), linha(-0.9, -0.8, -0.9, 0.8), linha(0.9, -0.8, 0.9, 0.8), linha(-0.62, -0.7, -0.56, 0.7), linha(-0.34, -0.74, -0.3, 0.7), linha(-0.06, -0.7, -0.04, 0.74), linha(0.22, -0.72, 0.24, 0.7), linha(0.52, -0.7, 0.5, 0.72)],
  },
  provador: {
    ...DA_LOJA,
    rotulo: 'Provador',
    artigo: 'um provador',
    tamanho: { largura: 1.2, altura: 1.2 },
    alturaDaSombra: 1.1,
    palavras: ['provador', 'cabine', 'cortina', 'espelho', 'vestir', 'roupa', 'loja', 'esconderijo'],
    versoes: [{ id: 'cortinaAberta', nome: 'Cortina aberta' }, { id: 'cortinaFechada', nome: 'Cortina fechada' }, { id: 'duplo', nome: 'Duas cabines', tamanho: { largura: 2.4, altura: 1.2 } }],
    riscos: [linha(-0.95, 0.9, -0.95, -0.95, 0.95, -0.95, 0.95, 0.9), linha(-0.3, -0.8, 0.3, -0.8), linha(-0.9, 0.86, -0.8, 0.78, -0.7, 0.86, -0.6, 0.78, -0.5, 0.86, -0.4, 0.78, -0.3, 0.86), anel(0.6, 0, 0.18, 0.18)],
  },
  manequimDeLoja: {
    ...DA_LOJA,
    rotulo: 'Manequim de loja',
    artigo: 'um manequim de loja',
    tamanho: { largura: 0.6, altura: 0.6 },
    alturaDaSombra: 0.9,
    palavras: ['manequim', 'boneco', 'vitrine', 'roupa', 'vestido', 'terno', 'moda', 'loja', 'susto'],
    versoes: [{ id: 'vestido', nome: 'De vestido' }, { id: 'terno', nome: 'De terno' }, { id: 'semRoupa', nome: 'Sem roupa' }, { id: 'trio', nome: 'Trio de vitrine', tamanho: { largura: 1.8, altura: 0.7 } }, { id: 'tombado', nome: 'Tombado', tamanho: { largura: 1.6, altura: 0.6 } }],
    riscos: [anel(0, 0, 0.92, 0.92), anel(0, 0, 0.24, 0.28), linha(-0.7, 0, -0.5, -0.24, 0.5, -0.24, 0.7, 0, 0.5, 0.26, -0.5, 0.26, -0.7, 0)],
  },
  letreiroLuminoso: {
    ...DA_LOJA,
    rotulo: 'Letreiro luminoso',
    artigo: 'um letreiro luminoso',
    tamanho: { largura: 2, altura: 0.5 },
    alturaDaSombra: 0,
    palavras: ['letreiro', 'luminoso', 'placa', 'fachada', 'nome da loja', 'aceso', 'luz', 'acrílico', 'farmácia', 'hotel', 'loja'],
    versoes: [{ id: 'caixa', nome: 'Caixa de luz' }, { id: 'bandeira', nome: 'Bandeira redonda', tamanho: { largura: 0.9, altura: 0.9 } }, { id: 'quebrado', nome: 'Quebrado' }],
    riscos: [linha(-0.98, -0.86, 0.98, -0.86, 0.98, 0.86, -0.98, 0.86, -0.98, -0.86), linha(-0.92, -0.6, 0.92, -0.6, 0.92, 0.6, -0.92, 0.6, -0.92, -0.6), linha(-0.6, 0, 0.6, 0), linha(-0.98, -0.86, -0.98, -1), linha(0.98, -0.86, 0.98, -1)],
  },
  mesaDeLanchonete: {
    ...DA_LANCHONETE,
    rotulo: 'Mesa de lanchonete',
    artigo: 'uma mesa de lanchonete',
    tamanho: { largura: 2, altura: 1.3 },
    alturaDaSombra: 0.5,
    palavras: ['mesa', 'cabine', 'lanchonete', 'café', 'restaurante', 'reservado', 'banco', 'estofado', 'encontro', 'lanche'],
    versoes: [{ id: 'limpa', nome: 'Limpa' }, { id: 'servida', nome: 'Servida' }, { id: 'comRestos', nome: 'Com restos' }],
    riscos: [linha(-0.96, -0.94, -0.5, -0.94, -0.5, 0.94, -0.96, 0.94, -0.96, -0.94), linha(0.5, -0.94, 0.96, -0.94, 0.96, 0.94, 0.5, 0.94, 0.5, -0.94), linha(-0.34, -0.84, 0.34, -0.84, 0.34, 0.84, -0.34, 0.84, -0.34, -0.84), linha(-0.84, -0.94, -0.84, 0.94), linha(0.84, -0.94, 0.84, 0.94)],
  },
  maquinaDeCafe: {
    ...DA_LANCHONETE,
    rotulo: 'Máquina de café',
    artigo: 'uma máquina de café',
    tamanho: { largura: 0.7, altura: 0.55 },
    alturaDaSombra: 0.3,
    mora: 'cima',
    palavras: ['máquina', 'café', 'cafeteira', 'expresso', 'xícara', 'padaria', 'lanchonete', 'escritório', 'cozinha'],
    versoes: [{ id: 'profissional', nome: 'De balcão' }, { id: 'deFiltro', nome: 'De filtro' }, { id: 'automatica', nome: 'Automática' }],
    riscos: [linha(-0.94, -0.88, 0.94, -0.88, 0.94, 0.4, -0.94, 0.4, -0.94, -0.88), linha(-0.8, -0.7, 0.8, -0.7, 0.8, -0.2, -0.8, -0.2, -0.8, -0.7), anel(-0.4, 0.66, 0.16, 0.2), anel(0.4, 0.66, 0.16, 0.2), linha(-0.4, 0.4, -0.4, 0.5), linha(0.4, 0.4, 0.4, 0.5)],
  },
}
