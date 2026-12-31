/**
 * OS PONTOS TURÍSTICOS (30/12/2026, pedido do dono: "uma cidade não é uma cidade sem pontos turísticos"): as fichas dos brinquedos, do circo,
 * do teatro e do jardim, no molde de `basesNoCeu.ts`. A roda-gigante, o carrossel, o coreto e a barraca de jogos já existiam, e só ganharam
 * versões (`../versoes.ts`). A lista, com as medidas, está em `docs/planos/pontos-turisticos/LISTA.md`.
 */
import type { IdDoPontoTuristico } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DE_PASSEIO = { redonda: false, epoca: 'ambas', grupo: 'diversao' } as const
const REDONDA = { ...DE_PASSEIO, redonda: true } as const
const DA_DIVERSAO = ['diversão', 'passeio', 'ponto turístico', 'turismo', 'festa'] as const
const DO_PARQUE = ['parque de diversões', 'brinquedo', 'feira', ...DA_DIVERSAO] as const
const DO_CIRCO = ['circo', 'espetáculo', ...DA_DIVERSAO] as const
const DO_TEATRO = ['teatro', 'espetáculo', 'peça', ...DA_DIVERSAO] as const
/** A moldura da pegada, `folga` para dentro. */
const moldura = (x: number, y = x) => linha(-x, -y, x, -y, x, y, -x, y, -x, -y)
/** Um quarto de volta em volta do canto de baixo à direita. */
const arco = (raio: number) => linha(...Array.from({ length: 9 }, (_, i) => { const a = Math.PI + (i / 8) * (Math.PI / 2); return [1 + Math.cos(a) * raio, 1 + Math.sin(a) * raio] }).flat())

export const FICHAS_DOS_PONTOS_TURISTICOS: Readonly<Record<IdDoPontoTuristico, MovelDaArteNova>> = {
  montanhaRussa: {
    ...DE_PASSEIO,
    barra: true,
    rotulo: 'Montanha-russa',
    artigo: 'uma montanha-russa',
    tamanho: { largura: 12, altura: 7 },
    alturaDaSombra: 0.6,
    palavras: ['montanha russa', 'trilho', 'carrinho', 'trenzinho', ...DO_PARQUE],
    versoes: [{ id: 'madeira', nome: 'De madeira' }, { id: 'ferro', nome: 'De ferro' }, { id: 'gasta', nome: 'Gasta' }],
    riscos: [linha(0.4, 0.7, -0.4, 0.72, -0.84, 0.4, -0.86, -0.3, -0.5, -0.8, -0.1, -0.2, 0.3, 0.3, 0.55, -0.2, 0.1, -0.76, -0.3, 0, -0.7, 0.2, -0.5, -0.4, 0.2, -0.36, 0.8, -0.46, 0.9, 0.2, 0.4, 0.7), linha(0.1, 0.5, 0.5, 0.5, 0.5, 0.9, 0.1, 0.9, 0.1, 0.5)],
  },
  barcoQueBalanca: {
    ...DE_PASSEIO,
    barra: true,
    rotulo: 'Barco que balança',
    artigo: 'um barco que balança',
    tamanho: { largura: 7, altura: 3.5 },
    alturaDaSombra: 0.5,
    palavras: ['barco viking', 'barco', 'navio', 'dragão', 'balanço', ...DO_PARQUE],
    versoes: [{ id: 'dragao', nome: 'Dragão' }, { id: 'listrado', nome: 'Listrado' }, { id: 'gasto', nome: 'Gasto' }],
    riscos: [moldura(0.94), linha(-0.8, 0, -0.55, -0.46, 0, -0.56, 0.55, -0.46, 0.8, 0, 0.55, 0.46, 0, 0.56, -0.55, 0.46, -0.8, 0), linha(0, -0.8, 0, 0.8), linha(-0.4, -0.4, -0.4, 0.4), linha(0.4, -0.4, 0.4, 0.4)],
  },
  carrinhoDeDoces: {
    ...DE_PASSEIO,
    rotulo: 'Carrinho de doces',
    artigo: 'um carrinho de doces',
    tamanho: { largura: 1.5, altura: 1 },
    alturaDaSombra: 0.4,
    palavras: ['algodão-doce', 'algodão doce', 'pipoca', 'pipoqueiro', 'sorvete', 'sorveteiro', 'doce', 'comida', 'carrocinha', ...DO_PARQUE],
    versoes: [{ id: 'algodaoDoce', nome: 'Algodão-doce' }, { id: 'pipoca', nome: 'Pipoca' }, { id: 'sorvete', nome: 'Sorvete' }],
    riscos: [linha(-0.8, -0.6, 0.6, -0.6, 0.6, 0.6, -0.8, 0.6, -0.8, -0.6), linha(0.6, -0.46, 0.88, -0.46, 0.88, 0.46, 0.6, 0.46), anel(-0.46, -0.1, 0.24, 0.36), anel(0.1, 0.06, 0.24, 0.36)],
  },
  bilheteria: {
    ...DE_PASSEIO,
    barra: true,
    rotulo: 'Bilheteria',
    artigo: 'uma bilheteria',
    tamanho: { largura: 2, altura: 2 },
    alturaDaSombra: 0.9,
    palavras: ['bilhete', 'ingresso', 'entrada', 'guichê', 'balcão', 'cabine', ...DO_PARQUE],
    versoes: [{ id: 'listrada', nome: 'Listrada' }, { id: 'madeira', nome: 'De madeira' }, { id: 'pedra', nome: 'De pedra' }],
    riscos: [linha(-0.86, -0.86, 0.86, -0.86, 0.86, 0.54, -0.86, 0.54, -0.86, -0.86), linha(-0.86, -0.86, 0.86, 0.54), linha(0.86, -0.86, -0.86, 0.54), linha(-0.82, 0.54, -0.82, 0.84, 0.82, 0.84, 0.82, 0.54)],
  },
  portalDoPasseio: {
    ...DE_PASSEIO,
    rotulo: 'Portal do passeio',
    artigo: 'um portal do passeio',
    tamanho: { largura: 6, altura: 1.5 },
    alturaDaSombra: 1,
    palavras: ['portal', 'arco', 'entrada', 'letreiro', 'placa', 'nome do lugar', ...DO_PARQUE],
    versoes: [{ id: 'comLuzes', nome: 'Com luzes' }, { id: 'comBandeiras', nome: 'Com bandeirinhas' }, { id: 'madeira', nome: 'De madeira' }],
    riscos: [anel(-0.8, 0, 0.17, 0.68), anel(0.8, 0, 0.17, 0.68), linha(-0.62, -0.5, 0, -0.8, 0.62, -0.5, 0.62, 0.5, -0.62, 0.5, -0.62, -0.5)],
  },
  picadeiro: {
    ...REDONDA,
    mora: 'chao',
    rotulo: 'Picadeiro',
    artigo: 'um picadeiro',
    tamanho: { largura: 8, altura: 8 },
    alturaDaSombra: 0.1,
    palavras: ['anel', 'serragem', 'arena', 'domador', 'palhaço', ...DO_CIRCO],
    versoes: [{ id: 'serragem', nome: 'Serragem' }, { id: 'estrela', nome: 'Com estrela' }, { id: 'areia', nome: 'De areia' }],
    riscos: [anel(0, 0, 0.96, 0.96), anel(0, 0, 0.86, 0.86), anel(0, 0, 0.28, 0.28)],
  },
  arquibancadaEmArco: {
    ...DE_PASSEIO,
    mora: 'chao',
    rotulo: 'Arquibancada em arco',
    artigo: 'uma arquibancada em arco',
    tamanho: { largura: 8, altura: 8 },
    alturaDaSombra: 0.3,
    palavras: ['arquibancada', 'plateia', 'degraus', 'banco', 'assento', 'torcida', 'coliseu', 'arena', ...DO_CIRCO],
    versoes: [{ id: 'madeira', nome: 'De madeira pintada' }, { id: 'pedra', nome: 'De pedra clara' }, { id: 'almofadas', nome: 'Com almofadas' }],
    riscos: [arco(1.12), arco(1.4), arco(1.68), arco(1.96), linha(0.98, -0.12, 0.98, -0.96), linha(-0.12, 0.98, -0.96, 0.98)],
  },
  jaulaDoCirco: {
    ...DE_PASSEIO,
    barra: true,
    rotulo: 'Jaula de circo',
    artigo: 'uma jaula de circo',
    tamanho: { largura: 3, altura: 1.6 },
    alturaDaSombra: 0.5,
    palavras: ['jaula', 'carroção', 'leão', 'urso', 'fera', 'animal', 'grade', ...DO_CIRCO],
    versoes: [{ id: 'leao', nome: 'Com leão' }, { id: 'urso', nome: 'Com urso' }, { id: 'vazia', nome: 'Vazia' }],
    riscos: [moldura(0.92, 0.76), ...[-0.6, -0.3, 0, 0.3, 0.6].map((x) => linha(x, -0.76, x, 0.76)), linha(-0.72, 0.9, -0.36, 0.9), linha(0.36, 0.9, 0.72, 0.9)],
  },
  fonteDancante: {
    ...REDONDA,
    barra: true,
    rotulo: 'Fonte dançante',
    artigo: 'uma fonte dançante',
    tamanho: { largura: 5, altura: 5 },
    alturaDaSombra: 0.3,
    palavras: ['fonte', 'chafariz', 'água', 'jato', 'jardim', 'praça', ...DA_DIVERSAO],
    versoes: [{ id: 'redonda', nome: 'Redonda' }, { id: 'estrela', nome: 'Em estrela' }, { id: 'seca', nome: 'Seca' }],
    riscos: [anel(0, 0, 0.94, 0.94), anel(0, 0, 0.8, 0.8), anel(0, 0, 0.27, 0.27), anel(0, 0, 0.1, 0.1)],
  },
  palcoDeTeatro: {
    ...DE_PASSEIO,
    mora: 'chao',
    rotulo: 'Palco de teatro',
    artigo: 'um palco de teatro',
    tamanho: { largura: 8, altura: 4.5 },
    alturaDaSombra: 0.3,
    palavras: ['palco', 'cortina', 'concha acústica', 'tablado', 'show', 'música', 'orquestra', ...DO_TEATRO],
    versoes: [{ id: 'cortinaAberta', nome: 'Cortina aberta' }, { id: 'cortinaFechada', nome: 'Cortina fechada' }, { id: 'concha', nome: 'Concha ao ar livre' }],
    riscos: [linha(-0.95, -0.92, 0.95, -0.92, 0.95, 0.5, 0.5, 0.84, 0, 0.94, -0.5, 0.84, -0.95, 0.5, -0.95, -0.92), linha(-0.95, 0.5, 0.95, 0.5), anel(-0.76, -0.2, 0.1, 0.5), anel(0.76, -0.2, 0.1, 0.5)],
  },
  poltronasDeTeatro: {
    ...DE_PASSEIO,
    rotulo: 'Poltronas de teatro',
    artigo: 'uma fila de poltronas de teatro',
    tamanho: { largura: 3, altura: 1 },
    alturaDaSombra: 0.3,
    palavras: ['poltrona', 'cadeira', 'assento', 'plateia', 'cinema', 'auditório', ...DO_TEATRO],
    versoes: [{ id: 'veludo', nome: 'De veludo' }, { id: 'madeira', nome: 'De madeira' }, { id: 'gastas', nome: 'Gastas' }],
    riscos: [...[-0.63, 0, 0.63].flatMap((x) => [linha(x - 0.24, -0.74, x + 0.24, -0.74, x + 0.24, 0.8, x - 0.24, 0.8, x - 0.24, -0.74), linha(x - 0.24, 0.34, x + 0.24, 0.34)])],
  },
}
