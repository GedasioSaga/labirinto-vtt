/**
 * AS ZONAS DA CIDADE (Cidade viva, parte 2, B1; plano `docs/planos/cidade-viva/PARTE-2-ZONAS-POPULACAO-CONTINENTE.md`,
 * decisão 3). Zona = USO + PADRÃO:
 * - o uso dá o que a gente faz (`FAZERES_DA_GENTE`), a % por hora, o lugar da roupa de hoje e os ofícios do censo;
 * - o padrão dá a roupa (a paleta), a fachada (só o id: o desenho é da parte A) e quantos moram por casa.
 * A zona troca qualquer valor só nela (`valoresDaZona`; ausente = o da tabela).
 *
 * Os 6 bairros do protótipo aprovado (`docs/design/imersao/populacao/cidade.js` e `censo.js`) valem como estão:
 * Mercado = comércio médio, Porto, Templo, Quartel = militar, Nobreza = moradia rica e Favela = moradia pobre. O que
 * nem o protótipo nem a parte 2 definem está marcado PALPITE.
 *
 * O `lugar` aponta para os `LUGARES_DA_GENTE` de hoje (`lib/vida/gente/lugar.ts`), sem mudar o número antigo da
 * aparência: pôr o padrão nesse número é da B4. Nenhum uso aponta para `castelo` (ele segue vindo dos objetos da sala).
 *
 * Pura: só tipos. Quem chamará: a aba População (B3) e o efetivo com o pincel de zona (B4).
 */

import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import type { FazerDaGente, GenteNaHora, PassagemDaGente, SentaDaGente, SustoDaGente } from '../../types/mapa/genteDeFundo'
import type { BalancoDaGente, LugarDaGente } from '../../types/mapa/vida'
import type { UsoDaZona, Zona } from '../../types/populacao'

/** O que o uso dá a toda zona dele. */
export interface TabelaDoUso {
  readonly fazer: FazerDaGente
  readonly porHora: Readonly<GenteNaHora>
  /** A roupa do lugar de hoje. */
  readonly lugar: LugarDaGente
  /** Quanto o uso pesa na repartição dos moradores, vezes os moradores por casa do padrão (`pesoDaZona`). */
  readonly peso: number
  readonly oficios: Readonly<Record<Epoca, readonly string[]>>
}

/** As roupas do padrão (o id que o desenho lê, B4). */
export type RoupaDoPadrao = 'fina' | 'comum' | 'gasta'
/** As fachadas do padrão (o id que a parte A lê; o desenho é dela). PALPITE: a parte 2 só diz que o padrão dá a fachada. */
export type FachadaDoPadrao = 'nobre' | 'comum' | 'simples'

/** O que o padrão dá a toda zona dele. */
export interface TabelaDoPadrao {
  readonly roupa: { readonly id: RoupaDoPadrao; readonly paleta: readonly string[] }
  readonly fachada: FachadaDoPadrao
  readonly moradoresPorCasa: number
}

const hora = (dia: number, tarde: number, noite: number): Readonly<GenteNaHora> => ({ ligada: true, dia, tarde, noite })

/**
 * Os 10 usos. Os pesos são PALPITE: os 6 bairros do protótipo repartem 5.000 na mesma ordem do `censo.js` (Favela
 * 1.625, Porto pobre 1.137, Mercado 866, Nobreza 722, Templo e Quartel 325; lá, 1.400, 1.300, 1.100, 500, 400 e 300).
 */
export const TABELA_DOS_USOS: Readonly<Record<UsoDaZona, TabelaDoUso>> = {
  moradia: {
    fazer: 'passeia',
    // PALPITE: entre a Nobreza (60/100/40) e a Favela (80/100/60) do protótipo.
    porHora: hora(70, 100, 50),
    lugar: 'cidade',
    peso: 10,
    // Os da Nobreza e os da Favela do protótipo, juntos (o ofício vem do uso; a parte 2 não separa por padrão).
    oficios: {
      medieval: ['mordomo', 'dama de companhia', 'cocheiro', 'preceptora', 'jardineiro', 'cozinheira do solar', 'catador', 'lavadeira', 'curandeira', 'menino de recado', 'costureira', 'pedinte'],
      // PALPITE.
      moderno: ['porteiro', 'diarista', 'aposentada', 'estudante', 'motorista de aplicativo', 'cuidadora de idosos', 'manicure', 'entregador', 'desempregado', 'dona de casa'],
    },
  },
  comercio: {
    fazer: 'passeia',
    porHora: hora(100, 70, 10),
    lugar: 'cidade',
    peso: 8,
    oficios: {
      medieval: ['quitandeira', 'açougueiro', 'tecelã', 'carregador', 'vendedor de especiarias', 'oleira', 'aprendiz de padeiro', 'cambista'],
      // PALPITE.
      moderno: ['caixa de supermercado', 'vendedora de loja', 'camelô', 'gerente de banco', 'balconista', 'repositor', 'feirante', 'segurança de shopping'],
    },
  },
  porto: {
    fazer: 'trabalha',
    porHora: hora(100, 80, 30),
    lugar: 'porto',
    peso: 7,
    oficios: {
      medieval: ['estivador', 'pescadora', 'remendeira de redes', 'marinheiro de folga', 'calafate', 'vendedor de sal', 'barqueiro', 'contrabandista (diz que é pescador)'],
      // PALPITE.
      moderno: ['estivador', 'operador de guindaste', 'pescadora', 'despachante aduaneiro', 'marinheiro', 'conferente de carga', 'caminhoneiro', 'fiscal da alfândega'],
    },
  },
  obra: {
    fazer: 'trabalha',
    // PALPITE: obra para à noite.
    porHora: hora(100, 60, 0),
    lugar: 'oficina',
    peso: 2,
    // PALPITE.
    oficios: {
      medieval: ['pedreiro', 'carpinteiro', 'servente', 'mestre de obras', 'canteiro', 'aguadeiro'],
      moderno: ['pedreiro', 'servente', 'mestre de obras', 'eletricista', 'engenheira civil', 'armador'],
    },
  },
  parque: {
    fazer: 'passeia',
    // PALPITE.
    porHora: hora(80, 100, 20),
    lugar: 'cidade',
    peso: 1,
    // PALPITE.
    oficios: {
      medieval: ['jardineiro', 'menestrel', 'vendedor de castanhas', 'guarda do jardim', 'tratador de cavalos'],
      moderno: ['jardineiro', 'pipoqueiro', 'personal trainer', 'gari', 'guarda municipal', 'passeador de cães'],
    },
  },
  industria: {
    fazer: 'trabalha',
    // PALPITE.
    porHora: hora(100, 90, 30),
    lugar: 'oficina',
    peso: 5,
    // PALPITE.
    oficios: {
      medieval: ['ferreiro', 'curtidor', 'tintureira', 'moleiro', 'vidreiro', 'fundidor', 'cordoeiro'],
      moderno: ['operário', 'soldador', 'torneiro mecânico', 'operadora de máquina', 'técnico de manutenção', 'supervisor de turno'],
    },
  },
  templo: {
    fazer: 'assiste',
    porHora: hora(60, 100, 20),
    lugar: 'templo',
    peso: 3,
    oficios: {
      medieval: ['acólito', 'peregrina', 'coveiro', 'irmã de caridade', 'sineiro', 'copista', 'mendigo da escadaria'],
      // PALPITE.
      moderno: ['padre', 'freira', 'sacristão', 'pastor', 'fiel', 'coveiro', 'zeladora da igreja'],
    },
  },
  militar: {
    fazer: 'trabalha',
    porHora: hora(100, 100, 70),
    lugar: 'militar',
    peso: 3,
    oficios: {
      medieval: ['soldado', 'cabo da guarda', 'ferrador', 'cozinheira do quartel', 'sentinela', 'recruta', 'escrivão da guarda'],
      // PALPITE.
      moderno: ['soldado', 'cabo', 'sargento', 'recruta', 'cozinheira do quartel', 'motorista do quartel', 'sentinela'],
    },
  },
  campo: {
    fazer: 'trabalha',
    // PALPITE: a lavoura começa cedo e para ao escurecer.
    porHora: hora(100, 60, 0),
    lugar: 'campo',
    peso: 4,
    // PALPITE.
    oficios: {
      medieval: ['lavrador', 'pastora', 'ceifeiro', 'moleiro', 'vaqueiro', 'colhedora de uvas', 'servo da gleba'],
      moderno: ['agricultor', 'tratorista', 'boia-fria', 'veterinária', 'vaqueiro', 'caseiro de sítio'],
    },
  },
  servico: {
    // PALPITE: hospital, escola, delegacia e prefeitura têm balcão e espera.
    fazer: 'fila',
    porHora: hora(100, 60, 20),
    lugar: 'cidade',
    peso: 3,
    // PALPITE (o moderno é a campanha de investigação de hoje).
    oficios: {
      medieval: ['escrivão', 'cobrador de impostos', 'boticário', 'mestre-escola', 'pregoeiro', 'carcereiro', 'físico'],
      moderno: ['enfermeira', 'médico plantonista', 'professora', 'escrivão de polícia', 'investigador', 'recepcionista', 'servidor da prefeitura'],
    },
  },
}

/**
 * Os 3 padrões. As paletas são as do protótipo (Nobreza, Mercado, Favela). Os moradores por casa: o médio é o do
 * protótipo (cada casa do pincel livre vale 6); o rico e o pobre são PALPITE.
 */
export const TABELA_DOS_PADROES: Readonly<Record<PadraoDaZona, TabelaDoPadrao>> = {
  rico: { roupa: { id: 'fina', paleta: ['#6b4a8a', '#2f4f6f', '#8a2f3f', '#b08d3a', '#3f5f4f'] }, fachada: 'nobre', moradoresPorCasa: 4 },
  medio: { roupa: { id: 'comum', paleta: ['#9a5b45', '#a88a46', '#6f7d48', '#8a4c58', '#b07a3e'] }, fachada: 'comum', moradoresPorCasa: 6 },
  pobre: { roupa: { id: 'gasta', paleta: ['#7a6a52', '#6a5a48', '#8a7a62', '#5a5048', '#7b6d5e'] }, fachada: 'simples', moradoresPorCasa: 9 },
}

/** Os ofícios que o censo sorteia para quem mora numa zona deste uso. */
export function oficiosDoUso(uso: UsoDaZona, epoca: Epoca): readonly string[] {
  return TABELA_DOS_USOS[uso].oficios[epoca]
}

/** O que vale numa zona: o da tabela, trocado pelos opcionais dela. */
export interface ValoresDaZona {
  fazer: FazerDaGente
  porHora: Readonly<GenteNaHora>
  lugar: LugarDaGente
  moradoresPorCasa: number
  roupa: TabelaDoPadrao['roupa']
  fachada: FachadaDoPadrao
  /*
   * A gente da zona (parte 6, fatia b): sem valor na tabela, porque ausente = o de cada sala (`efetivo.ts` decide). Vêm
   * como estão na zona.
   */
  lotacao: number | undefined
  ligada: boolean | undefined
  senta: Readonly<SentaDaGente> | undefined
  susto: Readonly<SustoDaGente> | undefined
  balanco: Readonly<BalancoDaGente> | undefined
  passagem: Readonly<PassagemDaGente> | undefined
}

type ZonaComTrocas = Pick<Zona, 'uso' | 'padrao' | 'fazer' | 'porHora' | 'moradoresPorCasa' | 'lotacao' | 'ligada' | 'senta' | 'susto' | 'balanco' | 'passagem'>

/**
 * Os valores da zona: o fazer, a % por hora e os moradores por casa dela valem só nela; desligado = o do padrão. A
 * gente da zona (lotação, liga, senta, susto, balanço) vem como está: ausente = cada sala com a sua.
 */
export function valoresDaZona(zona: ZonaComTrocas): ValoresDaZona {
  const uso = TABELA_DOS_USOS[zona.uso]
  const padrao = TABELA_DOS_PADROES[zona.padrao]
  const porCasa = zona.moradoresPorCasa
  return {
    fazer: zona.fazer ?? uso.fazer,
    porHora: zona.porHora ?? uso.porHora,
    lugar: uso.lugar,
    moradoresPorCasa: porCasa !== undefined && porCasa.ligado ? porCasa.valor : padrao.moradoresPorCasa,
    roupa: padrao.roupa,
    fachada: padrao.fachada,
    lotacao: zona.lotacao,
    ligada: zona.ligada,
    senta: zona.senta,
    susto: zona.susto,
    balanco: zona.balanco,
    passagem: zona.passagem,
  }
}

/** O peso da zona na repartição dos moradores: o do uso vezes quantos moram por casa nela. */
export function pesoDaZona(zona: ZonaComTrocas): number {
  return TABELA_DOS_USOS[zona.uso].peso * valoresDaZona(zona).moradoresPorCasa
}
