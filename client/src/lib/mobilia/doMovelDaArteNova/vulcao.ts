/**
 * VULCÃO E LAVA (30/12/2026, pedido do dono: "objetos, texturas, paredes e estruturas, com o tema de subsolo, cavernas, minas, vulcões e
 * lava"): as fichas das dez peças, no molde de `caverna.ts`. O vulcão em si é uma montanha do Relevo (`regras/relevo/vulcao.ts`). A lista, com as
 * medidas, está em `docs/planos/vulcoes/LISTA.md`.
 *
 * DECISÃO DO CLAUDE (30/12/2026): nenhuma peça machuca nem barra por ser quente; quem barra é a que é parede, coluna ou bloco. A lava acesa e
 * o vapor têm chave e força na ficha (`../doEfeito/tabela.ts`), e a versão com `semLuz` não clareia o mapa.
 */
import type { IdDoVulcao } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DO_VULCAO = { redonda: false, epoca: 'ambas', grupo: 'vulcao' } as const
const DO_TEMA = ['vulcão', 'lava', 'magma', 'vulcânico'] as const

export const FICHAS_DO_VULCAO: Readonly<Record<IdDoVulcao, MovelDaArteNova>> = {
  geiserDeVapor: {
    ...DO_VULCAO,
    redonda: true,
    rotulo: 'Gêiser de vapor',
    artigo: 'um gêiser de vapor',
    tamanho: { largura: 2, altura: 2 },
    alturaDaSombra: 0.5,
    palavras: ['gêiser', 'geiser', 'vapor', 'enxofre', 'fumarola', 'água quente', 'fonte termal', 'fumaça', ...DO_TEMA],
    versoes: [{ id: 'vapor', nome: 'Soltando vapor' }, { id: 'enxofre', nome: 'Com enxofre' }, { id: 'parado', nome: 'Parado' }],
    riscos: [anel(0, 0, 0.92, 0.86), anel(0, 0, 0.5, 0.46), anel(0, -0.06, 0.24, 0.2)],
  },
  pocaDeLava: {
    ...DO_VULCAO,
    rotulo: 'Poça de lava',
    artigo: 'uma poça de lava',
    tamanho: { largura: 2.4, altura: 1.8 },
    alturaDaSombra: 0,
    mora: 'chao',
    palavras: ['poça', 'poça de lava', 'lago de lava', 'fogo', 'derretido', 'quente', ...DO_TEMA],
    versoes: [{ id: 'viva', nome: 'Viva' }, { id: 'crosta', nome: 'Com crosta' }, { id: 'fria', nome: 'Esfriada', semLuz: true }],
    riscos: [anel(0, 0, 0.92, 0.88), anel(0, 0, 0.74, 0.68), linha(-0.5, -0.1, -0.1, 0.16, 0.2, -0.2, 0.54, 0.1)],
  },
  bombaVulcanica: {
    ...DO_VULCAO,
    rotulo: 'Bomba vulcânica',
    artigo: 'uma bomba vulcânica',
    tamanho: { largura: 1.6, altura: 1.6 },
    alturaDaSombra: 0.4,
    palavras: ['bomba vulcânica', 'pedra que caiu', 'meteoro', 'meteorito', 'cratera', 'cova', 'pedra em brasa', 'rocha', ...DO_TEMA],
    versoes: [{ id: 'emBrasa', nome: 'Em brasa' }, { id: 'fria', nome: 'Fria', semLuz: true }, { id: 'partida', nome: 'Partida' }],
    riscos: [anel(0, 0, 0.88, 0.86), anel(0, 0, 0.6, 0.58), linha(-0.4, 0, -0.2, -0.36, 0.24, -0.36, 0.42, 0.04, 0.2, 0.36, -0.24, 0.34, -0.4, 0)],
  },
  colunaDeBasalto: {
    ...DO_VULCAO,
    barra: true,
    rotulo: 'Coluna de basalto',
    artigo: 'uma coluna de basalto',
    tamanho: { largura: 2, altura: 1.6 },
    alturaDaSombra: 1.2,
    palavras: ['basalto', 'coluna', 'colunas', 'prisma', 'seis lados', 'hexágono', 'pedra', 'rocha', 'calçada dos gigantes', ...DO_TEMA],
    versoes: [{ id: 'emPe', nome: 'Em pé', semLuz: true }, { id: 'emDegraus', nome: 'Em degraus', semLuz: true }, { id: 'comBrasa', nome: 'Com brasa na junta' }, { id: 'tombada', nome: 'Tombada', semLuz: true }],
    riscos: [linha(-0.24, -0.9, 0.24, -0.9, 0.46, -0.46, 0.24, 0, -0.24, 0, -0.46, -0.46, -0.24, -0.9), linha(-0.24, 0, -0.46, 0.46, -0.24, 0.9, 0.24, 0.9, 0.46, 0.46, 0.24, 0), linha(-0.46, -0.46, -0.9, -0.3, -0.9, 0.3, -0.46, 0.46), linha(0.46, -0.46, 0.9, -0.3, 0.9, 0.3, 0.46, 0.46)],
  },
  pedraEmCorda: {
    ...DO_VULCAO,
    rotulo: 'Pedra em corda',
    artigo: 'uma língua de pedra em corda',
    tamanho: { largura: 3, altura: 2 },
    alturaDaSombra: 0,
    mora: 'chao',
    palavras: ['pedra em corda', 'lava fria', 'lava seca', 'língua de lava', 'crosta', 'chão', 'escorrida', ...DO_TEMA],
    versoes: [{ id: 'fria', nome: 'Fria', semLuz: true }, { id: 'comBrasa', nome: 'Com brasa' }, { id: 'partida', nome: 'Partida', semLuz: true }],
    riscos: [linha(-0.9, -0.3, -0.4, -0.76, 0.5, -0.7, 0.9, -0.2, 0.8, 0.6, 0.1, 0.8, -0.7, 0.6, -0.9, -0.3), linha(-0.4, -0.6, -0.16, 0, -0.4, 0.56), linha(0, -0.66, 0.24, 0, 0, 0.7), linha(0.4, -0.6, 0.6, 0, 0.4, 0.62)],
  },
  altarDeLava: {
    ...DO_VULCAO,
    barra: true,
    rotulo: 'Altar de lava',
    artigo: 'um altar de lava',
    tamanho: { largura: 2, altura: 1.4 },
    alturaDaSombra: 0.5,
    palavras: ['altar', 'ritual', 'sacrifício', 'templo do fogo', 'culto', 'mesa de pedra', 'fogo', ...DO_TEMA],
    versoes: [{ id: 'aceso', nome: 'Aceso' }, { id: 'apagado', nome: 'Apagado', semLuz: true }, { id: 'rachado', nome: 'Rachado' }],
    riscos: [linha(-0.92, -0.88, 0.92, -0.88, 0.92, 0.88, -0.92, 0.88, -0.92, -0.88), anel(0, 0, 0.26, 0.34), linha(-0.72, 0, -0.26, 0), linha(0.26, 0, 0.72, 0), linha(0, 0.34, 0, 0.8)],
  },
  forjaDeLava: {
    ...DO_VULCAO,
    barra: true,
    rotulo: 'Forja de lava',
    artigo: 'uma forja de lava',
    tamanho: { largura: 2.4, altura: 2 },
    alturaDaSombra: 0.8,
    palavras: ['forja', 'fornalha', 'ferreiro', 'ferraria', 'bigorna', 'espada', 'metal', 'fogo', ...DO_TEMA],
    versoes: [{ id: 'acesa', nome: 'Acesa' }, { id: 'emBrasa', nome: 'Em brasa' }, { id: 'apagada', nome: 'Apagada', semLuz: true }],
    riscos: [linha(-0.92, -0.9, 0.92, -0.9, 0.92, 0.66, 0.24, 0.66, 0.24, 0.3, -0.24, 0.3, -0.24, 0.66, -0.92, 0.66, -0.92, -0.9), anel(0, -0.14, 0.4, 0.36), linha(-0.5, -0.9, -0.36, -0.6, 0.36, -0.6, 0.5, -0.9)],
  },
  canalDeLava: {
    ...DO_VULCAO,
    rotulo: 'Canal de lava',
    artigo: 'um canal de lava',
    tamanho: { largura: 3, altura: 1.2 },
    alturaDaSombra: 0,
    mora: 'chao',
    palavras: ['canal', 'calha', 'vala', 'comporta', 'rio de lava', 'aqueduto', 'correndo', ...DO_TEMA],
    versoes: [{ id: 'correndo', nome: 'Correndo' }, { id: 'comComporta', nome: 'Com comporta' }, { id: 'seco', nome: 'Seco', semLuz: true }],
    riscos: [linha(-1, -0.92, 1, -0.92), linha(-1, -0.56, 1, -0.56), linha(-1, 0.56, 1, 0.56), linha(-1, 0.92, 1, 0.92), linha(-0.6, -0.1, -0.2, 0.1, 0.2, -0.1, 0.6, 0.1)],
  },
  estatuaDePedraNegra: {
    ...DO_VULCAO,
    barra: true,
    rotulo: 'Estátua de pedra negra',
    artigo: 'uma estátua de pedra negra',
    tamanho: { largura: 1.6, altura: 1.6 },
    alturaDaSombra: 1.4,
    palavras: ['estátua', 'guardião', 'obsidiana', 'pedra negra', 'ídolo', 'demônio', 'chifres', 'olhos acesos', 'templo', ...DO_TEMA],
    versoes: [{ id: 'guardiao', nome: 'Guardião', semLuz: true }, { id: 'olhosAcesos', nome: 'Com os olhos acesos' }, { id: 'partida', nome: 'Partida', semLuz: true }],
    riscos: [linha(-0.88, -0.88, 0.88, -0.88, 0.88, 0.88, -0.88, 0.88, -0.88, -0.88), anel(0, -0.1, 0.56, 0.34), anel(0, -0.12, 0.2, 0.2), linha(0, 0.2, 0, 0.76)],
  },
  casaNaCinza: {
    ...DO_VULCAO,
    barra: true,
    rotulo: 'Casa na cinza',
    artigo: 'uma casa na cinza',
    tamanho: { largura: 4, altura: 3 },
    alturaDaSombra: 0.9,
    palavras: ['casa', 'casa soterrada', 'casa queimada', 'cinza', 'ruína', 'telhado', 'incêndio', 'vigas', 'soterrada', 'queimada', ...DO_TEMA],
    versoes: [{ id: 'soterrada', nome: 'Soterrada' }, { id: 'queimada', nome: 'Queimada' }, { id: 'soAsVigas', nome: 'Só as vigas' }],
    riscos: [linha(-0.7, -0.68, 0.7, -0.68, 0.7, 0.68, -0.7, 0.68, -0.7, -0.68), linha(-0.74, 0, 0.74, 0), anel(0, 0, 0.96, 0.94)],
  },
}
