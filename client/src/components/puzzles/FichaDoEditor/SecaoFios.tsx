import { useRef, useState, type KeyboardEvent } from 'react'
import { Botao } from '../../grimorio/Botao'
import { CampoLiga } from '../../grimorio/CampoLiga'
import { CampoSeg } from '../../grimorio/CampoSeg'
import { classes } from '../../../lib/primitivosDaTela'
import { sementeNova } from '../../../puzzles/giratorias/giratorias'
import { CORES_DO_METAL_DOS_FIOS, CORES_DOS_FIOS_NA_TELA } from '../../../puzzles/fios/arte'
import { fiosDoPuzzle, formaQueGira, fusivelQueFalta, nomeDoFusivelQueFalta, placaSemFusivel, indicesQueGiram, lampadasMaxDoLado, lerFios, NOME_DA_COR_DO_FIO, NOME_DA_FORMA_DO_FIO, NOME_DO_MATERIAL_DOS_FIOS, NOME_DO_MODO_DOS_FIOS, paresMaxDoLado, placaDosFios, saidasDaPeca, textoDaConferencia } from '../../../puzzles/fios/fios'
import { PLACAS } from '../../../puzzles/fios/placas'
import { CORES_DOS_FIOS, FONTES_DOS_FIOS_MAX, LADO_DOS_FIOS_MAX, LADO_DOS_FIOS_MIN, MATERIAIS_DOS_FIOS, MODOS_DOS_FIOS, PARES_DOS_FIOS_MIN, PLACAS_DE_FABRICA, type FiosDoPuzzle, type FormaDoFio, type MaterialDosFios, type ModoDosFios, type PecaDeFio } from '../../../puzzles/tipos'
import { comFios } from '../edicao'
import { Secao, type PropsDaSecao } from './comum'

/**
 * OS FIOS NA FICHA DO EDITOR (28/11): o modo (girar peças de cano ou ligar pares
 * de terminais), a placa (uma das seis de fábrica, uma gerada do tamanho e do
 * número de lâmpadas ou de pares que o mestre escolher, ou montada na grade, de
 * 4 x 4 a 8 x 8), o metal e, conforme o modo, as cores ou "toda casa com fio".
 * Na grade do modo girar, o mestre monta a placa RESOLVIDA (o jogo embaralha o
 * giro das peças que giram); no de pares, só põe os terminais. A nota embaixo
 * diz se há solução (Ver resolvido, embaixo do quadro, mostra uma).
 */

type Ferramenta = 'escolher' | 'apagar' | FormaDoFio | `terminal-${number}`

const OPCOES_DO_MODO = MODOS_DOS_FIOS.map((modo) => ({ valor: modo, rotulo: NOME_DO_MODO_DOS_FIOS[modo] }))
/** Onde o fusível que falta está: no painel (como antes) ou fora, como um item que o jogador acha. */
const OPCOES_DO_FUSIVEL_QUE_FALTA = [
  { valor: 'dentro' as const, rotulo: 'Já vem no painel' },
  { valor: 'fora' as const, rotulo: 'Está fora: vira um item' },
]
const OPCOES_DO_MATERIAL = MATERIAIS_DOS_FIOS.map((material) => ({ valor: material, rotulo: NOME_DO_MATERIAL_DOS_FIOS[material] }))
const OPCOES_DO_LADO = Array.from({ length: LADO_DOS_FIOS_MAX - LADO_DOS_FIOS_MIN + 1 }, (_, i) => {
  const lado = LADO_DOS_FIOS_MIN + i
  return { valor: String(lado), rotulo: `${lado} x ${lado}` }
})
const OPCOES_DA_COR = Array.from({ length: CORES_DOS_FIOS }, (_, cor) => ({ valor: String(cor), rotulo: NOME_DA_COR_DO_FIO[cor] ?? '' }))
const FERRAMENTAS_DE_GIRAR: readonly { valor: Ferramenta; rotulo: string }[] = [
  { valor: 'escolher', rotulo: 'Escolher' },
  ...(['fonte', 'destino', 'reta', 'curva', 'te', 'cruz'] as const).map((forma) => ({ valor: forma, rotulo: NOME_DA_FORMA_DO_FIO[forma] })),
  { valor: 'apagar', rotulo: 'Apagar' },
]
const FERRAMENTAS_DE_PARES: readonly { valor: Ferramenta; rotulo: string }[] = [
  { valor: 'escolher', rotulo: 'Escolher' },
  ...Array.from({ length: CORES_DOS_FIOS }, (_, cor) => ({ valor: `terminal-${cor}` as const, rotulo: `Terminal ${NOME_DA_COR_DO_FIO[cor] ?? ''}` })),
  { valor: 'apagar', rotulo: 'Apagar' },
]
const CANO: Readonly<Partial<Record<FormaDoFio, string>>> = {
  reta: 'M0.5 0V1',
  curva: 'M0.5 0V0.3A0.2 0.2 0 0 0 0.7 0.5H1',
  te: 'M0.5 0V1M0.5 0.5H1',
  cruz: 'M0.5 0V1M0 0.5H1',
  fonte: 'M0.5 0V0.3',
  destino: 'M0.5 0V0.3',
}

function opcoesDeNumero(de: number, ate: number) {
  return Array.from({ length: Math.max(0, ate - de + 1) }, (_, i) => ({ valor: String(de + i), rotulo: String(de + i) }))
}

/** O desenho de uma peça numa casa de 1 x 1: o mesmo para a grade e as miniaturas. */
function GlifoDoFio({ peca, cores, material }: { peca: PecaDeFio; cores: boolean; material: MaterialDosFios }) {
  const metal = CORES_DO_METAL_DOS_FIOS[material]
  const fio = CORES_DOS_FIOS_NA_TELA[peca.cor] ?? CORES_DOS_FIOS_NA_TELA[0]
  if (peca.forma === 'terminal') return <circle cx="0.5" cy="0.5" r="0.28" fill={fio?.isolante ?? '#888'} stroke={metal.escuro} strokeWidth="0.06" />
  const cano = CANO[peca.forma]
  const tinta = cores && (peca.forma === 'fonte' || peca.forma === 'destino') ? (fio?.isolante ?? null) : null
  return (
    <g transform={`rotate(${peca.giro * 90} 0.5 0.5)`}>
      {formaQueGira(peca.forma) && !peca.fixa && <circle cx="0.5" cy="0.5" r="0.44" fill="none" stroke={metal.claro} strokeWidth="0.035" strokeDasharray="0.09 0.07" opacity="0.75" />}
      {cano !== undefined && <path d={cano} fill="none" stroke={peca.fixa && formaQueGira(peca.forma) ? '#9aa1a9' : '#c97a45'} strokeWidth="0.16" />}
      {peca.forma === 'fonte' && <circle cx="0.5" cy="0.55" r="0.26" fill={metal.meio} stroke={tinta ?? metal.escuro} strokeWidth="0.07" />}
      {peca.forma === 'destino' && <circle cx="0.5" cy="0.58" r="0.24" fill={tinta ?? '#f3e3b0'} fillOpacity="0.75" stroke={metal.escuro} strokeWidth="0.04" />}
    </g>
  )
}

/** A placa em miniatura (os cartões): a resolvida no modo girar; os terminais e um jeito de ligar no de pares. */
function MiniaturaDaPlaca({ fios, cores }: { fios: Pick<FiosDoPuzzle, 'modo' | 'desenho' | 'fabrica' | 'lado' | 'quantos' | 'fontes' | 'semente' | 'pecas' | 'material'>; cores: boolean }) {
  const placa = placaDosFios(fios)
  const lado = placa.lado
  return (
    <svg className="pze-modelo__arte" viewBox={`-0.3 -0.3 ${lado + 0.6} ${lado + 0.6}`} aria-hidden="true" focusable="false">
      <rect x="-0.3" y="-0.3" width={lado + 0.6} height={lado + 0.6} rx="0.3" fill="#2a2018" />
      {Array.from({ length: lado * lado }, (_, casa) => (
        <rect key={casa} x={(casa % lado) + 0.06} y={Math.floor(casa / lado) + 0.06} width="0.88" height="0.88" rx="0.08" fill="#1a130e" />
      ))}
      {placa.modo === 'pares' &&
        (placa.solucao ?? []).map((caminho, i) => {
          const cor = CORES_DOS_FIOS_NA_TELA[placa.pecas.find((peca) => peca.casa === caminho[0])?.cor ?? 0]
          return <path key={i} d={caminho.map((casa, k) => `${k === 0 ? 'M' : 'L'}${(casa % lado) + 0.5} ${Math.floor(casa / lado) + 0.5}`).join('')} fill="none" stroke={cor?.isolante ?? '#888'} strokeWidth="0.26" strokeLinecap="round" strokeLinejoin="round" opacity="0.8" />
        })}
      {placa.pecas.map((peca, i) => (
        <g key={i} transform={`translate(${peca.casa % lado} ${Math.floor(peca.casa / lado)})`}>
          <GlifoDoFio peca={peca} cores={cores} material={fios.material} />
        </g>
      ))}
    </svg>
  )
}

export function SecaoFios({ puzzle, mudar }: PropsDaSecao) {
  const fios = fiosDoPuzzle(puzzle)
  const [ferramenta, setFerramenta] = useState<Ferramenta>('escolher')
  const [escolhida, setEscolhida] = useState<number | null>(null)
  const [foco, setFoco] = useState(0)
  const grade = useRef<HTMLDivElement>(null)
  if (fios === null) return null
  /** Uma mudança na placa, relida pelo leitor (o que não vale fica como estava). */
  const trocar = (mudanca: Partial<FiosDoPuzzle>) => mudar((atual) => comFios(atual, (antes) => lerFios({ ...antes, ...mudanca }) ?? antes))
  const montado = fios.desenho === 'montado'
  const gerado = fios.desenho === 'gerado'
  // A grade de montar edita a placa como o mestre a deixou: o fusível (cravado só no jogo) não volta para as peças dele.
  const placa = placaSemFusivel(fios)
  const { lado, pecas, modo } = placa
  const naCasa = (casa: number) => pecas.findIndex((peca) => peca.casa === casa)
  const pecaEscolhida = escolhida === null ? undefined : pecas[naCasa(escolhida)]
  const onde = (casa: number) => `linha ${Math.floor(casa / lado) + 1}, coluna ${(casa % lado) + 1}`
  const nomeDa = (peca: PecaDeFio) => (peca.forma === 'terminal' || (fios.cores && (peca.forma === 'fonte' || peca.forma === 'destino')) ? `${NOME_DA_FORMA_DO_FIO[peca.forma]} ${NOME_DA_COR_DO_FIO[peca.cor] ?? ''}` : NOME_DA_FORMA_DO_FIO[peca.forma])

  const trocarPecas = (lista: PecaDeFio[]) => trocar({ pecas: lista })
  const mudarPeca = (casa: number, mudanca: Partial<PecaDeFio>) => trocarPecas(pecas.map((peca) => (peca.casa === casa ? { ...peca, ...mudanca } : peca)))

  /** O modo novo: a placa de fábrica dele (a gerada fica gerada). */
  const mudarModo = (novo: ModoDosFios) => {
    setEscolhida(null)
    setFerramenta('escolher')
    if (gerado) return trocar({ modo: novo })
    const fabrica = PLACAS_DE_FABRICA.find((placa_) => PLACAS[placa_].modo === novo) ?? 'elevador'
    trocar({ modo: novo, desenho: 'fabrica', fabrica, cores: PLACAS[fabrica].cores, pecas: [] })
  }

  /** O que tocar uma casa faz com a ferramenta de agora. */
  const tocar = (casa: number) => {
    setFoco(casa)
    const i = naCasa(casa)
    if (ferramenta === 'escolher') return setEscolhida(i >= 0 ? casa : null)
    if (ferramenta === 'apagar') {
      if (i >= 0) trocarPecas(pecas.filter((_, j) => j !== i))
      return setEscolhida(null)
    }
    const terminal = ferramenta.startsWith('terminal-') ? Number(ferramenta.slice('terminal-'.length)) : null
    const forma: FormaDoFio = terminal !== null ? 'terminal' : (ferramenta as FormaDoFio)
    const cor = terminal ?? 0
    const ja = pecas[i]
    if (ja !== undefined && ja.forma === forma && (terminal === null || ja.cor === cor)) return setEscolhida(casa)
    let resto = pecas.filter((peca) => peca.casa !== casa)
    // Cada cor tem dois terminais: o terceiro tira o mais antigo daquela cor.
    if (terminal !== null) {
      const daCor = resto.filter((peca) => peca.forma === 'terminal' && peca.cor === cor)
      if (daCor.length >= 2) resto = resto.filter((peca) => peca !== daCor[0])
    }
    const nova: PecaDeFio = { forma, casa, giro: 0, fixa: !formaQueGira(forma), cor }
    trocarPecas([...resto, nova])
    setEscolhida(casa)
  }

  /** As setas andam pela grade; Enter e Espaço são do botão (tocam a casa). */
  const andar = (evento: KeyboardEvent<HTMLButtonElement>, casa: number) => {
    const passos: Partial<Record<string, number>> = { ArrowLeft: casa % lado > 0 ? -1 : 0, ArrowRight: casa % lado < lado - 1 ? 1 : 0, ArrowUp: casa >= lado ? -lado : 0, ArrowDown: casa < lado * (lado - 1) ? lado : 0 }
    const passo = passos[evento.key]
    if (passo === undefined) return
    evento.preventDefault()
    setFoco(casa + passo)
    grade.current?.querySelector<HTMLButtonElement>(`[data-casa="${casa + passo}"]`)?.focus()
  }

  /** A grade muda de tamanho: cada peça fica na mesma linha e coluna; a que sobra fora sai. */
  const mudarLado = (novo: number) => {
    const lista = pecas.flatMap((peca) => {
      const x = peca.casa % lado
      const y = Math.floor(peca.casa / lado)
      return x < novo && y < novo ? [{ ...peca, casa: y * novo + x }] : []
    })
    setEscolhida(null)
    setFoco(0)
    trocar({ lado: novo, pecas: lista })
  }

  /** Montar parte da placa de agora (a de fábrica ou a gerada), ou da que o mestre já montou antes. */
  const irParaMontado = () => {
    if (montado) return
    if (fios.pecas.length > 0) return trocar({ desenho: 'montado', modo })
    trocar({ desenho: 'montado', modo, lado: placa.lado, pecas: placa.pecas.map((peca) => ({ ...peca })) })
  }
  const daMontagem = fios.pecas.length > 0 ? { ...fios, desenho: 'montado' as const } : { ...fios, desenho: 'montado' as const, lado: placa.lado, pecas: placa.pecas }
  const fabricasDoModo = PLACAS_DE_FABRICA.filter((fabrica) => PLACAS[fabrica].modo === modo)
  const giram = indicesQueGiram(pecas).length
  const lampadasMax = lampadasMaxDoLado(fios.lado)
  const paresMax = paresMaxDoLado(fios.lado)
  const ferramentas = modo === 'pares' ? FERRAMENTAS_DE_PARES : FERRAMENTAS_DE_GIRAR

  return (
    <Secao titulo="Fios e conexões">
      <CampoSeg rotulo="Modo" opcoes={OPCOES_DO_MODO} valor={modo} onChange={(novo) => novo !== modo && mudarModo(novo)} />
      <div className="gr-campo">
        <span className="gr-campo__rot">Placa</span>
        <div className="pze-modelos">
          {fabricasDoModo.map((fabrica) => {
            const pronta = PLACAS[fabrica]
            const escolhido = fios.desenho === 'fabrica' && fios.fabrica === fabrica
            return (
              <button key={fabrica} type="button" className="pze-modelo pze-modelo--disco" aria-pressed={escolhido} aria-label={`Placa: ${pronta.nome}, ${pronta.dificuldade.toLowerCase()}`} onClick={() => !escolhido && trocar({ desenho: 'fabrica', fabrica, modo: pronta.modo, cores: pronta.cores })}>
                <MiniaturaDaPlaca fios={{ ...fios, desenho: 'fabrica', fabrica }} cores={pronta.cores} />
                <span className="pze-modelo__nome">
                  {pronta.nome} · {pronta.dificuldade}
                </span>
              </button>
            )
          })}
          <button type="button" className="pze-modelo pze-modelo--disco" aria-pressed={gerado} aria-label="Placa gerada do tamanho que você escolher" onClick={() => !gerado && trocar({ desenho: 'gerado', modo, lado: placa.lado })}>
            <MiniaturaDaPlaca fios={{ ...fios, desenho: 'gerado', lado: gerado ? fios.lado : placa.lado }} cores={fios.cores} />
            <span className="pze-modelo__nome">Gerada</span>
          </button>
          <button type="button" className="pze-modelo pze-modelo--disco" aria-pressed={montado} aria-label="Placa montada por você na grade" onClick={irParaMontado}>
            <MiniaturaDaPlaca fios={daMontagem} cores={fios.cores} />
            <span className="pze-modelo__nome">Montada por você</span>
          </button>
        </div>
      </div>

      {gerado && (
        <>
          <CampoSeg rotulo="Tamanho" opcoes={OPCOES_DO_LADO} valor={String(fios.lado)} onChange={(valor) => Number(valor) !== fios.lado && trocar({ lado: Number(valor) })} />
          {modo === 'girar' ? (
            <>
              <CampoSeg rotulo="Fontes" opcoes={opcoesDeNumero(1, FONTES_DOS_FIOS_MAX)} valor={String(fios.fontes)} onChange={(valor) => Number(valor) !== fios.fontes && trocar({ fontes: Number(valor) })} />
              <CampoSeg rotulo="Lâmpadas" opcoes={opcoesDeNumero(1, lampadasMax)} valor={String(Math.min(fios.quantos, lampadasMax))} onChange={(valor) => Number(valor) !== fios.quantos && trocar({ quantos: Number(valor) })} />
            </>
          ) : (
            <CampoSeg rotulo="Pares" opcoes={opcoesDeNumero(PARES_DOS_FIOS_MIN, paresMax)} valor={String(Math.min(fios.quantos, paresMax))} onChange={(valor) => Number(valor) !== fios.quantos && trocar({ quantos: Number(valor) })} />
          )}
          <Botao tamanho="p" className="pze-alinha-inicio" onClick={() => trocar({ semente: sementeNova() })}>
            Gerar outra
          </Botao>
        </>
      )}

      {montado && (
        <>
          <CampoSeg rotulo="Tamanho" opcoes={OPCOES_DO_LADO} valor={String(lado)} onChange={(valor) => Number(valor) !== lado && mudarLado(Number(valor))} />
          <div className="gr-campo">
            <span className="gr-campo__rot" id="pze-fi-ferramenta">
              Na grade, tocar põe
            </span>
            <div className="pze-ep-ferramentas" role="group" aria-labelledby="pze-fi-ferramenta">
              {ferramentas.map((opcao) => (
                <button key={opcao.valor} type="button" className="pze-ep-ferramenta" aria-pressed={ferramenta === opcao.valor} onClick={() => setFerramenta(opcao.valor)}>
                  {opcao.valor.startsWith('terminal-') && <span className="pze-fi-amostra" style={{ background: CORES_DOS_FIOS_NA_TELA[Number(opcao.valor.slice(9))]?.isolante }} aria-hidden="true" />}
                  {opcao.rotulo}
                </button>
              ))}
            </div>
          </div>
          <div ref={grade} className="pze-ep-grade" style={{ gridTemplateColumns: `repeat(${lado}, minmax(0, 1fr))` }} role="group" aria-label={`Grade de ${lado} por ${lado}: ${modo === 'pares' ? 'ponha os terminais' : 'monte a placa resolvida'}`}>
            {Array.from({ length: lado * lado }, (_, casa) => {
              const peca = pecas[naCasa(casa)]
              return (
                <button
                  key={casa}
                  type="button"
                  className={classes('pze-ep-casa', escolhida === casa && 'is-escolhida')}
                  data-casa={casa}
                  tabIndex={casa === foco ? 0 : -1}
                  aria-label={`${peca === undefined ? 'Vazia' : nomeDa(peca)}, ${onde(casa)}`}
                  aria-pressed={escolhida === casa}
                  onClick={() => tocar(casa)}
                  onKeyDown={(evento) => andar(evento, casa)}
                >
                  {peca !== undefined && (
                    <svg viewBox="0 0 1 1" aria-hidden="true" focusable="false">
                      <GlifoDoFio peca={peca} cores={fios.cores} material={fios.material} />
                    </svg>
                  )}
                </button>
              )
            })}
          </div>
          {pecaEscolhida !== undefined && escolhida !== null && (
            <div className="pze-ep-peca">
              <p className="pze-ep-peca__nome">
                {nomeDa(pecaEscolhida)} na {onde(escolhida)}
              </p>
              {pecaEscolhida.forma !== 'terminal' && pecaEscolhida.forma !== 'cruz' && (
                <Botao tamanho="p" className="pze-alinha-inicio" onClick={() => mudarPeca(escolhida, { giro: (pecaEscolhida.giro + 1) % 4 })}>
                  Girar 90 graus (liga {['cima', 'direita', 'baixo', 'esquerda'].filter((_, i) => (saidasDaPeca(pecaEscolhida) & (1 << i)) !== 0).join(', ')})
                </Botao>
              )}
              {formaQueGira(pecaEscolhida.forma) && (
                <CampoLiga rotulo="O jogador gira" ajuda="Desligado, a peça fica cravada como está: o jogador não gira." ligado={!pecaEscolhida.fixa} onChange={(ligado) => mudarPeca(escolhida, { fixa: !ligado })} />
              )}
              {fios.cores && (pecaEscolhida.forma === 'fonte' || pecaEscolhida.forma === 'destino') && (
                <CampoSeg rotulo={pecaEscolhida.forma === 'fonte' ? 'Cor da corrente' : 'Acende com'} opcoes={OPCOES_DA_COR} valor={String(pecaEscolhida.cor)} onChange={(cor) => Number(cor) !== pecaEscolhida.cor && mudarPeca(escolhida, { cor: Number(cor) })} />
              )}
              <Botao
                tamanho="p"
                className="pze-alinha-inicio"
                onClick={() => {
                  trocarPecas(pecas.filter((peca) => peca.casa !== escolhida))
                  setEscolhida(null)
                }}
              >
                {pecaEscolhida.forma === 'terminal' ? 'Tirar o terminal' : 'Tirar a peça'}
              </Botao>
            </div>
          )}
          <p className="pze-nota">
            {modo === 'pares'
              ? 'Ponha dois terminais de cada cor; a conferência procura um jeito de ligar todos sem cruzar.'
              : `Monte a placa já resolvida, com a corrente chegando a todas as lâmpadas: o jogo embaralha o giro das peças que giram (as de anel tracejado). ${giram === 1 ? '1 peça gira' : `${giram} peças giram`}.`}
          </p>
        </>
      )}

      <CampoSeg rotulo="Metal" opcoes={OPCOES_DO_MATERIAL} valor={fios.material} onChange={(material) => material !== fios.material && trocar({ material })} />
      {modo === 'girar' && (
        <>
          <CampoSeg rotulo="O fusível que falta" opcoes={OPCOES_DO_FUSIVEL_QUE_FALTA} valor={fios.pecaFora === true ? 'fora' : 'dentro'} onChange={(onde) => trocar({ pecaFora: onde === 'fora' ? true : undefined })} />
          {fios.pecaFora === true && (
            <p className="pze-nota">
              {fusivelQueFalta(fios) === null
                ? 'A corrente desta placa não passa por cano nenhum: ponha um cano entre a fonte e a lâmpada para o fusível poder faltar.'
                : `O primeiro cano reto que a corrente atravessa vira um fusível, cravado no lugar certo, e vai para o acervo, na pasta Peça de puzzle, como "${nomeDoFusivelQueFalta(fios)}". Esconda-o num baú, no chão ou com um NPC. Sem ele a corrente para no soquete; a placa só fecha depois que alguém o encaixa ali.`}
            </p>
          )}
        </>
      )}
      {modo === 'girar' ? (
        <>
          <CampoLiga rotulo="Cores" ajuda="Cada fonte manda corrente da cor dela e cada lâmpada só acende com a sua; duas cores na mesma rede dão curto. Desligado, qualquer corrente acende qualquer lâmpada." ligado={fios.cores} onChange={(cores) => trocar({ cores })} />
          <Botao tamanho="p" className="pze-alinha-inicio" onClick={() => trocar({ embaralho: sementeNova() })}>
            Embaralhar de novo
          </Botao>
        </>
      ) : (
        <CampoLiga rotulo="Toda casa com fio" ajuda="O jogador só termina quando todas as casas da placa têm fio. Desligado, basta ligar os pares." ligado={fios.cobrir} onChange={(cobrir) => trocar({ cobrir })} />
      )}
      <p className="pze-nota" role="status">
        {textoDaConferencia(fios)}
      </p>
    </Secao>
  )
}
