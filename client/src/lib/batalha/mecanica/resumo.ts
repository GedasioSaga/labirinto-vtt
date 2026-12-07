import { CHAVE_DO_ALCANCE_DA_FORMA, CHAVE_DO_DANO_DA_FORMA } from '../../ajusteDaFicha'
import type { Personagem } from '../../personagem'
import { nomeDaAura } from '../../auras'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import type { CondicaoPropria } from '../../../types/map'
import { NOMES_DOS_TIPOS_DE_DANO } from '../../condicoes/modelo'
import { SAIDAS_DA_TECNICA, type SaidaDaTecnica, type SeloDoGolpe } from '../combate'
import { pedidoDaMarca, textoDoPedidoDaMarca } from '../comoMarca'
import { PORCENTO_QUE_ANULA, textoDaExcecao, textoDoCorte, textoDoLimiteDoAnula, type RegraDoAnula } from '../anulaODano'
import { fraseDoSelo, textoDoSeloResultante, type FraseDoSelo } from '../../condicoes/frasesDaCondicao'
import { condicaoDoPedido, condicaoDoSelo, pedidoComACondicao, pedidoDaFadiga } from '../../condicoes/seloResultante'
import { cdDaExpressao, cdPedeOAlvo } from '../disputa'
import { lerDano, normalizar } from '../formula'
import type { MarcaAMao } from '../mecanicasAMao'
import { regrasDaMarca } from '../marca'
import { ADJETIVO_DO_TIPO, condicaoDoTipo, fraseDoEmpurrao, NOME_DO_TIPO, pecasParaOMotor } from './golpe'
import { formulaDoNumero, linhaDasPecas, mantidaParaNaMecanica, seloDaCondicao, seloDaPeca, selosDasPecas } from './leitura'
import { atributoNoMotor, devolveCombinavel, levaEnquanto, nomeDoAtributoDaPeca, precoDaResposta, textoDaVolta, type CategoriaDoTeste, type CondicaoDaPeca, type DeQuemDoGatilho, type EfeitoDaForma, type EfeitoDoGatilho, type FimDaForma, type PecaDaMecanica, type NumeroDaInvocacao, type PecaDiminui, type PecaInvocacao, type PecaMarca, type ModDaForma, type PecaLigada, type PecaSeloPelasRespostas, type PecaTransformacao, type QuandoOGatilhoDispara, type RespostaDaPeca } from './pecas'
import { valoresDaFicha } from '../valoresDaFicha'
import { fraseDoValeEm } from '../requisitos/frases'
import { fraseDoSoSe } from '../requisitos/soSe'
import { TESTE_DO_TIPO_DE_PARTIDA, type AlvoDaMecanica, type CdDoTeste, type Custo, type DrenoNoFimDaVez, type DuracaoDoSelo, type Efeito, type GolpeDaMecanica, type LadoDoEfeito, type MecanicaV1, type MoverDaMecanica, type PegaDaZonaDaMecanica, type ZonaDaMecanica, type ArmadilhaDaZona, type Numero, type NumeroDaCd, type NumeroSimples, type QuemOAlvoPega, type QuemRolaNoTeste, type TesteNoAcerto, type TipoComRegra, type TipoDoGolpe } from './modelo'

/**
 * O RESUMO EM FRASES da técnica montada (construtor de mecânicas, fatia C2;
 * seção 3 do plano): o que o mestre lê embaixo do editor e o que o jogador vê
 * no cartão, sem jargão ("Custa 30 SP e gasta a Ação Simples. Acerta 1
 * inimigo, que reage normal."). As frases saem das MESMAS peças que o motor
 * executa: nada aqui decide regra, só descreve.
 *
 * Puro: sem store, sem rede.
 */

/** A ficha para a prévia do número ("= 80 com a ficha de hoje"); ausente = só a fórmula. */
export interface FichaDaPrevia {
  personagem: Personagem
  sistema: SistemaDeRpg
  /**
   * Fase ED2: só os nomes do sistema (atributos), sem a prévia do número. É o texto que vai a um
   * campo do cartão (`textoGerado.ts`): a conta de hoje mudaria com a ficha e o campo diria outra
   * coisa que o golpe. Ausente = com a prévia.
   */
  soNomes?: true
  /**
   * Condições personalizáveis (D3): o catálogo do mestre (as criadas), para a frase dizer a condição que a mesa resolve
   * pelo nome. Ausente = só as de fábrica e as das fichas, o mesmo que a Arena e o site resolvem (eles não veem o catálogo).
   */
  condicoes?: readonly CondicaoPropria[]
}

const RECURSO: Readonly<Record<'sp' | 'hp', string>> = { sp: 'SP', hp: 'HP' }

const ACAO: Readonly<Record<Exclude<MecanicaV1['acao'], 'perguntar'>, string>> = {
  simples: 'a Ação Simples',
  bonus: 'a Ação Bônus',
  completa: 'a Ação Completa',
  livre: 'uma Ação Livre',
  movimento: 'a Ação de Movimento',
}

/** "1,5": o número com a vírgula da ficha. */
export function numeroComVirgula(valor: number): string {
  return String(valor).replace('.', ',')
}

/** Uma palavra da fórmula (letras com acento, depois letras, dígitos e "_"). */
const PALAVRA_DA_FORMULA = /\p{L}[\p{L}\d_]*/gu

/**
 * A fórmula como se lê numa frase: o atributo pelo nome que o sistema usa (com acento, "Espirito" →
 * "Espírito") e "×" no lugar de "*" ("Espirito*3" → "Espírito × 3"). Só a leitura muda: a conta
 * guardada e os campos que o app escreve (`textoGerado.ts`, lidos de volta pelo `lerDano`) ficam
 * como estão.
 */
export function formulaNaFrase(formula: string, ficha?: FichaDaPrevia): string {
  const nomes = new Map<string, string>()
  for (const atributo of ficha?.sistema.atributos ?? []) {
    const nome = atributo.nome.trim()
    if (nome === '') continue
    nomes.set(normalizar(nome), nome)
    nomes.set(normalizar(atributo.id), nome)
  }
  const comNomes = formula.trim().replace(PALAVRA_DA_FORMULA, (palavra) => nomes.get(normalizar(palavra)) ?? palavra)
  return comOsValoresDaFicha(comNomes, ficha).replace(/\s*\*\s*/g, ' × ')
}

/**
 * Kit magnético (PLANO.md D8): na prévia (com a ficha e sem `soNomes`), o valor da ficha ganha o número ao lado
 * ("Proficiência em Fruta (1)"); no campo do cartão fica só o nome (o número muda com a ficha).
 */
function comOsValoresDaFicha(texto: string, ficha?: FichaDaPrevia): string {
  if (ficha === undefined || ficha.soNomes === true) return texto
  const valores = valoresDaFicha(ficha.personagem)
  if (valores.length === 0) return texto
  const palavras = [...texto.matchAll(/\p{L}+/gu)].map((achada) => ({ chave: normalizar(achada[0]), fim: achada.index + achada[0].length }))
  const numeros: { fim: number; n: number }[] = []
  for (let i = 0; i < palavras.length; i += 1) {
    const valor = valores.find((candidato) => candidato.palavras.every((palavra, k) => palavras[i + k]?.chave === palavra))
    const ultima = valor === undefined ? undefined : palavras[i + valor.palavras.length - 1]
    if (valor === undefined || ultima === undefined) continue
    numeros.push({ fim: ultima.fim, n: valor.n })
    i += valor.palavras.length - 1
  }
  let saida = ''
  let desde = 0
  for (const { fim, n } of numeros) {
    saida += `${texto.slice(desde, fim)} (${n})`
    desde = fim
  }
  return saida + texto.slice(desde)
}

/** Kit magnético (lacuna 4): " Só vale em quem tem Polarizado ou é Metálico." (o selo, a etiqueta ou os dois: basta um). */
export function fraseDoQueOAlvoPrecisa(alvo: Pick<AlvoDaMecanica, 'exigeSelo' | 'exigeEtiqueta'>): string {
  const { exigeSelo: selo, exigeEtiqueta: etiqueta } = alvo
  if (selo === undefined && etiqueta === undefined) return ''
  if (etiqueta === undefined) return ` Só vale em quem tem ${selo}.`
  if (selo === undefined) return ` Só vale em quem é ${etiqueta}.`
  return ` Só vale em quem tem ${selo} ou é ${etiqueta}.`
}

function numeroSimples(numero: NumeroSimples, ficha?: FichaDaPrevia): string {
  return 'fixo' in numero ? String(numero.fixo) : formulaNaFrase(numero.formula, ficha)
}

/** "100" ou "100 (com Concentração: 150 / 200 / 350)". */
function numeroDaPeca(numero: Numero, ficha?: FichaDaPrevia): string {
  if (!('porCarga' in numero)) return numeroSimples(numero, ficha)
  const [zero, um, dois, tres] = numero.porCarga
  return `${numeroSimples(zero, ficha)} (com Concentração: ${numeroSimples(um, ficha)} / ${numeroSimples(dois, ficha)} / ${numeroSimples(tres, ficha)})`
}

/** L2: o número da invocação numa frase ("150", "Espírito × 5", "100 (com Concentração: ...)"). */
function numeroDaInvocacaoNaFrase(numero: NumeroDaInvocacao, ficha?: FichaDaPrevia): string {
  return typeof numero === 'number' ? String(numero) : numeroDaPeca(numero, ficha)
}

/** L2: a Concentração que a Invocação exige, como o motor a lê (no máximo 3, `CARGA_MAX`). */
const CARGA_DA_INVOCACAO_MAX = 3

/** L2 (§3.1, frase 6): o Ultra numa frase: o nome, a força, o tamanho próprio, a carga e se os comuns saem. */
function fraseDoUltra(peca: PecaInvocacao, ficha?: FichaDaPrevia): string {
  const nome = peca.ultraNome === undefined || peca.ultraNome.trim() === '' ? `Ultra ${peca.nome}` : peca.ultraNome.trim()
  const { ultraForca: forca } = peca
  const quanto =
    forca === undefined
      ? 'os comuns juntos + 1'
      : 'vezes' in forca
        ? `${forca.vezes}x o comum`
        : `${numeroDaInvocacaoNaFrase(forca.vida, ficha)} de vida, ${numeroDaInvocacaoNaFrase(forca.dano, ficha)} de dano, anda ${forca.casas}`
  const ladoDoComum = peca.tamanho ?? 1
  const lado = peca.ultraTamanho ?? ladoDoComum
  const tamanho = lado === ladoDoComum ? '' : `, ocupa ${lado}x${lado}`
  const carga = `exige Concentração ${Math.min(CARGA_DA_INVOCACAO_MAX, peca.carga)}${peca.ultraGastaCarga === false ? ' (não gasta)' : ''}`
  const saem = peca.ultraTiraComuns === false ? ', os comuns ficam' : ', ao entrar os comuns saem'
  return `${nome} (no máximo 1): ${quanto}${tamanho}; ${carga}${saem}`
}

/**
 * L2 (§3.1): a Invocação numa frase, só com o que a peça diz. A de antes (v7) diz "anda N casas" (o que o motor sempre
 * fez com os "blocos") e "não reage" (a pílula que o invocado ganha ao nascer).
 */
function fraseDaInvocacao(peca: PecaInvocacao, ficha?: FichaDaPrevia): string {
  const lado = peca.tamanho ?? 1
  // M3b (D4): "20 de dano (o 1º golpe de cada um: Percepção)".
  const primeiro = peca.primeiroDano === undefined ? '' : ` (o 1º golpe de cada um: ${numeroDaInvocacaoNaFrase(peca.primeiroDano, ficha)})`
  const numeros = [`${numeroDaInvocacaoNaFrase(peca.vida, ficha)} de vida`, `${numeroDaInvocacaoNaFrase(peca.dano, ficha)} de dano${primeiro}`, peca.casas === 0 ? 'fica parado' : `anda ${peca.casas} ${peca.casas === 1 ? 'casa' : 'casas'}`]
  if (lado > 1) numeros.push(`ocupa ${lado}x${lado}`)
  const quantas = peca.porUso === undefined ? '' : `; nascem ${peca.porUso} por uso`
  const carga = peca.concentracao > 0 ? `; exige Concentração ${Math.min(CARGA_DA_INVOCACAO_MAX, peca.concentracao)}${peca.gastaCarga === false ? ' (não gasta)' : ''}` : ''
  const desvia = fraseDoDesvio(peca)
  const aoNascer = peca.aoNascer === undefined || peca.aoNascer.length === 0 ? '' : `; ao nascer, ganha ${peca.aoNascer.map((condicao) => condicao.nome).join(', ')}`
  const some = peca.someComODono === true ? '; some quando o dono cai' : ''
  const ultra = peca.ultra ? `; ${fraseDoUltra(peca, ficha)}` : ''
  return `Chama ${peca.nome}${fraseDoMolde(peca)}: ${numeros.join(', ')}; no máximo ${peca.max} ao mesmo tempo${quantas}${carga}; ${desvia}${aoNascer}${fraseDeComoAge(peca)}${some}${ultra}.`
}

/** L2 (§3.1, frase 1): " com a ficha de quem invoca (2 técnicas dela)"; sem molde, nada (a criatura simples). */
function fraseDoMolde(peca: PecaInvocacao): string {
  if (peca.molde === undefined) return ''
  const deQuem = 'copia' in peca.molde ? 'de quem invoca' : 'de um NPC do bestiário'
  const n = peca.tecnicas?.length
  const tecnicas = n === undefined ? '' : n === 0 ? ', sem as técnicas dela' : `, com ${n} ${n === 1 ? 'técnica' : 'técnicas'} dela`
  return ` com a ficha ${deQuem}${tecnicas}`
}

/** L2 (§3.1, frases 4 e 5): "; o dono comanda; nasce colado no dono; dura 3 vezes do dono". */
function fraseDeComoAge(peca: PecaInvocacao): string {
  const comanda = peca.comanda === 'dono' ? '; o dono comanda' : ''
  const nasce = peca.nasce === 'colado' ? '; nasce colado no dono' : ''
  const { dura } = peca
  const quanto = dura === undefined ? '' : dura === 'ligada' ? '; dura enquanto a técnica estiver ligada' : dura === 'forma' ? '; somem quando a forma acaba' : `; dura ${dura.vezes} ${dura.vezes === 1 ? 'vez' : 'vezes'} do dono`
  // M3 (D4): um a cada ataque do dono com a forma ligada.
  const porAtaque = peca.porAtaque === true ? '; chama um a cada ataque com a forma ligada' : ''
  return `${comanda}${nasce}${quanto}${porAtaque}`
}

/** "30 SP", "10% do HP máximo", "Força de SP". Fase ED2: é também o campo Custo que o app escreve (`textoGerado.ts`). */
export function quantoCusta(custo: Custo): string {
  const recurso = RECURSO[custo.recurso]
  const { quanto } = custo
  if ('porcento' in quanto) return `${quanto.porcento}% do ${recurso} ${quanto.de === 'maximo' ? 'máximo' : 'atual'}`
  if ('fixo' in quanto) return `${quanto.fixo} ${recurso}`
  return `${quanto.formula.trim() || '?'} de ${recurso}`
}

/** O custo numa frase: o mesmo `quantoCusta`, com a fórmula do jeito que se lê ("Força × 2 de SP"). */
function custoNaFrase(custo: Custo, ficha?: FichaDaPrevia): string {
  const { quanto } = custo
  if (!('formula' in quanto)) return quantoCusta(custo)
  return `${formulaNaFrase(quanto.formula, ficha) || '?'} de ${RECURSO[custo.recurso]}`
}

/** Bloco 1 e 2 juntos: "Custa 30 SP e gasta a Ação Simples." */
export function fraseDoCustoEDaAcao(mecanica: MecanicaV1, ficha?: FichaDaPrevia): string {
  const aoUsar = mecanica.custos.find((custo) => custo.quando === 'aoUsar')
  const custa = aoUsar === undefined ? 'Não custa nada' : `Custa ${custoNaFrase(aoUsar, ficha)}`
  return mecanica.acao === 'perguntar' ? `${custa}, e quem usa escolhe a ação na hora.` : `${custa} e gasta ${ACAO[mecanica.acao]}.`
}

/** Só o bloco 1 (o custo ao usar): "Custa 30 SP." (o de cada vez e o de depois têm frase própria). */
export function fraseDoCusto(mecanica: MecanicaV1, ficha?: FichaDaPrevia): string {
  const aoUsar = mecanica.custos.find((custo) => custo.quando === 'aoUsar')
  return aoUsar === undefined ? 'Não custa nada.' : `Custa ${custoNaFrase(aoUsar, ficha)}.`
}

/** Os custos de fora do "ao usar": o da técnica mantida e o de depois. */
export function frasesDosOutrosCustos(mecanica: MecanicaV1, ficha?: FichaDaPrevia): string[] {
  const frases: string[] = []
  const porTurno = mecanica.custos.find((custo) => custo.quando === 'porTurno')
  // Bug do dono (30/11/2026): a mantida ligada à condição que pôs diz que para sozinha.
  const para = porTurno !== undefined && mantidaParaNaMecanica(mecanica) ? '; para sozinha quando a condição sai do alvo' : ''
  // P8 (migração das habilidades): a mantida que dá carga.
  const carga = porTurno?.cargaPorVez === true ? '; cada vez mantida dá +1 de Concentração (até 3), e usar não gasta a guardada' : ''
  if (porTurno !== undefined) frases.push(`Enquanto mantida, custa ${custoNaFrase(porTurno, ficha)} a cada vez (o mestre aplica ou pula)${para}${carga}.`)
  const depois = mecanica.custos.find((custo) => custo.quando === 'depois')
  if (depois !== undefined) frases.push(`Depois de usar, perde ${custoNaFrase(depois, ficha)}.`)
  return frases
}

/** O alvo no singular e no plural ("inimigo", "inimigos"). */
const QUEM: Readonly<Record<Exclude<QuemOAlvoPega, 'si'>, readonly [string, string]>> = {
  inimigos: ['inimigo', 'inimigos'],
  aliados: ['aliado', 'aliados'],
  todos: ['alvo (aliado ou inimigo)', 'alvos, aliados e inimigos'],
  escolha: ['alvo à escolha', 'alvos à escolha'],
}

/** Bloco 3: "Acerta todos os inimigos num quadrado 3x3 à frente." */
export function fraseDoAlvo(mecanica: MecanicaV1): string {
  const frase = comAAreaDoValor(fraseDaForma(mecanica), mecanica.alvo)
  // Kit magnético (lacuna 5): a caixa corpo a corpo.
  // P7 (migração das habilidades): o corpo a corpo que não soma a raça.
  const corpo = mecanica.alvo.corpoACorpo !== true ? '' : mecanica.alvo.corpoACorpoSemRaca === true ? ' Golpe corpo a corpo (sem somar o corpo a corpo da raça).' : ' Golpe corpo a corpo.'
  // Migração das habilidades (P3): a técnica sem alvo (a mira abre sem ninguém).
  if (mecanica.alvo.semAlvo === true) return `Sem alvo: sai sem ninguém marcado.${corpo}`
  // Fase 6: o alcance (o alvo escolhido ou o centro da área longe). Fase B do alcance: o anel diz "de N a M".
  const { alcance, alcanceMinimo, alcanceDoValor } = mecanica.alvo
  if (alcance === undefined) return `${frase}${corpo}`
  if (alcanceMinimo !== undefined) return `${frase.slice(0, -1)}, de ${alcanceMinimo} a ${alcance} casas, nunca colado.${corpo}`
  // Kit magnético (D8): "com alcance de Campo (2 casas)"; o número é a reserva (sem o valor na ficha).
  const casas = `${alcance} ${alcance === 1 ? 'casa' : 'casas'}`
  return `${frase.slice(0, -1)}, com alcance de ${alcanceDoValor === undefined ? casas : `${alcanceDoValor} (${casas})`}.${corpo}`
}

/** Kit magnético (D8): o tamanho da área do valor da ficha ("a até Campo (2 casas)"). */
function comAAreaDoValor(frase: string, alvo: AlvoDaMecanica): string {
  const { forma, areaDoValor } = alvo
  if (areaDoValor === undefined || !('casas' in forma)) return frase
  const casas = `${forma.casas} ${forma.casas === 1 ? 'casa' : 'casas'}`
  return frase.replace(casas, `${areaDoValor} (${casas})`)
}

function fraseDaForma(mecanica: MecanicaV1): string {
  const { quem, forma } = mecanica.alvo
  const ajuda = quem === 'aliados' || quem === 'si'
  const verbo = ajuda ? 'Pega' : 'Acerta'
  if (quem === 'si') return 'Pega em quem usa.'
  const [um, varios] = QUEM[quem]
  switch (forma.tipo) {
    case 'um':
      // Fase 6 (H14): o reviver só pega quem caiu.
      if (mecanica.alvo.estado === 'caido') return `${verbo} 1 ${um} caído (0 de vida).`
      return `${verbo} 1 ${um}.`
    case 'varios':
      // Migração das habilidades (M1): com as somas inteiras, só a base se divide.
      return `${verbo} até ${forma.max} ${varios}${forma.dividirDano !== true ? '' : forma.somaInteira === true ? ', e a base do dano se divide entre eles (as somas vão inteiras em cada um)' : ', e o dano se divide entre eles'}.`
    case 'linha':
      return `${verbo} todos os ${varios} numa linha reta de ${forma.casas} ${forma.casas === 1 ? 'casa' : 'casas'}.`
    case 'quadrado':
      return `${verbo} todos os ${varios} num quadrado ${forma.lado}x${forma.lado} ${forma.centro === 'frente' ? 'à frente' : forma.centro === 'ponto' ? 'em volta de um ponto escolhido' : 'em volta de quem usa'}.`
    case 'raio':
      return `${verbo} todos os ${varios} a até ${forma.casas} ${forma.casas === 1 ? 'casa' : 'casas'} ${forma.centro === 'ponto' ? 'de um ponto escolhido (a casa dele entra)' : forma.centro === 'alvo' ? 'de uma ficha escolhida (ela entra)' : 'de quem usa'}.`
    // Fase B do alcance: as frases do protótipo ("Cruz de 3 casas", "Leque de 3 casas à frente").
    case 'cruz':
      return `${verbo} todos os ${varios} numa cruz de ${forma.casas} ${forma.casas === 1 ? 'casa' : 'casas'} em volta de quem usa.`
    case 'leque':
      return `${verbo} todos os ${varios} num leque de ${forma.casas} ${forma.casas === 1 ? 'casa' : 'casas'} à frente.`
  }
}

/** O nome do atributo no sistema da ficha ("Resistência"); sem a ficha, o id guardado. */
/** "não reage", "desvia sozinho com d20 + 5" ou, com molde e atributo (G1), "... d20 + o modificador de Agilidade do molde". */
function fraseDoDesvio(peca: PecaInvocacao): string {
  const { reage } = peca
  if (reage === undefined) return 'não reage'
  if (reage.atributo !== undefined && peca.molde !== undefined) return `desvia sozinho com d20 + o modificador de ${nomeDoAtributoDaPeca(reage.atributo)} da ficha do molde`
  return `desvia sozinho com d20 ${reage.mod < 0 ? '−' : '+'} ${Math.abs(reage.mod)}`
}

export function nomeDoAtributo(atributoId: string, ficha?: FichaDaPrevia): string {
  const achado = ficha?.sistema.atributos.find((atributo) => atributo.id === atributoId)
  return achado === undefined || achado.nome.trim() === '' ? atributoId : achado.nome.trim()
}

/** "Resistência com desvantagem". */
function quemRolaNaFrase(quem: QuemRolaNoTeste, ficha?: FichaDaPrevia): string {
  const vantagem = quem.vantagem === undefined ? '' : ` com ${quem.vantagem}`
  return `${nomeDoAtributo(quem.atributo, ficha)}${vantagem}`
}

/** A prévia da CD por fórmula: "= 14 com a ficha de hoje"; `null` = sem ficha. */
export function previaDaCd(formula: string, ficha?: FichaDaPrevia): string | null {
  if (ficha === undefined || ficha.soNomes === true || formula.trim() === '') return null
  const valor = cdDaExpressao(formula, { personagem: ficha.personagem }, ficha.sistema)
  if (valor === null && cdPedeOAlvo(formula, { personagem: ficha.personagem }, ficha.sistema)) return 'conta alvo a alvo, com a ficha de cada alvo'
  return valor === null ? 'a fórmula não fecha com esta ficha' : `= ${valor} com a ficha de hoje`
}

function numeroDaCdNaFrase(numero: NumeroDaCd, ficha?: FichaDaPrevia): string {
  return numero === 'automatico' ? 'pega sem teste' : numeroSimples(numero, ficha) || '?'
}

/** "CD 12", "CD 12 + mod(Carisma) (= 14 com a ficha de hoje)", "CD 11 (com Concentração: 14 / 17 / pega sem teste)". */
export function textoDaCd(cd: CdDoTeste, ficha?: FichaDaPrevia): string {
  if ('porCarga' in cd) {
    const [zero, um, dois, tres] = cd.porCarga
    return `CD ${numeroSimples(zero, ficha) || '?'} (com Concentração: ${[um, dois, tres].map((numero) => numeroDaCdNaFrase(numero, ficha)).join(' / ')})`
  }
  const previa = 'formula' in cd ? previaDaCd(cd.formula, ficha) : null
  return `CD ${numeroSimples(cd, ficha) || '?'}${previa === null ? '' : ` (${previa})`}`
}

/** A ajuda (aliado, em si) não tem "como acerta": pega sempre, e a frase da técnica não diz o óbvio. */
export function ehAjudaNaFrase(mecanica: MecanicaV1): boolean {
  return mecanica.alvo.quem === 'aliados' || mecanica.alvo.quem === 'si'
}

/** Bloco 4: como acerta. Ajuda (aliado, em si) não se esquiva (o bloco do editor diz; a frase da técnica não repete). */
export function fraseDoTeste(mecanica: MecanicaV1, ficha?: FichaDaPrevia): string {
  const { quem } = mecanica.alvo
  if (quem === 'aliados' || quem === 'si') return 'Ajuda não se esquiva: pega sem teste.'
  const { teste } = mecanica
  switch (teste.tipo) {
    case 'reacao':
      return 'O alvo reage normal (o d20 de sempre).'
    case 'naoErra':
      return 'Não erra: o alvo não reage.'
    case 'resistencia': {
      // Migração das habilidades (P2): o teste depois do acerto decide só a condição; o "dobra os debuffs" de quem falha.
      if (teste.noAcerto !== undefined) return `${fraseDoAcertoAntesDoTeste(teste.noAcerto)} testa ${quemRolaNaFrase(teste.alvo, ficha)} (d20 + mod) contra ${textoDaCd(teste.cd, ficha)}${fraseDaCategoria(teste.contra)}. Se passar, não leva a condição do golpe.`
      const dobra = teste.seFalhar === 'dobraDebuffs' ? ' Se falhar, os turnos das condições negativas dele dobram.' : ''
      const devolve = teste.sePassar === 'devolveCusto' ? ' Se todos passarem, a técnica não gasta: o custo e o uso voltam.' : ''
      // Fase 5 (B16): "metade se passar".
      const sePassar = teste.sePassar === 'metade' ? 'Se passar, toma metade do dano (sem o selo).' : 'Se passar, nada acontece.'
      return `O alvo não reage: testa ${quemRolaNaFrase(teste.alvo, ficha)} (d20 + mod) contra ${textoDaCd(teste.cd, ficha)}${fraseDaCategoria(teste.contra)}. ${sePassar}${devolve}${dobra}`
    }
    case 'disputa':
      if (teste.noAcerto !== undefined) return `${fraseDoAcertoAntesDoTeste(teste.noAcerto)} disputa de d20 + ${quemRolaNaFrase(teste.usuario, ficha)} de quem usa contra d20 + ${quemRolaNaFrase(teste.alvo, ficha)} do alvo${fraseDaCategoria(teste.contra)}. Empate fica com o alvo; se o alvo vencer, não leva a condição do golpe.`
      return `O alvo não reage: disputa de d20 + ${quemRolaNaFrase(teste.usuario, ficha)} de quem usa contra d20 + ${quemRolaNaFrase(teste.alvo, ficha)} do alvo${fraseDaCategoria(teste.contra)}. Empate fica com o alvo; se o alvo vencer, nada acontece.`
  }
}

/** P2: o começo da frase do teste no acerto ("O alvo reage normal; quem é acertado"). */
function fraseDoAcertoAntesDoTeste(noAcerto: TesteNoAcerto): string {
  return noAcerto === 'comReacao' ? 'O alvo reage normal (o d20 de sempre); quem é acertado' : 'O alvo não reage; depois do golpe,'
}

/** Kit magnético (E3): " (teste contra deslocamento)"; sem categoria = nada. */
function fraseDaCategoria(contra: CategoriaDoTeste | undefined): string {
  return contra === undefined ? '' : ` (teste contra ${contra})`
}

/** "deslocamento", "deslocamento e desarme", "deslocamento, desarme e derrubar". */
function listaComE(itens: readonly string[]): string {
  return itens.length <= 1 ? (itens[0] ?? '') : `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1] ?? ''}`
}

/** Kit magnético (E3): "Puxa 2 casas para perto de quem usa, sem atravessar parede; batendo em parede ou ficha, 10 de dano em cada." */
function fraseDoMover(mover: MoverDaMecanica, ficha?: FichaDaPrevia): string {
  const casas = `${mover.casas} ${mover.casas === 1 ? 'casa' : 'casas'}`
  // L7 (MOV): os rumos novos.
  if (mover.ate === 'casa') {
    // L7f (MOV): o "há metal ali?" do Passo de Tração.
    // L7h: ou um objeto Metálico do mapa.
    const metal = mover.metal === true ? ' Só numa casa com uma ficha Polarizada ou Metálica, ou um objeto Metálico, nela ou colado nela.' : ''
    return (mover.pelo === 'chao' ? `Quem usa anda até a casa escolhida, a até ${casas}, sem atravessar parede nem ficha.` : `Quem usa salta até a casa escolhida, a até ${casas} (só a casa de chegada precisa estar livre).`) + metal
  }
  const colisao = mover.colisao === undefined ? '' : `; batendo em parede ou ficha, ${mover.colisao} de dano em cada`
  if (mover.quem === 'quemUsa') return mover.rumo === 'longe' ? `Quem usa recua até ${casas} para longe do alvo, sem atravessar parede nem ficha (não gasta os blocos da vez)${colisao}.` : `Quem usa anda até ${casas} até o alvo, sem atravessar parede nem ficha (não gasta os blocos da vez).`
  const testeDoAlvo = mover.teste === undefined ? '' : ` se o alvo falhar no teste de ${nomeDoAtributo(mover.teste.atributo, ficha)} (d20 + mod) contra ${textoDaCd(mover.teste.cd, ficha)} (teste contra deslocamento)`
  if (mover.ate === 'troca') return `Troca de lugar com o alvo a até ${casas}${testeDoAlvo}.`
  const deOnde = mover.de === 'centro' ? 'do centro da área' : 'de quem usa'
  const comeco = mover.rumo === 'perto' ? `Puxa ${casas} para perto ${deOnde}` : `Empurra ${casas} para longe ${deOnde}`
  const colado = mover.aoChegarColado === undefined ? '' : `; chegando colado, fica ${condicaoNaFrase(mover.aoChegarColado, ficha)}`
  return `${comeco}${testeDoAlvo}, sem atravessar parede${colisao}${colado}.`
}

const QUEM_DA_ZONA_NA_FRASE: Readonly<Record<PegaDaZonaDaMecanica['quem'], string>> = { inimigos: 'inimigo', aliados: 'aliado (quem usa também)', todos: 'quem' }

/**
 * Kit magnético (E4): "Deixa a área no chão por 2 rodadas: inimigo que entra ou começa a vez nela testa Espírito (d20 + mod)
 * contra CD 13 ou fica Arrastado (2 turnos); aliado (quem usa também) dentro dela fica Campo Magnético enquanto estiver dentro."
 */
function fraseDaZona(zona: ZonaDaMecanica, ficha?: FichaDaPrevia): string {
  const onde = zona.presa === 'quemUsa' ? 'Leva a área com quem usa' : 'Deixa a área no chão'
  const pegas = zona.pegas.map((pega) => {
    const quem = QUEM_DA_ZONA_NA_FRASE[pega.quem]
    if (pega.teste === undefined) return `${quem} dentro dela fica ${condicaoEnquantoDentro(pega.condicao, ficha)}`
    return `${quem} que entra ou começa a vez nela testa ${nomeDoAtributo(pega.teste.atributo, ficha)} (d20 + mod) contra ${textoDaCd(pega.teste.cd, ficha)}${fraseDaCategoria(pega.teste.contra)} ou fica ${condicaoNaFrase(pega.condicao, ficha)}`
  })
  // L7 (MUR): a Muralha vem antes das pegas.
  const muralha = zona.bloqueia === undefined ? [] : [zona.bloqueia === 'visao' ? 'as casas viram parede (ninguém passa nem mira através; não nasce em casa ocupada)' : 'as casas viram parede (ninguém passa; não nasce em casa ocupada)']
  // L8 (ARM): a armadilha vem antes das pegas, como a Muralha.
  const armadilha = zona.armadilha === undefined ? [] : [fraseDaArmadilha(zona.armadilha, ficha)]
  return `${onde} por ${zona.rodadas} ${zona.rodadas === 1 ? 'rodada' : 'rodadas'}: ${[...muralha, ...armadilha, ...pegas].join('; ')}.`
}

/** L8 (ARM): "é armadilha: inimigo que entra ou começa a vez nela toma o dano da técnica (...); some no 1º disparo; escondida (...)". */
function fraseDaArmadilha(armadilha: ArmadilhaDaZona, ficha?: FichaDaPrevia): string {
  const quem = QUEM_DA_ZONA_NA_FRASE[armadilha.quem]
  const teste = armadilha.teste === undefined ? '' : ` (testa ${nomeDoAtributo(armadilha.teste.atributo, ficha)} (d20 + mod) contra ${textoDaCd(armadilha.teste.cd, ficha)}${fraseDaCategoria(armadilha.teste.contra)}: passou, toma a metade)`
  const some = armadilha.disparos === 1 ? 'some no 1º disparo' : `some depois de ${armadilha.disparos} disparos`
  return `é armadilha: ${quem} que entra ou começa a vez nela toma o dano da técnica${teste}, e o golpe não o tira na hora; ${some}${armadilha.escondida === true ? '; escondida (só quem pôs e o mestre a veem)' : ''}`
}

/** O começo da frase do selo: depende de como o golpe pega ("Se acertar", "Se o alvo falhar"). */
function quandoOSeloPega(mecanica: MecanicaV1): string {
  switch (mecanica.teste.tipo) {
    case 'resistencia':
      return 'Se o alvo falhar'
    case 'disputa':
      return 'Se vencer a disputa'
    case 'reacao':
    case 'naoErra':
      return 'Se acertar'
  }
}

/** A prévia do número com a ficha: "= 80 com a ficha de hoje", "+ a arma escolhida na hora"; `null` = sem prévia. */
export function previaDoDano(formula: string, ficha: FichaDaPrevia | undefined): string | null {
  if (ficha === undefined || ficha.soNomes === true || formula.trim() === '') return null
  const lido = lerDano(formula, { personagem: ficha.personagem, sistema: ficha.sistema, arma: null, vidaDoAlvo: null })
  switch (lido.tipo) {
    case 'valor':
      return `= ${lido.valor} com a ficha de hoje`
    case 'precisaArma':
      return 'soma a arma escolhida na hora'
    case 'precisaAlvo':
      return 'sai da vida do alvo, na hora'
    case 'semDano':
    case 'naoEntende':
      return null
  }
}

/** Bloco 5: "Dano: Força + 20 (= 80 com a ficha de hoje). Perfurante." */
export function frasesDoDano(mecanica: MecanicaV1, ficha?: FichaDaPrevia): string[] {
  const { dano } = mecanica
  const { quem } = mecanica.alvo
  if (dano === undefined) return quem === 'aliados' || quem === 'si' ? [] : ['Não dá dano.']
  // Fase 5 (B10): a base pela vida do alvo é a frase que a fórmula lê ("25% da vida máxima do alvo").
  const formula = 'porcento' in dano.base ? formulaDoNumero(dano.base) : 'fixo' in dano.base ? String(dano.base.fixo) : dano.base.formula.trim()
  const previa = previaDoDano(formula, ficha)
  // A prévia lê a fórmula guardada; a frase a mostra do jeito que se lê ("Espírito × 3").
  const frases = [`Dano: ${formulaNaFrase(formula, ficha) || '(vazio)'}${previa === null ? '' : ` (${previa})`}${dano.perfuracao !== undefined ? `, perfurante ${dano.perfuracao}% (o resto passa pelo Escudo)` : dano.perfurante === true ? ', perfurante' : ''}${noLado(dano.lado)}.`]
  // Fase 5 (B17): o 2º golpe.
  const segundo = dano.segundoGolpe
  // L8 (SAL): o 2º golpe que salta para o inimigo mais perto do último alvo.
  if (segundo?.salta !== undefined) {
    const { casas, saltos, paraSeErrar, escolhe } = segundo.salta
    // L8c: com "quem usa escolhe", a mira pergunta para quem salta (o robô segue no mais perto).
    const paraQuem = escolhe === true ? 'para o inimigo que quem usa escolher, perto' : 'para o inimigo mais perto'
    frases.push(`Depois, salta até ${saltos} ${saltos === 1 ? 'vez' : 'vezes'} ${paraQuem} do último alvo (a até ${casas} ${casas === 1 ? 'casa' : 'casas'}, à vista dele), cada salto com ${Math.round(segundo.fracao * 100)}% do anterior${segundo.perfurante ? ', perfurante' : ''} e a reação do alvo novo${paraSeErrar === true ? '; para no que errar' : ''}.`)
  } else if (segundo !== undefined) frases.push(`Depois, um 2º golpe nos mesmos alvos com ${Math.round(segundo.fracao * 100)}% do dano${segundo.perfurante ? ', perfurante' : ''}, com outra reação.`)
  const { concentracao, surpresa, extra = [] } = dano.multiplicadores
  const sem = [concentracao ? null : 'a Concentração', surpresa ? null : 'a Surpresa'].filter((item): item is string => item !== null)
  if (sem.length > 0) frases.push(`Não multiplica com ${sem.join(' nem com ')}.`)
  // Laboratório L4 (SOS): o "+N" e o "só se" de cada alvo na frase do multiplicador.
  for (const mult of extra) {
    const soma = mult.soma === undefined ? '' : ` + ${mult.soma} de dano`
    const soSe = mult.soSe === undefined ? '' : `, ${fraseDoSoSe(mult.soSe, 'golpe')}`
    frases.push(`× ${numeroComVirgula(mult.vezes)}${soma} (${mult.nome}${soSe}).`)
  }
  // Construtor C8: o Siegfried escolhe a arma na hora, e a padrão já vem marcada.
  if (dano.arma === 'perguntar') frases.push('Pergunta qual arma na hora (a padrão vem marcada).')
  return frases
}

/** "3 vezes dele": a duração da condição, contada na vez de quem a tem. */
function vezesDele(vezes: number): string {
  return `${vezes} ${vezes === 1 ? 'vez' : 'vezes'} dele`
}

// ─── Condições personalizáveis (D3): a frase da condição posta é a do selo resultante ───

/** Sem o catálogo do mestre na ficha da prévia: só as de fábrica e as das fichas. */
const SO_AS_DE_FABRICA: readonly CondicaoPropria[] = []
/**
 * Quem pôs, na frase: a técnica sempre tem quem a usa, então a Marca "só para quem pôs" e o relógio "na vez de quem pôs"
 * aparecem (no golpe, é o personagem de quem bate). Só a frase usa este nome; ele nunca vai a um selo da batalha.
 */
const QUEM_POS_NA_FRASE = 'quem usa'
/** A fórmula do número próprio só tem valor na ficha de quem usa, na hora: na frase ela conta como número próprio (vence a da condição, como no golpe) e se lê como fórmula. */
const FORMULA_COMO_NUMERO_PROPRIO = 1

/** O selo que a batalha põe por este pedido (a condição escolhida já traduzida, `pedidoComACondicao`), e de que condição ele veio. */
function seloResultante(pedido: SeloDoGolpe, ficha?: FichaDaPrevia, criadas: readonly CondicaoPropria[] = ficha?.condicoes ?? SO_AS_DE_FABRICA): { selo: SeloDoGolpe; frase: (selo: SeloDoGolpe) => FraseDoSelo } {
  const origem = condicaoDoPedido(pedido, criadas)?.montada ?? null
  return { selo: pedidoComACondicao(pedido, criadas, QUEM_POS_NA_FRASE), frase: (selo) => fraseDoSelo(selo, { origem, nomeDoAtributo: (id) => nomeDoAtributoNaFrase(id, ficha) }) }
}

/** As orações do selo, sem o "se ganhar de novo" quando quem põe não passa por ele (a marca, a queda do Diminui, a Fadiga). */
function oracoesDoSelo(frase: FraseDoSelo, comODeNovo: boolean): string[] {
  return textoDoSeloResultante(comODeNovo ? frase : { ...frase, deNovo: null })
}

/** " (a; b)"; nenhuma oração = nada. */
function entreParenteses(oracoes: readonly string[]): string {
  return oracoes.length === 0 ? '' : ` (${oracoes.join('; ')})`
}

/** O tipo que põe condição (todos menos o Perfurante). */
type TipoComCondicao = TipoComRegra<Exclude<TipoDoGolpe, 'perfurante'>>

/** O selo que o tipo do golpe põe, pelo mesmo caminho do motor (`pecasParaOMotor`), com só este tipo; `null` = não virou peça. */
function seloDoTipo(mecanica: MecanicaV1, isolado: GolpeDaMecanica): SeloDoGolpe | null {
  const lida = pecasParaOMotor({ ...mecanica, golpe: isolado, efeitos: [], pecas: undefined })
  return lida.tipo === 'pecas' ? (selosDasPecas(lida.mecanica).noAlvo[0] ?? null) : null
}

/** "Congelado por 2 vezes dele: reage com desvantagem; −10 de Velocidade; …": a condição do tipo, do selo resultante (§1 linha 8). */
function regraDoTipoEmFrase(escolha: TipoComCondicao, isolado: GolpeDaMecanica, mecanica: MecanicaV1, ficha?: FichaDaPrevia): string {
  const nome = condicaoDoTipo(escolha)
  const vezes = vezesDele(escolha.regra.vezes)
  // O selo dos Efeitos com o mesmo nome entra no lugar do do tipo (`selosDoTipoQueEntram`, golpe.ts).
  const chave = normalizar(nome).trim()
  if (mecanica.efeitos.some((efeito) => efeito.tipo === 'selo' && efeito.em === undefined && normalizar(efeito.nome).trim() === chave)) return `${nome}: vale o ${nome} dos Efeitos (o tipo não põe outro).`
  const pedido = seloDoTipo(mecanica, isolado)
  if (pedido === null) return `${nome} por ${vezes}.`
  const { selo, frase } = seloResultante(pedido, ficha)
  const oracoes = [...oracoesDoSelo(frase(selo), true), ...(escolha.regra.soOQueOTipoDiz === true ? ['só o que o tipo diz'] : [])]
  return `${selo.nome} por ${vezes}${oracoes.length === 0 ? '' : `: ${oracoes.join('; ')}`}.`
}

/** O Perfurante: a parte do dano que passa o Escudo (não põe condição). */
function fraseDoPerfurante(porcento: number): string {
  return porcento >= 100 ? 'Todo o dano vai direto no HP: o Escudo não segura nada.' : `${porcento}% do dano vai direto no HP; o resto bate no Escudo antes.`
}

/** Mecânica 16: a condição do gatilho que fica até tirarem (sem os turnos da peça). */
function condicaoAteTirarNaFrase(condicao: CondicaoDaPeca, ficha?: FichaDaPrevia): string {
  const { selo, frase } = seloResultante({ ...seloDaCondicao(condicao), turnos: null }, ficha)
  return `${selo.nome} até tirarem${entreParenteses(oracoesDoSelo(frase(selo), true))}`
}

/** A condição posta por uma peça (Pergunta, Imbuir, Gatilho, Zona, Mover), como o golpe a põe: o nome, os turnos e o selo resultante. */
function condicaoNaFrase(condicao: CondicaoDaPeca, ficha?: FichaDaPrevia): string {
  const { selo, frase } = seloResultante(seloDaCondicao(condicao), ficha)
  return `${selo.nome} por ${turnosNaFrase(condicao.turnos)}${entreParenteses(oracoesDoSelo(frase(selo), true))}`
}

/** A Zona sem teste: a condição vale enquanto dentro (sem turnos, como `stores/batalha/nucleo.ts` a põe). */
function condicaoEnquantoDentro(condicao: CondicaoDaPeca, ficha?: FichaDaPrevia): string {
  const { selo, frase } = seloResultante({ ...seloDaCondicao(condicao), turnos: null }, ficha)
  return `${selo.nome.trim()} enquanto estiver dentro${entreParenteses(oracoesDoSelo(frase(selo), false))}`
}

/** A marca que a peça ou a forma deixa, no molde da batalha (`MarcaAMao`): o nome, os turnos e o que o golpe nela faz. */
type MarcaNaFrase = Pick<MarcaAMao, 'vezes' | 'soDoDono' | 'some' | 'vantagem' | 'so' | 'desvDesv'> & { nome: string; turnos: number | null; ateUsada?: true }

function marcaDaPecaNaFrase(peca: PecaMarca): MarcaNaFrase {
  // Migração das habilidades (rodada 3): a marca "até ser usada" não tem turnos (os da peça ficam guardados e não contam).
  const { ateUsada, ...comPrazo } = peca
  if (ateUsada === true) return { ...marcaDaPecaNaFrase(comPrazo), turnos: null, ateUsada: true }
  return { nome: peca.nome, turnos: peca.turnos, vezes: peca.vezes, soDoDono: peca.quem === 'dono', some: peca.some, ...(peca.vantagem === true ? { vantagem: true } : {}), ...(peca.so === undefined ? {} : { so: peca.so }), ...(peca.desvDesv === undefined ? {} : { desvDesv: peca.desvDesv }) }
}

function marcaDaLinhaNaFrase(marca: MarcaAMao): MarcaNaFrase {
  return { ...marca, nome: marca.selo.nome, turnos: marca.selo.turnos }
}

/**
 * "deixa Marcado no alvo (até 3 turnos); o próximo golpe do dono nela dá 2× o dano e a marca some; enquanto marcado,
 * desvia (Esquiva e Contra-ataque) com desvantagem". O que a marca herda vem da regra congelada dela (`regrasDaMarca`,
 * lib/batalha/marca.ts: a da condição do nome, com o "desvia" que a peça escolheu, §1 linha 3), nunca de frase fixa.
 */
function fraseDaMarca(marca: MarcaNaFrase, ficha?: FichaDaPrevia): string {
  const so = marca.so === undefined ? '' : ` (${fraseDoValeEm(marca.so)})`
  const vantagem = marca.vantagem === true ? 'sai com vantagem (o marcado reage com desvantagem)' : ''
  // Condições personalizáveis (§1 linha 4): o ×1 sem vantagem dá o dano normal.
  const faz = marca.vezes === 1 ? vantagem || 'dá o dano normal' : `dá ${marca.vezes}× o dano${vantagem === '' ? '' : ` e ${vantagem}`}`
  const duracao = marca.turnos !== null ? ` (até ${turnosNaFrase(marca.turnos)})` : marca.ateUsada === true ? ' (até ser usada)' : ''
  const regras = regrasDaMarca(marca.nome, marca.desvDesv)
  const origem = condicaoDoSelo(marca.nome, ficha?.condicoes ?? SO_AS_DE_FABRICA)
  const herda = regras === undefined ? [] : oracoesDoSelo(fraseDoSelo({ nome: marca.nome, turnos: marca.turnos, regras }, { origem, nomeDoAtributo: (id) => nomeDoAtributoNaFrase(id, ficha) }), false)
  return `deixa ${marca.nome} no alvo${duracao}; o próximo golpe ${marca.soDoDono ? 'do dono' : 'de qualquer um do grupo'}${so} nela ${faz}${marca.some ? ' e a marca some' : ''}${herda.length === 0 ? '' : `; enquanto marcado, ${herda.join('; ')}`}`
}

/** O "acertar" do "sempre que acertar", pelo jeito que a técnica pega. */
function quandoATecnicaPega(mecanica: MecanicaV1): string {
  switch (mecanica.teste.tipo) {
    case 'resistencia':
      return 'o alvo falhar no teste da técnica'
    case 'disputa':
      return 'vencer a disputa'
    case 'reacao':
    case 'naoErra':
      return 'acertar'
  }
}

/** Fase ED1: um tipo do golpe em frase: o nome, quando pega e a regra ("Veneno, sempre que acertar. Envenenado por 3 vezes dele: ..."). */
function fraseDoTipo(escolha: TipoComRegra<TipoDoGolpe>, isolado: GolpeDaMecanica, mecanica: MecanicaV1, ficha?: FichaDaPrevia): string {
  const nome = NOME_DO_TIPO[escolha.tipo]
  if (escolha.tipo === 'perfurante') return `${nome}. ${fraseDoPerfurante(escolha.regra.porcento)}`
  // O empurrão do Impacto é lembrete ao mestre e vale em todo modo, como no protótipo.
  const empurra = escolha.tipo === 'impacto' && escolha.regra.casas > 0 ? ` ${fraseDoEmpurrao(escolha.regra.casas)}` : ''
  const { regra } = escolha
  if (regra.quando === 'soTipo') return `${nome}, só o tipo: só marca o golpe como ${escolha.tipo === 'outro' ? `de ${escolha.regra.nome}` : ADJETIVO_DO_TIPO[escolha.tipo]}.${empurra}`
  const teste = regra.teste ?? TESTE_DO_TIPO_DE_PARTIDA
  const quando = regra.quando === 'teste' ? `com teste: se ${quandoATecnicaPega(mecanica)}, o alvo testa ${nomeDoAtributo(teste.atributo, ficha)} (d20 + mod) contra ${textoDaCd(teste.cd, ficha)} e, se falhar, pega` : `sempre que ${quandoATecnicaPega(mecanica)}`
  return `${nome}, ${quando}. ${regraDoTipoEmFrase(escolha, isolado, mecanica, ficha)}${empurra}`
}

/** Fase ED1: o tipo do golpe em frases, um por linha (como bate, depois o que causa); sem tipo = nenhuma. Cada tipo vai sozinho ao motor (D3: a frase é o selo que ele põe). */
export function frasesDoGolpe(mecanica: MecanicaV1, ficha?: FichaDaPrevia): string[] {
  const { golpe } = mecanica
  if (golpe === undefined) return []
  const tipos: { escolha: TipoComRegra<TipoDoGolpe>; isolado: GolpeDaMecanica }[] = [
    ...(golpe.bate === undefined ? [] : [{ escolha: golpe.bate, isolado: { bate: golpe.bate } }]),
    ...(golpe.causa ?? []).map((escolha) => ({ escolha, isolado: { causa: [escolha] } })),
  ]
  return tipos.map(({ escolha, isolado }) => fraseDoTipo(escolha, isolado, mecanica, ficha))
}

/** Construtor C5: o número conta na vez de quem tem o selo (a regra do sistema), e a frase diz de quem. */
function duracaoDoSelo(duracao: DuracaoDoSelo, ajuda: boolean): string {
  if (duracao === 'ateTirar') return 'até tirarem'
  if (duracao === 'proximoGolpe') return 'até o próximo golpe que tomar'
  return `por ${duracao} ${duracao === 1 ? 'vez' : 'vezes'} ${ajuda ? 'de quem recebe' : 'do alvo'}`
}

/** Fase 5: o que o número do selo muda: o atributo pelo nome da ficha, o dano ou a reação. */
function nomeDoAlvoDoMod(alvo: string, ficha?: FichaDaPrevia): string {
  if (alvo === 'dano') return 'Dano'
  if (alvo === 'reacao') return 'Reação'
  return nomeDoAtributoNaFrase(alvo, ficha)
}

/** O selo da peça dos Efeitos. */
type SeloDosEfeitos = Extract<Efeito, { tipo: 'selo' }>

/** "−10 de Força", "+(Espírito × 2) de Força": o número próprio do selo dos Efeitos, com a fórmula lida como fórmula (o valor é da ficha de quem usa, na hora). */
function modProprioNaFrase(mod: NonNullable<SeloDosEfeitos['mods']>[number], ficha?: FichaDaPrevia): string | null {
  if ('fixo' in mod.delta) return mod.delta.fixo === 0 ? null : `${comSinal(mod.delta.fixo)} de ${nomeDoAlvoDoMod(mod.alvo, ficha)}`
  return `+(${formulaNaFrase(mod.delta.formula, ficha)}) de ${nomeDoAlvoDoMod(mod.alvo, ficha)}`
}

/**
 * Condições personalizáveis (D3): o selo dos Efeitos como a batalha o põe (`seloDaPeca` e o selo resultante): o nome (o da
 * variação, "Envenenado (Punho Tóxico)") e o que ele faz, em orações. O número próprio vence a família da condição inteira
 * (`seloComACondicao`), então os mods da frase são os da peça, com a fórmula escrita. O "até o próximo golpe" já está na
 * duração. Nenhuma oração = selo comum, sem número.
 */
export function fraseDoSeloDoEfeito(efeito: SeloDosEfeitos, ficha?: FichaDaPrevia, criadas?: readonly CondicaoPropria[]): { nome: string; oracoes: string[] } {
  const pedido = seloDaPeca(efeito, () => FORMULA_COMO_NUMERO_PROPRIO)
  // LC-3 (nº 15): o item não tem ficha da prévia; as criadas chegam à parte (ausente = as da ficha, ou só as de fábrica).
  const { selo, frase } = seloResultante(pedido, ficha, criadas ?? ficha?.condicoes ?? SO_AS_DE_FABRICA)
  const proprios = (efeito.mods ?? []).flatMap((mod) => modProprioNaFrase(mod, ficha) ?? [])
  const descrito: SeloDoGolpe = { ...selo, ...(proprios.length > 0 ? { mods: undefined } : {}), ...(efeito.duracao === 'proximoGolpe' ? { saiNoProximoGolpe: undefined } : {}) }
  return { nome: selo.nome, oracoes: [...proprios, ...oracoesDoSelo(frase(descrito), true)] }
}

/** L4 (EMQ, nº 9b): o "Pega em" na frase do efeito e do dano (", só nos inimigos"); sem lado, nada. */
function noLado(lado: LadoDoEfeito | undefined): string {
  return lado === undefined ? '' : lado === 'inimigos' ? ', só nos inimigos' : ', só nos aliados'
}

/** Bloco 6: uma frase por efeito. */
/** P9 (migração das habilidades): o dreno no fim da vez de quem tem o selo; vazio sem ele. */
function fraseDoDreno(dreno: DrenoNoFimDaVez | undefined): string {
  if (dreno === undefined) return ''
  const doDono = [dreno.donoSp > 0 ? `ganha ${dreno.donoSp} de SP` : '', dreno.donoHpPorcento > 0 ? `perde ${dreno.donoHpPorcento}% do HP máximo` : ''].filter((parte) => parte !== '')
  const noAlvo = dreno.alvoSp > 0 ? `quem tem o selo perde ${dreno.alvoSp} de SP` : ''
  return ` No fim de cada vez de quem tem o selo: ${[noAlvo, doDono.length === 0 ? '' : `quem pôs ${doDono.join(' e ')}`].filter((parte) => parte !== '').join('; ')}.`
}

export function fraseDoEfeito(efeito: Efeito, mecanica: MecanicaV1, ficha?: FichaDaPrevia): string {
  const ajuda = mecanica.alvo.quem === 'aliados' || mecanica.alvo.quem === 'si'
  switch (efeito.tipo) {
    case 'selo': {
      // Fase 4: o selo da reação vai em quem atacou, nunca no alvo da técnica.
      const noAtacante = efeito.em === 'atacante'
      // Fase 5: o selo em quem usa (a postura) pega ao usar, sem depender do acerto.
      const emQuemUsa = efeito.em === 'quemUsa'
      const { nome, oracoes } = fraseDoSeloDoEfeito(efeito, ficha)
      const comeco = noAtacante ? `Ao reagir, marca quem atacou: ${nome}` : emQuemUsa ? `Quem usa ganha ${nome}` : ajuda ? `Dá ${nome}` : `${quandoOSeloPega(mecanica)}: ${nome}`
      const duracao = emQuemUsa ? (typeof efeito.duracao === 'number' ? `por ${efeito.duracao} ${efeito.duracao === 1 ? 'vez' : 'vezes'} dele` : duracaoDoSelo(efeito.duracao, true)) : duracaoDoSelo(efeito.duracao, ajuda && !noAtacante)
      return `${comeco} ${duracao}${entreParenteses(oracoes)}${noLado(efeito.lado)}.${fraseDoDreno(efeito.drenoNoFimDaVez)}`
    }
    case 'cura': {
      // Fase 7 (itens): a parte do máximo do alvo ("Cura 50% do HP máximo"); 100% enche.
      if ('porcento' in efeito.quanto) {
        const sigla = efeito.recurso === 'sp' ? 'SP' : 'HP'
        return efeito.quanto.porcento >= 100 ? `Enche o ${sigla} (100% do máximo).` : `${efeito.recurso === 'sp' ? 'Recupera' : 'Cura'} ${efeito.quanto.porcento}% do ${sigla} máximo.`
      }
      // Fase 5: o SP (o Tônico), o Escudo (a Barreira) e a cura em quem usa.
      const quanto = numeroDaPeca(efeito.quanto, ficha)
      const frase = efeito.recurso === 'escudo' ? `Dá ${quanto} de Escudo` : efeito.recurso === 'sp' ? `Recupera ${quanto} de SP` : `Cura ${quanto} de HP`
      return `${frase}${efeito.em === 'quemUsa' ? ' em quem usa' : ''}${noLado(efeito.lado)}.`
    }
    case 'tirarSelos': {
      const { quais } = efeito
      // Pedido de 07/12/2026: o motor tira em todo alvo da técnica (`stores/batalha/golpe.ts`, a limpeza), passe ele no
      // teste ou não; a frase diz, para o "Se passar, nada acontece" não parecer valer para a limpeza.
      const lado = `${noLado(efeito.lado)}${mecanica.teste.tipo === 'resistencia' ? ', mesmo se o alvo passar no teste' : ''}`
      if (quais === 'negativos') return `Tira os selos negativos${lado}.`
      if (quais === 'positivos') return `Tira os selos positivos${lado}.`
      if (quais === 'todos') return `Tira todos os selos (negativos e positivos)${lado}.`
      return `Tira ${quais.nomes.join(', ')} (só ${quais.nomes.length === 1 ? 'essa condição' : 'essas condições'})${lado}.`
    }
    case 'dreno':
      return `Quem usa recupera ${efeito.porcentoDoDano}% do dano que causar, em HP.`
    case 'reviver':
      // Fase 6 (H14): o caído volta e joga de novo na próxima vez dele (a ordem lê a vida de agora).
      return `${'porcento' in efeito.volta ? `Quem caiu levanta com ${efeito.volta.porcento}% do HP máximo dele e joga de novo na próxima vez.` : `Quem caiu levanta com ${numeroDaPeca(efeito.volta, ficha)} de HP e joga de novo na próxima vez.`}${fraseDoBandoDoErguido(efeito.bando)}`
    case 'mover':
      return fraseDoMover(efeito, ficha)
    case 'zona':
      return fraseDaZona(efeito, ficha)
    case 'foraDaVez':
      return fraseDoForaDaVez(efeito)
    // P4 (migração das habilidades): a técnica que é subcartão de uma Parte da forma.
    case 'sobeDeParte':
      return 'Liga a Parte seguinte do grupo da forma de onde a técnica vem (no lugar do golpe; na última Parte, não sobe).'
    case 'aMao':
      return `À mão (o app lembra o mestre): ${efeito.texto.trim()}`
  }
}

/**
 * L6g (LAD): o "Entra no bando de quem ergueu" fora do padrão. Ausente (entra, andando o da carta dele) não diz nada: o
 * texto das técnicas de antes fica igual.
 */
function fraseDoBandoDoErguido(bando: Extract<Efeito, { tipo: 'reviver' }>['bando']): string {
  if (bando === undefined) return ''
  if (bando === false) return ' Com o "Luta por quem pôs", não entra no bando de quem ergueu: luta pela carta própria.'
  return ` Com o "Luta por quem pôs", entra no bando de quem ergueu e anda ${bando.casas} ${bando.casas === 1 ? 'casa' : 'casas'} por vez.`
}

/** L3 (FORA): "O alvo age fora da vez: só Atacar, de graça (1 por golpe; o golpe fora da vez não gera outro)." */
export function fraseDoForaDaVez(efeito: Extract<Efeito, { tipo: 'foraDaVez' }>): string {
  const quem = efeito.de === 'alvo' ? 'O alvo' : 'Quem usa'
  const pode = efeito.acao === 'qualquer' ? 'Atacar, Habilidade ou Mover' : efeito.acao === 'atacar' ? 'só Atacar' : `só ${efeito.acao.tecnica.trim()}`
  return `${quem} age fora da vez na hora: ${pode}, ${efeito.deGraca ? 'de graça' : 'pagando o custo'} (1 por golpe; o golpe fora da vez não gera outro).`
}

/** Bloco 7: recarga, usos e Overload; `null` = sem limite. */
export function fraseDoLimite(mecanica: MecanicaV1): string | null {
  const { recarga, usosPorBatalha, overload } = mecanica.limite
  const partes: string[] = []
  // Pedido do dono (30/11/2026): na técnica mantida o cartão diz quando a espera começa (depois de parar, o de sempre; ou ao usar).
  const mantida = mecanica.custos.find((custo) => custo.quando === 'porTurno')
  const quando = mantida === undefined ? 'para usar de novo' : mantida.esperaAoUsar === true ? 'a partir do uso' : 'depois de parar'
  if (recarga !== undefined) partes.push(`Espera ${recarga} ${recarga === 1 ? 'rodada' : 'rodadas'} ${quando}.`)
  if (usosPorBatalha !== undefined) partes.push(`Até ${usosPorBatalha} ${usosPorBatalha === 1 ? 'uso' : 'usos'} por batalha.`)
  if (overload === true) partes.push('Overload: 1 por batalha.')
  return partes.length === 0 ? null : partes.join(' ')
}

/** Quantas peças o app não executa (só lembra o mestre). Fase ED1: o empurrão do Impacto é uma delas. */
export function pecasAMao(mecanica: MecanicaV1): number {
  const bate = mecanica.golpe?.bate
  const empurra = bate?.tipo === 'impacto' && bate.regra.casas > 0 ? 1 : 0
  return mecanica.efeitos.filter((efeito) => efeito.tipo === 'aMao').length + empurra
}

/** A etiqueta do resumo: "O app faz tudo" ou "1 peça à mão". */
export function etiquetaDaMecanica(mecanica: MecanicaV1): string {
  const quantas = pecasAMao(mecanica)
  if (quantas === 0) return 'O app faz tudo'
  return quantas === 1 ? '1 peça à mão' : `${quantas} peças à mão`
}

// ─── Versão 5: as frases das peças novas (o `frasePeca` do protótipo, sem o HTML) ───

/** O nome do atributo na frase: o do sistema da ficha, senão o da peça. */
function nomeDoAtributoNaFrase(id: string, ficha?: FichaDaPrevia): string {
  return ficha?.sistema.atributos.find((atributo) => atributo.id === id)?.nome ?? nomeDoAtributoDaPeca(id)
}

function comSinal(valor: number): string {
  return valor > 0 ? `+${valor}` : String(valor)
}

function turnosNaFrase(turnos: number): string {
  return `${turnos} ${turnos === 1 ? 'turno' : 'turnos'}`
}

function primeiraMaiuscula(texto: string): string {
  return `${texto.charAt(0).toLocaleUpperCase('pt-BR')}${texto.slice(1)}`
}


/** L5 (GAT): quem vive o acontecimento na frase ("o dono", "uma criatura do dono", "um aliado a até 3 casas") e o "de" dele. */
interface QuemNaFrase {
  quem: string
  de: string
}
const O_DONO: QuemNaFrase = { quem: 'o dono', de: 'do dono' }

/** M3b-2 (D6): o quando da forma que liga sozinha e quantas vezes, como a frase da peça Gatilho ("quando a vida do dono cair abaixo de 30% (uma vez por batalha)"). */
function fraseDoLigaSozinha(ligaSozinha: NonNullable<PecaTransformacao['ligaSozinha']>): string {
  const vezes = ligaSozinha.vezes === 'umaPorBatalha' ? ' (uma vez por batalha)' : ligaSozinha.vezes === 'umaPorRodada' ? ' (uma vez por rodada)' : ''
  return `${QUANDO_O_GATILHO[ligaSozinha.quando](ligaSozinha.n, O_DONO)}${vezes}`
}

function quemNaFrase(deQuem: DeQuemDoGatilho | undefined): QuemNaFrase {
  if (deQuem === undefined) return O_DONO
  const quem = deQuem.tipo === 'criaturas' ? 'uma criatura do dono' : `um aliado a até ${deQuem.casas} ${deQuem.casas === 1 ? 'casa' : 'casas'}`
  return { quem, de: `de ${quem}` }
}

const QUANDO_O_GATILHO: Readonly<Record<QuandoOGatilhoDispara, (n: number, de: QuemNaFrase) => string>> = {
  inicio: () => 'no início da batalha',
  comeco: () => 'no começo de cada vez do dono',
  rodada: (n) => `na rodada ${n}`,
  vidaAbaixo: (n, de) => `quando a vida ${de.de} cair abaixo de ${n}%`,
  aoReceber: (_n, de) => `quando ${de.quem} recebe dano`,
  aoAcertar: (_n, de) => `quando ${de.quem} acerta um golpe`,
  aoCair: (_n, de) => `quando ${de.quem} cai a 0 de vida`,
  aoSerAtingido: () => 'quando o dono é atingido, antes do dano',
  aoDerrubar: (_n, de) => `quando ${de.quem} derruba alguém (leva a 0 de vida)`,
  aoEsquivar: (_n, de) => `quando ${de.quem} esquiva de um golpe`,
  // L7 (PER): só o andar do inimigo conta (o empurrão e o salto não).
  inimigoEntra: (n) => `quando um inimigo, andando, chega a até ${n} ${n === 1 ? 'casa' : 'casas'} do dono`,
  inimigoSai: (n) => `quando um inimigo, andando, foge de perto do dono (estava a até ${n} ${n === 1 ? 'casa' : 'casas'})`,
}

/** O "Anula o dano": "não toma o dano (toma 0), a não ser que o golpe tenha Haki, até 1 vez por rodada; para anular, paga 20 SP ou passa num teste de Agilidade CD 12". */
function fraseDoAnula(regra: RegraDoAnula, ficha?: FichaDaPrevia): string {
  const pede = textoDoPedidoDaMarca(pedidoDaMarca(regra.paga, regra.teste, regra.como), `paga ${regra.paga} SP`, `passa num teste de ${nomeDoAtributoNaFrase(regra.teste, ficha)} CD ${regra.cd}`)
  const partes = [textoDaExcecao(regra.exceto), textoDoLimiteDoAnula(regra)].filter((parte) => parte !== '')
  // Pedido de 28/11/2026: "anula 30% do dano" / "anula 15 do dano"; tudo segue "não toma o dano (toma 0)".
  return `${textoDoCorte(regra.corte)}${partes.length === 0 ? '' : `, ${partes.join(', ')}`}${pede === '' ? '' : `; para anular, ${pede}`}`
}

function fraseDoEfeitoDoGatilho(efeito: EfeitoDoGatilho, ficha?: FichaDaPrevia): string {
  switch (efeito.tipo) {
    case 'atributo':
      return `${comSinal(efeito.valor)} de ${nomeDoAtributoNaFrase(efeito.atributo, ficha)} por ${turnosNaFrase(efeito.turnos)}`
    case 'recuperar':
      return `recupera ${efeito.valor} de ${efeito.recurso === 'hp' ? 'vida' : 'SP'} por turno${efeito.turnos > 1 ? ` durante ${turnosNaFrase(efeito.turnos)}` : ''}`
    case 'escudo':
      return `ganha ${efeito.valor} de Escudo`
    case 'condSi':
      return `fica ${efeito.ateTirar === true ? condicaoAteTirarNaFrase(efeito.condicao, ficha) : condicaoNaFrase(efeito.condicao, ficha)}`
    case 'condAlvo':
      return `o alvo fica ${efeito.ateTirar === true ? condicaoAteTirarNaFrase(efeito.condicao, ficha) : condicaoNaFrase(efeito.condicao, ficha)}`
    case 'aviso':
      return `avisa o mestre ("${efeito.texto}")`
    case 'anula':
      return fraseDoAnula(efeito, ficha)
    case 'foraDaVez': {
      const pode = efeito.acao === 'qualquer' ? 'Atacar, Habilidade ou Mover' : efeito.acao === 'atacar' ? 'só Atacar' : `só ${efeito.acao.tecnica}`
      return `age fora da vez na hora (${pode}${efeito.deGraca ? ', de graça' : ''})`
    }
  }
}

/** P1: o nome da forma da ficha que veta a resposta; sem a ficha (ou a forma saiu dela), "a forma escolhida". */
function nomeDaFormaQueVeta(formaId: string, ficha?: FichaDaPrevia): string {
  const forma = ficha?.personagem.abas.transformacoes?.find((cartao) => cartao.id === formaId)
  return forma === undefined || forma.nome.trim() === '' ? 'a forma escolhida' : forma.nome.trim()
}

function fraseDaResposta(resposta: RespostaDaPeca, ficha?: FichaDaPrevia): string {
  const muda = [
    resposta.bate === undefined ? '' : `bate como ${NOME_DO_TIPO[resposta.bate]}`,
    resposta.dano === 0 ? '' : `${comSinal(resposta.dano)} de dano`,
    resposta.condicao === undefined ? '' : `deixa ${condicaoNaFrase(resposta.condicao, ficha)}`,
    resposta.perfuracao === 0 ? '' : `${resposta.perfuracao}% passa do Escudo`,
    resposta.mover === undefined ? '' : `${resposta.mover.rumo === 'perto' ? 'puxa' : 'empurra'} ${resposta.mover.casas} ${resposta.mover.casas === 1 ? 'casa' : 'casas'}`,
    // L10 (PCU): "custa +20 HP" (cobrado com a técnica); L10e: "custa +2 balas".
    resposta.custo === undefined ? '' : `custa +${precoDaResposta(resposta.custo)}`,
    // Migração das habilidades (P1): a fórmula que troca a da técnica e a forma que veta a resposta.
    resposta.formula === undefined ? '' : `o dano vira ${resposta.formula}`,
    resposta.naoValeCom === undefined ? '' : `não vale com ${nomeDaFormaQueVeta(resposta.naoValeCom, ficha)} ligada`,
  ].filter((parte) => parte !== '')
  return `${resposta.nome} ${muda.length === 0 ? 'não muda nada' : muda.join(', ')}`
}

/** Item 35: onde o Dano e o Alcance da forma valem (D35-3: o item de uso fica de fora do Alcance). */
const ONDE_O_MOD_DA_FORMA_VALE: ReadonlyMap<string, string> = new Map([
  [CHAVE_DO_DANO_DA_FORMA, ' nos golpes'],
  [CHAVE_DO_ALCANCE_DA_FORMA, ' nas armas e técnicas'],
])

function fraseDaTransformacao(peca: PecaTransformacao, mecanica: MecanicaV1, ficha?: FichaDaPrevia): string {
  const usos = mecanica.limite.usosPorBatalha
  // A marca e a fadiga como a forma as põe (`linhaDasPecas`: a marca da peça Marca de partida ou a do `marcaComo`, a `fadigaCond`).
  const { forma } = linhaDasPecas('', { ...mecanica, pecas: [peca] })
  const abre = mecanica.limite.overload === true ? 'Overload de transformação, 1 por batalha; ligar não erra e ninguém desvia. ' : usos === undefined ? '' : `Liga até ${usos} ${usos === 1 ? 'vez' : 'vezes'} por batalha. `
  const partes = [
    peca.dura === 0 ? 'fica até desligar' : `dura ${turnosNaFrase(peca.dura)}`,
    peca.acoes === 0 ? '' : `ataca ${peca.acoes + 1} vezes em cada vez`,
    // M1 (D2): o "multiplica" diz "x1,2 de Agilidade".
    // Item 35: o Dano e o Alcance dizem onde valem ("+20 de Dano nos golpes", "+2 de Alcance nas armas e técnicas").
    peca.mods.map((mod) => `${mod.modo === 'multiplica' ? `x${(mod.valor / 100).toLocaleString('pt-BR')}` : comSinal(mod.valor)} de ${nomeDoAtributoNaFrase(mod.atributo, ficha)}${ONDE_O_MOD_DA_FORMA_VALE.get(mod.atributo) ?? ''}`).join(', '),
    peca.danoRecebido === 0 ? '' : `leva ${Math.abs(peca.danoRecebido)}% ${peca.danoRecebido < 0 ? 'menos' : 'mais'} de dano`,
    peca.deslocamento === 0 ? '' : `anda ${comSinal(peca.deslocamento)} casas${peca.deslocamentoMax > 0 ? ` (no máximo ${peca.deslocamentoMax})` : ''}`,
    mecanica.limite.overload === true && peca.naoErra ? 'os golpes também não erram' : '',
    peca.grupo.trim() === '' ? '' : `troca com as formas do grupo ${peca.grupo.trim()}`,
    // M2 (D5).
    peca.semRecurso === 'desceECobra' ? 'sem recurso para a vez, desce para a Parte de baixo e paga o custo dela' : '',
    forma?.marca === undefined ? '' : `cada ataque ${fraseDaMarca(marcaDaLinhaNaFrase(forma.marca), ficha)}`,
    peca.escudo === undefined ? '' : `Escudo da forma ${peca.escudo}`,
    // M3 (D6).
    // M3b-2: a frase diz o quando e quantas vezes (antes: só "pelo gatilho dela").
    peca.ligaSozinha === undefined ? '' : `liga sozinha ${fraseDoLigaSozinha(peca.ligaSozinha)} (a Passiva por baixo)`,
    // M3 (D3).
    peca.escudoDe === undefined ? '' : `Escudo da forma igual a ${nomeDoAtributoNaFrase(peca.escudoDe, ficha)} de quem liga`,
    peca.aoLigar === undefined ? '' : `ao ligar, ${fraseDoEfeitoDaForma(peca.aoLigar)}`,
    peca.acabaQuando === undefined ? '' : `acaba quando ${fraseDoFimDaForma(peca.acabaQuando)}`,
    // M1 (D12).
    peca.travada === true ? 'não desliga antes do fim da batalha' : '',
    // M4 (D8, D7).
    peca.aura === undefined ? '' : `acende a aura ${nomeDaAura(peca.aura)}`,
    peca.controle === undefined ? '' : `quem decide é ${peca.controle === 'mestre' ? 'o mestre' : 'o robô (ataca o mais perto)'}${peca.atacaAliados === true ? ', e pode atacar aliados' : ''}`,
  ].filter((parte) => parte !== '')
  const aoAcabar = peca.aoAcabar === undefined ? '' : ` Ao acabar, ${fraseDoEfeitoDaForma(peca.aoAcabar)}.`
  // M1 (D1): a Fadiga em % é contada com a ficha ao acabar: a frase diz a regra, sem os números.
  const fadiga = forma?.fadiga !== undefined && forma.fadigaPorcento !== undefined ? fadigaEmPorcentoNaFrase(forma.fadiga, forma.fadigaPorcento, forma.fadigaMaximos === true) : fadigaDaFormaNaFrase(forma?.fadiga, ficha)
  return `${abre}${primeiraMaiuscula(partes.join('; '))}.${aoAcabar}${fadiga}`
}

/** M1 (D1): " Quando acaba: Fadiga por 2 turnos, perde 50% de todos os atributos." */
function fadigaEmPorcentoNaFrase(fadiga: SeloDoGolpe, porcento: number, maximos: boolean): string {
  const turnos = fadiga.turnos === null ? '' : ` por ${turnosNaFrase(fadiga.turnos)}`
  return ` Quando acaba: ${fadiga.nome}${turnos}, perde ${porcento}% de todos os atributos${maximos ? ' e do máximo de HP e SP' : ''}.`
}

const QUEM_NA_FRASE_DA_FORMA: Readonly<Record<EfeitoDaForma['quem'], string>> = { inimigos: 'nos inimigos', aliados: 'nos aliados', todos: 'em todos' }

/** L10b (FRM): "Amedrontado por 2 turnos e 30 de dano nos inimigos a até 2 casas" (a área em volta de quem liga). */
function fraseDoEfeitoDaForma(efeito: EfeitoDaForma): string {
  const faz = [
    efeito.condicao === undefined ? '' : `${efeito.condicao.nome} por ${turnosNaFrase(efeito.condicao.turnos)}`,
    efeito.dano === undefined ? '' : `${efeito.dano} de dano`,
  ].filter((parte) => parte !== '')
  return `${faz.join(' e ')} ${QUEM_NA_FRASE_DA_FORMA[efeito.quem]} a até ${efeito.casas} ${efeito.casas === 1 ? 'casa' : 'casas'}`
}

/** L10b (FRM): "o Escudo da forma zerar, tomar dano de Fogo ou enquanto vida abaixo de 30% deixar de valer". */
function fraseDoFimDaForma(fim: FimDaForma): string {
  const partes = [
    fim.escudoZerou === true ? 'o Escudo da forma zerar' : '',
    ...(fim.saidas ?? []).map((saida) => (saida.tipo === 'cura' ? 'receber cura' : saida.tipo === 'agir' ? 'agir' : saida.dano === 'qualquer' ? 'tomar dano' : `tomar dano de ${NOMES_DOS_TIPOS_DE_DANO[saida.dano]}`)),
    fim.enquanto === undefined ? '' : `o «${fraseDoSoSe(fim.enquanto, 'passiva')}» deixar de valer`,
  ].filter((parte) => parte !== '')
  return partes.length < 2 ? (partes[0] ?? '') : `${partes.slice(0, -1).join(', ')} ou ${partes.at(-1) ?? ''}`
}

/**
 * " Quando acaba: Fadiga por 2 turnos (−10 de Agilidade)." (D3): o selo que a forma põe ao acabar (`pedidoDaFadiga`, o
 * mesmo de stores/batalha/formas.ts), resolvido. A forma põe sem o "se ganhar de novo" (`comSeloNovo`). Sem fadiga = nada.
 */
function fadigaDaFormaNaFrase(fadiga: SeloDoGolpe | undefined, ficha?: FichaDaPrevia): string {
  if (fadiga === undefined) return ''
  const { selo, frase } = seloResultante(pedidoDaFadiga(fadiga), ficha)
  const turnos = selo.turnos === null ? '' : ` por ${turnosNaFrase(selo.turnos)}`
  return ` Quando acaba: ${selo.nome}${turnos}${entreParenteses(oracoesDoSelo(frase(selo), false))}.`
}

/**
 * "No alvo aparece como Lento (…)": o selo que o Diminui põe, resolvido (D3). A queda já está na frase do ritmo, e o número
 * da peça vence a família da condição inteira (`seloComACondicao`), então a frase diz só o resto da condição. O acerto de
 * novo soma a queda (`seloComQuedaNoToken`), sem o "se ganhar de novo" da condição.
 */
function seloDoDiminuiNaFrase(peca: PecaDiminui, mecanica: MecanicaV1, ficha?: FichaDaPrevia): string {
  const pedido = linhaDasPecas('', { ...mecanica, pecas: [peca] }).diminui?.selo
  if (pedido === undefined) return peca.nome
  const { selo, frase } = seloResultante(pedido, ficha)
  const oracoes = oracoesDoSelo(frase({ ...selo, mods: undefined, queda: undefined }), false)
  const daCondicao = selo.semRegra === true ? condicaoDoSelo(selo.nome, ficha?.condicoes ?? SO_AS_DE_FABRICA) : null
  return `${selo.nome}${entreParenteses(oracoes)}${daCondicao === null ? '' : `, só o nome (sem a regra de ${daCondicao.nome})`}`
}

function fraseDoDiminui(peca: PecaDiminui, mecanica: MecanicaV1, ficha?: FichaDaPrevia): string {
  const unidade = peca.modo === 'porcento' ? '%' : ''
  const q = `${peca.valor}${unidade} de ${nomeDoAtributoNaFrase(atributoNoMotor(peca.atributo), ficha)}`
  const teto = peca.teto ? `, até no máximo ${peca.tetoValor}${unidade}` : ''
  const ritmo =
    peca.ritmo === 'umaVez'
      ? `perde ${q} de uma vez, por ${turnosNaFrase(peca.dura)}`
      : peca.ritmo === 'cadaTurno'
        ? `perde ${q} a cada turno, somando${teto}`
        : `começa a perder do ${peca.depoisDe + 1}º turno em diante: ${q} ${peca.depoisVezes === 'cada' ? `a cada turno, somando${teto}` : 'uma vez só'}`
  const volta = peca.volta === 'batalha' ? 'Volta ao normal no fim da batalha.' : peca.volta === 'curar' ? 'Volta ao normal quando tirarem a condição.' : peca.ritmo === 'umaVez' ? 'Depois volta ao normal.' : `Volta ao normal ${turnosNaFrase(peca.voltaEm)} depois do golpe.`
  return `Ao acertar, o alvo ${ritmo}. ${volta} No alvo aparece como ${seloDoDiminuiNaFrase(peca, mecanica, ficha)}.`
}

/** A frase de uma peça da versão 5 (exportada para o "O que acontece" do item, que usa as de atributo: pedido de 27/11/2026). */
export function fraseDaPeca(peca: PecaDaMecanica, mecanica: MecanicaV1, ficha?: FichaDaPrevia): string {
  switch (peca.tipo) {
    case 'pergunta':
      return peca.perguntas.map((pergunta) => `Antes de bater, a batalha pergunta "${pergunta.texto}"${pergunta.escolha === true ? ' (escolha de quem usa)' : ''}: ${pergunta.respostas.map((resposta) => fraseDaResposta(resposta, ficha)).join('; ')}.`).join(' ') + (peca.npc === 'primeira' ? ' Para NPC vale a primeira resposta.' : ' Para NPC, o mestre responde.')
    case 'imbuir': {
      if (peca.elementos.length === 0) return 'Imbuir sem elemento: não pergunta nada.'
      const elementos = peca.elementos.map((elemento) => `${elemento.nome} (${[`${comSinal(elemento.dano)} de dano`, elemento.condicao === undefined ? '' : condicaoNaFrase(elemento.condicao, ficha), elemento.desvantagem ? 'o alvo reage com desvantagem' : '', `${elemento.sp} SP`].filter((parte) => parte !== '').join(', ')})`)
      // Kit magnético (lacuna 14): o "Vale em" do Imbuir ("só nos golpes corpo a corpo").
      const emQue = peca.valeEm === undefined ? '' : ` (${fraseDoValeEm(peca.valeEm)})`
      // P6 (migração das habilidades): sem ligar, a pergunta vale em todo golpe do dono enquanto o cartão está na ficha.
      if (peca.sempre === true) return `Sem ligar a técnica, em todo golpe do dono (Atacar e técnicas) a batalha pergunta "Imbuir ${peca.elementos[0]?.nome.trim().toLocaleLowerCase('pt-BR') ?? ''}?": ${elementos.join('; ')}. Ou "Não", que não gasta nada.`
      return `Enquanto ligada, a cada golpe do dono${emQue} a batalha pergunta "Imbuir?": ${elementos.join('; ')}. Ou "Não", que não gasta nada.`
    }
    case 'gatilho': {
      const vezes = peca.vezes === 'umaPorBatalha' ? ' (uma vez por batalha)' : peca.vezes === 'umaPorRodada' ? ' (uma vez por rodada)' : ''
      const fica = peca.ficaCom === undefined ? '' : `, em vez de cair fica com ${peca.ficaCom} de vida`
      const pergunta = peca.pergunta ? ' Pergunta antes de disparar.' : ''
      // Kit magnético (E2): o "só em" do gatilho de golpe ("Ao acertar (só nos golpes corpo a corpo)").
      const filtro = peca.se === undefined ? '' : ` (${fraseDoValeEm(peca.se)})`
      return `Sozinha, sem gastar ação: ${QUANDO_O_GATILHO[peca.quando](peca.n, quemNaFrase(peca.deQuem))}${filtro}${vezes}${fica}, ${peca.efeitos.map((efeito) => fraseDoEfeitoDoGatilho(efeito, ficha)).join(' e ')}.${pergunta}`
    }
    case 'raca': {
      const partes = [
        peca.corta ? (peca.cortaPorcento >= PORCENTO_QUE_ANULA ? 'o dono não toma dano (corta 100%)' : `corta ${peca.cortaPorcento}% de todo dano que o dono recebe`) : '',
        peca.soma ? `soma +${peca.somaValor} no dano dos golpes ${peca.somaEm === 'fisico' ? 'físicos' : 'corpo a corpo'}` : '',
        peca.naoDesvia ? (peca.naoDesviaQuem === 'dono' ? 'o dono não pode desviar' : 'quem o dono acerta não pode desviar') : '',
      ].filter((parte) => parte !== '')
      return partes.length === 0 ? 'Passiva de raça vazia: ligue pelo menos uma das três.' : `Sempre ligada, sem botão: ${partes.join('; ')}.`
    }
    case 'transformacao':
      return fraseDaTransformacao(peca, mecanica, ficha)
    case 'status': {
      const onde = peca.quem === 'si' ? 'No dono' : peca.quem === 'aliado' ? 'Num aliado' : 'Em todos os aliados'
      // L4 (SOS 1): na passiva, os números valem enquanto ela valer (sem tempo; o "Enquanto" vai na frente).
      const naPassiva = mecanica.uso === 'passiva'
      const itens = peca.itens.map((item) => {
        const quanto = item.modo === 'fixo' ? comSinal(item.valor) : `${comSinal(item.porcento)}% da ${nomeDoAtributoNaFrase(item.de, ficha)}`
        const tempo = naPassiva ? '' : item.dura === 'turnos' ? ` por ${turnosNaFrase(item.turnos)}` : item.dura === 'batalha' ? ' até o fim da batalha' : ' para sempre (grava na ficha)'
        return `${nomeDoAtributoNaFrase(atributoNoMotor(item.atributo), ficha)} ${quanto}${tempo}`
      })
      return `${onde}, ${naPassiva ? 'sempre' : 'ao usar'}: ${itens.join('; ')}.`
    }
    case 'diminui':
      return fraseDoDiminui(peca, mecanica, ficha)
    case 'marca': {
      // Pedido de 27/11/2026: "paga e testa", "paga ou testa", só um dos dois (`pedidoDaMarca`).
      const pede = textoDoPedidoDaMarca(pedidoDaMarca(peca.paga, peca.teste, peca.como), `paga ${peca.paga} SP`, `testa ${nomeDoAtributoNaFrase(peca.teste, ficha)}`)
      const abre = peca.quando === 'aoAcertar' ? 'Ao acertar' : peca.quando === 'tiro' ? 'Ao acertar à distância' : `Ao acertar, a batalha pergunta "Marcar?"${pede === '' ? '' : ` (${pede})`} e`
      // Kit magnético (lacuna 6) e condições personalizáveis (D3): o x1, a vantagem, o "só em" e o que a marca herda, do selo dela.
      // Migração das habilidades (M1): a CD do teste da passiva (a batalha rola contra ela).
      const cd = peca.cd === undefined ? '' : ` O teste de ${nomeDoAtributoNaFrase(peca.teste, ficha)} para marcar é contra CD ${peca.cd}.`
      return `${abre} ${fraseDaMarca(marcaDaPecaNaFrase(peca), ficha)}.${cd}`
    }
    case 'invocacao':
      return fraseDaInvocacao(peca, ficha)
    case 'devolve': {
      const soma = peca.soma === '' ? '' : ` + ${nomeDoAtributoNaFrase(peca.soma, ficha)}`
      // P10 (migração das habilidades): o rebate (a saída Contra), com o "perto" do golpe Overload em outro alvo.
      if (peca.doQueChega !== undefined) {
        const { perto } = peca.doQueChega
        const area = perto === undefined ? '' : perto.tipo === 'frente' ? `no quadrado ${perto.lado}×${perto.lado} à frente de quem reage` : `a até ${perto.casas} casas de quem reage`
        const pertoNaFrase = area === '' ? '' : ` Também quando um golpe Overload cai em alguém ${area}: o "sim" anula o golpe nele e rebate.`
        return `Na reação (Contra), rebate: quem reage não toma o golpe, e o dano que chegou${soma} volta em quem bateu.${pertoNaFrase}`
      }
      // L3: a peça nova diz a volta inteira (a mesma frase do botão da caixa REAÇÃO), com "quem reage escolhe" na frente.
      if (devolveCombinavel(peca)) {
        const volta = textoDaVolta({ divididoPor: peca.divide, de: peca.de ?? 'tomou', quando: peca.quando ?? 'sempre', revida: peca.revida === true, ...(peca.porcento === undefined ? {} : { porcento: peca.porcento }), ...(soma === '' ? {} : { soma: nomeDoAtributoNaFrase(peca.soma, ficha) }) })
        return `${peca.escolha ? 'Na reação, quem reage escolhe: só defender, ou defender e' : 'Na reação, defende e'} ${volta} em quem bateu${peca.revida === true ? ' (ele reage ao golpe)' : ''}.`
      }
      return `${peca.escolha ? 'Na reação, o jogador escolhe: defender o golpe ou devolver' : 'Na reação, defende e devolve'} o dano recebido ÷ ${peca.divide}${soma} em quem bateu.`
    }
    // Kit magnético (D8): os valores que as fórmulas, o alcance e a área leem pelo nome.
    case 'valor':
      return `Valores da ficha: ${peca.valores.map((valor) => `${valor.nome} ${valor.n}`).join(', ')} (as fórmulas, o alcance e a área das técnicas leem pelo nome).`
    // Kit magnético (E3): "Enquanto Carga Magnética 1 ou mais: vantagem nos testes contra deslocamento, desarme e derrubar."
    case 'resiste': {
      const contra = listaComE(peca.contra)
      const como = peca.como === 'imune' ? `imune aos testes contra ${contra} (passa sem rolar)` : `vantagem nos testes contra ${contra}`
      const sempre = peca.testaSempre === undefined ? '' : `; até o deslocamento sem teste pede um: ${nomeDoAtributoNaFrase(peca.testaSempre.atributo, ficha)} contra CD ${peca.testaSempre.cd}`
      const frase = `${como}${sempre}.`
      return peca.enquanto === undefined ? `${frase.charAt(0).toLocaleUpperCase('pt-BR')}${frase.slice(1)}` : `Enquanto ${peca.enquanto.acumulador.nome} ${peca.enquanto.nivel} ou mais: ${frase}`
    }
    case 'seloPelasRespostas':
      return fraseDoSeloPelasRespostas(peca, ficha)
    case 'ligada':
      return fraseDaLigada(peca, ficha)
    case 'reageComoSempre':
      return fraseDoReageComoSempre(peca.sugerida)
  }
}

/** M3 (migração das habilidades): o nome de cada saída da caixa REAÇÃO, na frase do Reage como sempre. */
const SAIDA_NA_FRASE: Readonly<Record<SaidaDaTecnica, string>> = { rolar: 'rolar o d20', esquiva: 'esquivar', metade: 'defender (metade)', contra: 'contra-atacar', cheio: 'tomar cheio' }

/** M3: "Reage como sempre: no lugar da reação, as saídas de sempre (...), pagando o custo e a recarga; já vem marcada: esquivar." */
function fraseDoReageComoSempre(sugerida: SaidaDaTecnica | undefined): string {
  const marcada = sugerida === undefined ? ' Nenhuma vem marcada: quem reage escolhe.' : ` Já vem marcada: ${SAIDA_NA_FRASE[sugerida]}.`
  return `Reage como sempre: no lugar da reação, dá as saídas de sempre (${SAIDAS_DA_TECNICA.map((saida) => SAIDA_NA_FRASE[saida]).join(', ')}), pagando o custo e a recarga; o efeito não roda na reação.${marcada}`
}

/** M2 (migração das habilidades): "Liga à mão: o dono ativa em qualquer rodada (lembra a partir da rodada 2); o selo fica até desligar. ..." */
function fraseDaLigada(peca: PecaLigada, ficha?: FichaDaPrevia): string {
  const comSinal = (valor: number): string => `${valor > 0 ? '+' : ''}${valor}`
  const mods = (lista: readonly ModDaForma[]): string => lista.map((mod) => `${mod.atributo === 'reacao' ? 'dado de reação' : nomeDoAtributoNaFrase(atributoNoMotor(mod.atributo), ficha)} ${comSinal(mod.valor)}`).join(', ')
  const { lembra } = peca
  const quando = lembra === undefined ? '' : lembra.quando === 'rodada' ? ` (lembra a partir da rodada ${lembra.n})` : ` (lembra com a vida abaixo de ${lembra.n}%)`
  const frases = [`Liga à mão: o dono ativa em qualquer rodada${quando}; o selo fica até desligar.`]
  const vez = peca.aCadaVez
  if (vez !== undefined) {
    const partes = [vez.hp === 0 ? '' : `${comSinal(vez.hp)} de HP`, vez.sp === 0 ? '' : `${comSinal(vez.sp)} de SP`, vez.mods.length === 0 ? '' : `${mods(vez.mods)} somando no mesmo selo, sem fim`]
    frases.push(`A cada começo da vez, enquanto ligada: ${partes.filter((parte) => parte !== '').join('; ')}.`)
  }
  const opcoes = peca.opcoes ?? []
  if (opcoes.length > 0) frases.push(`No Ativar, escolhe a principal ou ${opcoes.map((opcao) => `${opcao.nome} (o selo com ${mods(opcao.mods)})`).join(' ou ')}.`)
  return frases.join(' ')
}

/** P5 (migração das habilidades): "Ao usar, a batalha pergunta quantos turnos (de 1 a 9) e qual atributo ganha (...)". */
function fraseDoSeloPelasRespostas(peca: PecaSeloPelasRespostas, ficha?: FichaDaPrevia): string {
  const { atributo, reforcaOAtacar: reforco } = peca
  const qual = atributo === undefined ? '' : ` e qual atributo ganha (${atributo.opcoes.map((id) => nomeDoAtributoNaFrase(atributoNoMotor(id), ficha)).join(', ')}), que soma ${atributo.formula}`
  const onde = peca.soNosAliados === true ? ' só nos aliados marcados (o dano vai só nos outros)' : ' no alvo'
  const pergunta = `Ao usar, a batalha pergunta quantos turnos (de ${peca.turnos.minimo} a ${peca.turnos.maximo})${qual}: ${peca.nome} (${peca.natureza === 'buff' ? 'positiva' : 'negativa'})${onde}.`
  if (reforco === undefined) return pergunta
  const golpes = reforco.golpes === 1 ? 'ganha' : `vira ${reforco.golpes} golpes, cada um com`
  return `${pergunta} Enquanto ${peca.nome} estiver num aliado, o Atacar do dono ${golpes} + ${reforco.formula} de dano e ${condicaoNaFrase(reforco.condicao, ficha)} no acerto.`
}

/** Versão 5 (PLANO.md decisão 2): as frases das peças novas, na ordem do cartão (o cartão se escreve sozinho). */
export function frasesDasPecas(mecanica: MecanicaV1, ficha?: FichaDaPrevia): string[] {
  return (mecanica.pecas ?? []).map((peca) => {
    const frase = fraseDaPeca(peca, mecanica, ficha)
    // L4 (SOS 1): "Enquanto vida abaixo de 30%: no dono, sempre: Força +20."
    if (!levaEnquanto(peca) || peca.soSe === undefined) return frase
    const enquanto = fraseDoSoSe(peca.soSe, 'passiva')
    return `${enquanto.charAt(0).toLocaleUpperCase('pt-BR')}${enquanto.slice(1)}: ${frase.charAt(0).toLocaleLowerCase('pt-BR')}${frase.slice(1)}`
  })
}

/** O resumo inteiro, na ordem dos blocos do editor. */
export function resumoDaMecanica(mecanica: MecanicaV1, ficha?: FichaDaPrevia): string[] {
  const limite = fraseDoLimite(mecanica)
  // Versão 5 (D6): a passiva não tem alvo, dano nem teste da vez.
  const daVez = mecanica.uso !== 'reacao' && mecanica.uso !== 'passiva'
  // Fase 5: "Só vale em quem tem Redoma" (`alvo.exigeSelo`) e o item da mochila.
  const exige = fraseDoQueOAlvoPrecisa(mecanica.alvo)
  const item = mecanica.custoEmItem
  const doItem = item === undefined ? [] : [`Cada uso gasta ${item.quantos} ${item.nome} da mochila.`]
  // A ajuda não diz "como acerta": pega sempre (`ehAjudaNaFrase`).
  const alvoETeste = ehAjudaNaFrase(mecanica) ? `${fraseDoAlvo(mecanica)}${exige}` : `${fraseDoAlvo(mecanica)}${exige} ${fraseDoTeste(mecanica, ficha)}`
  // Fase 4: só no lugar da reação, a ação, o alvo e o dano da vez não valem; o custo vale nos dois usos.
  return [
    daVez ? fraseDoCustoEDaAcao(mecanica, ficha) : fraseDoCusto(mecanica, ficha),
    ...frasesDosOutrosCustos(mecanica, ficha),
    ...doItem,
    ...(daVez ? [alvoETeste, ...frasesDoDano(mecanica, ficha), ...frasesDoGolpe(mecanica, ficha)] : []),
    ...frasesDaReacao(mecanica, ficha),
    ...mecanica.efeitos.filter((efeito) => daVez || (efeito.tipo === 'selo' && efeito.em === 'atacante')).map((efeito) => fraseDoEfeito(efeito, mecanica, ficha)),
    ...frasesDasPecas(mecanica, ficha),
    ...frasesDoSeloDaPassivaEDaEvolucao(mecanica),
    ...(limite === null ? [] : [limite]),
  ]
}

/** P11 e P12 (migração das habilidades): o selo da passiva que reforça o dono e o que a Evolução pede e faz. */
function frasesDoSeloDaPassivaEDaEvolucao(mecanica: MecanicaV1): string[] {
  const frases: string[] = []
  for (const efeito of mecanica.efeitos) {
    if (efeito.tipo === 'selo' && efeito.danoDoDonoContra !== undefined) frases.push(`Com o selo ${efeito.nome} (posto na opção principal), todo golpe do dono em quem o tem soma +${efeito.danoDoDonoContra} de dano.`)
  }
  if (mecanica.evolucao?.pedeOSeloDe !== undefined) frases.push('Para evoluir, o selo da passiva pedida tem de estar em alguém (posto pelo dono, na opção principal).')
  if (mecanica.evolucao?.voltaDepoisDoOverload === true) frases.push('Depois da evoluída (Overload) usada, esta volta, sem evoluir de novo.')
  return frases
}

/** Fase 4: o que a técnica faz no lugar da reação, em frases (o golpe que chega, o que volta, a cura). */
export function frasesDaReacao(mecanica: MecanicaV1, ficha?: FichaDaPrevia): string[] {
  const { reacao } = mecanica
  if (reacao === undefined) return []
  const { defesa } = reacao
  const quando = mecanica.uso === 'ativaOuReacao' ? 'Também no lugar da reação, antes do d20' : 'No lugar da reação, antes do d20 (não gasta a ação da vez)'
  const faz =
    defesa.tipo === 'anula'
      ? 'anula o golpe'
      : defesa.tipo === 'fica'
        ? `toma só ${defesa.porcento}% do dano`
        : defesa.tipo === 'rola'
          ? `rola d20 + o maior modificador entre ${defesa.atributos.map((id) => ficha?.sistema.atributos.find((atributo) => atributo.id === id)?.nome ?? id).join(', ')}; ${defesa.anulaCom} ou mais anula, abaixo toma inteiro`
          : 'toma o golpe inteiro'
  const frases = [`${quando}: ${faz}.`]
  if (reacao.devolve !== undefined) frases.push(reacao.devolve.divididoPor === 1 ? 'Devolve o dano que ficou em quem atacou, sem reação dele.' : `Devolve o dano que ficou, dividido por ${reacao.devolve.divididoPor}, em quem atacou, sem reação dele.`)
  if (reacao.curaDoQueChegava !== undefined) frases.push(`${reacao.curaDoQueChegava}% do dano que chegava vira vida.`)
  const contra = reacao.valeContra ?? []
  frases.push(contra.length === 0 ? 'Vale contra golpe comum (não contra Overload nem Surpresa).' : `Vale também contra ${contra.map((tipo) => (tipo === 'overload' ? 'Overload' : 'Surpresa')).join(' e ')}.`)
  if (reacao.soOMestre === true) frases.push('Só o mestre usa (o jogador pede a ele).')
  return frases
}
