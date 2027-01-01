import { useEffect, useMemo, useRef } from 'react'
import { CAVERNAS_PRONTAS, ESCOLHAS_DE_FABRICA, TAMANHOS_DA_PRONTA, TETO_DA_SEMENTE } from '../../regras/caverna/pronta/escolhas'
import { paraAProxima } from '../../regras/caverna/pronta/fazer'
import { soAsPartesSaoDele } from '../../regras/caverna/pronta/guardar'
import { lugarDaPronta, oQueVaiAcontecer } from '../../regras/caverna/pronta/lugar'
import { fazerACavernaPronta, outraCavernaPronta, useCavernaPronta } from '../../stores/cavernaPronta'
import { useMapStore } from '../../stores/mapStore'
import type { CavernaDoMapa, CavernaPronta, EscolhasDaPronta, Quanto, TipoDaPronta } from '../../types/mapa/caverna'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'
import { CollapsibleSection } from '../CollapsibleSection'

/** AS CAVERNAS PRONTAS NO CARTÃO: um clique faz a caverna inteira; as quatro escolhas que mais mudam ficam à vista, e o resto, em "Mais escolhas". */

const nomeDe = (tipo: TipoDaPronta): string => CAVERNAS_PRONTAS.find((c) => c.id === tipo)?.nome ?? ''

type EscolhaDeQuanto = Exclude<keyof EscolhasDaPronta, 'tamanho'>
interface LinhaDeEscolha {
  readonly campo: EscolhaDeQuanto
  readonly rotulo: string
  readonly nomes: readonly [string, string, string]
}
const A_VISTA: readonly LinhaDeEscolha[] = [
  { campo: 'saloes', rotulo: 'Salões', nomes: ['Poucos', 'Normal', 'Muitos'] },
  { campo: 'agua', rotulo: 'Água e lava', nomes: ['Nenhuma', 'Normal', 'Mais'] },
  { campo: 'luz', rotulo: 'Luz', nomes: ['Nenhuma', 'Normal', 'Mais'] },
]
const AS_OUTRAS: readonly LinhaDeEscolha[] = [
  { campo: 'abismo', rotulo: 'Abismo', nomes: ['Nenhum', 'Normal', 'Mais'] },
  { campo: 'niveis', rotulo: 'Níveis', nomes: ['Nenhum', 'Normal', 'Mais'] },
  { campo: 'pontes', rotulo: 'Pontes', nomes: ['Poucas', 'Normal', 'Mais'] },
  { campo: 'pecas', rotulo: 'Objetos', nomes: ['Nenhum', 'Normal', 'Mais'] },
  { campo: 'teias', rotulo: 'Teias de aranha', nomes: ['Nenhuma', 'Algumas', 'Muitas'] },
  { campo: 'ossadas', rotulo: 'Ossadas', nomes: ['Nenhuma', 'Uma', 'Várias'] },
]
const QUANTOS = [0, 1, 2] as const // as const: são os três valores de `Quanto`

function Escolha({ campo, rotulo, nomes }: LinhaDeEscolha) {
  const valor = useCavernaPronta((s) => s.escolhas[campo])
  const mudar = useCavernaPronta((s) => s.mudarEscolhas)
  return (
    <div className="lb-field">
      <p className="lb-label lb-cidade-titulo">{rotulo}</p>
      <GrupoDeEscolha<Quanto> rotulo={rotulo} className="lb-seg" opcaoClassName="lb-seg__option" opcoes={QUANTOS.map((v) => ({ valor: v, nome: nomes[v] }))} valor={valor} aoEscolher={(v) => mudar({ [campo]: v })} />
    </div>
  )
}

function Semente({ pronta }: { readonly pronta: CavernaPronta | undefined }) {
  const { semente, escolhas, usarSemente, usarAsDe } = useCavernaPronta()
  const jaNoCartao = pronta !== undefined && semente === pronta.semente && JSON.stringify(escolhas) === JSON.stringify(pronta.escolhas)
  return (
    <div className="lb-field">
      <label className="lb-label" htmlFor="lb-caverna-semente">Semente</label>
      <input
        id="lb-caverna-semente"
        className="lb-input"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        maxLength={String(TETO_DA_SEMENTE - 1).length}
        placeholder="Sorteia a cada caverna"
        aria-describedby="lb-caverna-semente-dica"
        value={semente ?? ''}
        onChange={(evento) => {
          const numeros = evento.target.value.replace(/[^0-9]/g, '')
          usarSemente(numeros === '' ? null : Number(numeros))
        }}
      />
      <p className="lb-field__hint lb-field__hint--fixa" id="lb-caverna-semente-dica">
        {`${pronta === undefined ? '' : `A de agora é ${pronta.semente}, ${nomeDe(pronta.tipo)}. `}O mesmo número repete a mesma caverna, com as mesmas escolhas e no mesmo mapa.`}
      </p>
      {pronta !== undefined && !jaNoCartao && <button type="button" className="lb-btn lb-btn--block" onClick={() => usarAsDe(pronta)}>Usar esta, com as escolhas dela</button>}
    </div>
  )
}

function Pergunta({ tipo, semente, caverna }: { readonly tipo: TipoDaPronta; readonly semente: number | null; readonly caverna: CavernaDoMapa }) {
  const deixar = useRef<HTMLButtonElement>(null)
  useEffect(() => deixar.current?.focus(), [])
  const soPartes = useMemo(() => soAsPartesSaoDele(caverna), [caverna])
  return (
    <div className="lb-cidade-pergunta" role="alertdialog" aria-labelledby="lb-caverna-pergunta-texto">
      <p id="lb-caverna-pergunta-texto">{`Trocar a caverna que está aqui? ${caverna.pronta === undefined ? 'Ela foi cavada à mão.' : 'Você mudou esta à mão.'} O que está trancado, a água, as luzes e os objetos que você pôs ficam nas duas trocas.`}</p>
      {soPartes && <p>Nesta, que é de uma versão antiga, só dá para guardar os salões, túneis, níveis e abismos que você mexeu, e as plantas e pedras. O que você cavou com o pincel sai.</p>}
      <button type="button" className="lb-btn lb-btn--block" onClick={() => void fazerACavernaPronta(tipo, { semente, trocar: true, guardar: true })}>Trocar e guardar o que eu mexi</button>
      <button type="button" className="lb-btn lb-btn--block" onClick={() => void fazerACavernaPronta(tipo, { semente, trocar: true })}>Trocar tudo</button>
      <button ref={deixar} type="button" className="lb-btn lb-btn--block" onClick={() => useCavernaPronta.getState().largarAPergunta()}>Deixar como está</button>
    </div>
  )
}

export function CartaoDaPronta({ caverna }: { readonly caverna: CavernaDoMapa | undefined }) {
  const { escolhas, semente, fazendo, pergunta, mudarEscolhas, voltarAoDeFabrica } = useCavernaPronta()
  const map = useMapStore((s) => s.map)
  const piso = useMapStore((s) => s.pisoAtivo)
  const { walls, regions, floor, aguas, props, width, height, grid, cidade } = map
  // Só o que muda o lugar: a ficha que anda não refaz a conta.
  const frase = useMemo(() => oQueVaiAcontecer(map, lugarDaPronta(paraAProxima(map, piso), piso, escolhas.tamanho)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [piso, escolhas.tamanho, caverna, walls, regions, floor, aguas, props, width, height, grid, cidade])
  const pronta = caverna?.pronta
  const mudou = semente !== null || JSON.stringify(escolhas) !== JSON.stringify(ESCOLHAS_DE_FABRICA)
  return (
    <>
      <div className="lb-field">
        <p className="lb-label lb-cidade-titulo" id="lb-caverna-prontas-titulo">Cavernas prontas</p>
        <div className="lb-caverna-prontas" role="group" aria-labelledby="lb-caverna-prontas-titulo" aria-busy={fazendo !== null}>
          {CAVERNAS_PRONTAS.map(({ id, nome, dica }) => (
            <button key={id} type="button" className="lb-btn" title={dica} aria-disabled={fazendo !== null} aria-describedby="lb-caverna-prontas-vai" onClick={() => void fazerACavernaPronta(id)}>
              {fazendo === id ? 'Cavando...' : nome}
            </button>
          ))}
          {pronta !== undefined && (
            <button type="button" className="lb-btn" title={`Outra ${nomeDe(pronta.tipo)}, com outra semente`} aria-disabled={fazendo !== null} onClick={() => void outraCavernaPronta(pronta.tipo)}>Outra</button>
          )}
        </div>
        <p className="lb-field__hint lb-field__hint--fixa" id="lb-caverna-prontas-vai">{frase}</p>
      </div>
      {pergunta !== null && pergunta.caverna === caverna && <Pergunta tipo={pergunta.tipo} semente={pergunta.semente} caverna={caverna} />}
      <div className="lb-field">
        <p className="lb-label lb-cidade-titulo">Tamanho</p>
        <GrupoDeEscolha<number> rotulo="Tamanho" className="lb-seg lb-caverna-tamanhos" opcaoClassName="lb-seg__option" opcoes={TAMANHOS_DA_PRONTA} valor={escolhas.tamanho} aoEscolher={(tamanho) => mudarEscolhas({ tamanho })} />
      </div>
      {A_VISTA.map((linha) => <Escolha key={linha.campo} {...linha} />)}
      <CollapsibleSection id="caverna-escolhas" title="Mais escolhas" defaultOpen={false} headingLevel={3} lazy>
        {AS_OUTRAS.map((linha) => <Escolha key={linha.campo} {...linha} />)}
        <p className="lb-field__hint">Teias e ossadas são enfeite. Escadas e pontes nascem sempre onde faltaria caminho.</p>
        <Semente pronta={pronta} />
      </CollapsibleSection>
      {mudou && <button type="button" className="lb-btn lb-btn--block" onClick={voltarAoDeFabrica}>Voltar ao de fábrica</button>}
    </>
  )
}
