import type { Container } from 'pixi.js'
import { mapFloorClip } from '../lib/floorContour'
import { ALTURAS_DA_PINTURA, partesDaPintura, type AlturaDaPintura } from '../lib/pinturaDeCima'
import { pedirTerreno } from '../lib/terrenoNoWorker'
import type { Caixa } from '../lib/texturas'
import { ehPlataformaNoAr } from '../regras/ceu/plataforma'
import { chaoDaRuaPintada } from '../regras/cidade/ruas'
import type { FloorPiece, PinceladaDeTextura } from '../types/map'
import { createTexturasRenderer, type EntradaDasTexturas, type OpcoesDasTexturas, type OpcoesPorPartes, type PinturaPorPartes } from './drawTexturas'

/**
 * A PINTURA DE CIMA no palco (`lib/pinturaDeCima.ts`): as pinceladas dadas por cima do Chão com material e do piso da caverna, numa
 * faixa cada (`lib/camadas/ordem.ts`), com o MESMO motor das Texturas. A peça de Chão posta depois de uma pincelada é desenhada de
 * novo no lugar dela da ordem, com o contorno que o terreno já contou (`pedirTerreno`). Mapa sem nada disso não pinta nem conta nada.
 * A rua da cidade e a plataforma no ar são de pintoras próprias, na faixa do Chão: posta depois, cada uma só abre a pintura.
 */
export interface EntradaDaPinturaDeCima extends Omit<EntradaDasTexturas, 'doChao'> {
  /** As peças de Chão que ESTA tela desenha, como as do terreno. */
  readonly floor: readonly FloorPiece[]
}

export interface PinturaDeCima {
  readonly camadas: Readonly<Record<AlturaDaPintura, Container>>
  atualizar: (entrada: EntradaDaPinturaDeCima | null) => void
  ajustarAVista: (vista: Caixa | null) => void
  /** A pintura desta entrada em contêineres NOVOS (a imagem exportada); `null` na faixa sem nada. */
  pintarAParte: (entrada: EntradaDaPinturaDeCima) => Promise<Readonly<Record<AlturaDaPintura, Container | null>>>
  /** A mesma, aos pedaços do mundo (o andar de baixo do editor). */
  pintarPorPartes: (entrada: EntradaDaPinturaDeCima, opcoes: OpcoesPorPartes) => Promise<Readonly<Record<AlturaDaPintura, PinturaPorPartes | null>>>
  destruir: () => void
}

export interface OpcoesDaPinturaDeCima extends Omit<OpcoesDasTexturas, 'aoMudarVisibilidade'> {
  /** A faixa passou a ter algo, ou nada: na jogadora some junto o contêiner com a máscara do conhecido. */
  aoMudarVisibilidade?: (altura: AlturaDaPintura, visivel: boolean) => void
}

interface PecasContadas {
  readonly pecas: readonly FloorPiece[]
  readonly passos: PinceladaDeTextura[] | Promise<PinceladaDeTextura[]>
}

/** A rua da cidade e a plataforma no ar (a moldura, o parapeito e a grade vazada) já estão desenhadas na faixa de baixo. */
const soAbre = (peca: FloorPiece): boolean => chaoDaRuaPintada(peca) !== null || ehPlataformaNoAr(peca)

/** Os passos das peças de um nível: o contorno do terreno, com a casa aberta e as que só abrem (`soAbre`) tirando a forma delas. */
function comOsCortes(contados: readonly PinceladaDeTextura[], nivel: number, abre: boolean, salas: readonly PinceladaDeTextura[], doChao: Set<string>): PinceladaDeTextura[] {
  const daqui = (passo: PinceladaDeTextura, oQue: string): PinceladaDeTextura => {
    const id = `${oQue}:${nivel}:${passo.id}`
    doChao.add(id)
    return { ...passo, id }
  }
  // O desenho delas está na faixa do Chão: aqui só abrem a pintura para se ver.
  if (abre) return contados.flatMap((passo) => (passo.tipo === 'balde' ? [{ id: `abre:${nivel}:${passo.id}`, tipo: 'esvaziar' as const, alvo: passo.alvo }, daqui({ id: passo.id, tipo: 'esvaziar', alvo: passo.alvo }, 'abre-no-chao')] : []))
  return [...contados.map((passo) => daqui(passo, 'peca')), ...salas.map((sala) => daqui(sala, 'sala'))]
}

export function criarPinturaDeCima({ aoMudarVisibilidade, ...opcoes }: OpcoesDaPinturaDeCima = {}): PinturaDeCima {
  const pintorDe = (altura: AlturaDaPintura) => {
    const pintor = createTexturasRenderer({ ...opcoes, aoMudarVisibilidade: (visivel) => aoMudarVisibilidade?.(altura, visivel) })
    pintor.camada.label = altura
    return pintor
  }
  const pintores = { sobreOChao: pintorDe('sobreOChao'), naCaverna: pintorDe('naCaverna') }
  let destruido = false
  /** Sobe a cada pedido: o contorno que chega para um pedido trocado por outro não pinta. */
  let versao = 0
  const cenas: Record<AlturaDaPintura, string | null> = { sobreOChao: null, naCaverna: null }

  const contar = (daParte: readonly FloorPiece[], abre: boolean, altura: AlturaDaPintura, mapa: EntradaDasTexturas['mapa']): PecasContadas | null => {
    // Por cima do piso da caverna não há faixa de baixo que as mostre: vão como um Chão comum.
    const pecas = daParte.filter((peca) => peca.op === 'subtract' || (altura === 'sobreOChao' && soAbre(peca)) === abre)
    return pecas.some((peca) => peca.op === 'add') ? { pecas, passos: pedirTerreno(pecas, mapa.grid, mapFloorClip(mapa)) } : null
  }

  /** A entrada do pintor desta faixa; `null` = nada nela. */
  const entradaDe = (altura: AlturaDaPintura, { floor, passos: texturas, ...entrada }: EntradaDaPinturaDeCima): EntradaDasTexturas | Promise<EntradaDasTexturas> | null => {
    const partes = partesDaPintura(altura, texturas, floor)
    if (partes.length === 0) return null
    const contadas = partes.map((parte) => {
      const conta = (abre: boolean): PecasContadas | null => (parte.tipo === 'pecas' ? contar(parte.pecas, abre, altura, entrada.mapa) : null)
      return { parte, inteiras: conta(false), queAbrem: conta(true) }
    })
    const salas = (texturas ?? []).filter((passo) => passo.tipo === 'sala' && passo.sobreOChao === true)
    const montar = (prontos: ReadonlyMap<PecasContadas, readonly PinceladaDeTextura[]>): EntradaDasTexturas => {
      const doChao = new Set<string>()
      const passosDas = (contada: PecasContadas | null, nivel: number, abre: boolean): PinceladaDeTextura[] => (contada === null ? [] : comOsCortes(prontos.get(contada) ?? [], nivel, abre, salas, doChao))
      const passos = contadas.flatMap(({ parte, inteiras, queAbrem }) => (parte.tipo === 'passo' ? [parte.passo] : [...passosDas(inteiras, parte.nivel, false), ...passosDas(queAbrem, parte.nivel, true)]))
      return { ...entrada, passos, doChao }
    }
    const listas = contadas.flatMap(({ inteiras, queAbrem }) => [...(inteiras === null ? [] : [inteiras]), ...(queAbrem === null ? [] : [queAbrem])])
    const prontas = listas.flatMap((l) => (Array.isArray(l.passos) ? [[l, l.passos] as const] : []))
    if (prontas.length === listas.length) return montar(new Map(prontas))
    return Promise.all(listas.map(async (l) => [l, await l.passos] as const)).then((contados) => montar(new Map(contados)))
  }

  const atualizar = (entrada: EntradaDaPinturaDeCima | null): void => {
    if (destruido) return
    versao += 1
    const minha = versao
    for (const altura of ALTURAS_DA_PINTURA) {
      const pintor = pintores[altura]
      const pedida = entrada === null ? null : entradaDe(altura, entrada)
      const cenaNova = cenas[altura] !== (entrada?.cena ?? null)
      cenas[altura] = entrada?.cena ?? null
      if (!(pedida instanceof Promise)) {
        pintor.atualizar(pedida)
        continue
      }
      // Cena nova com o contorno ainda contando: a pintura da anterior não fica por cima do mapa novo.
      if (cenaNova) pintor.atualizar(null)
      pedida.then(
        (contada) => {
          if (!destruido && minha === versao) pintor.atualizar(contada)
        },
        (erro: unknown) => console.warn('[pintura de cima] a conta do contorno falhou', erro),
      )
    }
  }

  const aParte = async (altura: AlturaDaPintura, entrada: EntradaDaPinturaDeCima): Promise<Container | null> => {
    const contada = await entradaDe(altura, entrada)
    return contada === null || destruido ? null : pintores[altura].pintarAParte(contada)
  }

  return {
    camadas: { sobreOChao: pintores.sobreOChao.camada, naCaverna: pintores.naCaverna.camada },
    atualizar,
    ajustarAVista: (vista) => {
      for (const altura of ALTURAS_DA_PINTURA) pintores[altura].ajustarAVista(vista)
    },
    pintarAParte: async (entrada) => {
      const [sobreOChao, naCaverna] = await Promise.all([aParte('sobreOChao', entrada), aParte('naCaverna', entrada)])
      return { sobreOChao, naCaverna }
    },
    pintarPorPartes: async (entrada, opcoesDaPintura) => {
      const daFaixa = async (altura: AlturaDaPintura): Promise<PinturaPorPartes | null> => {
        const contada = await entradaDe(altura, entrada)
        return contada === null || destruido ? null : pintores[altura].pintarPorPartes(contada, opcoesDaPintura)
      }
      const [sobreOChao, naCaverna] = await Promise.all([daFaixa('sobreOChao'), daFaixa('naCaverna')])
      return { sobreOChao, naCaverna }
    },
    destruir: () => {
      destruido = true
      for (const altura of ALTURAS_DA_PINTURA) pintores[altura].destruir()
    },
  }
}
