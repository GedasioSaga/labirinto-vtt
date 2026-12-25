import type { FonteNoPreludio, MapData, Pin } from '../../types/map'
import type { FalaDoPino } from '../../types/cenarioEFalas'
import { QUEM_DIZ_MAX } from '../falasDoPino'
import { nomeDaFonte, TEXTO_INDISPONIVEL } from '../fonteNoPreludio'
import { donoDoNome, LUGAR_INTEIRO } from '../../regras/reveladoNoPino'
import { comOTituloDeAgora } from '../../regras/tituloCopiado'
import { PIN_NOME_MAX_LENGTH } from '../pins'
import { textoDoLugar } from './doVerbeteParaOMapa'
import { podeIrAoJogador, textoDaSecaoParaOMapa } from './pacoteDoJogador'
import type { Verbete } from './tipos'

/**
 * O PINO LIGADO A UM VERBETE (P3 do estudo de 15/11): de onde sai o texto que
 * o jogador lê. O texto mora no Prelúdio; a janela do mapa guarda no pino
 * (`description`) a cópia em dia, já limpa. Dela, à jogadora só vai o que foi
 * revelado a ela (`regras/reveladoNoPino.ts`). Puro: quem chama decide quando.
 *
 * - Seção comum: o texto dela pelo limpador do pacote do jogador
 *   (`textoDaSecaoParaOMapa`).
 * - Seção de segredo, seção com chave desconhecida, ou verbete que nunca vai
 *   ao jogador (a sessão, o formato mais novo): "Texto indisponível." — o
 *   segredo nunca sai do PC, nem a cópia velha que ele tinha antes de virar segredo.
 * - Verbete ou seção apagados: o pino fica com a cópia de reserva, e a ficha
 *   do pino avisa o mestre ("a fonte sumiu").
 * - Entrada do "?" ligada (P5): as mesmas regras, no `texto` da entrada; e o
 *   "quem diz" segue o nome do Personagem escolhido (`quemVerbeteId`).
 * - O nome do pino, enquanto for o do verbete, segue o título de agora: quem
 *   trocou "O Traidor" antes de revelar não o entrega (`regras/tituloCopiado.ts`).
 */

export type SituacaoDaFonte =
  | { readonly t: 'ok'; readonly texto: string; readonly verbete: string; readonly secao: string }
  | { readonly t: 'segredo'; readonly verbete: string; readonly secao: string }
  | { readonly t: 'sumiu'; readonly o: 'verbete' | 'secao' }

export function situacaoDaFonte(fonte: Pick<FonteNoPreludio, 'verbeteId' | 'formaId' | 'secaoId'>, verbetes: ReadonlyMap<string, Verbete>): SituacaoDaFonte {
  const verbete = verbetes.get(fonte.verbeteId)
  if (verbete === undefined) return { t: 'sumiu', o: 'verbete' }
  const forma = verbete.formas.find((uma) => uma.id === fonte.formaId)
  // O "!" do lugar inteiro (24/12/2026): o resumo da forma, como nasceu (`textoDoLugar`).
  if (fonte.secaoId === LUGAR_INTEIRO && forma !== undefined) {
    const nome = nomeDaFonte(verbete.titulo)
    return podeIrAoJogador(verbete) ? { t: 'ok', texto: textoDoLugar(verbete, forma, verbetes), verbete: nome, secao: '' } : { t: 'segredo', verbete: nome, secao: '' }
  }
  const secao = forma?.secoes.find((uma) => uma.id === fonte.secaoId)
  if (secao === undefined) return { t: 'sumiu', o: 'secao' }
  const nomes = { verbete: nomeDaFonte(verbete.titulo), secao: nomeDaFonte(secao.titulo) }
  if (secao.segredo || secao.extras !== undefined || !podeIrAoJogador(verbete)) return { t: 'segredo', ...nomes }
  return { t: 'ok', texto: textoDaSecaoParaOMapa(secao.texto, verbetes), ...nomes }
}

/** O que o jogador lê, pela situação; `null` = fica a cópia de reserva. */
export function textoParaOJogador(situacao: SituacaoDaFonte): string | null {
  if (situacao.t === 'ok') return situacao.texto
  return situacao.t === 'segredo' ? TEXTO_INDISPONIVEL : null
}

/**
 * A fonte com as cópias de nome em dia. No pino de antes de 24/12/2026, o texto
 * que sai (`antes`) fica guardado: é o que as jogadoras liam, e a cópia de agora
 * pode dizer o que elas nunca leram.
 */
function fonteEmDia(fonte: FonteNoPreludio, nomes: { readonly verbete: string; readonly secao: string }, antes: string, agora: string): FonteNoPreludio {
  const guarda = fonte.soRevelado !== true && fonte.textoDeAntes === undefined && antes !== agora
  const trocouOTitulo = fonte.soRevelado !== true && fonte.verbeteDeAntes === undefined && fonte.verbete !== nomes.verbete
  return { ...fonte, verbete: nomes.verbete, secao: nomes.secao, ...(guarda ? { textoDeAntes: antes } : {}), ...(trocouOTitulo ? { verbeteDeAntes: fonte.verbete } : {}) }
}

/** O pino com o texto e as cópias de nome em dia; o MESMO pino quando nada muda (ou quando não é ligado). */
export function pinoEmDia(pin: Pin, verbetes: ReadonlyMap<string, Verbete>): Pin {
  const novo = falasDoPinoEmDia(pinoComFonteEmDia(pin, verbetes), verbetes)
  // De quem é o nome, pelas cópias de ANTES: as do pino novo já dizem o título de agora.
  const dono = donoDoNome(pin)
  const verbete = dono === null ? undefined : verbetes.get(dono.verbeteId)
  if (dono === null || verbete === undefined) return novo
  const posto = comOTituloDeAgora({ nome: pin.nome ?? '', copia: dono.copia }, nomeDaFonte(verbete.titulo), nomeNoPino)
  const nome = posto.nome === (pin.nome ?? '') ? pin.nome : posto.nome || undefined
  if (novo.fonte !== undefined) {
    // A cópia anda com o nome, também quando a seção sumiu e o texto fica: senão a próxima troca de título não acharia mais o nome.
    return nome === pin.nome && novo.fonte.verbete === posto.copia ? novo : { ...novo, nome, fonte: { ...novo.fonte, verbete: posto.copia } }
  }
  // O "?" não tem `fonte`: a ligação do nome mora nele. O de antes de 24/12/2026 a ganha quando a cópia muda.
  if (nome === pin.nome && (pin.nomeDoVerbete === undefined ? novo === pin : pin.tituloCopiado === posto.copia)) return novo
  return { ...novo, nome, nomeDoVerbete: dono.verbeteId, tituloCopiado: posto.copia }
}

function nomeNoPino(titulo: string): string {
  return titulo.slice(0, PIN_NOME_MAX_LENGTH).trim()
}

function pinoComFonteEmDia(pin: Pin, verbetes: ReadonlyMap<string, Verbete>): Pin {
  const fonte = pin.fonte
  if (fonte === undefined) return pin
  const situacao = situacaoDaFonte(fonte, verbetes)
  if (situacao.t === 'sumiu') return pin
  const description = textoParaOJogador(situacao) ?? pin.description
  if (pin.description === description && fonte.verbete === situacao.verbete && fonte.secao === situacao.secao) return pin
  return { ...pin, description, fonte: fonteEmDia(fonte, situacao, pin.description, description) }
}

/**
 * O nome de quem diz, copiado do Personagem escolhido (P5). `null` = fica a
 * cópia que a entrada tem: Personagem apagado, ou verbete que não é Personagem
 * ou nunca vai ao jogador (arquivo editado à mão, formato mais novo).
 */
export function quemDizEmDia(quemVerbeteId: string, verbetes: ReadonlyMap<string, Verbete>): string | null {
  const verbete = verbetes.get(quemVerbeteId)
  if (verbete === undefined || verbete.tipo !== 'personagem' || !podeIrAoJogador(verbete)) return null
  const nome = nomeDaFonte(verbete.titulo).slice(0, QUEM_DIZ_MAX).trim()
  return nome === '' ? null : nome
}

/**
 * Uma entrada do "?" com o texto da seção ligada, as cópias de nome e quem diz
 * em dia; a MESMA entrada quando nada muda. Mesma regra do pino ligado: seção
 * de segredo (ou que virou segredo) vira "Texto indisponível."; fonte apagada
 * deixa a cópia de reserva.
 */
export function falaEmDia(fala: FalaDoPino, verbetes: ReadonlyMap<string, Verbete>): FalaDoPino {
  let nova = fala
  const fonte = fala.fonte
  const situacao = fonte === undefined ? null : situacaoDaFonte(fonte, verbetes)
  if (fonte !== undefined && situacao !== null && situacao.t !== 'sumiu') {
    const texto = textoParaOJogador(situacao) ?? fala.texto
    if (fala.texto !== texto || fonte.verbete !== situacao.verbete || fonte.secao !== situacao.secao) {
      nova = { ...nova, texto, fonte: fonteEmDia(fonte, situacao, fala.texto, texto) }
    }
  }
  const quem = fala.quemVerbeteId === undefined ? null : quemDizEmDia(fala.quemVerbeteId, verbetes)
  if (quem !== null && nova.quem !== quem) nova = { ...nova, quem }
  return nova
}

function falasDoPinoEmDia(pin: Pin, verbetes: ReadonlyMap<string, Verbete>): Pin {
  if (!Array.isArray(pin.falas)) return pin
  let mudou = false
  const falas = pin.falas.map((fala) => {
    const nova = falaEmDia(fala, verbetes)
    if (nova !== fala) mudou = true
    return nova
  })
  return mudou ? { ...pin, falas } : pin
}

/**
 * O mapa com todo pino ligado em dia; o MESMO mapa quando nada muda. Pura e
 * válida para qualquer versão do mapa: serve de `transform` de
 * `applyPlayerChange` (não entra no Ctrl+Z, e desfazer não traz o texto velho).
 */
export function pinosEmDia(map: MapData, verbetes: ReadonlyMap<string, Verbete>): MapData {
  let mudou = false
  const pins = map.pins.map((pin) => {
    const novo = pinoEmDia(pin, verbetes)
    if (novo !== pin) mudou = true
    return novo
  })
  return mudou ? { ...map, pins } : map
}
