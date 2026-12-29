import type { ModeloDeInterior } from '../modelos'
import { VARIANTES_DA_TAVERNA } from './variantes/taverna'
import { VARIANTES_DA_LOJA } from './variantes/loja'
import { VARIANTES_DO_DEPOSITO } from './variantes/deposito'

/*
 * OS MODELOS DO COMÉRCIO (I2): Taverna (Bar no moderno), Loja e Depósito, com o catálogo de 17/12/2026. As peças da loja e
 * da lanchonete modernas (lote M2, 28/12/2026) entram nas variantes. A Loja e as variantes dela têm assento desde 18/12 (o
 * lojista atrás do balcão; a espera perto da porta nas variantes médias e ricas): a gente de fundo senta na loja.
 */

export const TAVERNA: ModeloDeInterior = {
  id: 'taverna',
  nome: 'Taverna',
  nomeNoModerno: 'Bar',
  epoca: 'ambas',
  principal: 'balcao',
  variantes: VARIANTES_DA_TAVERNA,
  // No salão medieval de 7x9 para cima, uma das 4 arrumações das referências (`arrumacaoTaverna.ts`).
  arrumacao: ['balcao', 'fileiras', 'fogoCentral', 'reservados'],
  pecas: [
    {
      id: 'balcao',
      papel: 'balcao',
      onde: { em: 'parede', porta: 'longe' },
      quantas: { min: 1, max: 1 },
      obrigatoria: true,
      // Em ordem: na taverna medieval, o balcão de taverna; o de loja só se ele não couber.
      ordem: true,
      candidatos: [{ tipo: 'balcaoDeTaverna', epoca: 'medieval' }, { tipo: 'balcao' }],
    },
    {
      id: 'barris',
      papel: 'guarda',
      onde: { em: 'junto', de: 'balcao', lado: 'norte' },
      quantas: { min: 0, max: 3, porCasas: 15 },
      obrigatoria: false,
      candidatos: [{ tipo: 'barril' }],
    },
    {
      id: 'mesas',
      papel: 'mesaComCadeiras',
      onde: { em: 'meio' },
      quantas: { min: 1, max: 6, porCasas: 14 },
      obrigatoria: false,
      candidatos: [
        { tipo: 'mesa', padroes: ['rico', 'medio'] },
        { tipo: 'mesaRedonda', padroes: ['rico', 'medio'] },
        { tipo: 'mesaQuadrada', padroes: ['medio'] },
        { tipo: 'mesaDeCaixote', padroes: ['pobre'] },
      ],
      cadeiras: {
        candidatos: [
          { tipo: 'cadeira', padroes: ['medio'] },
          { tipo: 'cadeiraDeEspaldarAlto', epoca: 'medieval', padroes: ['rico'] },
          { tipo: 'cadeira', epoca: 'moderno', padroes: ['rico'] },
          { tipo: 'banqueta', padroes: ['medio', 'pobre'] },
          { tipo: 'cadeiraRemendada', padroes: ['pobre'] },
        ],
        min: 2,
        max: 4,
      },
    },
    { id: 'lareira', papel: 'fogo', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 30 }, obrigatoria: false, candidatos: [{ tipo: 'lareira' }] },
    { id: 'jogo', papel: 'mesaComCadeiras', onde: { em: 'meio' }, quantas: { min: 0, max: 1, porCasas: 60 }, obrigatoria: false, padroes: ['rico', 'medio'], candidatos: [{ tipo: 'mesaDeJogo' }] },
  ],
}

export const LOJA: ModeloDeInterior = {
  id: 'loja',
  nome: 'Loja',
  epoca: 'ambas',
  principal: 'balcao',
  variantes: VARIANTES_DA_LOJA,
  // A arrumação das referências (20/12/2026, `arrumacaoLoja.ts`, loja.md §2): a da época e da riqueza.
  arrumacaoDaLoja: ['janela', 'armazem', 'rica', 'autosservico'],
  pecas: [
    { id: 'balcao', papel: 'balcao', onde: { em: 'parede', porta: 'perto' }, quantas: { min: 1, max: 1 }, obrigatoria: true, candidatos: [{ tipo: 'balcao' }] },
    // O lojista senta atrás do balcão, no corredor de quem atende (sem corredor, ao lado dele, na mesma parede), e olha
    // para ele (`regras/vida/assentos.ts`, a mesa a até 1,5 casa). Volta 1 do conselho da V2 (18/12/2026): a loja pronta
    // não tinha assento nenhum e o Senta dizia "0 lugares".
    {
      id: 'lojista',
      papel: 'assento',
      onde: { em: 'junto', de: 'balcao', lado: 'norte', senaoAoLado: true },
      quantas: { min: 1, max: 1 },
      obrigatoria: true,
      candidatos: [{ tipo: 'banqueta', epoca: 'medieval' }, { tipo: 'cadeiraGiratoria', epoca: 'moderno' }],
    },
    {
      id: 'prateleiras',
      papel: 'estante',
      onde: { em: 'parede' },
      quantas: { min: 1, max: 6, porCasas: 7 },
      obrigatoria: false,
      candidatos: [{ tipo: 'prateleiraDeDeposito' }, { tipo: 'prateleiraDePotes', epoca: 'medieval' }, { tipo: 'estanteDePocoes', epoca: 'medieval', padroes: ['rico'] }],
    },
    {
      id: 'caixas',
      papel: 'guarda',
      onde: { em: 'canto' },
      quantas: { min: 0, max: 3, porCasas: 10 },
      obrigatoria: false,
      candidatos: [{ tipo: 'bau', epoca: 'medieval', padroes: ['rico', 'medio'] }, { tipo: 'caixa' }, { tipo: 'caixoteDePeixe', padroes: ['pobre'] }],
    },
    { id: 'barril', papel: 'guarda', onde: { em: 'parede' }, quantas: { min: 0, max: 2, porCasas: 14 }, obrigatoria: false, candidatos: [{ tipo: 'barril', epoca: 'medieval' }, { tipo: 'sacosDeGrao', epoca: 'medieval' }, { tipo: 'pilhaDeCaixas', epoca: 'moderno' }] },
    { id: 'cofre', papel: 'guarda', onde: { em: 'canto', porta: 'longe' }, quantas: { min: 0, max: 1, porCasas: 20 }, obrigatoria: false, padroes: ['rico'], candidatos: [{ tipo: 'cofre' }] },
  ],
}

export const DEPOSITO: ModeloDeInterior = {
  id: 'deposito',
  nome: 'Depósito',
  epoca: 'ambas',
  principal: 'prateleira',
  variantes: VARIANTES_DO_DEPOSITO,
  pecas: [
    {
      id: 'prateleira',
      papel: 'estante',
      onde: { em: 'parede' },
      quantas: { min: 1, max: 6, porCasas: 7 },
      obrigatoria: true,
      candidatos: [{ tipo: 'prateleiraDeDeposito' }],
    },
    // Os barris antes dos caixotes (revisão da folha, I2): os caixotes de parede tomavam os cantos e o barril nunca
    // entrava; o depósito era só prateleira e caixote.
    { id: 'barris', papel: 'guarda', onde: { em: 'canto' }, quantas: { min: 0, max: 4, porCasas: 8 }, obrigatoria: false, candidatos: [{ tipo: 'barril' }] },
    {
      id: 'caixotes',
      papel: 'guarda',
      onde: { em: 'parede' },
      quantas: { min: 1, max: 6, porCasas: 6 },
      obrigatoria: false,
      candidatos: [{ tipo: 'caixa' }, { tipo: 'pilhaDeCaixas', padroes: ['rico', 'medio'] }],
    },
    { id: 'sacos', papel: 'guarda', onde: { em: 'parede' }, quantas: { min: 0, max: 3, porCasas: 10 }, obrigatoria: false, candidatos: [{ tipo: 'sacosDeGrao', epoca: 'medieval' }, { tipo: 'caixa', epoca: 'moderno' }] },
  ],
}
