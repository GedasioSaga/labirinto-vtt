/**
 * Os textos do golpe no registro: a rolagem, a saída de cada alvo, a reação com técnica e a linha do
 * golpe inteiro. Saíram de `golpe.ts` no corte da Fase 3; a fachada reexporta tudo, então importe de
 * lá, como sempre.
 *
 * Texto do registro (seção 3.6): nunca HP, SP nem custo.
 */

import { type VantagemNaRolagem, type RolagemDaReacao, type SaidaDaReacao, type AlvoDoGolpe, type GolpeDaBatalha, type TrechoDaFicha, PERFURACAO_MAX } from '../combate'
import type { TextosDaLinha } from '../doRegistro/tipos'
import { linhaComOGasto, textoDaSobra } from '../itemNaBatalha'
import { listaComE } from '../mecanica/doResumo/numerosNaFrase'
import { MULTIPLICADOR_DA_MARCA } from '../marca'
import { porcentagemQuePerfura } from '../reacao'

function comSinal(numero: number): string {
  return numero < 0 ? String(numero) : `+${numero}`
}

/** "d20 7+2 = 9"; S4, com 2 d20: "d20 15 (vantagem: 15 e 7)+2 = 17". */
export function textoDaRolagem(d20: number, modificador: number, total: number, vantagem?: VantagemNaRolagem): string {
  const dados = vantagem === undefined ? '' : ` (${vantagem.modo}: ${d20} e ${vantagem.outro})`
  return `d20 ${d20}${dados}${comSinal(modificador)} = ${total}`
}

/** O texto da rolagem guardada no alvo; F2 (revisão da fatia E), o Marcado: "d20 13+2 = 15 · esquiva com desvantagem: 4+2 = 6". */
function textoDaRolagemDoAlvo(rolagem: RolagemDaReacao): string {
  const texto = textoDaRolagem(rolagem.d20, rolagem.modificador, rolagem.total, rolagem.vantagem)
  const esquiva = rolagem.d20DaEsquiva
  return esquiva === undefined ? texto : `${texto} · esquiva com desvantagem: ${esquiva}${comSinal(rolagem.modificador)} = ${esquiva + rolagem.modificador}`
}

/** Golpe sem dano (Buff, Debuff de suporte): o que aconteceu, sem o "recebeu 0". */
const SAIDA_SEM_DANO: Readonly<Record<SaidaDaReacao, string>> = {
  critico: 'crítico',
  cheio: 'acertou',
  metade: 'defendeu, mas acertou',
  esquiva: 'esquivou',
  contra: 'contra-atacou',
  naoReagiu: 'não reagiu',
  passou: 'passou',
  semReacao: 'sem reação',
}

/** `dano` null = golpe sem dano. */
function textoDaSaida(saida: SaidaDaReacao, dano: number | null): string {
  if (dano === null) return SAIDA_SEM_DANO[saida]
  switch (saida) {
    case 'critico':
      return `crítico, recebeu ${dano}`
    case 'cheio':
      return `recebeu ${dano}`
    case 'metade':
      return `defendeu, recebeu ${dano}`
    case 'esquiva':
      return 'esquivou'
    case 'contra':
      return 'contra-atacou'
    case 'naoReagiu':
      return `não reagiu, recebeu ${dano}`
    case 'passou':
      return `passou (tomou ${dano})`
    case 'semReacao':
      return `${dano} sem reação`
  }
}

/** "com Passo de Valsa", "com Passo de Valsa (à mão)": a técnica da reação, quando houve. */
function comATecnica(alvo: AlvoDoGolpe): string {
  if (alvo.tecnica === undefined) return ''
  return ` com ${alvo.tecnica.nome}${alvo.tecnica.aMao === true ? ' (à mão)' : ''}`
}

/**
 * O que aconteceu com um alvo: esperando, rolou, resolveu. Com técnica de
 * reação: "esquivou com Passo de Valsa"; rolando com ela, "d20 12+3 = 15 com
 * Giro da Lança".
 */
function textoDoAlvo(alvo: AlvoDoGolpe): string {
  const pedacos: string[] = []
  if (alvo.rolagem !== undefined) pedacos.push(`${textoDaRolagemDoAlvo(alvo.rolagem)}${comATecnica(alvo)}`)
  if (alvo.semDano === true) pedacos.push('passou sem dano')
  else if (alvo.saida !== undefined && alvo.danoFinal !== undefined) pedacos.push(`${textoDaSaida(alvo.saida, alvo.dano === null ? null : alvo.danoFinal)}${alvo.marcado === true ? ` (marca ×${alvo.marcaVezes ?? MULTIPLICADOR_DA_MARCA})` : ''}${alvo.reducao === undefined ? '' : ` (${alvo.reducaoDe ?? 'forma'} ${alvo.reducao < 0 ? `+${-alvo.reducao}` : `−${alvo.reducao}`}%)`}${alvo.rolagem === undefined ? comATecnica(alvo) : ''}`)
  else if (alvo.rolagem === undefined) pedacos.push('esperando reação')
  if (alvo.disputa !== undefined) pedacos.push(alvo.disputa)
  if (alvo.nota !== undefined) pedacos.push(alvo.nota)
  return pedacos.join(' · ')
}

/**
 * A linha da reação com técnica (tipos de habilidade F1): "Vincent reage com
 * Passo de Valsa: esquivou"; trocada na hora, "(à mão)"; rolando com ela,
 * "Vincent reage com Giro da Lança: d20 12+3 = 15". Nunca custo nem SP.
 */
export function textoDaReacaoComTecnica(alvo: AlvoDoGolpe, nomeDoToken: (tokenId: string) => string): string {
  const tecnica = alvo.tecnica
  const comeco = `${nomeDoToken(alvo.tokenId)} reage com ${tecnica?.nome ?? 'técnica'}${tecnica?.aMao === true ? ' (à mão)' : ''}`
  if (alvo.rolagem !== undefined) return `${comeco}: ${textoDaRolagemDoAlvo(alvo.rolagem)}`
  if (alvo.saida !== undefined && alvo.danoFinal !== undefined) return `${comeco}: ${textoDaSaida(alvo.saida, alvo.dano === null ? null : alvo.danoFinal)}`
  return comeco
}

/** Tipos de habilidade F4: "Medicina (Cirugia)", "CAÇA AS BRUXAS! (evoluída)"; sem escolha nem evolução, só o nome. */
function nomeComEscolha(golpe: GolpeDaBatalha): string {
  const marcas = [golpe.evoluida === true ? 'evoluída' : null, golpe.variante ?? null].filter((marca): marca is string => marca !== null)
  return marcas.length === 0 ? golpe.nome : `${golpe.nome} (${marcas.join(', ')})`
}

/** "perfurante" (tudo direto no HP), "perfurante 30%" (parcial) ou nada. */
function marcaDoPerfurante(golpe: GolpeDaBatalha): string | null {
  const porcentagem = porcentagemQuePerfura(golpe.perfurante, golpe.perfuracao)
  if (porcentagem === 0) return null
  return porcentagem < PERFURACAO_MAX ? `perfurante ${porcentagem}%` : 'perfurante'
}

/**
 * A linha do golpe, refeita a cada alvo resolvido:
 * "Lia usa Rajada de Penas em Ilo: 260 · d20 7+2 = 9 · recebeu 260";
 * "Lia usa Rajada em Ilo e Teo: Ilo d20 15+0 = 15 · esquivou · Teo esperando reação";
 * com bala: "Lia atira com Rosa Fúnebre (Bala de Prata) em Ilo: 195 · recebeu 195 · efeito: sangra".
 */
/** `depois` = o que a linha diz a mais (quem saiu do mapa); o gasto do item vem depois dele, no fim (`linhaComOGasto`). */
export function textoDoGolpe(golpe: GolpeDaBatalha, nomeDoToken: (tokenId: string) => string, depois = ''): string {
  const linha = textoDoGolpeSemBala(golpe, nomeDoToken)
  const efeito = golpe.bala?.efeito
  // REQUISITOS C: "gastou Polaridade 2", "(declarou: ...)", "(o mestre forçou: ...)".
  const nota = golpe.notaDosRequisitos === undefined || golpe.notaDosRequisitos === '' ? '' : ` ${golpe.notaDosRequisitos}`
  const corpo = `${efeito === undefined ? linha : `${linha} · efeito: ${efeito}`}${nota}${depois}`
  return golpe.sobraDoItem === undefined ? corpo : linhaComOGasto(corpo, textoDaSobra(golpe.sobraDoItem))
}

/** B34: o texto com a versão pública de cada trecho; o que some leva junto o "; " ou o espaço que o prendia aos outros. */
export function comOsTrechosPublicos(texto: string, trechos: readonly TrechoDaFicha[]): string {
  return trechos.reduce((atual, { trecho, publico }) => {
    const somem = publico === '' ? [`; ${trecho}`, `${trecho}; `, ` ${trecho}`, `${trecho} `] : []
    const semSobra = somem.reduce((resto, sobra) => resto.split(sobra).join(''), atual)
    return semSobra.split(trecho).join(publico)
  }, texto)
}

/** De quem são os trechos, cada ficha uma vez. */
function donosDosTrechos(trechos: readonly TrechoDaFicha[]): string[] {
  return [...new Set(trechos.map((trecho) => trecho.de))]
}

/** B34: os textos de uma linha que não é a do golpe (a zona, a reação com técnica). Sem trecho: um texto só. */
export function textosComOsTrechos(texto: string, trechos: readonly TrechoDaFicha[]): TextosDaLinha {
  return trechos.length === 0 ? { texto } : { texto, publico: { texto: comOsTrechosPublicos(texto, trechos), segredoDe: donosDosTrechos(trechos) } }
}

function alvoNaVersaoPublica(alvo: AlvoDoGolpe): AlvoDoGolpe {
  const { segredos, disputa, reducaoDe, ...resto } = alvo
  if (segredos === undefined) return alvo
  const daDisputa = comOsTrechosPublicos(disputa ?? '', segredos)
  return { ...resto, ...(daDisputa === '' ? {} : { disputa: daDisputa }), ...(reducaoDe === undefined ? {} : { reducaoDe: comOsTrechosPublicos(reducaoDe, segredos) }) }
}

/** As fichas em que alguém bateu neste golpe, cada uma uma vez. */
export function fichasBatidas({ alvos }: GolpeDaBatalha): string[] {
  return [...new Set(alvos.flatMap(({ choques = [] }) => choques.map(({ tokenId }) => tokenId)))]
}

function semOsChoques({ choques = [], disputa, ...resto }: AlvoDoGolpe): AlvoDoGolpe {
  const semEles = comOsTrechosPublicos(disputa ?? '', choques.map(({ trecho }) => ({ trecho, publico: '', de: '' })))
  return { ...resto, ...(semEles === '' ? {} : { disputa: semEles }) }
}

/**
 * B34: a linha do golpe e, quando um alvo ou a nota têm trecho da ficha, a versão de quem não a lê; quando alguém bateu numa ficha, também
 * a de quem não a vê (`semVista`, com `semAsBatidas` no lugar de `depois`). A troca vem antes do teto do registro.
 */
export function textosDoGolpe(golpe: GolpeDaBatalha, nomeDoToken: (tokenId: string) => string, depois = '', semAsBatidas = depois): TextosDaLinha {
  const linha = textosPelaLeitura(golpe, nomeDoToken, depois)
  const batidas = fichasBatidas(golpe)
  if (batidas.length === 0) return linha
  const { texto, publico } = textosPelaLeitura({ ...golpe, alvos: golpe.alvos.map(semOsChoques) }, nomeDoToken, semAsBatidas)
  return { ...linha, semVista: { tokenIds: batidas, texto, ...(publico === undefined ? {} : { publico: publico.texto }) } }
}

function textosPelaLeitura(golpe: GolpeDaBatalha, nomeDoToken: (tokenId: string) => string, depois: string): TextosDaLinha {
  const texto = textoDoGolpe(golpe, nomeDoToken, depois)
  const daNota = golpe.segredosDaNota ?? []
  const segredoDe = donosDosTrechos([...golpe.alvos.flatMap((alvo) => alvo.segredos ?? []), ...daNota])
  if (segredoDe.length === 0) return { texto }
  const semOsNomes: GolpeDaBatalha = { ...golpe, alvos: golpe.alvos.map(alvoNaVersaoPublica) }
  if (golpe.notaDosRequisitos !== undefined) semOsNomes.notaDosRequisitos = comOsTrechosPublicos(golpe.notaDosRequisitos, daNota)
  return { texto, publico: { texto: textoDoGolpe(semOsNomes, nomeDoToken, depois), segredoDe } }
}

function textoDoGolpeSemBala(golpe: GolpeDaBatalha, nomeDoToken: (tokenId: string) => string): string {
  const marcas = [
    golpe.surpresa ? 'Surpresa' : null,
    golpe.overload ? 'Overload' : null,
    marcaDoPerfurante(golpe),
    golpe.contraDe !== undefined ? 'contra-ataque' : null,
    // Fase C do alcance: o mestre lê depois que o golpe saiu confirmado fora das casas acesas.
    golpe.foraDoAlcance === true ? 'fora do alcance' : null,
    // B34: quem estava marcado e o golpe de área não pegou.
    golpe.foraDaArea === undefined ? null : `fora da área: ${listaComE(golpe.foraDaArea.map(nomeDoToken))}`,
  ].filter((marca): marca is string => marca !== null)
  const nomes = golpe.alvos.map((alvo) => nomeDoToken(alvo.tokenId))
  const emQuem = nomes.length === 0 ? '' : ` em ${listaComE(nomes)}`
  const acao = golpe.bala === undefined ? `usa ${nomeComEscolha(golpe)}` : `atira com ${golpe.nome} (${golpe.bala.nome})`
  const comeco = `${nomeDoToken(golpe.atacanteTokenId)} ${acao}${emQuem}${marcas.length > 0 ? ` (${marcas.join(', ')})` : ''}`
  const [unico] = golpe.alvos
  if (golpe.alvos.length === 1 && unico !== undefined) {
    const detalhe = textoDoAlvo(unico)
    // "sem reação" já diz o número; nos outros o dano que chega vem antes.
    return unico.dano === null || unico.saida === 'semReacao' ? `${comeco}: ${detalhe}` : `${comeco}: ${unico.dano} · ${detalhe}`
  }
  if (golpe.alvos.length === 0) return comeco
  return `${comeco}: ${golpe.alvos.map((alvo) => `${nomeDoToken(alvo.tokenId)} ${textoDoAlvo(alvo)}`).join(' · ')}`
}
