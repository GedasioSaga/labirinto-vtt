import { useRef, useState, type KeyboardEvent } from 'react'
import { Botao } from '../../grimorio/Botao'
import { CampoLiga } from '../../grimorio/CampoLiga'
import { CampoSeg } from '../../grimorio/CampoSeg'
import { classes } from '../../../lib/primitivosDaTela'
import { sementeNova } from '../../../puzzles/giratorias/giratorias'
import { CORES_DA_LUZ_NA_TELA, CORES_DO_METAL } from '../../../puzzles/espelhos/arte'
import { espelhoQueFalta, espelhosDoPuzzle, indicesMoveis, nomeDoEspelhoQueFalta, lerEspelhos, NOME_DA_COR_DA_LUZ, NOME_DA_PECA_DE_LUZ, NOME_DO_GIRO, NOME_DO_LADO, NOME_DO_MATERIAL_DOS_ESPELHOS, tabuleiroDosEspelhos, textoDaConferencia } from '../../../puzzles/espelhos/espelhos'
import { TABULEIROS } from '../../../puzzles/espelhos/tabuleiros'
import { CORES_DA_LUZ, LADO_DOS_ESPELHOS_MAX, LADO_DOS_ESPELHOS_MIN, MATERIAIS_DOS_ESPELHOS, MOVEIS_DOS_ESPELHOS_MAX, PECAS_DOS_ESPELHOS_MAX, TABULEIROS_DE_FABRICA, TIPOS_DAS_PECAS_DE_LUZ, type EspelhosDoPuzzle, type MaterialDosEspelhos, type PecaDeLuz, type TipoDaPecaDeLuz } from '../../../puzzles/tipos'
import { comEspelhos } from '../edicao'
import { Secao, type PropsDaSecao } from './comum'

/**
 * OS ESPELHOS NA FICHA DO EDITOR (28/11): o tabuleiro (um dos cinco de fábrica
 * ou montado na grade, de 5 x 5 a 9 x 9), o metal, as cores e se as peças mudam
 * de casa. Na grade, o mestre monta o tabuleiro RESOLVIDO: o jogo embaralha o
 * giro (e, com "mudam de casa", a casa) das peças que o jogador mexe. Cada
 * efeito liga e desliga sozinho, e a nota embaixo diz se há solução e quantos
 * giros a mais curta pede (Ver resolvido, embaixo do quadro, mostra).
 */

type Ferramenta = TipoDaPecaDeLuz | 'escolher' | 'apagar'

/** Onde o espelho que falta está: na grade (como antes) ou fora, como um item que o jogador acha. */
const OPCOES_DO_ESPELHO_QUE_FALTA = [
  { valor: 'dentro' as const, rotulo: 'Já vem na grade' },
  { valor: 'fora' as const, rotulo: 'Está fora: vira um item' },
]
const OPCOES_DO_MATERIAL = MATERIAIS_DOS_ESPELHOS.map((material) => ({ valor: material, rotulo: NOME_DO_MATERIAL_DOS_ESPELHOS[material] }))
const OPCOES_DA_COR = CORES_DA_LUZ.map((cor) => ({ valor: cor, rotulo: NOME_DA_COR_DA_LUZ[cor] }))
const OPCOES_DO_LADO = Array.from({ length: LADO_DOS_ESPELHOS_MAX - LADO_DOS_ESPELHOS_MIN + 1 }, (_, i) => {
  const lado = LADO_DOS_ESPELHOS_MIN + i
  return { valor: String(lado), rotulo: `${lado} x ${lado}` }
})
const FERRAMENTAS: readonly { valor: Ferramenta; rotulo: string }[] = [
  { valor: 'escolher', rotulo: 'Escolher' },
  ...TIPOS_DAS_PECAS_DE_LUZ.map((tipo) => ({ valor: tipo, rotulo: tipo === 'olho' ? 'Olho' : NOME_DA_PECA_DE_LUZ[tipo] })),
  { valor: 'apagar', rotulo: 'Apagar' },
]

/** Gira e (com "mudam de casa") sai do lugar: só o espelho e o prisma. */
function mexivel(tipo: TipoDaPecaDeLuz): boolean {
  return tipo === 'espelho' || tipo === 'prisma'
}

/** O desenho de uma peça numa casa de 1 x 1: o mesmo para a grade e as miniaturas. */
function GlifoDaPeca({ peca, cores, material }: { peca: PecaDeLuz; cores: boolean; material: MaterialDosEspelhos }) {
  const metal = CORES_DO_METAL[material]
  const tinta = cores && peca.cor !== 'branca' ? CORES_DA_LUZ_NA_TELA[peca.cor].halo : null
  const giro = `rotate(${peca.giro * (peca.tipo === 'lampiao' ? 90 : 45)} 0.5 0.5)`
  return (
    <g>
      {mexivel(peca.tipo) && !peca.fixa && <circle cx="0.5" cy="0.5" r="0.43" fill="none" stroke={metal.claro} strokeWidth="0.035" strokeDasharray="0.09 0.07" opacity="0.75" />}
      {peca.tipo === 'espelho' && <line x1="0.14" y1="0.5" x2="0.86" y2="0.5" stroke={peca.fixa ? '#9aa1a9' : metal.claro} strokeWidth="0.12" strokeLinecap="round" transform={giro} />}
      {peca.tipo === 'prisma' && peca.divide && (
        <g transform={giro}>
          <line x1="0.12" y1="0.5" x2="0.88" y2="0.5" stroke={tinta ?? '#cfe6ff'} strokeWidth="0.12" strokeDasharray="0.1 0.05" />
          <circle cx="0.5" cy="0.5" r="0.08" fill={peca.fixa ? '#9aa1a9' : metal.claro} />
        </g>
      )}
      {peca.tipo === 'prisma' && !peca.divide && <rect x="0.24" y="0.24" width="0.52" height="0.52" rx="0.06" fill={tinta ?? '#cfe6ff'} fillOpacity="0.65" stroke={peca.fixa ? '#9aa1a9' : metal.claro} strokeWidth="0.05" />}
      {peca.tipo === 'pedra' && <rect x="0.16" y="0.16" width="0.68" height="0.68" rx="0.14" fill="#5f554b" stroke="#221d19" strokeWidth="0.04" />}
      {peca.tipo === 'lampiao' && (
        <g transform={giro}>
          <circle cx="0.5" cy="0.56" r="0.2" fill={metal.meio} stroke={metal.escuro} strokeWidth="0.03" />
          <polygon points="0.5,0.1 0.34,0.38 0.66,0.38" fill={tinta ?? '#ffd27a'} />
        </g>
      )}
      {peca.tipo === 'olho' && (
        <>
          <ellipse cx="0.5" cy="0.52" rx="0.38" ry="0.2" fill={metal.claro} stroke={metal.escuro} strokeWidth="0.03" />
          <circle cx="0.5" cy="0.52" r="0.11" fill="#14171c" />
          {tinta !== null && <circle cx="0.5" cy="0.16" r="0.08" fill={tinta} />}
        </>
      )}
    </g>
  )
}

/** A grade em miniatura (os cartões do tabuleiro). */
function MiniaturaDoTabuleiro({ lado, pecas, cores, material }: { lado: number; pecas: readonly PecaDeLuz[]; cores: boolean; material: MaterialDosEspelhos }) {
  return (
    <svg className="pze-modelo__arte" viewBox={`-0.3 -0.3 ${lado + 0.6} ${lado + 0.6}`} aria-hidden="true" focusable="false">
      <rect x="-0.3" y="-0.3" width={lado + 0.6} height={lado + 0.6} rx="0.3" fill="#2b2520" />
      {Array.from({ length: lado * lado }, (_, casa) => (
        <rect key={casa} x={(casa % lado) + 0.06} y={Math.floor(casa / lado) + 0.06} width="0.88" height="0.88" rx="0.08" fill="#3d362f" />
      ))}
      {pecas.map((peca, i) => (
        <g key={i} transform={`translate(${peca.casa % lado} ${Math.floor(peca.casa / lado)})`}>
          <GlifoDaPeca peca={peca} cores={cores} material={material} />
        </g>
      ))}
    </svg>
  )
}

export function SecaoEspelhos({ puzzle, mudar }: PropsDaSecao) {
  const espelhos = espelhosDoPuzzle(puzzle)
  const [ferramenta, setFerramenta] = useState<Ferramenta>('escolher')
  const [escolhida, setEscolhida] = useState<number | null>(null)
  const [foco, setFoco] = useState(0)
  const grade = useRef<HTMLDivElement>(null)
  if (espelhos === null) return null
  /** Uma mudança no tabuleiro, relida pelo leitor (o que não vale fica como estava). */
  const trocar = (mudanca: Partial<EspelhosDoPuzzle>) => mudar((atual) => comEspelhos(atual, (antes) => lerEspelhos({ ...antes, ...mudanca }) ?? antes))
  const montado = espelhos.desenho === 'montado'
  const { lado, pecas } = tabuleiroDosEspelhos(espelhos)
  const moveis = indicesMoveis(pecas).length
  const naCasa = (casa: number) => pecas.findIndex((peca) => peca.casa === casa)
  const pecaEscolhida = escolhida === null ? undefined : pecas[naCasa(escolhida)]
  const onde = (casa: number) => `linha ${Math.floor(casa / lado) + 1}, coluna ${(casa % lado) + 1}`

  const trocarPecas = (lista: PecaDeLuz[]) => trocar({ pecas: lista })
  const mudarPeca = (casa: number, mudanca: Partial<PecaDeLuz>) => trocarPecas(pecas.map((peca) => (peca.casa === casa ? { ...peca, ...mudanca } : peca)))

  /** O que tocar uma casa faz com a ferramenta de agora. */
  const tocar = (casa: number) => {
    setFoco(casa)
    const i = naCasa(casa)
    if (ferramenta === 'escolher') return setEscolhida(i >= 0 ? casa : null)
    if (ferramenta === 'apagar') {
      if (i >= 0) trocarPecas(pecas.filter((_, j) => j !== i))
      return setEscolhida(null)
    }
    if (i >= 0 && pecas[i].tipo === ferramenta) return setEscolhida(casa)
    // O lampião é um só: pôr outro tira o de antes. Passou do teto de peças que mexem, a nova já nasce cravada.
    const resto = pecas.filter((peca) => peca.casa !== casa && (ferramenta !== 'lampiao' || peca.tipo !== 'lampiao'))
    if (resto.length >= PECAS_DOS_ESPELHOS_MAX) return
    const cabeMais = indicesMoveis(resto).length < MOVEIS_DOS_ESPELHOS_MAX
    const nova: PecaDeLuz = { tipo: ferramenta, casa, giro: ferramenta === 'lampiao' ? 1 : ferramenta === 'espelho' || ferramenta === 'prisma' ? 1 : 0, fixa: !mexivel(ferramenta) || !cabeMais, cor: 'branca', divide: ferramenta === 'prisma' }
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

  /** Montar parte do tabuleiro de fábrica escolhido (ou do que o mestre já montou antes). */
  const irParaMontado = () => {
    if (montado) return
    if (espelhos.pecas.length > 0) return trocar({ desenho: 'montado' })
    const pronto = TABULEIROS[espelhos.fabrica]
    trocar({ desenho: 'montado', lado: pronto.lado, pecas: pronto.pecas.map((peca) => ({ ...peca })) })
  }
  const daMontagem = espelhos.pecas.length > 0 ? { lado: espelhos.lado, pecas: espelhos.pecas } : TABULEIROS[espelhos.fabrica]

  return (
    <Secao titulo="Espelhos">
      <div className="gr-campo">
        <span className="gr-campo__rot">Tabuleiro</span>
        <div className="pze-modelos">
          {TABULEIROS_DE_FABRICA.map((fabrica) => {
            const pronto = TABULEIROS[fabrica]
            const escolhido = !montado && espelhos.fabrica === fabrica
            return (
              <button key={fabrica} type="button" className="pze-modelo pze-modelo--disco" aria-pressed={escolhido} aria-label={`Tabuleiro: ${pronto.nome}, ${pronto.dificuldade.toLowerCase()}`} onClick={() => !escolhido && trocar({ desenho: 'fabrica', fabrica, cores: pronto.cores })}>
                <MiniaturaDoTabuleiro lado={pronto.lado} pecas={pronto.pecas} cores={pronto.cores} material={espelhos.material} />
                <span className="pze-modelo__nome">
                  {pronto.nome} · {pronto.dificuldade}
                </span>
              </button>
            )
          })}
          <button type="button" className="pze-modelo pze-modelo--disco" aria-pressed={montado} aria-label="Tabuleiro montado por você na grade" onClick={irParaMontado}>
            <MiniaturaDoTabuleiro lado={daMontagem.lado} pecas={daMontagem.pecas} cores={espelhos.cores} material={espelhos.material} />
            <span className="pze-modelo__nome">Montado por você</span>
          </button>
        </div>
      </div>

      {montado && (
        <>
          <CampoSeg rotulo="Tamanho" opcoes={OPCOES_DO_LADO} valor={String(lado)} onChange={(valor) => Number(valor) !== lado && mudarLado(Number(valor))} />
          <div className="gr-campo">
            <span className="gr-campo__rot" id="pze-ep-ferramenta">
              Na grade, tocar põe
            </span>
            <div className="pze-ep-ferramentas" role="group" aria-labelledby="pze-ep-ferramenta">
              {FERRAMENTAS.map((opcao) => (
                <button key={opcao.valor} type="button" className="pze-ep-ferramenta" aria-pressed={ferramenta === opcao.valor} onClick={() => setFerramenta(opcao.valor)}>
                  {opcao.rotulo}
                </button>
              ))}
            </div>
          </div>
          <div ref={grade} className="pze-ep-grade" style={{ gridTemplateColumns: `repeat(${lado}, minmax(0, 1fr))` }} role="group" aria-label={`Grade de ${lado} por ${lado}: monte o tabuleiro resolvido`}>
            {Array.from({ length: lado * lado }, (_, casa) => {
              const peca = pecas[naCasa(casa)]
              return (
                <button
                  key={casa}
                  type="button"
                  className={classes('pze-ep-casa', escolhida === casa && 'is-escolhida')}
                  data-casa={casa}
                  tabIndex={casa === foco ? 0 : -1}
                  aria-label={`${peca === undefined ? 'Vazia' : NOME_DA_PECA_DE_LUZ[peca.tipo]}, ${onde(casa)}`}
                  aria-pressed={escolhida === casa}
                  onClick={() => tocar(casa)}
                  onKeyDown={(evento) => andar(evento, casa)}
                >
                  {peca !== undefined && (
                    <svg viewBox="0 0 1 1" aria-hidden="true" focusable="false">
                      <GlifoDaPeca peca={peca} cores={espelhos.cores} material={espelhos.material} />
                    </svg>
                  )}
                </button>
              )
            })}
          </div>
          {pecaEscolhida !== undefined && escolhida !== null && (
            <div className="pze-ep-peca">
              <p className="pze-ep-peca__nome">
                {NOME_DA_PECA_DE_LUZ[pecaEscolhida.tipo]} na {onde(escolhida)}
              </p>
              {pecaEscolhida.tipo !== 'pedra' && pecaEscolhida.tipo !== 'olho' && !(pecaEscolhida.tipo === 'prisma' && !pecaEscolhida.divide) && (
                <Botao tamanho="p" className="pze-alinha-inicio" onClick={() => mudarPeca(escolhida, { giro: (pecaEscolhida.giro + 1) % 4 })}>
                  {pecaEscolhida.tipo === 'lampiao' ? `Virar (aponta ${NOME_DO_LADO[pecaEscolhida.giro]})` : `Girar 45 graus (${NOME_DO_GIRO[pecaEscolhida.giro]})`}
                </Botao>
              )}
              {mexivel(pecaEscolhida.tipo) && (
                <CampoLiga
                  rotulo="O jogador mexe"
                  ajuda={pecaEscolhida.fixa && moveis >= MOVEIS_DOS_ESPELHOS_MAX ? `Já são ${MOVEIS_DOS_ESPELHOS_MAX} peças que o jogador mexe, o máximo: crave outra antes.` : 'Desligado, a peça fica cravada como está: o jogador não gira nem tira do lugar.'}
                  ligado={!pecaEscolhida.fixa}
                  onChange={(ligado) => (!ligado || moveis < MOVEIS_DOS_ESPELHOS_MAX) && mudarPeca(escolhida, { fixa: !ligado })}
                />
              )}
              {pecaEscolhida.tipo === 'prisma' && (
                <CampoLiga rotulo="Divide a luz" ajuda="Metade segue reto e metade vira para o lado, como um espelho de vidro. Desligado, é um vidro de cor: a luz passa e só muda de cor." ligado={pecaEscolhida.divide} onChange={(divide) => mudarPeca(escolhida, { divide })} />
              )}
              {espelhos.cores && pecaEscolhida.tipo !== 'pedra' && pecaEscolhida.tipo !== 'espelho' && (
                <CampoSeg rotulo={pecaEscolhida.tipo === 'olho' ? 'Acende com a luz' : pecaEscolhida.tipo === 'lampiao' ? 'Cor da luz' : 'Cor do vidro'} opcoes={OPCOES_DA_COR} valor={pecaEscolhida.cor} onChange={(cor) => cor !== pecaEscolhida.cor && mudarPeca(escolhida, { cor })} />
              )}
              <Botao tamanho="p" className="pze-alinha-inicio" onClick={() => {
                trocarPecas(pecas.filter((peca) => peca.casa !== escolhida))
                setEscolhida(null)
              }}>
                Tirar a peça
              </Botao>
            </div>
          )}
          <p className="pze-nota">Monte a grade já resolvida, com a luz chegando a todos os olhos: o jogo embaralha as peças que o jogador mexe (as de anel tracejado). {moveis === 1 ? '1 peça mexe' : `${moveis} peças mexem`}, de no máximo {MOVEIS_DOS_ESPELHOS_MAX}.</p>
        </>
      )}

      <CampoSeg rotulo="Metal" opcoes={OPCOES_DO_MATERIAL} valor={espelhos.material} onChange={(material) => material !== espelhos.material && trocar({ material })} />
      <CampoSeg rotulo="O espelho que falta" opcoes={OPCOES_DO_ESPELHO_QUE_FALTA} valor={espelhos.pecaFora === true ? 'fora' : 'dentro'} onChange={(onde) => trocar({ pecaFora: onde === 'fora' ? true : undefined })} />
      {espelhos.pecaFora === true && (
        <p className="pze-nota">
          {espelhoQueFalta(espelhos) === null
            ? 'Esta grade não tem espelho que o jogador mexa: solte um espelho para ele poder faltar.'
            : `O primeiro espelho que o feixe toca sai da grade e vai para o acervo, na pasta Peça de puzzle, como "${nomeDoEspelhoQueFalta(espelhos)}". Esconda-o num baú, no chão ou com um NPC. A casa dele fica tracejada; o tabuleiro só fecha depois que alguém o encaixa ali.`}
        </p>
      )}
      <CampoLiga rotulo="Cores" ajuda="A luz ganha cor ao passar por um vidro de cor, e cada olho só acende com a cor dele. Desligado, qualquer luz acende qualquer olho." ligado={espelhos.cores} onChange={(cores) => trocar({ cores })} />
      <CampoLiga rotulo="As peças mudam de casa" ajuda="Além de girar, o jogador arrasta os espelhos e prismas para outra casa livre. Começam fora do lugar." ligado={espelhos.mover} onChange={(mover) => trocar({ mover })} />
      <Botao tamanho="p" className="pze-alinha-inicio" onClick={() => trocar({ embaralho: sementeNova() })}>
        Embaralhar de novo
      </Botao>
      <p className="pze-nota" role="status">
        {textoDaConferencia(espelhos)}
      </p>
    </Secao>
  )
}
