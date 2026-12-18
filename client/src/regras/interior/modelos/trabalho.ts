import type { ModeloDeInterior } from '../modelos'

/*
 * OS MODELOS DO TRABALHO E DA FÉ (I2): Ferraria (só medieval), Escritório e Templo (Capela no moderno), com o
 * catálogo de 17/12/2026. O escritório moderno completo chega com o lote M1 (parte 3).
 */

export const FERRARIA: ModeloDeInterior = {
  id: 'ferraria',
  nome: 'Ferraria',
  epoca: 'medieval',
  principal: 'bigorna',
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
    { id: 'agua', papel: 'guarda', onde: { em: 'junto', de: 'bigorna' }, quantas: { min: 0, max: 1, porCasas: 6 }, obrigatoria: false, candidatos: [{ tipo: 'balde', epoca: 'medieval' }] },
    { id: 'barril', papel: 'guarda', onde: { em: 'canto' }, quantas: { min: 0, max: 2, porCasas: 12 }, obrigatoria: false, candidatos: [{ tipo: 'barril', epoca: 'medieval' }] },
    { id: 'lenha', papel: 'guarda', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 16 }, obrigatoria: false, candidatos: [{ tipo: 'troncos', epoca: 'medieval' }] },
  ],
}

export const ESCRITORIO: ModeloDeInterior = {
  id: 'escritorio',
  nome: 'Escritório',
  epoca: 'ambas',
  principal: 'mesa',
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
  pecas: [
    { id: 'altar', papel: 'altar', onde: { em: 'parede', porta: 'longe' }, quantas: { min: 1, max: 1 }, obrigatoria: true, candidatos: [{ tipo: 'altar' }] },
    {
      id: 'bancos',
      papel: 'assento',
      onde: { em: 'fileira' },
      quantas: { min: 2, max: 10, porCasas: 6 },
      obrigatoria: false,
      candidatos: [{ tipo: 'bancosDeCapela', padroes: ['rico', 'medio'] }, { tipo: 'bancoCorrido', padroes: ['pobre'] }],
    },
    { id: 'velas', papel: 'enfeite', onde: { em: 'junto', de: 'altar' }, quantas: { min: 0, max: 2, porCasas: 10 }, obrigatoria: false, candidatos: [{ tipo: 'velasEOferendas' }] },
    { id: 'candelabro', papel: 'enfeite', onde: { em: 'canto' }, quantas: { min: 0, max: 2, porCasas: 20 }, obrigatoria: false, padroes: ['rico'], candidatos: [{ tipo: 'candelabroDeChao' }] },
  ],
}
