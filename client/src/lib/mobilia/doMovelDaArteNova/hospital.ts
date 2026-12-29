/**
 * O HOSPITAL (28/12/2026, lote M5 da Cidade viva): as fichas das nove peças novas, no molde das de `lojaEMercado.ts`. Medidas e
 * fontes em `docs/planos/cidade-viva/lote-M5/LISTA.md`. A décima do lote, a longarina de espera, já existia: é o `bancoDeEspera`.
 *
 * DECISÕES DO CLAUDE (28/12/2026): nenhuma leva cruz (a vermelha é marca protegida): o sinal é a gota verde ou a pílula de duas
 * cores; a cadeira de rodas não tem versão dobrada, porque a gente da casa se senta nela em qualquer versão; o foco da mesa de
 * cirurgia e a linha do monitor acendem pela luz do objeto (`../luzesDosModernos.ts`).
 */
import type { IdDoHospital } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DO_HOSPITAL = { redonda: false, grupo: 'necroterioELaboratorio', epoca: 'moderno' } as const

export const FICHAS_DO_HOSPITAL: Readonly<Record<IdDoHospital, MovelDaArteNova>> = {
  suporteDeSoro: {
    ...DO_HOSPITAL,
    rotulo: 'Suporte de soro',
    artigo: 'um suporte de soro',
    tamanho: { largura: 0.5, altura: 0.5 },
    alturaDaSombra: 1.1,
    palavras: ['soro', 'suporte', 'suporte de soro', 'bolsa', 'sangue', 'transfusão', 'veia', 'remédio', 'hospital', 'enfermaria', 'paciente'],
    versoes: [{ id: 'comBolsa', nome: 'Com a bolsa' }, { id: 'comSangue', nome: 'Com sangue' }, { id: 'vazio', nome: 'Vazio' }, { id: 'tombado', nome: 'Tombado', tamanho: { largura: 1.5, altura: 0.5 } }],
    riscos: [linha(0, 0, 0, -0.84), linha(0, 0, -0.8, -0.26), linha(0, 0, 0.8, -0.26), linha(0, 0, -0.5, 0.7), linha(0, 0, 0.5, 0.7), linha(0, -0.1, 0.5, -0.1, 0.5, 0.56, 0, 0.56, 0, -0.1), linha(0.12, 0.2, 0.38, 0.2)],
  },
  monitorCardiaco: {
    ...DO_HOSPITAL,
    rotulo: 'Monitor cardíaco',
    artigo: 'um monitor cardíaco',
    tamanho: { largura: 0.6, altura: 0.6 },
    alturaDaSombra: 1,
    palavras: ['monitor', 'monitor cardíaco', 'coração', 'batimento', 'pulso', 'pressão', 'tela', 'sinais vitais', 'uti', 'hospital', 'cirurgia', 'aparelho'],
    versoes: [{ id: 'batendo', nome: 'Batendo' }, { id: 'semPulso', nome: 'Sem pulso' }, { id: 'desligado', nome: 'Desligado' }],
    riscos: [linha(-0.92, -0.7, 0.92, -0.7, 0.92, 0.7, -0.92, 0.7, -0.92, -0.7), linha(-0.76, 0, -0.34, 0, -0.2, -0.46, 0.04, 0.4, 0.16, 0, 0.44, 0), linha(0.6, -0.4, 0.76, -0.4), linha(0.6, 0, 0.76, 0), linha(0.6, 0.4, 0.76, 0.4)],
  },
  cadeiraDeRodas: {
    ...DO_HOSPITAL,
    rotulo: 'Cadeira de rodas',
    artigo: 'uma cadeira de rodas',
    tamanho: { largura: 0.7, altura: 1 },
    alturaDaSombra: 0.7,
    palavras: ['cadeira', 'cadeira de rodas', 'rodas', 'assento', 'sentar', 'paciente', 'acessibilidade', 'hospital', 'asilo', 'manicômio'],
    versoes: [{ id: 'vazia', nome: 'Vazia' }, { id: 'comManta', nome: 'Com manta' }, { id: 'comSoro', nome: 'Com soro' }],
    riscos: [linha(-0.94, -0.7, -0.7, -0.7, -0.7, 0.5, -0.94, 0.5, -0.94, -0.7), linha(0.7, -0.7, 0.94, -0.7, 0.94, 0.5, 0.7, 0.5, 0.7, -0.7), linha(-0.56, -0.5, 0.56, -0.5, 0.56, 0.42, -0.56, 0.42, -0.56, -0.5), linha(-0.56, -0.34, 0.56, -0.34), linha(-0.56, -0.5, -0.56, -0.94), linha(0.56, -0.5, 0.56, -0.94), linha(-0.5, 0.9, -0.1, 0.9), linha(0.1, 0.9, 0.5, 0.9)],
  },
  biomboHospitalar: {
    ...DO_HOSPITAL,
    rotulo: 'Biombo hospitalar',
    artigo: 'um biombo hospitalar',
    tamanho: { largura: 2, altura: 0.5 },
    alturaDaSombra: 1.1,
    palavras: ['biombo', 'biombo hospitalar', 'cortina', 'divisória', 'leito', 'exame', 'enfermaria', 'hospital', 'sangue', 'esconder'],
    versoes: [{ id: 'tresFolhas', nome: 'Três folhas' }, { id: 'umaFolha', nome: 'Uma folha', tamanho: { largura: 0.9, altura: 0.5 } }, { id: 'manchado', nome: 'Manchado' }],
    riscos: [linha(-0.95, -0.6, -0.32, 0.6, 0.32, -0.6, 0.95, 0.6), anel(-0.95, -0.6, 0.03, 0.14), anel(-0.32, 0.6, 0.03, 0.14), anel(0.32, -0.6, 0.03, 0.14), anel(0.95, 0.6, 0.03, 0.14)],
  },
  armarioDeRemedios: {
    ...DO_HOSPITAL,
    rotulo: 'Armário de remédios',
    artigo: 'um armário de remédios',
    tamanho: { largura: 0.9, altura: 0.4 },
    alturaDaSombra: 1.2,
    palavras: ['armário', 'armário de remédios', 'remédio', 'farmácia', 'frasco', 'pílula', 'vidro', 'arrombado', 'hospital', 'enfermaria', 'medicamento'],
    versoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'aberto', nome: 'Aberto', tamanho: { largura: 0.9, altura: 0.8 } }, { id: 'arrombado', nome: 'Arrombado' }, { id: 'vazio', nome: 'Vazio' }],
    riscos: [linha(-0.95, -0.9, 0.95, -0.9, 0.95, 0.9, -0.95, 0.9, -0.95, -0.9), linha(-0.95, 0.4, 0.95, 0.4), linha(-0.3, 0, -0.1, -0.5, 0.3, -0.5, 0.1, 0, -0.3, 0), linha(0, 0.4, 0, 0.9), linha(-0.6, 0.5, -0.6, 0.84), linha(0.6, 0.5, 0.6, 0.84)],
  },
  carrinhoDeEmergencia: {
    ...DO_HOSPITAL,
    rotulo: 'Carrinho de emergência',
    artigo: 'um carrinho de emergência',
    tamanho: { largura: 0.8, altura: 0.55 },
    alturaDaSombra: 0.9,
    palavras: ['carrinho', 'carrinho de emergência', 'emergência', 'desfibrilador', 'choque', 'reanimação', 'gaveta', 'ampola', 'uti', 'hospital', 'remédio'],
    versoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'gavetaAberta', nome: 'Gaveta aberta', tamanho: { largura: 0.8, altura: 0.9 } }, { id: 'comDesfibrilador', nome: 'Com desfibrilador' }],
    riscos: [linha(-0.92, -0.9, 0.74, -0.9, 0.74, 0.4, -0.92, 0.4, -0.92, -0.9), linha(-0.92, 0.4, -0.92, 0.9, 0.74, 0.9, 0.74, 0.4), linha(-0.3, 0.64, 0.12, 0.64), linha(0.92, -0.7, 0.92, 0.3), linha(-0.5, -0.6, -0.68, -0.2, -0.5, 0, -0.32, -0.2, -0.5, -0.6)],
  },
  mesaDeCirurgia: {
    ...DO_HOSPITAL,
    rotulo: 'Mesa de cirurgia',
    artigo: 'uma mesa de cirurgia',
    tamanho: { largura: 2, altura: 1 },
    alturaDaSombra: 0.8,
    palavras: ['mesa', 'mesa de cirurgia', 'mesa de cirurgia com foco', 'foco', 'cirurgia', 'operação', 'sala de cirurgia', 'luz', 'bisturi', 'sangue', 'corpo', 'hospital', 'necrotério'],
    versoes: [{ id: 'comFoco', nome: 'Com o foco' }, { id: 'coberta', nome: 'Coberta' }, { id: 'usada', nome: 'Usada' }],
    riscos: [linha(-0.97, -0.3, -0.72, -0.3, -0.72, 0.3, -0.97, 0.3, -0.97, -0.3), linha(-0.7, -0.42, 0.16, -0.42, 0.16, 0.42, -0.7, 0.42, -0.7, -0.42), linha(0.18, -0.42, 0.97, -0.42, 0.97, 0.42, 0.18, 0.42, 0.18, -0.42), linha(-0.46, -0.42, -0.4, -0.94), linha(-0.46, 0.42, -0.4, 0.94), anel(0.04, -0.18, 0.23, 0.46), linha(0.24, -0.34, 0.78, -0.78)],
  },
  cilindroDeOxigenio: {
    ...DO_HOSPITAL,
    redonda: true,
    rotulo: 'Cilindro de oxigênio',
    artigo: 'um cilindro de oxigênio',
    tamanho: { largura: 0.4, altura: 0.4 },
    alturaDaSombra: 1,
    palavras: ['cilindro', 'cilindro de oxigênio', 'oxigênio', 'gás', 'balão de oxigênio', 'explosão', 'respirar', 'máscara', 'hospital', 'mergulho', 'solda'],
    versoes: [{ id: 'dePe', nome: 'De pé' }, { id: 'noCarrinho', nome: 'No carrinho', tamanho: { largura: 0.5, altura: 0.5 } }, { id: 'par', nome: 'O par', tamanho: { largura: 0.7, altura: 0.4 } }, { id: 'caido', nome: 'Caído', tamanho: { largura: 1.3, altura: 0.4 } }],
    riscos: [anel(0, 0, 0.84, 0.84), anel(0, 0, 0.3, 0.3), linha(-0.36, 0, 0.36, 0), anel(0.46, 0.5, 0.24, 0.24)],
  },
  lixeiraHospitalar: {
    ...DO_HOSPITAL,
    rotulo: 'Lixeira hospitalar',
    artigo: 'uma lixeira hospitalar',
    tamanho: { largura: 0.5, altura: 0.5 },
    alturaDaSombra: 0.6,
    palavras: ['lixeira', 'lixeira hospitalar', 'lixo', 'perfurocortante', 'agulha', 'seringa', 'descarte', 'infectante', 'pedal', 'hospital', 'laboratório'],
    versoes: [{ id: 'dePedal', nome: 'De pedal' }, { id: 'perfurocortante', nome: 'Caixa de agulhas' }, { id: 'tombada', nome: 'Tombada', tamanho: { largura: 0.9, altura: 0.5 } }],
    riscos: [linha(-0.76, -0.88, 0.76, -0.88, 0.76, 0.58, -0.76, 0.58, -0.76, -0.88), linha(-0.24, 0.8, 0.24, 0.8), linha(0, -0.6, -0.26, -0.1, 0, 0.16, 0.26, -0.1, 0, -0.6)],
  },
}
