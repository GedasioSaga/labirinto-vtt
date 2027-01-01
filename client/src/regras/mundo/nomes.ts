/**
 * OS NOMES: sílabas nossas, em vários sotaques. Cada reino puxa um sotaque, e tudo o que mora nele soa parente. O gênero
 * acompanha a palavra da frente ("Serra Velha", "Rio Torvo"), e nenhum nome se repete no mesmo mundo.
 */
import type { SotaqueDosNomes, TipoDeLugar } from '../../types/mapa/mundo'
import { embaralhar, sorte } from './base'

type Sotaque = Exclude<SotaqueDosNomes, 'misturado'>

export const SOTAQUES: Record<Sotaque, { nome: string; a: string[]; b: string[]; c: string[] }> = {
  solar: { nome: 'Do sol', a: ['Val', 'Mar', 'Cor', 'Al', 'Ser', 'Bel', 'Lu', 'Tar', 'Cal', 'Or', 'Mon', 'Pal', 'Ver', 'San'], b: ['a', 'e', 'i', 'o', 'ta', 'ri', 'de', 'na', 've', 'lo', 'me'], c: ['vento', 'mar', 'dena', 'rosa', 'nira', 'lara', 'zana', 'doro', 'lena', 'tina', 'ria', 'mira', 'bela', 'nova'] },
  norte: { nome: 'Do norte', a: ['Skar', 'Hol', 'Brun', 'Tor', 'Jor', 'Hald', 'Grim', 'Ul', 'Vard', 'Fro', 'Eir', 'Stein', 'Hrim', 'Sig'], b: ['', 'a', 'e', 'en', 'ar', 'i'], c: ['dal', 'fell', 'vik', 'gard', 'heim', 'stad', 'berg', 'mark', 'nes', 'holt', 'sund', 'skog'] },
  doce: { nome: 'Dos bosques', a: ['Li', 'Ela', 'Nae', 'Sil', 'Fae', 'Ily', 'Mi', 'Thia', 'Oe', 'Lua', 'Ari', 'Cae', 'Vae', 'Syl'], b: ['la', 'ri', 'the', 'na', 'lu', 'ne', 're', 'mi', ''], c: ['riel', 'nor', 'dell', 'wen', 'lis', 'thas', 'lien', 'mir', 'sora', 'via', 'nae', 'rion'] },
  duro: { nome: 'Das pedras', a: ['Gor', 'Kha', 'Dur', 'Mog', 'Bra', 'Ruk', 'Tza', 'Drak', 'Ogr', 'Zar', 'Kro', 'Hur', 'Vok', 'Bur'], b: ['a', 'u', 'o', 'ka', 'gu', 'ra', ''], c: ['zad', 'goth', 'rak', 'dum', 'kar', 'mok', 'thur', 'zul', 'gash', 'bor', 'dush', 'nak'] },
  areia: { nome: 'Das areias', a: ['Az', 'Ha', 'Sa', 'Qa', 'Ta', 'Ra', 'Za', 'Ja', 'Na', 'Sul', 'Ba', 'Kha', 'Ma', 'Ish'], b: ['ri', 'ha', 'li', 'mi', 'ra', 'sha', 'za', 'ka'], c: ['bad', 'mar', 'zir', 'dah', 'rah', 'quim', 'san', 'far', 'nur', 'raz', 'het', 'bar'] },
  leste: { nome: 'Do leste', a: ['Ka', 'Shi', 'Ho', 'Mi', 'Ta', 'Yu', 'Ki', 'Na', 'Ha', 'Ro', 'Se', 'To', 'Ren', 'Lin'], b: ['ka', 'ra', 'mi', 'no', 'shi', 'ri', 'ta', 'do', 'ze'], c: ['mura', 'saki', 'jin', 'zan', 'hara', 'moto', 'shen', 'lai', 'kawa', 'rei', 'tsu', 'yama'] },
}
/** A ordem é parte da conta: é por ela que o sorteio escolhe o sotaque de cada reino. */
export const LISTA_DE_SOTAQUES: readonly Sotaque[] = ['solar', 'norte', 'doce', 'duro', 'areia', 'leste']

const DE: Record<TipoDeLugar, string[]> = { capital: ['', 'Porto ', 'Alta '], cidade: [''], porto: ['Porto ', 'Cais de ', 'Baía de ', ''], fortaleza: ['Forte ', 'Muralha de ', 'Guarda de '], vila: ['', '', 'Vau de ', 'Ponte de '], mina: ['Minas de ', 'Poço de '], torre: ['Torre de ', 'Farol de '], templo: ['Templo de ', 'Santuário de '], ruina: ['Ruínas de ', 'Velha '], misterio: ['Pedras de ', 'Olho de ', 'Trono de ', 'Porta de '] }

export function criarNomeador(semente: number, sotaque: SotaqueDosNomes) {
  const usados = new Set<string>()
  const doReino = (id: number) => (sotaque !== 'misturado' ? sotaque : LISTA_DE_SOTAQUES[embaralhar(semente, id + 3, 51) % LISTA_DE_SOTAQUES.length])
  /** O mesmo lugar recebe o mesmo nome enquanto a semente for a mesma, não importa o que mudou em volta. */
  const palavra = (chave: string, reino = -1): string => {
    const f = SOTAQUES[doReino(reino)]
    for (let t = 0; t < 30; t += 1) {
      const s = sorte(embaralhar(semente, texto(chave), t))
      const meio = s() < 0.55 ? '' : s.um(f.b)
      let p = s.um(f.a) + meio + s.um(f.c)
      p = p.replace(/([aeiou])\1/g, '$1').replace(/(.)\1\1/g, '$1$1').replace(/([bcdfgkmptvz])\1/g, '$1')
      if (p.length > 10 || p.length < 4 || usados.has(p)) continue
      usados.add(p)
      return p
    }
    return `Terra ${usados.size}`
  }
  return { palavra, lugar: (l: { id: string; tipo: TipoDeLugar; reino: number }): string => { const s = sorte(embaralhar(semente, texto(l.id), 9)); return s.um(DE[l.tipo]) + palavra(l.id, l.reino) } }
}
const texto = (t: string): number => { let h = 7; for (const c of String(t)) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return h }

/** Um nome novo para o botão de sortear do cartão. */
export const outroNome = (sotaque: SotaqueDosNomes, vez: number): string => criarNomeador(embaralhar(vez, 5), sotaque).palavra(`x${vez}`, vez)
