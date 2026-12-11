import { NOME_DO_SELO_MAX } from '../../combate'
import { ehTipoDeAura } from '../../../auras'
import { TIPOS_DE_DANO } from '../../../condicoes/modelo'
import { ATRIBUTO_DA_PECA_MAX, CASAS_DA_FORMA_MAX, CASAS_DO_PERTO_MAX, CD_DA_MARCA_MAX, CONTROLES_DA_FORMA, DANO_DA_FORMA_MAX, type EfeitoDaForma, ESCUDO_DA_FORMA_MAX, FADIGA_PORCENTO_MAX, FADIGA_PORCENTO_MIN, type FimDaForma, GATILHO_ANTES_DO_DANO, GATILHOS_DE_PERTO, type ItemDoStatus, ITENS_DO_STATUS_MAX, type LigaSozinha, type MarcaDaForma, type ModDaForma, MODS_DA_FORMA_MAX, MULTIPLICA_DA_FORMA_MAX, MULTIPLICA_DA_FORMA_MIN, NOME_CURTO_MAX, NOME_DA_FADIGA, type PecaDiminui, type PecaMarca, type PecaStatus, type PecaTransformacao, QUEM_NA_AREA_DA_FORMA, type SaidaDaForma, SAIDAS_DA_FORMA_MAX, TURNOS_DA_PECA_MAX } from './tipos'
import { atributo, type Cru, inteiro, lista, registro, simOuNao, soChaves, texto, torta, umDe, valeEm } from './leitor'
import { PECA_DE_PARTIDA } from './padroes'
import { enquantoDaPeca, QUANDOS } from './leituraDaPerguntaEDoGatilho'

/** A leitura das peças Transformação (a forma), Status, Diminui e Marca. */

export function modsDaForma(valor: unknown, minimo: number, onde: string, comMultiplica = false): ModDaForma[] {
  const mods = lista(valor, minimo, MODS_DA_FORMA_MAX, onde).map((item, i): ModDaForma => {
    const ondeDele = `${onde} (atributo ${i + 1})`
    const peca = registro(item, ondeDele)
    soChaves(peca, comMultiplica ? ['atributo', 'valor', 'modo'] : ['atributo', 'valor'], ondeDele)
    // M1 (D2): o "multiplica" (só nos atributos da forma), em % de 101 a 300; sem a chave, a soma de antes.
    if (peca.modo !== undefined) {
      umDe(peca.modo, ['multiplica'] as const, `${ondeDele} (como muda)`)
      return { atributo: atributo(peca.atributo, ondeDele), valor: inteiro(peca.valor, MULTIPLICA_DA_FORMA_MIN, MULTIPLICA_DA_FORMA_MAX, `${ondeDele} (quantos %)`), modo: 'multiplica' }
    }
    const valorLido = inteiro(peca.valor, -200, 200, `${ondeDele} (quanto)`)
    if (valorLido === 0) torta(`${ondeDele}: o quanto não pode ser 0`)
    return { atributo: atributo(peca.atributo, ondeDele), valor: valorLido }
  })
  if (new Set(mods.map((mod) => mod.atributo)).size !== mods.length) torta(`${onde}: o mesmo atributo duas vezes`)
  return mods
}

/** Condições personalizáveis (mecânica 7): a marca da forma, com as opções da Marca; inteira (o nome, as vezes, quem, se some e os turnos). */
function marcaDaForma(valor: unknown, onde: string): MarcaDaForma {
  const ondeDela = `${onde} (como marca)`
  const peca = registro(valor, ondeDela)
  soChaves(peca, ['nome', 'vezes', 'quem', 'some', 'turnos', 'vantagem', 'so', 'desvDesv'], ondeDela)
  return {
    ...vantagemESo(peca, ondeDela),
    nome: texto(peca.nome, NOME_DO_SELO_MAX, `${ondeDela} (nome)`),
    vezes: inteiro(peca.vezes, 1, 5, `${ondeDela} (vezes o dano)`),
    quem: umDe(peca.quem, ['dono', 'todos'] as const, `${ondeDela} (quem aproveita)`),
    some: simOuNao(peca.some, `${ondeDela} (some)`),
    turnos: inteiro(peca.turnos, 1, 10, `${ondeDela} (turnos)`),
    ...desviaDaMarca(peca, ondeDela),
  }
}

export function lerTransformacao(peca: Cru, onde: string): PecaTransformacao {
  soChaves(peca, ['tipo', 'dura', 'acoes', 'mods', 'danoRecebido', 'deslocamento', 'deslocamentoMax', 'grupo', 'naoErra', 'marca', 'fadiga', 'fadigaTurnos', 'fadigaMods', 'marcaComo', 'fadigaCond', 'aoLigar', 'escudo', 'acabaQuando', 'aoAcabar', 'fadigaPorcento', 'fadigaMaximos', 'travada', 'semRecurso', 'escudoDe', 'ligaSozinha', 'aura', 'controle', 'atacaAliados'], onde)
  const partida = PECA_DE_PARTIDA.transformacao
  const lida = lerTransformacaoDeAntes(peca, onde, partida)
  // Transformações (M1, mecânica 15): cada chave nova só quando gravada (a forma de antes lê e regrava igual).
  if (peca.fadigaPorcento !== undefined) {
    if (!lida.fadiga) torta(`${onde}: o "perde X% de todos os atributos" só vale com a Fadiga ligada`)
    lida.fadigaPorcento = inteiro(peca.fadigaPorcento, FADIGA_PORCENTO_MIN, FADIGA_PORCENTO_MAX, `${onde} (quanto a Fadiga tira, em %)`)
  }
  if (peca.fadigaMaximos !== undefined) {
    if (peca.fadigaMaximos !== true) torta(`${onde}: o "também o máximo de HP e SP" é ligado ou fica de fora`)
    if (lida.fadigaPorcento === undefined) torta(`${onde}: o "também o máximo de HP e SP" só vale com o "perde X% de todos os atributos"`)
    lida.fadigaMaximos = true
  }
  if (peca.travada !== undefined) {
    if (peca.travada !== true) torta(`${onde}: o "não deixa desligar" é ligado ou fica de fora`)
    lida.travada = true
  }
  // M2 (D5): vale também sem grupo (sem Parte de baixo, sai da forma, como antes); o editor só oferece com grupo.
  if (peca.semRecurso !== undefined) lida.semRecurso = umDe(peca.semRecurso, ['desceECobra'] as const, `${onde} (sem recurso para pagar a vez)`)
  // L10b (FRM, versão 13): cada parte nova só quando gravada; a forma de antes lê igual (nenhuma chave nova).
  if (peca.aoLigar !== undefined) lida.aoLigar = efeitoDaForma(peca.aoLigar, `${onde} (ao ligar)`)
  if (peca.escudo !== undefined) lida.escudo = inteiro(peca.escudo, 1, ESCUDO_DA_FORMA_MAX, `${onde} (Escudo da forma)`)
  if (peca.ligaSozinha !== undefined) lida.ligaSozinha = ligaSozinha(peca.ligaSozinha, `${onde} (liga sozinha)`)
  // M3 (D3): o Escudo pelo atributo, nunca junto do número fixo (qual dos dois valeria?).
  if (peca.escudoDe !== undefined) {
    if (lida.escudo !== undefined) torta(`${onde}: o Escudo da forma é um número ou o valor de um atributo, não os dois`)
    lida.escudoDe = texto(peca.escudoDe, ATRIBUTO_DA_PECA_MAX, `${onde} (Escudo da forma pelo atributo)`)
  }
  // M4 (D8, D7): a aura da forma e quem controla, cada um só quando gravado (a forma de antes regrava igual).
  if (peca.aura !== undefined) {
    if (!ehTipoDeAura(peca.aura)) torta(`${onde} (aura da forma) fora da lista`)
    lida.aura = peca.aura
  }
  if (peca.controle !== undefined) lida.controle = umDe(peca.controle, CONTROLES_DA_FORMA, `${onde} (quem controla)`)
  if (peca.atacaAliados !== undefined) {
    if (peca.atacaAliados !== true) torta(`${onde}: o "pode atacar aliados" é ligado ou fica de fora`)
    if (lida.controle === undefined) torta(`${onde}: o "pode atacar aliados" só vale com a forma no controle do mestre ou do robô`)
    lida.atacaAliados = true
  }
  if (peca.acabaQuando !== undefined) lida.acabaQuando = fimDaForma(peca.acabaQuando, lida.escudo !== undefined || lida.escudoDe !== undefined, `${onde} (acaba quando)`)
  if (peca.aoAcabar !== undefined) lida.aoAcabar = efeitoDaForma(peca.aoAcabar, `${onde} (ao acabar)`)
  // Condições personalizáveis (mecânica 7): o jeito da marca e a condição do fim, cada um só junto do que ele muda.
  if (peca.marcaComo !== undefined) {
    if (!lida.marca) torta(`${onde}: o jeito da marca só vale com a marca ligada`)
    lida.marcaComo = marcaDaForma(peca.marcaComo, onde)
  }
  if (peca.fadigaCond !== undefined) {
    if (!lida.fadiga) torta(`${onde}: a condição do fim só vale com a Fadiga ligada`)
    const nome = texto(peca.fadigaCond, NOME_DO_SELO_MAX, `${onde} (a condição do fim)`)
    // A Fadiga é a de hoje: o mesmo que sem o campo.
    if (nome !== NOME_DA_FADIGA) lida.fadigaCond = nome
  }
  return lida
}

/** M3 (D6): o gatilho da forma, com as regras da peça Gatilho (o "Ao ser atingido" dispara sozinho e sempre). */
function ligaSozinha(valor: unknown, onde: string): LigaSozinha {
  const cru = registro(valor, onde)
  soChaves(cru, ['quando', 'n', 'vezes', 'pergunta'], onde)
  const quando = umDe(cru.quando, QUANDOS, `${onde} (quando)`)
  const lida: LigaSozinha = {
    quando,
    n: GATILHOS_DE_PERTO.includes(quando) ? inteiro(cru.n, 1, CASAS_DO_PERTO_MAX, `${onde} (casas)`) : inteiro(cru.n, 1, 99, `${onde} (rodada ou %)`),
    vezes: umDe(cru.vezes, ['sempre', 'umaPorBatalha', 'umaPorRodada'] as const, `${onde} (quantas vezes)`),
    pergunta: simOuNao(cru.pergunta, `${onde} (pergunta antes)`),
  }
  if (quando === GATILHO_ANTES_DO_DANO && (lida.pergunta || lida.vezes !== 'sempre')) torta(`${onde}: o "Ao ser atingido (antes do dano)" dispara sozinho, sempre`)
  return lida
}

/** L10b (FRM): o "ao ligar" ou o "ao acabar": a área, de quem, e a condição e o dano (ao menos um). */
function efeitoDaForma(valor: unknown, onde: string): EfeitoDaForma {
  const cru = registro(valor, onde)
  soChaves(cru, ['casas', 'quem', 'condicao', 'dano'], onde)
  const efeito: EfeitoDaForma = { casas: inteiro(cru.casas, 1, CASAS_DA_FORMA_MAX, `${onde} (casas)`), quem: umDe(cru.quem, QUEM_NA_AREA_DA_FORMA, `${onde} (em quem)`) }
  if (cru.condicao !== undefined) {
    const condicao = registro(cru.condicao, `${onde} (condição)`)
    soChaves(condicao, ['nome', 'turnos'], `${onde} (condição)`)
    efeito.condicao = { nome: texto(condicao.nome, NOME_DO_SELO_MAX, `${onde} (nome da condição)`), turnos: inteiro(condicao.turnos, 1, TURNOS_DA_PECA_MAX, `${onde} (turnos da condição)`) }
  }
  if (cru.dano !== undefined) efeito.dano = inteiro(cru.dano, 1, DANO_DA_FORMA_MAX, `${onde} (dano)`)
  if (efeito.condicao === undefined && efeito.dano === undefined) torta(`${onde}: sem condição nem dano, a área não faz nada`)
  return efeito
}

/** L10b (FRM): o "acaba quando". O "Escudo zerou" só com o Escudo da forma; cada saída uma vez. */
function fimDaForma(valor: unknown, comEscudo: boolean, onde: string): FimDaForma {
  const cru = registro(valor, onde)
  soChaves(cru, ['escudoZerou', 'saidas', 'enquanto'], onde)
  const fim: FimDaForma = {}
  if (cru.escudoZerou !== undefined) {
    if (cru.escudoZerou !== true) torta(`${onde}: o "Escudo zerou" é ligado ou fica de fora`)
    if (!comEscudo) torta(`${onde}: o "Escudo zerou" só vale com o Escudo da forma`)
    fim.escudoZerou = true
  }
  if (cru.saidas !== undefined) {
    const saidas = lista(cru.saidas, 1, SAIDAS_DA_FORMA_MAX, `${onde} (saídas)`).map((saida, i) => saidaDaForma(saida, `${onde} (saída ${i + 1})`))
    if (new Set(saidas.map((saida) => saida.tipo)).size !== saidas.length) torta(`${onde}: a mesma saída duas vezes`)
    fim.saidas = saidas
  }
  if (cru.enquanto !== undefined) fim.enquanto = enquantoDaPeca(cru.enquanto, `${onde} (enquanto)`)
  if (fim.escudoZerou === undefined && fim.saidas === undefined && fim.enquanto === undefined) torta(`${onde}: sem nada ligado`)
  return fim
}

function saidaDaForma(valor: unknown, onde: string): SaidaDaForma {
  const cru = registro(valor, onde)
  const tipo = umDe(cru.tipo, ['dano', 'cura', 'agir'] as const, onde)
  if (tipo !== 'dano') {
    soChaves(cru, ['tipo'], onde)
    return { tipo }
  }
  soChaves(cru, ['tipo', 'dano'], onde)
  return { tipo, dano: umDe(cru.dano, TIPOS_DE_DANO, `${onde} (tipo do dano)`) }
}

/** Os campos da forma que já existiam na 6, na mesma ordem (a peça de antes regrava igual). */
function lerTransformacaoDeAntes(peca: Cru, onde: string, partida: PecaTransformacao): PecaTransformacao {
  return {
    tipo: 'transformacao',
    dura: inteiro(peca.dura ?? partida.dura, 0, 20, `${onde} (quanto dura)`),
    acoes: inteiro(peca.acoes ?? partida.acoes, 0, 3, `${onde} (ações a mais)`),
    mods: peca.mods === undefined ? partida.mods : modsDaForma(peca.mods, 0, `${onde} (atributos)`, true),
    danoRecebido: inteiro(peca.danoRecebido ?? partida.danoRecebido, -90, 200, `${onde} (dano recebido)`),
    deslocamento: inteiro(peca.deslocamento ?? partida.deslocamento, -6, 6, `${onde} (deslocamento)`),
    deslocamentoMax: inteiro(peca.deslocamentoMax ?? partida.deslocamentoMax, 0, 12, `${onde} (deslocamento máximo)`),
    grupo: texto(peca.grupo ?? partida.grupo, NOME_CURTO_MAX, `${onde} (grupo)`, true),
    naoErra: simOuNao(peca.naoErra ?? partida.naoErra, `${onde} (não erra)`),
    marca: simOuNao(peca.marca ?? partida.marca, `${onde} (marca)`),
    fadiga: simOuNao(peca.fadiga ?? partida.fadiga, `${onde} (fadiga)`),
    fadigaTurnos: inteiro(peca.fadigaTurnos ?? partida.fadigaTurnos, 1, 10, `${onde} (turnos da Fadiga)`),
    fadigaMods: peca.fadigaMods === undefined ? partida.fadigaMods : modsDaForma(peca.fadigaMods, 0, `${onde} (o que a Fadiga tira)`),
  }
}

function itemDoStatus(valor: unknown, onde: string): ItemDoStatus {
  const peca = registro(valor, onde)
  soChaves(peca, ['atributo', 'modo', 'valor', 'porcento', 'de', 'dura', 'turnos'], onde)
  const base = PECA_DE_PARTIDA.status.itens[0]
  // O padrão de cada linha é o da primeira linha de partida (o que o "+ Atributo" põe).
  if (base === undefined) torta(`${onde}: a peça de partida não tem linha`)
  const modo = umDe(peca.modo ?? base.modo, ['fixo', 'formula'] as const, `${onde} (fixo ou fórmula)`)
  const lido: ItemDoStatus = {
    atributo: atributo(peca.atributo ?? base.atributo, onde),
    modo,
    valor: inteiro(peca.valor ?? base.valor, -200, 200, `${onde} (quanto)`),
    porcento: inteiro(peca.porcento ?? base.porcento, -200, 200, `${onde} (%)`),
    de: atributo(peca.de ?? base.de, `${onde} (de qual atributo)`),
    dura: umDe(peca.dura ?? base.dura, ['turnos', 'batalha', 'permanente'] as const, `${onde} (quanto tempo)`),
    turnos: inteiro(peca.turnos ?? base.turnos, 1, TURNOS_DA_PECA_MAX, `${onde} (turnos)`),
  }
  if ((modo === 'fixo' ? lido.valor : lido.porcento) === 0) torta(`${onde}: o quanto não pode ser 0`)
  return lido
}

export function lerStatus(peca: Cru, onde: string): PecaStatus {
  soChaves(peca, ['tipo', 'quem', 'itens', 'soSe'], onde)
  const partida = PECA_DE_PARTIDA.status
  const itens = peca.itens === undefined ? partida.itens : lista(peca.itens, 1, ITENS_DO_STATUS_MAX, `${onde} (atributos)`).map((item, i) => itemDoStatus(item, `${onde} (linha ${i + 1})`))
  const lida: PecaStatus = { tipo: 'status', quem: umDe(peca.quem ?? partida.quem, ['si', 'aliado', 'todos'] as const, `${onde} (em quem)`), itens }
  if (peca.soSe !== undefined) lida.soSe = enquantoDaPeca(peca.soSe, `${onde} (enquanto)`)
  return lida
}

export function lerDiminui(peca: Cru, onde: string): PecaDiminui {
  soChaves(peca, ['tipo', 'atributo', 'modo', 'valor', 'ritmo', 'dura', 'depoisDe', 'depoisVezes', 'teto', 'tetoValor', 'volta', 'voltaEm', 'nome', 'semRegra'], onde)
  const lida = lerDiminuiDeAntes(peca, onde)
  // Condições personalizáveis (mecânica 7): "só o nome", sem a regra de Lento; o "não" é o de hoje (fica sem o campo).
  if (peca.semRegra !== undefined && simOuNao(peca.semRegra, `${onde} (com a regra de ${lida.nome})`)) lida.semRegra = true
  return lida
}

/** Os campos do Diminui que já existiam na 6, na mesma ordem (a peça de antes regrava igual). */
function lerDiminuiDeAntes(peca: Cru, onde: string): PecaDiminui {
  const partida = PECA_DE_PARTIDA.diminui
  return {
    tipo: 'diminui',
    atributo: atributo(peca.atributo ?? partida.atributo, onde),
    modo: umDe(peca.modo ?? partida.modo, ['fixo', 'porcento'] as const, `${onde} (pontos ou %)`),
    valor: inteiro(peca.valor ?? partida.valor, 1, 500, `${onde} (quanto perde)`),
    ritmo: umDe(peca.ritmo ?? partida.ritmo, ['umaVez', 'cadaTurno', 'depois'] as const, `${onde} (ritmo)`),
    dura: inteiro(peca.dura ?? partida.dura, 1, TURNOS_DA_PECA_MAX, `${onde} (turnos)`),
    depoisDe: inteiro(peca.depoisDe ?? partida.depoisDe, 1, TURNOS_DA_PECA_MAX, `${onde} (depois de quantos turnos)`),
    depoisVezes: umDe(peca.depoisVezes ?? partida.depoisVezes, ['uma', 'cada'] as const, `${onde} (quantas vezes)`),
    teto: simOuNao(peca.teto ?? partida.teto, `${onde} (teto)`),
    tetoValor: inteiro(peca.tetoValor ?? partida.tetoValor, 1, 500, `${onde} (teto da perda)`),
    volta: umDe(peca.volta ?? partida.volta, ['turnos', 'batalha', 'curar'] as const, `${onde} (quando volta)`),
    voltaEm: inteiro(peca.voltaEm ?? partida.voltaEm, 1, TURNOS_DA_PECA_MAX, `${onde} (volta depois de)`),
    nome: texto(peca.nome ?? partida.nome, NOME_DO_SELO_MAX, `${onde} (nome da condição)`),
  }
}

/** Kit magnético (lacuna 6): a vantagem e o "só em" da marca, aditivos ("todo golpe" sem etiqueta = sem o campo). */
function vantagemESo(peca: Cru, onde: string): Pick<PecaMarca, 'vantagem' | 'so'> {
  const vantagem = peca.vantagem === undefined ? false : simOuNao(peca.vantagem, `${onde} (com vantagem)`)
  const so = peca.so === undefined ? undefined : valeEm(peca.so, `${onde} (só em)`)
  return { ...(vantagem ? { vantagem: true as const } : {}), ...(so === undefined || (so.em === 'todo' && so.etiqueta === undefined) ? {} : { so }) }
}

/** Condições personalizáveis (D2): o "desvia com desvantagem" como veio; ausente fica ausente (o nome decide, como hoje). */
function desviaDaMarca(peca: Cru, onde: string): Pick<PecaMarca, 'desvDesv'> {
  return peca.desvDesv === undefined ? {} : { desvDesv: simOuNao(peca.desvDesv, `${onde} (desvia com desvantagem)`) }
}

export function lerMarca(peca: Cru, onde: string): PecaMarca {
  soChaves(peca, ['tipo', 'quando', 'paga', 'teste', 'cd', 'como', 'nome', 'vezes', 'quem', 'some', 'turnos', 'ateUsada', 'vantagem', 'so', 'desvDesv'], onde)
  const partida = PECA_DE_PARTIDA.marca
  // Condições personalizáveis (§1 linha 4): o x1 vale sozinho, e a versão o confere (`precisaDaVersao7`: na 6, só com a vantagem).
  const vezes = inteiro(peca.vezes ?? partida.vezes, 1, 5, `${onde} (vezes o dano)`)
  const teste = texto(peca.teste ?? partida.teste, ATRIBUTO_DA_PECA_MAX, `${onde} (teste)`, true)
  // Migração das habilidades (M1): a CD só com um teste (a passiva confere o uso, `motivoDasPecasComOUso`).
  if (peca.cd !== undefined && teste === '') torta(`${onde} (CD do teste) precisa de um teste`)
  const some = simOuNao(peca.some ?? partida.some, `${onde} (some)`)
  // Rodada 3: "até ser usada" sem o "some" seria a marca para sempre (nunca vence e nunca sai).
  const ateUsada = peca.ateUsada === undefined ? false : simOuNao(peca.ateUsada, `${onde} (até ser usada)`)
  if (ateUsada && !some) torta(`${onde} (até ser usada) precisa que a marca suma quando é atingida`)
  return {
    ...vantagemESo(peca, onde),
    tipo: 'marca',
    quando: umDe(peca.quando ?? partida.quando, ['aoAcertar', 'pergunta', 'tiro'] as const, `${onde} (quando marca)`),
    paga: inteiro(peca.paga ?? partida.paga, 0, 200, `${onde} (SP para marcar)`),
    teste,
    ...(peca.cd === undefined ? {} : { cd: inteiro(peca.cd, 1, CD_DA_MARCA_MAX, `${onde} (CD do teste)`) }),
    // Aditivo: a peça de antes, sem o campo, continua 'e' (lida sem ele, gravada sem ele).
    ...(peca.como === undefined ? {} : { como: umDe(peca.como, ['e', 'ou'] as const, `${onde} (paga e/ou testa)`) }),
    nome: texto(peca.nome ?? partida.nome, NOME_DO_SELO_MAX, `${onde} (nome)`),
    vezes,
    quem: umDe(peca.quem ?? partida.quem, ['dono', 'todos'] as const, `${onde} (quem aproveita)`),
    some,
    turnos: inteiro(peca.turnos ?? partida.turnos, 1, 10, `${onde} (turnos)`),
    ...(ateUsada ? { ateUsada: true as const } : {}),
    ...desviaDaMarca(peca, onde),
  }
}

/** L2: um número simples da invocação (fixo ou fórmula), como o `numeroSimples` de modelo.ts. */
