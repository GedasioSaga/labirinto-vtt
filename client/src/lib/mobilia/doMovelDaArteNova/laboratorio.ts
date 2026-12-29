/**
 * O LABORATÓRIO DE HOJE (28/12/2026, lote M6 da Cidade viva): as fichas das oito peças, no molde das de `hospital.ts`. Medidas e
 * fontes em `docs/planos/cidade-viva/lote-M6/LISTA.md`.
 *
 * DECISÕES DO CLAUDE (28/12/2026): o microscópio e a centrífuga moram em cima da mesa; nenhuma peça nasce barrando; a centrífuga, a
 * mesa de luz e a capela acendem pela luz do objeto (`../luzesDosModernos.ts`), e as duas últimas também clareiam o mapa em volta.
 */
import type { IdDoLaboratorio } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DO_LABORATORIO = { redonda: false, epoca: 'moderno', grupo: 'periciaELaboratorio' } as const

export const FICHAS_DO_LABORATORIO: Readonly<Record<IdDoLaboratorio, MovelDaArteNova>> = {
  microscopio: {
    ...DO_LABORATORIO,
    rotulo: 'Microscópio',
    artigo: 'um microscópio',
    tamanho: { largura: 0.5, altura: 0.6 },
    alturaDaSombra: 0.4,
    mora: 'cima',
    palavras: ['microscópio', 'lente', 'lâmina', 'ampliar', 'célula', 'amostra', 'laboratório', 'perícia', 'ciência', 'investigação'],
    versoes: [{ id: 'pronto', nome: 'Pronto' }, { id: 'comTela', nome: 'Com tela', tamanho: { largura: 0.9, altura: 0.6 } }, { id: 'coberto', nome: 'Coberto' }],
    riscos: [linha(-0.7, 0.9, 0.7, 0.9), linha(0, 0.9, 0.5, 0.5, 0.5, -0.1, 0.1, -0.5), linha(-0.6, 0.4, 0.3, 0.4), linha(-0.44, 0.2, 0.1, -0.7), linha(-0.2, 0.3, 0.34, -0.6), linha(0.1, -0.7, 0.34, -0.6), linha(0.04, -0.94, 0.44, -0.78)],
  },
  centrifuga: {
    ...DO_LABORATORIO,
    rotulo: 'Centrífuga',
    artigo: 'uma centrífuga',
    tamanho: { largura: 0.7, altura: 0.7 },
    alturaDaSombra: 0.35,
    mora: 'cima',
    palavras: ['centrífuga', 'rotor', 'tubos', 'sangue', 'amostra', 'girar', 'laboratório', 'perícia', 'exame', 'aparelho'],
    versoes: [{ id: 'girando', nome: 'Girando' }, { id: 'aberta', nome: 'Aberta' }, { id: 'fechada', nome: 'Fechada' }],
    riscos: [linha(-0.9, -0.9, 0.9, -0.9, 0.9, 0.9, -0.9, 0.9, -0.9, -0.9), anel(0, -0.14, 0.62, 0.62), anel(0, -0.14, 0.14, 0.14), linha(0, -0.28, 0, -0.62), linha(0.14, -0.14, 0.5, -0.14), linha(0, 0, 0, 0.36), linha(-0.14, -0.14, -0.5, -0.14), linha(0.3, 0.72, 0.72, 0.72)],
  },
  capelaDeExaustao: {
    ...DO_LABORATORIO,
    rotulo: 'Capela de exaustão',
    artigo: 'uma capela de exaustão',
    tamanho: { largura: 1.6, altura: 0.9 },
    alturaDaSombra: 1.2,
    palavras: ['capela', 'capela de exaustão', 'exaustor', 'exaustão', 'vapor', 'gases', 'química', 'reagentes', 'bancada', 'laboratório', 'perícia'],
    versoes: [{ id: 'acesa', nome: 'Acesa' }, { id: 'vidroFechado', nome: 'Vidro fechado' }, { id: 'derramada', nome: 'Derramada' }, { id: 'apagada', nome: 'Apagada' }],
    riscos: [linha(-0.95, -0.9, 0.95, -0.9, 0.95, 0.9, -0.95, 0.9, -0.95, -0.9), linha(-0.95, -0.2, 0.95, -0.2), anel(0.62, -0.55, 0.14, 0.24), linha(-0.6, 0.1, -0.5, 0.6, -0.78, 0.6, -0.68, 0.1), linha(-0.2, 0.2, -0.2, 0.6, 0, 0.6, 0, 0.2), linha(0.3, 0.6, 0.7, 0.6)],
  },
  estanteDeReagentes: {
    ...DO_LABORATORIO,
    rotulo: 'Estante de reagentes',
    artigo: 'uma estante de reagentes',
    tamanho: { largura: 1.4, altura: 0.5 },
    alturaDaSombra: 1.1,
    palavras: ['estante', 'estante de reagentes', 'reagentes', 'frascos', 'vidros', 'química', 'produtos', 'laboratório', 'perícia', 'prateleira'],
    versoes: [{ id: 'cheia', nome: 'Cheia' }, { id: 'meia', nome: 'Pela metade' }, { id: 'revirada', nome: 'Revirada', tamanho: { largura: 1.4, altura: 1 } }, { id: 'vazia', nome: 'Vazia' }],
    riscos: [linha(-0.96, -0.86, 0.96, -0.86, 0.96, 0.86, -0.96, 0.86, -0.96, -0.86), anel(-0.66, 0, 0.14, 0.4), anel(-0.22, 0, 0.14, 0.4), anel(0.22, 0, 0.14, 0.4), anel(0.66, 0, 0.14, 0.4)],
  },
  geladeiraDeAmostras: {
    ...DO_LABORATORIO,
    rotulo: 'Geladeira de amostras',
    artigo: 'uma geladeira de amostras',
    tamanho: { largura: 0.8, altura: 0.8 },
    alturaDaSombra: 1.2,
    palavras: ['geladeira', 'geladeira de amostras', 'freezer', 'amostras', 'sangue', 'vacina', 'tubos', 'frio', 'laboratório', 'hospital', 'perícia'],
    versoes: [{ id: 'fechada', nome: 'Fechada' }, { id: 'aberta', nome: 'Aberta', tamanho: { largura: 0.8, altura: 1.4 } }, { id: 'arrombada', nome: 'Arrombada' }],
    riscos: [linha(-0.9, -0.9, 0.9, -0.9, 0.9, 0.9, -0.9, 0.9, -0.9, -0.9), linha(0, -0.5, 0, 0.6), linha(-0.48, -0.22, 0.48, 0.32), linha(-0.48, 0.32, 0.48, -0.22), linha(-0.16, -0.38, 0, -0.22, 0.16, -0.38), linha(-0.16, 0.48, 0, 0.32, 0.16, 0.48)],
  },
  mesaDeLuz: {
    ...DO_LABORATORIO,
    rotulo: 'Mesa de luz',
    artigo: 'uma mesa de luz',
    tamanho: { largura: 1.2, altura: 0.8 },
    alturaDaSombra: 0.45,
    palavras: ['mesa de luz', 'mesa', 'luz', 'negativo', 'filme', 'foto', 'fotografia', 'lupa', 'radiografia', 'revelação', 'laboratório', 'perícia', 'investigação'],
    versoes: [{ id: 'comNegativos', nome: 'Com negativos' }, { id: 'limpa', nome: 'Limpa' }, { id: 'apagada', nome: 'Apagada' }],
    riscos: [linha(-0.95, -0.92, 0.95, -0.92, 0.95, 0.92, -0.95, 0.92, -0.95, -0.92), linha(-0.8, -0.72, 0.8, -0.72, 0.8, 0.72, -0.8, 0.72, -0.8, -0.72), linha(-0.62, -0.42, 0.2, -0.5, 0.22, -0.2, -0.6, -0.12, -0.62, -0.42), anel(0.38, 0.26, 0.2, 0.28), linha(0.24, 0.46, -0.02, 0.64)],
  },
  armarioDeInflamaveis: {
    ...DO_LABORATORIO,
    rotulo: 'Armário de inflamáveis',
    artigo: 'um armário de inflamáveis',
    tamanho: { largura: 1.1, altura: 0.5 },
    alturaDaSombra: 1,
    palavras: ['armário', 'armário de inflamáveis', 'inflamáveis', 'inflamável', 'corta-fogo', 'fogo', 'perigo', 'química', 'solvente', 'laboratório', 'oficina', 'perícia'],
    versoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'aberto', nome: 'Aberto', tamanho: { largura: 1.1, altura: 1 } }, { id: 'chamuscado', nome: 'Chamuscado' }],
    riscos: [linha(-0.95, -0.86, 0.95, -0.86, 0.95, 0.86, -0.95, 0.86, -0.95, -0.86), linha(0, -0.7, 0.2, -0.16, 0.26, 0.26, 0.12, 0.62, -0.12, 0.62, -0.26, 0.26, -0.14, -0.1, 0, -0.7), linha(0, 0.12, 0.1, 0.4, -0.08, 0.44, 0, 0.12)],
  },
  lavaOlhos: {
    ...DO_LABORATORIO,
    rotulo: 'Lava-olhos',
    artigo: 'um lava-olhos',
    tamanho: { largura: 0.6, altura: 0.6 },
    alturaDaSombra: 0.7,
    palavras: ['lava-olhos', 'lava olhos', 'chuveiro', 'emergência', 'olhos', 'água', 'socorro', 'acidente', 'química', 'laboratório', 'fábrica'],
    versoes: [{ id: 'dePedestal', nome: 'De pedestal' }, { id: 'comChuveiro', nome: 'Com chuveiro', tamanho: { largura: 0.9, altura: 0.9 } }, { id: 'naParede', nome: 'Na parede' }],
    riscos: [anel(0, 0, 0.84, 0.84), anel(0, 0, 0.62, 0.62), anel(-0.26, -0.06, 0.14, 0.14), anel(0.26, -0.06, 0.14, 0.14), linha(0, 0.16, 0.1, 0.34, 0, 0.44, -0.1, 0.34, 0, 0.16)],
  },
}
