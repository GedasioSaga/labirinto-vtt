/**
 * Os TEXTOS DOS INTERIORES PRONTOS (Cidade viva, parte 4, I3): a ficha Interior da sala, a escolha do modelo e o aviso
 * dos citados. Arquivo próprio, fora do `labels.ts`.
 */
import { ROTULO_MOBILIA } from '../../lib/mobilia'
import type { NadaEmCima } from '../../regras/interior/acabamento/nadaEmCima'
import type { FaltaDoArranjo, QuantidadeDoInterior } from '../../regras/interior/arranjo'
import { MOTIVO_DO_GRUPO, MOTIVO_DO_LUGAR, type Citacao, type CitadoQueFicou } from '../../regras/interior/citados'
import type { ModeloDeInterior } from '../../regras/interior/modelos'
import { varianteDoModelo } from '../../regras/interior/variantes'
import type { ModoDoInterior } from '../../regras/interior/aplicar'
import type { RecusaDoInterior } from '../../regras/interior/aplicar'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { AJUSTES_PADRAO, type AjustesDoArranjo } from './escolhaLembrada'

export const TITULO = 'Interior'
// "Mobiliar", "Outra versão" e "Versões" são o nome exato que a jornada (`e2e/interior-jornada.spec.ts`) clica: não
// mude sem ela.
export const MOBILIAR = 'Mobiliar'
export const OUTRA_VERSAO = 'Outra versão'
export const FECHAR = 'Fechar'
export const DESFAZER = 'Desfazer'
export const ROTULO_DA_EPOCA = 'Época'
// "Riqueza" e não "Padrão": "padrão" já diz "como vem" no resumo dos ajustes (volta 2 do conselho, 18/12/2026).
export const ROTULO_DO_PADRAO = 'Riqueza'
export const ROTULO_DOS_MODELOS = 'Modelos'
export const ROTULO_DAS_VERSOES = 'Versões'
/** "4 de 7 versões servem a esta sala, nesta época e riqueza.": o mestre vê que há outras, em outra época ou riqueza. */
export const dicaDasVersoes = (servem: number, total: number): string => `${servem} de ${total} versões servem a esta sala, nesta época e riqueza.`
/** A versão de base do modelo (as peças dele, sem nome próprio na pesquisa). */
export const VERSAO_BASICA = 'Básica'
/** Uma versão só serve: o "Outra versão" sorteia outro arranjo dela. */
export const umaVersaoSo = (total: number): string => `Só 1 de ${total} versões serve a esta sala, nesta época e riqueza. "Outra versão" sorteia outro arranjo dela.`
export const LEGENDA_DA_PORTA = 'porta'
export const LEGENDA_DA_SECRETA = 'porta secreta'
export const LEGENDA_DA_FAIXA = 'passagem livre'
export const CAMADA_RECUSOU = 'A camada Objetos está travada ou escondida. Destrave e mostre a camada para mobiliar.'
export const ROTULO_DO_MODO = 'A sala já tem móveis'
export const DICA_DO_MODO = 'Trocar tira só os móveis soltos. Fica no lugar o que você mudou (o nome, o segredo, o que tem dentro, o som) e o que está ligado a outra coisa (a rotina de um NPC, um desafio, uma partida).'
export const DICA_FECHADA = 'Escolha um modelo pronto (Quarto, Taverna, Templo...) e a sala se enche de móveis. Dá para ir trocando até gostar.'
export const DICA_ABERTA = 'Clique num modelo para encher a sala; clique de novo no mesmo para ver outra versão. A miniatura mostra como fica.'
export const DICA_DEPOIS = 'Os móveis são objetos normais: mova, gire ou apague um a um.'
export const DICA_DAS_ACOES = 'Desfazer: a sala volta a como estava antes de mobiliar. Fechar: os móveis ficam.'
export const SUGERIDO = 'Sugerido para esta sala'
export const LEGENDA_DO_SUGERIDO = 'sugerido'
export const MOBILIAR_A_CASA = 'Mobiliar a casa'
export const MOBILIAR_OS_PISOS = 'Mobiliar todos os pisos'
export const DICA_DOS_PISOS = 'Esta sala e as que ficam em cima ou embaixo dela, nos outros pisos. Um Ctrl+Z desfaz tudo.'
export const COMODO_SEM_NOME = 'Cômodo sem nome'

export const AJUSTES = 'Ajustes do arranjo'
// "sem mudanças" e não "padrão": a linha fechada lia "Ajustes do arranjo padrão" (volta 2 do conselho, 18/12/2026).
export const AJUSTES_DE_FABRICA = 'sem mudanças'
/** O separador entre o título dos ajustes e o resumo: "Ajustes do arranjo · sem mudanças". */
export const SEPARADOR = '·'
export const NAO_CABE = 'não cabe'
export const FAIXA_LIVRE = 'Deixar as portas livres'
export const DICA_DA_FAIXA = 'Nenhum móvel na frente das portas nem no caminho entre elas.'
export const LARGURA_DA_FAIXA = 'Livre na frente da porta'
export const ROTULO_DA_QUANTIDADE = 'Quantidade de móveis'
export const ENFEITES = 'Enfeites'
export const DICA_DOS_ENFEITES = 'Tapete, quadro e vaso.'
export const COISAS_EM_CIMA = 'Coisas em cima dos móveis'
export const DICA_DAS_COISAS_EM_CIMA = 'Prato, livro, vela ou ferramenta na mesa, na estante, na bancada e no balcão, conforme o cômodo.'
export const QUANTAS_EM_CIMA = 'Até quantas em cada móvel'
/** Por que a chave e a régua não mudam nada na sala posta agora. */
export const NADA_EM_CIMA: Readonly<Record<NadaEmCima, string>> = {
  jaVem: 'Nesta sala a chave e a régua não mudam nada: os móveis daqui já vêm com coisas no próprio desenho.',
  semMovel: 'Nesta sala a chave e a régua não mudam nada: não há mesa, estante, bancada nem balcão.',
}
export const DICA_DA_QUANTIDADE = 'Quanto o modelo tenta pôr na sala.'
export const TETO = 'Limite de peças'
// "Normal" e não "Média": a Riqueza logo acima já tem "Médio" (a regra chama de `media`).
export const NOME_DA_QUANTIDADE: Readonly<Record<QuantidadeDoInterior, string>> = { pouca: 'Pouca', media: 'Normal', cheia: 'Cheia' }
export const QUANTIDADES: readonly QuantidadeDoInterior[] = ['pouca', 'media', 'cheia']

export const casas = (n: number): string => (n === 1 ? '1 casa' : `${n} casas`)
export const pecas = (n: number): string => (n === 1 ? '1 peça' : `${n} peças`)
/** O teto é um corte, não uma meta: "limite: corta o que passar de 24 peças". */
export const dicaDoTeto = (n: number): string => `Corta o que passar de ${pecas(n)}, mesmo na quantidade Cheia. As cadeiras contam; o que fica em cima dos móveis, não.`

/** A sala no topo da escolha: "Sala de 6 × 5 casas." */
export function tamanhoDaSala(colunas: number, linhas: number): string {
  return `Sala de ${colunas} × ${linhas} casas.`
}

/** A seção de ajustes fechada diz só o que difere da fábrica: "Cheia, sem enfeites". */
export function resumoDosAjustes(a: AjustesDoArranjo): string {
  const partes: string[] = []
  if (a.quantidade !== AJUSTES_PADRAO.quantidade) partes.push(NOME_DA_QUANTIDADE[a.quantidade])
  if (a.enfeites !== AJUSTES_PADRAO.enfeites) partes.push(a.enfeites ? 'com enfeites' : 'sem enfeites')
  if (!a.acabamento.emCima) partes.push('móveis vazios')
  else if (a.acabamento.emCimaQuantos !== AJUSTES_PADRAO.acabamento.emCimaQuantos) partes.push(`até ${a.acabamento.emCimaQuantos} em cima de cada móvel`)
  if (!a.faixaLigada) partes.push('portas sem faixa livre')
  else if (a.faixaCasas !== AJUSTES_PADRAO.faixaCasas) partes.push(`porta livre ${casas(a.faixaCasas)}`)
  if (a.teto !== AJUSTES_PADRAO.teto) partes.push(`limite de ${pecas(a.teto)}`)
  if (!a.salaGrande) partes.push('sala grande como as outras')
  else if (a.salaGrandeVezes !== AJUSTES_PADRAO.salaGrandeVezes) partes.push(`sala grande a partir de ${vezes(a.salaGrandeVezes)}`)
  return partes.join(', ')
}

export const SALA_GRANDE = 'Sala grande'
export const DICA_DA_SALA_GRANDE = 'Na sala bem maior que o modelo, repete mesas, camas e estantes; o modelo sem nada que se repita fica num canto, e o resto da sala fica livre.'
export const VEZES_DA_SALA_GRANDE = 'Conta como grande a partir de'
export const vezes = (n: number): string => `${n}x o tamanho ideal`

/** O nome de cada zona da Casa inteira no status, no singular e no plural. Sem nome aqui, o nome do modelo. */
const NOME_DA_ZONA: Readonly<Record<string, readonly [string, string]>> = {
  salaDeEstar: ['sala', 'salas'],
  cozinha: ['cozinha', 'cozinhas'],
  quarto: ['quarto', 'quartos'],
  banheiro: ['banheiro', 'banheiros'],
  deposito: ['depósito', 'depósitos'],
  loja: ['loja', 'lojas'],
  escritorio: ['escritório', 'escritórios'],
}

/**
 * A confirmação do clique tem um formato só (volta 2 do conselho, 18/12/2026; antes "Sala de estar posto.", com a
 * concordância errada): "Pronto: Sala de estar · Básica" ou "Pronto: Casa inteira · Casa de família (sala, cozinha)".
 */
const pronto = (oQue: string, versao: string): string => `Pronto: ${oQue} ${SEPARADOR} ${versao}`
const CASA_INTEIRA = 'Casa inteira'

/** O status da Casa inteira: "Pronto: Casa inteira · Casa de família (sala, cozinha, 2 quartos)". */
export function textoDaCasaInteira(versao: string | null, zonas: readonly { readonly id: string; readonly nome: string }[]): string {
  const ordem: string[] = []
  const quantas = new Map<string, number>()
  for (const z of zonas) {
    if (!quantas.has(z.id)) ordem.push(z.id)
    quantas.set(z.id, (quantas.get(z.id) ?? 0) + 1)
  }
  const partes = ordem.map((id) => {
    const n = quantas.get(id) ?? 1
    const nome = NOME_DA_ZONA[id] ?? [zonas.find((z) => z.id === id)?.nome.toLowerCase() ?? id, zonas.find((z) => z.id === id)?.nome.toLowerCase() ?? id]
    return n === 1 ? nome[0] : `${n} ${nome[1]}`
  })
  const lista = partes.length === 0 ? '' : ` (${partes.join(', ')})`
  return pronto(CASA_INTEIRA, `${versao ?? VERSAO_BASICA}${lista}`)
}

/** "Mobiliar a casa": quantos cômodos e o que o botão faz. */
export function dicaDaCasa(comodos: number): string {
  return `Esta sala tem divisões: ${comodos} cômodos ao todo. Escolha o modelo de cada um e mobilie todos de uma vez. Um Ctrl+Z desfaz tudo.`
}

export const botaoDosVarios = (comodos: number): string => `Mobiliar os ${comodos} cômodos`
export const feitoDosVarios = (comodos: number): string => `Pronto: ${comodos} cômodos mobiliados.`

/** A linha do que está posto: "Pronto: Quarto · Básica" ou, com a variante, "Pronto: Quarto · Casal com lareira". */
export function textoDoPosto(modelo: string, variante: string | null): string {
  return pronto(modelo, variante ?? VERSAO_BASICA)
}

/** O clique que não pôs nada (a sala é pequena demais para o modelo). */
export const nadaCoube = (modelo: string): string => `${modelo}: nenhum móvel coube nesta sala.`

export const NOME_DA_EPOCA: Readonly<Record<Epoca, string>> = { medieval: 'Medieval', moderno: 'Moderno' }
export const EPOCAS: readonly Epoca[] = ['medieval', 'moderno']
export const NOME_DO_PADRAO: Readonly<Record<PadraoDaZona, string>> = { rico: 'Rico', medio: 'Médio', pobre: 'Pobre' }
export const PADROES: readonly PadraoDaZona[] = ['rico', 'medio', 'pobre']
export const NOME_DO_MODO: Readonly<Record<ModoDoInterior, string>> = { trocar: 'Trocar os móveis', somar: 'Somar aos que estão' }
export const MODOS: readonly ModoDoInterior[] = ['trocar', 'somar']

export const TEXTO_DA_RECUSA: Readonly<Record<RecusaDoInterior, string>> = {
  'sem-sala': 'Esta sala não existe mais.',
  'sem-modelo': 'Este modelo não existe.',
  'sem-casa': 'A sala não tem uma casa inteira livre para mobiliar.',
  dividida: 'Esta casa está dividida em cômodos: troque os móveis em Planta da casa, com Outros móveis.',
  'parede-de-dentro': 'A Casa inteira não serve a sala com parede de dentro: escolha um modelo para cada cômodo.',
}

/** A linha da casa dividida em "Mobiliar todos os pisos": o botão não mexe nela. */
export const JA_DIVIDIDA = 'dividida em cômodos: fica como está'

/** O nome do móvel, como o painel Objeto o mostra. */
export function nomeDoMovel(tipo: CitadoQueFicou['tipo']): string {
  return tipo === null ? 'Objeto' : ROTULO_MOBILIA[tipo]
}

/**
 * Quem cita, com o nome que o mestre deu e reconhece: "a rotina de Bruna", "o desafio Cofre". A hora do dia fica de
 * fora (a mesma ficha em duas horas é uma linha só). "de Bruna" e não "da Bruna": a ficha não diz o gênero.
 */
export function textoDaCitacao(c: Citacao): string {
  switch (c.tipo) {
    case 'dia':
      return `a rotina de ${c.ficha}`
    case 'desafio':
      return `o desafio ${c.desafio}`
    case 'estatua':
      return `o puzzle ${c.desafio}`
    case 'automacao':
      return `${c.quem.artigo} ${c.quem.nome} usa ele`
    case 'jogoDeMesa':
      return `uma partida de ${c.jogo} aberta`
    case 'assento':
      return `o assento ocupado por ${c.quem}`
  }
}

/** "a, b e c": a lista do jeito que se fala. */
function emLista(partes: readonly string[]): string {
  if (partes.length <= 1) return partes.join('')
  return `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1]}`
}

/** A cabeça do aviso: "2 móveis antigos ficaram, por causa de:". */
export function cabecaDoAviso(quantos: number): string {
  return quantos === 1 ? '1 móvel antigo ficou, por causa de:' : `${quantos} móveis antigos ficaram, por causa de:`
}

/** O que o mestre deu ao móvel, pelo campo do mapa (`oQueOMestreDeu`). O campo sem nome aqui cai no `ALGO_QUE_VOCE_MUDOU`. */
const NOME_DO_MOTIVO: Readonly<Record<string, string>> = {
  [MOTIVO_DO_GRUPO]: 'o grupo salvo',
  [MOTIVO_DO_LUGAR]: 'o lugar que você deu a ele',
  secret: 'estar oculto para os jogadores',
  hidden: 'estar escondido no mapa',
  locked: 'a trava',
  playerLabel: 'o nome que você deu',
  playerImage: 'a imagem que você deu',
  conteudo: 'o que tem dentro',
  item: 'o item',
  automacao: 'a automação',
  mudaOMundo: 'o que ele muda no mapa',
  linkedMapPath: 'a passagem para outro mapa',
  alarme: 'o alarme',
  canhao: 'o canhão',
  ralo: 'o ralo',
  cortaAgua: 'a água que ele corta',
  som: 'o som',
  brilho: 'o brilho',
  video: 'o vídeo',
  avisoDeUso: 'o aviso de uso',
  avisoNaTela: 'o aviso na tela',
  camada: 'a camada em que você o pôs',
  mobiliaCor: 'a cor que você deu',
}
const ALGO_QUE_VOCE_MUDOU = 'algo que você mudou nele'

/**
 * Uma linha do aviso: "a rotina de Bruna e o que tem dentro (Baú)". Quem cita primeiro, depois o que o mestre deu; o
 * acionável que o move fecha a linha, porque "a alavanca usa ele" é frase inteira e no meio da lista se lia errado.
 */
export function linhaDoCitado(citado: CitadoQueFicou): string {
  const doAcionavel = citado.citacoes.filter((c) => c.tipo === 'automacao')
  const deMais = citado.citacoes.filter((c) => c.tipo !== 'automacao')
  const doMestre = citado.motivos.map((campo) => NOME_DO_MOTIVO[campo] ?? ALGO_QUE_VOCE_MUDOU)
  const porque = new Set([...deMais.map(textoDaCitacao), ...doMestre, ...doAcionavel.map(textoDaCitacao)])
  return `${emLista([...porque])} (${nomeDoMovel(citado.tipo)})`
}

/**
 * O que faltou, pelo nome do móvel: "Faltou: Guarda-roupa (não coube)". O tipo vem da falta (o sorteado, ou o primeiro
 * candidato); sem ele, o primeiro candidato da peça na variante usada (`variante`, o id), porque as peças de uma
 * variante não estão em `modelo.pecas` e o nome sairia cru ("banquinhos").
 */
export function textoDoQueFaltou(modelo: ModeloDeInterior, faltou: readonly FaltaDoArranjo[], variante?: string): string | null {
  if (faltou.length === 0) return null
  const pecas = varianteDoModelo(modelo, variante).pecas
  const nomes = faltou.map((f) => {
    const tipo = f.tipo ?? pecas.find((p) => p.id === f.peca)?.candidatos[0]?.tipo
    const nome = tipo === undefined ? f.peca : ROTULO_MOBILIA[tipo]
    return `${nome} (${f.motivo === 'nao-coube' ? 'não coube' : 'sem peça nesta época'})`
  })
  return `Faltou: ${nomes.join(', ')}.`
}

// ------------------------------------------------------------------- "Meus arranjos" (18/12/2026)
// "Meus arranjos" e "Guardar este arranjo" são o nome exato que a jornada (`e2e/interior-jornada.spec.ts`) procura.
export const ROTULO_DOS_MEUS = 'Meus arranjos'
export const DICA_DOS_MEUS = 'Os arranjos que você guardou com a estrela, valendo em toda a aventura. Um clique põe nesta sala; a miniatura mostra como fica aqui.'
export const GUARDAR_ARRANJO = 'Guardar este arranjo'
export const ROTULO_DO_NOME_DO_ARRANJO = 'Nome do arranjo'
export const DICA_DO_NOME_DO_ARRANJO = 'Guarda o modelo, a versão, a época, a riqueza e os ajustes, não o lugar de cada móvel: em outra sala o arranjo se encaixa no tamanho dela.'
export const GUARDAR = 'Guardar'
export const CANCELAR = 'Cancelar'
export const DESFAZER_O_APAGAR = 'Desfazer'
/** A sugestão do nome: "Quarto · Casal com lareira". */
export const nomeSugerido = (modelo: string, versao: string | null): string => `${modelo} ${SEPARADOR} ${versao ?? VERSAO_BASICA}`
/** O arranjo posto agora já está guardado (uma estrela por receita): "Guardado em Meus arranjos: Taverna do Jorge". */
export const guardadoComo = (nome: string): string => `Guardado em Meus arranjos: ${nome}`
export const ARRANJOS_NO_LIMITE = 'Meus arranjos está cheio (60). Apague um para guardar outro.'
export const renomearArranjo = (nome: string): string => `Renomear ${nome}`
export const apagarArranjo = (nome: string): string => `Apagar ${nome}`
export const novoNomeDe = (nome: string): string => `Novo nome de “${nome}”`
export const arranjoApagado = (nome: string): string => `“${nome}” saiu de Meus arranjos.`
/** O que o cartão descreve embaixo do nome: "Quarto · Casal com lareira · Moderno, Rico". */
export function descricaoDoArranjo(modelo: string, versao: string | null, epoca: Epoca, padrao: PadraoDaZona): string {
  return `${modelo} ${SEPARADOR} ${versao ?? VERSAO_BASICA} ${SEPARADOR} ${NOME_DA_EPOCA[epoca]}, ${NOME_DO_PADRAO[padrao]}`
}
/** A versão guardada não serve à sala: ela cai como hoje, e o status diz numa frase. */
export const versaoNaoServe = (guardada: string | null, saiu: string | null): string =>
  `A versão ${guardada ?? VERSAO_BASICA} não serve a esta sala; saiu ${saiu ?? VERSAO_BASICA}.`
