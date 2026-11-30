import { useState, type CSSProperties, type ReactElement } from 'react'
import { Botao } from '../../grimorio/Botao'
import { CampoSeg } from '../../grimorio/CampoSeg'
import { conferirMapa, desenhoEmTexto, gerarLabirinto } from '../../../puzzles/bolinha/bolinha'
import { LADO_DA_BOLINHA_MAX, LADO_DA_BOLINHA_MIN, type BolinhaDoPuzzle } from '../../../puzzles/tipos'

/**
 * O LABIRINTO DA BOLINHA DESENHADO À MÃO (29/11, 2ª leva): a grade de pintar da
 * ficha. Cada traço entre duas casas é um botão que põe ou tira a parede; cada
 * casa é um botão que pinta com o pincel escolhido (buraco, começo, saída ou
 * apagar). O começo e a saída só mudam de lugar, nunca somem; a borda é sempre
 * parede. Embaixo, o que a busca diz: o mínimo de inclinações, a casa sem volta
 * ou que a bolinha não chega. O tamanho novo parte de um labirinto gerado.
 */

type Pincel = 'buraco' | 'comeco' | 'saida' | 'apagar'

const OPCOES_DO_PINCEL: readonly { valor: Pincel; rotulo: string }[] = [
  { valor: 'buraco', rotulo: 'Buraco' },
  { valor: 'comeco', rotulo: 'Começo' },
  { valor: 'saida', rotulo: 'Saída' },
  { valor: 'apagar', rotulo: 'Apagar' },
]
const LETRA_DO_PINCEL: Readonly<Record<Pincel, string>> = { buraco: 'o', comeco: 'S', saida: 'E', apagar: ' ' }
const NOME_DA_LETRA: Readonly<Record<string, string>> = { o: 'buraco', S: 'começo', E: 'saída' }
const OPCOES_DO_LADO = Array.from({ length: LADO_DA_BOLINHA_MAX - LADO_DA_BOLINHA_MIN + 1 }, (_, i) => {
  const lado = LADO_DA_BOLINHA_MIN + i
  return { valor: String(lado), rotulo: `${lado} x ${lado}` }
})

/** O mapa com a letra da posição (x, y) trocada. */
function comLetra(mapa: readonly string[], x: number, y: number, letra: string): string[] {
  return mapa.map((linha, j) => (j === y ? linha.slice(0, x) + letra + linha.slice(x + 1) : linha))
}

/** O mapa sem as paredes de dentro (a borda e os pinos ficam). */
function semParedesDeDentro(mapa: readonly string[]): string[] {
  const n = mapa.length
  return mapa.map((linha, y) => (y === 0 || y === n - 1 ? linha : [...linha].map((letra, x) => (x === 0 || x === n - 1 || (x % 2 === 0 && y % 2 === 0) || letra !== '#' ? letra : ' ')).join('')))
}

export function GradeDoLabirinto({ bolinha, trocar }: { bolinha: BolinhaDoPuzzle; trocar: (mudanca: Partial<BolinhaDoPuzzle>) => void }) {
  const [pincel, setPincel] = useState<Pincel>('buraco')
  const mapa = bolinha.mapa ?? []
  const n = mapa.length
  const lado = (n - 1) / 2
  const letra = (x: number, y: number) => mapa[y]?.[x] ?? '#'
  const conferido = conferirMapa(mapa, bolinha.aoCair, bolinha.buracos)

  const tocarNaCasa = (x: number, y: number) => {
    const atual = letra(x, y)
    const nova = LETRA_DO_PINCEL[pincel]
    // O começo e a saída só mudam de lugar: pintá-los noutra casa tira o antigo; por cima deles, nada.
    if ((atual === 'S' || atual === 'E') && nova !== atual) return
    if (nova === 'S' || nova === 'E') {
      trocar({ mapa: comLetra(mapa.map((linha) => linha.replaceAll(nova, ' ')), x, y, nova) })
      return
    }
    trocar({ mapa: comLetra(mapa, x, y, atual === nova ? ' ' : nova) })
  }

  const pecas: ReactElement[] = []
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const chave = `${x}-${y}`
      if (x % 2 === 0 && y % 2 === 0) {
        pecas.push(<span key={chave} className="pze-lb__pino" aria-hidden="true" />)
        continue
      }
      if (x % 2 === 1 && y % 2 === 1) {
        const aqui = letra(x, y)
        const nome = NOME_DA_LETRA[aqui] ?? 'vazia'
        pecas.push(<button key={chave} type="button" className="pze-lb__casa" data-letra={NOME_DA_LETRA[aqui] === undefined ? undefined : aqui} aria-label={`Casa ${(x + 1) / 2}, ${(y + 1) / 2}: ${nome}`} onClick={() => tocarNaCasa(x, y)} />)
        continue
      }
      // O traço deitado separa a casa de cima da de baixo; o em pé, a da esquerda da da direita.
      const deitado = y % 2 === 0
      const sentido = deitado ? 'is-deitado' : 'is-em-pe'
      if (x === 0 || y === 0 || x === n - 1 || y === n - 1) {
        pecas.push(<span key={chave} className={`pze-lb__parede is-fixa ${sentido}`} aria-hidden="true" />)
        continue
      }
      const entre = deitado ? `a casa ${(x + 1) / 2}, ${y / 2} e a de baixo` : `a casa ${x / 2}, ${(y + 1) / 2} e a da direita`
      pecas.push(<button key={chave} type="button" className={`pze-lb__parede ${sentido}`} aria-pressed={letra(x, y) === '#'} aria-label={`Parede entre ${entre}`} onClick={() => trocar({ mapa: comLetra(mapa, x, y, letra(x, y) === '#' ? ' ' : '#') })} />)
    }
  }

  return (
    <div className="gr-campo">
      <CampoSeg
        rotulo="Tamanho do desenho"
        opcoes={OPCOES_DO_LADO}
        valor={String(lado)}
        onChange={(valor) => {
          const novo = Number(valor)
          if (novo !== lado) trocar({ mapa: desenhoEmTexto(gerarLabirinto(novo, bolinha.semente, bolinha.buracos)) })
        }}
      />
      <CampoSeg rotulo="Pincel das casas" opcoes={OPCOES_DO_PINCEL} valor={pincel} onChange={setPincel} />
      <span className="gr-campo__rot">Clique nos traços entre as casas para pôr ou tirar paredes, e nas casas para pintar com o pincel. A borda é sempre parede.</span>
      <div className="pze-lb" style={{ '--pze-lb-lado': lado } as CSSProperties} role="group" aria-label={`O desenho do labirinto, ${lado} por ${lado}`}>
        {pecas}
      </div>
      <Botao tamanho="p" className="pze-alinha-inicio" onClick={() => trocar({ mapa: semParedesDeDentro(mapa) })}>
        Tirar as paredes de dentro
      </Botao>
      <p className={conferido === null || conferido.presa ? 'pze-nota pze-nota--perigo' : 'pze-nota'} role="status">
        {conferido === null
          ? 'Por esse desenho a bolinha não chega à saída: abra um caminho.'
          : conferido.presa
            ? `A saída se alcança em ${conferido.minimo} inclinações, mas há casas sem volta: com o Recomeçar desligado, a bolinha pode ficar presa.`
            : `A saída se alcança em ${conferido.minimo} inclinações, no mínimo.`}
      </p>
    </div>
  )
}
