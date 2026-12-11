import { NOME_DO_GOLPE_MAX, SAIDAS_DA_TECNICA } from '../../combate'
import { atributo, type Cru, inteiro, lista, registro, simOuNao, soChaves, texto, torta, umDe } from './leitor'
import { type ACadaVezDaLigada, type AcumuladorDaPeca, DE_ONDE_VOLTA, devolveCombinavel, type OpcaoDaLigada, OPCOES_DA_LIGADA_MAX, type PecaDevolve, type PecaLigada, type PecaReageComoSempre, type PecaResiste, type PecaValor, PERTO_DO_REBATE_MAX, PORCENTO_DO_DEVOLVE_MAX, QUANDO_VOLTA, type RebateDaPeca, RECURSO_A_CADA_VEZ_MAX, RODADA_DA_LIGADA_MAX, type ValorDaPeca } from './tiposDaInvocacaoEDoDevolve'
import { PECA_DE_PARTIDA } from './padroes'
import { ATRIBUTO_DA_PECA_MAX, CATEGORIAS_DO_TESTE, CD_DO_RESISTE_MAX, NOME_CURTO_MAX, NOMES_QUE_NAO_SAO_VALOR, VALOR_DA_FICHA_MAX, VALORES_MAX } from './tipos'
import { enquantoDaPeca } from './leituraDaPerguntaEDoGatilho'
import { modsDaForma } from './leituraDaForma'

/** A leitura das peças Devolve, Valor, Resiste, Ligada e Reage como sempre. */

export function lerDevolve(peca: Cru, onde: string): PecaDevolve {
  soChaves(peca, ['tipo', 'escolha', 'divide', 'soma', 'porcento', 'de', 'quando', 'revida', 'comReacao', 'doQueChega'], onde)
  const partida = PECA_DE_PARTIDA.devolve
  const lida: PecaDevolve = {
    tipo: 'devolve',
    escolha: simOuNao(peca.escolha ?? partida.escolha, `${onde} (duas saídas)`),
    divide: inteiro(peca.divide ?? partida.divide, 1, 20, `${onde} (divide por)`),
    soma: texto(peca.soma ?? partida.soma, ATRIBUTO_DA_PECA_MAX, `${onde} (atributo somado)`, true),
  }
  // L3: as opções da versão 10; ausentes, a peça é a de antes.
  if (peca.porcento !== undefined) lida.porcento = inteiro(peca.porcento, 1, PORCENTO_DO_DEVOLVE_MAX, `${onde} (quanto volta, %)`)
  if (peca.de !== undefined) lida.de = umDe(peca.de, DE_ONDE_VOLTA, `${onde} (de onde volta)`)
  if (peca.quando !== undefined) lida.quando = umDe(peca.quando, QUANDO_VOLTA, `${onde} (quando volta)`)
  if (peca.revida !== undefined) {
    if (peca.revida !== true) torta(`${onde} (revida) só aceita "sim"`)
    lida.revida = true
  }
  // L5f (DEV (a)): "com a reação de quem atacou" só na parte em %, e não junto do revide (que já é um golpe com reação).
  if (peca.comReacao !== undefined) {
    if (peca.comReacao !== true) torta(`${onde} (com a reação de quem atacou) só aceita "sim"`)
    if (lida.porcento === undefined || lida.revida === true) torta(`${onde} (com a reação de quem atacou) só vale na parte em %, sem o revide`)
    lida.comReacao = true
  }
  // P10 (migração das habilidades): o rebate é outra volta (o que chegou + a soma); não junta com as da L3.
  if (peca.doQueChega !== undefined) {
    if (devolveCombinavel(lida)) torta(`${onde}: o rebate (o que chegou volta) não junta com as outras voltas`)
    lida.doQueChega = rebateLido(peca.doQueChega, `${onde} (rebate)`)
  }
  return lida
}

/** P10: o rebate da peça Devolve, com o "perto" opcional (à frente de lado N, ou o raio de N casas). */
function rebateLido(valor: unknown, onde: string): RebateDaPeca {
  const cru = registro(valor, onde)
  soChaves(cru, ['perto'], onde)
  if (cru.perto === undefined) return {}
  const perto = registro(cru.perto, `${onde} (perto)`)
  const tipo = umDe(perto.tipo, ['frente', 'raio'] as const, `${onde} (perto)`)
  if (tipo === 'frente') {
    soChaves(perto, ['tipo', 'lado'], `${onde} (perto)`)
    return { perto: { tipo, lado: inteiro(perto.lado, 1, PERTO_DO_REBATE_MAX, `${onde} (lado do perto)`) } }
  }
  soChaves(perto, ['tipo', 'casas'], `${onde} (perto)`)
  return { perto: { tipo, casas: inteiro(perto.casas, 1, PERTO_DO_REBATE_MAX, `${onde} (casas do perto)`) } }
}

/** Kit magnético (PLANO.md D8): os Valores da ficha, de 1 a 6, nome só de letras, sem repetir nem usar o que a fórmula já lê. */
export function lerValor(peca: Cru, onde: string): PecaValor {
  soChaves(peca, ['tipo', 'valores'], onde)
  if (peca.valores === undefined) return PECA_DE_PARTIDA.valor
  const valores = lista(peca.valores, 1, VALORES_MAX, `${onde} (valores)`).map((item, i): ValorDaPeca => {
    const ondeDele = `${onde} (valor ${i + 1})`
    const valor = registro(item, ondeDele)
    soChaves(valor, ['nome', 'n'], ondeDele)
    const nome = texto(valor.nome, NOME_CURTO_MAX, `${ondeDele} (nome)`).trim()
    if (!/^[\p{L} ]+$/u.test(nome)) torta(`${ondeDele}: o nome leva só letras e espaços (a fórmula lê palavras)`)
    if (NOMES_QUE_NAO_SAO_VALOR.includes(chaveDoValor(nome))) torta(`${ondeDele}: "${nome}" a fórmula já lê`)
    return { nome, n: inteiro(valor.n, 0, VALOR_DA_FICHA_MAX, `${ondeDele} (número)`) }
  })
  if (new Set(valores.map((valor) => chaveDoValor(valor.nome))).size !== valores.length) torta(`${onde}: dois valores com o mesmo nome`)
  return { tipo: 'valor', valores }
}

/** Kit magnético (E3): o Resiste da passiva (as categorias sem repetir, o "enquanto" do acumulador e o "testa sempre"). */
export function lerResiste(peca: Cru, onde: string): PecaResiste {
  soChaves(peca, ['tipo', 'contra', 'como', 'enquanto', 'testaSempre', 'soSe'], onde)
  const partida = PECA_DE_PARTIDA.resiste
  const contra = peca.contra === undefined ? partida.contra : lista(peca.contra, 1, CATEGORIAS_DO_TESTE.length, `${onde} (contra)`).map((item) => umDe(item, CATEGORIAS_DO_TESTE, `${onde} (contra)`))
  if (new Set(contra).size !== contra.length) torta(`${onde}: a mesma categoria duas vezes`)
  const lida: PecaResiste = { tipo: 'resiste', contra, como: umDe(peca.como ?? partida.como, ['vantagem', 'imune'] as const, `${onde} (vantagem ou imune)`) }
  if (peca.enquanto !== undefined) {
    const ondeDoEnquanto = `${onde} (enquanto)`
    const enquanto = registro(peca.enquanto, ondeDoEnquanto)
    soChaves(enquanto, ['acumulador', 'nivel'], ondeDoEnquanto)
    const ref = registro(enquanto.acumulador, `${ondeDoEnquanto} (acumulador)`)
    soChaves(ref, ['id', 'nome'], `${ondeDoEnquanto} (acumulador)`)
    const acumulador: AcumuladorDaPeca = { nome: texto(ref.nome, NOME_CURTO_MAX, `${ondeDoEnquanto} (nome do acumulador)`) }
    if (ref.id !== undefined) acumulador.id = texto(ref.id, ATRIBUTO_DA_PECA_MAX, `${ondeDoEnquanto} (id do acumulador)`)
    lida.enquanto = { acumulador, nivel: inteiro(enquanto.nivel, 1, 99, `${ondeDoEnquanto} (nível)`) }
  }
  if (peca.testaSempre !== undefined) {
    const ondeDoTeste = `${onde} (testa sempre)`
    const teste = registro(peca.testaSempre, ondeDoTeste)
    soChaves(teste, ['atributo', 'cd'], ondeDoTeste)
    lida.testaSempre = { atributo: atributo(teste.atributo, ondeDoTeste), cd: inteiro(teste.cd, 1, CD_DO_RESISTE_MAX, `${ondeDoTeste} (CD)`) }
  }
  if (peca.soSe !== undefined) lida.soSe = enquantoDaPeca(peca.soSe, `${onde} (enquanto)`)
  return lida
}

/** M2: o Liga à mão (o lembrete, o "a cada vez" que tem de fazer algo e as opções com nome e mods, sem nome repetido). */
export function lerLigada(peca: Cru, onde: string): PecaLigada {
  soChaves(peca, ['tipo', 'lembra', 'aCadaVez', 'opcoes'], onde)
  const lida: PecaLigada = { tipo: 'ligada' }
  if (peca.lembra !== undefined) {
    const ondeDoLembrete = `${onde} (lembrete)`
    const lembra = registro(peca.lembra, ondeDoLembrete)
    soChaves(lembra, ['quando', 'n'], ondeDoLembrete)
    const quando = umDe(lembra.quando, ['rodada', 'vidaAbaixo'] as const, `${ondeDoLembrete} (quando)`)
    lida.lembra = { quando, n: quando === 'rodada' ? inteiro(lembra.n, 1, RODADA_DA_LIGADA_MAX, `${ondeDoLembrete} (rodada)`) : inteiro(lembra.n, 1, 99, `${ondeDoLembrete} (% da vida)`) }
  }
  if (peca.aCadaVez !== undefined) {
    const ondeDaVez = `${onde} (a cada vez)`
    const vez = registro(peca.aCadaVez, ondeDaVez)
    soChaves(vez, ['hp', 'sp', 'mods'], ondeDaVez)
    const aCadaVez: ACadaVezDaLigada = {
      hp: inteiro(vez.hp ?? 0, -RECURSO_A_CADA_VEZ_MAX, RECURSO_A_CADA_VEZ_MAX, `${ondeDaVez} (HP)`),
      sp: inteiro(vez.sp ?? 0, -RECURSO_A_CADA_VEZ_MAX, RECURSO_A_CADA_VEZ_MAX, `${ondeDaVez} (SP)`),
      mods: modsDaForma(vez.mods ?? [], 0, `${ondeDaVez} (atributos)`),
    }
    if (aCadaVez.hp === 0 && aCadaVez.sp === 0 && aCadaVez.mods.length === 0) torta(`${ondeDaVez}: não faz nada (ponha HP, SP ou um atributo)`)
    lida.aCadaVez = aCadaVez
  }
  if (peca.opcoes !== undefined) {
    const opcoes = lista(peca.opcoes, 1, OPCOES_DA_LIGADA_MAX, `${onde} (opções)`).map((item, i): OpcaoDaLigada => {
      const ondeDela = `${onde} (opção ${i + 1})`
      const opcao = registro(item, ondeDela)
      soChaves(opcao, ['nome', 'mods'], ondeDela)
      return { nome: texto(opcao.nome, NOME_DO_GOLPE_MAX, `${ondeDela} (nome)`).trim(), mods: modsDaForma(opcao.mods, 1, `${ondeDela} (atributos)`) }
    })
    if (new Set(opcoes.map((opcao) => opcao.nome)).size !== opcoes.length) torta(`${onde}: duas opções com o mesmo nome`)
    lida.opcoes = opcoes
  }
  return lida
}

/** M3: o Reage como sempre (só a saída marcada, uma das saídas de toda técnica de reação). */
export function lerReageComoSempre(peca: Cru, onde: string): PecaReageComoSempre {
  soChaves(peca, ['tipo', 'sugerida'], onde)
  const lida: PecaReageComoSempre = { tipo: 'reageComoSempre' }
  if (peca.sugerida !== undefined) lida.sugerida = umDe(peca.sugerida, SAIDAS_DA_TECNICA, `${onde} (a saída marcada)`)
  return lida
}

/** O nome do valor sem acento, sem caixa e com um espaço entre as palavras (a comparação de nomes). */
export function chaveDoValor(nome: string): string {
  return nome.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').replace(/\s+/g, ' ').trim()
}
