import { Container, Graphics, Text } from 'pixi.js'
import type { Caixa } from '../../lib/texturas'
import { dentroDoPredio, type PredioDaObra } from '../../regras/cidade/imperio/tetosDasObras'
import { lugaresComNome, placaNosPontos } from '../../regras/construtor/nomes'
import type { MapData } from '../../types/map'
import { theme } from '../../theme'

/**
 * O NOME DO MONUMENTO NO MAPA (P57), numa plaquinha de pedra clara em cima do prédio principal. No mestre sai do monumento, e o que os
 * jogadores não veem fica esmaecido; na jogadora sai da parte que ela conhece. A letra tem tamanho de tela, e a plaquinha maior que o
 * monumento some: de longe os nomes não se amontoam. O bairro, a rua e a praça a que o mestre deu nome usam a mesma plaquinha.
 */
export interface NomeDoMonumento {
  readonly texto: string
  readonly x: number
  readonly y: number
  /** O lado maior do monumento, em px do mundo. */
  readonly lado: number
  readonly esmaecido: boolean
}

export interface NomesDosMonumentos {
  readonly no: Container
  /** O nome em cima de um prédio aberto espera ele fechar. */
  mostrar: (nomes: readonly NomeDoMonumento[], abertos: readonly PredioDaObra[]) => void
  /** Quantos px de tela vale um px do mundo. */
  ajustarOZoom: (vista: Caixa | null, larguraDaTela: number) => void
}

const [LETRA, RESPIRO, CANTO, ESMAECIDO] = [14, 8, 4, 0.55]
/** A rua e a praça pequenas, e o pedaço que ela mal viu: o nome aparece como se o lugar tivesse isto, em casas. */
const MENOR_LUGAR = 10
const [PEDRA, TINTA] = [0xc9c1ac, 0x1d2026]

export function nomesDaCidade(map: MapData): readonly NomeDoMonumento[] {
  if (map.cidade !== undefined) {
    const { grade, monumentos = [], construtor } = map.cidade
    const lugares = (construtor === undefined ? [] : lugaresComNome(construtor)).map(({ nome, conhecida, pontos }): NomeDoMonumento => {
      const { x, y, lado } = placaNosPontos(pontos)
      return { texto: nome, x: x * grade, y: y * grade, lado: Math.max(lado, MENOR_LUGAR) * grade, esmaecido: !conhecida }
    })
    return [...lugares, ...monumentos.flatMap((m) => (m.nome === undefined ? [] : [{ texto: m.nome, x: m.x * grade, y: m.y * grade, lado: Math.max(m.w, m.d) * grade, esmaecido: m.nomeEscondido === true }]))]
  }
  const grade = map.gradeDasCasas ?? map.grid
  const lugares = (map.nomesVistos ?? []).map(({ nome, x, y, lado }): NomeDoMonumento => ({ texto: nome, x, y, lado: Math.max(lado, MENOR_LUGAR * grade), esmaecido: false }))
  return [...lugares, ...(map.casasVistas ?? []).flatMap(({ nome, c: [x, y], o }) => (nome === undefined || o === undefined ? [] : [{ texto: nome, x: x * grade, y: y * grade, lado: Math.max(o[0][4], o[0][5]) * grade, esmaecido: false }]))]
}

function plaquinha({ texto, x, y, esmaecido }: NomeDoMonumento): { readonly no: Container; readonly largura: number } {
  const letras = new Text({ text: texto, style: { fontFamily: theme.font.utility, fontSize: LETRA, fontWeight: '600', fill: TINTA } })
  letras.anchor.set(0.5)
  const [largura, altura] = [letras.width + RESPIRO * 2, letras.height + RESPIRO / 2]
  const no = new Container({ label: 'nomeDoMonumento', x, y, alpha: esmaecido ? ESMAECIDO : 1 })
  no.addChild(new Graphics().roundRect(-largura / 2, -altura / 2, largura, altura, CANTO).fill(PEDRA), letras)
  return { no, largura }
}

export function criarNomesDosMonumentos(): NomesDosMonumentos {
  const no = new Container({ label: 'nomesDosMonumentos', eventMode: 'none' })
  let feitos = ''
  let placas: { readonly nome: NomeDoMonumento; readonly no: Container; readonly largura: number }[] = []
  let abertos: readonly PredioDaObra[] = []
  let zoom = 1
  const arrumar = (): void => {
    for (const p of placas) {
      p.no.visible = p.largura <= p.nome.lado * zoom && !abertos.some((a) => dentroDoPredio(a, p.nome))
      p.no.scale.set(1 / zoom)
    }
  }
  return {
    no,
    mostrar(nomes, agora) {
      const chave = JSON.stringify(nomes)
      if (chave === feitos && agora === abertos) return
      abertos = agora
      if (chave !== feitos) {
        feitos = chave
        for (const p of no.removeChildren()) p.destroy({ children: true })
        placas = nomes.map((nome) => ({ nome, ...plaquinha(nome) }))
        if (placas.length > 0) no.addChild(...placas.map((p) => p.no))
      }
      arrumar()
    },
    ajustarOZoom(vista, larguraDaTela) {
      const novo = vista === null || larguraDaTela <= 0 ? 1 : larguraDaTela / Math.max(1, vista.maxX - vista.minX)
      if (novo === zoom || !Number.isFinite(novo) || novo <= 0) return
      zoom = novo
      if (placas.length > 0) arrumar()
    },
  }
}
