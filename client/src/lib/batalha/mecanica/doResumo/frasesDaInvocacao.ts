import { nomeDoAtributoDaPeca, type NumeroDaInvocacao, type PecaInvocacao } from '../pecas'
import { type FichaDaPrevia, numeroDaPeca } from './numerosNaFrase'

/** As frases da peça Invocação: o número, o ultra, o molde e como o invocado age. */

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
export function fraseDaInvocacao(peca: PecaInvocacao, ficha?: FichaDaPrevia): string {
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

/** "não reage", "desvia sozinho com d20 + 5" ou, com molde e atributo (G1), "... d20 + o modificador de Agilidade do molde". */
function fraseDoDesvio(peca: PecaInvocacao): string {
  const { reage } = peca
  if (reage === undefined) return 'não reage'
  if (reage.atributo !== undefined && peca.molde !== undefined) return `desvia sozinho com d20 + o modificador de ${nomeDoAtributoDaPeca(reage.atributo)} da ficha do molde`
  return `desvia sozinho com d20 ${reage.mod < 0 ? '−' : '+'} ${Math.abs(reage.mod)}`
}
