/**
 * OS PONTOS TURÍSTICOS, 2ª PARTE (31/12/2026): as fichas do mirante, das termas, da praia, do zoológico, do museu, da feira noturna, do estádio e
 * da corrida, no molde de `pontosTuristicos.ts`. A lista, com as medidas, está em `docs/planos/pontos-turisticos/LISTA.md`.
 */
import type { IdDoPasseio } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DE_PASSEIO = { redonda: false, epoca: 'ambas', grupo: 'diversao' } as const
const REDONDA = { ...DE_PASSEIO, redonda: true } as const
const NO_CHAO = { ...DE_PASSEIO, mora: 'chao' } as const
const DA_DIVERSAO = ['diversão', 'passeio', 'ponto turístico', 'turismo'] as const
const DO_MIRANTE = ['mirante', 'vista', ...DA_DIVERSAO] as const
const DAS_TERMAS = ['termas', 'banho', 'spa', ...DA_DIVERSAO] as const
const DA_PRAIA = ['praia', 'areia', 'verão', ...DA_DIVERSAO] as const
const DO_ZOO = ['zoológico', 'zoo', 'animal', 'bicho', ...DA_DIVERSAO] as const
const DO_MUSEU = ['museu', 'exposição', 'acervo', ...DA_DIVERSAO] as const
const DA_FEIRA = ['feira', 'feira noturna', 'festa', 'mercado', ...DA_DIVERSAO] as const
const DO_ESTADIO = ['estádio', 'jogo', 'torcida', 'futebol', ...DA_DIVERSAO] as const
/** A moldura da pegada, `folga` para dentro. */
const moldura = (x: number, y = x) => linha(-x, -y, x, -y, x, y, -x, y, -x, -y)
const deitadas = (x: number, ...ys: readonly number[]) => ys.map((y) => linha(-x, y, x, y))

export const FICHAS_DOS_PASSEIOS: Readonly<Record<IdDoPasseio, MovelDaArteNova>> = {
  torreDoRelogio: {
    ...DE_PASSEIO, barra: true, rotulo: 'Torre do relógio', artigo: 'uma torre do relógio', tamanho: { largura: 4, altura: 4 }, alturaDaSombra: 1.6,
    palavras: ['torre', 'relógio', 'mostrador', 'ponteiros', 'horas', 'campanário', ...DO_MIRANTE],
    versoes: [{ id: 'pedra', nome: 'De pedra' }, { id: 'tijolo', nome: 'De tijolo' }, { id: 'gasta', nome: 'Gasta' }],
    riscos: [moldura(0.9), anel(0, 0, 0.6, 0.6), linha(0, 0, 0, -0.44), linha(0, 0, 0.3, 0.1)],
  },
  lunetaDeMirante: {
    ...DE_PASSEIO, rotulo: 'Luneta de mirante', artigo: 'uma luneta de mirante', tamanho: { largura: 1, altura: 1 }, alturaDaSombra: 0.6,
    palavras: ['luneta', 'telescópio', 'binóculo', 'lente', ...DO_MIRANTE],
    versoes: [{ id: 'latao', nome: 'De latão' }, { id: 'deMoeda', nome: 'De moeda' }, { id: 'coberta', nome: 'Coberta' }],
    riscos: [linha(-0.18, -0.86, 0.18, -0.86, 0.32, 0.9, -0.32, 0.9, -0.18, -0.86), anel(0, 0, 0.6, 0.6)],
  },
  piscinaDeTermas: {
    ...NO_CHAO, rotulo: 'Piscina de termas', artigo: 'uma piscina de termas', tamanho: { largura: 6, altura: 4 }, alturaDaSombra: 0.1,
    palavras: ['piscina', 'água quente', 'vapor', 'mosaico', 'nadar', ...DAS_TERMAS],
    versoes: [{ id: 'mosaico', nome: 'De mosaico' }, { id: 'redonda', nome: 'Oval' }, { id: 'dePedra', nome: 'De pedra natural' }],
    riscos: [anel(0, 0, 0.96, 0.94), anel(0, 0, 0.84, 0.76), anel(0, 0, 0.26, 0.38)],
  },
  trampolim: {
    ...DE_PASSEIO, rotulo: 'Trampolim', artigo: 'um trampolim', tamanho: { largura: 2, altura: 5 }, alturaDaSombra: 0.8,
    palavras: ['trampolim', 'prancha', 'salto', 'mergulho', ...DA_PRAIA],
    versoes: [{ id: 'baixo', nome: 'Baixo' }, { id: 'torre', nome: 'De torre' }, { id: 'gasto', nome: 'Gasto' }],
    riscos: [linha(-0.7, -0.8, 0.7, -0.8, 0.7, -0.12, -0.7, -0.12, -0.7, -0.8), linha(-0.26, -0.68, 0.26, -0.68, 0.26, 0.96, -0.26, 0.96, -0.26, -0.68)],
  },
  quadraDeAreia: {
    ...NO_CHAO, rotulo: 'Quadra de areia', artigo: 'uma quadra de areia', tamanho: { largura: 9, altura: 5 }, alturaDaSombra: 0.2,
    palavras: ['quadra', 'vôlei', 'rede', 'futebol de areia', 'trave', 'bola', ...DA_PRAIA],
    versoes: [{ id: 'rede', nome: 'Com rede' }, { id: 'traves', nome: 'Com traves' }, { id: 'gasta', nome: 'Gasta' }],
    riscos: [moldura(0.86, 0.76), linha(0, -0.94, 0, 0.94)],
  },
  quiosqueDePalha: {
    ...REDONDA, barra: true, rotulo: 'Quiosque de palha', artigo: 'um quiosque de palha', tamanho: { largura: 3, altura: 3 }, alturaDaSombra: 1,
    palavras: ['quiosque', 'bar', 'palha', 'coco', 'suco', 'balcão', ...DA_PRAIA],
    versoes: [{ id: 'palha', nome: 'De palha' }, { id: 'listrado', nome: 'Listrado' }, { id: 'fechado', nome: 'Fechado' }],
    riscos: [anel(0, 0, 0.82, 0.82), anel(0, 0, 0.56, 0.56), anel(0, 0, 0.28, 0.28)],
  },
  bichoDoZoologico: {
    ...NO_CHAO, rotulo: 'Bicho de zoológico', artigo: 'um bicho de zoológico', tamanho: { largura: 4, altura: 3 }, alturaDaSombra: 0.3,
    palavras: ['leão', 'leoa', 'elefante', 'girafa', 'pinguim', 'tartaruga', 'jabuti', 'flamingo', 'ave', 'fera', ...DO_ZOO],
    versoes: [{ id: 'leao', nome: 'Leões' }, { id: 'elefante', nome: 'Elefantes' }, { id: 'girafa', nome: 'Girafas' }, { id: 'pinguins', nome: 'Pinguins' }, { id: 'tartaruga', nome: 'Jabutis' }, { id: 'aves', nome: 'Flamingos' }],
    riscos: [anel(0, 0, 0.94, 0.94), anel(-0.1, 0.06, 0.34, 0.3), anel(0.32, 0.06, 0.13, 0.18)],
  },
  abrigoDoBicho: {
    ...DE_PASSEIO, barra: true, rotulo: 'Abrigo do bicho', artigo: 'um abrigo do bicho', tamanho: { largura: 3, altura: 2 }, alturaDaSombra: 0.7,
    palavras: ['toca', 'caverna', 'gruta', 'casinha', 'abrigo', 'gelo', ...DO_ZOO],
    versoes: [{ id: 'toca', nome: 'Toca de pedra' }, { id: 'casinha', nome: 'Casinha' }, { id: 'gelo', nome: 'Gruta de gelo' }],
    riscos: [anel(0, 0, 0.92, 0.9), linha(-0.26, 0.9, -0.26, 0.3, 0.26, 0.3, 0.26, 0.9)],
  },
  esqueletoGigante: {
    ...DE_PASSEIO, barra: true, rotulo: 'Esqueleto gigante', artigo: 'um esqueleto gigante', tamanho: { largura: 8, altura: 4 }, alturaDaSombra: 0.7,
    palavras: ['esqueleto', 'osso', 'ossada', 'fóssil', 'dinossauro', 'crânio', 'costela', ...DO_MUSEU],
    versoes: [{ id: 'pescoco', nome: 'De pescoço comprido' }, { id: 'chifres', nome: 'De chifres' }, { id: 'desmontado', nome: 'Desmontado' }],
    riscos: [moldura(0.96, 0.92), linha(-0.8, -0.4, -0.5, 0, 0.3, 0, 0.7, -0.3), ...[-0.3, -0.16, -0.02, 0.12].map((x) => linha(x - 0.08, -0.42, x, 0, x - 0.08, 0.42)), anel(0.78, -0.28, 0.08, 0.14)],
  },
  vitrineDeMuseu: {
    ...DE_PASSEIO, barra: true, rotulo: 'Vitrine de museu', artigo: 'uma vitrine de museu', tamanho: { largura: 2, altura: 1 }, alturaDaSombra: 0.6,
    palavras: ['vitrine', 'vidro', 'joia', 'coroa', 'elmo', 'vaso', 'relíquia', 'mostruário', ...DO_MUSEU],
    versoes: [{ id: 'joias', nome: 'Joias' }, { id: 'elmos', nome: 'Elmos' }, { id: 'vasos', nome: 'Vasos' }],
    riscos: [moldura(0.94, 0.88), moldura(0.8, 0.64), anel(-0.5, 0, 0.16, 0.34), anel(0, 0, 0.16, 0.34), anel(0.5, 0, 0.16, 0.34)],
  },
  barracaDaFeira: {
    ...DE_PASSEIO, barra: true, rotulo: 'Barraca da feira', artigo: 'uma barraca da feira', tamanho: { largura: 3, altura: 2 }, alturaDaSombra: 0.9,
    palavras: ['barraca', 'tenda', 'toldo', 'comida', 'tecido', 'brinquedo', 'máscara', 'banca', ...DA_FEIRA],
    versoes: [{ id: 'comida', nome: 'De comida' }, { id: 'tecidos', nome: 'De tecidos' }, { id: 'brinquedos', nome: 'De brinquedos' }],
    riscos: [linha(-0.94, -0.92, 0.94, -0.92, 0.94, 0.24, -0.94, 0.24, -0.94, -0.92), linha(-0.9, 0.24, -0.9, 0.92, 0.9, 0.92, 0.9, 0.24), ...[-0.5, 0, 0.5].map((x) => linha(x, -0.92, x, 0.24))],
  },
  arcoDeLanternas: {
    ...DE_PASSEIO, rotulo: 'Arco de lanternas', artigo: 'um arco de lanternas', tamanho: { largura: 6, altura: 1 }, alturaDaSombra: 1.1,
    palavras: ['lanterna', 'arco', 'luz', 'papel', 'varal', 'estrela', ...DA_FEIRA],
    versoes: [{ id: 'redondas', nome: 'Redondas' }, { id: 'compridas', nome: 'Compridas' }, { id: 'estrelas', nome: 'Estrelas' }],
    riscos: [linha(-0.92, -0.3, 0, 0.2, 0.92, -0.3), ...[-0.6, -0.2, 0.2, 0.6].map((x) => anel(x, 0.1, 0.07, 0.4))],
  },
  arquibancadaLonga: {
    ...NO_CHAO, rotulo: 'Arquibancada reta', artigo: 'uma arquibancada reta', tamanho: { largura: 8, altura: 3.5 }, alturaDaSombra: 0.3,
    palavras: ['arquibancada', 'plateia', 'degraus', 'banco', 'assento', ...DO_ESTADIO],
    versoes: [{ id: 'madeira', nome: 'De madeira pintada' }, { id: 'pedra', nome: 'De pedra clara' }, { id: 'almofadas', nome: 'Com almofadas' }],
    riscos: [moldura(0.97, 0.94), ...deitadas(0.97, -0.56, -0.18, 0.2, 0.58)],
  },
  campoDoEstadio: {
    ...NO_CHAO, rotulo: 'Campo de estádio', artigo: 'um campo de estádio', tamanho: { largura: 24, altura: 15 }, alturaDaSombra: 0.05,
    palavras: ['campo', 'gramado', 'gol', 'trave', 'bola', 'pista de atletismo', ...DO_ESTADIO],
    versoes: [{ id: 'gramado', nome: 'Gramado' }, { id: 'deTerra', nome: 'De terra' }, { id: 'gasto', nome: 'Gasto' }],
    riscos: [moldura(0.96, 0.94), moldura(0.8, 0.7), linha(0, -0.7, 0, 0.7), anel(0, 0, 0.14, 0.22)],
  },
  torreDeLuz: {
    ...DE_PASSEIO, barra: true, rotulo: 'Torre de luz', artigo: 'uma torre de luz', tamanho: { largura: 2, altura: 2 }, alturaDaSombra: 1.7,
    palavras: ['refletor', 'holofote', 'iluminação', 'poste', 'torre', ...DO_ESTADIO],
    versoes: [{ id: 'quatro', nome: 'Quatro refletores' }, { id: 'aro', nome: 'Em aro' }, { id: 'apagada', nome: 'Apagada' }],
    riscos: [moldura(0.88, 0.8), anel(-0.44, -0.2, 0.26, 0.24), anel(0.44, -0.2, 0.26, 0.24), anel(-0.44, 0.4, 0.26, 0.24), anel(0.44, 0.4, 0.26, 0.24)],
  },
  placarDoEstadio: {
    ...DE_PASSEIO, rotulo: 'Placar', artigo: 'um placar', tamanho: { largura: 5, altura: 1.5 }, alturaDaSombra: 1.1,
    palavras: ['placar', 'pontos', 'gols', 'letreiro', 'painel', 'texto', ...DO_ESTADIO],
    versoes: [{ id: 'eletrico', nome: 'Elétrico' }, { id: 'madeira', nome: 'De madeira' }, { id: 'quebrado', nome: 'Quebrado' }],
    riscos: [moldura(0.96, 0.84), moldura(0.82, 0.52)],
  },
  corridaDeAnimais: {
    ...NO_CHAO, rotulo: 'Pista de corrida', artigo: 'uma pista de corrida', tamanho: { largura: 26, altura: 14 }, alturaDaSombra: 0.2,
    palavras: ['corrida', 'pista', 'hipódromo', 'cavalo', 'avestruz', 'lagarto', 'aposta', 'largada', 'chegada', 'jóquei', ...DA_DIVERSAO],
    versoes: [{ id: 'cavalos', nome: 'Cavalos' }, { id: 'avestruzes', nome: 'Avestruzes' }, { id: 'lagartos', nome: 'Lagartos' }],
    riscos: [anel(0, 0, 0.96, 0.94), anel(0, 0, 0.62, 0.32), linha(-0.1, 0.32, -0.1, 0.94)],
  },
}
