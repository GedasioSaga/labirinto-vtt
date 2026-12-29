import { useEffect, useRef, type RefObject } from 'react'
import { NOME_DA_FECHADURA } from '../../lib/fechaduras/tipos'
import { aindaEncostadas, chaveDaEncostada, conviteDeAgora, oQueFalta, portasEncostadas, type PortaEncostada } from '../../regras/conviteDaFechadura'
import { fichaDoBoneco, mochilaQueConta, quemTentaNaPorta } from '../../servicos/fechaduras'
import { useAdventureStore } from '../../stores/adventureStore'
import { useBatalhaDBTStore } from '../../stores/batalhaDBTStore'
import { useBatalhaStore } from '../../stores/batalhaStore'
import { CHAVE_DO_AVISO_DA_FECHADURA, useFechaduraDoMestreStore } from '../../stores/fechaduraDoMestreStore'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { Token } from '../../types/map'
import { mundoDoMestre } from './mundoDoMestre'

/**
 * O CONVITE DA FECHADURA NO APP DO MESTRE (28/12/2026; a regra é a de `regras/conviteDaFechadura.ts`). A ficha que ele mexe com a mão
 * encosta numa porta trancada que chama, e a pilha de avisos oferece o minigame com ela. O aviso não tem prazo: sai quando a ficha se
 * afasta, a porta abre, a cena troca ou a batalha começa, ou no x. Ficha que anda pela rede ou pela rotina não chama: o convite é de
 * quem a mexeu, e o jogador dela tem o dele. Clicar na porta mostra o convite de novo.
 */

function emBatalha(): boolean {
  const cena = useAdventureStore.getState().activeSceneId ?? useMapStore.getState().map.id
  return Object.hasOwn(useBatalhaStore.getState().cenas, cena) || Object.hasOwn(useBatalhaDBTStore.getState().cenas, cena)
}

function fichaDoMapa(id: string): Token | undefined {
  return useMapStore.getState().map.tokens.find((t) => t.id === id)
}

function tirarOConvite(): void {
  const { toasts, dismiss } = useToastStore.getState()
  for (const aviso of toasts) if (aviso.chave === CHAVE_DO_AVISO_DA_FECHADURA) dismiss(aviso.id)
}

/** `jogando`: com a moldura do minigame aberta, nada se oferece. `ultimasFichas`: a selecionada vale antes da mais perto. */
export function useConviteDoMestre(jogando: boolean, ultimasFichas: RefObject<readonly string[]>): void {
  const jogandoAgora = useRef(jogando)
  jogandoAgora.current = jogando

  useEffect(() => {
    let vistas: ReadonlySet<string> = new Set()
    let naTela: PortaEncostada | null = null
    const pode = (): boolean => !jogandoAgora.current && !emBatalha()

    const mostrar = (porta: PortaEncostada) => {
      const token = fichaDoMapa(porta.tokenId)
      if (token === undefined) return
      const falta = oQueFalta(porta.fechadura, mochilaQueConta(token, fichaDoBoneco(token, mundoDoMestre().personagens)))
      const tentar = {
        label: 'Tentar abrir',
        run: () => {
          naTela = null
          useFechaduraDoMestreStore.getState().pedir(porta.wallId, [porta.tokenId])
        },
      }
      naTela = porta
      vistas = new Set(vistas).add(chaveDaEncostada(porta))
      const texto = `${token.name || 'A ficha'} encostou na porta trancada (${NOME_DA_FECHADURA[porta.fechadura.tipo]}).`
      useToastStore.getState().push('info', falta === null ? texto : `${texto} ${falta.texto}`, null, {
        chave: CHAVE_DO_AVISO_DA_FECHADURA,
        ...(falta?.impede === true ? {} : { actions: [tentar] }),
        onDismiss: () => {
          naTela = null
        },
      })
    }

    const encostou = (tokenId: string) => {
      const token = fichaDoMapa(tokenId)
      if (token === undefined || !pode()) return
      const encostadas = portasEncostadas(useMapStore.getState().map, [token], true)
      // Empurrada contra a porta que já a convidava, o aviso da ficha barrada tomou o lugar do convite, com prazo: ele volta.
      const chaveNaTela = naTela === null ? null : chaveDaEncostada(naTela)
      const porta = encostadas.find((p) => chaveDaEncostada(p) === chaveNaTela) ?? conviteDeAgora(encostadas, vistas, true)
      if (porta !== null) mostrar(porta)
    }

    const clicouNaPorta = (wallId: string) => {
      if (!pode()) return
      const quem = quemTentaNaPorta(useMapStore.getState().map, wallId, ultimasFichas.current)
      if (quem.ok && quem.fechadura.chamaAoEncostar === true) mostrar({ wallId, tokenId: quem.token.id, fechadura: quem.fechadura })
    }

    const conferirOMapa = () => {
      if (vistas.size === 0) return
      const { map } = useMapStore.getState()
      vistas = aindaEncostadas(vistas, portasEncostadas(map, map.tokens, true))
      if (naTela === null || vistas.has(chaveDaEncostada(naTela))) return
      naTela = null
      tirarOConvite()
    }

    const conferirABatalha = () => {
      if (naTela === null || !emBatalha()) return
      naTela = null
      tirarOConvite()
    }

    const paradas = [
      useFechaduraDoMestreStore.subscribe((estado, antes) => {
        if (estado.mexida !== null && estado.mexida !== antes.mexida) encostou(estado.mexida.tokenId)
      }),
      useMapStore.subscribe((estado, antes) => {
        if (estado.map !== antes.map) conferirOMapa()
        const [item, ...outros] = estado.selection
        if (estado.selection !== antes.selection && item?.kind === 'wall' && outros.length === 0) clicouNaPorta(item.id)
      }),
      useBatalhaStore.subscribe(conferirABatalha),
      useBatalhaDBTStore.subscribe(conferirABatalha),
    ]
    return () => {
      for (const parar of paradas) parar()
      if (naTela !== null) tirarOConvite()
    }
  }, [ultimasFichas])
}
