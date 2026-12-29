import { lerPecas, motivoDasPecasComOUso } from './pecas'
import { CUSTOS_MAX, EFEITOS_MAX, type MecanicaLida, type MecanicaV2, VERSAO_DA_MECANICA, type VersaoDaMecanica } from './doModelo/tipos'
import { custo, inteiro, limite, lista, PecaTorta, registro, soChaves, torta, umDe } from './doModelo/leitor'
import { alvo, teste } from './doModelo/leituraDoAlvoEDoTeste'
import { conferirEfeitos, conferirMover, conferirReviver, conferirTeste, conferirZona, efeito } from './doModelo/leituraDosEfeitos'
import { dano } from './doModelo/leituraDoDano'
import { conferirReacao, custoEmItemDaPeca, evolucaoLida, golpeDaPeca, reacaoDaPeca } from './doModelo/leituraDaReacaoEDoTipo'
import { visualDaPeca } from './doModelo/leituraDaVersao17'
import { precisaDaVersao10, precisaDaVersao11, precisaDaVersao12, precisaDaVersao13, precisaDaVersao14, precisaDaVersao15, precisaDaVersao16, precisaDaVersao17, precisaDaVersao18, precisaDaVersao2, precisaDaVersao3, precisaDaVersao5, precisaDaVersao6, precisaDaVersao7, precisaDaVersao8, precisaDaVersao9, seloDaVersao4 } from './doModelo/versoes'

/**
 * AS PEÇAS DA TÉCNICA MONTADA (construtor de mecânicas, fatia C1; seção 1 de
 * docs/planos/construtor-de-mecanicas-2026-11-08.md). O dado mora no próprio
 * cartão (`CartaoDaFicha.mecanica`), versionado como a ficha DBT: `versao` e
 * um leitor que recusa versão futura. Sem o campo, o cartão abre e joga igual
 * a hoje (as 11 fichas não migram: seguem a mecânica à mão da F2).
 *
 * Tudo ou nada por cartão: com peças, Custo, Dano e Efeito em texto viram só
 * descrição. Peça torta = "mecânica inválida" (o cartão vira à mão); versão
 * maior que a do app = "atualize o app". Nos dois casos NÃO volta para o
 * texto, que pode estar velho.
 *
 * Esta fatia aceita só as peças que o motor já executa. As fatias seguintes
 * (área num ponto livre e alcance, C6 perguntas)
 * acrescentam variantes opcionais; até lá, um cartão com elas é recusado
 * aqui, e não executado pela metade.
 *
 * Puro: sem store, sem rede.
 *
 * Arrumação (Fase 3): a versão, os tipos, o "precisa da versão N" e os leitores de cada parte moram em
 * `doModelo/`. Este arquivo reexporta tudo (os chamadores não mudam) e guarda `lerMecanica`.
 */

export { VERSAO_DA_MECANICA, VERSAO_GRAVADA, FORMULA_MAX, EFEITOS_MAX, EXTRAS_MAX, VEZES_MAX, TEXTO_A_MAO_MAX, LIMITE_MAX, CASAS_MAX, CD_MAX, NOMES_QUE_TIRA_MAX, ITENS_POR_USO_MAX, areaAceitaOValor, alcanceAceitaOValor, centroDaArea, danoUsaArma, testeRolado, SOMA_DO_EXTRA_MAX, SALTO_CASAS_MAX, SALTOS_MAX, DANO_CONTRA_O_SELO_MAX, SELOS_NO_GOLPE_MAX, CURAS_NO_ALVO_MAX, DISPAROS_DA_ARMADILHA_MAX, RODADAS_DA_ZONA_MAX, PEGAS_DA_ZONA_MAX, TIPOS_QUE_BATEM, TIPOS_QUE_CAUSAM, TESTE_DO_TIPO_DE_PARTIDA, REGRA_DE_PARTIDA, MAXIMO_DA_CURA, avisoDaMecanica } from './doModelo/tipos'
export type { NumeroSimples, Numero, Recurso, Custo, AcaoDaMecanica, Limite, FormaDoAlvo, QuemOAlvoPega, AlvoDaMecanica, NumeroDaCd, CdDoTeste, QuemRolaNoTeste, Teste, TesteNoAcerto, MultiplicadorExtra, DanoDaMecanica, SegundoGolpeDaPeca, SaltoDoGolpe, DuracaoDoSelo, PorTurnoDoSelo, DrenoNoFimDaVez, EvolucaoDaMecanica, AlcanceDoSelo, ModDaPeca, BandoDoErguido, Efeito, ZonaDaMecanica, ArmadilhaDaZona, PegaDaZonaDaMecanica, MoverDaMecanica, JeitoDoMover, MecanicaV2, QuandoOTipoPega, TesteDoTipo, RegraQuePoeCondicao, TipoDoGolpe, TipoQueBate, TipoQueCausa, TipoComRegra, GolpeDaMecanica, Porcento, UsoDaMecanica, CustoEmItem, LadoDoEfeito, RegraDoSelo, ReacaoDaMecanica, MecanicaLida } from './doModelo/tipos'
export { golpeQueVale, precisaDaVersao4, precisaDaVersao5, precisaDaVersao6, precisaDaVersao7, precisaDaVersao8, precisaDaVersao9, precisaDaVersao10, precisaDaVersao11, precisaDaVersao12, precisaDaVersao13, precisaDaVersao14, precisaDaVersao18, precisaDaVersao17, precisaDaVersao16, precisaDaVersao15, criticoNaCondicaoDaTecnica, migrarV1ParaV2, precisaDaVersao2, precisaDaVersao3 } from './doModelo/versoes'
export type { MecanicaV1 } from './doModelo/versoes'

export { VIDA_DO_PORCENTO } from './doModelo/leitor'
export { lerAlcanceDoSelo } from './doModelo/leituraDosEfeitos'
export { ATRIBUTOS_DA_REACAO_MAX } from './doModelo/leituraDaReacaoEDoTipo'

// ─── Leitura ────────────────────────────────────────────────────────────────

function mecanicaLida(peca: Record<string, unknown>, versao: VersaoDaMecanica): MecanicaV2 {
  soChaves(peca, ['versao', 'acao', 'custos', 'limite', 'alvo', 'teste', 'dano', 'efeitos', 'uso', 'reacao', 'custoEmItem', 'golpe', 'pecas', 'evolucao', 'visual'], 'mecânica', 'mecânica')
  // Fase ED1: o tipo do golpe só existe na 4 (o app de antes lê a 4 como "atualize o app"; quem grava usa a 4 só com `precisaDaVersao4`).
  if (versao < 4 && peca.golpe !== undefined) torta(`o tipo do golpe só existe na versão 4 da mecânica, e esta é a ${versao}`)
  const custos = lista(peca.custos ?? [], CUSTOS_MAX, 'custos').map(custo)
  for (const quando of ['aoUsar', 'porTurno', 'depois'] as const) {
    if (custos.filter((item) => item.quando === quando).length > 1) torta('dois custos no mesmo momento')
  }
  const lidoAlvo = alvo(peca.alvo)
  const efeitos = lista(peca.efeitos ?? [], EFEITOS_MAX, 'efeitos').map(efeito)
  conferirEfeitos(efeitos, lidoAlvo.quem, peca.dano !== undefined)
  conferirReviver(efeitos, lidoAlvo, peca.dano !== undefined)
  conferirZona(efeitos, lidoAlvo)
  conferirMover(efeitos, lidoAlvo)
  const mecanica: MecanicaV2 = {
    versao,
    acao: umDe(peca.acao, ['simples', 'bonus', 'completa', 'livre', 'perguntar', 'movimento'] as const, 'ação'),
    custos,
    limite: limite(peca.limite),
    alvo: lidoAlvo,
    teste: teste(peca.teste),
    efeitos,
  }
  if (peca.dano !== undefined) mecanica.dano = dano(peca.dano)
  // A versão 1 é o que o app de antes lê: peça que só a 2 diz, nela, é arquivo torto (quem grava usa a 2, `precisaDaVersao2`).
  if (versao === 1 && (peca.uso !== undefined || peca.reacao !== undefined)) torta('"Quando usa" e a reação só existem na versão 2 da mecânica')
  if (peca.uso !== undefined) mecanica.uso = umDe(peca.uso, ['ativa', 'reacao', 'ativaOuReacao', 'passiva', 'manter'] as const, 'quando usa')
  // Versão 5 (PLANO.md D1): as peças novas, tudo ou nada (família ou chave desconhecida = mecânica inválida).
  if (peca.pecas !== undefined) {
    const lidas = lerPecas(peca.pecas)
    if (!lidas.ok) torta(lidas.motivo)
    if (lidas.pecas.length > 0) mecanica.pecas = lidas.pecas
  }
  if (peca.reacao !== undefined) mecanica.reacao = reacaoDaPeca(peca.reacao)
  if (peca.custoEmItem !== undefined) mecanica.custoEmItem = custoEmItemDaPeca(peca.custoEmItem)
  if (peca.evolucao !== undefined) mecanica.evolucao = evolucaoLida(peca.evolucao)
  if (peca.visual !== undefined) mecanica.visual = visualDaPeca(peca.visual)
  if (peca.golpe !== undefined) {
    const golpe = golpeDaPeca(peca.golpe, mecanica)
    if (golpe !== undefined) mecanica.golpe = golpe
  }
  conferirTeste(mecanica)
  conferirReacao(mecanica)
  // Fase 5: a versão 1 é o que o app de antes lê; peça só da 2 nela é arquivo torto (quem grava usa a 2, `precisaDaVersao2`).
  if (versao === 1 && precisaDaVersao2(mecanica)) torta('peça da versão 2 numa mecânica da versão 1')
  // Fase B do alcance: o mesmo para a 3 (o app de antes lê a 3 como "atualize o app"; quem grava usa a 3 só com `precisaDaVersao3`).
  if (versao < 3 && precisaDaVersao3(mecanica)) torta(`peça da versão 3 numa mecânica da versão ${versao}`)
  // Fase ED4: o teste do selo e o "reage com desvantagem" só existem na 4 (o app de antes lê a 4 como "atualize o app").
  if (versao < 4 && efeitos.some(seloDaVersao4)) torta(`o teste da condição e o "reage com desvantagem" só existem na versão 4 da mecânica, e esta é a ${versao}`)
  // Versão 5: as peças novas e os usos "passiva" e "manter" só existem na 5 (o app de antes lê a 5 como "atualize o app").
  if (versao < 5 && precisaDaVersao5(mecanica)) torta(`as peças novas, a passiva e o "Ligar e manter" só existem na versão 5 da mecânica, e esta é a ${versao}`)
  // Versão 6 (kit magnético): o mesmo para a Ação de Movimento, o corpo a corpo, a etiqueta, os valores da ficha e as peças da 6.
  if (versao < 6 && precisaDaVersao6(mecanica)) torta(`a Ação de Movimento, o corpo a corpo, a etiqueta exigida, os valores da ficha, o Mover, o teste com categoria e o Resiste só existem na versão 6 da mecânica, e esta é a ${versao}`)
  // Versão 7 (condições personalizáveis): o mesmo para a condição escolhida, as pilhas, a força, o "só o nome", o "desvia" e o x1 sozinho da Marca, a marca e o fim da forma e o "Só o que o tipo diz".
  if (versao < 7 && precisaDaVersao7(mecanica)) torta(`a condição ajustada ou criada na técnica, as pilhas, a força, o "só o nome", o "desvia com desvantagem" e o x1 sozinho da Marca, o jeito da marca e a condição do fim da forma e o "Só o que o tipo diz" só existem na versão 7 da mecânica, e esta é a ${versao}`)
  // Versão 8 (laboratório, L2): o mesmo para a Invocação completa.
  if (versao < 8 && precisaDaVersao8(mecanica)) torta(`a imagem, o tamanho, quantas por uso, o desvio, as condições ao nascer, a fórmula, o "anda N casas" fora de 1 a 4 e a força do Ultra da Invocação só existem na versão 8 da mecânica, e esta é a ${versao}`)
  // Versão 9 (LC-2): o mesmo para o símbolo digitado da condição criada na técnica.
  // Versão 10 (laboratório, L3): o mesmo para o Devolve o golpe combinável.
  if (versao < 10 && precisaDaVersao10(mecanica)) torta(`quanto volta em %, de onde, quando e o revide do Devolve o golpe, o "age fora da vez", o "para quando a condição sair do alvo" e o "só se" e o "soma" do multiplicador só existem na versão 10 da mecânica, e esta é a ${versao}`)
  // Versão 11 (laboratório, L5 GAT): o mesmo para os gatilhos novos.
  if (versao < 12 && precisaDaVersao12(mecanica)) torta(`o alvo caído fora dos aliados (o Erguer) só existe na versão 12 da mecânica, e esta é a ${versao}`)
  // Versão 13 (laboratório, L7 MOV): o mesmo para os rumos novos do Mover.
  if (versao < 13 && precisaDaVersao13(mecanica)) torta(`a troca de lugar, a casa escolhida, o "a partir do centro da área" e o "quem usa recua" do Mover, a Muralha e a armadilha da zona, o "com a reação de quem atacou" do Devolve o golpe, o 2º golpe que salta, e o preço da resposta só existem na versão 13 da mecânica, e esta é a ${versao}`)
  // L10d: a 14 com o que entrou depois da 0.6.22; a 13 gravada com elas por uma versão de teste continua lida.
  if (versao < 13 && precisaDaVersao14(mecanica)) torta(`o "Entra no bando" do Reviver, o "ao ligar", o Escudo, o "acaba quando" e o "ao acabar" da Transformação e o "há metal ali?" do Mover só existem na versão 14 da mecânica, e esta é a ${versao}`)
  if (versao < 18 && precisaDaVersao18(mecanica)) torta(`o De pé só existe na versão 18 da mecânica, e esta é a ${versao}`)
  if (versao < 17 && precisaDaVersao17(mecanica)) torta(`a área feita a dedo, o "poupar", a zona que gira ou para na parede e o visual do golpe só existem na versão 17 da mecânica, e esta é a ${versao}`)
  // T-M1: a 15 com as partes novas da Transformação (a 0.6.25 lê a 14).
  if (versao < 16 && precisaDaVersao16(mecanica)) torta(`o "até tirarem" da condição que o gatilho põe só existe na versão 16 da mecânica, e esta é a ${versao}`)
  if (versao < 15 && precisaDaVersao15(mecanica)) torta(`a Fadiga que tira uma parte de todos os atributos, o "multiplica" do atributo, o "não deixa desligar", o "sem recurso, desce e cobra", a aura e o "quem controla" da Transformação e o dano do 1º golpe do invocado só existem na versão 15 da mecânica, e esta é a ${versao}`)
  if (versao < 11 && precisaDaVersao11(mecanica)) torta(`o "ao derrubar", o "ao esquivar", o "de quem" e o "age fora da vez" do gatilho só existem na versão 11 da mecânica, e esta é a ${versao}`)
  // L3 (FORA): só na vez. No lugar da reação, a ação fora da vez é o "revida com um golpe" da peça Devolve (uma coisa, um lugar).
  if (mecanica.uso === 'reacao' && mecanica.efeitos.some((item) => item.tipo === 'foraDaVez')) torta('"age fora da vez" só na vez; no lugar da reação, use o "revida com um golpe" do Devolve o golpe')
  // P4: a subida é o pedido da técnica na vez (`subidaDoPedido`); a passiva e a reação não pedem.
  if ((mecanica.uso === 'passiva' || mecanica.uso === 'reacao') && mecanica.efeitos.some((item) => item.tipo === 'sobeDeParte')) torta('"sobe a Parte da forma" só na técnica usada na vez, não na passiva nem na reação')
  if (versao < 9 && precisaDaVersao9(mecanica)) torta(`o símbolo digitado da condição criada na técnica só existe na versão 9 da mecânica, e esta é a ${versao}`)
  if (mecanica.pecas !== undefined) {
    const motivo = motivoDasPecasComOUso(mecanica.pecas, { ...(mecanica.uso === undefined ? {} : { uso: mecanica.uso }), overload: mecanica.limite.overload === true })
    if (motivo !== null) torta(motivo)
    // Uma coisa, um lugar: o que a reação devolve mora na peça Devolve OU no "devolve" da reação, nunca nos dois.
    if (mecanica.reacao?.devolve !== undefined && mecanica.pecas.some((item) => item.tipo === 'devolve')) torta('o Devolve o golpe e o "devolve" da reação dizem a mesma coisa: fica só a peça')
    // P5 (migração das habilidades): o selo das respostas é o selo do golpe; o fixo dos Efeitos venceria (`seloDaMecanica`) e ele sumiria.
    if (mecanica.pecas.some((item) => item.tipo === 'seloPelasRespostas') && mecanica.efeitos.some((item) => item.tipo === 'selo' && item.em === undefined)) torta('o Selo pelas respostas já é o selo do golpe: tire a condição no alvo dos Efeitos')
    // P10: o rebate tira o golpe inteiro de quem reage (a saída Contra); a defesa da Reação trocaria as saídas e ele nunca viria.
    if (mecanica.reacao !== undefined && mecanica.pecas.some((item) => item.tipo === 'devolve' && item.doQueChega !== undefined)) torta('o rebate do Devolve o golpe não usa a defesa da Reação: tire a defesa (quem reage não toma o golpe)')
  }
  // P11: o selo que reforça o dono é o da passiva (a linha `contraOSeloDaPassiva` é da passiva que o dono liga).
  if (mecanica.uso !== 'passiva' && mecanica.efeitos.some((item) => item.tipo === 'selo' && item.danoDoDonoContra !== undefined)) torta('o dano a mais do dono contra o selo só vale no selo da passiva')
  return mecanica
}

/**
 * Lê o campo `mecanica` do cartão. Nunca lança. Ausente = `nenhuma` (segue o
 * texto); versão maior que `VERSAO_DA_MECANICA` = `futura`; qualquer peça
 * torta, chave desconhecida ou teto passado = `invalida` com o motivo.
 */
export function lerMecanica(valor: unknown): MecanicaLida {
  if (valor === undefined) return { tipo: 'nenhuma' }
  try {
    const peca = registro(valor, 'mecânica')
    const versao = inteiro(peca.versao, 1, Number.MAX_SAFE_INTEGER, 'versão')
    if (versao > VERSAO_DA_MECANICA) return { tipo: 'futura', versao }
    // A 1, a 2, a 3 e a 4 pelo mesmo leitor (cada uma é superconjunto da anterior); a peça guarda a versão com que veio.
    return { tipo: 'pecas', mecanica: mecanicaLida(peca, versao === 1 ? 1 : versao === 2 ? 2 : versao === 3 ? 3 : versao === 4 ? 4 : versao === 5 ? 5 : versao === 6 ? 6 : versao === 7 ? 7 : versao === 8 ? 8 : versao === 9 ? 9 : versao === 10 ? 10 : versao === 11 ? 11 : versao === 12 ? 12 : versao === 13 ? 13 : versao === 14 ? 14 : versao === 15 ? 15 : versao === 16 ? 16 : versao === 17 ? 17 : 18) }
  } catch (erro) {
    if (erro instanceof PecaTorta) return { tipo: 'invalida', motivo: erro.message }
    throw erro
  }
}
