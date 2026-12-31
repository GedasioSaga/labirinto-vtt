/**
 * OS CANOS E AS ENGRENAGENS (29/12/2026, o céu steampunk): as fichas do cano grosso, que se liga pela grade sem emenda, e da engrenagem de parede. O
 * cano fino e a engrenagem de chão já existiam e ganharam versões em `../versoes.ts`; os quatro moram no mesmo grupo do menu.
 */
import type { IdDoCanoOuEngrenagem } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DO_CANO = { redonda: false, epoca: 'ambas', grupo: 'canosEEngrenagens' } as const

export const FICHAS_DOS_CANOS: Readonly<Record<IdDoCanoOuEngrenagem, MovelDaArteNova>> = {
  canoGrosso: {
    ...DO_CANO,
    rotulo: 'Cano grosso',
    artigo: 'um cano grosso',
    tamanho: { largura: 1, altura: 1 },
    alturaDaSombra: 0.5,
    palavras: ['dieselpunk', 'óleo', 'fábrica', 'usina', 'cano', 'cano grosso', 'tubo', 'tubulação', 'encanamento', 'cotovelo', 'válvula', 'registro', 'vazamento', 'vapor', 'latão', 'cobre', 'steampunk'],
    versoes: [
      { id: 'reto', nome: 'Reto' }, { id: 'cotovelo', nome: 'Cotovelo' }, { id: 'juncaoEmT', nome: 'Junção em T' }, { id: 'cruz', nome: 'Cruz' }, { id: 'comValvula', nome: 'Com válvula' },
      { id: 'comRegistro', nome: 'Com registro' }, { id: 'juntaVazando', nome: 'Junta vazando' }, { id: 'bocaAberta', nome: 'Boca aberta' }, { id: 'vazandoOleo', nome: 'Vazando óleo' },
    ],
    riscos: [linha(-1, -0.72, 1, -0.72), linha(-1, 0.72, 1, 0.72), linha(-0.14, -0.82, 0.14, -0.82, 0.14, 0.82, -0.14, 0.82, -0.14, -0.82)],
  },
  engrenagemDeParede: {
    ...DO_CANO,
    redonda: true,
    rotulo: 'Engrenagem de parede',
    artigo: 'uma engrenagem de parede',
    tamanho: { largura: 2, altura: 2 },
    alturaDaSombra: 0,
    palavras: ['engrenagem', 'engrenagens', 'roda dentada', 'dente', 'parede', 'mecanismo', 'relógio', 'clockpunk', 'steampunk'],
    versoes: [
      { id: 'media', nome: 'Média' }, { id: 'pequena', nome: 'Pequena', tamanho: { largura: 1, altura: 1 } }, { id: 'grande', nome: 'Grande', tamanho: { largura: 4, altura: 4 } },
      { id: 'gigante', nome: 'Gigante', tamanho: { largura: 6, altura: 6 } }, { id: 'conjunto', nome: 'Conjunto de três', tamanho: { largura: 4, altura: 3 } }, { id: 'quebrada', nome: 'Quebrada' },
    ],
    riscos: [anel(0, 0, 0.92, 0.92), anel(0, 0, 0.7, 0.7), anel(0, 0, 0.2, 0.2), linha(-0.7, 0, 0.7, 0), linha(0, -0.7, 0, 0.7)],
  },
}
