/**
 * A tabela das mecânicas à mão (`MECANICAS_A_MAO`, uma linha por `cartaoId`) e as constantes que as
 * linhas usam. Saiu de `mecanicasAMao.ts` no corte da Fase 3: a fachada reexporta os nomes públicos
 * e só ela (com `consulta`) lê a tabela; o resto do app importa da fachada, como sempre.
 */

import type { SeloDoGolpe } from '../combate'
import { NOME_DA_CURA_REDUZIDA } from '../condicoes'
import type { CdDaDisputa } from '../disputa'
import type { OpcaoDaPergunta, PerguntaNaHora } from '../perguntaNaHora'
import type { SeloDasRespostasAMao, MudancaDaResposta, RespostaVetadaAMao, MecanicaAMao } from './tipos'

const ATORDOADO_1: SeloDoGolpe = { nome: 'Atordoado', turnos: 1, natureza: 'debuff' }

/**
 * O selo da bala de prata (o Vincent e qualquer bala que fale de prata, `seloDaBala`): a Cura reduzida
 * (25/11/2026, no lugar do lembrete "Ferido por prata"), com o corte da condição (metade). Sem turnos:
 * até o fim da batalha (os selos somem com ela) ou até o mestre tirar.
 */
export const SELO_DA_PRATA: SeloDoGolpe = { nome: NOME_DA_CURA_REDUZIDA, turnos: null, natureza: 'debuff' }

const SIM_OU_NAO: readonly OpcaoDaPergunta[] = [
  { valor: 'nao', rotulo: 'Não' },
  { valor: 'sim', rotulo: 'Sim' },
]

/** Aira: quantos turnos o aliado fica com a Bênção (a Bênção e A Luz do Sol perguntam). */
const PERGUNTA_DOS_TURNOS_DA_BENCAO: PerguntaNaHora = { chave: 'turnos', texto: 'Quantos turnos o aliado fica com a Bênção?', para: 'quemUsa', tipo: 'numero', minimo: 1, maximo: 99 }

/** Aira: o Status Físico que ganha os 20% do Espírito dela (os físicos do livro). */
const PERGUNTA_DO_FISICO_DA_BENCAO: PerguntaNaHora = {
  chave: 'fisico',
  texto: 'Qual Status Físico ganha a Bênção?',
  para: 'quemUsa',
  tipo: 'opcoes',
  opcoes: [
    { valor: 'forca', rotulo: 'Força' },
    { valor: 'agilidade', rotulo: 'Agilidade' },
    { valor: 'percepcao', rotulo: 'Percepção' },
    { valor: 'resistencia', rotulo: 'Resistência' },
  ],
}

/** O nome do selo da Bênção de uma Raposa: o comportamento dele (o aliado cura 10% do dano que causa) mora na tabela de selos (`condicoes.ts`). */
export const NOME_DA_BENCAO_DA_RAPOSA = 'Bênção de uma Raposa'

const SELO_DA_BENCAO: SeloDasRespostasAMao = { nome: NOME_DA_BENCAO_DA_RAPOSA, natureza: 'buff', turnosDe: 'turnos', mod: { atributoDe: 'fisico', formula: 'Espírito * 0,2' } }

/** F2 (revisão da fatia D): o selo de quem está no Campo de Contenção do Vagn; o comportamento (reage com desvantagem, o lembrete do teste) mora na tabela de selos (`condicoes.ts`). */
export const NOME_DO_PRESO_NO_CAMPO = 'Preso no Campo de Contenção'

/** F2b: o selo de quem falhou no teste da Atração Relâmpago; o lembrete (puxado até o Vagn, vulnerável) mora em `condicoes.ts`. */
export const NOME_DO_PUXADO_PELA_ATRACAO = 'Puxado pela Atração'

/** F2 (fatia D): o cartão da Ignição do Vagn (a forma que veta o fogo e cujos Usos contam os ataques adicionais). */
const IGNICAO_DO_VAGN = 'cart_8ea9d2d5-f1ac-4d11-9a55-0feb66c75415'

/** F2b: a Ignição do Siegfried (mesma regra da do Vagn: veta o fogo, 2 ataques adicionais por batalha, Velocidade ×1,2). */
const IGNICAO_DO_SIEG = 'cart_d6374db1-54d6-4859-9938-1765e2684c38'

/** F2b (Ignição, resposta do Vagn): "o atributo de velocidade vai receber o buff de 1.2x". */
const FATOR_DA_IGNICAO = 1.2

/** Imbuir Fogo (Controle do Fogo da raça): interruptor na mira, +10 de dano, sem custo (Vagn e Siegfried). */
/** B10h do balanceador: o fogo é escolha de quem usa (`escolha`): o robô Esperto pesa a fórmula que ele troca (o do Vagn). */
const PERGUNTA_DO_FOGO: PerguntaNaHora = { chave: 'fogo', texto: 'Imbuir fogo? (+10 de dano)', para: 'quemUsa', tipo: 'opcoes', opcoes: SIM_OU_NAO, escolha: true }

/** F2b: o fogo do Siegfried soma por cima da fórmula (a arma que ele escolhe na mira muda a base; o +10 fica). */
const FOGO_SOMA_10: MudancaDaResposta = { chave: 'fogo', valor: 'sim', soma: 10 }

/** "apagado com a Ignição ligada": a Ignição tira o Controle do Fogo. */
function fogoVetadoCom(formaId: string): RespostaVetadaAMao {
  return { chave: 'fogo', valor: 'sim', formaId, motivo: 'Com a Ignição ligada não dá para imbuir fogo' }
}

/** F2b: as 5 técnicas do Siegfried com o extra "Embuir Fogo: Sim" na ficha real (CAÇA, Balmung, Gram, Gilgamesh, Yamato). */
const FOGO_DO_SIEG = { perguntas: [PERGUNTA_DO_FOGO], respostasMudam: [FOGO_SOMA_10], respostaVetada: fogoVetadoCom(IGNICAO_DO_SIEG) } satisfies Partial<MecanicaAMao>

/** Respostas de 08/11 (depois da F2): os Pontos de Proficiência em Fruta do Vagn. */
const PROFICIENCIA_EM_FRUTA_DO_VAGN = 1

/**
 * A CD da fruta do Vagn (Mecânicas gerais da fruta): sem carga, 10 +
 * Proficiência em Fruta (1) + mod. de ESP dele; com carga a tabela troca: 1 =
 * CD 11, 2 = CD 14, 3 = acerta sem teste. O Campo de Contenção e a Atração
 * Relâmpago usam esta mesma CD.
 */
const CD_DA_FRUTA_DO_VAGN: CdDaDisputa = {
  tipo: 'porCarga',
  semCarga: { tipo: 'formula', base: 10, mais: PROFICIENCIA_EM_FRUTA_DO_VAGN, atributoId: 'espirito' },
  cargas: [11, 14, 'acerta'],
}

/** F2b (Projeção Letal, respostas de 08/11): a linha reta tem 6 casas. */
const ALCANCE_DA_PROJECAO = 6

/** F2b (A Caçada Começa): "5 turnos" = 5 vezes do Alexei depois da vez em que ativou. */
const VEZES_DA_CACADA = 5

/** Recuperação Espantosa (May; Guilherme segue a regra dela): o mestre decide quando e com quanto HP volta. */
const AVISO_DA_RECUPERACAO = 'Recuperação Espantosa: caiu a 0. Mestre, decida em quantos turnos volta e com quanto HP (1 vez por batalha).'

/** F2 (fatia F): a Melodia do Siegfried (a passiva do "+20 contra o analisado", que a evolução da CAÇA pede). */
const MELODIA_DO_SIEG = 'cart_bb6d363f-449f-4fc1-bbe5-fac6589f2301'

/** F2 (fatia F): o selo da redoma da Orquídea; o comportamento (zera a Percepção, sai no próximo golpe, o lembrete) mora em `condicoes.ts`. */
export const NOME_DA_REDOMA = 'Redoma da Orquídea'

/** F2 (fatia E): o prefixo da chave da linha da raça e da linha da ficha (`chavesDoDono`). */
export const CHAVE_DA_RACA = 'raca:'

export const CHAVE_DA_FICHA = 'ficha:'

/** Ryoko: a Fúria do Dragão (uma em cada Parte) liga a Parte seguinte; sem dano e sem alvo. */
const FURIA_DO_DRAGAO: MecanicaAMao = { nome: 'Fúria do Dragão (Ryoko)', dano: '-', semAlvo: true, sobeDeParte: true }

/** Ryoko: a Grande Fissura (uma em cada Parte) é golpe corpo a corpo (socos e chutes): soma o +20 de Ogro. */
const GRANDE_FISSURA: MecanicaAMao = { nome: 'Grande Fissura (Ryoko)', corpoACorpo: { somaDaRaca: true } }

/** Ryoko: as Partes da Forma Híbrida ligam em ordem, uma por vez. */
const PARTE_DA_FORMA_HIBRIDA: MecanicaAMao = { nome: 'Forma Híbrida (Ryoko)', partesEmOrdem: true }

/** A tabela. A chave é o `cartaoId` da técnica na ficha real (ou a da raça e a da ficha, F2 fatia E). */
export const MECANICAS_A_MAO: Readonly<Record<string, MecanicaAMao>> = {
  // Ogro (raça; respostas da Ryoko): −30% em todo dano recebido (nos outros ogros, menos o dano verdadeiro: o app ainda não
  // marca golpe de dano verdadeiro, então vale em tudo); +20 no Atacar e nas técnicas corpo a corpo que não escrevem o +20;
  // os outros ogros só Defendem. Vantagem corpo a corpo: no golpe corpo a corpo o app pergunta se o alvo reage com
  // desvantagem; defendendo, quem reage escolhe "Vantagem" no dado da caixa (já existe para todos).
  [`${CHAVE_DA_RACA}ogro`]: {
    nome: 'Ogro (raça)',
    raca: { reducao: { nome: 'Superioridade do Ogro', porcento: 30 }, somaCorpoACorpo: 20, soDefende: true },
    emTodoGolpe: {
      pergunta: { chave: 'vantagemDeOgro', texto: 'Vantagem de Ogro: o alvo reage com desvantagem?', para: 'quemUsa', tipo: 'opcoes', opcoes: SIM_OU_NAO },
      valor: 'sim',
      dano: 0,
      custoEmSp: 0,
      rotulo: 'vantagem de Ogro',
      soCorpoACorpo: true,
      desvantagemNoAlvo: true,
    },
  },
  // Ryoko: "Só ela não tem isso, ela pode esquivar normal" (o Orgulho dos Ogros não vale nela).
  [`${CHAVE_DA_FICHA}pers_7479adc1-5276-4b27-8adb-394f39463d58`]: { nome: 'Ryoko D. Violet (esquiva normal)', esquivaNormal: true },
  // Ryoko: o +20 escrito no Chute já é o de Ogro (não soma de novo); os 25 de queimadura entram no mesmo golpe (campo Dano).
  'cart_b0bc47ef-4a3e-4ccc-8650-8c26b823b5c6': { nome: 'Chute do Dragão (Ryoko)', corpoACorpo: { somaDaRaca: false } },
  // Ryoko: Ação Completa, 35 SP (a ficha); "ignorando sua defesa" = pula o Escudo (o alvo ainda reage); corpo a corpo, + 20 de Ogro.
  'cart_bd88bb1b-2c2d-4b48-af1a-b50bd0009f03': { nome: 'Golpe de Chifres (Ryoko)', perfurante: true, corpoACorpo: { somaDaRaca: true } },
  // Ryoko: come o golpe de FOGO ou EXPLOSÃO, "o MESTRE CONFIRMA": só o mestre usa a reação (o jogador vê o botão apagado e pede a ele).
  // Anula e 20% do que chegava (antes do −30%) vira vida. Vale também contra Overload e Surpresa (o golpe espera a reação dela).
  'cart_f9a3ebf3-cc68-4892-9e90-75b3a1bdc947': {
    nome: 'Recuperação de forças (Ryoko)',
    reacao: {
      saidas: [{ saida: 'esquiva', rotulo: 'come o fogo', noAlvo: 'esquiva', fator: 0, curaDoQueChega: 20 }],
      contraOverload: true,
      contraSurpresa: true,
      soOMestre: 'Só o mestre usa: peça a ele, que confirma se o golpe é de fogo ou explosão',
    },
  },
  'cart_5b1f2e01-5ed4-4fb1-aa28-46b533b54521': PARTE_DA_FORMA_HIBRIDA,
  'cart_82959662-3d4b-4715-99e9-675856c1fcfa': PARTE_DA_FORMA_HIBRIDA,
  'cart_8db149cc-a1e0-4c61-a064-8a4b836d7c12': PARTE_DA_FORMA_HIBRIDA,
  'cart_d2b48141-2b42-474b-9003-27b40f38c174': FURIA_DO_DRAGAO,
  'cart_7fa7e21f-8085-4410-95c7-9ca8dd03b8fb': FURIA_DO_DRAGAO,
  'cart_ba677726-fba0-439a-a35f-66fdea245a08': FURIA_DO_DRAGAO,
  'cart_59843628-cd2c-4368-a45b-d353524c7a3b': GRANDE_FISSURA,
  'cart_0fbab5c6-e8c2-4ff7-ace2-4b927e37c763': GRANDE_FISSURA,
  'cart_2ee09460-6332-49b4-9a03-7e18ae5427a0': GRANDE_FISSURA,
  // Vincent: contra QUALQUER ataque, só como Esquiva (a marca no atacante vem só com ela).
  'cart_5ef11e05-c73e-4972-a432-9fc23a6641ef': { nome: 'Passo de Valsa (Vincent)', reacao: { saidas: [{ saida: 'esquiva', rotulo: 'esquiva e marca', noAlvo: 'esquiva', fator: 0 }] } },
  // Vincent: 1 alvo; "Dano Perfurante" vai direto no HP (o perfurante já sai do texto).
  'cart_206aa17a-dc52-472b-adab-8cd4c71638b0': { nome: 'Desenhar o alvo (Vincent)', tetoDeAlvosComDano: 1 },
  // Vincent: a Bala de Prata (tipo de bala da Rosa Fúnebre: + metade da Percepção, 55 + 17 = 72) deixa a Cura reduzida em quem
  // ela acerta (25/11/2026: antes o lembrete "Ferido por prata"); toda cura nele já vem pela metade.
  'cart_e41ee968-7a05-4591-a003-6900a6482e91': { nome: 'Bala de Prata (Vincent)', selo: SELO_DA_PRATA },
  // Jimboy: depois do acerto, d20 + FOR (vantagem da Força Superior) contra d20 + RES do alvo; só atordoa se vencer.
  'cart_8d2a46e7-afa7-4b7a-bbaf-53ef36cb1669': {
    nome: 'Corta Cenoura (Jimboy)',
    disputa: { quando: 'acerto', testa: 'quemUsa', rola: { atributoId: 'forca', vantagem: 'vantagem' }, contra: { tipo: 'rolagem', quem: { atributoId: 'resistencia' } }, seQuemUsaVence: { selo: ATORDOADO_1 } },
  },
  // Guilherme: o alvo testa RES contra CD 11 ao usar (o teste é a defesa: sem reação); se passar, nada acontece e a Explosão não gasta
  // (volta o SP e o uso). Falhou: 10% da vida ATUAL dele (o host calcula; o jogador só vê o dano) direto no HP, e os debuffs dele dobram.
  'cart_14ed4fb4-817c-41ea-a417-517ece9782ed': {
    nome: 'Explosão (Guilherme)',
    semReacao: true,
    perfurante: true,
    disputa: {
      quando: 'uso',
      testa: 'alvo',
      rola: { atributoId: 'resistencia' },
      contra: { tipo: 'cd', cd: { tipo: 'fixa', cd: 11 } },
      seQuemUsaVence: { dobraOsDebuffs: true },
      seQuemUsaPerde: { devolveOCusto: true },
    },
  },
  // Guilherme: na reação, 1d20 + o maior modificador entre FOR e AGI (o app soma); 10 ou mais anula todo o dano.
  // Manter o Giro: fica ligado, cobra 30 SP no começo de cada vez dele (Aplicar / pular); a recarga 3 só começa quando ele para.
  'cart_4a5b6f4f-87d3-49f5-aafa-0bfd5973c2ca': {
    nome: 'Giro da Lança (Guilherme)',
    reacao: { rolagem: { atributos: ['forca', 'agilidade'], anulaCom: 10 } },
    mantida: { custoPorVez: { recurso: 'sp', valor: 30 } },
  },
  // Guilherme: tira todos os debuffs (até o cansaço do Overload) e cura o Espírito, nele ou num aliado; com 3 cargas, Espírito × 3 (extra da ficha).
  'cart_f566bafe-6d3b-4836-aa93-12969ff5788d': { nome: 'Revigorar (Guilherme)', limpa: { cura: 'Espírito', porCarga: { 3: 'Espírito * 3' } } },
  'cart_c1c30321-a4f2-49b1-a9c6-457938103b57': { nome: 'Recuperação Espantosa (Guilherme)', avisoAoCair: AVISO_DA_RECUPERACAO },
  // Vagn: na reação, duas saídas: Defender toma 90%; Atacar toma tudo e devolve o dano ÷ 7 (para baixo) em quem atacou.
  // Com o Resiliente, a redução da forma vem depois (Defender: −10% e −20% = −28%).
  'cart_06d82bee-8643-4b48-b43f-462d58a12dfe': {
    nome: 'Armadura Humana (Vagn)',
    reacao: {
      saidas: [
        { saida: 'cheio', rotulo: 'Defender', noAlvo: 'cheio', fator: 0.9 },
        { saida: 'contra', rotulo: 'Atacar e devolver ÷ 7', noAlvo: 'cheio', fator: 1, devolveDividido: 7 },
      ],
    },
  },
  // Vagn: a Ignição liga quantas vezes quiser; os "Usos 2" da ficha são os ataques adicionais da batalha inteira (trocar de forma não renova).
  // Ligada: Velocidade ×1,2 (a Agilidade que ordena a vez) e +2 casas (o deslocamento da ficha).
  [IGNICAO_DO_VAGN]: { nome: 'Ignição (Vagn)', usosContamOAdicional: true, velocidade: FATOR_DA_IGNICAO },
  // Vagn: o Campo não dá dano nem espera reação (o "0" da ficha não é golpe; a Polaridade não soma nele). Os marcados (quem está no
  // campo) ficam "Presos no Campo de Contenção": reagem com desvantagem (o app rola 2 d20) e a pílula lembra o teste pela CD da fruta
  // (`CD_DA_FRUTA_DO_VAGN`: 11 + mod. de ESP; com carga 11 / 14 / acerta). Fica ligado: 15 SP por vez (o "por turno" da ficha) e +1
  // de Concentração por vez mantida (até 3); usar não gasta a carga guardada.
  // À mão até a peça de área do construtor: a área 2 + polaridade (o jogador marca quem está dentro) e o teste de quem CHEGA perto
  // (o app não sabe quem entra na área; o mestre rola contra a CD que a pílula mostra).
  'cart_9de30283-6314-44ae-bfd3-a7539c0b17de': { nome: 'Campo de Contenção (Vagn)', dano: '-', selo: { nome: NOME_DO_PRESO_NO_CAMPO, turnos: null, natureza: 'debuff' }, mantida: { cargaPorVez: true } },
  // Siegfried: o alvo testa RES contra 12; falhou, Atordoado 1.
  'cart_3868a90d-a138-4fa0-a902-c30a7a53be7b': {
    nome: 'Gilgamesh: Entardecer (Siegfried)',
    disputa: { quando: 'acerto', testa: 'alvo', rola: { atributoId: 'resistencia' }, contra: { tipo: 'cd', cd: { tipo: 'fixa', cd: 12 } }, seQuemUsaVence: { selo: ATORDOADO_1 } },
    ...FOGO_DO_SIEG,
  },
  // Vagn: o app pergunta "cortante ou perfurante?": cortante põe Sangramento 10 por 3 turnos (passa pelo Escudo); perfurante vai
  // direto no HP. Acerta TODOS na linha reta de 6 casas (respostas de 08/11): a mira marca sozinha quem está a até 6 casas em linha
  // reta (a frente do Vagn não é conhecida: valem as 4 linhas; quem usa desmarca quem não está na linha escolhida).
  // Imbuir Fogo (Controle do Fogo da raça): interruptor na mira, +10 de dano, sem custo; com a Ignição ligada não vale.
  'cart_d50ef507-dd18-4566-8015-94910a12136e': {
    nome: 'Projeção Letal (Vagn)',
    area: { forma: { tipo: 'linha', alcance: ALCANCE_DA_PROJECAO }, quem: 'todos' },
    perguntas: [
      {
        chave: 'corte',
        texto: 'Cortante ou perfurante?',
        para: 'quemUsa',
        tipo: 'opcoes',
        opcoes: [
          { valor: 'cortante', rotulo: 'Cortante' },
          { valor: 'perfurante', rotulo: 'Perfurante' },
        ],
      },
      PERGUNTA_DO_FOGO,
    ],
    respostasMudam: [
      { chave: 'corte', valor: 'cortante', perfurante: false, selo: { nome: 'Sangramento', turnos: 3, natureza: 'debuff' } },
      { chave: 'corte', valor: 'perfurante', perfurante: true },
      // O Dano da ficha (Espírito + 20) mais os 10 do fogo (o Vagn não escolhe arma: a mira mostra a conta inteira).
      { chave: 'fogo', valor: 'sim', dano: 'Espírito + 20 + 10' },
    ],
    respostaVetada: fogoVetadoCom(IGNICAO_DO_VAGN),
  },
  // Vagn (respostas de 08/11): como Ação Simples, o alvo testa FORÇA contra a CD da fruta (sem reação: o teste é a defesa); falhou,
  // é puxado até o Vagn e fica vulnerável na próxima vez (o selo lembra o mestre de mover o alvo). Como reação: à mão (grilling).
  'cart_f582a96f-06cc-471c-bc92-a591ce481f73': {
    nome: 'Atração Relâmpago (Vagn)',
    semReacao: true,
    disputa: { quando: 'acerto', testa: 'alvo', rola: { atributoId: 'forca' }, contra: { tipo: 'cd', cd: CD_DA_FRUTA_DO_VAGN }, seQuemUsaVence: { selo: { nome: NOME_DO_PUXADO_PELA_ATRACAO, turnos: 1, natureza: 'debuff' } } },
  },
  // May, modo ataque: todos os INIMIGOS no 6x6 à frente dela, (Força + 100) × 2. Modo reação: rebate (o dano que chegou + Força dela) em quem atacou,
  // também quando o Overload cai em qualquer alvo no 6x6 à frente dela ("perto").
  'cart_39e23a9c-84c7-4270-821d-bdd7701c32d3': {
    nome: 'Aplauso do Deus do Trovão (May)',
    area: { forma: { tipo: 'frente', lado: 6 }, quem: 'inimigos' },
    dano: '(Força + 100) * 2',
    rebate: { soma: 'Força', perto: { tipo: 'frente', lado: 6 } },
  },
  // May: soma por quadrado EMPURRADO (1 = 30 + FOR, 2 = + FOR/2, 3 = + AGI/2: 100/135/151); bater na parede atordoa.
  'cart_84d81561-cdae-48a3-9ef2-8467de918656': {
    nome: 'Grande Chifre (May)',
    dano: '30 + Força',
    perguntas: [
      {
        chave: 'quadrados',
        texto: 'Quantos quadrados empurrou?',
        para: 'quemUsa',
        tipo: 'opcoes',
        opcoes: [
          { valor: '1', rotulo: '1 quadrado' },
          { valor: '2', rotulo: '2 quadrados' },
          { valor: '3', rotulo: '3 quadrados' },
        ],
      },
      { chave: 'parede', texto: 'Bateu na parede?', para: 'quemUsa', tipo: 'opcoes', opcoes: SIM_OU_NAO },
    ],
    respostasMudam: [
      { chave: 'quadrados', valor: '2', dano: '30 + Força + Força/2' },
      { chave: 'quadrados', valor: '3', dano: '30 + Força + Força/2 + Agilidade/2' },
      { chave: 'parede', valor: 'sim', selo: ATORDOADO_1 },
    ],
  },
  // May: o alvo fica Aéreo até o fim da próxima vez dele (sem Esquiva nem Contra-ataque).
  'cart_4944b734-4018-42a0-abcc-17ff04e32da3': { nome: 'Lançamento de Chifre (May)', selo: { nome: 'Aéreo', turnos: 1, natureza: 'debuff' } },
  'cart_5e5eb2ee-f406-4fcc-a895-a87ad44ce3f0': { nome: 'Recuperação Espantosa (May)', avisoAoCair: AVISO_DA_RECUPERACAO },
  // Jimboy: o ×1,5 só no ponto vital (a mira pergunta); sem ele, Força + 40 (60 na forma base).
  'cart_d8b7062c-b98f-41bb-97ac-05b65892f28f': {
    nome: 'Quebra-Queixo (Jimboy)',
    dano: 'Força + 40',
    perguntas: [{ chave: 'vital', texto: 'Acertou ponto vital?', para: 'quemUsa', tipo: 'opcoes', opcoes: SIM_OU_NAO }],
    respostasMudam: [{ chave: 'vital', valor: 'sim', dano: '(Força + 40) * 1,5' }],
  },
  // Jimboy: dois golpes, duas reações; o 1º com o Dano 1 (passa pelo Escudo), o 2º com a metade, perfurante.
  'cart_76fe44e8-629e-4e7c-b524-a1bbc7a85dd8': { nome: 'Rapid Dash (Jimboy)', perfurante: false, segundoGolpe: { fracao: 0.5, perfurante: true } },
  // Jimboy: Overload (fórmula do campo Dano, 257); paralisa 2 turnos; ele perde 200 de HP sempre ("Técnica Incompleta").
  'cart_7062c767-f138-47c3-9676-5695400b23d4': { nome: 'Sai Dai Rin: Rokuogan (Jimboy)', selo: { nome: 'Paralisado', turnos: 2, natureza: 'debuff' }, custoEmHp: 200 },
  // Harvey: a Pazada atordoa 1 turno ("stun/paralisia de 1 turno"; o Atordoado sai depois de 1 vez do alvo, nunca fica até tirar).
  'cart_727db45b-e9a9-4510-9392-129c9dca7555': { nome: 'Pazada (Harvey)', selo: ATORDOADO_1 },
  // Alexei: Surpresa (×1,5, sem reação) no 1º golpe dele em cada alvo que ainda não o viu lutar nesta batalha. O app faz sozinho; a mira
  // traz "Sim" marcado e quem usa (ou o mestre, pelo NPC) desliga.
  'cart_a27035d1-22ad-4c0c-9a0c-647ed50b01e6': {
    nome: 'Aparência Inofensiva (Alexei)',
    emTodoGolpe: {
      pergunta: {
        chave: 'inofensiva',
        texto: 'Aparência Inofensiva: Surpresa em quem ainda não te viu lutar?',
        para: 'quemUsa',
        tipo: 'opcoes',
        opcoes: [
          { valor: 'sim', rotulo: 'Sim' },
          { valor: 'nao', rotulo: 'Não' },
        ],
      },
      valor: 'sim',
      dano: 0,
      custoEmSp: 0,
      rotulo: 'Aparência Inofensiva',
      surpresaEmQuemNaoViu: true,
    },
  },
  // Alexei: Overload do tipo transformação: dura 5 vezes dele depois da vez em que ativou e desliga sozinha (com o cansaço do
  // Overload); enquanto ligada, os tiros dele são Overload (não dá para desviar; só outra Overload defende). Os 2 ataques por vez
  // vêm do campo "Ataques extras" da forma (F0c). Os lobos da Caçada são companion (construtor).
  'cart_64453d92-4278-4aeb-afed-483ab4ed972c': { nome: 'A Caçada Começa (Alexei)', duraVezesDoDono: VEZES_DA_CACADA, golpesSaoOverload: true },
  // Harvey: os inimigos a 1 casa, marcados sozinhos (ele pode mudar a escolha). A Pá (+ Dano da Arma) já está no campo Dano (F0).
  'cart_9500ae10-0bdc-4f08-b472-edb73cb70685': { nome: 'Giro de Pá (Harvey)', area: { forma: { tipo: 'raio', casas: 1 }, quem: 'inimigos' } },
  // Harvey: "Para você: +8 em reação" por 2 turnos (os do Cego); o Cego do alvo zera a Percepção (tabela de selos). Terreno e alcance: o mestre confere.
  'cart_387e7dce-4d87-42d7-8392-10d0d015243b': {
    nome: 'Golpe Baixo (Harvey)',
    seloEmQuemUsa: { nome: 'Golpe Baixo: +8 em reação', turnos: 2, natureza: 'buff', mods: [{ alvo: 'reacao', delta: 8 }] },
    lembreteNaMira: 'Só em chão de terra ou areia, e o alvo a até 2 casas: o mestre confere.',
  },
  // Harvey: cura 100 sozinha, sem reação, nele ou num aliado; Concentração 150 / 200 / 350; 3 por batalha; cada uso gasta 1 Kit Médico.
  // A Cirurgia (extra "Efeito 2") é só fora da batalha: sai do menu.
  'cart_d281702e-da8c-4e96-9a97-8e4dd8ef07e9': {
    nome: 'Medicina (Harvey)',
    dano: '-',
    limpa: { cura: '100', porCarga: { 1: '150', 2: '200', 3: '350' }, soCura: true },
    usosPorBatalha: 3,
    gastaItem: 'Kit Médico',
    soAPrincipal: true,
  },
  // Siegfried: nas técnicas com "Dano da Arma" a mira pergunta qual das armas levadas ele usa (a 1ª levada vem marcada).
  [`${CHAVE_DA_FICHA}pers_f665c18d-a3fa-46dd-9a58-02a100920d60`]: { nome: 'Siegfried (qual arma)', perguntaAArma: true },
  // Siegfried: a base dividida entre os marcados, para baixo, até 3 alvos. Com o fogo, os +10 entram em cada alvo depois da divisão.
  'cart_366f98ce-8206-473a-8646-e34ae6907dbe': { nome: 'Balmung: Lua Incandescente (Siegfried)', divide: { teto: 3 }, ...FOGO_DO_SIEG },
  // Siegfried: as técnicas com "Embuir Fogo: Sim" têm o interruptor do fogo (+10, sem custo; apagado com a Ignição ligada).
  'cart_bce515c2-a102-4ee0-b0ac-748878dce49a': { nome: 'Gram: Alvorada (Siegfried)', ...FOGO_DO_SIEG },
  'cart_2f920423-fe44-4c35-9c4a-905c905db921': { nome: 'Yamato: Julgamento: Crepúsculo (Siegfried)', ...FOGO_DO_SIEG },
  // Siegfried: "Melodia ligada" na opção do +20: +20 de dano em todo golpe dele contra o analisado (o selo dourado).
  [MELODIA_DO_SIEG]: { nome: 'Melodia de todas as coisas (Siegfried)', contraOSeloDaPassiva: { dano: 20 } },
  // Siegfried: evoluir pede a Melodia ligada na opção do +20; depois da SUPER (Overload, 1 por batalha) a CAÇA volta, sem evoluir de novo.
  'cart_89db5c9a-728a-4150-8361-a5638b156ec4': {
    nome: 'CAÇA AS BRUXAS! (Siegfried)',
    evoluirPede: { cartaoId: MELODIA_DO_SIEG, motivo: 'Para evoluir, a Melodia tem de estar ligada na opção do +20 de dano' },
    voltaDepoisDoOverload: true,
    ...FOGO_DO_SIEG,
  },
  // Siegfried: a Orquídea não dá dano; põe a redoma (Cego + Imobilizado) até o próximo golpe no alvo. Os 30 de fogo e o golpe de
  // oportunidade quando o preso tenta atacar ou sair: a pílula do selo lembra o mestre.
  'cart_cbdb2bab-bf3e-488b-89ca-c71fcae3e77b': { nome: 'Apunhaladora de Sóis: Orquídea (Siegfried)', dano: '-', selo: { nome: NOME_DA_REDOMA, turnos: null, natureza: 'debuff' } },
  // Siegfried: a Florescer sai sem a Bônus do mestre, só em quem está na redoma (e a consome: é o próximo golpe nele); sem Concentração.
  // O 3x do furtivo já está na fórmula; com Surpresa, mais ×1,5 (302 vira 453).
  'cart_aa5281be-6028-47f3-a877-3ef8c40b2424': {
    nome: 'Orquídea: Florescer (Siegfried)',
    acao: 'livre',
    soContraOSelo: { nome: NOME_DA_REDOMA, motivo: 'A Florescer só vale em quem está na redoma da Orquídea' },
    semConcentracao: true,
  },
  // Siegfried: custa 10% do HP MÁXIMO (90) e dura a luta; no fim de cada vez do alvo: alvo −15 SP, Sieg +10 SP e −3% do HP dele.
  'cart_22d65606-022c-4e24-b0f0-d77ba59c486a': {
    nome: 'Chamas Celestes (Siegfried)',
    custoDoMaximo: { recurso: 'hp', porcento: 10 },
    selo: { nome: 'Chamas Celestes', turnos: null, natureza: 'debuff' },
    drenoNoFimDaVez: { alvoSp: 15, donoSp: 10, donoHpPorcento: 3 },
  },
  // Siegfried: a Doença das Trevas tira 3% do HP máximo (27) no fim da vez em que ele andou ou agiu.
  'cart_5e20dfc2-6aad-440c-a2f7-4b5c3b82b67b': { nome: 'Doença das Trevas (Siegfried)', perdeNoFimDaVez: { hpPorcento: 3 } },
  // Siegfried: a Ignição segue a resposta do Vagn: os "2 por batalha" são os ataques adicionais, não as vezes que liga; Velocidade ×1,2.
  [IGNICAO_DO_SIEG]: { nome: 'Ignição (Siegfried)', usosContamOAdicional: true, velocidade: FATOR_DA_IGNICAO },
  // Aira: o app pergunta quantos turnos e qual físico; o aliado marcado ganha 20% do Espírito dela nele (e cura 10% do dano que causa, pelo selo).
  // Com um aliado abençoado, o Atacar dela vira 3 golpes de +30% do Espírito, com Queimando 10 por 1 turno (renova a cada acerto).
  'cart_369efcd2-19cf-400d-a0f0-c19ceebc0070': {
    nome: 'A Virtude Traz Benção (Aira)',
    perguntas: [PERGUNTA_DOS_TURNOS_DA_BENCAO, PERGUNTA_DO_FISICO_DA_BENCAO],
    seloDasRespostas: SELO_DA_BENCAO,
    ataqueBasico: { enquanto: NOME_DA_BENCAO_DA_RAPOSA, golpes: 3, soma: 'Espírito * 0,3', selo: { nome: 'Queimando', turnos: 1, natureza: 'debuff', porVez: 10 } },
  },
  // Aira: sem reação; o alvo testa ESPÍRITO contra 12 + mod. de CAR dela. Cada carga sobe a CD em +2 (respostas de 08/11: carga 1 +2,
  // carga 2 +4); com 3 atordoa sem teste. Falhou: Atordoado 1.
  'cart_b49c9862-9fa4-48fb-9a6f-c39cffc919c4': {
    nome: 'Em Meio às Alegres Nuvens (Aira)',
    semReacao: true,
    disputa: {
      quando: 'acerto',
      testa: 'alvo',
      rola: { atributoId: 'espirito' },
      contra: { tipo: 'cd', cd: { tipo: 'porCarga', semCarga: { tipo: 'formula', base: 12, atributoId: 'carisma' }, cargas: [{ mais: 2 }, { mais: 4 }, 'acerta'] } },
      seQuemUsaVence: { selo: ATORDOADO_1 },
    },
  },
  // Alexei: Armadilhar POSICIONA a armadilha (20 SP, Simples, sem alvo e sem dano; a escolhida vai ao registro). O que ela faz quando
  // alguém pisa é do mestre: Batata-mina 50 em todos na 3x3, Emaranhalga o selo "Enraizado", Imã-Gumelo o selo "Preso pelo Imã-Gumelo"
  // (a tabela de selos lembra a regra); a Planta Carnívora é companion (construtor). À mão DE PROPÓSITO até a armadilha virar token
  // (construtor): o app não sabe onde ela está nem quando dispara, então não acha "quem está perto" (o 5x5 do Imã-Gumelo, o 3x3 da
  // Batata-mina) nem pergunta "tem metal grande?" a cada um. Registrado em docs/planos/conserto-fichas-2026-11-08.md (F2).
  'cart_51bfdbe0-fac7-450d-9e83-420bb884bb5f': {
    nome: 'Armadilhar (Alexei)',
    dano: '-',
    semAlvo: true,
    perguntas: [
      {
        chave: 'armadilha',
        texto: 'Qual armadilha?',
        para: 'quemUsa',
        tipo: 'opcoes',
        opcoes: [
          { valor: 'emaranhalga', rotulo: 'Emaranhalga' },
          { valor: 'batata', rotulo: 'Batata-mina' },
          { valor: 'ima', rotulo: 'Imã-Gumelo' },
          { valor: 'planta', rotulo: 'Planta Carnívora' },
        ],
      },
    ],
  },
  // Aira: dano igual ao Espírito no inimigo; a Bênção (com as mesmas perguntas) nos aliados que ela marcar.
  // O extra "Imbuir Eletricidade" deste cartão é o Electro da raça: quando ela quiser, em QUALQUER golpe dela, +20 de dano e -10 SP.
  'cart_f95a0284-28f8-4265-96fe-bcd0906148a6': {
    nome: 'A Luz do Sol Brilha Sobre Todos (Aira)',
    dano: 'Espírito',
    perguntas: [PERGUNTA_DOS_TURNOS_DA_BENCAO, PERGUNTA_DO_FISICO_DA_BENCAO],
    seloDasRespostas: SELO_DA_BENCAO,
    seloSoNosAliados: true,
    tetoDeAlvosComDano: 1,
    emTodoGolpe: { pergunta: { chave: 'electro', texto: 'Imbuir eletricidade? (+20 de dano, -10 SP)', para: 'quemUsa', tipo: 'opcoes', opcoes: SIM_OU_NAO }, valor: 'sim', dano: 20, custoEmSp: 10, rotulo: 'eletricidade' },
  },
}
