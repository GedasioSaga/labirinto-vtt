/**
 * Fatia da store da aventura: as FICHAS e o RPG — o sistema, os personagens,
 * as equipes, as pastas e os lugares das fichas, e a pasta de mapas que manda
 * neles (`donoDasFichas.ts` diz quem é o dono). Mudar a mochila de uma ficha
 * espelha nos bonecos dela em toda cena (`espelharSeAMochilaMudou`).
 */
import { rpgDe } from '../../lib/pastasDeMapas'
import { personagemComMidia } from '../../lib/imagensDaFicha'
import { marcaDaBase } from '../../net/nuvem/emissor'
import { donoDasEquipes, donoDasPastasDeFichas, donoDosLugaresDasFichas, donoDosPersonagens, fichasDonasDaMochila, pastaQueManda } from '../donoDasFichas'
import { gravarPastaSuja, receberCenaDaCopia } from '../persistenciaDaAventura'
import type { Personagem } from '../../lib/personagem'
import type { AdventureState } from './estado'
import type { ContextoDaAventura } from './contexto'

/**
 * O contexto da fatia das fichas: o da store mais o espelho da mochila
 * (MOCHILA NA FICHA), que mora em `adventureStore.ts` junto das outras
 * funções que leem a store pronta.
 */
export interface ContextoDasFichas extends ContextoDaAventura {
  /** A ficha `depois` mudou de mochila ou de moedas: os bonecos dela, em toda cena carregada, passam a mostrar a nova. */
  espelharSeAMochilaMudou: (antes: Personagem | undefined, depois: Personagem) => void
  /** As fichas donas da mochila trocaram (outra pasta, outro modo): toda cena carregada passa a espelhar as de agora. */
  espelharSeAsDonasMudaram: (antes: readonly Personagem[] | null) => void
}

export function criarFatiaDasFichas(ctx: ContextoDasFichas) {
  const { set, get, espelharSeAMochilaMudou, espelharSeAsDonasMudaram } = ctx
  return {
    setSistemaDeRpg: (sistemaId) => {
      // Mapa que herda troca o sistema UNIVERSAL: vale para todos os mapas da pasta (a tela diz isso antes).
      const pasta = pastaQueManda(get())
      if (pasta !== null) {
        const { sistemaDeRpg: _anterior, ...semSistema } = pasta
        set({ pasta: sistemaId === null ? semSistema : { ...semSistema, sistemaDeRpg: sistemaId }, pastaSuja: true })
        return true
      }
      const { adventure } = get()
      if (adventure === null) return false
      const { sistemaDeRpg: _anterior, ...semSistema } = adventure
      set({ adventure: sistemaId === null ? semSistema : { ...semSistema, sistemaDeRpg: sistemaId }, structureDirty: true })
      return true
    },

    salvarPersonagem: (personagem) => {
      const dono = donoDosPersonagens(get, set)
      if (dono === null) return false
      const lista = dono.lista ?? []
      const antes = lista.find((atual) => atual.id === personagem.id)
      // LOBBY: a pasta publicada pode recusar (o aviso já saiu); a janela da ficha fica com o rascunho.
      const gravou = dono.gravar(antes !== undefined ? lista.map((atual) => (atual.id === personagem.id ? personagem : atual)) : [...lista, personagem])
      if (gravou) espelharSeAMochilaMudou(antes, personagem)
      return gravou
    },

    ajustarPersonagem: (personagemId, ajustar) => {
      const dono = donoDosPersonagens(get, set)
      const lista = dono?.lista ?? []
      const atual = lista.find((personagem) => personagem.id === personagemId)
      if (dono === null || atual === undefined) return false
      const novo = ajustar(atual)
      if (novo === atual) return true
      // Conserto das fichas F1 (bug 11): a pasta publicada que recusa (o Lobby não aceitaria; o aviso já saiu) não conta como feita.
      const gravou = dono.gravar(lista.map((personagem) => (personagem.id === personagemId ? novo : personagem)))
      if (gravou) espelharSeAMochilaMudou(atual, novo)
      return gravou
    },

    ajustarPersonagens: (personagemIds, ajustar) => {
      const dono = donoDosPersonagens(get, set)
      const lista = dono?.lista ?? []
      const pedidas = new Set(personagemIds)
      if (dono === null || !lista.some((personagem) => pedidas.has(personagem.id))) return false
      const novos = lista.map((personagem) => (pedidas.has(personagem.id) ? ajustar(personagem) : personagem))
      if (novos.every((novo, i) => novo === lista[i])) return true
      const gravou = dono.gravar(novos)
      if (!gravou) return false
      novos.forEach((novo, i) => {
        if (novo !== lista[i]) espelharSeAMochilaMudou(lista[i], novo)
      })
      return true
    },

    adicionarPersonagens: (novos) => {
      const dono = donoDosPersonagens(get, set)
      if (dono === null) return false
      if (novos.length === 0) return true
      dono.gravar([...(dono.lista ?? []), ...novos])
      return true
    },

    trocarImagensDosPersonagens: (trocas) => {
      const dono = donoDosPersonagens(get, set)
      const lista = dono?.lista
      if (dono === null || lista === undefined) return false
      const novos = lista.map((personagem) => personagemComMidia(personagem, trocas))
      if (novos.every((novo, i) => novo === lista[i])) return true
      // Mudou o arquivo (a embutida sai do `adventure.json` ou do `rpg.json` da pasta): pede Salvar, como a migração da abertura.
      dono.gravar(novos)
      return true
    },

    apagarPersonagem: (personagemId) => {
      const dono = donoDosPersonagens(get, set)
      const lista = dono?.lista ?? []
      if (dono === null || !lista.some((personagem) => personagem.id === personagemId)) return false
      dono.gravar(lista.filter((personagem) => personagem.id !== personagemId))
      return true
    },

    salvarEquipes: (equipes) => {
      const dono = donoDasEquipes(get, set)
      if (dono === null) return false
      dono.gravar([...equipes])
      return true
    },

    salvarPastasDeFichas: (pastas) => {
      const dono = donoDasPastasDeFichas(get, set)
      if (dono === null) return false
      dono([...pastas])
      return true
    },

    salvarFichasNoAcervo: (lugares) => {
      const dono = donoDosLugaresDasFichas(get, set)
      if (dono === null) return false
      dono({ ...lugares })
      return true
    },

    trocarEquipe: (personagemId, equipeId) => {
      const dono = donoDasEquipes(get, set)
      if (dono === null) return false
      const equipes = dono.lista ?? []
      if (equipeId !== null && !equipes.some((equipe) => equipe.id === equipeId)) return false
      const antes = equipes.find((equipe) => equipe.membros.includes(personagemId))?.id ?? null
      if (antes === equipeId) return true
      dono.gravar(
        equipes.map((equipe) => {
          if (equipe.id === equipeId) return { ...equipe, membros: [...equipe.membros, personagemId] }
          return equipe.membros.includes(personagemId) ? { ...equipe, membros: equipe.membros.filter((id) => id !== personagemId) } : equipe
        }),
      )
      return true
    },

    definirProprio: (proprio) => {
      const { pasta } = get()
      if (pasta === null) return false
      if (pasta.proprio !== proprio) {
        const donasDeAntes = fichasDonasDaMochila(get())
        set({ pasta: { ...pasta, proprio } })
        espelharSeAsDonasMudaram(donasDeAntes)
      }
      return true
    },

    mudarRpgDaPasta: (pastaId, mudar) => {
      const { pasta } = get()
      if (pasta === null || pasta.pastaId !== pastaId) return false
      const { sistemaDeRpg: _anterior, ...semSistema } = pasta
      const donasDeAntes = fichasDonasDaMochila(get())
      // `pastaSuja` fica como estava: a mudança já está no disco, a da mesa (se houver) continua por gravar.
      set({ pasta: { ...semSistema, ...mudar(rpgDe(pasta)) } })
      espelharSeAsDonasMudaram(donasDeAntes)
      return true
    },

    acertarPasta: (lugar) => {
      const { pasta } = get()
      if (pasta === null) return
      const donasDeAntes = fichasDonasDaMochila(get())
      if (lugar === null || lugar.pastaId !== pasta.pastaId) {
        set({ pasta: null, pastaSuja: false })
        espelharSeAsDonasMudaram(donasDeAntes)
        return
      }
      if (lugar.nome !== pasta.nome || lugar.proprio !== pasta.proprio) {
        set({ pasta: { ...pasta, nome: lugar.nome, proprio: lugar.proprio } })
        espelharSeAsDonasMudaram(donasDeAntes)
      }
    },

    gravarPasta: () => gravarPastaSuja(get, set),

    reporRpgDaPasta: (pastaId, rpg) => {
      const { pasta } = get()
      if (pasta === null || pasta.pastaId !== pastaId) return false
      if (marcaDaBase().has(pastaId)) return false
      const donasDeAntes = fichasDonasDaMochila(get())
      // Só o que é do lugar (chave, id, nome, modo) fica: o RPG inteiro é o da cópia, sem sobra do que o disco tinha.
      set({ pasta: { chave: pasta.chave, pastaId: pasta.pastaId, nome: pasta.nome, proprio: pasta.proprio, ...rpg }, pastaSuja: true })
      espelharSeAsDonasMudaram(donasDeAntes)
      return true
    },

    receberCenaRecuperada: (sceneId, map) => receberCenaDaCopia(get, set, sceneId, map),
  } satisfies Partial<AdventureState>
}
