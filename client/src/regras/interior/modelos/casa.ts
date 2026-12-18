import type { ModeloDeInterior } from '../modelos'

/*
 * OS MODELOS DA CASA (I2): Quarto, Sala de estar, Cozinha e Banheiro, com o catálogo de 17/12/2026. A época do
 * candidato ausente vale `ambas`; o padrão ausente, os três. Os modernos completos chegam com o lote M4 (parte 3).
 */

export const QUARTO: ModeloDeInterior = {
  id: 'quarto',
  nome: 'Quarto',
  epoca: 'ambas',
  principal: 'cama',
  pecas: [
    {
      id: 'cama',
      papel: 'cama',
      onde: { em: 'parede', porta: 'longe' },
      quantas: { min: 1, max: 2, porCasas: 18 },
      obrigatoria: true,
      candidatos: [
        { tipo: 'catre', padroes: ['medio'] },
        { tipo: 'camaDeCasal', padroes: ['rico'] },
        { tipo: 'camaDeDossel', epoca: 'medieval', padroes: ['rico'] },
        { tipo: 'camaDeTrapos', padroes: ['pobre'] },
        { tipo: 'camaDeCaixotes', padroes: ['pobre'] },
      ],
    },
    {
      id: 'criadoMudo',
      papel: 'guarda',
      onde: { em: 'junto', de: 'cama', lado: 'leste' },
      quantas: { min: 0, max: 1, porCasas: 6 },
      obrigatoria: false,
      padroes: ['rico', 'medio'],
      candidatos: [{ tipo: 'criadoMudo' }],
    },
    {
      id: 'guardaRoupa',
      papel: 'armario',
      onde: { em: 'parede' },
      quantas: { min: 0, max: 1, porCasas: 9 },
      obrigatoria: false,
      padroes: ['rico', 'medio'],
      candidatos: [{ tipo: 'guardaRoupa' }],
    },
    {
      id: 'bau',
      papel: 'guarda',
      onde: { em: 'canto' },
      quantas: { min: 0, max: 1, porCasas: 10 },
      obrigatoria: false,
      candidatos: [{ tipo: 'bau', padroes: ['rico', 'medio'] }, { tipo: 'caixa', padroes: ['pobre'] }],
    },
    { id: 'tapete', papel: 'enfeite', onde: { em: 'meio' }, quantas: { min: 0, max: 1, porCasas: 16 }, obrigatoria: false, padroes: ['rico', 'medio'], candidatos: [{ tipo: 'tapete' }] },
    { id: 'vaso', papel: 'enfeite', onde: { em: 'canto' }, quantas: { min: 0, max: 1, porCasas: 20 }, obrigatoria: false, padroes: ['rico'], candidatos: [{ tipo: 'vaso' }] },
  ],
}

export const SALA_DE_ESTAR: ModeloDeInterior = {
  id: 'salaDeEstar',
  nome: 'Sala de estar',
  epoca: 'ambas',
  principal: 'assento',
  pecas: [
    {
      id: 'assento',
      papel: 'assento',
      onde: { em: 'parede' },
      quantas: { min: 1, max: 2, porCasas: 24 },
      obrigatoria: true,
      candidatos: [
        { tipo: 'sofa', padroes: ['rico', 'medio'] },
        { tipo: 'bancoDeTronco', epoca: 'medieval', padroes: ['pobre'] },
        { tipo: 'bancoCorrido', padroes: ['pobre'] },
      ],
    },
    {
      id: 'poltrona',
      papel: 'assento',
      onde: { em: 'parede' },
      quantas: { min: 0, max: 2, porCasas: 10 },
      obrigatoria: false,
      padroes: ['rico', 'medio'],
      candidatos: [{ tipo: 'poltrona' }],
    },
    {
      id: 'mesa',
      papel: 'mesaComCadeiras',
      onde: { em: 'meio' },
      quantas: { min: 0, max: 1, porCasas: 12 },
      obrigatoria: false,
      candidatos: [{ tipo: 'mesaQuadrada', padroes: ['rico', 'medio'] }, { tipo: 'mesaRedonda', padroes: ['rico', 'medio'] }, { tipo: 'mesaDeCaixote', padroes: ['pobre'] }],
    },
    {
      id: 'estante',
      papel: 'estante',
      onde: { em: 'parede' },
      quantas: { min: 0, max: 2, porCasas: 12 },
      obrigatoria: false,
      padroes: ['rico', 'medio'],
      candidatos: [{ tipo: 'estanteDeLivros' }],
    },
    { id: 'lareira', papel: 'fogo', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 20 }, obrigatoria: false, padroes: ['rico'], candidatos: [{ tipo: 'lareira', epoca: 'medieval' }] },
    { id: 'piano', papel: 'enfeite', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 30 }, obrigatoria: false, padroes: ['rico'], candidatos: [{ tipo: 'piano' }] },
    { id: 'tapete', papel: 'enfeite', onde: { em: 'meio' }, quantas: { min: 0, max: 1, porCasas: 12 }, obrigatoria: false, padroes: ['rico', 'medio'], candidatos: [{ tipo: 'tapete' }] },
    { id: 'vaso', papel: 'enfeite', onde: { em: 'canto' }, quantas: { min: 0, max: 2, porCasas: 16 }, obrigatoria: false, padroes: ['rico', 'medio'], candidatos: [{ tipo: 'vaso' }] },
  ],
}

export const COZINHA: ModeloDeInterior = {
  id: 'cozinha',
  nome: 'Cozinha',
  epoca: 'ambas',
  principal: 'fogao',
  pecas: [
    {
      id: 'fogao',
      papel: 'fogo',
      onde: { em: 'parede' },
      quantas: { min: 1, max: 1 },
      obrigatoria: true,
      candidatos: [{ tipo: 'fogao' }, { tipo: 'fornoDePao', epoca: 'medieval', padroes: ['rico'] }, { tipo: 'salamandra', padroes: ['pobre'] }],
    },
    {
      id: 'bancada',
      papel: 'bancada',
      onde: { em: 'parede' },
      quantas: { min: 1, max: 3, porCasas: 10 },
      obrigatoria: true,
      candidatos: [{ tipo: 'armario', padroes: ['rico', 'medio'] }, { tipo: 'aparador', padroes: ['rico', 'medio'] }, { tipo: 'mesaDeCorte', padroes: ['pobre'] }],
    },
    { id: 'pia', papel: 'bancada', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 9 }, obrigatoria: false, padroes: ['rico', 'medio'], candidatos: [{ tipo: 'pia' }] },
    {
      id: 'mesa',
      papel: 'mesaComCadeiras',
      onde: { em: 'meio' },
      quantas: { min: 1, max: 2, porCasas: 24 },
      obrigatoria: false,
      candidatos: [{ tipo: 'mesa', padroes: ['rico', 'medio'] }, { tipo: 'mesaQuadrada', padroes: ['medio'] }, { tipo: 'mesaDeCaixote', padroes: ['pobre'] }],
      cadeiras: {
        candidatos: [{ tipo: 'cadeira', padroes: ['rico', 'medio'] }, { tipo: 'banqueta', padroes: ['medio'] }, { tipo: 'cadeiraRemendada', padroes: ['pobre'] }],
        min: 2,
        max: 4,
      },
    },
    {
      id: 'barril',
      papel: 'guarda',
      onde: { em: 'canto' },
      quantas: { min: 0, max: 2, porCasas: 12 },
      obrigatoria: false,
      candidatos: [{ tipo: 'barril' }, { tipo: 'sacosDeGrao', epoca: 'medieval' }],
    },
    { id: 'potes', papel: 'estante', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 14 }, obrigatoria: false, candidatos: [{ tipo: 'prateleiraDePotes' }] },
  ],
}

export const BANHEIRO: ModeloDeInterior = {
  id: 'banheiro',
  nome: 'Banheiro',
  epoca: 'ambas',
  principal: 'privada',
  pecas: [
    {
      id: 'privada',
      papel: 'banheiro',
      onde: { em: 'parede', porta: 'longe' },
      quantas: { min: 1, max: 1 },
      obrigatoria: true,
      candidatos: [{ tipo: 'privada', epoca: 'medieval' }, { tipo: 'vasoSanitarioModerno', epoca: 'moderno' }],
    },
    {
      id: 'banho',
      papel: 'banheiro',
      onde: { em: 'parede' },
      quantas: { min: 0, max: 1, porCasas: 5 },
      obrigatoria: false,
      candidatos: [
        { tipo: 'banheira', epoca: 'medieval', padroes: ['rico', 'medio'] },
        { tipo: 'tinaDeMadeira', epoca: 'medieval', padroes: ['pobre'] },
        { tipo: 'banheiraModerna', epoca: 'moderno' },
      ],
    },
    {
      id: 'pia',
      papel: 'banheiro',
      onde: { em: 'parede' },
      quantas: { min: 0, max: 1, porCasas: 4 },
      obrigatoria: false,
      candidatos: [{ tipo: 'pia', epoca: 'medieval' }, { tipo: 'gabineteDeBanheiro', epoca: 'moderno' }],
    },
    {
      id: 'armario',
      papel: 'armario',
      onde: { em: 'parede' },
      quantas: { min: 0, max: 1, porCasas: 9 },
      obrigatoria: false,
      padroes: ['rico', 'medio'],
      candidatos: [{ tipo: 'armarioDeBanheiro' }, { tipo: 'prateleiraDeToalhas' }],
    },
    { id: 'tapete', papel: 'enfeite', onde: { em: 'meio' }, quantas: { min: 0, max: 1, porCasas: 6 }, obrigatoria: false, padroes: ['rico', 'medio'], candidatos: [{ tipo: 'tapeteDeBanheiro' }] },
  ],
}
