import { useState } from 'react'
import { Botao } from '../../grimorio/Botao'
import { CampoLiga } from '../../grimorio/CampoLiga'
import { CampoSeg } from '../../grimorio/CampoSeg'
import { colunasDoPainel, comecoDosInterruptores, interruptoresDoPuzzle, lerInterruptores, NOME_DA_LIGACAO, NOME_DO_CONTROLE, NOME_DO_MATERIAL_DO_PAINEL, NOME_DO_OBJETIVO, problemaDoComecoAMao, sementeNova, viradosPor } from '../../../puzzles/interruptores/interruptores'
import { nomeDoFusivelDoPainel } from '../../../puzzles/interruptores/fusivel'
import { CONTROLES_DOS_INTERRUPTORES, INTERRUPTORES_MAX, INTERRUPTORES_MIN, LIGACOES_DOS_INTERRUPTORES, MATERIAIS_DOS_INTERRUPTORES, OBJETIVOS_DOS_INTERRUPTORES, type ControleDosInterruptores, type InterruptoresDoPuzzle } from '../../../puzzles/tipos'
import { comInterruptores } from '../edicao'
import { CampoDoCastigoACada, Secao, type PropsDaSecao } from './comum'

/**
 * OS INTERRUPTORES NA FICHA DO EDITOR (28/11): o metal da chapa, quantos
 * lampiões, o que cada alavanca vira (os do lado, a linha e a coluna, ou a sua
 * regra, clicando quem vira quem), o objetivo (todos acesos ou um desenho que
 * você risca clicando nos lampiões) e um embaralho novo. O que destrava fica em
 * "Ao resolver".
 */

const OPCOES_DO_MATERIAL = MATERIAIS_DOS_INTERRUPTORES.map((material) => ({ valor: material, rotulo: NOME_DO_MATERIAL_DO_PAINEL[material] }))
const OPCOES_DA_LIGACAO = LIGACOES_DOS_INTERRUPTORES.map((ligacao) => ({ valor: ligacao, rotulo: NOME_DA_LIGACAO[ligacao] }))
const OPCOES_DO_OBJETIVO = OBJETIVOS_DOS_INTERRUPTORES.map((objetivo) => ({ valor: objetivo, rotulo: NOME_DO_OBJETIVO[objetivo] }))
const OPCOES_DE_QUANTOS: readonly { valor: string; rotulo: string }[] = Array.from({ length: INTERRUPTORES_MAX - INTERRUPTORES_MIN + 1 }, (_, i) => {
  const n = String(INTERRUPTORES_MIN + i)
  return { valor: n, rotulo: n }
})

const AJUDA_DA_LIGACAO: Readonly<Record<InterruptoresDoPuzzle['ligacao'], string>> = {
  vizinhos: 'Cada alavanca vira o lampião dela e os encostados: em cima, embaixo, à esquerda e à direita.',
  linha: 'Cada alavanca vira o lampião dela e todos da mesma linha e da mesma coluna. Numa fila só, vira todos.',
  propria: 'Escolha uma alavanca abaixo e marque os lampiões que ela vira junto com o dela.',
}

interface PropsDaGrade {
  quantos: number
  rotulo: string
  /** O lampião `i` aparece aceso. */
  aceso: (i: number) => boolean
  /** A alavanca em destaque (a que está sendo ligada). */
  destaque?: number | null
  nome: (i: number) => string
  onTocar: (i: number) => void
}

/** A grade do painel em miniatura: uma casa por lampião, na mesma ordem e no mesmo arranjo do quadro. */
function GradeDeLampioes({ quantos, rotulo, aceso, destaque = null, nome, onTocar }: PropsDaGrade) {
  return (
    <div className="pze-lampioes" role="group" aria-label={rotulo} style={{ gridTemplateColumns: `repeat(${colunasDoPainel(quantos)}, 44px)` }}>
      {Array.from({ length: quantos }, (_, i) => (
        <button key={i} type="button" className="pze-lampiao" data-destaque={destaque === i || undefined} aria-pressed={aceso(i)} aria-label={nome(i)} title={nome(i)} onClick={() => onTocar(i)}>
          <span className="pze-lampiao__luz" aria-hidden="true" />
          <span className="pze-lampiao__n" aria-hidden="true">
            {i + 1}
          </span>
        </button>
      ))}
    </div>
  )
}

/** Alavanca, botão de apertar ou disjuntor (29/11): só a arte e o som mudam. */
const OPCOES_DO_CONTROLE: readonly { valor: ControleDosInterruptores; rotulo: string }[] = CONTROLES_DOS_INTERRUPTORES.map((controle) => ({ valor: controle, rotulo: NOME_DO_CONTROLE[controle] }))
/** O começo (29/11): o sorteado pela semente ou montado à mão, lampião por lampião. */
const OPCOES_DO_COMECO: readonly { valor: 'sorteado' | 'mao'; rotulo: string }[] = [
  { valor: 'sorteado', rotulo: 'Sorteado' },
  { valor: 'mao', rotulo: 'Montado à mão' },
]
/** O fusível que falta (29/11), como nos fios. */
const OPCOES_DO_FUSIVEL: readonly { valor: 'dentro' | 'fora'; rotulo: string }[] = [
  { valor: 'dentro', rotulo: 'Já vem no painel' },
  { valor: 'fora', rotulo: 'Está fora: vira um item' },
]

export function SecaoInterruptores({ puzzle, mudar }: PropsDaSecao) {
  const interruptores = interruptoresDoPuzzle(puzzle)
  // A alavanca que o mestre está ligando na regra dele (só na tela do editor).
  const [ligando, setLigando] = useState<number | null>(null)
  if (interruptores === null) return null
  const { quantos } = interruptores
  const alavanca = ligando !== null && ligando < quantos ? ligando : null
  /** Uma mudança no painel, relida pelo leitor (as ligações e o desenho acompanham o número de lampiões). */
  const controle = interruptores.controle ?? 'alavanca'
  const comecoAMao = interruptores.comeco !== undefined
  const problemaDoComeco = problemaDoComecoAMao(interruptores)
  const trocar = (mudanca: Partial<InterruptoresDoPuzzle>) => mudar((atual) => comInterruptores(atual, (antes) => lerInterruptores({ ...antes, ...mudanca }) ?? antes))

  const tocarNaRegra = (i: number) => {
    if (alavanca === null || alavanca === i) {
      setLigando(alavanca === i ? null : i)
      return
    }
    const deste = interruptores.ligados[alavanca] ?? []
    const proximo = deste.includes(i) ? deste.filter((j) => j !== i) : [...deste, i]
    trocar({ ligados: interruptores.ligados.map((lista, k) => (k === alavanca ? proximo : lista)) })
  }

  return (
    <Secao titulo="Painel de lampiões">
      <CampoSeg rotulo="Chapa" opcoes={OPCOES_DO_MATERIAL} valor={interruptores.material} onChange={(material) => material !== interruptores.material && trocar({ material })} />
      <CampoSeg rotulo="Controle" opcoes={OPCOES_DO_CONTROLE} valor={controle} onChange={(novo) => novo !== controle && trocar({ controle: novo })} />
      <CampoSeg
        rotulo="Lampiões"
        opcoes={OPCOES_DE_QUANTOS}
        valor={String(quantos)}
        onChange={(valor) => {
          const n = Number(valor)
          if (n !== quantos) trocar({ quantos: n })
        }}
      />
      <CampoSeg rotulo={`Cada ${NOME_DO_CONTROLE[controle].toLowerCase()} vira`} opcoes={OPCOES_DA_LIGACAO} valor={interruptores.ligacao} onChange={(ligacao) => ligacao !== interruptores.ligacao && trocar({ ligacao })} />
      <p className="pze-nota">{AJUDA_DA_LIGACAO[interruptores.ligacao]}</p>
      {interruptores.ligacao === 'propria' && (
        <div className="gr-campo">
          <span className="gr-campo__rot">{alavanca === null ? 'Clique numa alavanca para ligar' : `Alavanca ${alavanca + 1}: clique nos lampiões que ela vira (clique nela de novo para terminar)`}</span>
          <GradeDeLampioes
            quantos={quantos}
            rotulo="Quem vira quem"
            destaque={alavanca}
            aceso={(i) => alavanca !== null && viradosPor(interruptores, alavanca).includes(i)}
            nome={(i) => (alavanca === null ? `Ligar a alavanca ${i + 1}` : i === alavanca ? `Alavanca ${i + 1}: terminar` : `Lampião ${i + 1}: virar junto com a alavanca ${alavanca + 1}`)}
            onTocar={tocarNaRegra}
          />
        </div>
      )}
      <CampoSeg rotulo="Objetivo" opcoes={OPCOES_DO_OBJETIVO} valor={interruptores.objetivo} onChange={(objetivo) => objetivo !== interruptores.objetivo && trocar({ objetivo })} />
      {interruptores.objetivo === 'desenho' && (
        <div className="gr-campo">
          <span className="gr-campo__rot">O desenho: clique nos lampiões que precisam ficar acesos</span>
          <GradeDeLampioes
            quantos={quantos}
            rotulo="O desenho"
            aceso={(i) => interruptores.desenho[i] === true}
            nome={(i) => `Lampião ${i + 1} ${interruptores.desenho[i] === true ? 'aceso' : 'apagado'} no desenho`}
            onTocar={(i) => trocar({ desenho: interruptores.desenho.map((acesa, k) => (k === i ? !acesa : acesa)) })}
          />
          <CampoLiga
            rotulo="Mostrar o desenho numa plaqueta do painel"
            ajuda={interruptores.desenhoNoPainel ? 'O jogador vê o desenho gravado em cima dos lampiões.' : 'O desenho fica com você: dê como pista (um documento, por exemplo).'}
            ligado={interruptores.desenhoNoPainel}
            onChange={(desenhoNoPainel) => trocar({ desenhoNoPainel })}
          />
        </div>
      )}
      <CampoSeg
        rotulo="Começo"
        opcoes={OPCOES_DO_COMECO}
        valor={comecoAMao ? 'mao' : 'sorteado'}
        onChange={(valor) => {
          // À mão, a grade parte do sorteado de agora; de volta ao sorteado, o começo à mão sai.
          if (valor === 'mao' && !comecoAMao) trocar({ comeco: comecoDosInterruptores({ ...interruptores, comeco: undefined }) })
          else if (valor === 'sorteado' && comecoAMao) trocar({ comeco: undefined })
        }}
      />
      {comecoAMao ? (
        <div className="gr-campo">
          <span className="gr-campo__rot">O começo: clique nos lampiões que o jogador encontra acesos</span>
          <GradeDeLampioes
            quantos={quantos}
            rotulo="O começo"
            aceso={(i) => interruptores.comeco?.[i] === true}
            nome={(i) => `Lampião ${i + 1} ${interruptores.comeco?.[i] === true ? 'aceso' : 'apagado'} no começo`}
            onTocar={(i) => trocar({ comeco: (interruptores.comeco ?? []).map((acesa, k) => (k === i ? !acesa : acesa)) })}
          />
          {problemaDoComeco !== null && (
            <p className="pze-nota pze-nota--perigo" role="status">
              {problemaDoComeco === 'resolvido'
                ? 'Esse começo já é o painel resolvido: o jogador começaria pelo sorteado. Acenda ou apague um lampião.'
                : 'Pela ligação escolhida, esse começo não tem volta: nenhuma combinação leva dele ao objetivo, e o jogador começaria pelo sorteado. Mude um lampião.'}
            </p>
          )}
        </div>
      ) : (
        <Botao tamanho="p" className="pze-alinha-inicio" onClick={() => trocar({ embaralho: sementeNova() })}>
          Embaralhar de novo
        </Botao>
      )}
      <CampoSeg rotulo="O fusível que falta" opcoes={OPCOES_DO_FUSIVEL} valor={interruptores.pecaFora === true ? 'fora' : 'dentro'} onChange={(valor) => (valor === 'fora') !== (interruptores.pecaFora === true) && trocar({ pecaFora: valor === 'fora' })} />
      <p className="pze-nota">
        {interruptores.pecaFora === true
          ? `Sem o fusível, o painel fica sem força: nenhum lampião acende e nada se aciona. O fusível de rosca vai para o acervo, na pasta Peça de puzzle, como "${nomeDoFusivelDoPainel(interruptores)}". Esconda num baú, no chão ou com um NPC.`
          : 'O painel já vem com o fusível e tem força desde o começo.'}
      </p>
      <CampoDoCastigoACada aCada={interruptores.castigoACada ?? 0} movimentos={controle === 'botao' ? 'apertos' : controle === 'disjuntor' ? 'viradas' : 'puxadas'} onChange={(castigoACada) => trocar({ castigoACada })} />
      <p className="pze-nota">O jogador começa do embaralho que o quadro mostra, e sempre tem volta. O painel certo destrava o que você escolher em Ao resolver.</p>
    </Secao>
  )
}
