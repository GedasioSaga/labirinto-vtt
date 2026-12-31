/**
 * AS BASES NO CÉU (30/12/2026, pedido do dono: "crie objetos estruturas texturas e tal de bases no céu"): as fichas do que se ergue na
 * plataforma, do que a segura no ar, da água que cai e do que passa em volta, no molde de `dirigiveis.ts`. A plataforma em si é uma peça de
 * chão (`regras/ceu/`). A lista, com as medidas, está em `docs/planos/bases-no-ceu/LISTA.md`.
 */
import type { IdDaBaseNoCeu } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DA_BASE = { redonda: false, epoca: 'ambas', grupo: 'ceu' } as const
const REDONDA = { ...DA_BASE, redonda: true } as const
const DA_BASE_NO_CEU = ['base no céu', 'céu', 'plataforma', 'ilha flutuante', 'nuvem', 'steampunk'] as const
/** Um traço do meio para fora em cada ângulo, de `de` a `ate`. */
const raios = (quantos: number, de: number, ate: number) => Array.from({ length: quantos }, (_, i) => {
  const a = (i / quantos) * Math.PI * 2
  return linha(Math.cos(a) * de, Math.sin(a) * de, Math.cos(a) * ate, Math.sin(a) * ate)
})

export const FICHAS_DAS_BASES_NO_CEU: Readonly<Record<IdDaBaseNoCeu, MovelDaArteNova>> = {
  cupulaDeCobre: {
    ...REDONDA,
    barra: true,
    rotulo: 'Cúpula de cobre',
    artigo: 'uma cúpula de cobre',
    tamanho: { largura: 5, altura: 5 },
    alturaDaSombra: 1.6,
    palavras: ['cúpula', 'domo', 'abóbada', 'observatório', 'telhado redondo', 'lanternim', 'janelas acesas', ...DA_BASE_NO_CEU],
    versoes: [
      { id: 'media', nome: 'Média' }, { id: 'pequena', nome: 'Pequena', tamanho: { largura: 3, altura: 3 } },
      { id: 'grande', nome: 'Grande', tamanho: { largura: 9, altura: 9 } }, { id: 'gasta', nome: 'Gasta' },
    ],
    riscos: [anel(0, 0, 0.94, 0.94), anel(0, 0, 0.74, 0.74), anel(0, 0, 0.2, 0.2), ...raios(8, 0.2, 0.74)],
  },
  predioRedondo: {
    ...REDONDA,
    barra: true,
    rotulo: 'Prédio redondo',
    artigo: 'um prédio redondo',
    tamanho: { largura: 7, altura: 7 },
    alturaDaSombra: 1.6,
    palavras: ['prédio', 'palácio', 'casa', 'salão', 'terraço', 'janelas acesas', 'mansarda', 'torre', ...DA_BASE_NO_CEU],
    versoes: [{ id: 'baixo', nome: 'Com domo de vidro' }, { id: 'comTorre', nome: 'Com torre' }, { id: 'gasto', nome: 'Gasto' }],
    riscos: [anel(0, 0, 0.95, 0.95), anel(0, 0, 0.72, 0.72), anel(0, 0, 0.26, 0.26), ...raios(10, 0.5, 0.64)],
  },
  campanario: {
    ...DA_BASE,
    barra: true,
    rotulo: 'Campanário',
    artigo: 'um campanário',
    tamanho: { largura: 3, altura: 3 },
    alturaDaSombra: 1.6,
    palavras: ['sino', 'torre alta com sino', 'torre do sino', 'torre com sino', 'igreja', 'relógio', 'badalada', ...DA_BASE_NO_CEU],
    versoes: [{ id: 'comSino', nome: 'Com o sino à mostra' }, { id: 'coberta', nome: 'Coberto' }, { id: 'gasto', nome: 'Gasto' }],
    riscos: [linha(-0.9, -0.9, 0.9, -0.9, 0.9, 0.9, -0.9, 0.9, -0.9, -0.9), anel(0, 0, 0.36, 0.36), anel(0, 0, 0.12, 0.12), linha(-0.9, 0, -0.36, 0), linha(0.36, 0, 0.9, 0)],
  },
  balaoDeSustentacao: {
    ...DA_BASE,
    barra: true,
    rotulo: 'Balão de sustentação',
    artigo: 'um balão de sustentação',
    tamanho: { largura: 12, altura: 8 },
    alturaDaSombra: 1.6,
    palavras: ['balão enorme', 'balão gigante', 'segura a base', 'zepelim', 'gás', 'cabos', ...DA_BASE_NO_CEU],
    versoes: [{ id: 'comRede', nome: 'Com rede' }, { id: 'listrado', nome: 'Listrado' }, { id: 'remendado', nome: 'Remendado' }],
    riscos: [anel(0, 0, 0.92, 0.84), linha(-0.6, -0.62, -0.6, 0.62), linha(-0.2, -0.8, -0.2, 0.8), linha(0.2, -0.8, 0.2, 0.8), linha(0.6, -0.62, 0.6, 0.62), anel(0, 0, 0.1, 0.15)],
  },
  turbinaDeSustentacao: {
    ...REDONDA,
    rotulo: 'Turbina de sustentação',
    artigo: 'uma turbina de sustentação',
    tamanho: { largura: 3, altura: 3 },
    alturaDaSombra: 0.4,
    palavras: ['turbina', 'hélice', 'rotor', 'ventilador', 'segura a base', 'girar', ...DA_BASE_NO_CEU],
    versoes: [{ id: 'aberta', nome: 'Aberta' }, { id: 'comGrade', nome: 'Com grade' }, { id: 'avariada', nome: 'Avariada' }],
    riscos: [anel(0, 0, 0.94, 0.94), anel(0, 0, 0.76, 0.76), anel(0, 0, 0.16, 0.16), ...raios(6, 0.16, 0.7)],
  },
  escadaEmCaracol: {
    ...REDONDA,
    rotulo: 'Escada em caracol',
    artigo: 'uma escada em caracol',
    tamanho: { largura: 2, altura: 2 },
    alturaDaSombra: 0.5,
    palavras: ['escada caracol', 'escada', 'caracol', 'espiral', 'subir', 'descer', 'degraus', ...DA_BASE_NO_CEU],
    versoes: [{ id: 'deFerro', nome: 'De ferro' }, { id: 'comCorrimao', nome: 'Com dois corrimãos' }, { id: 'gasta', nome: 'Gasta' }],
    riscos: [anel(0, 0, 0.94, 0.94), anel(0, 0, 0.16, 0.16), ...raios(12, 0.16, 0.94)],
  },
  jardimSuspenso: {
    ...DA_BASE,
    barra: true,
    rotulo: 'Jardim suspenso',
    artigo: 'um jardim suspenso',
    tamanho: { largura: 4, altura: 2 },
    alturaDaSombra: 0.8,
    palavras: ['jardim', 'jardineira', 'canteiro', 'flores', 'plantas', 'correntes', 'floreira', ...DA_BASE_NO_CEU],
    versoes: [{ id: 'florido', nome: 'Florido' }, { id: 'verde', nome: 'Com arbustos' }, { id: 'seco', nome: 'Seco' }],
    riscos: [linha(-0.94, -0.84, 0.94, -0.84, 0.94, 0.84, -0.94, 0.84, -0.94, -0.84), anel(-0.5, -0.1, 0.24, 0.42), anel(0.04, 0.16, 0.24, 0.42), anel(0.54, -0.14, 0.24, 0.42)],
  },
  cascataDoCeu: {
    ...DA_BASE,
    rotulo: 'Cascata do céu',
    artigo: 'uma cascata do céu',
    tamanho: { largura: 2, altura: 6 },
    alturaDaSombra: 0,
    palavras: ['cascata', 'cascata de água', 'cachoeira', 'água', 'queda', 'água que brilha', 'água luminosa', 'bica', 'cachoeira de lava', 'lava', 'vulcão', ...DA_BASE_NO_CEU],
    versoes: [{ id: 'cortina', nome: 'Em cortina' }, { id: 'fios', nome: 'Em fios' }, { id: 'comCalha', nome: 'Com calha' }, { id: 'deLava', nome: 'De lava' }],
    riscos: [linha(-0.9, -0.92, 0.9, -0.92), linha(-0.6, -0.92, -0.62, 0.5), linha(-0.2, -0.92, -0.22, 0.86), linha(0.2, -0.92, 0.22, 0.66), linha(0.6, -0.92, 0.64, 0.8)],
  },
  nuvemSolta: {
    ...DA_BASE,
    rotulo: 'Nuvem que passa',
    artigo: 'uma nuvem que passa',
    tamanho: { largura: 6, altura: 3 },
    alturaDaSombra: 0,
    palavras: ['nuvem', 'nuvem solta', 'névoa', 'neblina', 'tempestade', 'vento', ...DA_BASE_NO_CEU],
    versoes: [{ id: 'branca', nome: 'Branca' }, { id: 'daNoite', nome: 'Da noite' }, { id: 'carregada', nome: 'Carregada' }, { id: 'rente', nome: 'Rente' }],
    riscos: [linha(-0.9, 0.44, -0.94, 0.1, -0.66, -0.14, -0.5, -0.56, -0.06, -0.72, 0.3, -0.4, 0.66, -0.36, 0.92, 0.06, 0.86, 0.44, -0.9, 0.44)],
  },
  passarosLonge: {
    ...DA_BASE,
    rotulo: 'Pássaros longe',
    artigo: 'pássaros ao longe',
    tamanho: { largura: 4, altura: 3 },
    alturaDaSombra: 0,
    palavras: ['pássaro', 'pássaros', 'aves', 'gaivota', 'bando', 'revoada', 'voar', ...DA_BASE_NO_CEU],
    versoes: [{ id: 'gaivotas', nome: 'Gaivotas' }, { id: 'escuros', nome: 'Escuros' }, { id: 'revoada', nome: 'Revoada' }],
    riscos: [linha(-0.8, -0.3, -0.5, -0.5, -0.4, -0.2, -0.3, -0.5, 0, -0.3), linha(0.1, 0.1, 0.36, -0.1, 0.46, 0.2, 0.56, -0.1, 0.82, 0.1), linha(-0.4, 0.6, -0.2, 0.44, -0.1, 0.7, 0, 0.44, 0.2, 0.6)],
  },
}
