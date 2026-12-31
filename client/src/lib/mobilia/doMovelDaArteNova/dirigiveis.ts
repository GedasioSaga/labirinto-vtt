/**
 * O CÉU E OS DIRIGÍVEIS (30/12/2026, pedido do dono: "um tipo de dirigível, e faça dirigíveis também"): as fichas dos seis que voam e das
 * seis peças avulsas, no molde de `maquinas.ts`. A lista, com as medidas e as fontes, está em `docs/planos/dirigiveis/LISTA.md`.
 *
 * O que voa vira veículo pela ficha do objeto (`regras/veiculo/corpo.ts`) e guarda os gomos, as hélices, a escada e o emblema em
 * `mobiliaForma` (`../dirigivel.ts`). As quatro cores são o Material de sempre.
 */
import { DESTRUIDO } from '../destrocos'
import type { IdDoCeu } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DO_CEU = { redonda: false, epoca: 'ambas', grupo: 'ceu' } as const
/** Pousado, o que voa barra a passagem como o barco; no ar quem decide é a altura da ficha dele. */
const QUE_VOA = { ...DO_CEU, barra: true } as const
const DO_DIRIGIVEL = ['dirigível', 'aeronave', 'nave', 'balão', 'voar', 'céu', 'zepelim', 'veículo', 'steampunk'] as const
/** Só os que voam: as peças avulsas não têm a versão caída. */
const QUE_CAI = [...DO_DIRIGIVEL, 'destruído', 'destroços', 'caído', 'queda', 'acidente'] as const
const DO_NOVO_AO_DESTRUIDO: MovelDaArteNova['versoes'] = [{ id: 'novo', nome: 'Novo' }, { id: 'gasto', nome: 'Gasto' }, { id: 'avariado', nome: 'Avariado' }, { id: DESTRUIDO, nome: 'Destruído' }]
/** As dos que voam: a última é a nave depois da queda (`../destrocos.ts`). */
/** O casco visto de cima: fino nas duas pontas. */
const casco = (meia: number, proa = 0.94) => linha(-0.9, 0, -0.62, -meia, 0.5, -meia, proa, 0, 0.5, meia, -0.62, meia, -0.9, 0)

export const FICHAS_DO_CEU: Readonly<Record<IdDoCeu, MovelDaArteNova>> = {
  dirigivelDeGomos: {
    ...QUE_VOA,
    rotulo: 'Dirigível de gomos',
    artigo: 'um dirigível de gomos',
    tamanho: { largura: 14, altura: 7 },
    alturaDaSombra: 1.6,
    palavras: ['dirigível grande', 'vela', 'hélice', 'casco', ...QUE_CAI],
    versoes: DO_NOVO_AO_DESTRUIDO,
    riscos: [casco(0.46), linha(-0.3, -0.4, -0.3, 0.4), linha(0, -0.44, 0, 0.44), linha(0.3, -0.42, 0.3, 0.42), linha(-0.4, -0.05, -0.96, -0.94, -0.84, -0.3, -0.4, -0.05), anel(0.18, -0.7, 0.08, 0.2), anel(0.18, 0.7, 0.08, 0.2)],
  },
  dirigivelPequeno: {
    ...QUE_VOA,
    rotulo: 'Dirigível pequeno',
    artigo: 'um dirigível pequeno',
    tamanho: { largura: 7, altura: 3.5 },
    alturaDaSombra: 1.4,
    palavras: ['dirigível de passeio', 'hélice', 'poucas pessoas', ...QUE_CAI],
    versoes: DO_NOVO_AO_DESTRUIDO,
    riscos: [casco(0.54, 0.8), linha(-0.86, 0, 0.8, 0), linha(-0.5, -0.5, -0.86, -0.9, -0.74, -0.2), linha(-0.5, 0.5, -0.86, 0.9, -0.74, 0.2), anel(0.14, -0.74, 0.06, 0.12), anel(0.14, 0.74, 0.06, 0.12)],
  },
  dirigivelDeCarga: {
    ...QUE_VOA,
    rotulo: 'Dirigível de carga',
    artigo: 'um dirigível de carga',
    tamanho: { largura: 14, altura: 7 },
    alturaDaSombra: 1.6,
    palavras: ['cargueiro', 'carga', 'porão', 'guindaste', 'mercadoria', 'transporte', ...QUE_CAI],
    versoes: DO_NOVO_AO_DESTRUIDO,
    riscos: [casco(0.4), linha(-0.8, -0.54, -0.5, -0.86, 0.5, -0.86, 0.8, -0.54, 0.5, -0.22, -0.5, -0.22, -0.8, -0.54), linha(-0.8, 0.54, -0.5, 0.86, 0.5, 0.86, 0.8, 0.54, 0.5, 0.22, -0.5, 0.22, -0.8, 0.54), linha(-0.76, 0, -0.97, 0.38)],
  },
  dirigivelDeGuerra: {
    ...QUE_VOA,
    rotulo: 'Dirigível de guerra',
    artigo: 'um dirigível de guerra',
    tamanho: { largura: 14, altura: 7 },
    alturaDaSombra: 1.6,
    palavras: ['dieselpunk', 'fábrica', 'usina', 'guerra', 'canhão', 'couraça', 'encouraçado', 'batalha', 'militar', ...QUE_CAI],
    versoes: DO_NOVO_AO_DESTRUIDO,
    riscos: [casco(0.5), anel(-0.02, 0, 0.08, 0.16), linha(0.04, 0, 0.18, 0), ...[-0.44, -0.1, 0.24].flatMap((x) => [linha(x, -0.5, x, -0.74), linha(x, 0.5, x, 0.74)])],
  },
  balaoDeCesto: {
    ...QUE_VOA,
    redonda: true,
    rotulo: 'Balão de cesto',
    artigo: 'um balão de cesto',
    tamanho: { largura: 5, altura: 5 },
    alturaDaSombra: 1.6,
    palavras: ['balão de ar quente', 'cesto', 'vime', 'lastro', 'frostpunk', 'neve', 'exploração', ...QUE_CAI],
    versoes: [...DO_NOVO_AO_DESTRUIDO, { id: 'deExploracao', nome: 'De exploração, com neve' }],
    riscos: [anel(0.08, 0, 0.86, 0.86), anel(0.08, 0, 0.52, 0.52), anel(0.08, 0, 0.2, 0.2), linha(-0.98, -0.18, -0.78, -0.18), linha(-0.98, 0.18, -0.78, 0.18), linha(-0.98, -0.18, -0.98, 0.18)],
  },
  planadorAVapor: {
    ...QUE_VOA,
    rotulo: 'Planador a vapor',
    artigo: 'um planador a vapor',
    tamanho: { largura: 4, altura: 5 },
    alturaDaSombra: 0.6,
    palavras: ['planador', 'asa', 'uma pessoa', 'aeroplano', 'vapor', ...QUE_CAI],
    versoes: DO_NOVO_AO_DESTRUIDO,
    riscos: [linha(-0.8, 0, 0.8, 0), linha(0.3, -0.1, 0.2, -0.96, -0.3, -0.66, -0.36, -0.1), linha(0.3, 0.1, 0.2, 0.96, -0.3, 0.66, -0.36, 0.1), linha(-0.5, 0, -0.86, -0.28), linha(-0.5, 0, -0.86, 0.28)],
  },
  torreDeAtracar: {
    ...DO_CEU,
    rotulo: 'Torre de atracar',
    artigo: 'uma torre de atracar',
    tamanho: { largura: 3, altura: 3 },
    alturaDaSombra: 3,
    barra: true,
    palavras: ['torre', 'atracar', 'plataforma', 'cais', 'porto', 'embarque', ...DO_DIRIGIVEL],
    versoes: [{ id: 'deFerro', nome: 'De ferro' }, { id: 'deMadeira', nome: 'De madeira' }, { id: 'dePedra', nome: 'De pedra' }, { id: 'gasta', nome: 'Gasta' }],
    riscos: [linha(-0.9, -0.9, 0.9, -0.9, 0.9, 0.9, -0.9, 0.9, -0.9, -0.9), linha(-0.9, -0.9, 0.9, 0.9), linha(0.9, -0.9, -0.9, 0.9), anel(0, 0, 0.36, 0.36)],
  },
  heliceDeAeronave: {
    ...DO_CEU,
    redonda: true,
    rotulo: 'Hélice de dirigível',
    artigo: 'uma hélice de dirigível',
    tamanho: { largura: 2, altura: 2 },
    alturaDaSombra: 0.3,
    palavras: ['hélice', 'pás', 'girar', 'motor', 'peça', ...DO_DIRIGIVEL],
    versoes: [{ id: 'girando', nome: 'Girando' }, { id: 'parada', nome: 'Parada' }, { id: 'quebrada', nome: 'Quebrada' }],
    riscos: [anel(0, 0, 0.92, 0.92), linha(0, -0.9, 0, 0.9), linha(-0.9, 0, 0.9, 0), anel(0, 0, 0.18, 0.18)],
  },
  motorDeAeronave: {
    ...DO_CEU,
    rotulo: 'Motor lateral de dirigível',
    artigo: 'um motor lateral de dirigível',
    tamanho: { largura: 4, altura: 2 },
    alturaDaSombra: 0.7,
    palavras: ['motor', 'hélice', 'vapor', 'peça', ...DO_DIRIGIVEL],
    versoes: [{ id: 'ligado', nome: 'Ligado' }, { id: 'gasto', nome: 'Gasto' }, { id: 'avariado', nome: 'Avariado' }],
    riscos: [linha(-0.94, -0.5, 0.2, -0.6, 0.56, -0.16, 0.56, 0.16, 0.2, 0.6, -0.94, 0.5, -0.94, -0.5), anel(0.56, 0, 0.42, 0.88)],
  },
  ancoraDeCeu: {
    ...DO_CEU,
    rotulo: 'Âncora de céu',
    artigo: 'uma âncora de céu',
    tamanho: { largura: 1.6, altura: 1.2 },
    alturaDaSombra: 0.2,
    palavras: ['âncora', 'âncora de nuvem', 'gancho', 'atracar', 'prender', ...DO_DIRIGIVEL],
    versoes: [{ id: 'deFerro', nome: 'De ferro' }, { id: 'deLatao', nome: 'De latão' }, { id: 'enferrujada', nome: 'Enferrujada' }],
    riscos: [linha(-0.8, 0, 0.7, 0), linha(0.3, -0.84, 0.7, 0, 0.3, 0.84), anel(-0.86, 0, 0.1, 0.14)],
  },
  escadaDeCorda: {
    ...DO_CEU,
    rotulo: 'Escada de corda',
    artigo: 'uma escada de corda',
    tamanho: { largura: 0.8, altura: 3 },
    alturaDaSombra: 0.1,
    palavras: ['escada', 'corda', 'degraus', 'subir', 'embarcar', ...DO_DIRIGIVEL],
    versoes: [{ id: 'nova', nome: 'Nova' }, { id: 'gasta', nome: 'Gasta' }, { id: 'arrebentada', nome: 'Arrebentada' }],
    riscos: [linha(-0.7, -0.96, -0.7, 0.96), linha(0.7, -0.96, 0.7, 0.96), ...[-0.72, -0.36, 0, 0.36, 0.72].map((y) => linha(-0.8, y, 0.8, y))],
  },
  sacosDeLastro: {
    ...DO_CEU,
    rotulo: 'Sacos de lastro',
    artigo: 'sacos de lastro',
    tamanho: { largura: 1.6, altura: 1.2 },
    alturaDaSombra: 0.3,
    palavras: ['lastro', 'saco', 'areia', 'peso', ...DO_DIRIGIVEL],
    versoes: [{ id: 'cheios', nome: 'Cheios' }, { id: 'gastos', nome: 'Gastos' }, { id: 'furado', nome: 'Furado' }],
    riscos: [anel(-0.5, -0.2, 0.36, 0.5), anel(0.3, -0.3, 0.36, 0.5), anel(0, 0.4, 0.4, 0.5)],
  },
}
