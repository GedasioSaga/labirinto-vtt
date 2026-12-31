/**
 * AS MEGAESTRUTURAS (31/12/2026, pedido do dono): as fichas das peças que só elas têm. O resto delas é feito do que já existia. As prontas
 * (`regras/megaestruturas/`) põem todas estas; as medidas e as fontes estão em `docs/planos/megaestruturas/LISTA.md`.
 *
 * DECISÕES DO CLAUDE (31/12/2026): a ponte não barra, porque quem segura a ficha é o vão dos dois lados; a sombra é tinta no chão, também não barra
 * nem faz outra sombra, e o mestre a estica e gira como qualquer objeto.
 */
import type { IdDaMega } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DAS_MEGAS = { redonda: false, epoca: 'ambas', grupo: 'megaestruturas' } as const
const DO_TEMA = ['megaestrutura', 'colosso', 'colossal', 'gigante', 'enorme'] as const
/** A treliça de um dos lados da ponte. */
const trelica = (y0: number, y1: number) => linha(...Array.from({ length: 13 }, (_, i) => [-0.96 + i * 0.16, i % 2 === 0 ? y0 : y1]).flat())

const DA_BARRAGEM = ['barragem', 'represa', 'dique', 'muralha', 'concreto', 'água', ...DO_TEMA] as const // as const: a lista é fixa
const DO_GIGANTE = ['castelo', 'fortaleza', 'pedra', ...DO_TEMA] as const // as const: a lista é fixa
/** O contorno de uma peça retangular, quase na beira. */
const QUADRO = linha(-0.96, -0.94, 0.96, -0.94, 0.96, 0.94, -0.96, 0.94, -0.96, -0.94)

export const FICHAS_DAS_MEGAS: Readonly<Record<IdDaMega, MovelDaArteNova>> = {
  ponteDeTrelica: {
    ...DAS_MEGAS,
    rotulo: 'Ponte de treliça',
    artigo: 'uma ponte de treliça',
    tamanho: { largura: 12, altura: 5 },
    alturaDaSombra: 0,
    mora: 'chao',
    palavras: ['ponte', 'treliça', 'abismo', 'vão', 'buraco', 'poço', 'passarela', 'ferro', 'viga', ...DO_TEMA],
    versoes: [{ id: 'inteira', nome: 'Inteira' }, { id: 'gasta', nome: 'Gasta' }, { id: 'caida', nome: 'Caída' }],
    riscos: [linha(-0.98, -0.62, 0.98, -0.62), linha(-0.98, 0.62, 0.98, 0.62), trelica(-0.94, -0.66), trelica(0.66, 0.94)],
  },
  sombraDeColosso: {
    ...DAS_MEGAS,
    rotulo: 'Sombra comprida',
    artigo: 'uma sombra comprida',
    tamanho: { largura: 16, altura: 16 },
    alturaDaSombra: 0,
    mora: 'chao',
    palavras: ['sombra', 'sombra no chão', 'sombra comprida', 'sombra de prédio', 'altura', ...DO_TEMA],
    versoes: [{ id: 'torre', nome: 'De torre' }, { id: 'muralha', nome: 'De muralha deitada' }, { id: 'gigante', nome: 'De gigante' }, { id: 'cidade', nome: 'De cidade' }, { id: 'muralhaComCasa', nome: 'De muralha deitada, com casa ao pé' }, { id: 'muralhaEmPe', nome: 'De muralha em pé' }, { id: 'muralhaEmPeComCasa', nome: 'De muralha em pé, com casa ao lado' }],
    riscos: [linha(-0.9, -0.5, -0.5, -0.9, 0.7, 0.4, 0.9, 0.9, 0.4, 0.7, -0.9, -0.5)],
  },
  // As duas do alto da barragem não barram: é a altura do chão que segura (`regras/muralha/geometria.ts`), como na muralha.
  barragemReta: {
    ...DAS_MEGAS,
    rotulo: 'Alto da barragem',
    artigo: 'um alto de barragem',
    tamanho: { largura: 10, altura: 6 },
    alturaDaSombra: 1.8,
    palavras: ['reta', 'estrada', 'passadiço', 'rompida', 'brecha', ...DA_BARRAGEM],
    versoes: [{ id: 'inteira', nome: 'Inteira' }, { id: 'gasta', nome: 'Gasta' }, { id: 'rompida', nome: 'Rompida' }],
    riscos: [QUADRO, linha(-0.96, -0.72, 0.96, -0.72), linha(-0.96, 0.74, 0.96, 0.74), linha(-0.8, 0, -0.5, 0), linha(-0.2, 0, 0.1, 0), linha(0.4, 0, 0.7, 0)],
  },
  barragemTorre: {
    ...DAS_MEGAS,
    redonda: true,
    rotulo: 'Pilar da barragem',
    artigo: 'um pilar de barragem',
    tamanho: { largura: 9, altura: 9 },
    alturaDaSombra: 1.8,
    palavras: ['redondo', 'escada', 'canhão', 'base do canhão', ...DA_BARRAGEM],
    versoes: [{ id: 'comEscada', nome: 'Com escada' }, { id: 'semEscada', nome: 'Sem escada' }, { id: 'gasta', nome: 'Gasto' }],
    riscos: [anel(0, 0, 0.96, 0.96), anel(0, 0, 0.8, 0.8), linha(-0.22, 0.95, -0.22, -0.08, 0.22, -0.08, 0.22, 0.95), linha(-0.22, 0.2, 0.22, 0.2), linha(-0.22, 0.5, 0.22, 0.5)],
  },
  paramentoDaBarragem: {
    ...DAS_MEGAS,
    barra: true,
    rotulo: 'Face da barragem',
    artigo: 'uma face de barragem',
    tamanho: { largura: 10, altura: 6 },
    alturaDaSombra: 1.2,
    palavras: ['paramento', 'degraus', 'vertedouro', 'calha', 'conduto', 'tubos', ...DA_BARRAGEM],
    versoes: [{ id: 'cego', nome: 'Em degraus' }, { id: 'comTubos', nome: 'Com os tubos' }, { id: 'vertedouro', nome: 'Com a calha' }, { id: 'gasto', nome: 'Gasta' }],
    riscos: [QUADRO, ...[-0.6, -0.28, 0.04, 0.36, 0.68].map((y) => linha(-0.96, y, 0.96, y))],
  },
  canhaoDeBarragem: {
    ...DAS_MEGAS,
    barra: true,
    rotulo: 'Canhão gigante duplo',
    artigo: 'um canhão gigante duplo',
    tamanho: { largura: 6, altura: 3 },
    alturaDaSombra: 1.1,
    palavras: ['canhão', 'canhões', 'dois canos', 'artilharia', 'defesa', 'torreta', 'lona', ...DA_BARRAGEM],
    versoes: [{ id: 'pronto', nome: 'Pronto' }, { id: 'coberto', nome: 'Coberto' }, { id: 'quebrado', nome: 'Quebrado' }],
    riscos: [linha(-0.92, -0.5, -0.74, -0.9, -0.14, -0.9, 0.08, -0.6, 0.08, 0.6, -0.14, 0.9, -0.74, 0.9, -0.92, 0.5, -0.92, -0.5), linha(0.08, -0.42, 0.96, -0.42), linha(0.08, -0.22, 0.96, -0.22), linha(0.08, 0.22, 0.96, 0.22), linha(0.08, 0.42, 0.96, 0.42)],
  },
  rostoDoColosso: {
    ...DAS_MEGAS,
    barra: true,
    rotulo: 'Rosto de colosso',
    artigo: 'um rosto de colosso',
    tamanho: { largura: 11, altura: 11 },
    alturaDaSombra: 1.4,
    palavras: ['rosto', 'cabeça', 'coroa', 'estátua', 'titã', 'golem', ...DO_GIGANTE],
    versoes: [{ id: 'inteiro', nome: 'Inteiro' }, { id: 'gasto', nome: 'Gasto' }, { id: 'partido', nome: 'Partido' }],
    riscos: [linha(-0.54, -0.48, 0.54, -0.48, 0.72, 0.04, 0.36, 0.8, -0.36, 0.8, -0.72, 0.04, -0.54, -0.48), linha(-0.48, -0.12, -0.12, -0.04, -0.24, 0.1, -0.48, -0.12), linha(0.48, -0.12, 0.12, -0.04, 0.24, 0.1, 0.48, -0.12), linha(-0.26, 0.46, 0.26, 0.46), linha(-0.5, -0.5, -0.44, -0.8, -0.3, -0.5, -0.16, -0.86, 0, -0.96, 0.16, -0.86, 0.3, -0.5, 0.44, -0.8, 0.5, -0.5)],
  },
  // A mão não barra: a palma é um pátio, e quem segura a ficha nos dedos é o muro que o castelo põe ali.
  maoDoColosso: {
    ...DAS_MEGAS,
    rotulo: 'Mão de colosso',
    artigo: 'uma mão de colosso',
    tamanho: { largura: 10, altura: 9 },
    alturaDaSombra: 0.6,
    mora: 'chao',
    palavras: ['mão', 'luva', 'punho', 'dedos', 'palma', 'pátio', 'titã', 'golem', ...DO_GIGANTE],
    versoes: [{ id: 'aberta', nome: 'Aberta, polegar à direita' }, { id: 'abertaEsquerda', nome: 'Aberta, polegar à esquerda' }, { id: 'fechada', nome: 'Fechada' }, { id: 'partida', nome: 'Partida' }],
    riscos: [linha(-0.4, -0.96, 0.4, -0.96, 0.5, 0.1, -0.5, 0.1, -0.4, -0.96), anel(0, -0.34, 0.32, 0.36), ...[-0.38, -0.13, 0.13, 0.38].map((x) => linha(x - 0.09, 0.1, x - 0.09, 0.9, x + 0.09, 0.9, x + 0.09, 0.1)), linha(0.48, -0.5, 0.94, -0.16, 0.84, 0, 0.5, -0.16)],
  },
  cidadeQueAnda: {
    ...DAS_MEGAS,
    barra: true,
    rotulo: 'Cidade que anda',
    artigo: 'uma cidade que anda',
    tamanho: { largura: 24, altura: 16 },
    alturaDaSombra: 2.2,
    palavras: ['cidade', 'móvel', 'esteira', 'lagarta', 'pernas', 'veículo', 'fortaleza', 'vapor', 'chaminés', 'tração', ...DO_TEMA],
    versoes: [{ id: 'deEsteiras', nome: 'De esteiras' }, { id: 'dePernas', nome: 'De pernas' }, { id: 'emRuina', nome: 'Em ruína' }, { id: 'queimada', nome: 'Queimada' }],
    riscos: [linha(-0.84, -0.66, 0.64, -0.66, 0.84, -0.44, 0.94, 0, 0.84, 0.44, 0.64, 0.66, -0.84, 0.66, -0.92, 0.5, -0.92, -0.5, -0.84, -0.66), anel(0.78, 0, 0.11, 0.16), anel(-0.03, 0, 0.07, 0.1), ...[-0.8, 0.8].map((y) => linha(-0.86, y, 0.74, y)), linha(-0.8, 0, 0.64, 0), ...[-0.6, -0.3, 0.1, 0.4].map((x) => linha(x, -0.5, x, 0.5))],
  },
}
