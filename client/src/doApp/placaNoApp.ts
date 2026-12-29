/**
 * A PLACA DE PRESSÃO no app do mestre (29/12/2026; regra em `regras/placa/`): vigia a cena aberta e as de fundo e, quando alguém pisa,
 * afunda a placa e roda a lista "Ao acionar" dela pelo mesmo motor da alavanca. Tudo sai fora do Ctrl+Z (é o mundo que anda), com o
 * "Desfazer" no aviso.
 *
 * - Quem passa correndo conta: a placa afunda por um instante e volta.
 * - O que o mestre arrasta conta só onde ele solta: arrastar não é andar.
 * - A escondida aparece quando o pé de um jogador a afunda, salvo se o mestre mandou continuar escondida.
 */
import { ehFichaDeJogador } from '../components/vida/soltarJeito'
import { mudam, mudaram } from '../net/ponte/automacaoNaPonte'
import { emperraAgora } from '../regras/automacao/condicao'
import { comPlaca, modoDaPlaca, placaApertada, placaGasta, placaLigada } from '../regras/placa/estado'
import { passaramPelaPlaca, pesosNaPlaca, type PesoNaPlaca } from '../regras/placa/pesos'
import { useAdventureStore } from '../stores/adventureStore'
import { gestoEmCurso } from '../stores/mapa/gesto'
import { useMapStore } from '../stores/mapStore'
import { useToastStore, type ToastAction } from '../stores/toastStore'
import type { MapData, Prop, Token } from '../types/map'
import { apertarPelaPlaca, donoDaFicha, estadosDaAventura, fichasDaSalaAberta, mapaDaCena, recadoPara, soltarPelaPlaca } from './automacaoNoApp'

/** Quanto a placa fica afundada quando alguém só passou por cima. */
const PASSADA_MS = 700
/** Uma placa pode mexer no que outra pesa: relê a cena até assentar, e para aqui se não assentar. */
const VOLTAS_MAX = 8
const ESPERA_DO_GESTO_MS = 60
const MS_POR_S = 1000
const GRUPO = 'Placas de pressão'
const CEDEU = 'O chão cedeu sob os seus pés.'

/** As placas ligadas da cena, lembradas pela lista de objetos: a cena sem placa sai logo. */
const placasPorLista = new WeakMap<readonly Prop[], readonly string[]>()
function placasLigadas({ props }: MapData): readonly string[] {
  const lembradas = placasPorLista.get(props)
  if (lembradas !== undefined) return lembradas
  const ids = props.filter(placaLigada).map((p) => p.id)
  placasPorLista.set(props, ids)
  return ids
}

/** "Bia pisou na placa" e "Barril em cima da placa". */
function oQueHouve({ tipo, nome }: PesoNaPlaca, placa: string): string {
  if (tipo === 'jogador' || tipo === 'npc') return `${nome === '' ? 'Alguém' : nome} pisou na ${placa}`
  return `${nome === '' ? 'Algo' : nome.charAt(0).toUpperCase() + nome.slice(1)} em cima da ${placa}`
}

/** Começa a vigiar; devolve o parar. */
export function vigiarAsPlacas(): () => void {
  /** O último mapa conferido de cada cena. Sem ele, só conta quem está em cima, nunca quem passou. */
  const visto = new Map<string, MapData>()
  const passando = new Map<string, ReturnType<typeof setTimeout>>()
  const rodouEm = new Map<string, number>()
  const avisos = new Map<string, string>()
  const sujas = new Set<string | undefined>()
  let rodando = false
  let esperaDoGesto: ReturnType<typeof setTimeout> | undefined

  const gravar = (sceneId: string | undefined, id: string, mudar: (prop: Prop) => Prop): void => {
    const transform = (map: MapData): MapData => {
      const antes = map.props.find((p) => p.id === id)
      const depois = antes === undefined ? undefined : mudar(antes)
      return antes === depois ? map : { ...map, props: map.props.map((p) => (p === antes && depois !== undefined ? depois : p)) }
    }
    if (sceneId === undefined) useMapStore.getState().applyPlayerChange(transform)
    else useAdventureStore.getState().applyPlayerChangeToBackgroundScene(sceneId, transform)
  }

  const calarAviso = (chave: string): void => {
    const id = avisos.get(chave)
    avisos.delete(chave)
    if (id !== undefined) useToastStore.getState().dismiss(id)
  }
  const avisar = (chave: string, texto: string, actions: ToastAction[]): void => {
    avisos.set(chave, useToastStore.getState().push('info', texto, null, { actions, grupo: GRUPO, sempreEmCaixa: true, chave: `placa:${chave}` }))
  }

  const rodar = (sceneId: string | undefined, placa: Prop, chave: string, quem: PesoNaPlaca): void => {
    const { automacao } = placa
    if (automacao === undefined || automacao.quem === 'mestre' || automacao.efeitos.length === 0) return
    const enquanto = modoDaPlaca(placa) === 'enquanto'
    const ultima = rodouEm.get(chave)
    if (!enquanto && ultima !== undefined && Date.now() - ultima < automacao.travaS * MS_POR_S) return
    const dono = quem.tipo === 'jogador' ? donoDaFicha(quem.id) : undefined
    const { emperrada } = automacao
    // Só por estado: a mochila de quem pisou não chega aqui.
    if (emperrada?.quando.tipo === 'estado' && emperraAgora(emperrada, estadosDaAventura(), [])) {
      if (emperrada.fraseAoJogador) recadoPara(dono, emperrada.frase)
      return
    }
    const onde = { acionavel: { tipo: 'objeto' as const, id: placa.id }, ...(sceneId === undefined ? {} : { sceneId }) }
    const agir = (): void => {
      rodouEm.set(chave, Date.now())
      const feita = apertarPelaPlaca(onde, enquanto, dono)
      if (feita === null) return
      avisar(chave, `${oQueHouve(quem, feita.nome)}: ${mudaram(feita.quantas)}.`, [{ label: 'Desfazer', run: feita.desfazer }])
    }
    if (automacao.quem !== 'aprova') {
      agir()
      return
    }
    const ligados = automacao.efeitos.filter(({ ligado }) => ligado).length
    avisar(chave, `${oQueHouve(quem, 'placa de pressão')}. Deixar? ${mudam(ligados)}.`, [
      {
        label: 'Deixar',
        run: () => {
          // Enquanto o mestre pensava, o peso pode ter saído, ou a cena ter mudado: "enquanto" só vale com a placa ainda afundada.
          const agora = mapaDaCena(sceneId)?.props.find((p) => p.id === placa.id)
          if (agora !== undefined && placaLigada(agora) && (!enquanto || placaApertada(agora))) agir()
        },
      },
      { label: 'Recusar', run: () => {} },
    ])
  }

  const afundar = (sceneId: string | undefined, map: MapData, placa: Prop, chave: string, pesos: readonly PesoNaPlaca[], passaram: readonly PesoNaPlaca[]): void => {
    const todos = [...pesos, ...passaram]
    const jogador = todos.find(({ tipo }) => tipo === 'jogador')
    const quem = jogador ?? todos[0]
    if (quem === undefined) return
    const revela = placa.secret === true && placa.placa?.naoAparece !== true && jogador !== undefined
    gravar(sceneId, placa.id, (p) => {
      const { secret: _escondida, ...aVista } = comPlaca(p, true)
      return revela ? aVista : comPlaca(p, true)
    })
    if (pesos.length === 0) {
      clearTimeout(passando.get(chave))
      passando.set(chave, setTimeout(() => {
        passando.delete(chave)
        reconferir(map.id)
      }, PASSADA_MS))
    }
    if (revela) recadoPara(donoDaFicha(jogador.id), CEDEU)
    rodar(sceneId, placa, chave, quem)
  }

  const soltar = (sceneId: string | undefined, placa: Prop, chave: string): void => {
    gravar(sceneId, placa.id, (p) => comPlaca(p, false))
    if (modoDaPlaca(placa) !== 'enquanto' || placa.automacao?.quem === 'mestre') return
    calarAviso(chave)
    soltarPelaPlaca({ acionavel: { tipo: 'objeto', id: placa.id }, ...(sceneId === undefined ? {} : { sceneId }) })
  }

  const conferirCena = (sceneId: string | undefined): void => {
    const map = mapaDaCena(sceneId)
    if (map === null) return
    if (sceneId === undefined && gestoEmCurso()) {
      visto.delete(map.id)
      esperaDoGesto ??= setTimeout(() => {
        esperaDoGesto = undefined
        conferir(undefined)
      }, ESPERA_DO_GESTO_MS)
      return
    }
    const antes = visto.get(map.id)
    if (antes === map) return
    visto.set(map.id, map)
    if (antes !== undefined && antes.tokens === map.tokens && antes.props === map.props && antes.trens === map.trens) return
    const fichasDeFora = fichasDaSalaAberta()
    const ehJogador = (ficha: Token): boolean => ehFichaDeJogador(ficha) || fichasDeFora.has(ficha.id)
    for (const id of placasLigadas(map)) {
      // A de agora: a placa anterior desta mesma volta pode ter mexido nela.
      const agora = mapaDaCena(sceneId)
      const placa = agora?.props.find((p) => p.id === id)
      if (agora === null || placa === undefined || !placaLigada(placa)) continue
      const chave = `${map.id}|${id}`
      const pesos = pesosNaPlaca(agora, placa, ehJogador)
      if (!placaApertada(placa)) afundar(sceneId, map, placa, chave, pesos, antes === undefined ? [] : passaramPelaPlaca(antes, map, placa, ehJogador))
      else if (pesos.length === 0 && !passando.has(chave) && !placaGasta(placa)) soltar(sceneId, placa, chave)
    }
  }

  function conferir(sceneId: string | undefined): void {
    sujas.add(sceneId)
    if (rodando) return
    rodando = true
    try {
      for (let volta = 0; volta < VOLTAS_MAX && sujas.size > 0; volta += 1) {
        const destaVolta = [...sujas]
        sujas.clear()
        for (const cena of destaVolta) conferirCena(cena)
      }
    } finally {
      sujas.clear()
      rodando = false
    }
  }

  /** Confere de novo a cena deste mapa, onde ela estiver agora: o mestre pode ter trocado de cena no meio. */
  function reconferir(mapaId: string): void {
    visto.delete(mapaId)
    if (useMapStore.getState().map.id === mapaId) conferir(undefined)
    else for (const [sceneId, slot] of Object.entries(useAdventureStore.getState().cache)) if (slot.status === 'ok' && slot.map.id === mapaId) conferir(sceneId)
  }

  const paraCena = useMapStore.subscribe(({ map, past }, { map: antes, past: passado }) => {
    if (map === antes) return
    // Um passo do Ctrl+Z é do mestre: ele pôs a ficha ali, ela não andou.
    if (past.length !== passado.length || past.at(-1) === antes) visto.delete(map.id)
    conferir(undefined)
  })
  const paraFundo = useAdventureStore.subscribe(({ cache }, { cache: antes }) => {
    if (cache === antes) return
    const aberta = useMapStore.getState().map.id
    for (const [sceneId, slot] of Object.entries(cache)) if (slot !== antes[sceneId] && slot.status === 'ok' && slot.map.id !== aberta) conferir(sceneId)
  })
  conferir(undefined)

  return () => {
    paraCena()
    paraFundo()
    clearTimeout(esperaDoGesto)
    for (const relogio of passando.values()) clearTimeout(relogio)
  }
}
