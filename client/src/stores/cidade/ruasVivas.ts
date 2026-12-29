/**
 * AS RUAS VIVAS (P31): o Caminho puxado, mudado ou apagado com as ferramentas de sempre também abre espaço nas casas, igual
 * à Rua da ferramenta Bairro. As casas entram no mesmo passo do desfazer do Caminho.
 */
import { ruaDoMestre, serveDeRua } from '../../regras/cidade/ruas'
import type { RuaDaCena } from '../../regras/cidade/terreno'
import type { FloorPiece } from '../../types/map'
import { gestoEmCurso } from '../mapa/gesto'
import { mapChangeCause, useMapStore } from '../mapStore'
import { fazerNaCidade } from './fazerACidade'

/** Com a mão ainda no arrasto, espera isto e olha de novo. */
const OLHAR_DE_NOVO_MS = 60

const mesmoTraco = (a: RuaDaCena | null, b: RuaDaCena | null): boolean =>
  a === b || (a !== null && b !== null && a.largura === b.largura && a.linha.length === b.linha.length && a.linha.every(([x, y], i) => x === b.linha[i][0] && y === b.linha[i][1]))

/** O que mudou de lugar ou de largura entre dois chãos. Trocar só o material não mexe em casa. */
function ruasQueMudaram(antes: readonly FloorPiece[], agora: readonly FloorPiece[], grade: number): { readonly sairam: RuaDaCena[]; readonly entraram: string[] } {
  const deAntes = new Map(antes.map((p) => [p.id, p]))
  const deAgora = new Map(agora.map((p) => [p.id, p]))
  const rua = (p: FloorPiece | undefined): RuaDaCena | null => (p === undefined || !serveDeRua(p) ? null : ruaDoMestre(p, grade))
  const sairam: RuaDaCena[] = []
  const entraram: string[] = []
  for (const id of new Set([...deAntes.keys(), ...deAgora.keys()])) {
    if (deAntes.get(id) === deAgora.get(id)) continue
    const [velha, nova] = [rua(deAntes.get(id)), rua(deAgora.get(id))]
    if (mesmoTraco(velha, nova)) continue
    if (velha !== null) sairam.push(velha)
    if (nova !== null) entraram.push(id)
  }
  return { sairam, entraram }
}

/** Liga a escuta; devolve o desligar. */
export function ligarRuasVivas(): () => void {
  /** O chão antes da primeira mudança que as casas ainda não acompanharam. */
  let antesDeTudo: readonly FloorPiece[] | null = null
  let edicao = 0
  let relogio: ReturnType<typeof setTimeout> | null = null

  function esquecer(): void {
    antesDeTudo = null
    edicao += 1
  }

  function olhar(): void {
    relogio = null
    const { map, past } = useMapStore.getState()
    if (antesDeTudo === null || map.cidade === undefined) return
    if (gestoEmCurso()) {
      relogio = setTimeout(olhar, OLHAR_DE_NOVO_MS)
      return
    }
    const { sairam, entraram } = ruasQueMudaram(antesDeTudo, map.floor, map.cidade.grade)
    if (sairam.length + entraram.length === 0) {
      esquecer()
      return
    }
    const desta = edicao
    fazerNaCidade({ tipo: 'ruasMudaram', antes: sairam.map(({ linha, largura }) => ({ linha, largura })), agora: entraram }, {
      noPasso: past,
      vale: () => edicao === desta,
      aoAcabar: () => {
        if (edicao === desta) antesDeTudo = null
      },
    })
  }

  const parar = useMapStore.subscribe((s, antes) => {
    if (s.map === antes.map) return
    // Desfazer devolve a rua e as casas juntas: a conta que ainda corria não vale mais.
    if (s.map.id !== antes.map.id || mapChangeCause(s, antes) === 'history') esquecer()
    else if (s.map.floor !== antes.map.floor && s.map.cidade !== undefined && s.map.cidade === antes.map.cidade) {
      antesDeTudo ??= antes.map.floor
      edicao += 1
      relogio ??= setTimeout(olhar, 0)
    }
  })
  return () => {
    parar()
    if (relogio !== null) clearTimeout(relogio)
  }
}
