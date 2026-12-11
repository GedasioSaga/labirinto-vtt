import type { CondicaoPropria } from '../../../types/map'
import type { SeloDoGolpe } from '../combate'
import { cdDaExpressao, cdPedeOAlvo } from '../disputa'
import { lerDano } from '../formula'
import { ADJETIVO_DO_TIPO, fraseDoEmpurrao, NOME_DO_TIPO } from './golpe'
import { formulaDoNumero, mantidaParaNaMecanica, seloDaPeca } from './leitura'
import { type CategoriaDoTeste, levaEnquanto } from './pecas'
import { fraseDoSoSe } from '../requisitos/soSe'
import { type AlvoDaMecanica, type ArmadilhaDaZona, type CdDoTeste, type Custo, type DrenoNoFimDaVez, type DuracaoDoSelo, type Efeito, type GolpeDaMecanica, type LadoDoEfeito, type MecanicaV1, type MoverDaMecanica, type NumeroDaCd, type PegaDaZonaDaMecanica, type QuemOAlvoPega, type QuemRolaNoTeste, TESTE_DO_TIPO_DE_PARTIDA, type TesteNoAcerto, type TipoComRegra, type TipoDoGolpe, type ZonaDaMecanica } from './modelo'
import { ACAO, comSinal, type FichaDaPrevia, formulaNaFrase, fraseDoQueOAlvoPrecisa, nomeDoAtributoNaFrase, numeroComVirgula, numeroDaPeca, numeroSimples, RECURSO } from './doResumo/numerosNaFrase'
import { condicaoEnquantoDentro, condicaoNaFrase, entreParenteses, FORMULA_COMO_NUMERO_PROPRIO, fraseDoPerfurante, oracoesDoSelo, regraDoTipoEmFrase, seloResultante, SO_AS_DE_FABRICA } from './doResumo/frasesDaCondicao'
import { fraseDaPeca } from './doResumo/frasesDasPecas'

/**
 * O RESUMO EM FRASES da técnica montada (construtor de mecânicas, fatia C2;
 * seção 3 do plano): o que o mestre lê embaixo do editor e o que o jogador vê
 * no cartão, sem jargão ("Custa 30 SP e gasta a Ação Simples. Acerta 1
 * inimigo, que reage normal."). As frases saem das MESMAS peças que o motor
 * executa: nada aqui decide regra, só descreve.
 *
 * Puro: sem store, sem rede.
 *
 * Arrumação (Fase 3): os números na frase, a frase da condição, a da invocação e as das peças da
 * versão 5 moram em `doResumo/`. Este arquivo reexporta o que exportava (os chamadores não mudam).
 */

export { numeroComVirgula, formulaNaFrase, fraseDoQueOAlvoPrecisa } from './doResumo/numerosNaFrase'
export type { FichaDaPrevia } from './doResumo/numerosNaFrase'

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

export { fraseDaPeca } from './doResumo/frasesDasPecas'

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
