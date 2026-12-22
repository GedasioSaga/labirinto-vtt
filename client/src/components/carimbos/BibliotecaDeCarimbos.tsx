import { Fragment, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent } from 'react'
import type { CarimboImportado } from '../../types/map'
import { assinarCarimbos, listarCarimbos } from '../../carimbos/catalogo'
import { andarPelosRadios, classes, quemRola } from '../../lib/primitivosDaTela'
import { carimboDeCima } from '../../regras/carimbosDeCima'
import { useMapStore } from '../../stores/mapStore'
import { Botao } from '../grimorio/Botao'
import { IconeDoLivro } from '../livro/icones'
import { acharNosBlocos, azulejoDeUma, BLOCOS_VISTOS_DE_CIMA, COLUNAS, vizinhoNaGrade, type Bloco, type PecaDoAzulejo } from './biblioteca'
import { MiniaturaDoCarimbo, type FonteDaMiniatura } from './MiniaturaDoCarimbo'
import '../livro/escolhaDoObjeto.css'
import './BibliotecaDeCarimbos.css'

type Lado = 'cima' | 'lado'

const LADOS: ReadonlyArray<{ lado: Lado; rotulo: string }> = [
  { lado: 'cima', rotulo: 'Vistos de cima' },
  { lado: 'lado', rotulo: 'Vistos de lado' },
]
const SEM_IMPORTADOS: readonly CarimboImportado[] = []

/** O texto da busca fora do componente: trocar de ferramenta e voltar não o apaga (o mesmo da busca do Objeto). */
let buscaGuardada = ''

/** A quantas casas a peça vista de cima corresponde, para a dica do azulejo ("Copa redonda, 3,5 casas"). */
function dicaDe(id: string, nome: string): string {
  const casas = carimboDeCima(id)?.casas
  if (casas === undefined) return nome
  return `${nome}, ${casas.toLocaleString('pt-BR')} ${casas < 2 ? 'casa' : 'casas'}`
}

interface TiraDeVersoesProps {
  versoes: readonly PecaDoAzulejo[]
  escolhido: string
  fontes: ReadonlyMap<string, FonteDaMiniatura>
  aoEscolher: (id: string) => void
}

/** As versões da família escolhida, embaixo da linha dela, e o nome da que está na mão. */
function TiraDeVersoes({ versoes, escolhido, fontes, aoEscolher }: TiraDeVersoesProps) {
  return (
    <div className="lb-carimbos__tira">
      <div className="lb-carimbos__versoes" role="radiogroup" aria-label={`Versões: ${versoes[0].nome}`} onKeyDown={andarPelosRadios}>
        {versoes.map((v) => (
          <button
            key={v.id}
            type="button"
            role="radio"
            aria-checked={v.id === escolhido}
            aria-label={v.nome}
            tabIndex={v.id === escolhido ? 0 : -1}
            className="lb-carimbos__versao"
            title={dicaDe(v.id, v.nome)}
            onClick={() => aoEscolher(v.id)}
          >
            <MiniaturaDoCarimbo fonte={fontes.get(v.id) ?? null} />
          </button>
        ))}
      </div>
      <p className="lb-carimbos__qual">{dicaDe(escolhido, versoes.find((v) => v.id === escolhido)?.nome ?? '')}</p>
    </div>
  )
}

/**
 * A BIBLIOTECA da ferramenta Carimbos (22/12/2026, item 16): a busca, os dois lados ("Vistos de cima", em grupos, e
 * "Vistos de lado", a grade de sempre), a grade e a tira de versões da família escolhida (`biblioteca.ts`). Abre no
 * lado do carimbo escolhido.
 */
export function BibliotecaDeCarimbos() {
  const escolhido = useMapStore((s) => s.carimboEscolhido)
  const setEscolhido = useMapStore((s) => s.setCarimboEscolhido)
  const importados = useMapStore((s) => s.map.carimbosImportados ?? SEM_IMPORTADOS)
  const catalogo = useSyncExternalStore(assinarCarimbos, listarCarimbos)
  const [busca, setBuscaNaTela] = useState(buscaGuardada)
  const [lado, setLado] = useState<Lado>(() => (carimboDeCima(escolhido) === undefined ? 'lado' : 'cima'))
  const [acompanhado, setAcompanhado] = useState(escolhido)
  const grade = useRef<HTMLDivElement>(null)
  /** O azulejo clicado e onde ele estava na tela. */
  const clicado = useRef<{ azulejo: HTMLElement; topo: number } | null>(null)

  const setBusca = (texto: string) => {
    buscaGuardada = texto
    setBuscaNaTela(texto)
  }
  // O escolhido mudou por fora (o atalho da árvore, outra cena): a biblioteca mostra o lado dele. O importado está nos dois.
  if (acompanhado !== escolhido) {
    setAcompanhado(escolhido)
    if (!importados.some((c) => c.id === escolhido)) setLado(carimboDeCima(escolhido) === undefined ? 'lado' : 'cima')
  }

  const fontes = useMemo(() => new Map<string, FonteDaMiniatura>([...catalogo, ...importados].map((c) => [c.id, c])), [catalogo, importados])
  const filtrando = busca.trim() !== ''
  const blocos = useMemo(() => {
    // O aposentado (o Sangue espalhado) continua nos mapas, mas a grade oferece só o que está em uso.
    const deLado: Bloco = { titulo: filtrando ? 'Vistos de lado' : null, azulejos: catalogo.filter((c) => c.aposentado !== true && !('pintar' in c)).map(azulejoDeUma) }
    const seus: Bloco = { titulo: 'Importados', azulejos: importados.map(azulejoDeUma) }
    if (filtrando) return acharNosBlocos([...BLOCOS_VISTOS_DE_CIMA, deLado, seus], busca)
    return [...(lado === 'cima' ? BLOCOS_VISTOS_DE_CIMA : [deLado]), seus].filter((b) => b.azulejos.length > 0)
  }, [catalogo, importados, filtrando, busca, lado])
  const azulejos = blocos.flatMap((b) => b.azulejos)
  const indiceEscolhido = azulejos.findIndex((a) => a.versoes.some((v) => v.id === escolhido))

  // A tira que fecha mais acima encurta a grade: a rolagem compensa, e o azulejo clicado não foge de baixo do cursor.
  useLayoutEffect(() => {
    if (clicado.current === null) return
    const { azulejo, topo } = clicado.current
    clicado.current = null
    const desvio = azulejo.getBoundingClientRect().top - topo
    if (desvio !== 0) quemRola(azulejo)?.scrollBy(0, desvio)
  }, [escolhido])

  const escolherNoClique = (id: string) => (evento: MouseEvent<HTMLButtonElement>) => {
    clicado.current = { azulejo: evento.currentTarget, topo: evento.currentTarget.getBoundingClientRect().top }
    setEscolhido(id)
  }

  const navegar = (evento: KeyboardEvent<HTMLDivElement>) => {
    const proximo = vizinhoNaGrade(blocos, Math.max(0, indiceEscolhido), evento.key)
    if (proximo === null) return
    evento.preventDefault()
    setEscolhido(azulejos[proximo].cara.id)
    grade.current?.querySelectorAll<HTMLButtonElement>('.lb-carimbos__opcao')[proximo]?.focus()
  }

  return (
    <>
      <div className="lb-escolha-objeto__busca">
        <IconeDoLivro nome="busca" />
        <input
          className="gr-entrada"
          type="search"
          autoComplete="off"
          spellCheck={false}
          maxLength={40}
          aria-label="Procurar carimbo"
          placeholder="Procurar carimbo"
          value={busca}
          onChange={(evento) => setBusca(evento.currentTarget.value)}
          onKeyDown={(evento) => {
            if (evento.key !== 'Escape' || busca === '') return
            // O Esc apaga a busca antes de fechar ou soltar qualquer outra coisa.
            evento.preventDefault()
            evento.stopPropagation()
            setBusca('')
          }}
        />
        {busca !== '' && (
          <Botao className="lb-escolha-objeto__limpar" soIcone tamanho="p" aria-label="Limpar busca" title="Limpar busca (Esc)" onClick={() => setBusca('')}>
            <IconeDoLivro nome="x" />
          </Botao>
        )}
      </div>
      {!filtrando && (
        <div className="lb-seg" role="radiogroup" aria-label="Vista" onKeyDown={andarPelosRadios}>
          {LADOS.map((opcao) => (
            <button
              key={opcao.lado}
              type="button"
              role="radio"
              aria-checked={lado === opcao.lado}
              tabIndex={lado === opcao.lado ? 0 : -1}
              className="lb-seg__option"
              onClick={() => setLado(opcao.lado)}
            >
              {opcao.rotulo}
            </button>
          ))}
        </div>
      )}
      {azulejos.length === 0 ? (
        <p className="lb-field__hint" role="status">{`Nenhum carimbo com “${busca.trim()}”.`}</p>
      ) : (
        <div ref={grade} className="lb-carimbos__grade" role="radiogroup" aria-label="Objeto" onKeyDown={navegar}>
          {blocos.map((bloco) => {
            // A tira entra depois do último azulejo da linha da família escolhida.
            const daTira = bloco.azulejos.findIndex((a) => a.versoes.length > 1 && a.versoes.some((v) => v.id === escolhido))
            const fimDaLinha = daTira < 0 ? -1 : Math.min(bloco.azulejos.length, (Math.floor(daTira / COLUNAS) + 1) * COLUNAS) - 1
            return (
              <Fragment key={bloco.titulo ?? ''}>
                {bloco.titulo !== null && <h3 className="lb-carimbos__bloco">{bloco.titulo}</h3>}
                {bloco.azulejos.map((azulejo, i) => {
                  const { versoes } = azulejo
                  // O azulejo da família escolhida mostra o desenho da versão que está na mão; o nome dela está na tira.
                  const daMao = versoes.find((v) => v.id === escolhido)
                  const cara = daMao ?? azulejo.cara
                  return (
                    <Fragment key={versoes[0].id}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={daMao !== undefined}
                        aria-label={versoes.length > 1 ? `${azulejo.nome}, ${versoes.length} versões` : undefined}
                        // Um só ponto de parada do Tab no grupo; as setas andam dentro dele.
                        tabIndex={daMao !== undefined || (indiceEscolhido < 0 && azulejo === azulejos[0]) ? 0 : -1}
                        className={classes('lb-carimbos__opcao', versoes.length > 1 && 'lb-carimbos__opcao--familia')}
                        title={dicaDe(cara.id, cara.nome)}
                        onClick={escolherNoClique(cara.id)}
                      >
                        <MiniaturaDoCarimbo fonte={fontes.get(cara.id) ?? null} />
                        {versoes.length > 1 && (
                          <span className="lb-carimbos__quantas" aria-hidden="true">
                            {versoes.length}
                          </span>
                        )}
                        <span className="lb-carimbos__nome">{azulejo.nome}</span>
                      </button>
                      {i === fimDaLinha && <TiraDeVersoes versoes={bloco.azulejos[daTira].versoes} escolhido={escolhido} fontes={fontes} aoEscolher={setEscolhido} />}
                    </Fragment>
                  )
                })}
              </Fragment>
            )
          })}
        </div>
      )}
    </>
  )
}
