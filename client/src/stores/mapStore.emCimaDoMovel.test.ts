import { describe, expect, it } from 'vitest'
import { filterMapForPlayer } from '../lib/fogFilter'
import { createEmptyMap } from '../lib/mapFactory'
import { criarMovel } from '../lib/mobilia'
import { efeitoDeVersao } from '../regras/automacao/efeitos/versaoDoObjeto'
import { novoMundo } from '../regras/automacao/mundo'
import type { MapData, Prop, Region, Token } from '../types/map'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'

/**
 * OS OUTROS CAMINHOS QUE TIRAM OU ENCOLHEM O MÓVEL (23/12/2026, item 26, conselho): a borracha, "Fechar e repor", trocar o
 * tipo, a vista ou a versão, "Trocar os móveis" e apagar a sala seguem a regra do Delete (`regras/interior/oQueEstaEmCima.ts`).
 * Sem ela, o prato da mesa secreta ficava sozinho no ar e chegava à tela da jogadora.
 */

const G = 64
const loja = () => useMapStore.getState()
const mapa = (): MapData => loja().map
const movel = (tipo: 'mesa' | 'caixaReforcada' | 'pratos', id: string, x: number, y: number, resto: Partial<Prop> = {}): Prop => ({ ...criarMovel(tipo, { x: x * G, y: y * G }, G, id), ...resto })
const prato = (id: string, x: number, y: number, resto: Partial<Prop> = {}): Prop => movel('pratos', id, x, y, { width: 0.3 * G, height: 0.3 * G, ...resto })
const POCAO: Prop = { id: 'pocao', src: 'pocao.png', x: 5 * G, y: 5.5 * G, width: 20, height: 20, linkedMapPath: null, emCima: true, item: { nome: 'Poção' } }
const LARA: Token = { id: 'lara', characterId: null, name: 'Lara', x: 5 * G, y: 9 * G, size: 1, image: null }
const COPA: Region = {
  id: 'copa', tag: 'sala', fillColor: '#8a6a44', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Copa' },
  points: [{ x: G, y: 2 * G }, { x: 9 * G, y: 2 * G }, { x: 9 * G, y: 8 * G }, { x: G, y: 8 * G }],
}
/** O que a jogadora recebe: os objetos e os pinos. */
const chegam = (): string[] => {
  const dela = filterMapForPlayer(mapa(), 'p1', { p1: ['lara'] }, 1200).map
  return [...dela.props, ...dela.pins].map((p) => p.id).sort()
}
const abrir = (dono: Prop, emCima: readonly Prop[]): MapData => {
  useToastStore.setState({ toasts: [] })
  loja().loadMap({ ...createEmptyMap('m-copa', 'Copa', 20, 12, G), regions: [COPA], tokens: [LARA], props: [dono, ...emCima] })
  return mapa()
}

describe('o que está em cima do móvel que sai, encolhe ou vira outro', () => {
  it('com o móvel secreto nada chega à jogadora, por nenhum caminho, e um Ctrl+Z devolve tudo', () => {
    const mesa = movel('mesa', 'dono', 5, 5, { width: 4 * G, height: 2 * G })
    const postos = [prato('solto', 3.3, 4.3), prato('preso', 6.7, 5.7, { locked: true })]
    const pilha = movel('caixaReforcada', 'dono', 5, 5, { mobiliaVersao: 'pilha', width: 1.6 * G, height: 1.3 * G })
    const naPilha = [prato('solto', 5.6, 4.6), prato('preso', 4.4, 5.5, { locked: true })]
    const caminhos: readonly { readonly nome: string; readonly dono: Prop; readonly emCima: readonly Prop[]; readonly ficam: readonly string[]; readonly mexer: () => void }[] = [
      { nome: 'borracha', dono: mesa, emCima: postos, ficam: ['preso'], mexer: () => loja().removeProp('dono') },
      { nome: 'fechar e repor', dono: mesa, emCima: postos, ficam: ['dono', 'solto', 'preso'], mexer: () => loja().updateProp('dono', { width: 2 * G, height: G }) },
      { nome: 'tipo menor', dono: mesa, emCima: postos, ficam: ['dono', 'solto', 'preso'], mexer: () => loja().trocarTipoDoMovel('dono', 'barril') },
      { nome: 'tipo que não segura nada', dono: mesa, emCima: postos, ficam: ['dono', 'solto', 'preso'], mexer: () => loja().trocarTipoDoMovel('dono', 'tapete') },
      { nome: 'versão menor', dono: pilha, emCima: naPilha, ficam: ['dono', 'solto', 'preso'], mexer: () => loja().trocarVersaoDoMovel('dono', 'fechada') },
      // A mesa secreta foi o mestre quem escondeu: desde 24/12 o Trocar não a tira (`regras/interior/citados.ts`).
      { nome: 'trocar os móveis', dono: mesa, emCima: postos, ficam: ['dono', 'preso'], mexer: () => { loja().mobiliarSala({ salaId: 'copa', modeloId: 'quarto', modo: 'trocar', vez: 1 }, 'interior:copa:1') } },
      { nome: 'apagar a sala da planta', dono: { ...mesa, planta: { casa: 'copa' } }, emCima: postos, ficam: ['solto', 'preso'], mexer: () => loja().removeRegion('copa') },
      { nome: 'item que vira pino', dono: mesa, emCima: [POCAO], ficam: ['dono'], mexer: () => loja().trocarFormaDoItem('pocao', 'pino') },
    ]
    const vazaram = caminhos.map(({ nome, dono, emCima, mexer }) => {
      abrir(dono, emCima)
      expect({ nome, aVista: chegam() }).toEqual({ nome, aVista: ['dono', ...emCima.map((p) => p.id)].sort() })
      const daCena = new Set(abrir({ ...dono, secret: true }, emCima).props.map((p) => p.id))
      expect({ nome, antes: chegam() }).toEqual({ nome, antes: [] })
      mexer()
      return { nome, vazou: chegam().filter((id) => daCena.has(id)) }
    })
    expect(vazaram).toEqual(caminhos.map(({ nome }) => ({ nome, vazou: [] })))

    for (const { nome, dono, emCima, ficam, mexer } of caminhos) {
      const aberto = abrir({ ...dono, secret: true }, emCima)
      const daCena = new Set(aberto.props.map((p) => p.id))
      mexer()
      expect({ nome, ficam: mapa().props.map((p) => p.id).filter((id) => daCena.has(id)), passos: loja().past.length }).toEqual({ nome, ficam, passos: 1 })
      loja().undo()
      expect(mapa()).toEqual(aberto)
    }

    // A alavanca que troca a versão (o "Ao acionar") muda o mapa fora do Ctrl+Z.
    const antesDaAlavanca = novoMundo(abrir({ ...pilha, secret: true }, naPilha), 0)
    loja().loadMap(efeitoDeVersao.aplicar({ sentido: 'ida', indice: 0, atrasoS: 0, efeito: { ligado: true, alvo: 'dono', tipo: 'versao', valor: 'fechada' } }, antesDaAlavanca).mapa)
    expect(mapa().props[0].mobiliaVersao).toBeUndefined()
    expect(chegam()).toEqual([])

    // Com a mesa à vista, a borracha leva o solto, deixa o travado como estava e diz quantos ficaram.
    abrir(mesa, postos)
    loja().removeProp('dono')
    expect(mapa().props).toEqual([postos[1]])
    expect(useToastStore.getState().toasts.map((aviso) => aviso.text)).toEqual(['1 item travado ficou. Destrave para apagar.'])
  })
})
