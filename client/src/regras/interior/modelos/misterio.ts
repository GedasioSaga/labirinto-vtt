import type { ModeloDeInterior } from '../modelos'
import { VARIANTES_DO_POSTO } from './variantes/postoDaGuarda'
import { VARIANTES_DA_CELA } from './variantes/cela'

/*
 * OS MODELOS DA LEI E DO MISTÉRIO (I2): Posto da guarda (Delegacia no moderno) e Cela, com o catálogo de 17/12/2026.
 * A delegacia moderna completa chega com o lote M1 (parte 3). A cela da delegacia mora na sub-sala (`subSala`).
 */

export const DELEGACIA: ModeloDeInterior = {
  id: 'delegacia',
  nome: 'Posto da guarda',
  nomeNoModerno: 'Delegacia',
  epoca: 'ambas',
  principal: 'mesa',
  variantes: VARIANTES_DO_POSTO,
  subSala: 'cela',
  pecas: [
    {
      id: 'mesa',
      papel: 'mesaComCadeiras',
      onde: { em: 'parede', porta: 'perto' },
      quantas: { min: 1, max: 1 },
      obrigatoria: true,
      candidatos: [{ tipo: 'mesaDoCarcereiro', epoca: 'medieval' }, { tipo: 'mesaComComputador', epoca: 'moderno' }],
      cadeiras: { candidatos: [{ tipo: 'cadeira', epoca: 'medieval' }, { tipo: 'cadeiraGiratoria', epoca: 'moderno' }], min: 1, max: 1 },
    },
    // A revisão da folha (I2): o posto estava vazio, com a cadeira do carcereiro sozinha no chão. Agora tem a mesa
    // dos guardas com banquetas no meio (o jogo de dados da ronda), a arma na parede, o baú e, no grande, a armadura.
    {
      id: 'mesaDosGuardas',
      papel: 'mesaComCadeiras',
      onde: { em: 'meio' },
      quantas: { min: 0, max: 1, porCasas: 18 },
      obrigatoria: false,
      candidatos: [{ tipo: 'mesa', padroes: ['rico', 'medio'] }, { tipo: 'mesaDeCaixote', padroes: ['pobre'] }],
      cadeiras: { candidatos: [{ tipo: 'banqueta' }], min: 2, max: 4 },
    },
    {
      id: 'armas',
      papel: 'armario',
      onde: { em: 'parede' },
      quantas: { min: 0, max: 1, porCasas: 10 },
      obrigatoria: false,
      candidatos: [{ tipo: 'suporteDeArmas', epoca: 'medieval' }, { tipo: 'armarioDeFerro', epoca: 'moderno' }],
    },
    {
      id: 'espera',
      papel: 'assento',
      onde: { em: 'parede' },
      quantas: { min: 0, max: 2, porCasas: 14 },
      obrigatoria: false,
      candidatos: [{ tipo: 'bancoCorrido' }, { tipo: 'bancoDePedra', epoca: 'medieval', padroes: ['pobre'] }],
    },
    { id: 'bau', papel: 'guarda', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 15 }, obrigatoria: false, candidatos: [{ tipo: 'bauDeFerro' }] },
    { id: 'armadura', papel: 'armario', onde: { em: 'canto' }, quantas: { min: 0, max: 1, porCasas: 24 }, obrigatoria: false, padroes: ['rico', 'medio'], candidatos: [{ tipo: 'manequimComArmadura', epoca: 'medieval' }] },
    { id: 'braseiro', papel: 'fogo', onde: { em: 'canto' }, quantas: { min: 0, max: 1, porCasas: 30 }, obrigatoria: false, candidatos: [{ tipo: 'braseiro', epoca: 'medieval' }] },
    { id: 'chaves', papel: 'enfeite', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 9 }, obrigatoria: false, candidatos: [{ tipo: 'quadroDeChaves' }] },
    { id: 'avisos', papel: 'enfeite', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 14 }, obrigatoria: false, candidatos: [{ tipo: 'quadroDeAvisos' }, { tipo: 'cartazDeProcurado' }] },
  ],
}

export const CELA: ModeloDeInterior = {
  id: 'cela',
  nome: 'Cela',
  epoca: 'ambas',
  principal: 'catre',
  variantes: VARIANTES_DA_CELA,
  pecas: [
    {
      id: 'catre',
      papel: 'cama',
      onde: { em: 'parede', porta: 'longe' },
      quantas: { min: 1, max: 2, porCasas: 12 },
      obrigatoria: true,
      // A cela é um dormitório de presos: os catres ficam lado a lado.
      emFila: true,
      candidatos: [{ tipo: 'catreDeFerro', padroes: ['rico', 'medio'] }, { tipo: 'catreDesarrumado', padroes: ['pobre'] }, { tipo: 'camaDeTrapos', padroes: ['pobre'] }],
    },
    { id: 'balde', papel: 'guarda', onde: { em: 'canto' }, quantas: { min: 1, max: 1 }, obrigatoria: false, candidatos: [{ tipo: 'baldeDeDejetos' }] },
    { id: 'corrente', papel: 'enfeite', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 6 }, obrigatoria: false, candidatos: [{ tipo: 'corrente', epoca: 'medieval' }] },
    { id: 'mesinha', papel: 'mesaComCadeiras', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 8 }, obrigatoria: false, candidatos: [{ tipo: 'mesinhaDeCela' }] },
  ],
}
