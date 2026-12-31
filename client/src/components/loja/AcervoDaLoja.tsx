/**
 * O ACERVO AO LADO DA VITRINE: o de verdade, com as pastas do mestre. Clicar põe uma na loja, arrastar escolhe o lugar, a pasta inteira vai de
 * uma vez, e a busca com Enter serve a quem já sabe o nome. Uma imagem do computador vira coisa do Acervo na hora.
 */
import { useDeferredValue, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import type { ItemDoCatalogo } from '../../lib/acervoDeItens'
import { pastasPorPai, type PastaDeItens } from '../../lib/pastasDosItens'
import { FotoDaCoisa } from '../../loja/FotoDaCoisa'
import { Icone } from '../../loja/Icone'
import type { NaMao } from '../../loja/palco/arrasto'
import type { Fotos } from '../../loja/palco/fotos'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { itemCasaNaBusca, palavrasDaBusca, textosDeBusca } from '../BuscaDoAcervoDeItens'
import { coisaDoAcervo, type Avisar, type Carga } from './tipos'

const LADO = 54
/** Quantas aparecem por pasta antes do "Mostrar mais": o Acervo pode ter centenas. */
const POR_VEZ = 60

interface Props {
  fotos: Fotos
  /** Os ids do Acervo que já estão na loja. */
  naLoja: ReadonlySet<string>
  /** `de`: o quadro de onde a coisa sai voando. */
  aoPor: (coisas: readonly ItemDoCatalogo[], de?: HTMLCanvasElement | null) => void
  aoPorEmPrateleira: (nome: string, coisas: readonly ItemDoCatalogo[]) => void
  aoArquivos: (arquivos: readonly File[]) => void
  comecarArrasto: (e: PointerEvent, pegar: () => NaMao<Carga> | null) => void
  avisar: Avisar
}

export function AcervoDaLoja({ fotos, naLoja, aoPor, aoPorEmPrateleira, aoArquivos, comecarArrasto, avisar }: Props) {
  const itens = useAcervoDeItensStore((s) => s.itens)
  const pastas = useAcervoDeItensStore((s) => s.pastas)
  const aviso = useAcervoDeItensStore((s) => s.aviso)
  const [busca, setBusca] = useState('')
  const [abertas, setAbertas] = useState<ReadonlySet<string>>(new Set())
  const [marcadas, setMarcadas] = useState<ReadonlySet<string>>(new Set())
  const [mostrando, setMostrando] = useState<Readonly<Record<string, number>>>({})
  const ultima = useRef<string | null>(null)
  const lista = useRef<HTMLDivElement>(null)
  const arquivo = useRef<HTMLInputElement>(null)

  const textos = useMemo(() => textosDeBusca(itens, pastas), [itens, pastas])
  const arvore = useMemo(() => {
    const existem = new Set(pastas.map((p) => p.id))
    const porPasta = new Map<string | null, ItemDoCatalogo[]>()
    for (const item of itens) {
      const onde = item.pasta !== undefined && existem.has(item.pasta) ? item.pasta : null
      const dentro = porPasta.get(onde)
      if (dentro === undefined) porPasta.set(onde, [item])
      else dentro.push(item)
    }
    return { filhas: pastasPorPai(pastas), porPasta }
  }, [itens, pastas])
  const palavras = palavrasDaBusca(useDeferredValue(busca))
  const achadas = palavras.length === 0 ? null : itens.filter((item) => itemCasaNaBusca(textos.get(item.id), palavras))

  const daPasta = (id: string): ItemDoCatalogo[] => [...(arvore.porPasta.get(id) ?? []), ...(arvore.filhas.get(id) ?? []).flatMap((p) => daPasta(p.id))]
  const quadroDe = (id: string): HTMLCanvasElement | null => lista.current?.querySelector<HTMLCanvasElement>(`[data-item="${CSS.escape(id)}"] canvas`) ?? null
  const quadrosDe = (coisas: readonly ItemDoCatalogo[]): HTMLCanvasElement[] => coisas.flatMap((c) => quadroDe(c.id) ?? [])
  /** Na ordem em que aparecem na tela: é a ordem em que caem na loja. */
  const naVista = (): string[] => [...(lista.current?.querySelectorAll<HTMLElement>('[data-item]') ?? [])].flatMap((x) => x.dataset.item ?? [])
  const escolhidas = (): ItemDoCatalogo[] => [...marcadas].flatMap((id) => itens.find((item) => item.id === id) ?? [])

  const teclar = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Escape' && busca !== '') {
      e.stopPropagation()
      setBusca('')
    }
    if (e.key !== 'Enter') return
    const agora = palavrasDaBusca(e.currentTarget.value)
    if (agora.length === 0) return
    const achada = itens.find((item) => itemCasaNaBusca(textos.get(item.id), agora))
    if (achada === undefined) return avisar('Nada com esse nome no Acervo.', true)
    // Pelo teclado nada voa: quem digita vinte nomes seguidos não espera animação. O texto fica marcado: o próximo nome entra por cima.
    aoPor([achada])
    e.currentTarget.select()
  }
  function marcar(id: string, comShift: boolean): void {
    const novas = new Set(marcadas)
    if (comShift && ultima.current !== null) {
      const vista = naVista()
      const [a, b] = [vista.indexOf(ultima.current), vista.indexOf(id)].sort((x, y) => x - y)
      for (const x of vista.slice(Math.max(0, a), b + 1)) novas.add(x)
    } else if (!novas.delete(id)) novas.add(id)
    ultima.current = id
    setMarcadas(novas)
  }
  const limpar = (): void => setMarcadas(new Set())
  const comAsMarcadas = (usar: (coisas: ItemDoCatalogo[]) => void): void => {
    const vao = escolhidas()
    limpar()
    usar(vao)
  }
  /** Puxar uma das marcadas leva todas. */
  const pegar = (item: ItemDoCatalogo): NaMao<Carga> => {
    const coisas = marcadas.has(item.id) ? escolhidas() : [item]
    return { carga: { tipo: 'acervo', coisas }, quantas: coisas.length, quadros: quadrosDe([item, ...coisas.filter((x) => x !== item)]) }
  }
  const pegarPasta = (p: PastaDeItens): NaMao<Carga> | null => {
    const coisas = daPasta(p.id)
    return coisas.length === 0 ? null : { carga: { tipo: 'acervo', coisas, pasta: p.nome }, quantas: coisas.length, texto: p.nome, quadros: quadrosDe(coisas) }
  }

  const ladrilho = (item: ItemDoCatalogo, primeira: boolean): ReactNode => (
    <div key={item.id} className="ladrilho" data-item={item.id} data-primeira={primeira} data-na-loja={naLoja.has(item.id)} data-marcada={marcadas.has(item.id)} onPointerDown={(e) => comecarArrasto(e, () => pegar(item))}>
      <button type="button" className="ladrilho__coisa" title={`${item.nome}. Clique para pôr na loja.`} onClick={(e: MouseEvent) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return marcar(item.id, e.shiftKey)
        ultima.current = item.id
        aoPor([item], e.detail > 0 ? quadroDe(item.id) : null)
      }}>
        <Quadro fotos={fotos} item={item} />
        <span>{item.nome}</span>
      </button>
      <button type="button" className="ladrilho__marca" tabIndex={-1} aria-label={`Marcar ${item.nome}`} title="Marcar para levar várias" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => marcar(item.id, e.shiftKey)}>
        <Icone nome="certo" />
      </button>
    </div>
  )
  const ladrilhos = (coisas: readonly ItemDoCatalogo[], onde: string, comPrimeira = false): ReactNode => {
    const ate = mostrando[onde] ?? POR_VEZ
    return coisas.length > 0 && (
      <>
        <div className="ladrilhos">{coisas.slice(0, ate).map((item, i) => ladrilho(item, comPrimeira && i === 0))}</div>
        {coisas.length > ate && <button type="button" className="gr-bt gr-bt--mini" onClick={() => setMostrando({ ...mostrando, [onde]: ate + POR_VEZ })}>Mostrar mais {Math.min(POR_VEZ, coisas.length - ate)}</button>}
      </>
    )
  }
  const pasta = (p: PastaDeItens, fundo: number): ReactNode => {
    const dentro = daPasta(p.id)
    const aberta = abertas.has(p.id)
    return (
      <section key={p.id} className="pasta" data-fundo={fundo}>
        <header className="pasta__topo" onPointerDown={(e) => comecarArrasto(e, () => pegarPasta(p))}>
          <button type="button" className="pasta__nome" aria-expanded={aberta} title="Arraste para levar a pasta inteira" onClick={() => {
            const novas = new Set(abertas)
            if (!novas.delete(p.id)) novas.add(p.id)
            setAbertas(novas)
          }}>
            <Icone nome="seta" />
            <Icone nome="pasta" />
            <b>{p.nome}</b>
            <small>{dentro.length}</small>
          </button>
          {dentro.length > 0 && (
            <button type="button" className="pasta__toda" title={`Pôr as ${dentro.length} de uma vez`} aria-label={`Pôr todas de ${p.nome}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => aoPorEmPrateleira(p.nome, dentro)}>
              <Icone nome="mais" />
              Pôr todas
            </button>
          )}
        </header>
        {aberta && ladrilhos(arvore.porPasta.get(p.id) ?? [], p.id)}
        {aberta && (arvore.filhas.get(p.id) ?? []).map((f) => pasta(f, fundo + 1))}
      </section>
    )
  }

  return (
    <aside className="coluna acervo" aria-label="Acervo">
      <header className="acervo__topo">
        <h2>Acervo</h2>
        <button type="button" className="gr-bt gr-bt--mini" title="Escolher imagens do computador. Também dá para soltar o arquivo na loja." onClick={() => arquivo.current?.click()}>
          <Icone nome="subir" />
          Do computador
        </button>
      </header>
      <div className="acervo__busca">
        <Icone nome="busca" />
        <input type="search" className="gr-texto" placeholder="Buscar e apertar Enter" aria-label="Buscar no Acervo" autoComplete="off" value={busca} onChange={(e) => setBusca(e.target.value)} onKeyDown={teclar} />
      </div>
      <input ref={arquivo} type="file" accept="image/*" multiple hidden onChange={(e) => {
        const escolhidos = [...(e.target.files ?? [])]
        e.target.value = ''
        aoArquivos(escolhidos)
      }} />
      <div className="acervo__lista rola" ref={lista}>
        {aviso !== null && <p className="gr-nota gr-nota--forte">{aviso}</p>}
        {achadas === null ? (
          <>
            {itens.length === 0 && <p className="gr-nota">O Acervo está vazio. Solte uma imagem do computador para criar a primeira coisa.</p>}
            {(arvore.filhas.get(null) ?? []).map((p) => pasta(p, 0))}
            {ladrilhos(arvore.porPasta.get(null) ?? [], 'soltas')}
          </>
        ) : achadas.length === 0 ? (
          <p className="gr-nota">Nada com esse nome. Solte uma imagem do computador para criar a coisa.</p>
        ) : (
          <>
            <p className="gr-nota acervo__dica">
              Enter põe <b>{achadas[0].nome}</b>.
            </p>
            {ladrilhos(achadas, 'busca', true)}
          </>
        )}
      </div>
      <div className="acervo__pe">
        {marcadas.size === 0 ? (
          <p className="gr-nota">Clique põe na loja. Arraste para escolher o lugar. Ctrl ou Shift marca várias.</p>
        ) : (
          <>
            <b>{marcadas.size === 1 ? '1 marcada' : `${marcadas.size} marcadas`}</b>
            <button type="button" className="gr-bt gr-bt--mini gr-bt--primario" onClick={() => comAsMarcadas((vao) => aoPor(vao))}>Pôr na loja</button>
            <button type="button" className="gr-bt gr-bt--mini" onClick={() => comAsMarcadas((vao) => aoPorEmPrateleira('', vao))}>Em prateleira nova</button>
            <button type="button" className="gr-bt gr-bt--mini gr-bt--so-ic" aria-label="Desmarcar" onClick={limpar}><Icone nome="fechar" /></button>
          </>
        )}
      </div>
    </aside>
  )
}

/** A foto de uma coisa do Acervo. A coisa se refaz só quando o item muda: a lista inteira não repinta a cada marca. */
function Quadro({ fotos, item }: { fotos: Fotos; item: ItemDoCatalogo }) {
  const coisa = useMemo(() => coisaDoAcervo(item), [item])
  return <FotoDaCoisa fotos={fotos} coisa={coisa} lado={LADO} />
}
