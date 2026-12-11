import { NOME_DO_GOLPE_MAX, NOME_DO_SELO_MAX, type SoForaDaVez } from '../../combate'
import { ANULA_DE_PARTIDA, CD_DO_ANULA_MAX, CD_DO_ANULA_MIN, corteLido, type ExcecaoDoAnula, excecaoLida, MENOS_DO_ANULA_MAX, NOME_DA_EXCECAO_MAX, SP_DO_ANULA_MAX, VEZES_DO_ANULA_MAX } from '../../anulaODano'
import { lerSoSe, type SoSe } from '../../requisitos/soSe'
import { ATRIBUTO_DA_PECA_MAX, atributoNoMotor, ATRIBUTOS_DO_SELO_MAX, AVISO_DO_GATILHO_MAX, CASAS_DO_DE_QUEM_MAX, CASAS_DO_MOVER_MAX, CASAS_DO_PERTO_MAX, CORTE_DA_RACA_MAX, CUSTO_DA_RESPOSTA_MAX, type DeQuemDoGatilho, type EfeitoDoGatilho, EFEITOS_DO_GATILHO_MAX, type ElementoDaPeca, ELEMENTOS_DO_IMBUIR_SEMPRE, ELEMENTOS_MAX, FORMULA_DA_PECA_MAX, GATILHO_ANTES_DO_DANO, GATILHOS_COM_DE_QUEM, GATILHOS_DE_GOLPE, GATILHOS_DE_PERTO, GOLPES_DO_ATACAR_REFORCADO_MAX, ID_DA_FORMA_MAX, ID_DA_FORMA_QUE_VETA_MAX, ligaAFormaAntesDoDano, NOME_CURTO_MAX, type PecaGatilho, type PecaImbuir, type PecaPergunta, type PecaRaca, type PecaSeloPelasRespostas, type PecaStatus, type PerguntaDaPeca, PERGUNTAS_MAX, type QuandoOGatilhoDispara, RECURSOS_DA_RESPOSTA, type RespostaDaPeca, RESPOSTAS_POR_PERGUNTA_MAX, RESPOSTAS_POR_PERGUNTA_MIN, respostasVetadas, TEXTO_DA_PERGUNTA_MAX, TURNOS_DA_PECA_MAX, TURNOS_DO_SELO_PERGUNTADO_MAX } from './tipos'
import { atributo, BATIDAS, condicao, type Cru, inteiro, lista, registro, simOuNao, soChaves, texto, torta, umDe, valeEm } from './leitor'
import { elementoDeFabrica, IDS_DOS_ELEMENTOS, PECA_DE_PARTIDA } from './padroes'
import type { PecaDaMecanica, PecaResiste } from './tiposDaInvocacaoEDoDevolve'

/** A leitura das peças Pergunta na hora, Imbuir, Selo pelas respostas, Gatilho e Raça, e o "enquanto" das peças. */

function resposta(valor: unknown, onde: string): RespostaDaPeca {
  const peca = registro(valor, onde)
  soChaves(peca, ['nome', 'bate', 'dano', 'condicao', 'perfuracao', 'mover', 'custo', 'formula', 'naoValeCom'], onde)
  const lida: RespostaDaPeca = { nome: texto(peca.nome, NOME_CURTO_MAX, `${onde} (nome)`), dano: inteiro(peca.dano ?? 0, -200, 200, `${onde} (dano)`), perfuracao: inteiro(peca.perfuracao ?? 0, 0, 100, `${onde} (% que passa do Escudo)`) }
  if (peca.bate !== undefined) lida.bate = umDe(peca.bate, BATIDAS, `${onde} (como bate)`)
  if (peca.condicao !== undefined) lida.condicao = condicao(peca.condicao, onde)
  if (peca.mover !== undefined) {
    const mover = registro(peca.mover, `${onde} (move)`)
    soChaves(mover, ['rumo', 'casas'], `${onde} (move)`)
    lida.mover = { rumo: umDe(mover.rumo, ['longe', 'perto'] as const, `${onde} (puxa ou empurra)`), casas: inteiro(mover.casas, 1, CASAS_DO_MOVER_MAX, `${onde} (casas)`) }
  }
  // L10 (PCU): o preço da resposta.
  if (peca.custo !== undefined) {
    const custo = registro(peca.custo, `${onde} (custo)`)
    soChaves(custo, ['recurso', 'valor'], `${onde} (custo)`)
    lida.custo = { recurso: umDe(custo.recurso, RECURSOS_DA_RESPOSTA, `${onde} (custo em)`), valor: inteiro(custo.valor, 1, CUSTO_DA_RESPOSTA_MAX, `${onde} (quanto custa)`) }
  }
  // P1 (migração das habilidades): a fórmula que troca a da técnica e a forma que veta a resposta.
  if (peca.formula !== undefined) lida.formula = texto(peca.formula, FORMULA_DA_RESPOSTA_MAX, `${onde} (fórmula do dano)`)
  if (peca.naoValeCom !== undefined) lida.naoValeCom = texto(peca.naoValeCom, ID_DA_FORMA_QUE_VETA_MAX, `${onde} (não vale com a forma)`)
  return lida
}

/** P1: o teto da fórmula da resposta (o mesmo da fórmula do dano da técnica, `FORMULA_MAX` de modelo.ts). */
const FORMULA_DA_RESPOSTA_MAX = 200

export function lerPergunta(peca: Cru, onde: string): PecaPergunta {
  soChaves(peca, ['tipo', 'perguntas', 'npc'], onde)
  const partida = PECA_DE_PARTIDA.pergunta
  const perguntas =
    peca.perguntas === undefined
      ? partida.perguntas
      : lista(peca.perguntas, 1, PERGUNTAS_MAX, `${onde} (perguntas)`).map((item, i): PerguntaDaPeca => {
          const ondeDela = `${onde} (pergunta ${i + 1})`
          const pergunta = registro(item, ondeDela)
          soChaves(pergunta, ['texto', 'respostas', 'escolha'], ondeDela)
          const respostas = lista(pergunta.respostas, RESPOSTAS_POR_PERGUNTA_MIN, RESPOSTAS_POR_PERGUNTA_MAX, `${ondeDela} (respostas)`).map((r, j) => resposta(r, `${ondeDela} (resposta ${j + 1})`))
          if (new Set(respostas.map((r) => r.nome.trim().toLocaleLowerCase('pt-BR'))).size !== respostas.length) torta(`${ondeDela}: duas respostas com o mesmo nome`)
          const lida: PerguntaDaPeca = { texto: texto(pergunta.texto, TEXTO_DA_PERGUNTA_MAX, `${ondeDela} (texto)`), respostas }
          // P1: "a resposta é escolha de quem usa" (sim ou ausente).
          if (pergunta.escolha !== undefined) {
            if (pergunta.escolha !== true) torta(`${ondeDela}: "escolha de quem usa" é sim ou ausente`)
            lida.escolha = true
          }
          return lida
        })
  // P1: a linha da batalha guarda um veto só por técnica.
  if (respostasVetadas(perguntas) > 1) torta(`${onde}: só uma resposta por técnica deixa de valer com uma forma ligada`)
  return { tipo: 'pergunta', perguntas, npc: umDe(peca.npc ?? partida.npc, ['primeira', 'mestre'] as const, `${onde} (NPC)`) }
}

function elemento(valor: unknown, onde: string): ElementoDaPeca {
  const peca = registro(valor, onde)
  soChaves(peca, ['id', 'nome', 'dano', 'condicao', 'sp', 'desvantagem'], onde)
  const id = umDe(peca.id, [...IDS_DOS_ELEMENTOS, 'proprio'] as const, `${onde} (qual elemento)`)
  // O de fábrica completa pela tabela; o próprio nasce neutro (o nome é obrigatório).
  const base: ElementoDaPeca = id === 'proprio' ? { id, nome: '', dano: 0, sp: 0, desvantagem: false } : elementoDeFabrica(id)
  const lido: ElementoDaPeca = {
    id,
    nome: texto(peca.nome ?? base.nome, NOME_CURTO_MAX, `${onde} (nome)`),
    dano: inteiro(peca.dano ?? base.dano, -200, 200, `${onde} (dano)`),
    sp: inteiro(peca.sp ?? base.sp, 0, 200, `${onde} (SP)`),
    desvantagem: simOuNao(peca.desvantagem ?? base.desvantagem, `${onde} (desvantagem)`),
  }
  // `condicao: null` tira a condição de fábrica (o Fogo sem queimar).
  if (peca.condicao === undefined && base.condicao !== undefined) lido.condicao = base.condicao
  else if (peca.condicao !== undefined && peca.condicao !== null) lido.condicao = condicao(peca.condicao, onde)
  return lido
}

export function lerImbuir(peca: Cru, onde: string): PecaImbuir {
  soChaves(peca, ['tipo', 'elementos', 'valeEm', 'sempre'], onde)
  // Kit magnético: o "Vale em" do Imbuir (aditivo; "todo golpe" sem etiqueta é o mesmo que sem o campo).
  const vale = peca.valeEm === undefined ? undefined : valeEm(peca.valeEm, onde)
  const comVale = vale === undefined || (vale.em === 'todo' && vale.etiqueta === undefined) ? {} : { valeEm: vale }
  const lida: PecaImbuir = peca.elementos === undefined ? { ...PECA_DE_PARTIDA.imbuir, ...comVale } : { tipo: 'imbuir', elementos: elementosDoImbuir(peca.elementos, onde), ...comVale }
  if (peca.sempre === undefined) return lida
  // P6 (migração das habilidades): o Imbuir sem ligar vira a pergunta de todo golpe do dono, "Sim ou Não" com um número só.
  if (peca.sempre !== true) torta(`${onde}: "vale sem ligar" é sim ou ausente`)
  if (lida.elementos.length !== ELEMENTOS_DO_IMBUIR_SEMPRE) torta(`${onde}: sem ligar, o Imbuir tem um elemento só`)
  if (lida.elementos.some((item) => item.condicao !== undefined)) torta(`${onde}: sem ligar, o elemento não põe condição (tire a condição dele)`)
  if (lida.valeEm !== undefined) torta(`${onde}: sem ligar, o Imbuir vale em todo golpe do dono (tire o "Vale em")`)
  return { ...lida, sempre: true }
}

function elementosDoImbuir(valor: unknown, onde: string): ElementoDaPeca[] {
  const elementos = lista(valor, 0, ELEMENTOS_MAX, `${onde} (elementos)`).map((item, i) => elemento(item, `${onde} (elemento ${i + 1})`))
  const deFabrica = elementos.filter((item) => item.id !== 'proprio').map((item) => item.id)
  if (new Set(deFabrica).size !== deFabrica.length) torta(`${onde}: o mesmo elemento duas vezes`)
  if (new Set(elementos.map((item) => item.nome.trim().toLocaleLowerCase('pt-BR'))).size !== elementos.length) torta(`${onde}: dois elementos com o mesmo nome`)
  return elementos
}

/** P5 (migração das habilidades): o Selo pelas respostas. */
export function lerSeloPelasRespostas(peca: Cru, onde: string): PecaSeloPelasRespostas {
  soChaves(peca, ['tipo', 'nome', 'natureza', 'turnos', 'atributo', 'soNosAliados', 'reforcaOAtacar'], onde)
  // O disco guarda só o que difere da peça de partida (`pecaParaGuardar`): o que falta é o dela.
  const partida = PECA_DE_PARTIDA.seloPelasRespostas
  const turnos = registro(peca.turnos ?? partida.turnos, `${onde} (turnos perguntados)`)
  soChaves(turnos, ['minimo', 'maximo'], `${onde} (turnos perguntados)`)
  const minimo = inteiro(turnos.minimo, 1, TURNOS_DO_SELO_PERGUNTADO_MAX, `${onde} (o mínimo de turnos)`)
  const lida: PecaSeloPelasRespostas = {
    tipo: 'seloPelasRespostas',
    nome: texto(peca.nome ?? partida.nome, NOME_DO_SELO_MAX, `${onde} (nome do selo)`),
    natureza: umDe(peca.natureza ?? partida.natureza, ['buff', 'debuff'] as const, `${onde} (positivo ou negativo)`),
    turnos: { minimo, maximo: inteiro(turnos.maximo, minimo, TURNOS_DO_SELO_PERGUNTADO_MAX, `${onde} (o máximo de turnos)`) },
  }
  if (peca.atributo !== undefined) {
    const atributo = registro(peca.atributo, `${onde} (atributo perguntado)`)
    soChaves(atributo, ['opcoes', 'formula'], `${onde} (atributo perguntado)`)
    const opcoes = lista(atributo.opcoes, 1, ATRIBUTOS_DO_SELO_MAX, `${onde} (os atributos que entram)`).map((item, i) => texto(item, ATRIBUTO_DA_PECA_MAX, `${onde} (atributo ${i + 1})`))
    // A Velocidade é a Agilidade no motor: as duas na lista dariam a mesma resposta.
    if (new Set(opcoes.map(atributoNoMotor)).size !== opcoes.length) torta(`${onde}: o mesmo atributo duas vezes`)
    lida.atributo = { opcoes, formula: texto(atributo.formula, FORMULA_DA_PECA_MAX, `${onde} (o quanto o atributo ganha)`) }
  }
  if (peca.soNosAliados !== undefined) {
    if (peca.soNosAliados !== true) torta(`${onde}: "só nos aliados" é sim ou ausente`)
    lida.soNosAliados = true
  }
  if (peca.reforcaOAtacar !== undefined) {
    const reforco = registro(peca.reforcaOAtacar, `${onde} (Atacar reforçado)`)
    soChaves(reforco, ['golpes', 'formula', 'condicao'], `${onde} (Atacar reforçado)`)
    lida.reforcaOAtacar = {
      golpes: inteiro(reforco.golpes, 1, GOLPES_DO_ATACAR_REFORCADO_MAX, `${onde} (golpes do Atacar)`),
      formula: texto(reforco.formula, FORMULA_DA_PECA_MAX, `${onde} (o dano a mais de cada golpe)`),
      condicao: condicao(reforco.condicao, `${onde} (Atacar reforçado)`),
    }
  }
  return lida
}

export const QUANDOS: readonly QuandoOGatilhoDispara[] = ['inicio', 'comeco', 'rodada', 'vidaAbaixo', 'aoReceber', 'aoAcertar', 'aoCair', 'aoSerAtingido', 'aoDerrubar', 'aoEsquivar', 'inimigoEntra', 'inimigoSai']

function excecaoDoAnula(valor: unknown, onde: string): ExcecaoDoAnula {
  return excecaoLida(valor) ?? torta(`${onde}: a exceção é um tipo de dano ou um nome (até ${NOME_DA_EXCECAO_MAX} letras)`)
}

/** O "Anula o dano": os campos que faltam vêm do de partida (`ANULA_DE_PARTIDA`). */
function lerAnula(peca: Cru, onde: string): EfeitoDoGatilho {
  soChaves(peca, ['tipo', 'por', 'vezes', 'paga', 'teste', 'cd', 'como', 'exceto', 'corte'], onde)
  const partida = ANULA_DE_PARTIDA
  const lido: Extract<EfeitoDoGatilho, { tipo: 'anula' }> = {
    tipo: 'anula',
    por: umDe(peca.por ?? partida.por, ['sempre', 'rodada', 'batalha'] as const, `${onde} (limite)`),
    vezes: inteiro(peca.vezes ?? partida.vezes, 1, VEZES_DO_ANULA_MAX, `${onde} (vezes)`),
    paga: inteiro(peca.paga ?? partida.paga, 0, SP_DO_ANULA_MAX, `${onde} (SP para anular)`),
    teste: texto(peca.teste ?? partida.teste, ATRIBUTO_DA_PECA_MAX, `${onde} (teste)`, true),
    cd: inteiro(peca.cd ?? partida.cd, CD_DO_ANULA_MIN, CD_DO_ANULA_MAX, `${onde} (CD)`),
  }
  if (peca.como !== undefined) lido.como = umDe(peca.como, ['e', 'ou'] as const, `${onde} (paga e/ou testa)`)
  if (peca.exceto !== undefined) lido.exceto = excecaoDoAnula(peca.exceto, `${onde} (a não ser que)`)
  // Pedido de 28/11/2026: anular só uma parte (−N de dano ou −X%); sem o campo = tudo, como a peça de antes.
  if (peca.corte !== undefined) lido.corte = corteLido(peca.corte) ?? torta(`${onde} (quanto anula): −N de dano (1 a ${MENOS_DO_ANULA_MAX}) ou −X% (1 a 100)`)
  return lido
}

function efeitoDoGatilho(valor: unknown, onde: string): EfeitoDoGatilho {
  const peca = registro(valor, onde)
  const tipo = umDe(peca.tipo, ['atributo', 'recuperar', 'escudo', 'condSi', 'condAlvo', 'aviso', 'anula', 'foraDaVez'] as const, `${onde} (tipo)`)
  switch (tipo) {
    case 'atributo': {
      soChaves(peca, ['tipo', 'atributo', 'valor', 'turnos'], onde)
      const valorLido = inteiro(peca.valor, -200, 200, `${onde} (quanto sobe)`)
      if (valorLido === 0) torta(`${onde}: o quanto sobe não pode ser 0`)
      return { tipo, atributo: atributo(peca.atributo, onde), valor: valorLido, turnos: inteiro(peca.turnos, 1, TURNOS_DA_PECA_MAX, `${onde} (turnos)`) }
    }
    case 'recuperar':
      soChaves(peca, ['tipo', 'recurso', 'valor', 'turnos'], onde)
      return { tipo, recurso: umDe(peca.recurso, ['hp', 'sp'] as const, `${onde} (vida ou SP)`), valor: inteiro(peca.valor, 1, 500, `${onde} (quanto recupera)`), turnos: inteiro(peca.turnos, 1, TURNOS_DA_PECA_MAX, `${onde} (turnos)`) }
    case 'escudo':
      soChaves(peca, ['tipo', 'valor'], onde)
      return { tipo, valor: inteiro(peca.valor, 1, 500, `${onde} (Escudo)`) }
    case 'condSi':
    case 'condAlvo':
      soChaves(peca, ['tipo', 'condicao', 'ateTirar'], onde)
      if (peca.ateTirar !== undefined && peca.ateTirar !== true) torta(`${onde}: "até tirarem" é ligado ou ausente`)
      return { tipo, condicao: condicao(peca.condicao, onde), ...(peca.ateTirar === true ? { ateTirar: true } : {}) }
    case 'aviso':
      soChaves(peca, ['tipo', 'texto'], onde)
      return { tipo, texto: texto(peca.texto, AVISO_DO_GATILHO_MAX, `${onde} (texto do aviso)`) }
    case 'anula':
      return lerAnula(peca, onde)
    case 'foraDaVez':
      soChaves(peca, ['tipo', 'acao', 'deGraca'], onde)
      return { tipo, acao: acaoDoGatilho(peca.acao, onde), deGraca: simOuNao(peca.deGraca, `${onde} (de graça)`) }
  }
}

/** L5 (GAT): o que o "Age fora da vez" do gatilho deixa: qualquer ação, só o Atacar ou só a técnica X (pelo nome). */
function acaoDoGatilho(valor: unknown, onde: string): 'qualquer' | SoForaDaVez {
  if (typeof valor !== 'object' || valor === null) return umDe(valor, ['qualquer', 'atacar'] as const, `${onde} (o que pode)`)
  const peca = registro(valor, `${onde} (só a técnica)`)
  soChaves(peca, ['tecnica'], `${onde} (só a técnica)`)
  return { tecnica: texto(peca.tecnica, NOME_DO_GOLPE_MAX, `${onde} (o nome da técnica)`) }
}

/** L4 (SOS 1): as peças que levam o "Enquanto" na passiva. */
export type PecaComEnquanto = PecaGatilho | PecaRaca | PecaStatus | PecaResiste

export function levaEnquanto(peca: PecaDaMecanica): peca is PecaComEnquanto {
  return peca.tipo === 'gatilho' || peca.tipo === 'raca' || peca.tipo === 'status' || peca.tipo === 'resiste'
}

/** L4 (SOS 1): a peça com o "Enquanto" novo; `undefined` tira (vale sempre, como a peça de antes). */
export function comOEnquanto(peca: PecaComEnquanto, soSe: SoSe | undefined): PecaComEnquanto {
  if (soSe !== undefined) return { ...peca, soSe }
  switch (peca.tipo) {
    case 'gatilho': {
      const { soSe: _fora, ...sem } = peca
      return sem
    }
    case 'raca': {
      const { soSe: _fora, ...sem } = peca
      return sem
    }
    case 'status': {
      const { soSe: _fora, ...sem } = peca
      return sem
    }
    case 'resiste': {
      const { soSe: _fora, ...sem } = peca
      return sem
    }
  }
}

/** L4 (SOS 1): o "Enquanto" das peças da passiva (Raça, Muda atributo, Dispara sozinha e Resiste), lido pelo componente do "Só se". */
export function enquantoDaPeca(valor: unknown, onde: string): SoSe {
  const lido = lerSoSe(valor, 'passiva')
  if (!lido.ok) torta(`${onde}: ${lido.motivo}`)
  return lido.soSe
}

export function lerGatilho(peca: Cru, onde: string): PecaGatilho {
  soChaves(peca, ['tipo', 'quando', 'n', 'vezes', 'pergunta', 'ficaCom', 'efeitos', 'se', 'soSe', 'deQuem', 'daForma'], onde)
  const partida = PECA_DE_PARTIDA.gatilho
  const quando = umDe(peca.quando ?? partida.quando, QUANDOS, `${onde} (quando)`)
  const efeitos = peca.efeitos === undefined ? partida.efeitos : lista(peca.efeitos, 1, EFEITOS_DO_GATILHO_MAX, `${onde} (efeitos)`).map((item, i) => efeitoDoGatilho(item, `${onde} (efeito ${i + 1})`))
  const lido: PecaGatilho = {
    tipo: 'gatilho',
    quando,
    n: GATILHOS_DE_PERTO.includes(quando) ? inteiro(peca.n ?? partida.n, 1, CASAS_DO_PERTO_MAX, `${onde} (casas)`) : inteiro(peca.n ?? partida.n, 1, 99, `${onde} (rodada ou %)`),
    vezes: umDe(peca.vezes ?? partida.vezes, ['sempre', 'umaPorBatalha', 'umaPorRodada'] as const, `${onde} (quantas vezes)`),
    pergunta: simOuNao(peca.pergunta ?? partida.pergunta, `${onde} (pergunta antes)`),
    efeitos,
  }
  if (peca.ficaCom !== undefined) {
    if (quando !== 'aoCair') torta(`${onde}: o "fica com N de vida" só vale no "Ao cair"`)
    lido.ficaCom = inteiro(peca.ficaCom, 1, 9999, `${onde} (vida que fica)`)
  }
  // Kit magnético (E2): o "só em" só nos gatilhos de golpe; "todo golpe" sem etiqueta não filtra (fica sem o campo).
  if (peca.se !== undefined) {
    const se = valeEm(peca.se, `${onde} (só em)`)
    if (!GATILHOS_DE_GOLPE.includes(quando)) torta(`${onde}: o "só em" só vale nos gatilhos de golpe ("Ao acertar", "Ao receber dano", "Ao derrubar", "Ao esquivar")`)
    if (se.em !== 'todo' || se.etiqueta !== undefined) lido.se = se
  }
  // Pedido de 27/11/2026: o "Anula o dano" só existe antes do dano, e o "Ao ser atingido" dispara sozinho, só com ele.
  // L5c do laboratório (a Pele de Pedra): ou o "Age fora da vez" com "só a técnica X", que liga a forma X antes do dano.
  const anula = efeitos.filter((efeito) => efeito.tipo === 'anula').length
  if (quando === GATILHO_ANTES_DO_DANO) {
    if (efeitos.length !== 1 || (anula !== 1 && !ligaAFormaAntesDoDano(efeitos[0]))) torta(`${onde}: o "Ao ser atingido (antes do dano)" leva só o "Anula o dano" ou o "Liga a forma"`)
    if (lido.pergunta) torta(`${onde}: o "Ao ser atingido (antes do dano)" dispara sozinho (sem pergunta)`)
    // O limite dele é o do "Anula o dano" (por rodada, por batalha): o "uma vez por batalha" do gatilho não vale aqui.
    if (lido.vezes !== 'sempre') torta(`${onde}: o limite do "Ao ser atingido (antes do dano)" é o do "Anula o dano"`)
  } else if (anula > 0) torta(`${onde}: o "Anula o dano" só vale no "Ao ser atingido (antes do dano)"`)
  if (peca.soSe !== undefined) lido.soSe = enquantoDaPeca(peca.soSe, `${onde} (enquanto)`)
  // M3 (D6): a forma dona desta Passiva (o id manda; o nome é só para a tela).
  if (peca.daForma !== undefined) {
    const daForma = registro(peca.daForma, `${onde} (da forma)`)
    soChaves(daForma, ['id', 'nome'], `${onde} (da forma)`)
    lido.daForma = { id: texto(daForma.id, ID_DA_FORMA_MAX, `${onde} (id da forma)`), nome: texto(daForma.nome, NOME_CURTO_MAX, `${onde} (nome da forma)`) }
  }
  // L5 (GAT): o "de quem" só nos gatilhos de um acontecimento com alguém.
  if (peca.deQuem !== undefined) {
    if (!GATILHOS_COM_DE_QUEM.includes(quando)) torta(`${onde}: o "de quem" só vale nos gatilhos de um acontecimento (receber dano, acertar, cair, derrubar, esquivar, vida abaixo)`)
    lido.deQuem = deQuemDoGatilho(peca.deQuem, `${onde} (de quem)`)
  }
  return lido
}

/** L5 (GAT): o "de quem" do gatilho: das minhas criaturas, ou de um aliado a até N casas. */
function deQuemDoGatilho(valor: unknown, onde: string): DeQuemDoGatilho {
  const peca = registro(valor, onde)
  const tipo = umDe(peca.tipo, ['criaturas', 'aliado'] as const, `${onde} (tipo)`)
  if (tipo === 'criaturas') {
    soChaves(peca, ['tipo'], onde)
    return { tipo }
  }
  soChaves(peca, ['tipo', 'casas'], onde)
  return { tipo, casas: inteiro(peca.casas, 1, CASAS_DO_DE_QUEM_MAX, `${onde} (casas)`) }
}

export function lerRaca(peca: Cru, onde: string): PecaRaca {
  soChaves(peca, ['tipo', 'corta', 'cortaPorcento', 'soma', 'somaValor', 'somaEm', 'naoDesvia', 'naoDesviaQuem', 'soSe'], onde)
  const partida = PECA_DE_PARTIDA.raca
  const lida: PecaRaca = {
    tipo: 'raca',
    corta: simOuNao(peca.corta ?? partida.corta, `${onde} (corta)`),
    // Pedido de 27/11/2026: até 100% (o dono não toma dano: o motor registra "Intangível", `anulaODano.ts`).
    cortaPorcento: inteiro(peca.cortaPorcento ?? partida.cortaPorcento, 1, CORTE_DA_RACA_MAX, `${onde} (% cortada)`),
    soma: simOuNao(peca.soma ?? partida.soma, `${onde} (soma)`),
    somaValor: inteiro(peca.somaValor ?? partida.somaValor, 1, 200, `${onde} (dano somado)`),
    somaEm: umDe(peca.somaEm ?? partida.somaEm, ['fisico', 'corpo'] as const, `${onde} (em que golpes)`),
    naoDesvia: simOuNao(peca.naoDesvia ?? partida.naoDesvia, `${onde} (não desvia)`),
    naoDesviaQuem: umDe(peca.naoDesviaQuem ?? partida.naoDesviaQuem, ['dono', 'alvo'] as const, `${onde} (quem não desvia)`),
  }
  if (peca.soSe !== undefined) lida.soSe = enquantoDaPeca(peca.soSe, `${onde} (enquanto)`)
  return lida
}
