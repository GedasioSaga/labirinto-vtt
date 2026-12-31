/**
 * A BASE DE TRANSMISSÃO POR FORA (30/12/2026, pedido do dono): as fichas da torre-farol, dos torreões, das antenas grandes, do que dá energia, do
 * pátio e do que se encosta na parede. A parte de dentro é a de `transmissao.ts` e `salaDeRadio.ts`. A lista, com as medidas e as fontes, está em
 * `docs/planos/transmissao-por-fora/LISTA.md`.
 *
 * DECISÕES DO CLAUDE (30/12/2026): o que é branco com faixa tem as duas tintas da Marinha (`pinturaDoObjeto.ts`); o emblema é versão (com
 * emblema, lisa, gasta, imagem sua); a mureta, o poste com corrente, a trepadeira e os canos esticam só no comprimento; a antena-mastro não
 * barra, porque quase tudo nela é cabo no alto, e o mestre liga a chave se quiser.
 */
import type { IdDaBasePorFora } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DA_BASE = { redonda: false, epoca: 'ambas', grupo: 'baseDeTransmissao' } as const
const REDONDA = { ...DA_BASE, redonda: true } as const
const DE_FORA = ['base', 'transmissão', 'pedra branca', 'quartel', 'marinha', 'forte'] as const
const QUADRO = linha(-0.95, -0.95, 0.95, -0.95, 0.95, 0.95, -0.95, 0.95, -0.95, -0.95)
/** Um traço do meio para fora em cada ângulo, de `de` a `ate`. */
const raios = (quantos: number, de: number, ate: number, giro = 0) => Array.from({ length: quantos }, (_, i) => {
  const a = (i / quantos) * Math.PI * 2 + giro
  return linha(Math.cos(a) * de, Math.sin(a) * de, Math.cos(a) * ate, Math.sin(a) * ate)
})

export const FICHAS_DA_BASE_POR_FORA: Readonly<Record<IdDaBasePorFora, MovelDaArteNova>> = {
  torreFarol: {
    ...REDONDA,
    barra: true,
    rotulo: 'Torre-farol',
    artigo: 'uma torre-farol',
    tamanho: { largura: 6, altura: 6 },
    alturaDaSombra: 3,
    palavras: ['farol', 'torre farol', 'torre redonda', 'torre branca', 'luz que gira', 'facho', 'costa', 'mar', 'porto', 'emblema', 'imagem', ...DE_FORA],
    versoes: [{ id: 'comEmblema', nome: 'Com emblema' }, { id: 'lisa', nome: 'Lisa' }, { id: 'gasta', nome: 'Gasta' }, { id: 'imagemSua', nome: 'Imagem sua' }],
    riscos: [anel(0, 0, 0.97, 0.97), anel(0, 0, 0.82, 0.82), anel(0, 0, 0.41, 0.41), anel(0, 0, 0.27, 0.27), ...raios(12, 0.28, 0.41), anel(0, 0.61, 0.17, 0.17)],
  },
  torreaoComFaixa: {
    ...REDONDA,
    barra: true,
    rotulo: 'Torreão com faixa',
    artigo: 'um torreão com faixa',
    tamanho: { largura: 3, altura: 3 },
    alturaDaSombra: 2,
    palavras: ['torreão', 'torre', 'torre do muro', 'ameias', 'ameia', 'canhão', 'muralha', 'muro', 'castelo', 'telhado', ...DE_FORA],
    versoes: [{ id: 'comAmeias', nome: 'Com ameias' }, { id: 'comTelhado', nome: 'Com telhado' }, { id: 'comCanhao', nome: 'Com canhão' }, { id: 'gasto', nome: 'Gasto' }],
    riscos: [anel(0, 0, 0.95, 0.95), anel(0, 0, 0.69, 0.69), ...raios(10, 0.7, 0.95), linha(-0.3, -0.2, 0.2, -0.2, 0.2, 0.3, -0.3, 0.3, -0.3, -0.2)],
  },
  guaritaDePedra: {
    ...REDONDA,
    barra: true,
    rotulo: 'Guarita de pedra',
    artigo: 'uma guarita de pedra',
    tamanho: { largura: 1.8, altura: 1.8 },
    alturaDaSombra: 1.4,
    palavras: ['guarita', 'sentinela', 'vigia', 'posto', 'guarda', 'portão', 'cabine', 'ameias', ...DE_FORA],
    versoes: [{ id: 'comTelhado', nome: 'Com telhado' }, { id: 'comAmeias', nome: 'Com ameias' }, { id: 'gasta', nome: 'Gasta' }],
    riscos: [anel(0, 0, 0.92, 0.92), anel(0, 0, 0.2, 0.2), ...raios(8, 0.2, 0.92)],
  },
  antenaMastro: {
    ...DA_BASE,
    rotulo: 'Antena-mastro',
    artigo: 'uma antena-mastro',
    tamanho: { largura: 5, altura: 5 },
    alturaDaSombra: 3,
    palavras: ['antena', 'antena mastro', 'mastro', 'mastro com cabos', 'cabos esticados', 'torre de rádio', 'treliça', 'sinal', 'rádio', ...DE_FORA],
    versoes: [{ id: 'comTravessas', nome: 'Com travessas' }, { id: 'comHastes', nome: 'Com hastes' }, { id: 'comPratos', nome: 'Com pratos' }, { id: 'torta', nome: 'Torta' }],
    riscos: [linha(-0.16, -0.16, 0.16, -0.16, 0.16, 0.16, -0.16, 0.16, -0.16, -0.16), linha(0, 0, 0, 0.92), linha(0, 0, -0.8, -0.46), linha(0, 0, 0.8, -0.46), linha(-0.6, 0.1, 0.6, -0.1), linha(-0.1, -0.6, 0.1, 0.6), linha(-0.6, 0.1, -0.1, -0.6, 0.6, -0.1, 0.1, 0.6, -0.6, 0.1)],
  },
  geradorDeFora: {
    ...DA_BASE,
    barra: true,
    rotulo: 'Gerador de fora',
    artigo: 'um gerador de fora',
    tamanho: { largura: 3, altura: 1.8 },
    alturaDaSombra: 0.8,
    palavras: ['dieselpunk', 'fábrica', 'usina', 'gerador', 'energia', 'eletricidade', 'motor', 'ventoinha', 'fumaça', 'diesel', 'máquina', ...DE_FORA],
    versoes: [{ id: 'ligado', nome: 'Ligado' }, { id: 'antigo', nome: 'Antigo' }, { id: 'enferrujado', nome: 'Enferrujado' }],
    riscos: [QUADRO, linha(-0.88, -0.76, 0.88, -0.76, 0.88, 0.76, -0.88, 0.76, -0.88, -0.76), anel(-0.54, 0, 0.3, 0.5), anel(0.69, -0.48, 0.1, 0.17)],
  },
  caixaDeForca: {
    ...DA_BASE,
    rotulo: 'Caixa de força',
    artigo: 'uma caixa de força',
    tamanho: { largura: 1.4, altura: 1 },
    alturaDaSombra: 0.8,
    palavras: ['caixa de luz', 'energia', 'eletricidade', 'disjuntor', 'armário elétrico', 'quadro de força', 'choque', 'raio', 'curto', ...DE_FORA],
    versoes: [{ id: 'fechada', nome: 'Fechada' }, { id: 'aberta', nome: 'Aberta' }, { id: 'queimada', nome: 'Queimada' }],
    riscos: [linha(-0.86, -0.86, 0.86, -0.86, 0.86, 0.76, -0.86, 0.76, -0.86, -0.86), linha(0.1, -0.5, -0.18, -0.02, 0.06, -0.02, -0.1, 0.4)],
  },
  posteComCorrente: {
    ...DA_BASE,
    rotulo: 'Poste com corrente',
    artigo: 'um poste com corrente',
    tamanho: { largura: 3, altura: 0.6 },
    alturaDaSombra: 0.6,
    palavras: ['corrente', 'poste', 'balizador', 'corda', 'corrimão', 'cerca', 'escada', 'caminho', 'isolar', ...DE_FORA],
    versoes: [{ id: 'comCorrente', nome: 'Com corrente' }, { id: 'comCorda', nome: 'Com corda' }, { id: 'caida', nome: 'Caída' }],
    riscos: [anel(-0.86, 0, 0.09, 0.44), anel(0.86, 0, 0.09, 0.44), linha(-0.77, 0, -0.4, 0.4, 0, 0.5, 0.4, 0.4, 0.77, 0)],
  },
  posteDeAltoFalantes: {
    ...DA_BASE,
    rotulo: 'Poste de alto-falantes',
    artigo: 'um poste de alto-falantes',
    tamanho: { largura: 1.4, altura: 1.4 },
    alturaDaSombra: 1.6,
    palavras: ['alto-falante', 'alto falante', 'poste de alto-falante', 'corneta', 'megafone', 'som', 'sirene', 'aviso', 'poste', 'frostpunk', 'gelo', ...DE_FORA],
    versoes: [{ id: 'quatro', nome: 'Quatro cornetas' }, { id: 'dois', nome: 'Duas cornetas' }, { id: 'torto', nome: 'Torto' }, { id: 'comGelo', nome: 'Quatro cornetas, com gelo' }],
    riscos: [anel(0, 0, 0.2, 0.2), ...[0.35, 1.92, 3.49, 5.06].map((a) => linha(Math.cos(a) * 0.3, Math.sin(a) * 0.3, Math.cos(a - 0.45) * 0.9, Math.sin(a - 0.45) * 0.9, Math.cos(a + 0.45) * 0.9, Math.sin(a + 0.45) * 0.9, Math.cos(a) * 0.3, Math.sin(a) * 0.3))],
  },
  holofoteDeVigia: {
    ...DA_BASE,
    rotulo: 'Holofote de vigia',
    artigo: 'um holofote de vigia',
    tamanho: { largura: 1.8, altura: 1.8 },
    alturaDaSombra: 0.8,
    palavras: ['dieselpunk', 'bunker', 'fábrica', 'usina', 'holofote', 'refletor', 'vigia', 'luz', 'facho', 'varre', 'varredura', 'busca', 'guarda', 'noite', ...DE_FORA],
    versoes: [{ id: 'noTripe', nome: 'No tripé' }, { id: 'comGrade', nome: 'Com grade' }, { id: 'gasto', nome: 'Gasto' }, { id: 'quebrado', nome: 'Quebrado', semLuz: true }, { id: 'deBusca', nome: 'De busca, grande', tamanho: { largura: 2.4, altura: 2.4 } }],
    riscos: [linha(-0.44, -0.4, 0.44, -0.4, 0.44, 0.5, -0.44, 0.5, -0.44, -0.4), anel(0, 0.56, 0.44, 0.13), linha(-0.4, -0.4, -0.74, -0.44), linha(0.4, -0.4, 0.74, -0.44)],
  },
  heliceDeVento: {
    ...DA_BASE,
    rotulo: 'Hélice de vento',
    artigo: 'uma hélice de vento',
    tamanho: { largura: 4, altura: 4 },
    alturaDaSombra: 2,
    palavras: ['hélice', 'vento', 'cata-vento', 'catavento', 'moinho', 'turbina', 'eólica', 'energia', 'pás', 'girar', ...DE_FORA],
    versoes: [{ id: 'tresPas', nome: 'Três pás' }, { id: 'seisPas', nome: 'Muitas pás' }, { id: 'gasta', nome: 'Gasta' }, { id: 'quebrada', nome: 'Quebrada' }],
    riscos: [anel(0, 0, 0.5, 0.5), anel(0, 0, 0.14, 0.14), ...raios(3, 0.14, 0.95, 0.35), ...raios(3, 0.2, 0.95, 0.44)],
  },
  portaoDaBase: {
    ...DA_BASE,
    barra: true,
    rotulo: 'Portão da base',
    artigo: 'um portão da base',
    tamanho: { largura: 4, altura: 1.4 },
    alturaDaSombra: 1.4,
    palavras: ['portão', 'portão de base', 'entrada', 'porta', 'abrir', 'fechar', 'muro', 'barreira', 'arrombado', ...DE_FORA],
    versoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'aberto', nome: 'Aberto' }, { id: 'arrombado', nome: 'Arrombado' }],
    riscos: [linha(-0.98, -0.85, -0.48, -0.85, -0.48, 0.5, -0.98, 0.5, -0.98, -0.85), linha(0.98, -0.85, 0.48, -0.85, 0.48, 0.5, 0.98, 0.5, 0.98, -0.85), linha(-0.46, 0.6, 0.46, 0.6, 0.46, 0.94, -0.46, 0.94, -0.46, 0.6)],
  },
  muretaDaBase: {
    ...DA_BASE,
    barra: true,
    rotulo: 'Mureta da base',
    artigo: 'uma mureta da base',
    tamanho: { largura: 3, altura: 0.6 },
    alturaDaSombra: 0.5,
    palavras: ['barreira', 'mureta', 'muro baixo', 'muro', 'parapeito', 'barreira de base', 'divisória', ...DE_FORA],
    versoes: [{ id: 'lisa', nome: 'Lisa' }, { id: 'comPilares', nome: 'Com pilares' }, { id: 'gasta', nome: 'Gasta' }],
    riscos: [linha(-1, -0.7, 1, -0.7, 1, 0.7, -1, 0.7, -1, -0.7), linha(-1, 0.26, 1, 0.26), linha(-1, -0.26, 1, -0.26), linha(-0.33, -0.7, -0.33, 0.7), linha(0.33, -0.7, 0.33, 0.7)],
  },
  circuloDePouso: {
    ...REDONDA,
    mora: 'chao',
    rotulo: 'Círculo de pouso',
    artigo: 'um círculo de pouso',
    tamanho: { largura: 6, altura: 6 },
    alturaDaSombra: 0,
    palavras: ['heliponto', 'pouso', 'pista', 'helicóptero', 'aterrissar', 'dirigível', 'chão', 'marca no chão', 'emblema', 'imagem', ...DE_FORA],
    versoes: [{ id: 'comEmblema', nome: 'Com emblema' }, { id: 'comH', nome: 'Com H' }, { id: 'lisa', nome: 'Liso' }, { id: 'gasta', nome: 'Gasto' }, { id: 'imagemSua', nome: 'Imagem sua' }],
    riscos: [anel(0, 0, 0.98, 0.98), anel(0, 0, 0.84, 0.84), anel(0, 0, 0.72, 0.72), linha(-0.24, -0.38, -0.24, 0.38), linha(0.24, -0.38, 0.24, 0.38), linha(-0.24, 0, 0.24, 0)],
  },
  trepadeiraDeParede: {
    ...DA_BASE,
    rotulo: 'Trepadeira de parede',
    artigo: 'uma trepadeira de parede',
    tamanho: { largura: 3, altura: 1 },
    alturaDaSombra: 0.2,
    palavras: ['trepadeira', 'hera', 'planta', 'folhas', 'folhagem', 'cipó', 'muro', 'parede', 'jardim', 'ruína', ...DE_FORA],
    versoes: [{ id: 'cheia', nome: 'Cheia' }, { id: 'comFlores', nome: 'Com flores' }, { id: 'rala', nome: 'Rala' }, { id: 'seca', nome: 'Seca' }],
    riscos: [linha(-0.98, -0.75, 0.98, -0.75), linha(-0.8, -0.75, -0.86, 0.5), linha(-0.45, -0.75, -0.38, 0.85), linha(-0.1, -0.75, -0.16, 0.3), linha(0.28, -0.75, 0.34, 0.8), linha(0.66, -0.75, 0.6, 0.4), linha(0.92, -0.75, 0.88, 0.1)],
  },
  canosDeParede: {
    ...DA_BASE,
    rotulo: 'Canos de parede',
    artigo: 'uns canos de parede',
    tamanho: { largura: 3, altura: 0.7 },
    alturaDaSombra: 0.2,
    palavras: ['cano', 'canos de cobre', 'cano de cobre', 'canos de cobre de parede', 'cobre', 'tubo', 'tubulação', 'encanamento', 'registro', 'vazamento', 'vapor', 'parede', ...DE_FORA],
    versoes: [{ id: 'retos', nome: 'Retos' }, { id: 'comCurva', nome: 'Com curva' }, { id: 'comRegistro', nome: 'Com registro' }, { id: 'vazando', nome: 'Vazando' }],
    riscos: [linha(-1, -0.8, 1, -0.8), linha(-1, -0.46, 1, -0.46), linha(-1, 0.2, 1, 0.2), linha(-1, 0.76, 1, 0.76), linha(-0.4, -0.9, -0.4, 0.9), linha(0.4, -0.9, 0.4, 0.9)],
  },
  radiografia: {
    ...DA_BASE,
    epoca: 'moderno',
    grupo: 'necroterioELaboratorio',
    rotulo: 'Radiografia',
    artigo: 'uma radiografia',
    tamanho: { largura: 1, altura: 0.8 },
    alturaDaSombra: 0.1,
    palavras: ['raio x', 'raio-x', 'chapa', 'radiologia', 'osso', 'exame', 'negatoscópio', 'médico', 'clínica', 'parede', 'painel de luz'],
    versoes: [{ id: 'torax', nome: 'Tórax' }, { id: 'mao', nome: 'Mão' }, { id: 'cranio', nome: 'Crânio' }],
    riscos: [linha(-0.93, -0.92, 0.93, -0.92, 0.93, 0.92, -0.93, 0.92, -0.93, -0.92), linha(-0.54, -0.76, 0.54, -0.76, 0.54, 0.76, -0.54, 0.76, -0.54, -0.76), linha(0, -0.6, 0, 0.6), linha(-0.34, -0.3, 0.34, -0.3), linha(-0.36, 0, 0.36, 0), linha(-0.3, 0.28, 0.3, 0.28)],
  },
}
