/**
 * O FROSTPUNK (31/12/2026, pedido do dono: "vamos trabalhar nos outros punks"): as fichas das treze peças novas, no molde de `dieselpunk.ts`. O que já
 * existia ganhou versão gelada (`../versoes.ts` e as fichas de `basePorFora.ts`, `transporte.ts`, `dieselpunk.ts` e `dirigiveis.ts`) ou só aparece
 * também no grupo (`TAMBEM_NO_GRUPO`). A lista, com as medidas, está em `docs/planos/frostpunk/LISTA.md`.
 *
 * DECISÃO DO CLAUDE (31/12/2026): o tubo gigante passa por cima de quem anda e não barra; a casa de lata é um objeto fechado, e a que se mobilia por
 * dentro é a Sala com neve no telhado; o autômato é só objeto, e o trenó a vapor anda como veículo.
 */
import type { IdDoFrostpunk } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DO_FROST = { redonda: false, epoca: 'moderno', grupo: 'frostpunk' } as const
const PESADA = { ...DO_FROST, barra: true } as const
const DO_TEMA = ['frostpunk', 'gelo', 'neve', 'inverno', 'vapor'] as const
/** A moldura da pegada, `x` e `y` em frações da meia medida. */
const moldura = (x: number, y = x) => linha(-x, -y, x, -y, x, y, -x, y, -x, -y)

export const FICHAS_DO_FROSTPUNK: Readonly<Record<IdDoFrostpunk, MovelDaArteNova>> = {
  geradorCentral: {
    ...PESADA,
    redonda: true,
    rotulo: 'Gerador central',
    artigo: 'um gerador central',
    tamanho: { largura: 10, altura: 10 },
    alturaDaSombra: 4,
    palavras: ['gerador', 'calor', 'fornalha', 'torre', 'caldeira', 'coração da cidade', 'derrete', ...DO_TEMA],
    versoes: [
      { id: 'medio', nome: 'Médio' }, { id: 'baixo', nome: 'Baixo', tamanho: { largura: 8, altura: 8 } }, { id: 'alto', nome: 'Alto', tamanho: { largura: 12, altura: 12 } },
      { id: 'congelado', nome: 'Apagado e congelado', semLuz: true }, { id: 'destruido', nome: 'Destruído', semLuz: true },
    ],
    riscos: [anel(0, 0, 0.95, 0.95), anel(0, 0, 0.76, 0.76), anel(0, 0, 0.5, 0.5), anel(0, 0, 0.22, 0.22)],
  },
  torreDeCalor: {
    ...PESADA,
    redonda: true,
    rotulo: 'Torre de calor',
    artigo: 'uma torre de calor',
    tamanho: { largura: 3, altura: 3 },
    alturaDaSombra: 1.6,
    palavras: ['aquecedor', 'calor', 'braseiro', 'radiador', 'derrete', ...DO_TEMA],
    versoes: [{ id: 'nova', nome: 'Nova' }, { id: 'gasta', nome: 'Gasta' }, { id: 'congelada', nome: 'Apagada e congelada', semLuz: true }],
    riscos: [anel(0, 0, 0.9, 0.9), anel(0, 0, 0.48, 0.48), linha(-0.34, 0, 0.34, 0), linha(0, -0.34, 0, 0.34)],
  },
  siloComFaixa: {
    ...PESADA,
    redonda: true,
    rotulo: 'Silo com faixa',
    artigo: 'um silo com faixa',
    tamanho: { largura: 4.4, altura: 4.4 },
    alturaDaSombra: 3,
    palavras: ['silo', 'tanque', 'depósito', 'carvão', 'faixa', ...DO_TEMA],
    versoes: [{ id: 'novo', nome: 'Novo' }, { id: 'gasto', nome: 'Gasto' }, { id: 'congelado', nome: 'Congelado' }, { id: 'estourado', nome: 'Estourado' }],
    riscos: [anel(0, 0, 0.88, 0.88), anel(0, 0, 0.62, 0.62), anel(0, 0, 0.16, 0.16)],
  },
  tuboGigante: {
    ...DO_FROST,
    rotulo: 'Tubo gigante',
    artigo: 'um tubo gigante',
    tamanho: { largura: 10, altura: 2.4 },
    alturaDaSombra: 1.4,
    palavras: ['tubo', 'cano gigante', 'tubulação', 'duto', 'passagem por baixo', ...DO_TEMA],
    versoes: [{ id: 'inteiro', nome: 'Inteiro' }, { id: 'comGelo', nome: 'Com gelo' }, { id: 'vazando', nome: 'Vazando vapor' }, { id: 'rompido', nome: 'Rompido' }],
    riscos: [moldura(0.98, 0.76), linha(-0.98, 0, 0.98, 0), linha(-0.5, -0.8, -0.5, 0.8), linha(0.5, -0.8, 0.5, 0.8)],
  },
  portaoDeEngrenagem: {
    ...PESADA,
    rotulo: 'Portão de engrenagem',
    artigo: 'um portão de engrenagem',
    tamanho: { largura: 6, altura: 2.4 },
    alturaDaSombra: 2,
    palavras: ['portão', 'engrenagem', 'muralha', 'entrada', 'porta de aço', ...DO_TEMA],
    versoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'aberto', nome: 'Aberto' }, { id: 'congelado', nome: 'Congelado' }, { id: 'arrombado', nome: 'Arrombado' }],
    riscos: [linha(-0.98, -0.92, -0.5, -0.92, -0.5, 0.92, -0.98, 0.92, -0.98, -0.92), linha(0.5, -0.92, 0.98, -0.92, 0.98, 0.92, 0.5, 0.92, 0.5, -0.92), linha(-0.5, -0.2, 0.5, -0.2, 0.5, 0.2, -0.5, 0.2)],
  },
  postoDeCarvao: {
    ...PESADA,
    rotulo: 'Posto de carvão',
    artigo: 'um posto de carvão',
    tamanho: { largura: 4, altura: 3 },
    alturaDaSombra: 0.8,
    palavras: ['carvão', 'monte de carvão', 'mina', 'calha', 'combustível', ...DO_TEMA],
    versoes: [{ id: 'cheio', nome: 'Cheio' }, { id: 'vazio', nome: 'Quase vazio' }, { id: 'soterrado', nome: 'Soterrado de neve' }],
    riscos: [linha(-0.95, 0.9, -0.95, -0.94, 0.7, -0.94), anel(-0.24, 0.05, 0.56, 0.6), linha(0.4, -0.6, 0.9, -0.3, 0.8, 0.1, 0.36, -0.1)],
  },
  serrariaAVapor: {
    ...PESADA,
    rotulo: 'Serraria a vapor',
    artigo: 'uma serraria a vapor',
    tamanho: { largura: 5, altura: 3 },
    alturaDaSombra: 1,
    palavras: ['serraria', 'serra', 'madeira', 'tronco', 'tábua', 'marcenaria', ...DO_TEMA],
    versoes: [{ id: 'serrando', nome: 'Serrando' }, { id: 'gasta', nome: 'Gasta, serrando' }, { id: 'congelada', nome: 'Parada e congelada' }],
    riscos: [moldura(0.96, 0.94), anel(0.13, -0.14, 0.2, 0.34), linha(-0.44, 0.2, 0.54, 0.2, 0.54, 0.48, -0.44, 0.48, -0.44, 0.2)],
  },
  trenoAVapor: {
    ...PESADA,
    rotulo: 'Trenó a vapor',
    artigo: 'um trenó a vapor',
    tamanho: { largura: 4, altura: 2 },
    alturaDaSombra: 0.8,
    palavras: ['trenó', 'veículo de neve', 'esqui', 'lagarta', 'expedição', ...DO_TEMA],
    versoes: [{ id: 'novo', nome: 'Novo' }, { id: 'gasto', nome: 'Gasto' }, { id: 'congelado', nome: 'Congelado' }],
    riscos: [linha(-0.88, -0.5, 0.6, -0.5, 0.8, -0.28, 0.8, 0.28, 0.6, 0.5, -0.88, 0.5, -0.88, -0.5), linha(0.2, -0.76, 0.92, -0.76), linha(0.2, 0.76, 0.92, 0.76), anel(0.52, 0, 0.1, 0.2)],
  },
  casaDeLata: {
    ...PESADA,
    rotulo: 'Casa de lata',
    artigo: 'uma casa de lata',
    tamanho: { largura: 4, altura: 4 },
    alturaDaSombra: 1.4,
    palavras: ['casa', 'barraco', 'abrigo', 'cabana', 'moradia', 'zinco', ...DO_TEMA],
    versoes: [{ id: 'nova', nome: 'Nova' }, { id: 'gasta', nome: 'Gasta' }, { id: 'soterrada', nome: 'Meio soterrada' }, { id: 'destruida', nome: 'Destruída', semLuz: true }],
    riscos: [linha(-0.84, -0.8, 0.84, -0.8, 0.84, 0.52, -0.84, 0.52, -0.84, -0.8), linha(-0.84, -0.08, 0.84, -0.08), linha(0.04, 0.52, 0.04, 0.74, 0.66, 0.74, 0.66, 0.52)],
  },
  panelaoDoRefeitorio: {
    ...PESADA,
    rotulo: 'Panelão do refeitório',
    artigo: 'um panelão do refeitório',
    tamanho: { largura: 3, altura: 1.8 },
    alturaDaSombra: 0.8,
    palavras: ['panela', 'caldeirão', 'sopa', 'cozinha', 'refeitório', 'comida', ...DO_TEMA],
    versoes: [{ id: 'cheio', nome: 'Com sopa' }, { id: 'vazio', nome: 'Vazio', semLuz: true }, { id: 'congelado', nome: 'Congelado', semLuz: true }],
    riscos: [moldura(0.92, 0.86), anel(-0.1, 0, 0.42, 0.72), linha(0.6, -0.86, 0.6, 0.86)],
  },
  sinoDeTurno: {
    ...DO_FROST,
    rotulo: 'Sino de turno',
    artigo: 'um sino de turno',
    tamanho: { largura: 2, altura: 1.4 },
    alturaDaSombra: 1,
    palavras: ['sino', 'turno', 'aviso', 'alarme', 'chamada', ...DO_TEMA],
    versoes: [{ id: 'tocando', nome: 'Tocando' }, { id: 'gasto', nome: 'Gasto, tocando' }, { id: 'congelado', nome: 'Congelado' }],
    riscos: [linha(-0.8, -0.8, -0.8, 0.8), linha(0.8, -0.8, 0.8, 0.8), linha(-0.92, 0, 0.92, 0), anel(0, 0, 0.42, 0.6)],
  },
  geloPendurado: {
    ...DO_FROST,
    rotulo: 'Gelo pendurado',
    artigo: 'um gelo pendurado',
    tamanho: { largura: 3, altura: 0.7 },
    alturaDaSombra: 0.4,
    palavras: ['pingente', 'estalactite de gelo', 'beiral', 'parede', 'gelo azul', ...DO_TEMA],
    versoes: [{ id: 'naBeirada', nome: 'Na beirada' }, { id: 'naParede', nome: 'Na parede' }, { id: 'grosso', nome: 'Grosso' }, { id: 'quebrado', nome: 'Quebrado' }],
    riscos: [linha(-0.98, -0.8, 0.98, -0.8), linha(-0.9, -0.7, -0.8, 0.4, -0.7, -0.7), linha(-0.4, -0.7, -0.3, 0.7, -0.2, -0.7), linha(0.1, -0.7, 0.2, 0.3, 0.3, -0.7), linha(0.6, -0.7, 0.7, 0.8, 0.8, -0.7)],
  },
  automatoDeQuatroPatas: {
    ...PESADA,
    rotulo: 'Autômato de quatro patas',
    artigo: 'um autômato de quatro patas',
    tamanho: { largura: 4, altura: 3 },
    alturaDaSombra: 1.4,
    palavras: ['autômato', 'robô', 'máquina', 'fera de ferro', 'patas', ...DO_TEMA],
    versoes: [{ id: 'andando', nome: 'Andando' }, { id: 'parado', nome: 'Parado' }, { id: 'congelado', nome: 'Congelado', semLuz: true }, { id: 'destruido', nome: 'Destruído', semLuz: true }],
    riscos: [anel(-0.08, 0, 0.6, 0.42), linha(0.48, -0.22, 0.86, -0.14, 0.86, 0.14, 0.48, 0.22), linha(0.32, -0.46, 0.46, -0.82), linha(0.32, 0.46, 0.46, 0.82), linha(-0.4, -0.38, -0.48, -0.82), linha(-0.4, 0.38, -0.48, 0.82)],
  },
}
