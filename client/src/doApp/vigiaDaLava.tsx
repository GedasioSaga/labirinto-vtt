/**
 * VIGIA DA LAVA QUE FERE (31/12/2026, `regras/lavaQueFere.ts`): sempre montado na tela do editor, sem desenho. Fora da luta, quando uma ficha com vida
 * entra numa lava com "Esta lava fere", a Caixa do mestre pergunta; enquanto ela ficar ali, pergunta de novo no tempo escolhido, sempre no mesmo aviso
 * (a chave é da ficha, e a pergunta sem resposta não vira pilha). Nada sai sozinho: a vida só sai no clique, com o seu desfazer. Quem está numa luta
 * perde a vida lá, no começo da vez.
 */
import { useEffect } from 'react'
import { algumaLavaFere, lavaNaFicha } from '../regras/lavaQueFere'
import { useBatalhaStore } from '../stores/batalhaStore'
import type { AtingidoNaCarta } from '../stores/canhaoStore'
import { devolverVidaDoTiro, linhasDaCarta, tirarVidaDoTiro } from '../stores/danoDoCanhao'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { MapData } from '../types/map'

const GRUPO_DA_LAVA = 'Lava'
const PASSO_MS = 1000

function tirar(linha: AtingidoNaCarta, chave: string): void {
  const tirada = tirarVidaDoTiro([linha])
  const saiu = tirada.reduce((soma, { tirou }) => soma + tirou, 0)
  if (tirada.length === 0) return
  useToastStore.getState().push('success', `${linha.nome} perdeu ${saiu} de vida na lava.`, null, { grupo: GRUPO_DA_LAVA, chave, actions: [{ label: 'Desfazer', run: () => devolverVidaDoTiro(tirada) }] })
}

function perguntar(linha: AtingidoNaCarta, cena: string): void {
  useToastStore.getState().push('info', `${linha.nome} está na lava.`, null, {
    grupo: GRUPO_DA_LAVA,
    sempreEmCaixa: true,
    chave: `lava:${cena}:${linha.id}`,
    actions: [
      // Só vale com a mesma cena aberta e a ficha ainda nela.
      { label: `Tirar ${linha.dano} de vida`, run: () => { if (temAFicha(useMapStore.getState().map, cena, linha.id)) tirar(linha, `lava-tirada:${cena}:${linha.id}`) } },
      { label: 'Nada', run: () => {} },
    ],
  })
}

const temAFicha = (map: MapData, cena: string, id: string): boolean => map.id === cena && map.tokens.some((t) => t.id === id)

function lutando(cena: string, tokenId: string): boolean {
  return Object.values(useBatalhaStore.getState().cenas).some(({ turnos }) => turnos?.cartas.some((carta) => carta.tokenId === tokenId) === true) && useMapStore.getState().map.id === cena
}

export function VigiaDaLava() {
  useEffect(() => {
    /** Por ficha dentro da lava, quando a Caixa pergunta de novo (ms). */
    const proxima = new Map<string, number>()
    let cena: string | null = null

    function olhar(): void {
      const { map } = useMapStore.getState()
      // Quem já estava na lava quando a cena abriu espera o tempo dela: abrir o mapa não é entrar na lava.
      const abriuAgora = map.id !== cena
      if (abriuAgora) proxima.clear()
      cena = map.id
      if (!algumaLavaFere(map)) return proxima.clear()
      const agora = Date.now()
      for (const ficha of map.tokens) {
        const lava = lavaNaFicha(map, ficha, agora)
        if (lava === null || lutando(map.id, ficha.id)) {
          proxima.delete(ficha.id)
          continue
        }
        const quando = proxima.get(ficha.id) ?? (abriuAgora ? agora + lava.aCadaS * 1000 : agora)
        proxima.set(ficha.id, agora < quando ? quando : agora + lava.aCadaS * 1000)
        if (agora < quando) continue
        const [linha] = linhasDaCarta([{ id: ficha.id, dano: lava.quanto, balas: 1 }], map.tokens)
        // Ficha sem vida (um enfeite, um carro) não tem o que perder.
        if (linha?.personagemId !== undefined) perguntar(linha, map.id)
      }
    }

    const desassinar = useMapStore.subscribe(({ map }, { map: antes }) => {
      if (map.id !== antes.id || map.tokens !== antes.tokens || map.aguas !== antes.aguas) olhar()
    })
    const relogio = window.setInterval(olhar, PASSO_MS)
    olhar()
    return () => {
      desassinar()
      window.clearInterval(relogio)
    }
  }, [])
  return null
}
