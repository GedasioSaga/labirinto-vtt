import { type CategoriaDoTeste, CATEGORIAS_DO_TESTE, NOME_CURTO_MAX as NOME_DO_VALOR_MAX } from '../pecas'
import { ETIQUETA_MAX, etiquetaLida } from '../../etiquetas'
import { NOME_DO_SELO_MAX } from '../../combate'
import { alcanceAceitaOValor, type AlvoDaMecanica, areaAceitaOValor, ATRIBUTO_MAX, CASAS_MAX, CD_MAX, type CdDoTeste, centroDaArea, type FormaDoAlvo, type NumeroDaCd, type QuemRolaNoTeste, type Teste, type TesteNoAcerto } from './tipos'
import { inteiro, lista, numeroSimples, registro, soChaves, texto, torta, umDe } from './leitor'
import { aDedoDaForma } from './leituraDaVersao17'

/** A leitura do alvo (a forma, o alcance, a área) e do teste (quem rola, a CD, o contra o quê). */


function forma(valor: unknown): FormaDoAlvo {
  const peca = registro(valor, 'forma do alvo')
  const tipo = umDe(peca.tipo, ['um', 'varios', 'linha', 'quadrado', 'raio', 'cruz', 'leque'] as const, 'forma do alvo')
  switch (tipo) {
    case 'um':
      soChaves(peca, ['tipo'], 'alvo')
      return { tipo }
    // Versão 3: as duas saem de quem usa, com o tamanho como alcance (a versão é conferida em `mecanicaLida`).
    case 'cruz':
    case 'leque':
      soChaves(peca, ['tipo', 'casas', 'aDedo'], 'alvo')
      return { tipo, casas: inteiro(peca.casas, 1, CASAS_MAX, 'casas'), ...aDedoDaForma(peca) }
    case 'varios': {
      soChaves(peca, ['tipo', 'max', 'dividirDano', 'somaInteira'], 'alvo')
      const lida: FormaDoAlvo = { tipo, max: inteiro(peca.max, 2, CASAS_MAX, 'máximo de alvos') }
      if (peca.dividirDano === true) lida.dividirDano = true
      else if (peca.dividirDano !== undefined) torta('dividir o dano só aceita "sim"')
      if (peca.somaInteira === true && lida.dividirDano !== true) torta('as somas inteiras em cada alvo só valem com o dano dividido')
      if (peca.somaInteira === true) lida.somaInteira = true
      else if (peca.somaInteira !== undefined) torta('as somas inteiras em cada alvo só aceitam "sim"')
      return lida
    }
    case 'linha': {
      soChaves(peca, ['tipo', 'casas', 'diagonal', 'aDedo'], 'alvo')
      const lida: FormaDoAlvo = { tipo, casas: inteiro(peca.casas, 1, CASAS_MAX, 'casas'), ...aDedoDaForma(peca) }
      if (peca.diagonal === true) lida.diagonal = true
      else if (peca.diagonal !== undefined) torta('incluir a diagonal só aceita "sim"')
      // A casa a dedo conta para um dos 4 lados: na diagonal ela não tem onde cair.
      if (lida.diagonal === true && lida.aDedo !== undefined) torta('a linha que inclui a diagonal não aceita a área feita a dedo')
      return lida
    }
    case 'raio': {
      soChaves(peca, ['tipo', 'casas', 'centro', 'aDedo'], 'alvo')
      const lida: FormaDoAlvo = { tipo, casas: inteiro(peca.casas, 1, CASAS_MAX, 'casas'), ...aDedoDaForma(peca) }
      // Fase 6: em volta de um ponto ou de uma ficha escolhida; 'si' (ou ausente) = em volta de quem usa, como sempre.
      const centro = umDe(peca.centro ?? 'si', ['si', 'alvo', 'ponto'] as const, 'centro da área')
      if (centro !== 'si') lida.centro = centro
      return lida
    }
    case 'quadrado': {
      soChaves(peca, ['tipo', 'lado', 'centro', 'aDedo'], 'alvo')
      const lado = inteiro(peca.lado, 1, CASAS_MAX, 'lado do quadrado')
      const centro = umDe(peca.centro, ['si', 'frente', 'ponto'] as const, 'centro do quadrado')
      if (centro === 'si' && lado % 2 === 0) torta('o quadrado em volta de quem usa precisa de lado ímpar (3x3, 5x5)')
      if (centro === 'ponto' && lado % 2 === 0) torta('o quadrado em volta de um ponto precisa de lado ímpar (3x3, 5x5)')
      return { tipo, lado, centro, ...aDedoDaForma(peca) }
    }
  }
}

/** Versão 6: o nome de um valor da ficha no alvo (o mesmo teto e as mesmas letras da peça Valores da ficha). */
function nomeDoValor(valor: unknown, onde: string): string {
  const nome = texto(valor, NOME_DO_VALOR_MAX, onde).trim()
  if (!/^[\p{L} ]+$/u.test(nome)) torta(`${onde} leva só letras e espaços`)
  return nome
}

/** Versão 6 (kit magnético): a caixa corpo a corpo, a etiqueta exigida e o alcance e a área do valor da ficha. */
function alvoDaVersao6(peca: Record<string, unknown>, lido: AlvoDaMecanica): AlvoDaMecanica {
  const comSeis: AlvoDaMecanica = { ...lido }
  if (peca.corpoACorpo !== undefined) {
    if (peca.corpoACorpo !== true) torta('o "golpe corpo a corpo" do alvo é sim ou ausente')
    if (lido.quem === 'si') torta('"em si" não é golpe corpo a corpo')
    comSeis.corpoACorpo = true
  }
  // P7 (migração das habilidades): o "sem somar a raça" é uma opção da caixa corpo a corpo.
  if (peca.corpoACorpoSemRaca !== undefined) {
    if (peca.corpoACorpoSemRaca !== true || comSeis.corpoACorpo !== true) torta('o "sem somar a raça" só vale no golpe corpo a corpo, sim ou ausente')
    comSeis.corpoACorpoSemRaca = true
  }
  if (peca.exigeEtiqueta !== undefined) {
    const etiqueta = etiquetaLida(peca.exigeEtiqueta)
    if (etiqueta === null) torta(`a etiqueta que o alvo precisa ter tem de 1 a ${ETIQUETA_MAX} letras`)
    comSeis.exigeEtiqueta = etiqueta
  }
  if (peca.alcanceDoValor !== undefined) {
    if (!alcanceAceitaOValor(lido)) torta('o alcance do valor da ficha precisa do alcance de reserva, sem o anel')
    comSeis.alcanceDoValor = nomeDoValor(peca.alcanceDoValor, 'o valor do alcance')
  }
  if (peca.areaDoValor !== undefined) {
    if (!areaAceitaOValor(lido.forma)) torta('o tamanho da área do valor da ficha só vale no raio, na linha, na cruz e no leque')
    comSeis.areaDoValor = nomeDoValor(peca.areaDoValor, 'o valor da área')
  }
  return comSeis
}

export function alvo(valor: unknown): AlvoDaMecanica {
  const peca = registro(valor, 'alvo')
  soChaves(peca, ['quem', 'forma', 'exigeSelo', 'alcance', 'alcanceMinimo', 'estado', 'corpoACorpo', 'corpoACorpoSemRaca', 'exigeEtiqueta', 'alcanceDoValor', 'areaDoValor', 'semAlvo', 'poupa'], 'alvo', 'alvo')
  const quem = umDe(peca.quem, ['inimigos', 'aliados', 'todos', 'si', 'escolha'] as const, 'quem o alvo pega')
  const lida = forma(peca.forma)
  // Construtor C3: a área marca os inimigos, os aliados (a cura em área) ou todos; "em si" não tem área.
  if (quem === 'si' && lida.tipo !== 'um') torta('"em si" é um alvo só')
  const lido: AlvoDaMecanica = { quem, forma: lida }
  if (peca.exigeSelo !== undefined) lido.exigeSelo = texto(peca.exigeSelo, NOME_DO_SELO_MAX, 'o selo que o alvo precisa ter')
  if (peca.alcance !== undefined) {
    // Fase 6: o alcance mede o alvo escolhido, ou o centro da área longe; a área que sai de quem usa já tem o tamanho dela.
    const escolhido = lida.tipo === 'um' || lida.tipo === 'varios' || centroDaArea(lida) !== null
    if (quem === 'si' || !escolhido) torta('o alcance só vale no alvo escolhido ou no centro da área longe')
    lido.alcance = inteiro(peca.alcance, 1, CASAS_MAX, 'alcance (casas)')
  }
  if (peca.alcanceMinimo !== undefined) {
    // Versão 3 (o anel): só no alvo escolhido um a um; a área longe mede só até o centro.
    if (lido.alcance === undefined || (lida.tipo !== 'um' && lida.tipo !== 'varios')) torta('o alcance mínimo (o anel) só vale no alvo escolhido, junto com o alcance')
    lido.alcanceMinimo = inteiro(peca.alcanceMinimo, 2, lido.alcance, 'alcance mínimo (casas)')
  }
  if (peca.estado !== undefined && umDe(peca.estado, ['dePe', 'caido'] as const, 'estado do alvo') === 'caido') {
    // Fase 6 (decisão C18): o caído é escolhido um a um (a área de hoje não marca quem caiu). L6 (LAD, versão 12): também o
    // inimigo caído ou qualquer um (o Erguer), nunca em si.
    if (quem === 'si' || (lida.tipo !== 'um' && lida.tipo !== 'varios')) torta('o alvo caído é escolhido (um ou vários), sem área e não em si')
    lido.estado = 'caido'
  }
  // P3 (migração das habilidades): sem alvo só no alvo escolhido (marcar fica opcional; o alcance mede quem for marcado), nunca no caído.
  if (peca.semAlvo !== undefined) {
    if (peca.semAlvo !== true) torta('o "sem alvo" é sim ou ausente')
    if (quem === 'si' || (lida.tipo !== 'um' && lida.tipo !== 'varios') || lido.estado !== undefined) torta('"sem alvo" só no alvo escolhido, sem área nem caído')
    lido.semAlvo = true
  }
  if (peca.poupa !== undefined) {
    if (lida.tipo === 'um' || lida.tipo === 'varios') torta('poupar casas só vale na área')
    lido.poupa = inteiro(peca.poupa, 1, CASAS_MAX, 'casas a poupar')
  }
  return alvoDaVersao6(peca, lido)
}

function quemRola(valor: unknown, onde: string): QuemRolaNoTeste {
  const peca = registro(valor, onde)
  soChaves(peca, ['atributo', 'vantagem'], onde)
  const lido: QuemRolaNoTeste = { atributo: texto(peca.atributo, ATRIBUTO_MAX, `${onde} (atributo)`) }
  if (peca.vantagem !== undefined) lido.vantagem = umDe(peca.vantagem, ['vantagem', 'desvantagem'] as const, `${onde} (vantagem)`)
  return lido
}

function numeroDaCd(valor: unknown, onde: string): NumeroDaCd {
  return valor === 'automatico' ? valor : numeroSimples(valor, CD_MAX, onde)
}

export function cd(valor: unknown): CdDoTeste {
  const peca = registro(valor, 'CD')
  if (!('porCarga' in peca)) return numeroSimples(peca, CD_MAX, 'CD')
  soChaves(peca, ['porCarga'], 'CD')
  const [zero, um, dois, tres] = lista(peca.porCarga, 4, 'CD por carga')
  if (zero === undefined || um === undefined || dois === undefined || tres === undefined) torta('a CD por carga precisa de 4 números (carga 0 a 3)')
  // Sem carga, sempre há teste: o "pega sem teste" só vale com a Concentração guardada.
  return { porCarga: [numeroSimples(zero, CD_MAX, 'CD sem carga'), numeroDaCd(um, 'CD na carga 1'), numeroDaCd(dois, 'CD na carga 2'), numeroDaCd(tres, 'CD na carga 3')] }
}

export function teste(valor: unknown): Teste {
  const peca = registro(valor ?? { tipo: 'reacao' }, 'teste')
  const tipo = umDe(peca.tipo, ['reacao', 'naoErra', 'resistencia', 'disputa'] as const, 'teste')
  switch (tipo) {
    case 'reacao':
    case 'naoErra':
      soChaves(peca, ['tipo'], 'teste')
      return { tipo }
    case 'resistencia': {
      soChaves(peca, ['tipo', 'alvo', 'cd', 'sePassar', 'contra', 'noAcerto', 'seFalhar'], 'teste')
      const sePassar = umDe(peca.sePassar ?? 'nada', ['nada', 'devolveCusto', 'metade'] as const, 'se o alvo passar')
      const lido: Teste = { tipo, alvo: quemRola(peca.alvo, 'quem testa'), cd: cd(peca.cd), sePassar, ...categoriaDoTeste(peca.contra, 'teste'), ...testeNoAcerto(peca.noAcerto) }
      // P2: no acerto, o teste decide só a condição (o dano já pegou): o "não gasta", a metade e o dobrar são do teste ao usar.
      if (peca.seFalhar !== undefined) {
        if (lido.noAcerto !== undefined) torta('"dobra os debuffs se falhar" só no teste ao usar, não no acerto')
        lido.seFalhar = umDe(peca.seFalhar, ['dobraDebuffs'] as const, 'se o alvo falhar')
      }
      if (lido.noAcerto !== undefined && sePassar !== 'nada') torta('no teste depois do acerto, "se passar" é só "nada acontece" (o dano já pegou)')
      return lido
    }
    case 'disputa':
      soChaves(peca, ['tipo', 'usuario', 'alvo', 'contra', 'noAcerto'], 'teste')
      return { tipo, usuario: quemRola(peca.usuario, 'quem usa na disputa'), alvo: quemRola(peca.alvo, 'o alvo na disputa'), ...categoriaDoTeste(peca.contra, 'teste'), ...testeNoAcerto(peca.noAcerto) }
  }
}

/** P2: o "teste no acerto" (sem reação ou com a reação do alvo antes), quando há. */
function testeNoAcerto(valor: unknown): { noAcerto?: TesteNoAcerto } {
  return valor === undefined ? {} : { noAcerto: umDe(valor, ['semReacao', 'comReacao'] as const, 'o teste no acerto') }
}

/** E3: a categoria do teste (o `contra`), quando há. */
export function categoriaDoTeste(valor: unknown, onde: string): { contra?: CategoriaDoTeste } {
  return valor === undefined ? {} : { contra: umDe(valor, CATEGORIAS_DO_TESTE, `${onde} (contra o quê)`) }
}
