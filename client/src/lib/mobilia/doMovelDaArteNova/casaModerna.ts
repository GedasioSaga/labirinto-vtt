/**
 * A CASA DE HOJE (28/12/2026, lote M4 da Cidade viva): as fichas das nove peças novas, no molde das de `lojaEMercado.ts`. Medidas
 * e fontes em `docs/planos/cidade-viva/lote-M4/LISTA.md`, que também diz onde estão as três do lote que já existiam (o fogão a gás
 * e a cômoda são móveis de imagem; o armário de cozinha é o `armario`, que ganhou as versões de hoje).
 *
 * DECISÕES DO CLAUDE (28/12/2026): a luminária de chão mora com os enfeites, ao lado do abajur de pé, que é o antigo; a cama box é
 * só de casal, porque quantos dormem nela é conta do tipo (`regras/moradia/leitos.ts`); o ventilador, a luminária e a boca do
 * fogão acendem pela luz do objeto (`../luzesDosModernos.ts`).
 */
import type { IdDaCasaModerna } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DE_HOJE = { redonda: false, epoca: 'moderno' } as const

export const FICHAS_DA_CASA_MODERNA: Readonly<Record<IdDaCasaModerna, MovelDaArteNova>> = {
  microOndas: {
    ...DE_HOJE,
    rotulo: 'Micro-ondas',
    artigo: 'um micro-ondas',
    tamanho: { largura: 0.55, altura: 0.45 },
    alturaDaSombra: 0.25,
    grupo: 'cozinha',
    mora: 'cima',
    palavras: ['micro-ondas', 'microondas', 'micro ondas', 'forno', 'esquentar', 'comida', 'cozinha', 'copa', 'lanche', 'aparelho'],
    versoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'aberto', nome: 'Aberto' }, { id: 'ligado', nome: 'Ligado' }],
    riscos: [linha(-0.94, -0.88, 0.94, -0.88, 0.94, 0.88, -0.94, 0.88, -0.94, -0.88), linha(-0.76, -0.2, 0.36, -0.2, 0.36, 0.66, -0.76, 0.66, -0.76, -0.2), linha(0.52, -0.2, 0.8, -0.2), linha(0.52, 0.2, 0.8, 0.2), linha(0.52, 0.6, 0.8, 0.6)],
  },
  camaBox: {
    ...DE_HOJE,
    rotulo: 'Cama box',
    artigo: 'uma cama box',
    tamanho: { largura: 2, altura: 2 },
    alturaDaSombra: 0.5,
    grupo: 'quarto',
    palavras: ['cama', 'cama box', 'cama de casal', 'casal', 'colchão', 'baú', 'travesseiro', 'dormir', 'quarto', 'hotel', 'moderna'],
    versoes: [{ id: 'arrumada', nome: 'Arrumada' }, { id: 'desarrumada', nome: 'Desarrumada' }, { id: 'soOColchao', nome: 'Só o colchão' }, { id: 'bauAberto', nome: 'Baú aberto' }],
    riscos: [linha(-0.96, -0.96, 0.96, -0.96, 0.96, 0.96, -0.96, 0.96, -0.96, -0.96), linha(-0.82, -0.84, -0.1, -0.84, -0.1, -0.52, -0.82, -0.52, -0.82, -0.84), linha(0.1, -0.84, 0.82, -0.84, 0.82, -0.52, 0.1, -0.52, 0.1, -0.84), linha(-0.96, -0.3, 0.96, -0.3), linha(-0.96, 0.4, 0.96, 0.4)],
  },
  ventiladorDePe: {
    ...DE_HOJE,
    rotulo: 'Ventilador de pé',
    artigo: 'um ventilador de pé',
    tamanho: { largura: 0.6, altura: 0.6 },
    alturaDaSombra: 0.9,
    grupo: 'sala',
    palavras: ['ventilador', 'ventilador de pé', 'vento', 'hélice', 'pás', 'calor', 'verão', 'sala', 'quarto', 'aparelho'],
    versoes: [{ id: 'dePe', nome: 'De pé' }, { id: 'tombado', nome: 'Tombado', tamanho: { largura: 1.2, altura: 0.6 } }],
    riscos: [anel(0, 0, 0.84, 0.84), anel(0, 0, 0.18, 0.18), linha(0, -0.18, 0.3, -0.7, -0.16, -0.72, 0, -0.18), linha(0.16, 0.1, 0.72, 0.16, 0.5, 0.56, 0.16, 0.1), linha(-0.16, 0.1, -0.5, 0.56, -0.72, 0.16, -0.16, 0.1)],
  },
  arCondicionado: {
    ...DE_HOJE,
    rotulo: 'Ar-condicionado',
    artigo: 'um ar-condicionado',
    tamanho: { largura: 0.9, altura: 0.4 },
    alturaDaSombra: 0.3,
    grupo: 'sala',
    palavras: ['ar-condicionado', 'ar condicionado', 'split', 'condensadora', 'unidade externa', 'janela', 'frio', 'climatizador', 'escritório', 'quarto', 'aparelho'],
    versoes: [{ id: 'split', nome: 'Split, na parede' }, { id: 'deJanela', nome: 'De janela', tamanho: { largura: 0.7, altura: 0.6 } }, { id: 'condensadora', nome: 'Unidade externa' }],
    riscos: [linha(-0.96, -0.86, 0.96, -0.86, 0.96, 0.86, -0.96, 0.86, -0.96, -0.86), linha(-0.96, 0, 0.96, 0), linha(-0.8, 0.44, 0.8, 0.44), linha(-0.8, -0.44, 0.8, -0.44), linha(0.7, 0.2, 0.84, 0.2)],
  },
  luminariaDeChao: {
    ...DE_HOJE,
    rotulo: 'Luminária de chão',
    artigo: 'uma luminária de chão',
    tamanho: { largura: 0.5, altura: 0.5 },
    alturaDaSombra: 1.1,
    grupo: 'enfeites',
    palavras: ['luminária', 'luminária de chão', 'abajur', 'lâmpada', 'luz', 'arco', 'tripé', 'cúpula', 'sala', 'leitura', 'moderna'],
    versoes: [{ id: 'deCupula', nome: 'De cúpula' }, { id: 'arco', nome: 'Em arco', tamanho: { largura: 1.3, altura: 0.5 } }, { id: 'tripe', nome: 'De tripé', tamanho: { largura: 0.6, altura: 0.6 } }],
    riscos: [anel(0, 0, 0.88, 0.88), anel(0, 0, 0.56, 0.56), anel(0, 0, 0.16, 0.16), linha(-0.4, -0.4, -0.62, -0.62), linha(0.4, -0.4, 0.62, -0.62), linha(0.4, 0.4, 0.62, 0.62), linha(-0.4, 0.4, -0.62, 0.62)],
  },
  estanteModerna: {
    ...DE_HOJE,
    rotulo: 'Estante moderna',
    artigo: 'uma estante moderna',
    tamanho: { largura: 2, altura: 0.4 },
    alturaDaSombra: 1.3,
    grupo: 'sala',
    palavras: ['estante', 'estante moderna', 'nichos', 'prateleira', 'livros', 'plantas', 'biblioteca', 'sala', 'escritório', 'revirada'],
    versoes: [{ id: 'comLivros', nome: 'Com livros' }, { id: 'comPlantas', nome: 'Com plantas' }, { id: 'vazia', nome: 'Vazia' }, { id: 'revirada', nome: 'Revirada', tamanho: { largura: 2, altura: 0.9 } }],
    riscos: [linha(-0.98, -0.9, 0.98, -0.9, 0.98, 0.9, -0.98, 0.9, -0.98, -0.9), linha(-0.98, 0.24, 0.98, 0.24), linha(-0.33, 0.24, -0.33, 0.9), linha(0.33, 0.24, 0.33, 0.9), linha(-0.82, 0.4, -0.82, 0.84), linha(-0.66, 0.4, -0.66, 0.84), linha(0.02, 0.4, 0.02, 0.84), linha(0.62, 0.4, 0.62, 0.84)],
  },
  mesaDeCentroDeVidro: {
    ...DE_HOJE,
    rotulo: 'Mesa de centro de vidro',
    artigo: 'uma mesa de centro de vidro',
    tamanho: { largura: 1.2, altura: 0.6 },
    alturaDaSombra: 0.4,
    grupo: 'sala',
    palavras: ['mesa', 'mesa de centro', 'mesa de centro de vidro', 'mesinha', 'vidro', 'revistas', 'cacos', 'sala', 'moderna'],
    versoes: [{ id: 'limpa', nome: 'Limpa' }, { id: 'comRevistas', nome: 'Com revistas' }, { id: 'quebrada', nome: 'Quebrada', tamanho: { largura: 1.3, altura: 0.8 } }],
    riscos: [linha(-0.95, -0.9, 0.95, -0.9, 0.95, 0.9, -0.95, 0.9, -0.95, -0.9), linha(-0.72, -0.56, 0.72, -0.56, 0.72, 0.56, -0.72, 0.56, -0.72, -0.56), linha(-0.4, 0.4, 0, -0.4), linha(-0.1, 0.4, 0.3, -0.4)],
  },
  sofaModerno: {
    ...DE_HOJE,
    rotulo: 'Sofá moderno',
    artigo: 'um sofá moderno',
    tamanho: { largura: 2, altura: 0.9 },
    alturaDaSombra: 0.6,
    grupo: 'mesasEAssentos',
    palavras: ['sofá', 'sofá moderno', 'assento', 'sentar', 'almofada', 'manta', 'sala', 'televisão', 'estofado', 'rasgado'],
    versoes: [{ id: 'tresLugares', nome: 'Três lugares' }, { id: 'doisLugares', nome: 'Dois lugares', tamanho: { largura: 1.6, altura: 0.9 } }, { id: 'comManta', nome: 'Com manta' }, { id: 'rasgado', nome: 'Rasgado' }],
    riscos: [linha(-0.97, -0.92, 0.97, -0.92, 0.97, 0.92, -0.97, 0.92, -0.97, -0.92), linha(-0.8, 0.9, -0.8, -0.4, 0.8, -0.4, 0.8, 0.9), linha(-0.27, -0.4, -0.27, 0.9), linha(0.27, -0.4, 0.27, 0.9)],
  },
  poltronaReclinavel: {
    ...DE_HOJE,
    rotulo: 'Poltrona reclinável',
    artigo: 'uma poltrona reclinável',
    tamanho: { largura: 0.9, altura: 0.9 },
    alturaDaSombra: 0.7,
    grupo: 'mesasEAssentos',
    palavras: ['poltrona', 'poltrona reclinável', 'reclinável', 'poltrona do papai', 'assento', 'sentar', 'descanso', 'sala', 'televisão', 'estofado'],
    versoes: [{ id: 'fechada', nome: 'Fechada' }, { id: 'reclinada', nome: 'Reclinada', tamanho: { largura: 0.9, altura: 1.4 } }],
    riscos: [linha(-0.94, -0.7, -0.5, -0.7, -0.5, 0.86, -0.94, 0.86, -0.94, -0.7), linha(0.5, -0.7, 0.94, -0.7, 0.94, 0.86, 0.5, 0.86, 0.5, -0.7), linha(-0.72, -0.94, 0.72, -0.94, 0.72, -0.34, -0.72, -0.34, -0.72, -0.94), linha(-0.72, -0.62, 0.72, -0.62), linha(-0.5, 0.9, 0.5, 0.9)],
  },
}
