import { useState, type CSSProperties } from 'react'
import { CampoSeg } from '../../grimorio/CampoSeg'
import { IconeDaPeca } from '../../../puzzles/xadrez/TabuleiroDoXadrez'
import { POSICOES_PRONTAS } from '../../../puzzles/xadrez/prontas'
import {
  ACABAMENTOS_DO_XADREZ,
  conferirPosicao,
  LADO_DO_XADREZ_MAX,
  LADO_DO_XADREZ_MIN,
  lerXadrez,
  MARCAS_DO_XADREZ_MAX,
  NOME_DA_PECA,
  NOME_DO_ACABAMENTO,
  NOME_DO_OBJETIVO,
  nomeDaCasa,
  nomeDaPeca,
  OBJETIVOS_DO_XADREZ,
  PECAS_DO_XADREZ_MAX,
  posicaoDoJogo,
  TIPOS_DA_PECA,
  xadrezDaPronta,
  xadrezDoPuzzle,
} from '../../../puzzles/xadrez/xadrez'
import type { PecaDoXadrez, TipoDaPeca, XadrezDoPuzzle } from '../../../puzzles/tipos'
import { CampoDoCastigoACada, Secao, type PropsDaSecao } from './comum'
import './gradeDoXadrez.css'

/**
 * A FICHA DO XADREZ COM REGRAS (29/11, 4ª leva): o objetivo, a posição pronta
 * de onde partir, o tamanho do tabuleiro, as peças de nogueira ou de pedra, a
 * grade de montar (o pincel põe e tira peças e marcas) e o castigo a cada N
 * lances. Embaixo, o que a busca diz: o mínimo de lances, ou por que a posição
 * não vale (aí o jogo usa a primeira pronta do objetivo até ela valer).
 */
type Pincel = 'branca' | 'preta' | 'marca' | 'apagar'

const OPCOES_DO_OBJETIVO = OBJETIVOS_DO_XADREZ.map((valor) => ({ valor, rotulo: NOME_DO_OBJETIVO[valor] }))
const OPCOES_DO_ACABAMENTO = ACABAMENTOS_DO_XADREZ.map((valor) => ({ valor, rotulo: NOME_DO_ACABAMENTO[valor] }))
const OPCOES_DO_LADO = Array.from({ length: LADO_DO_XADREZ_MAX - LADO_DO_XADREZ_MIN + 1 }, (_, i) => {
  const lado = LADO_DO_XADREZ_MIN + i
  return { valor: String(lado), rotulo: `${lado} x ${lado}` }
})
const OPCOES_DA_PECA = TIPOS_DA_PECA.map((valor) => ({ valor, rotulo: NOME_DA_PECA[valor].charAt(0).toUpperCase() + NOME_DA_PECA[valor].slice(1) }))

/** O tabuleiro noutro tamanho: cada peça e marca fica na mesma coluna e na mesma fileira contada de baixo (as brancas continuam embaixo); a que não cabe sai. */
function noTamanho(xadrez: XadrezDoPuzzle, novo: number): Pick<XadrezDoPuzzle, 'lado' | 'pecas' | 'marcas'> {
  const mover = (casa: number): number | null => {
    const x = casa % xadrez.lado
    const deBaixo = xadrez.lado - 1 - Math.floor(casa / xadrez.lado)
    return x >= novo || deBaixo >= novo ? null : (novo - 1 - deBaixo) * novo + x
  }
  const pecas = xadrez.pecas.flatMap((p) => {
    const casa = mover(p.casa)
    return casa === null ? [] : [{ ...p, casa }]
  })
  const marcas = xadrez.marcas.flatMap((m) => {
    const casa = mover(m.casa)
    return casa === null ? [] : [{ ...m, casa }]
  })
  return { lado: novo, pecas, marcas }
}

export function SecaoXadrez({ puzzle, mudar }: PropsDaSecao) {
  const [pincel, setPincel] = useState<Pincel>('branca')
  const [tipo, setTipo] = useState<TipoDaPeca>('torre')
  const xadrez = xadrezDoPuzzle(puzzle)
  if (xadrez === null) return null
  const trocar = (mudanca: Partial<XadrezDoPuzzle>) =>
    mudar((atual) => {
      const antes = xadrezDoPuzzle(atual)
      if (antes === null) return atual
      return { ...atual, futuro: lerXadrez({ ...antes, ...mudanca }) ?? antes }
    })
  // Mexer à mão tira o nome da pronta (o `pronta` some do dado).
  const aMao = (mudanca: Partial<XadrezDoPuzzle>) =>
    mudar((atual) => {
      const antes = xadrezDoPuzzle(atual)
      if (antes === null) return atual
      const { pronta: _pronta, ...semPronta } = antes
      return { ...atual, futuro: lerXadrez({ ...semPronta, ...mudanca }) ?? antes }
    })
  const prontas = POSICOES_PRONTAS.filter((p) => p.objetivo === xadrez.objetivo)
  const pincelAgora: Pincel = pincel === 'marca' && xadrez.objetivo !== 'marcas' ? 'branca' : pincel
  const opcoesDoPincel: { valor: Pincel; rotulo: string }[] = [
    { valor: 'branca', rotulo: 'Peça branca' },
    { valor: 'preta', rotulo: xadrez.objetivo === 'marcas' ? 'Sentinela preta' : 'Peça preta' },
    ...(xadrez.objetivo === 'marcas' ? [{ valor: 'marca' as const, rotulo: 'Marca' }] : []),
    { valor: 'apagar', rotulo: 'Apagar' },
  ]
  const conferida = conferirPosicao(xadrez)
  const reserva = posicaoDoJogo(xadrez).trocadaPor

  const tocarNaCasa = (casa: number) => {
    const aqui = xadrez.pecas.find((p) => p.casa === casa)
    const marca = xadrez.marcas.find((m) => m.casa === casa)
    const semAqui = xadrez.pecas.filter((p) => p.casa !== casa)
    if (pincelAgora === 'apagar') {
      if (aqui !== undefined || marca !== undefined) aMao({ pecas: semAqui, marcas: xadrez.marcas.filter((m) => m.casa !== casa) })
      return
    }
    if (pincelAgora === 'marca') {
      if (marca !== undefined && marca.tipo === tipo) aMao({ marcas: xadrez.marcas.filter((m) => m.casa !== casa) })
      else if (marca !== undefined || xadrez.marcas.length < MARCAS_DO_XADREZ_MAX) aMao({ marcas: [...xadrez.marcas.filter((m) => m.casa !== casa), { casa, tipo }] })
      return
    }
    // A mesma peça de novo tira; outra peça troca; casa vazia põe (até o teto de peças).
    if (aqui !== undefined && aqui.cor === pincelAgora && aqui.tipo === tipo) {
      aMao({ pecas: semAqui })
      return
    }
    if (aqui === undefined && xadrez.pecas.length >= PECAS_DO_XADREZ_MAX) return
    const nova: PecaDoXadrez = { casa, cor: pincelAgora, tipo }
    aMao({ pecas: [...semAqui, nova] })
  }

  const { lado } = xadrez
  return (
    <Secao titulo="Tabuleiro de xadrez">
      <CampoSeg
        rotulo="Objetivo"
        opcoes={OPCOES_DO_OBJETIVO}
        valor={xadrez.objetivo}
        onChange={(objetivo) => {
          if (objetivo === xadrez.objetivo) return
          const primeira = POSICOES_PRONTAS.find((p) => p.objetivo === objetivo)
          if (primeira !== undefined) trocar({ ...xadrezDaPronta(primeira, xadrez.acabamento), ...(xadrez.castigoACada !== undefined ? { castigoACada: xadrez.castigoACada } : {}) })
        }}
      />
      <CampoSeg
        rotulo="Posição pronta"
        opcoes={prontas.map((p) => ({ valor: p.id, rotulo: p.nome }))}
        valor={xadrez.pronta}
        onChange={(id) => {
          const pronta = prontas.find((p) => p.id === id)
          if (pronta !== undefined && id !== xadrez.pronta) trocar({ ...xadrezDaPronta(pronta, xadrez.acabamento), ...(xadrez.castigoACada !== undefined ? { castigoACada: xadrez.castigoACada } : {}) })
        }}
        forma="grade"
      />
      <span className="gr-campo__rot">{xadrez.pronta === undefined ? 'Montada à mão. Escolha uma pronta acima para partir dela.' : 'Mexer no tabuleiro abaixo faz dela uma posição montada à mão.'}</span>
      <CampoSeg rotulo="Tamanho do tabuleiro" opcoes={OPCOES_DO_LADO} valor={String(lado)} onChange={(valor) => Number(valor) !== lado && aMao(noTamanho(xadrez, Number(valor)))} />
      <CampoSeg rotulo="Peças de" opcoes={OPCOES_DO_ACABAMENTO} valor={xadrez.acabamento} onChange={(acabamento) => acabamento !== xadrez.acabamento && trocar({ acabamento })} />
      <div className="gr-campo">
        <CampoSeg rotulo="Pincel" opcoes={opcoesDoPincel} valor={pincelAgora} onChange={setPincel} />
        {pincelAgora !== 'apagar' && <CampoSeg rotulo={pincelAgora === 'marca' ? 'A marca pede' : 'Peça'} opcoes={OPCOES_DA_PECA} valor={tipo} onChange={setTipo} />}
        <span className="gr-campo__rot">Clique numa casa para pôr o que o pincel tem; a mesma peça de novo tira. As brancas são do jogador e sobem para o alto do tabuleiro.</span>
        <div className="pze-xz" style={{ '--pze-xz-lado': lado } as CSSProperties} role="group" aria-label={`Montar a posição, ${lado} por ${lado}`}>
          {Array.from({ length: lado * lado }, (_, casa) => {
            const aqui = xadrez.pecas.find((p) => p.casa === casa)
            const marca = xadrez.marcas.find((m) => m.casa === casa)
            const clara = ((casa % lado) + Math.floor(casa / lado)) % 2 === 0
            const nome = [nomeDaCasa(casa, lado), aqui === undefined ? 'vazia' : nomeDaPeca(aqui), ...(marca !== undefined && xadrez.objetivo === 'marcas' ? [`marca ${marca.tipo === 'dama' || marca.tipo === 'torre' ? 'da' : 'do'} ${NOME_DA_PECA[marca.tipo]}`] : [])].join(', ')
            return (
              <button key={casa} type="button" className={`pze-xz__casa ${clara ? 'is-clara' : 'is-escura'}`} data-casa={casa} aria-label={nome} onClick={() => tocarNaCasa(casa)}>
                {marca !== undefined && xadrez.objetivo === 'marcas' && (
                  <span className="pze-xz__marca" aria-hidden="true">
                    <IconeDaPeca peca={{ tipo: marca.tipo, cor: 'branca' }} acabamento={xadrez.acabamento} />
                  </span>
                )}
                {aqui !== undefined && <IconeDaPeca peca={aqui} acabamento={xadrez.acabamento} />}
              </button>
            )
          })}
        </div>
      </div>
      <CampoDoCastigoACada aCada={xadrez.castigoACada ?? 0} movimentos="lances" onChange={(castigoACada) => trocar({ castigoACada })} />
      <p className={conferida.valida ? 'pze-nota' : 'pze-nota pze-nota--perigo'} role="status">
        {conferida.valida
          ? xadrez.objetivo === 'mate'
            ? `Mate em ${conferida.minimo} ${conferida.minimo === 1 ? 'lance' : 'lances'}, no mínimo, com as pretas na melhor defesa.`
            : `Resolve em ${conferida.minimo} ${conferida.minimo === 1 ? 'lance' : 'lances'}, no mínimo.`
          : `${conferida.motivo} Até valer, o jogo usa a pronta “${reserva?.nome ?? ''}”.`}
      </p>
    </Secao>
  )
}
