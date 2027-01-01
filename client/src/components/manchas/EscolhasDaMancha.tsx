import { useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import { COR_PADRAO_DO_GAS } from '../../regras/gas'
import { pinceladasDaMancha, type Mancha, type ManchaPintada } from '../../regras/manchas/achar'
import { efeitoDaMancha, type EfeitoDaMancha } from '../../regras/manchas/mexer'
import { mudarAMancha, NOME_DO_EFEITO } from '../../stores/manchaEscolhida'
import { assinarTexturas, listarTexturas } from '../../texturas/catalogo'
import type { MapData } from '../../types/map'
import { EscolhaDeCorDoAmbiente } from '../EscolhaDeCorDoAmbiente'
import { MiniaturaDoCatalogo } from '../texturas/MiniaturaDoCatalogo'
import '../TexturasControls.css'
import './manchas.css'

/** A cor de sempre da bruma do dia e da fumaça: a amostra do "Normal". */
const COR_DE_SEMPRE: Readonly<Partial<Record<EfeitoDaMancha, string>>> = { neblina: '#e0e6eb', fumaca: '#363534' }
const EFEITOS: readonly EfeitoDaMancha[] = ['neblina', 'chuva', 'brasas', 'neve', 'folhas', 'fumaca']
const COLUNAS = 4
const semAcento = (texto: string): string => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** A biblioteca inteira, cada forma num cartão, com a busca por nome. */
function OutraTextura({ mancha, map, piso }: { readonly mancha: ManchaPintada; readonly map: MapData; readonly piso: number }) {
  const catalogo = useSyncExternalStore(assinarTexturas, listarTexturas)
  const [busca, setBusca] = useState('')
  const grade = useRef<HTMLDivElement>(null)
  const [primeira] = pinceladasDaMancha(map, piso, mancha)
  const atual = primeira !== undefined && 'textura' in primeira ? primeira.textura : null
  const opcoes = useMemo(() => {
    const procura = semAcento(busca.trim())
    const todas = [
      ...(map.texturasImportadas ?? []).map((t) => ({ id: t.id, nome: t.nome, imagem: t.imagem, textura: null })),
      ...catalogo.map((t) => ({ id: t.id, nome: t.forma === undefined ? t.nome : `${t.nome}, ${t.forma.nome}`, imagem: null, textura: t })),
    ]
    return procura === '' ? todas : todas.filter((t) => semAcento(t.nome).includes(procura))
  }, [busca, catalogo, map.texturasImportadas])

  // As setas só andam: cada escolha é um passo do desfazer, e quem escolhe é o clique, o Enter ou o Espaço.
  const navegar = (evento: KeyboardEvent<HTMLDivElement>): void => {
    const passo: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLUNAS, ArrowUp: -COLUNAS }
    if (!(evento.key in passo)) return
    evento.preventDefault()
    evento.stopPropagation()
    const botoes = [...(grade.current?.querySelectorAll('button') ?? [])]
    const onde = botoes.findIndex((b) => b === document.activeElement)
    botoes[Math.max(0, Math.min(botoes.length - 1, onde + passo[evento.key]))]?.focus()
  }
  const comTab = Math.max(0, opcoes.findIndex((o) => o.id === atual))
  return (
    <>
      <input className="lb-input" type="search" aria-label="Procurar textura" placeholder="Procurar textura" value={busca} onChange={(evento) => setBusca(evento.target.value)} />
      <div ref={grade} className="lb-mancha__grade" role="radiogroup" aria-label="Outra textura" onKeyDown={navegar}>
        {opcoes.map(({ id, nome, imagem, textura }, i) => (
          <button key={id} type="button" role="radio" aria-checked={id === atual} tabIndex={i === comTab ? 0 : -1} className="lb-texturas__opcao" title={nome} onClick={() => mudarAMancha({ textura: id })}>
            {textura === null ? <img className="lb-texturas__miniatura" src={imagem ?? undefined} alt="" draggable={false} /> : <MiniaturaDoCatalogo textura={textura} />}
            <span className="lb-texturas__nome">{nome}</span>
          </button>
        ))}
      </div>
      {opcoes.length === 0 && <p className="lb-field__hint">Nenhuma textura com esse nome.</p>}
    </>
  )
}

function OutroClima({ mancha, map, piso }: { readonly mancha: ManchaPintada; readonly map: MapData; readonly piso: number }) {
  const efeito = efeitoDaMancha(map, mancha)
  const [primeira] = pinceladasDaMancha(map, piso, mancha)
  const corDeSempre = efeito === null ? undefined : COR_DE_SEMPRE[efeito]
  return (
    <>
      <div className="lb-seg lb-seg--grid" role="radiogroup" aria-label="Outro clima">
        {EFEITOS.map((qual) => (
          <button key={qual} type="button" role="radio" aria-checked={efeito === qual} className="lb-seg__option" onClick={() => mudarAMancha({ efeito: qual })}>
            {NOME_DO_EFEITO[qual]}
          </button>
        ))}
      </div>
      {corDeSempre !== undefined && (
        <EscolhaDeCorDoAmbiente rotulo="Cor" semCor="Normal" corDeSempre={corDeSempre} cor={primeira !== undefined && 'cor' in primeira ? (primeira.cor ?? null) : null} onChange={(cor) => mudarAMancha({ cor }, 'cor')} />
      )}
    </>
  )
}

/** As escolhas do Trocar, ao lado da barrinha. Esc fecha e devolve o foco a ela. */
export function EscolhasDaMancha({ mancha, map, piso, fechar }: { readonly mancha: Mancha; readonly map: MapData; readonly piso: number; readonly fechar: () => void }) {
  const caixa = useRef<HTMLDivElement>(null)
  const gas = mancha.onde === 'gas' ? map.gas?.gases.find((g) => g.id === mancha.gas) : undefined
  const noEsc = (evento: KeyboardEvent<HTMLDivElement>): void => {
    if (evento.key !== 'Escape') return
    evento.preventDefault()
    evento.stopPropagation()
    caixa.current?.parentElement?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()
    fechar()
  }
  return (
    <div ref={caixa} className="lb-mancha" role="group" aria-label="Trocar a mancha" onKeyDown={noEsc}>
      {mancha.onde === 'texturas' && <OutraTextura mancha={mancha} map={map} piso={piso} />}
      {(mancha.onde === 'neblinaPintada' || mancha.onde === 'ambientePintado') && <OutroClima mancha={mancha} map={map} piso={piso} />}
      {gas !== undefined && <EscolhaDeCorDoAmbiente rotulo="Cor do gás" semCor="Padrão" corDeSempre={COR_PADRAO_DO_GAS} cor={gas.cor === COR_PADRAO_DO_GAS ? null : gas.cor} onChange={(cor) => mudarAMancha({ cor }, 'cor')} />}
    </div>
  )
}
