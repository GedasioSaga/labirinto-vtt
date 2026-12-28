/**
 * VIGIA DA GRADE (ideia 8 do dono, 26/12/2026; regra em `regras/abreEFecha/`): sempre montado na tela do editor, sem desenho. A peça em
 * que o mestre ligou o dano fechou em cima de alguém: a Caixa pergunta "A grade pegou Fulano. [Dano 5] [Nada]". O empurrão já saiu
 * com a troca; o dano só sai no clique do mestre, e volta pelo "Desfazer" do aviso da vida.
 */
import { useEffect } from 'react'
import { abreEFechaLigado, passagemFechada } from '../regras/abreEFecha/estado'
import { nomeDaPassagem } from '../regras/abreEFecha/textos'
import { fichasSobAFolha } from '../regras/abreEFecha/trocar'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import { mudarVidaDosTokens } from '../stores/vidaPeloMenu'
import type { MapData, Prop, Token } from '../types/map'

const maiuscula = (texto: string): string => texto.charAt(0).toUpperCase() + texto.slice(1)

function perguntar(prop: Prop, ficha: Token, dano: number, cena: string): void {
  useToastStore.getState().push('info', `${maiuscula(nomeDaPassagem(prop))} pegou ${ficha.name}.`, null, {
    grupo: 'Grades e jaulas',
    sempreEmCaixa: true,
    chave: `passagem:${cena}:${prop.id}:${ficha.id}`,
    actions: [
      {
        label: `Dano ${dano}`,
        run: () => {
          // A resposta só vale com a mesma cena aberta e a ficha ainda nela.
          const { map } = useMapStore.getState()
          if (map.id === cena && map.tokens.some((t) => t.id === ficha.id)) mudarVidaDosTokens([ficha.id], 'tirar', dano)
        },
      },
      { label: 'Nada', run: () => {} },
    ],
  })
}

/** Quem estava embaixo de cada peça que fechou entre os dois mapas, com o dano que o mestre ligou nela. */
export function pegosPelaPassagem(antes: Pick<MapData, 'props' | 'tokens' | 'trens' | 'trilhos' | 'grid'>, agora: Pick<MapData, 'props'>): readonly { prop: Prop; ficha: Token; dano: number }[] {
  if (antes.props === agora.props) return []
  return agora.props.flatMap((prop) => {
    const dano = prop.abreEFecha?.dano
    if (dano === undefined || !abreEFechaLigado(prop) || !passagemFechada(prop)) return []
    const anterior = antes.props.find((p) => p.id === prop.id)
    if (anterior === undefined || anterior.mobilia !== prop.mobilia || passagemFechada(anterior)) return []
    return fichasSobAFolha(antes, prop).map((ficha) => ({ prop, ficha, dano }))
  })
}

export function VigiaDaPassagem() {
  useEffect(
    () =>
      useMapStore.subscribe(({ map }, { map: antes }) => {
        if (map.id !== antes.id) return
        for (const { prop, ficha, dano } of pegosPelaPassagem(antes, map)) perguntar(prop, ficha, dano, map.id)
      }),
    [],
  )
  return null
}
