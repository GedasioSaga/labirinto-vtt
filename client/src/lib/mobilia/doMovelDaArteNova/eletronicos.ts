/**
 * OS APARELHOS E ELETRÔNICOS (28/12/2026, lote M9 da Cidade viva): as fichas dos dez aparelhos, no molde das de `delegacia.ts`.
 * Medidas e fontes em `docs/planos/cidade-viva/lote-M9/LISTA.md`. O celular é o do lote da cena do crime (`moveis.ts`), que
 * ganhou a versão inteira e aparece também neste grupo.
 *
 * DECISÕES DO CLAUDE (28/12/2026): a tela acesa é a VERSÃO; o clarão em volta dela é a luz do objeto
 * (`../luzesDosModernos.ts`), que se desliga. O que cabe em cima da mesa mora em cima dela; nenhum barra a passagem de fábrica,
 * como os outros móveis de sala.
 */
import type { IdDoEletronico } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DO_APARELHO = { redonda: false, grupo: 'eletronicos', epoca: 'moderno' } as const

export const FICHAS_DOS_ELETRONICOS: Readonly<Record<IdDoEletronico, MovelDaArteNova>> = {
  televisao: {
    ...DO_APARELHO,
    rotulo: 'Televisão',
    artigo: 'uma televisão',
    tamanho: { largura: 1.3, altura: 0.6 },
    alturaDaSombra: 0.3,
    mora: 'cima',
    palavras: ['televisão', 'tv', 'tela', 'jornal', 'notícia', 'canal', 'antena', 'tubo', 'sala', 'aparelho'],
    versoes: [{ id: 'ligada', nome: 'Ligada' }, { id: 'semSinal', nome: 'Sem sinal' }, { id: 'desligada', nome: 'Desligada' }, { id: 'deTubo', nome: 'De tubo', tamanho: { largura: 0.9, altura: 0.8 } }],
    riscos: [linha(-0.97, -0.78, 0.97, -0.78, 0.97, 0.64, -0.97, 0.64, -0.97, -0.78), linha(-0.9, -0.66, 0.9, -0.66, 0.9, 0.44, -0.9, 0.44, -0.9, -0.66), linha(-0.4, 0.64, -0.4, 0.84, 0.4, 0.84, 0.4, 0.64), linha(-0.9, 0.16, 0.9, 0.16), anel(-0.38, -0.2, 0.1, 0.22)],
  },
  notebook: {
    ...DO_APARELHO,
    rotulo: 'Notebook',
    artigo: 'um notebook',
    tamanho: { largura: 0.6, altura: 0.5 },
    alturaDaSombra: 0.1,
    mora: 'cima',
    palavras: ['notebook', 'laptop', 'computador', 'portátil', 'teclado', 'tela', 'arquivo', 'escritório', 'hacker', 'aparelho'],
    versoes: [{ id: 'aceso', nome: 'Tela acesa' }, { id: 'apagado', nome: 'Tela apagada' }, { id: 'fechado', nome: 'Fechado', tamanho: { largura: 0.6, altura: 0.4 } }],
    riscos: [linha(-0.95, -0.92, 0.95, -0.92, 0.95, 0.02, -0.95, 0.02, -0.95, -0.92), linha(-0.95, 0.02, 0.95, 0.02, 0.95, 0.94, -0.95, 0.94, -0.95, 0.02), linha(-0.8, 0.16, 0.8, 0.16, 0.8, 0.56, -0.8, 0.56, -0.8, 0.16), linha(-0.24, 0.66, 0.24, 0.66, 0.24, 0.86, -0.24, 0.86, -0.24, 0.66)],
  },
  telefoneDeMesa: {
    ...DO_APARELHO,
    rotulo: 'Telefone de mesa',
    artigo: 'um telefone de mesa',
    tamanho: { largura: 0.55, altura: 0.55 },
    alturaDaSombra: 0.1,
    mora: 'cima',
    palavras: ['telefone', 'ligação', 'chamada', 'tocando', 'gancho', 'disco', 'recado', 'resgate', 'denúncia', 'escritório', 'aparelho'],
    versoes: [{ id: 'noGancho', nome: 'No gancho' }, { id: 'tocando', nome: 'Tocando' }, { id: 'foraDoGancho', nome: 'Fora do gancho', tamanho: { largura: 0.86, altura: 0.61 } }, { id: 'deDisco', nome: 'De disco' }],
    riscos: [linha(-0.8, -0.88, 0.88, -0.88, 0.95, 0.9, -0.88, 0.9, -0.8, -0.88), linha(-0.6, -0.7, -0.34, -0.7, -0.34, 0.7, -0.6, 0.7, -0.6, -0.7), linha(-0.08, -0.68, 0.76, -0.68, 0.76, -0.32, -0.08, -0.32, -0.08, -0.68), linha(0, -0.1, 0.76, -0.1), linha(0, 0.2, 0.76, 0.2), linha(0, 0.5, 0.76, 0.5)],
  },
  monitorComTeclado: {
    ...DO_APARELHO,
    rotulo: 'Monitor com teclado',
    artigo: 'um monitor com teclado',
    tamanho: { largura: 0.9, altura: 0.7 },
    alturaDaSombra: 0.2,
    mora: 'cima',
    palavras: ['monitor', 'computador', 'teclado', 'mouse', 'tela', 'escritório', 'hacker', 'arquivo', 'câmera', 'aparelho'],
    versoes: [{ id: 'ligado', nome: 'Ligado' }, { id: 'desligado', nome: 'Desligado' }, { id: 'doisMonitores', nome: 'Dois monitores', tamanho: { largura: 1.4, altura: 0.7 } }],
    riscos: [linha(-0.94, -0.92, 0.94, -0.92, 0.94, 0.02, -0.94, 0.02, -0.94, -0.92), linha(-0.84, -0.82, 0.84, -0.82, 0.84, -0.1, -0.84, -0.1, -0.84, -0.82), linha(-0.84, 0.3, 0.48, 0.3, 0.48, 0.88, -0.84, 0.88, -0.84, 0.3), linha(-0.84, 0.6, 0.48, 0.6), anel(0.72, 0.58, 0.1, 0.18)],
  },
  impressora: {
    ...DO_APARELHO,
    rotulo: 'Impressora',
    artigo: 'uma impressora',
    tamanho: { largura: 0.65, altura: 0.6 },
    alturaDaSombra: 0.2,
    mora: 'cima',
    palavras: ['impressora', 'papel', 'folha', 'imprimir', 'documento', 'scanner', 'escritório', 'falsificação', 'aparelho'],
    versoes: [{ id: 'pronta', nome: 'Pronta' }, { id: 'imprimindo', nome: 'Imprimindo' }, { id: 'semPapel', nome: 'Sem papel' }],
    riscos: [linha(-0.92, -0.48, 0.92, -0.48, 0.92, 0.42, -0.92, 0.42, -0.92, -0.48), linha(-0.58, -0.48, -0.58, -0.92, 0.58, -0.92, 0.58, -0.48), linha(-0.6, 0.42, -0.6, 0.94, 0.5, 0.94, 0.5, 0.42), linha(0.56, -0.34, 0.86, -0.34, 0.86, 0.28, 0.56, 0.28, 0.56, -0.34)],
  },
  copiadora: {
    ...DO_APARELHO,
    rotulo: 'Copiadora',
    artigo: 'uma copiadora',
    tamanho: { largura: 0.9, altura: 0.9 },
    alturaDaSombra: 0.7,
    palavras: ['copiadora', 'xerox', 'cópia', 'fotocópia', 'papel', 'documento', 'scanner', 'escritório', 'repartição', 'aparelho'],
    versoes: [{ id: 'fechada', nome: 'Fechada' }, { id: 'copiando', nome: 'Copiando' }],
    riscos: [linha(-0.68, -0.8, 0.92, -0.8, 0.92, 0.9, -0.68, 0.9, -0.68, -0.8), linha(-0.52, -0.64, -0.06, -0.64, -0.06, 0.36, -0.52, 0.36, -0.52, -0.64), linha(-0.06, -0.54, 0.7, -0.54, 0.7, 0.28, -0.06, 0.28), linha(-0.68, 0.6, 0.92, 0.6), linha(-0.68, -0.52, -0.96, -0.52, -0.96, 0.36, -0.68, 0.36), anel(0.72, 0.76, 0.08, 0.08)],
  },
  cameraDeSeguranca: {
    ...DO_APARELHO,
    rotulo: 'Câmera de segurança',
    artigo: 'uma câmera de segurança',
    tamanho: { largura: 0.65, altura: 0.52 },
    alturaDaSombra: 0,
    palavras: ['câmera', 'segurança', 'vigilância', 'gravação', 'filmagem', 'domo', 'monitoramento', 'parede', 'teto', 'investigação', 'aparelho'],
    versoes: [{ id: 'deParede', nome: 'De parede' }, { id: 'domo', nome: 'Domo no teto', tamanho: { largura: 0.5, altura: 0.5 } }, { id: 'quebrada', nome: 'Quebrada' }],
    riscos: [linha(-0.6, -0.96, 0.2, -0.96, 0.2, -0.78, -0.6, -0.78, -0.6, -0.96), linha(-0.2, -0.78, -0.2, -0.3), linha(-0.4, -0.5, 0.6, 0.1, 0.36, 0.76, -0.64, 0.16, -0.4, -0.5), anel(0.62, 0.52, 0.18, 0.24)],
  },
  caixaEletronico: {
    ...DO_APARELHO,
    rotulo: 'Caixa eletrônico',
    artigo: 'um caixa eletrônico',
    tamanho: { largura: 0.8, altura: 0.8 },
    alturaDaSombra: 1,
    palavras: ['caixa eletrônico', 'banco', 'dinheiro', 'saque', 'cartão', 'senha', 'notas', 'arrombado', 'assalto', 'agência', 'aparelho'],
    versoes: [{ id: 'ligado', nome: 'Ligado' }, { id: 'foraDoAr', nome: 'Fora do ar' }, { id: 'arrombado', nome: 'Arrombado', tamanho: { largura: 1, altura: 1.1 } }],
    riscos: [linha(-0.94, -0.95, 0.94, -0.95, 0.94, -0.48, -0.94, -0.48, -0.94, -0.95), linha(-0.76, -0.4, 0.76, -0.4, 0.76, 0.06, -0.76, 0.06, -0.76, -0.4), linha(-0.9, 0.12, 0.9, 0.12, 0.9, 0.82, -0.9, 0.82, -0.9, 0.12), linha(-0.7, 0.3, -0.1, 0.3, -0.1, 0.72, -0.7, 0.72, -0.7, 0.3), linha(0.12, 0.58, 0.74, 0.58), linha(0.28, 0.34, 0.62, 0.34)],
  },
  rackDeServidor: {
    ...DO_APARELHO,
    rotulo: 'Rack de servidor',
    artigo: 'um rack de servidor',
    tamanho: { largura: 0.8, altura: 1.1 },
    alturaDaSombra: 1.2,
    palavras: ['rack', 'servidor', 'servidores', 'computador', 'rede', 'cabos', 'dados', 'sala de máquinas', 'laboratório', 'hacker', 'aparelho'],
    versoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'aberto', nome: 'Aberto' }, { id: 'fileira', nome: 'Fileira de três', tamanho: { largura: 2.4, altura: 1.1 } }],
    riscos: [linha(-0.9, -0.95, 0.9, -0.95, 0.9, 0.92, -0.9, 0.92, -0.9, -0.95), linha(-0.76, -0.84, 0.76, -0.84), linha(-0.76, -0.74, 0.76, -0.74), linha(-0.74, -0.46, 0.74, -0.46), linha(-0.74, -0.26, 0.74, -0.26), linha(-0.74, -0.06, 0.74, -0.06), linha(-0.74, 0.14, 0.74, 0.14), linha(-0.9, 0.36, 0.9, 0.36), linha(0.4, 0.5, 0.7, 0.5), linha(0.4, 0.64, 0.7, 0.64), linha(0.4, 0.78, 0.7, 0.78)],
  },
  painelDeMonitores: {
    ...DO_APARELHO,
    rotulo: 'Painel de monitores',
    artigo: 'um painel de monitores',
    tamanho: { largura: 2, altura: 0.8 },
    alturaDaSombra: 0.8,
    palavras: ['painel', 'monitores', 'monitor', 'telas', 'câmeras', 'vigilância', 'segurança', 'vigia', 'guarita', 'central', 'investigação', 'aparelho'],
    versoes: [{ id: 'ligado', nome: 'Ligado' }, { id: 'semSinal', nome: 'Sem sinal' }, { id: 'desligado', nome: 'Desligado' }, { id: 'comMesa', nome: 'Com a mesa do vigia', tamanho: { largura: 2, altura: 1.3 } }],
    riscos: [linha(-0.98, -0.76, 0.98, -0.76, 0.98, 0.76, -0.98, 0.76, -0.98, -0.76), linha(-0.33, -0.76, -0.33, 0.76), linha(0.33, -0.76, 0.33, 0.76), linha(-0.98, 0, 0.98, 0), linha(-0.7, 0.76, -0.7, 0.92), linha(0.7, 0.76, 0.7, 0.92)],
  },
}
