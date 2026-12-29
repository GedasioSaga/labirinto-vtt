/**
 * B36 (29/12/2026): a condição criada que o mestre editou com a luta em curso. O que ele salva vale para os próximos selos
 * (o selo congela a regra ao nascer, D2); os que já estão em campo só mudam quando ele manda, no botão do editor da condição.
 * A regra de troca é a de `lib/batalha/regraNovaNoSelo.ts`; aqui ficam as cenas, a linha do registro e o Desfazer dela.
 */
import { vezEmNumeros } from '../../lib/batalha/condicoes'
import { catalogoDaMesa } from '../../lib/batalha/mesa'
import { seloComRegraNova } from '../../lib/batalha/regraNovaNoSelo'
import type { SeloDaBatalha } from '../../lib/batalha/combate'
import type { Reversao } from '../../lib/batalha/registro'
import type { TurnosDaCena } from '../../lib/batalha/turnos'
import { montarCondicao } from '../../lib/condicoes/montadaDaAntiga'
import { traducaoDaCondicao } from '../../lib/condicoes/seloResultante'
import { moraNaTecnica } from '../../regras/batalha/regraDaFicha'
import type { CondicaoPropria } from '../../types/map'
import { comMudanca, nomeDoTokenNa } from './cena'
import type { NucleoDaBatalha } from './nucleo'
import { quemPosDoSelo, type SelosDaBatalha } from './selos'
import type { BatalhaState } from './tipos'

interface Troca {
  antes: SeloDaBatalha
  depois: SeloDaBatalha
}

/** "Agata", "Agata e Bento", "Agata, Bento e Caio": quem tem o selo, cada nome uma vez. */
function emLista(nomes: readonly string[]): string {
  const unicos = [...new Set(nomes)]
  const ultimo = unicos.at(-1) ?? ''
  return unicos.length < 2 ? ultimo : `${unicos.slice(0, -1).join(', ')} e ${ultimo}`
}

export function criarCondicaoEditada({ mesa, get, mesaDoRpg, gravarCena, recalcularAuras }: NucleoDaBatalha, { atributoDeQuemPos }: Pick<SelosDaBatalha, 'atributoDeQuemPos'>) {
  /** Os selos da cena que a regra de agora mudaria. O que mora na técnica (a própria, a variação, o "só o nome") não é da condição do catálogo. */
  const trocasNaCena = (turnos: TurnosDaCena, versoes: readonly CondicaoPropria[]): Troca[] => {
    const id = versoes[0]?.id
    const criadas = catalogoDaMesa(mesa)
    return (turnos.selos ?? []).flatMap((antes) => {
      if (id === undefined || antes.regras?.condId !== id || moraNaTecnica(antes)) return []
      const quemPos = quemPosDoSelo(antes)
      const deQuemPos = atributoDeQuemPos(turnos, quemPos)
      const depois = seloComRegraNova(antes, versoes.map((versao) => vezEmNumeros(traducaoDaCondicao(montarCondicao(versao), antes, criadas, antes.pilhas, quemPos, antes.regras?.forca), deQuemPos)))
      return depois === antes ? [] : [{ antes, depois }]
    })
  }

  const acoes: Pick<BatalhaState, 'selosComARegraDeAntes' | 'atualizarSelosDaCondicao'> = {
    selosComARegraDeAntes: (versoes) => Object.values(get().cenas).reduce((soma, cena) => soma + trocasNaCena(cena.turnos, versoes).length, 0),

    atualizarSelosDaCondicao: (versoes) => {
      let atualizados = 0
      for (const [sceneKey, cena] of Object.entries(get().cenas)) {
        const trocas = trocasNaCena(cena.turnos, versoes)
        if (trocas.length === 0) continue
        atualizados += trocas.length
        const novos = new Map(trocas.map(({ depois }) => [depois.id, depois]))
        const nomeDe = nomeDoTokenNa(cena.turnos, mesaDoRpg().personagens)
        const reversao: Reversao = { tipo: 'composta', partes: trocas.map(({ antes }): Reversao => ({ tipo: 'selo', seloId: antes.id, antes, editado: true })) }
        const turnos: TurnosDaCena = { ...cena.turnos, selos: (cena.turnos.selos ?? []).map((selo) => novos.get(selo.id) ?? selo) }
        const texto = `Mestre atualizou ${versoes[0]?.nome ?? ''} em ${emLista(trocas.map(({ antes }) => nomeDe(antes.tokenId)))}: vale a regra nova`
        gravarCena(sceneKey, comMudanca(cena, turnos, { tipo: 'selo', texto, soDoMestre: true, tokenIds: [...new Set(trocas.map(({ antes }) => antes.tokenId))], reversao }))
        // A aura que a condição ganhou, perdeu ou trocou passa a valer já, sem esperar alguém andar.
        recalcularAuras(sceneKey)
      }
      return atualizados
    },
  }
  return { acoes }
}
