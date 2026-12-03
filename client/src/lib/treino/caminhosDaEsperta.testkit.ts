/**
 * B10c do balanceador (o guarda, achado do auditor do bloco 11): as fichas que passam pelos caminhos da Esperta que as
 * personas do laboratório NÃO passam. O `personas6x6Esperta` do `lutaAutomatica.igual.test.ts` não mudou com a B9b, a L9
 * nem a L10 porque nenhuma persona tem as peças que essas etapas ensinaram ao robô (dissipar puro, reação de rolar,
 * reação de SP com um golpe de SP que derruba, Debuff montado só com condição, preparo pelo requisito, Escudo que sobra,
 * resposta de Pergunta com preço). Cada ficha aqui leva uma dessas peças, copiada do caso de robô que a ensinou (os
 * testes `roboEsperto.sobras`, `roboEsperto.l9` e `roboDaL10`), e o guarda confere que a peça SAIU em alguma das 20 lutas.
 */
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import type { PecaPergunta } from '../batalha/mecanica/pecas'
import { CAMPO_DO_TIPO } from '../batalha/tiposDaHabilidade'
import { comDano, tecnica } from '../laboratorio/personas.testkit'
import { novoCartao, type CartaoDaFicha, type Personagem } from '../personagem'
import { VERSAO_DO_ACUMULADOR, type AcumuladorDaFicha } from '../batalha/requisitos/modelo'
import type { EscolhaDaVaga } from './mesaEmMemoria'

/** A ficha com as técnicas dadas (montadas com a ficha como dona). */
function comTecnicas(base: Personagem, tecnicas: (dono: Personagem) => CartaoDaFicha[]): Personagem {
  return { ...base, abas: { ...base.abas, habilidades: tecnicas(base) } }
}

/** O golpe de Ação Simples no inimigo, sem custo, com `dano`; `mudar` acerta o resto (custo, teste). */
const golpeDe = (nome: string, dano: number, mudar: (golpe: MecanicaV1) => MecanicaV1 = (golpe) => golpe) => (dono: Personagem): CartaoDaFicha =>
  tecnica(nome, dono, (golpe): MecanicaV1 => mudar({ ...golpe, custos: [], dano: comDano(golpe, dano) }))

/** O cartão com o bloco de requisitos para usar (o `requisitos` que o editor grava). */
const comRequisito = (cartao: CartaoDaFicha, requisito: Record<string, unknown>): CartaoDaFicha => ({ ...cartao, requisitos: { v: 1, usar: { todos: [{ id: 'req_b10c', ...requisito }] } } })

/** O cartão com o Tipo "Ativa" escrito (o papel sai pelas peças, L9 (1)). */
const ativa = (cartao: CartaoDaFicha): CartaoDaFicha => ({ ...cartao, campos: { ...cartao.campos, [CAMPO_DO_TIPO]: 'Ativa' } })

/** A Pergunta do Pacto Variável (L10 PCU): cada resposta soma dano e cobra HP. */
const PACTO: PecaPergunta = {
  tipo: 'pergunta',
  npc: 'primeira',
  perguntas: [
    {
      texto: 'Quanto você paga?',
      respostas: [
        { nome: 'Fraco', dano: 20, perfuracao: 0, custo: { recurso: 'hp', valor: 10 } },
        { nome: 'Médio', dano: 45, perfuracao: 0, custo: { recurso: 'hp', valor: 20 } },
        { nome: 'Forte', dano: 100, perfuracao: 0, custo: { recurso: 'hp', valor: 40 } },
      ],
    },
  ],
}

/** O nome de cada técnica que só um caminho da Esperta usa, pela etapa que o ensinou. */
export const TECNICAS_DOS_CAMINHOS = {
  /** B9b (EMQ): o dissipar puro no inimigo com condição positiva (o "Fortalecido" do Defensor). Não sai nas 20 lutas (B10e). */
  dissipar: 'Dissipar',
  /** B9b (B6 item 1): a reação que rola com a Força alta (anula com 5) em vez do d20 puro. */
  aparar: 'Aparar',
  /** L9 (1): a montada que só põe Lento, com o Tipo "Ativa", sai como Debuff. */
  lentidao: 'Lentidão',
  /** L9 (f): a Barreira no aliado com 1 de Escudo (1 de Escudo não é "com Escudo"). */
  barreira: 'Barreira',
  /** L9 (3): o Mirar antes do Tiro Certeiro, que pede o "Mirando". */
  mirar: 'Mirar',
  tiroCerteiro: 'Tiro Certeiro',
} as const

/** A resposta que só a Esperta paga no Pacto (L10 (e1)): a Simples manda o Fraco. */
export const RESPOSTA_DA_ESPERTA = 'Médio'

/**
 * Os dois lados do caso `caminhosDaEsperta3x3`. Lado a: a Feiticeira (o Golpe Final barrado pela "Fúria" que nada dá, a
 * Lentidão), a Clériga (a Barreira, o Dissipar) e o Escudo Fino (1 de Escudo; a Esquiva de 20 SP e o Golpe Forte de 30
 * SP, B6 item 2). Lado b: o Defensor (o Aparar com a Força 40, o Fortalecer que o Dissipar tira), a Rosa (o Mirar e o
 * Tiro Certeiro) e a Lyra (o Pacto com 35 de vida de 200: o Forte não cabe).
 */
export function ladosDosCaminhos(): EscolhaDaVaga[] {
  const final = (dono: Personagem): CartaoDaFicha => comRequisito(golpeDe('Golpe Final', 100)(dono), { tipo: 'selo', nome: 'Fúria' })
  const lentidao = (dono: Personagem): CartaoDaFicha =>
    ativa(tecnica(TECNICAS_DOS_CAMINHOS.lentidao, dono, (debuff): MecanicaV1 => ({ ...debuff, custos: [], limite: {}, teste: { tipo: 'naoErra' }, efeitos: [{ tipo: 'selo', nome: 'Lento', duracao: 2 }] }), 'debuff'))
  const feiticeira = comTecnicas(ficha('Feiticeira', { forca: 10, agilidade: 90 }, { hp: 500, sp: 100, escudo: 0 }, {}), (dono) => [final(dono), lentidao(dono), golpeDe('Toque', 10)(dono)])

  const barreira = (dono: Personagem): CartaoDaFicha =>
    tecnica(TECNICAS_DOS_CAMINHOS.barreira, dono, (cura): MecanicaV1 => ({ ...cura, custos: [], limite: {}, alvo: { quem: 'aliados', forma: { tipo: 'um' } }, efeitos: [{ tipo: 'cura', recurso: 'escudo', quanto: { fixo: 40 }, emQuem: 'alvo' }] }), 'cura')
  const dissipar = (dono: Personagem): CartaoDaFicha =>
    tecnica(TECNICAS_DOS_CAMINHOS.dissipar, dono, (golpe): MecanicaV1 => ({ ...golpe, custos: [], dano: undefined, efeitos: [{ tipo: 'tirarSelos', quais: 'positivos', lado: 'inimigos' }] }))
  const cleriga = comTecnicas(ficha('Clériga', { espirito: 60, agilidade: 80 }, { hp: 450, sp: 100, escudo: 100 }, {}), (dono) => [barreira(dono), dissipar(dono), golpeDe('Toque', 5)(dono)])

  const esquiva = (dono: Personagem): CartaoDaFicha =>
    tecnica('Esquiva', dono, (modelo): MecanicaV1 => ({ ...modelo, custos: [{ recurso: 'sp', quanto: { fixo: 20 }, quando: 'aoUsar' }], limite: {}, efeitos: [] }), 'esquivaPerfeita')
  const forte = golpeDe('Golpe Forte', 200, (golpe) => ({ ...golpe, custos: [{ recurso: 'sp', quanto: { fixo: 30 }, quando: 'aoUsar' }] }))
  const fino = comTecnicas(ficha('Escudo Fino', { forca: 10, agilidade: 30 }, { hp: 450, sp: 30, escudo: 1 }, {}), (dono) => [esquiva(dono), forte(dono), golpeDe('Estocada', 40)(dono)])

  const aparar = (dono: Personagem): CartaoDaFicha =>
    tecnica(TECNICAS_DOS_CAMINHOS.aparar, dono, (modelo): MecanicaV1 => ({ ...modelo, custos: [], limite: {}, reacao: { defesa: { tipo: 'rola', atributos: ['forca'], anulaCom: 5 } } }), 'aparar')
  // O Fortalecido (uma das 36 condições de fábrica, positiva) é o que o Dissipar da Clériga tira: o "Mirando" da Rosa não
  // tem natureza sem o catálogo do mestre, e a limpeza só tira condição positiva conhecida.
  const fortalecer = (dono: Personagem): CartaoDaFicha =>
    tecnica('Fortalecer', dono, (buff): MecanicaV1 => ({ ...buff, acao: 'simples', custos: [], limite: {}, alvo: { quem: 'si', forma: { tipo: 'um' } }, efeitos: [{ tipo: 'selo', nome: 'Fortalecido', duracao: 3 }] }), 'buff')
  const defensor = comTecnicas(ficha('Defensor', { forca: 40, agilidade: 5 }, { hp: 400, sp: 30, escudo: 0 }, {}), (dono) => [aparar(dono), fortalecer(dono), golpeDe('Pancada', 60)(dono)])

  const mirar = (dono: Personagem): CartaoDaFicha =>
    tecnica(TECNICAS_DOS_CAMINHOS.mirar, dono, (buff): MecanicaV1 => ({ ...buff, acao: 'simples', custos: [], limite: {}, alvo: { quem: 'si', forma: { tipo: 'um' } }, efeitos: [{ tipo: 'selo', nome: 'Mirando', duracao: 2 }] }), 'buff')
  const certeiro = (dono: Personagem): CartaoDaFicha => comRequisito(golpeDe(TECNICAS_DOS_CAMINHOS.tiroCerteiro, 100)(dono), { tipo: 'selo', nome: 'Mirando' })
  const rosa = comTecnicas(ficha('Rosa', { percepcao: 60, agilidade: 70 }, { hp: 450, sp: 0, escudo: 0 }, {}), (dono) => [certeiro(dono), mirar(dono), golpeDe('Tiro', 40)(dono)])

  const lyraBase = ficha('Lyra', { forca: 20, agilidade: 95 }, { hp: 200, sp: 200, escudo: 0 }, {})
  const pacto = tecnica('Pacto Variável', lyraBase, (golpe): MecanicaV1 => ({ ...golpe, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(golpe, 30), pecas: [PACTO] }))
  const rajada = tecnica('Rajada', lyraBase, (golpe): MecanicaV1 => ({ ...golpe, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(golpe, 60) }))
  const lyra: Personagem = { ...lyraBase, recursos: { ...lyraBase.recursos, hp: 35 }, abas: { ...lyraBase.abas, habilidades: [pacto, rajada] } }

  return [
    { ficha: feiticeira, lado: 'a' },
    { ficha: cleriga, lado: 'a' },
    { ficha: fino, lado: 'a' },
    { ficha: defensor, lado: 'b' },
    { ficha: rosa, lado: 'b' },
    { ficha: lyra, lado: 'b' },
  ]
}

/** B10e: o nome de cada técnica do `caminhosDaEsperta3x3b` que só um caminho da Esperta (ou a leitura de vida do robô) usa. */
export const TECNICAS_DOS_CAMINHOS_B10E = {
  /** B9b (EMQ): o dissipar puro no Fortalecido do Defensor, agora sem a Barreira na frente (o porquê, no plano: B10e (g)). */
  dissipar: 'Dissipar',
  /** L9 (b), B10c: a postura que põe o "Mirando" em quem usa e libera o Tiro Certeiro. */
  postura: 'Golpe Postural',
  tiroCerteiro: 'Tiro Certeiro',
  /** L9 (c), B10c: o Pacto com "Um destes" que paga 50 ou 60 de vida (sai enquanto a vida paga a menor). */
  pacto: 'Pacto de Sangue',
  /** L9 (a), B10e: o golpe de 30 SP que sobe a Fúria e libera o golpe que a pede. */
  golpeCaro: 'Golpe Caro',
  finalDaFuria: 'Golpe da Fúria',
  /** L9 (a), B10e: o golpe que gasta a reação, sobe o Ímpeto e libera o golpe que o pede. */
  reflexo: 'Golpe Reflexo',
  finalDoImpeto: 'Golpe do Ímpeto',
} as const

/** O cartão que só define o acumulador `nome` (id `acu_<chave>`, até 3), que sobe pela regra `sobe`. */
function cartaoDoAcumulador(nome: string, chave: string, sobe: AcumuladorDaFicha['sobe']): CartaoDaFicha {
  const acumulador: AcumuladorDaFicha = { v: VERSAO_DO_ACUMULADOR, id: `acu_${chave}`, nome, maximo: 3, sobe, desce: [{ quando: 'fimDaBatalha' }], ganho: { ganho: 'nada' } }
  return { ...novoCartao(nome), acumulador: { ...acumulador } }
}

/**
 * B10e (g), o guarda que não mordeu: os caminhos que o `caminhosDaEsperta3x3` não anda. Lá o Dissipar nunca sai (a Barreira
 * vai toda vez no Escudo Fino, que o robô lê sempre "sem Escudo": B10e (g) no plano), e nenhuma ficha tem a postura nem o
 * "Um destes" que paga vida. Lado a: a Clériga (só o Dissipar), a Rosa (a postura e o Tiro Certeiro) e o Brakka (o Pacto de
 * Sangue, 50 ou 60 de vida, com 130 de vida). Lado b: o Defensor (o Fortalecer que o Dissipar tira), o Furioso (a Fúria
 * pelo SP gasto) e o Atento (o Ímpeto pela reação gasta).
 */
export function ladosDosCaminhosB10e(): EscolhaDaVaga[] {
  const nomes = TECNICAS_DOS_CAMINHOS_B10E
  const dissipar = (dono: Personagem): CartaoDaFicha =>
    tecnica(nomes.dissipar, dono, (golpe): MecanicaV1 => ({ ...golpe, custos: [], dano: undefined, efeitos: [{ tipo: 'tirarSelos', quais: 'positivos', lado: 'inimigos' }] }))
  const cleriga = comTecnicas(ficha('Clériga', { espirito: 60, agilidade: 80 }, { hp: 450, sp: 100, escudo: 0 }, {}), (dono) => [dissipar(dono), golpeDe('Toque', 5)(dono)])

  const postura = golpeDe(nomes.postura, 30, (golpe) => ({ ...golpe, efeitos: [{ tipo: 'selo', nome: 'Mirando', duracao: 2, em: 'quemUsa' }] }))
  const certeiro = (dono: Personagem): CartaoDaFicha => comRequisito(golpeDe(nomes.tiroCerteiro, 100)(dono), { tipo: 'selo', nome: 'Mirando' })
  const rosa = comTecnicas(ficha('Rosa', { percepcao: 60, agilidade: 70 }, { hp: 450, sp: 0, escudo: 0 }, {}), (dono) => [certeiro(dono), postura(dono), golpeDe('Tiro', 40)(dono)])

  const pacto = (dono: Personagem): CartaoDaFicha => ({
    ...golpeDe(nomes.pacto, 70)(dono),
    requisitos: { v: 1, usar: { todos: [{ id: 'req_b10e', umDestes: [{ id: 'req_b10e0', tipo: 'pagaVida', hp: 50 }, { id: 'req_b10e1', tipo: 'pagaVida', hp: 60 }] }] } },
  })
  const brakka = comTecnicas(ficha('Brakka', { forca: 10, agilidade: 60 }, { hp: 130, sp: 0, escudo: 0 }, {}), (dono) => [pacto(dono), golpeDe('Soco', 10)(dono)])

  const fortalecer = (dono: Personagem): CartaoDaFicha =>
    tecnica('Fortalecer', dono, (buff): MecanicaV1 => ({ ...buff, acao: 'simples', custos: [], limite: {}, alvo: { quem: 'si', forma: { tipo: 'um' } }, efeitos: [{ tipo: 'selo', nome: 'Fortalecido', duracao: 3 }] }), 'buff')
  const defensor = comTecnicas(ficha('Defensor', { forca: 40, agilidade: 5 }, { hp: 400, sp: 30, escudo: 0 }, {}), (dono) => [fortalecer(dono), golpeDe('Pancada', 60)(dono)])

  const finalPor = (nome: string, chave: string, acumulador: string) => (dono: Personagem): CartaoDaFicha =>
    comRequisito(golpeDe(nome, 100)(dono), { tipo: 'contador', acumulador: { id: `acu_${chave}`, nome: acumulador }, nivel: 1, gasta: true })
  const caro = golpeDe(nomes.golpeCaro, 8, (golpe) => ({ ...golpe, custos: [{ recurso: 'sp', quanto: { fixo: 30 }, quando: 'aoUsar' }] }))
  const furioso = comTecnicas(ficha('Furioso', { forca: 1, agilidade: 40 }, { hp: 450, sp: 300, escudo: 0 }, {}), (dono) => [
    finalPor(nomes.finalDaFuria, 'furia', 'Fúria')(dono),
    caro(dono),
    golpeDe('Cutucada', 10)(dono),
    cartaoDoAcumulador('Fúria', 'furia', [{ quando: 'gastaSp', cada: 30, quanto: 1 }]),
  ])
  const reflexo = (dono: Personagem): CartaoDaFicha => comRequisito(golpeDe(nomes.reflexo, 8)(dono), { tipo: 'reacaoLivre' })
  const atento = comTecnicas(ficha('Atento', { forca: 1, agilidade: 30 }, { hp: 450, sp: 300, escudo: 0 }, {}), (dono) => [
    finalPor(nomes.finalDoImpeto, 'impeto', 'Ímpeto')(dono),
    reflexo(dono),
    golpeDe('Beliscão', 10)(dono),
    cartaoDoAcumulador('Ímpeto', 'impeto', [{ quando: 'gastaReacao', quanto: 1 }]),
  ])

  return [
    { ficha: cleriga, lado: 'a' },
    { ficha: rosa, lado: 'a' },
    { ficha: brakka, lado: 'a' },
    { ficha: defensor, lado: 'b' },
    { ficha: furioso, lado: 'b' },
    { ficha: atento, lado: 'b' },
  ]
}
