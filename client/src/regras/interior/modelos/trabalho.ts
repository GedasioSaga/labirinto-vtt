import type { ModeloDeInterior } from '../modelos'
import { VARIANTES_DA_FERRARIA } from './variantes/ferraria'
import { VARIANTES_DO_ESCRITORIO } from './variantes/escritorio'
import { VARIANTES_DO_TEMPLO } from './variantes/templo'

/*
 * OS MODELOS DO TRABALHO E DA FÉ (I2): Ferraria (só medieval), Escritório e Templo (Capela no moderno), com o
 * catálogo de 17/12/2026. O escritório moderno completo chega com o lote M1 (parte 3).
 */

export const FERRARIA: ModeloDeInterior = {
  id: 'ferraria',
  nome: 'Ferraria',
  // No moderno ela é a Oficina: a base (bigorna, fornalha) é só medieval e a variante F6 é a oficina mecânica.
  nomeNoModerno: 'Oficina',
  epoca: 'ambas',
  principal: 'bigorna',
  variantes: VARIANTES_DA_FERRARIA,
  // A base é a ferraria de vila (oficina.md §2 A) no pobre e no médio, e a de mestre (C) no rico (`arrumacaoOficina.ts`).
  arrumacaoDaOficina: ['ferraria', 'mestre'],
  pecas: [
    { id: 'fornalha', papel: 'fogo', onde: { em: 'parede' }, quantas: { min: 1, max: 1 }, obrigatoria: true, candidatos: [{ tipo: 'fornalha', epoca: 'medieval' }] },
    { id: 'bigorna', papel: 'bancada', onde: { em: 'meio' }, quantas: { min: 1, max: 1 }, obrigatoria: true, candidatos: [{ tipo: 'bigorna', epoca: 'medieval' }] },
    {
      id: 'bancada',
      papel: 'bancada',
      onde: { em: 'parede' },
      quantas: { min: 0, max: 2, porCasas: 12 },
      obrigatoria: false,
      candidatos: [{ tipo: 'bancadaDeFerramentas', epoca: 'medieval' }],
    },
    { id: 'agua', papel: 'guarda', onde: { em: 'junto', de: 'bigorna' }, quantas: { min: 0, max: 1, porCasas: 6 }, obrigatoria: false, candidatos: [{ tipo: 'balde', epoca: 'medieval' }] },    { id: 'barril', papel: 'guarda', onde: { em: 'canto' }, quantas: { min: 0, max: 2, porCasas: 12 }, obrigatoria: false, candidatos: [{ tipo: 'barril', epoca: 'medieval' }] },
    { id: 'lenha', papel: 'guarda', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 16 }, obrigatoria: false, candidatos: [{ tipo: 'troncos', epoca: 'medieval' }] },
  ],
}

export const ESCRITORIO: ModeloDeInterior = {
  id: 'escritorio',
  nome: 'Escritório',
  epoca: 'ambas',
  principal: 'mesa',
  variantes: VARIANTES_DO_ESCRITORIO,
  pecas: [
    {
      id: 'mesa',
      papel: 'mesaComCadeiras',
      onde: { em: 'parede', porta: 'longe' },
      quantas: { min: 1, max: 2, porCasas: 20 },
      obrigatoria: true,
      candidatos: [{ tipo: 'escrivaninha', epoca: 'medieval' }, { tipo: 'mesaComComputador', epoca: 'moderno' }],
      cadeiras: {
        candidatos: [
          { tipo: 'cadeira', epoca: 'medieval', padroes: ['medio', 'pobre'] },
          { tipo: 'cadeiraDeEspaldarAlto', epoca: 'medieval', padroes: ['rico'] },
          { tipo: 'cadeiraGiratoria', epoca: 'moderno' },
        ],
        min: 1,
        max: 1,
      },
    },
    { id: 'estante', papel: 'estante', onde: { em: 'parede' }, quantas: { min: 1, max: 3, porCasas: 10 }, obrigatoria: false, candidatos: [{ tipo: 'estanteDeLivros' }] },
    {
      id: 'arquivo',
      papel: 'armario',
      onde: { em: 'parede' },
      quantas: { min: 0, max: 2, porCasas: 12 },
      obrigatoria: false,
      candidatos: [{ tipo: 'bau', epoca: 'medieval' }, { tipo: 'armarioDeFerro', epoca: 'moderno' }],
    },
    { id: 'quadro', papel: 'enfeite', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 14 }, obrigatoria: false, candidatos: [{ tipo: 'quadroDeAvisos' }] },
    { id: 'tapete', papel: 'enfeite', onde: { em: 'meio' }, quantas: { min: 0, max: 1, porCasas: 16 }, obrigatoria: false, padroes: ['rico'], candidatos: [{ tipo: 'tapete' }] },
  ],
}

export const TEMPLO: ModeloDeInterior = {
  id: 'templo',
  nome: 'Templo',
  nomeNoModerno: 'Capela',
  epoca: 'ambas',
  principal: 'altar',
  variantes: VARIANTES_DO_TEMPLO,
  pecas: [
    { id: 'altar', papel: 'altar', onde: { em: 'parede', porta: 'longe' }, quantas: { min: 1, max: 1 }, obrigatoria: true, candidatos: [{ tipo: 'altar' }] },
    // A revisão da folha (I2). Cada banco tenta o de capela (2x2) e, se não cabe, o banco corrido (2 casas de largo,
    // meia de fundo): a sala redonda e a da porta secreta, onde o de capela só cabia de um lado, enchem a fila com o
    // corrido. Os candidatos levam época para o sorteio não pular o de capela (o da época vem antes do `ambas`).
    // Com `ordem`, o de capela vem sempre antes do corrido (o sorteio agora mistura a época com o `ambas`).
    // Sem banqueta: ela enchia as frestas do templo grande de banquinhos soltos. No de 4x3 e no de 2x2 nenhum banco
    // de 2 casas cabe ao lado do corredor do meio (ou não sobra fila depois do altar): o templo pequeno é um oratório,
    // altar e velas, e por isso o mínimo é 0 (sem banco não é falta).
    {
      id: 'bancos',
      papel: 'assento',
      onde: { em: 'fileira' },
      quantas: { min: 0, max: 10, porCasas: 6 },
      obrigatoria: false,
      ordem: true,
      candidatos: [
        { tipo: 'bancosDeCapela', epoca: 'medieval', padroes: ['rico', 'medio'] },
        { tipo: 'bancosDeCapela', epoca: 'moderno', padroes: ['rico', 'medio'] },
        { tipo: 'bancoCorrido', epoca: 'medieval', padroes: ['pobre'] },
        { tipo: 'bancoCorrido', epoca: 'moderno', padroes: ['pobre'] },
        { tipo: 'bancoCorrido' },
      ],
    },
    { id: 'velas', papel: 'enfeite', onde: { em: 'junto', de: 'altar' }, quantas: { min: 0, max: 2, porCasas: 10 }, obrigatoria: false, candidatos: [{ tipo: 'velasEOferendas' }] },
    // As estátuas nos cantos do fundo, dos lados do altar.
    { id: 'estatua', papel: 'enfeite', onde: { em: 'canto', porta: 'longe' }, quantas: { min: 0, max: 2, porCasas: 15 }, obrigatoria: false, padroes: ['rico', 'medio'], candidatos: [{ tipo: 'estatua' }] },
    { id: 'candelabro', papel: 'enfeite', onde: { em: 'canto' }, quantas: { min: 0, max: 2, porCasas: 20 }, obrigatoria: false, padroes: ['rico'], candidatos: [{ tipo: 'candelabroDeChao' }] },
  ],
}
