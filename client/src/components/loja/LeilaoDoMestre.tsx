/** O LEILÃO na mão do mestre: a coisa vai ao martelo pela aba Coisa, e o que corre agora aparece junto da loja ao vivo, com o que só ele vê. */
import { useState } from 'react'
import { precoEmMoedas } from '../../lib/loja'
import { Icone } from '../../loja/Icone'
import type { LeilaoAoVivo } from '../../regras/loja/aoVivo'
import { casaCompleta } from '../../regras/loja/casa'
import type { RegrasDaLoja } from '../../regras/loja/escolhas'
import { NPCS_NO_LEILAO_MAX } from '../../regras/loja/leilao'
import { ponteDaLoja } from '../../stores/lojaAoVivoStore'
import type { LojaItem } from '../../types/map'
import type { LojaDoMestre } from '../../types/mapa/loja'
import { Campo } from './campos'
import type { Avisar } from './tipos'

const NOME_DO_NPC_MAX = 40
const SEGUNDOS: readonly [number, number] = [5, 120]
const SEM_SALA = 'Abra a sala para levar uma peça ao martelo.'
const SEM_NOME = 'Alguém de fora'
const inteiro = (texto: string): number => Math.max(0, Math.round(Number(texto) || 0))

export function PorEmLeilao({ pinId, item, loja, regras, correndo, avisar }: { pinId: string; item: LojaItem; loja: LojaDoMestre; regras: RegrasDaLoja; correndo: boolean; avisar: Avisar }) {
  const [minimo, setMinimo] = useState(String(precoEmMoedas(item) || 1))
  const [passo, setPasso] = useState(String(casaCompleta(loja.vitrine.casa).leilao.passo))
  const [segundos, setSegundos] = useState(String(regras.leilao.valor))
  const [npcs, setNpcs] = useState<readonly { nome: string; teto: string }[]>([])
  const mudaNpc = (i: number, x: Partial<{ nome: string; teto: string }>): void => setNpcs(npcs.map((n, j) => (j === i ? { ...n, ...x } : n)))
  const abrir = (): void => {
    const ponte = ponteDaLoja()
    const erro = ponte === null ? SEM_SALA : ponte.leilaoNaLoja(pinId, {
      t: 'abrir', m: item.id, minimo: inteiro(minimo), passo: inteiro(passo), segundos: Math.min(SEGUNDOS[1], Math.max(SEGUNDOS[0], inteiro(segundos))),
      npcs: npcs.filter((n) => inteiro(n.teto) > 0).map((n) => ({ nome: n.nome.trim() || SEM_NOME, teto: inteiro(n.teto) })),
    })
    avisar(erro ?? `${item.nome} está no martelo.`, erro !== null)
  }
  return (
    <details className="ao-martelo">
      <summary className="bloco__mais">Pôr em leilão</summary>
      <form className="ao-martelo__corpo" onSubmit={(e) => {
        e.preventDefault()
        abrir()
      }}>
        <div className="valores-da-casa__tres">
          <Campo rotulo="Começa em"><input type="number" min={1} className="gr-texto" value={minimo} onChange={(e) => setMinimo(e.target.value)} /></Campo>
          <Campo rotulo="Sobe de"><input type="number" min={1} className="gr-texto" value={passo} onChange={(e) => setPasso(e.target.value)} /></Campo>
          <Campo rotulo="Segundos"><input type="number" min={SEGUNDOS[0]} max={SEGUNDOS[1]} className="gr-texto" value={segundos} onChange={(e) => setSegundos(e.target.value)} /></Campo>
        </div>
        {npcs.map((npc, i) => (
          // A posição é a identidade: a lista só cresce no fim, e tirar uma refaz as de baixo.
          <div key={i} className="de-fora" role="group" aria-label={`Quem dá lance por você, ${i + 1}`}>
            <Campo rotulo="Quem também dá lance"><input className="gr-texto" maxLength={NOME_DO_NPC_MAX} placeholder={SEM_NOME} value={npc.nome} onChange={(e) => mudaNpc(i, { nome: e.target.value })} /></Campo>
            <label className="gr-campo de-fora__teto" title="Só você vê">
              <span className="gr-campo__rot"><Icone nome="oculto" />Vai até</span>
              <input type="number" min={0} className="gr-texto" value={npc.teto} onChange={(e) => mudaNpc(i, { teto: e.target.value })} />
            </label>
            <button type="button" className="gr-bt gr-bt--mini gr-bt--so-ic" aria-label="Tirar quem dá lance" onClick={() => setNpcs(npcs.filter((_, j) => j !== i))}><Icone nome="lixo" /></button>
          </div>
        ))}
        <button type="button" className="gr-bt gr-bt--mini" disabled={npcs.length >= NPCS_NO_LEILAO_MAX} onClick={() => setNpcs([...npcs, { nome: '', teto: '' }])}><Icone nome="mais" />Alguém de fora também quer</button>
        <button type="submit" className="gr-bt gr-bt--primario" disabled={correndo}>{correndo ? 'Já há uma peça no martelo' : 'Começar o leilão'}</button>
        <p className="gr-nota">O martelo bate depois desse tempo sem lance. Quem vê a loja no mapa pode dar lance.</p>
      </form>
    </details>
  )
}

export function LeilaoNoAr({ pinId, leilao: { coisa, naFrente, minimo, lances, npcs, disputa }, avisar }: { pinId: string; leilao: LeilaoAoVivo; avisar: Avisar }) {
  const pedir = (t: 'bater' | 'cancelar', feito: string): void => {
    const ponte = ponteDaLoja()
    const erro = ponte === null ? SEM_SALA : ponte.leilaoNaLoja(pinId, { t })
    avisar(erro ?? feito, erro !== null)
  }
  return (
    <article className="dela no-martelo" aria-label={disputa ? 'Disputa pela última' : 'Leilão'}>
      <header>
        <h3>{disputa ? 'Disputa' : 'No martelo'}: {coisa}</h3>
      </header>
      <p className="dela__faz dela__faz--forte">{naFrente === null ? `Sem lance. Começa em ${minimo}.` : `${naFrente.nome} na frente, com ${naFrente.valor}.`}</p>
      {lances.length > 1 && <p className="dela__faz">Antes: {lances.slice(-4, -1).reverse().map((l) => `${l.nome} ${l.valor}`).join(', ')}</p>}
      {npcs.map((npc, i) => <p key={i} className="no-martelo__teto" title="Só você vê"><Icone nome="oculto" />{npc.nome} vai até {npc.teto}</p>)}
      <div className="dela__faz-la">
        <button type="button" className="gr-bt gr-bt--mini gr-bt--primario" onClick={() => pedir('bater', 'O martelo bateu.')}>Bater agora</button>
        <button type="button" className="gr-bt gr-bt--mini" onClick={() => pedir('cancelar', `${coisa} voltou para a vitrine.`)}>Cancelar</button>
      </div>
    </article>
  )
}
