import { valorDaParte } from '../lib/ajusteDaFicha'
import { fichasComVidaDosTokens } from '../lib/vidaPeloMenu'
import type { Atingido } from '../regras/canhao'
import type { Token } from '../types/map'
import { personagensAtivos, useAdventureStore } from './adventureStore'
import { ajustarFichaComoMestre, gravarAjusteDoMestre } from './ajusteDoMestre'
import { cenasComOPersonagem } from './batalha/cena'
import { useBatalhaStore } from './batalhaStore'
import type { AtingidoNaCarta, VidaTirada } from './canhaoStore'
import { vidaDoSistemaAberto } from './vidaPeloMenu'

/**
 * O DANO DO TIRO DE CANHÃO NA FICHA (25/12/2026): a vida que as telas mostram é a do personagem ligado ao token
 * (`lib/vidaDaFicha.ts`), e o caminho é o do "Vida" do botão direito: na batalha, o "Dar dano" dela (Escudo, redução,
 * registro). A ficha é da aventura, então o tiro numa cena que o mestre não está olhando também vale.
 */
const vidaDe = (personagemId: string, recursoId: string): number | null => {
  const personagem = personagensAtivos(useAdventureStore.getState()).find((p) => p.id === personagemId)
  return personagem === undefined ? null : valorDaParte(personagem, 'recurso', recursoId)
}

/** As linhas da carta. A mesma ficha em dois tokens perde a vida uma vez só. */
export function linhasDaCarta(pegos: readonly Atingido[], tokens: readonly Token[]): AtingidoNaCarta[] {
  const daVida = vidaDoSistemaAberto()
  const fichas = daVida === null ? [] : fichasComVidaDosTokens(pegos.map((a) => a.id), tokens, personagensAtivos(useAdventureStore.getState()), daVida.recurso)
  return pegos.map((a) => {
    const ficha = fichas.find((f) => f.tokenId === a.id)
    return { id: a.id, nome: tokens.find((t) => t.id === a.id)?.name ?? '?', dano: a.dano, ...(ficha === undefined ? {} : { personagemId: ficha.personagemId }) }
  })
}

/** Tira o dano de cada ficha da carta e devolve o que saiu de verdade, para o "Desfazer o tiro". */
export function tirarVidaDoTiro(atingidos: readonly AtingidoNaCarta[]): VidaTirada[] {
  const daVida = vidaDoSistemaAberto()
  if (daVida === null) return []
  const { sistema, recurso } = daVida
  return atingidos.flatMap(({ personagemId, dano }) => {
    const de = personagemId === undefined || dano <= 0 ? null : vidaDe(personagemId, recurso.id)
    if (personagemId === undefined || de === null) return []
    const linhasDoRegistro = () =>
      cenasComOPersonagem(useBatalhaStore.getState().cenas, personagemId).flatMap(({ chave, cena }) => cena.registro.map((linha) => ({ cena: chave, linha: linha.id })))
    const antes = new Set(linhasDoRegistro().map((l) => l.linha))
    ajustarFichaComoMestre(personagemId, sistema, { parte: 'recurso', chave: recurso.id, valor: de - dano, de })
    const linhas = linhasDoRegistro().filter((l) => !antes.has(l.linha))
    const tirou = de - (vidaDe(personagemId, recurso.id) ?? de)
    return tirou === 0 && linhas.length === 0 ? [] : [{ personagemId, tirou, linhas }]
  })
}

/** Devolve a vida: a da batalha pelo desfazer do registro dela; a de fora soma de volta o que saiu, sobre a vida de agora. */
export function devolverVidaDoTiro(tirada: readonly VidaTirada[]): void {
  const daVida = vidaDoSistemaAberto()
  if (daVida === null) return
  const { sistema, recurso } = daVida
  for (const { personagemId, tirou, linhas } of tirada) {
    const desfeitas = [...linhas].reverse().filter(({ cena, linha }) => useBatalhaStore.getState().desfazer(cena, linha, { tipo: 'mestre' }))
    const agora = vidaDe(personagemId, recurso.id)
    if (desfeitas.length > 0 || agora === null) continue
    gravarAjusteDoMestre(personagemId, sistema, [{ parte: 'recurso', chave: recurso.id, valor: agora + tirou, de: agora }])
  }
}
