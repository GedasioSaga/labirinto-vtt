import type { ModeloDeInterior } from '../modelos'
import { VARIANTES_DO_QUARTO } from './variantes/quarto'
import { VARIANTES_DA_SALA } from './variantes/salaDeEstar'
import { VARIANTES_DA_COZINHA } from './variantes/cozinha'
import { VARIANTES_DO_BANHEIRO } from './variantes/banheiro'

/*
 * OS MODELOS DA CASA (I2): Quarto, Sala de estar, Cozinha e Banheiro, com o catálogo de 17/12/2026. A época do
 * candidato ausente vale `ambas`; o padrão ausente, os três. Os modernos completos chegam com o lote M4 (parte 3).
 */

export const QUARTO: ModeloDeInterior = {
  id: 'quarto',
  nome: 'Quarto',
  epoca: 'ambas',
  principal: 'cama',
  variantes: VARIANTES_DO_QUARTO,
  // A arrumação das referências (`arrumacaoQuarto.ts`, 20/12/2026): a da época e da riqueza.
  arrumacaoDoQuarto: ['catreNoCanto', 'dossel', 'ferroPobre', 'casalComCriados'],
  pecas: [
    // A cama é uma só, e a sala grande não a repete (volta 3 do conselho, 18/12/2026: o rico saía com duas camas de
    // casal, e na sala grande uma em cada zona). O Quarto na sala grande fica compacto; camas em fila são do Dormitório.
    {
      id: 'cama',
      papel: 'cama',
      onde: { em: 'parede', porta: 'longe' },
      quantas: { min: 1, max: 1 },
      obrigatoria: true,
      repetivel: false,
      candidatos: [
        { tipo: 'catre', padroes: ['medio'] },
        { tipo: 'camaDeCasal', padroes: ['rico'] },
        { tipo: 'camaDeDossel', epoca: 'medieval', padroes: ['rico'] },
        { tipo: 'camaDeTrapos', padroes: ['pobre'] },
        { tipo: 'camaDeCaixotes', padroes: ['pobre'] },
      ],
    },
    // A segunda cama de solteiro (os irmãos), só no médio e no pobre, a partir de 18 casas: noutra parede (`arranjo.ts`).
    {
      id: 'segundaCama',
      papel: 'cama',
      onde: { em: 'parede' },
      quantas: { min: 0, max: 1, porCasas: 18 },
      obrigatoria: false,
      repetivel: false,
      padroes: ['medio', 'pobre'],
      candidatos: [{ tipo: 'catre', padroes: ['medio'] }, { tipo: 'camaDeTrapos', padroes: ['pobre'] }, { tipo: 'camaDeCaixotes', padroes: ['pobre'] }],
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
    // O tapete embaixo do pé da cama (P4 da parte 5, 18/12/2026; antes, no meio do chão, longe de tudo).
    { id: 'tapete', papel: 'enfeite', onde: { em: 'sob', de: 'cama' }, quantas: { min: 0, max: 1, porCasas: 16 }, obrigatoria: false, padroes: ['rico', 'medio'], candidatos: [{ tipo: 'tapete' }] },
    { id: 'vaso', papel: 'enfeite', onde: { em: 'canto' }, quantas: { min: 0, max: 1, porCasas: 20 }, obrigatoria: false, padroes: ['rico'], candidatos: [{ tipo: 'vaso' }] },
    // P5.1 (18/12/2026): o Quarto de base ficava com 17% de casas com móvel na sala ideal (a 1ª folha das plantas, o
    // quarto de 7x6 com uma cama só). As peças de apoio encostadas: o aparador (a cômoda) no médio e no rico; o cesto,
    // o barril de água e a banqueta no pobre.
    { id: 'aparador', papel: 'armario', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 15 }, obrigatoria: false, padroes: ['rico', 'medio'], candidatos: [{ tipo: 'aparador' }] },
    { id: 'cesto', papel: 'guarda', onde: { em: 'canto' }, quantas: { min: 0, max: 1, porCasas: 12 }, obrigatoria: false, padroes: ['pobre'], candidatos: [{ tipo: 'cestoDeVime' }] },
    { id: 'barril', papel: 'guarda', onde: { em: 'canto' }, quantas: { min: 0, max: 1, porCasas: 15 }, obrigatoria: false, padroes: ['pobre'], candidatos: [{ tipo: 'barril' }] },
    { id: 'banqueta', papel: 'assento', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 15 }, obrigatoria: false, padroes: ['pobre'], candidatos: [{ tipo: 'banqueta' }] },
  ],
}

export const SALA_DE_ESTAR: ModeloDeInterior = {
  id: 'salaDeEstar',
  nome: 'Sala de estar',
  epoca: 'ambas',
  principal: 'assento',
  variantes: VARIANTES_DA_SALA,
  // Na sala retangular, a arrumação das referências da época e da riqueza (`arrumacaoSala.ts`).
  arrumacaoDaSala: ['fogoPobre', 'solar', 'modernaPobre', 'conversa'],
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
    // A revisão da folha (I2): as poltronas ladeiam o sofá, na mesma parede, em vez de se espalharem pelas paredes;
    // a mesinha e o tapete ficam na frente dele. É o canto de sentar de uma sala, e o meio da sala fica livre.
    { id: 'poltronaDireita', papel: 'assento', onde: { em: 'junto', de: 'assento', lado: 'leste' }, quantas: { min: 0, max: 1, porCasas: 10 }, obrigatoria: false, padroes: ['rico', 'medio'], candidatos: [{ tipo: 'poltrona' }] },
    { id: 'poltronaEsquerda', papel: 'assento', onde: { em: 'junto', de: 'assento', lado: 'oeste' }, quantas: { min: 0, max: 1, porCasas: 16 }, obrigatoria: false, padroes: ['rico', 'medio'], candidatos: [{ tipo: 'poltrona' }] },
    {
      id: 'mesa',
      papel: 'mesaComCadeiras',
      onde: { em: 'junto', de: 'assento', lado: 'sul' },
      quantas: { min: 0, max: 1, porCasas: 12 },
      obrigatoria: false,
      // Sem a mesa redonda: ela tem 1,25 casa e o arranjo a encosta no lado de lá do bloco de 2x2, longe do sofá.
      candidatos: [{ tipo: 'mesaQuadrada', padroes: ['rico', 'medio'] }, { tipo: 'mesaDeCaixote', padroes: ['pobre'] }],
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
    // A lareira dá a cara de sala à casa de padrão médio também (antes, só a rica), e vale no moderno (a sala vitoriana).
    { id: 'lareira', papel: 'fogo', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 20 }, obrigatoria: false, padroes: ['rico', 'medio'], candidatos: [{ tipo: 'lareira' }] },
    { id: 'piano', papel: 'enfeite', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 30 }, obrigatoria: false, padroes: ['rico'], candidatos: [{ tipo: 'piano' }] },
    // O tapete só a partir de 20 casas (na sala pequena ele cobria o chão todo) e, no pobre, a esteira de palha. Fica
    // embaixo do sofá e da mesinha (P4 da parte 5, 18/12/2026; antes, na frente do sofá, sem nada em cima).
    {
      id: 'tapete',
      papel: 'enfeite',
      onde: { em: 'sob', de: 'assento' },
      quantas: { min: 0, max: 1, porCasas: 20 },
      obrigatoria: false,
      candidatos: [{ tipo: 'tapete', padroes: ['rico', 'medio'] }, { tipo: 'esteiraDePalha', padroes: ['pobre'] }],
    },
    { id: 'vaso', papel: 'enfeite', onde: { em: 'canto' }, quantas: { min: 0, max: 2, porCasas: 16 }, obrigatoria: false, padroes: ['rico', 'medio'], candidatos: [{ tipo: 'vaso' }] },
    // P5.1 (18/12/2026): a Sala de base ficava com 17% de casas com móvel na sala ideal (a 1ª folha das plantas, a
    // sala de 9x8 com 2 blocos). As peças de apoio encostadas: o aparador e o baú no médio e no rico; o 2º banco, o
    // cesto e o barril (a caixa no moderno) no pobre.
    { id: 'aparador', papel: 'armario', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 12 }, obrigatoria: false, padroes: ['rico', 'medio'], candidatos: [{ tipo: 'aparador' }] },
    { id: 'bau', papel: 'guarda', onde: { em: 'canto' }, quantas: { min: 0, max: 1, porCasas: 15 }, obrigatoria: false, candidatos: [{ tipo: 'bau', padroes: ['rico', 'medio'] }, { tipo: 'cestoDeVime', padroes: ['pobre'] }] },
    { id: 'banco', papel: 'assento', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 15 }, obrigatoria: false, padroes: ['pobre'], candidatos: [{ tipo: 'bancoCorrido' }] },
    { id: 'barril', papel: 'guarda', onde: { em: 'canto' }, quantas: { min: 0, max: 1, porCasas: 12 }, obrigatoria: false, padroes: ['pobre'], candidatos: [{ tipo: 'barril', epoca: 'medieval' }, { tipo: 'caixa', epoca: 'moderno' }] },
  ],
}

export const COZINHA: ModeloDeInterior = {
  id: 'cozinha',
  nome: 'Cozinha',
  epoca: 'ambas',
  principal: 'fogao',
  variantes: VARIANTES_DA_COZINHA,
  // A arrumação das referências (`arrumacaoCozinha.ts`, 20/12/2026): a da época e da riqueza.
  arrumacaoDaCozinha: ['fogoDeCanto', 'lareiraEMesa', 'fogoLargo', 'bancadaEmLinha'],
  pecas: [
    {
      id: 'fogao',
      papel: 'fogo',
      onde: { em: 'parede' },
      quantas: { min: 1, max: 1 },
      obrigatoria: true,
      // O fogão e a salamandra são de ferro: na cozinha medieval o fogo é a lareira (24/12/2026).
      candidatos: [{ tipo: 'fogao', epoca: 'moderno' }, { tipo: 'lareira', epoca: 'medieval' }, { tipo: 'fornoDePao', epoca: 'medieval', padroes: ['rico'] }, { tipo: 'salamandra', epoca: 'moderno', padroes: ['pobre'] }],
    },
    // As bancadas e a pia numa linha só, a partir do fogão, dobrando o canto em L (P4 da parte 5, 18/12/2026; antes,
    // cada uma numa parede).
    {
      id: 'bancada',
      papel: 'bancada',
      onde: { em: 'junto', de: 'fogao', emLinha: true },
      quantas: { min: 1, max: 3, porCasas: 10 },
      obrigatoria: true,
      candidatos: [{ tipo: 'armario', padroes: ['rico', 'medio'] }, { tipo: 'aparador', padroes: ['rico', 'medio'] }, { tipo: 'mesaDeCorte', padroes: ['pobre'] }],
    },
    { id: 'pia', papel: 'bancada', onde: { em: 'junto', de: 'fogao', emLinha: true }, quantas: { min: 0, max: 1, porCasas: 9 }, obrigatoria: false, padroes: ['rico', 'medio'], candidatos: [{ tipo: 'pia' }] },
    {
      id: 'mesa',
      papel: 'mesaComCadeiras',
      onde: { em: 'meio' },
      // A segunda mesa só na cozinha grande (45 casas): na de 6x5 ela ia parar num canto, colada na parede.
      quantas: { min: 1, max: 2, porCasas: 45 },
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
  variantes: VARIANTES_DO_BANHEIRO,
  // A arrumação das referências (`arrumacaoBanheiro.ts`, banheiro.md §2); o coletivo só na B5.
  arrumacaoDoBanheiro: ['tinaELatrina', 'quartoDeBanho', 'moderno'],
  pecas: [
    {
      id: 'privada',
      papel: 'banheiro',
      onde: { em: 'parede', porta: 'longe' },
      quantas: { min: 1, max: 1 },
      obrigatoria: true,
      candidatos: [{ tipo: 'privada', epoca: 'medieval' }, { tipo: 'vasoSanitarioModerno', epoca: 'moderno' }],
    },
    // A banheira no canto longe da porta, encostada em duas paredes (P4 da parte 5, 18/12/2026).
    {
      id: 'banho',
      papel: 'banheiro',
      onde: { em: 'canto', porta: 'longe' },
      quantas: { min: 0, max: 1, porCasas: 5 },
      obrigatoria: false,
      candidatos: [
        { tipo: 'banheira', epoca: 'medieval', padroes: ['rico', 'medio'] },
        { tipo: 'tinaDeMadeira', epoca: 'medieval', padroes: ['pobre'] },
        { tipo: 'banheiraModerna', epoca: 'moderno' },
        { tipo: 'boxDeChuveiro', epoca: 'moderno', padroes: ['medio', 'pobre'] },
      ],
    },
    // A revisão da folha (I2): no medieval, o lavatório com jarro (a pia é a da cozinha).
    {
      id: 'pia',
      papel: 'banheiro',
      onde: { em: 'parede' },
      quantas: { min: 0, max: 1, porCasas: 4 },
      obrigatoria: false,
      candidatos: [{ tipo: 'lavatorioComJarro', epoca: 'medieval' }, { tipo: 'gabineteDeBanheiro', epoca: 'moderno' }],
    },
    {
      id: 'armario',
      papel: 'armario',
      onde: { em: 'parede' },
      quantas: { min: 0, max: 1, porCasas: 9 },
      obrigatoria: false,
      padroes: ['rico', 'medio'],
      candidatos: [{ tipo: 'prateleiraDeToalhas' }, { tipo: 'armarioDeBanheiro', epoca: 'moderno' }],
    },
    // O tapete na frente da banheira (antes ficava solto no meio do chão); sem banheira, não entra.
    { id: 'tapete', papel: 'enfeite', onde: { em: 'junto', de: 'banho', lado: 'sul' }, quantas: { min: 0, max: 1, porCasas: 6 }, obrigatoria: false, padroes: ['rico', 'medio'], candidatos: [{ tipo: 'tapeteDeBanheiro' }] },
    // O balde de encher a banheira, ao lado dela, no lado que o canto deixa livre; o biombo e o cesto de roupa enchem o
    // banheiro grande.
    { id: 'balde', papel: 'guarda', onde: { em: 'junto', de: 'banho', cadaLado: true }, quantas: { min: 0, max: 1, porCasas: 10 }, obrigatoria: false, candidatos: [{ tipo: 'balde', epoca: 'medieval' }] },
    { id: 'biombo', papel: 'armario', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 16 }, obrigatoria: false, padroes: ['rico', 'medio'], candidatos: [{ tipo: 'biombo', epoca: 'medieval' }] },
    {
      id: 'cesto',
      papel: 'guarda',
      onde: { em: 'canto' },
      quantas: { min: 0, max: 1, porCasas: 14 },
      obrigatoria: false,
      candidatos: [{ tipo: 'cestoDeVime', epoca: 'medieval' }, { tipo: 'cestoDeRoupa', epoca: 'moderno' }],
    },
  ],
}
