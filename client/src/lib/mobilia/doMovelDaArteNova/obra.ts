/**
 * A OBRA DE HOJE (28/12/2026, lote M10 da Cidade viva, o último dos modernos): as fichas das oito peças, no molde das de
 * `ruaModerna.ts`. Medidas e fontes em `docs/planos/cidade-viva/lote-M10/LISTA.md`.
 *
 * DECISÕES DO CLAUDE (28/12/2026): o andaime e o tapume esticam, com mais um quadro ou mais uma chapa; o tapume é parede e nasce
 * barrando (`PAREDES_ENTRE_OS_MOVEIS`, em `../../doMobilia/catalogo.ts`), e a caçamba e o banheiro só barram se o mestre ligar; a
 * betoneira gira e o cavalete pisca pela luz do objeto (`../luzesDosModernos.ts`). A caçamba e o cavalete eram versões pequenas da
 * lixeira de rua e do cone, que se aposentaram.
 */
import type { IdDaObra } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DE_OBRA = { redonda: false, epoca: 'moderno', grupo: 'obra' } as const

export const FICHAS_DA_OBRA: Readonly<Record<IdDaObra, MovelDaArteNova>> = {
  andaime: {
    ...DE_OBRA,
    rotulo: 'Andaime',
    artigo: 'um andaime',
    tamanho: { largura: 2, altura: 1 },
    alturaDaSombra: 1.4,
    palavras: ['andaime', 'tubos', 'pranchas', 'reforma', 'pintor', 'fachada', 'prédio', 'construção', 'obra', 'canteiro'],
    versoes: [{ id: 'comPranchas', nome: 'Com pranchas' }, { id: 'semPranchas', nome: 'Sem pranchas' }, { id: 'desmontado', nome: 'Desmontado' }],
    riscos: [linha(-0.95, -0.9, 0.95, -0.9, 0.95, 0.9, -0.95, 0.9, -0.95, -0.9), linha(-0.95, -0.3, 0.95, -0.3), linha(-0.95, 0.3, 0.95, 0.3), anel(-0.95, -0.9, 0.05, 0.1), anel(0.95, -0.9, 0.05, 0.1), anel(-0.95, 0.9, 0.05, 0.1), anel(0.95, 0.9, 0.05, 0.1)],
  },
  betoneira: {
    ...DE_OBRA,
    rotulo: 'Betoneira',
    artigo: 'uma betoneira',
    tamanho: { largura: 1.5, altura: 1.1 },
    alturaDaSombra: 0.9,
    palavras: ['betoneira', 'cimento', 'concreto', 'massa', 'misturador', 'tambor', 'pedreiro', 'construção', 'obra', 'canteiro', 'máquina'],
    versoes: [{ id: 'girando', nome: 'Girando' }, { id: 'parada', nome: 'Parada' }, { id: 'despejando', nome: 'Despejando', tamanho: { largura: 1.8, altura: 1.1 } }],
    riscos: [anel(-0.2, 0, 0.5, 0.68), anel(-0.2, 0, 0.26, 0.36), linha(0.32, -0.4, 0.88, -0.4, 0.88, 0.4, 0.32, 0.4), linha(-0.4, -0.92, 0, -0.92), linha(-0.4, 0.92, 0, 0.92), linha(-0.66, -0.3, -0.96, -0.3), linha(-0.66, 0.3, -0.96, 0.3)],
  },
  cacambaDeEntulho: {
    ...DE_OBRA,
    rotulo: 'Caçamba de entulho',
    artigo: 'uma caçamba de entulho',
    tamanho: { largura: 2.8, altura: 1.7 },
    alturaDaSombra: 0.8,
    barra: true,
    palavras: ['caçamba', 'caçamba de entulho', 'entulho', 'lixo', 'reforma', 'demolição', 'construção', 'obra', 'canteiro', 'rua'],
    versoes: [{ id: 'cheia', nome: 'Cheia' }, { id: 'vazia', nome: 'Vazia' }, { id: 'coberta', nome: 'Coberta' }],
    riscos: [linha(-0.95, -0.9, 0.95, -0.9, 0.95, 0.9, -0.95, 0.9, -0.95, -0.9), linha(-0.8, -0.7, 0.8, -0.7, 0.8, 0.7, -0.8, 0.7, -0.8, -0.7), linha(-0.5, 0.3, -0.3, -0.3, 0, -0.1, -0.1, 0.4, -0.5, 0.3), linha(0.2, -0.4, 0.6, 0.2), linha(0.2, 0.5, 0.44, 0.34, 0.6, 0.56)],
  },
  tapume: {
    ...DE_OBRA,
    rotulo: 'Tapume',
    artigo: 'um tapume',
    tamanho: { largura: 2, altura: 0.3 },
    alturaDaSombra: 1.4,
    barra: true,
    palavras: ['tapume', 'madeirite', 'chapa', 'cerca', 'parede', 'muro', 'isolar', 'construção', 'obra', 'canteiro', 'rua'],
    versoes: [{ id: 'madeira', nome: 'De madeira' }, { id: 'metalico', nome: 'Metálico' }, { id: 'derrubado', nome: 'Derrubado', tamanho: { largura: 2, altura: 1.2 } }],
    riscos: [linha(-0.97, -0.1, 0.97, -0.1, 0.97, 0.7, -0.97, 0.7, -0.97, -0.1), linha(0, -0.1, 0, 0.7), linha(-0.94, -0.9, -0.94, -0.1), linha(0, -0.9, 0, -0.1), linha(0.94, -0.9, 0.94, -0.1)],
  },
  pilhaDeTijolos: {
    ...DE_OBRA,
    rotulo: 'Pilha de tijolos',
    artigo: 'uma pilha de tijolos',
    tamanho: { largura: 1, altura: 1 },
    alturaDaSombra: 0.5,
    palavras: ['tijolos', 'tijolo', 'pilha de tijolos', 'bloco', 'blocos', 'palete', 'barro', 'pedreiro', 'construção', 'obra', 'canteiro'],
    versoes: [{ id: 'arrumada', nome: 'Arrumada' }, { id: 'soltos', nome: 'Tijolos soltos', tamanho: { largura: 1.4, altura: 1.2 } }, { id: 'blocos', nome: 'Blocos de cimento' }],
    riscos: [linha(-0.9, -0.9, 0.9, -0.9, 0.9, 0.9, -0.9, 0.9, -0.9, -0.9), linha(-0.9, -0.45, 0.9, -0.45), linha(-0.9, 0, 0.9, 0), linha(-0.9, 0.45, 0.9, 0.45), linha(0, -0.9, 0, -0.45), linha(-0.45, -0.45, -0.45, 0), linha(0.45, -0.45, 0.45, 0), linha(0, 0, 0, 0.45), linha(-0.45, 0.45, -0.45, 0.9), linha(0.45, 0.45, 0.45, 0.9)],
  },
  sacosDeCimento: {
    ...DE_OBRA,
    rotulo: 'Sacos de cimento',
    artigo: 'uns sacos de cimento',
    tamanho: { largura: 1.1, altura: 0.9 },
    alturaDaSombra: 0.4,
    palavras: ['cimento', 'sacos de cimento', 'saco', 'argamassa', 'cal', 'palete', 'pedreiro', 'construção', 'obra', 'canteiro', 'carga'],
    versoes: [{ id: 'pilha', nome: 'Pilha' }, { id: 'umSaco', nome: 'Um saco', tamanho: { largura: 0.7, altura: 0.5 } }, { id: 'rasgado', nome: 'Rasgado' }],
    riscos: [linha(-0.92, -0.9, -0.04, -0.9, -0.04, -0.34, -0.92, -0.34, -0.92, -0.9), linha(0.04, -0.9, 0.92, -0.9, 0.92, -0.34, 0.04, -0.34, 0.04, -0.9), linha(-0.92, -0.28, -0.04, -0.28, -0.04, 0.28, -0.92, 0.28, -0.92, -0.28), linha(0.04, -0.28, 0.92, -0.28, 0.92, 0.28, 0.04, 0.28, 0.04, -0.28), linha(-0.92, 0.34, -0.04, 0.34, -0.04, 0.9, -0.92, 0.9, -0.92, 0.34), linha(0.04, 0.34, 0.92, 0.34, 0.92, 0.9, 0.04, 0.9, 0.04, 0.34)],
  },
  cavaleteDeObra: {
    ...DE_OBRA,
    rotulo: 'Cavalete de obra',
    artigo: 'um cavalete de obra',
    tamanho: { largura: 1.2, altura: 0.5 },
    alturaDaSombra: 0.6,
    palavras: ['cavalete', 'cavalete de obra', 'barreira', 'bloqueio', 'polícia', 'trânsito', 'desvio', 'interditado', 'pisca', 'rua', 'obra', 'canteiro'],
    versoes: [{ id: 'listrado', nome: 'Listrado' }, { id: 'dePolicia', nome: 'Da polícia' }, { id: 'tombado', nome: 'Tombado', tamanho: { largura: 1.2, altura: 0.9 } }],
    riscos: [linha(-0.95, -0.1, 0.95, -0.1, 0.95, 0.6, -0.95, 0.6, -0.95, -0.1), linha(-0.7, 0.6, -0.4, -0.1), linha(-0.2, 0.6, 0.1, -0.1), linha(0.3, 0.6, 0.6, -0.1), anel(-0.72, -0.5, 0.12, 0.28), anel(0.72, -0.5, 0.12, 0.28)],
  },
  banheiroQuimico: {
    ...DE_OBRA,
    rotulo: 'Banheiro químico',
    artigo: 'um banheiro químico',
    tamanho: { largura: 1.2, altura: 1.2 },
    alturaDaSombra: 1.5,
    barra: true,
    palavras: ['banheiro', 'banheiro químico', 'privada', 'cabine', 'show', 'festa', 'feira', 'evento', 'construção', 'obra', 'canteiro', 'rua'],
    versoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'aberto', nome: 'Aberto', tamanho: { largura: 1.2, altura: 2 } }, { id: 'fileira', nome: 'Fileira de três', tamanho: { largura: 3.6, altura: 1.2 } }, { id: 'tombado', nome: 'Tombado', tamanho: { largura: 2.2, altura: 1.2 } }],
    riscos: [linha(-0.9, -0.9, 0.9, -0.9, 0.9, 0.9, -0.9, 0.9, -0.9, -0.9), linha(-0.7, -0.7, 0.7, -0.7, 0.7, 0.62, -0.7, 0.62, -0.7, -0.7), anel(0.44, -0.44, 0.12, 0.12), linha(-0.4, 0.76, 0.4, 0.76)],
  },
}
