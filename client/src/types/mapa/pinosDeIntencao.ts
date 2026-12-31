/**
 * O PINO DE INTENÇÃO (31/12/2026): o que o pino novo tem a mais que o de antes. Tudo opcional: pino sem `estilo` é o de antes, com o desenho,
 * o painel e o efeito dele. A conta mora em `regras/pinos/`; a leitura tolerante, em `lib/doMapFile/pinosDeIntencaoDoArquivo.ts`.
 *
 * Nenhum campo de antes foi repetido: o nome é `Pin.nome`, o texto é `description`, a foto é `image`, a cor é `cor`, o tamanho é `escala`,
 * preso é `locked`, "só eu" é `secret`, a palavra é `segredo`, a viagem é `kind: 'viagem'` e a loja é `loja`.
 */
import type { AutomacaoDoAcionavel } from './automacao'

export type IntencaoDoPino = 'algo' | 'pista' | 'tesouro' | 'perigo' | 'passagem' | 'alguem' | 'loja' | 'missao' | 'nota' | 'som' | 'emboscada'
export type FormaDoPino = 'alfinete' | 'placa' | 'bandeira' | 'lacre' | 'cristal' | 'papel' | 'runa' | 'moeda' | 'brilho'
export type MaterialDoPino = 'esmalte' | 'latao' | 'ferro' | 'madeira' | 'pedra' | 'vidro'
/** As camadas DOS PINOS: não são as camadas do mapa. Cada uma tem duas chaves: "eu vejo" e "eles veem". */
export type GrupoDePinos = 'geral' | 'pistas' | 'segredos' | 'comercio'

/** A cara do pino. Vai à jogadora campo a campo, sem a `intencao`. */
export interface EstiloDoPino {
  intencao: IntencaoDoPino
  forma: FormaDoPino
  material: MaterialDoPino
  /** O id do ícone (`regras/pinos/icones.ts`). */
  icone: string
  /** A foto do pino no lugar do ícone. */
  fotoNaCabeca?: true
  /** O nome não aparece embaixo dele no mapa. */
  semNome?: true
  semSombra?: true
  /** Sem a brisa de vez em quando. */
  parado?: true
}

/** "Assim que tal coisa": o começo de uma frase do pino. */
export type QuandoDoPino =
  | { tipo: 'clicar' }
  /** Chegar a `casas` casas dele; 0 = pisar nele. */
  | { tipo: 'perto'; casas: number }
  /** Entrar na sala `area`. */
  | { tipo: 'entrar'; area: string }
  | { tipo: 'ver' }
  /** Depois que o pino `pino` for usado. */
  | { tipo: 'depois'; pino: string }
  /** Depois de `minutos` com a sala aberta. */
  | { tipo: 'minutos'; minutos: number }
  | { tipo: 'mestre' }

/** Uma frase: quando, o quê (a lista do motor da automação) e para quem. "Só uma vez" é o `deNovo: 'nada'` da lista. */
export interface FraseDoPino {
  id: string
  ligada: boolean
  quando: QuandoDoPino
  paraTodos?: true
  lista: AutomacaoDoAcionavel
}

/** O que o pino faz e para quem ele existe. SÓ DO MESTRE: nunca sai no recorte. */
export interface RegraDoPino {
  /** O nome que só o mestre lê. */
  lembrete?: string
  /** A camada de pinos. Ausente = "Lugares". */
  grupo?: GrupoDePinos
  /** Só estas fichas o recebem. Ausente = todas. */
  soPara?: string[]
  /** Só quem tem esta perícia ou este item sabe que ele existe. */
  pedeTer?: string
  /** As fichas que têm o que `pedeTer` pede, achadas na hora. Nunca no arquivo. */
  podem?: readonly string[]
  /** Não aparece até alguém chegar a `casas` casas; 0 = só quando uma frase o fizer aparecer. */
  escondido?: { casas: number }
  /** Depois de usado: some, ou vira lembrança. Ausente = fica, com cara de usado. */
  depois?: 'some' | 'lembranca'
  /** Trancado até quem toca ter este item na mochila. */
  pedeItem?: string
  frases?: FraseDoPino[]
}

/** O que já aconteceu com o pino na mesa. SÓ DO MESTRE; quem escreve é a sessão, fora do Ctrl+Z. Sempre id de FICHA. */
export interface PinoNaMesa {
  acharam?: string[]
  abriram?: string[]
  usado?: true
  destrancado?: true
  resolvido?: true
  /** A nota de cada uma: ficha → texto. Só ela e o mestre leem. */
  notas?: Record<string, string>
}

export type EstadoDoPinoNaTela = 'novo' | 'visto' | 'usado' | 'lembranca'

/** SÓ NO RECORTE DA JOGADORA: como ELA está com o pino. Nunca no arquivo. */
export interface PinoNaTela {
  estado: EstadoDoPinoNaTela
  resolvido?: true
  trancado?: true
  nota?: string
}

/** As duas chaves das camadas de pinos, e o "sem montes". Ausente = tudo ligado. Só do mestre. */
export interface PinosDoMapa {
  grupos?: Partial<Record<GrupoDePinos, { oculto?: true; semEles?: true }>>
  semMontes?: true
}

/** Quem vê o fio: só o mestre, elas por onde passaram, ou também quantos faltam. */
export type MostrarATrilha = 'mestre' | 'fio' | 'conta'

/** UM CAMINHO de pistas. A trilha que cruza cenas tem o mesmo `id` e a numeração seguida em cada mapa. Só do mestre. */
export interface TrilhaDePinos {
  id: string
  nome: string
  cor: string
  mostrar: MostrarATrilha
  passos: { pinId: string; n: number }[]
}

/** SÓ NO RECORTE DA JOGADORA: o fio pelos pinos que ela já abriu. `total` só quando o mestre escolheu contar. */
export interface FioDePinos {
  nome: string
  cor: string
  pontos: string[]
  total?: number
}
