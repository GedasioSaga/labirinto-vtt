/** Fatia da store do mapa: a VIDA da ficha (rotina de NPC, R2), cada passo com desfazer. A posição de quem anda, não. */
import type { MapData, Token } from '../../types/map'
import type { JeitoDaFicha, JeitoSalvo, PontoDoDia } from '../../types/mapa/diaDaFicha'
import type { AoFlagrar, AtencaoDoGuarda, FalasDoGuarda, VidaDaFicha } from '../../types/mapa/vida'
import { vidaComJeito } from '../../lib/vida/jeitos/palpite'
import { comVidaNaFicha, semVidaNaFicha } from '../../lib/vida/naFicha'
import { diaComRonda } from '../../regras/vida/ronda'
import { comAlarmeNaPeca } from '../../regras/vida/alarme'
import type { AlarmeDoObjeto } from '../../types/mapa/objetos'
import type { ContextoDaStore } from './contexto'

export interface AcoesDaVida {
  /** "Passar para o dia dele": a ficha ganha vida e sai da rotina e da ronda antigas (que ficam guardadas nela). */
  passarParaODiaDele: (tokenId: string) => void
  /** "Tirar do dia dele": a ficha volta a ser a de antes, com a rotina e a ronda que já tinha. */
  tirarDoDiaDele: (tokenId: string) => void
  /**
   * R2.2: dá (ou troca) o jeito: o dia de fábrica dele, com o lugar de cada coisa pelo palpite. R2.4: com `salvo` (um
   * de "Meus jeitos"), o dia, a ronda, a atenção e a cor são os dele. A ficha sem vida passa para o dia dela no mesmo passo.
   * Quem vira Guarda aqui já fala em balão; o Guarda de um mapa antigo segue calado até o mestre ligar.
   */
  darJeito: (tokenId: string, jeito: JeitoDaFicha, salvo?: JeitoSalvo) => void
  /** R2.4, o lápis: a ronda nova em toda hora que faz ronda (menos de 2 pontos não muda nada). */
  redesenharRonda: (tokenId: string, pontos: readonly PontoDoDia[]) => void
  /** R2.4: a Atenção do guarda (Normal tira o campo). */
  darAtencao: (tokenId: string, atencao: AtencaoDoGuarda) => void
  /** R2.4: a cor dela na ficha do mestre; `null` volta à cor do jeito. */
  darCorDaFicha: (tokenId: string, cor: string | null) => void
  /** R2.4: liga ou desliga o cone de visão dela. */
  ligarConeDaFicha: (tokenId: string, ligado: boolean) => void
  /** R4.1: o "Ao flagrar" do guarda (Corre atrás, o padrão, tira o campo). */
  darAoFlagrar: (tokenId: string, ao: AoFlagrar) => void
  /** As falas do guarda em balão: a chave e a frase de cada hora. */
  darFalasDoGuarda: (tokenId: string, falas: FalasDoGuarda) => void
  /** R4.3, "Este é um alarme" na peça (`undefined` tira o campo); `arrasto` junta o deslizante num passo só. */
  darAlarmeAPeca: (id: string, alarme: AlarmeDoObjeto | undefined, arrasto?: string) => void
}

/** A ficha com vida muda a vida por `mudar`; sem a ficha ou sem vida, o mapa fica (e o passo não conta). */
function comAVida(map: MapData, tokenId: string, mudar: (vida: VidaDaFicha, token: Token) => VidaDaFicha | null): MapData {
  const token = map.tokens.find((t) => t.id === tokenId)
  if (token === undefined || token.vida === undefined) return map
  const vida = mudar(token.vida, token)
  return vida === null ? map : comVidaNaFicha(map, tokenId, vida)
}

export function criarFatiaDaVida(ctx: ContextoDaStore) {
  return {
    passarParaODiaDele: (tokenId: string) => {
      ctx.passoSeMudou((map) => (map.tokens.some((t) => t.id === tokenId && t.vida !== undefined) ? map : comVidaNaFicha(map, tokenId)))
    },
    tirarDoDiaDele: (tokenId: string) => {
      ctx.passoSeMudou((map) => semVidaNaFicha(map, tokenId))
    },
    darJeito: (tokenId: string, jeito: JeitoDaFicha, salvo?: JeitoSalvo) => {
      ctx.passoSeMudou((map) => {
        const token = map.tokens.find((t) => t.id === tokenId)
        if (token === undefined) return map
        if (token.vida?.jeito === jeito && token.vida.meuJeito === salvo?.id) return map
        const { vida } = vidaComJeito(map, token, jeito, salvo)
        const viraGuarda = jeito === 'guarda' && token.vida?.jeito !== 'guarda'
        return comVidaNaFicha(map, tokenId, viraGuarda && vida.falas === undefined ? { ...vida, falas: { ligada: true } } : vida)
      })
    },
    redesenharRonda: (tokenId: string, pontos: readonly PontoDoDia[]) => {
      ctx.passoSeMudou((map) =>
        comAVida(map, tokenId, (vida) => {
          if (vida.dia === undefined) return null
          const dia = diaComRonda(vida.dia, pontos)
          return dia === vida.dia || JSON.stringify(dia) === JSON.stringify(vida.dia) ? null : { ...vida, dia }
        }),
      )
    },
    darAtencao: (tokenId: string, atencao: AtencaoDoGuarda) => {
      ctx.passoSeMudou((map) =>
        comAVida(map, tokenId, (vida) => {
          if ((vida.atencao ?? 'normal') === atencao) return null
          const { atencao: _antes, ...resto } = vida
          return atencao === 'normal' ? resto : { ...resto, atencao }
        }),
      )
    },
    darCorDaFicha: (tokenId: string, cor: string | null) => {
      ctx.passoSeMudou((map) =>
        comAVida(map, tokenId, (vida) => {
          if ((vida.cor ?? null) === cor) return null
          const { cor: _antes, ...resto } = vida
          return cor === null ? resto : { ...resto, cor }
        }),
        // O arrasto no seletor de cor é um passo só do Ctrl+Z.
        `cor-da-ficha:${tokenId}`,
      )
    },
    ligarConeDaFicha: (tokenId: string, ligado: boolean) => {
      ctx.passoSeMudou((map) => comAVida(map, tokenId, (vida) => (vida.cone === ligado ? null : { ...vida, cone: ligado })))
    },
    darAoFlagrar: (tokenId: string, ao: AoFlagrar) => {
      ctx.passoSeMudou((map) =>
        comAVida(map, tokenId, (vida) => {
          if ((vida.aoFlagrar ?? 'corre') === ao) return null
          const { aoFlagrar: _antes, ...resto } = vida
          return ao === 'corre' ? resto : { ...resto, aoFlagrar: ao }
        }),
      )
    },
    darFalasDoGuarda: (tokenId: string, falas: FalasDoGuarda) => {
      ctx.passoSeMudou((map) => comAVida(map, tokenId, (vida) => (JSON.stringify(vida.falas) === JSON.stringify(falas) ? null : { ...vida, falas })))
    },
    darAlarmeAPeca: (id: string, alarme: AlarmeDoObjeto | undefined, arrasto?: string) => {
      ctx.passoSeMudou((map) => comAlarmeNaPeca(map, id, alarme), arrasto === undefined ? undefined : `alarme-${arrasto}-${id}`)
    },
  } satisfies AcoesDaVida
}
