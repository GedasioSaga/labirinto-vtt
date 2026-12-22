# Guia dos artistas

Para quem desenha as peças do `INVENTARIO.md` (item 16 do goal de 22/12/2026). Escrito depois do piloto: seis peças,
de quatro a oito voltas cada uma. O que está aqui foi visto dar certo ou dar errado nelas.

## 1. Em um minuto

1. Toda peça é **vista de cima**, no traço atual (Meio-Termo), **pintada por código**. Nenhuma imagem pronta entra.
2. **Um arquivo por peça.** As irmãs de cor e a versão gasta moram no mesmo arquivo da peça.
3. O artista **não mexe em catálogo**. Quem registra é o integrador (seção 12).
4. A **luz vem de cima, à esquerda, e nunca gira**. O giro mexe na forma, não na luz.
5. **Não existe contorno preto.** A borda é a própria cor, mais escura.
6. Desenhe pela **descrição em palavras** do inventário. Não abra as imagens de referência: elas são de outros autores.
7. Prove com a folha rápida (seção 11), **leia a imagem** e refaça. São no mínimo três voltas por peça.
8. A régua são as nossas melhores peças: `fornoDePao`, `cisterna`, `carroca`, `ossadaGigante`. A peça nova, ao lado
   delas e na mesma escala, tem de parecer do mesmo jogo.

## 2. Textura, carimbo ou móvel

| A peça é | Tipo | Arquivo | O que exporta |
|---|---|---|---|
| chão que enche uma área (grama, terra, piso) | textura | `client/src/texturas/chaos/<nome>.ts` | `textura` |
| coisa espalhada às dezenas, em qualquer giro (copa, tufo, pedra, folha, sujeira, teia) | carimbo pintado | `client/src/carimbos/pintados/<nome>.ts` | `carimbo` e `paleta` |
| objeto que o mestre põe um a um, estica, troca de material, abre ou usa | móvel | `client/src/texturas/meioTermo/moveis/<nome>.ts` | `montarNome` |

O inventário já diz o tipo de cada peça. Na dúvida: se ninguém vai esticar nem trocar o material, é carimbo.

**Um carimbo pode ter qualidade de móvel? Pode.** Os carimbos antigos (`carimbos/embutidos.ts` e `carimbos/novos/`) são
vetor chapado, vistos de lado e com o pé na base. Perto de um móvel pintado, destoam. Não os use de molde. O carimbo
**pintado** (`carimbos/pintados/pintura.ts`) usa o mesmo motor dos móveis: chanfro, grão, sombra de uma peça na outra e
piso de luz. O piloto mostrou que os dois ficam no mesmo nível.

O id sai do inventário e é para sempre: o mapa salvo guarda o id, e um id mudado some do mapa do dono.

## 3. Modelos de arquivo

Os três modelos foram rodados na folha de prova do jeito que estão. Copie, troque o nome e desenhe.

O comentário do alto responde quatro coisas: o que é, onde se usa, **como lê a 25% de zoom** e por que é feito assim. O
"como lê" é o teste da peça. Se a frase não vale para o que está na foto, o desenho ainda não está pronto.

### 3.1 Carimbo pintado

```ts modelo-carimbo
/**
 * COGUMELOS MIÚDOS (22/12/2026): uma roda de chapéus rentes, para pé de árvore e canto úmido. Como lê a 25% de zoom:
 * três ou quatro pontos ocres de miolo claro.
 *
 * Um chapéu grande no meio e os outros menores em volta: todos do mesmo tamanho liam como botões. É rente ao chão: a
 * sombra é pintada aqui, o programa não faz outra.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { elipse } from '../../texturas/meioTermo/moveis/formas'
import type { Cena } from '../../texturas/meioTermo/moveis/motor'
import { sorteioDaPeca, VOLTA } from './_folha'
import { carimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 0.6
/** Em px do motor (56 por casa). Nada passa deste raio, em nenhum giro. */
const RAIO = (CASAS * 56) / 2
const CHAPEUS: readonly Rgb[] = ['#9a6a45', '#b07f56', '#c2966b'].map(rgb)
/** Quantos cogumelos tem cada um dos oito desenhos. */
const QUANTOS = [4, 3, 5, 2, 4, 6, 3, 5] as const

function montar(c: ContextoDoCarimbo, cena: Cena): void {
  const sorte = sorteioDaPeca(c.semente, 7100)
  const quantos = QUANTOS[c.semente % QUANTOS.length]
  for (let i = 0; i < quantos; i += 1) {
    // O giro entra na posição; a luz é do motor e não gira.
    const rumo = c.giro + ((i + 0.5 * sorte(i, 1)) / quantos) * VOLTA
    const raio = RAIO * (i === 0 ? 0.36 : 0.2 + 0.08 * sorte(i, 3))
    const longe = i === 0 ? RAIO * 0.1 : RAIO * (0.5 + 0.18 * sorte(i, 2))
    const x = Math.cos(rumo) * longe
    const y = Math.sin(rumo) * longe
    const chapeu = elipse(x, y, raio, raio * 0.94)
    cena.sombras.push({ forma: chapeu, z: 3, suave: 1.3, forca: 0.26 })
    cena.partes.push(
      c.peca(chapeu, { classe: 'liso', rgb: CHAPEUS[i % CHAPEUS.length] }, { bisel: raio * 0.3, contorno: 0.16, semente: 10 + i }),
      // O miolo claro, puxado para a luz. A última peça posta fica por cima.
      c.peca(elipse(x - raio * 0.18, y - raio * 0.14, raio * 0.42, raio * 0.4), { classe: 'liso', rgb: CHAPEUS[2] }, { bisel: 0, contorno: 0, alfa: 0.5, suave: 1.2, semente: 30 + i }),
    )
  }
}

export const carimbo = carimboPintado({ id: 'cogumelos-miudos', nome: 'Cogumelos miúdos', casas: CASAS, altura: 0, sombra: 'nenhuma', montar })

/** As cores de partida, para o teste do catálogo: canal até 245, saturação até 0,72. */
export const paleta: readonly Rgb[] = CHAPEUS
```

- `casas` é o lado do quadrado em que o desenho cabe **em qualquer giro**. Os oito desenhos têm o mesmo tamanho.
- São **oito desenhos**, um a cada 45 graus. `c.semente` (0 a 7) diz qual é, e `c.giro` (radianos) quanto girar. Girar o
  carimbo no mapa troca o desenho: os oito têm de ser a mesma coisa. Uma copa em anéis entre sete em cachos parece
  outra árvore.
- Exemplos no nível pedido: `copaRedonda.ts`, `pedraMedia.ts`, `tufoDeCapim.ts`, `folhicoMiudo.ts`, `teiaDeCanto.ts`.

### 3.2 Textura

```ts modelo-textura
/**
 * BARRO LISO (22/12/2026): o chão batido de aldeia, sem pedra nem capim. Como lê a 35% de zoom: um ocre calmo, sem
 * nenhuma mancha que o olho ache duas vezes.
 *
 * Metade claro e metade fundo, em manchas de meia casa. Com meia dúzia de manchas claras o ladrilho passava em todas as
 * medidas e repetia à vista a cada 8 casas. A variação larga é a `vida`, que o programa pinta pelo lugar no mapa.
 */
import { empacotar, fbm, misturar, passoSuave, rgb, valor } from '../ruido'
import type { DefinicaoDeTextura } from '../embutidas'
import type { VidaDoChao } from '../meioTermo/chaoNoMundo'

/** Lado do ladrilho em casas. */
const CASAS = 8
const FUNDA = rgb('#917650')
const CLARA = rgb('#a0845d')
const VIDA: VidaDoChao = { tom: [7, 2, -5], luz: 0.015, moita: [-8, -7, -5], broto: [7, 6, 4], meio: rgb('#987d56'), ralo: 0.4 }

function cor(u: number, v: number): number {
  // O terceiro número do ruído é quantas células cabem no lado: sempre inteiro, e a emenda some.
  const mancha = passoSuave(-0.3, 0.3, fbm(u, v, CASAS * 2, 3, 9100))
  const grao = 1 + (valor(u * 512, v * 512, 512, 9101) - 0.5) * 0.02
  const [r, g, b] = misturar(FUNDA, CLARA, mancha)
  return empacotar([r * grao, g * grao, b * grao])
}

export const textura: DefinicaoDeTextura = {
  id: 'barro-liso',
  nome: 'Terra',
  escala: 64,
  casas: CASAS,
  lado: 1024,
  forma: { grupo: 'terra', nome: 'Barro liso' },
  cor,
  vida: VIDA,
}
```

- `cor(u, v)` recebe de 0 a 1 no ladrilho e devolve `0xRRGGBB`. Sem estado e sem sorteio solto: a mesma entrada dá a
  mesma cor.
- `casas: 8` com `lado: 1024` dá 128 texels por casa e repete a cada 8 casas. Para o que cai espalhado (tufo, pedra,
  folha), use `espalhar` (`texturas/espalhar.ts`): ela já dá a volta na borda.
- `fbm` vai de -0,5 a 0,5, com o meio em 0. `valor` vai de 0 a 1.
- **A mancha larga não vai no ladrilho, e a marca rara também não.** O que passa de 2 casas, ou aparece meia dúzia de vezes
  no ladrilho, repete na tela a cada 8 casas. A variação larga entra pelo campo `vida`, que o programa pinta pelo lugar
  no mapa e não repete. As medidas não veem essa repetição: quem vê é você, na folha de 24 x 24.
- Os campos da `vida`: `tom` é o que soma a cada canal em regiões de dezenas de casas; `luz`, a mesma coisa na claridade;
  `moita` e `broto`, a nuvem escura e a clara, de uma ou duas casas; `meio`, a cor média do ladrilho; `ralo`, a fração
  do desenho que sobra entre uma touceira e outra (1 = sobra inteiro).
- O contraste é baixo de propósito: ficha, nome e parede têm de ler por cima. A folha mede isso (seção 11).

### 3.3 Móvel

```ts modelo-movel
/**
 * CEPO DE LENHA (22/12/2026): o toco em que se racha lenha, visto de cima. Como lê a 25% de zoom: um disco claro com
 * aro escuro e três anéis.
 */
import type { MontarMovel } from './contexto'
import { anel, elipse } from './formas'
import { contato } from './motor'

/** A pegada de partida, em px do motor (56 por casa). O desenho acompanha a pegada que o mestre puser. */
const LARGURA = 56
const ALTURA = 56
/** Altura em casas: a sombra sai dela. */
export const ALTURA_DO_CEPO = 0.45
/** Os anéis do corte, em frações do raio. */
const ANEIS = [0.76, 0.5, 0.25] as const

export const montarCepo: MontarMovel = (c, cena) => {
  const k = Math.min(c.w / LARGURA, c.h / ALTURA)
  const casca = elipse(0, 0, 22 * k, 21 * k)
  cena.sombras.push(contato(casca), { forma: casca, z: ALTURA_DO_CEPO * c.g })
  cena.partes.push(
    c.peca(casca, c.m.casca, { bisel: 2, semente: 1 }),
    c.peca(elipse(-0.5 * k, -0.5 * k, 18.6 * k, 17.6 * k), c.m.madeira, { bisel: 0.8, tabua: 0, semente: 2 }),
  )
  ANEIS.forEach((a, i) => {
    const rx = 18 * k * a
    const ry = 17 * k * a
    cena.partes.push(c.peca(anel(-0.8 * k, -0.8 * k, rx, ry, rx - 1.1 * k, ry - 1.1 * k), c.m.madeira, { bisel: 0, contorno: 0, tabua: 0, luz: -0.2, alfa: 0.7, suave: 0.6, semente: 10 + i }))
  })
}
```

- `c.w` e `c.h` são a pegada em px do motor. `c.m.<lugar>` é o material que o mestre escolheu para aquele lugar. Dê de
  um a três lugares, com o nome do dia a dia (`madeira`, `ferragens`, `pano`).
- A prova do móvel precisa da pegada e dos materiais. Escreva-os num arquivo seu fora do git, em
  `tmp/goal-2212/arte/provas/<nome>.ts`:

```ts modelo-prova
import { montarCepo } from '../../../../client/src/texturas/meioTermo/moveis/cepoDeLenha'

export const prova = { tipo: 'cepoDeLenha', nome: 'Cepo de lenha', casas: [1, 1], materiais: { casca: 'nogueira', madeira: 'pinho' }, montar: montarCepo }
```

- Repita na entrega esses três dados (pegada, lugares com o material de partida, altura). O integrador copia de lá.
- A vista 3/4 (`tresQuartos.ts`) é opcional nestes lotes. Sem ela o móvel aparece de cima nas duas vistas.

## 4. O motor em uma página

A **medida** é 56 px por casa, com a origem no centro da peça. O programa escala a imagem pronta.

`c.peca(forma, material, opções)` faz uma peça. As peças vão para `cena.partes` de baixo para cima.

**Formas** (`moveis/formas.ts`): `caixa`, `elipse`, `elipseGirada`, `capsula`, `poligono`, `cadeia` (uma linha com
grossura), `anel`, `barra`, e as contas `uniao`, `menos` e `dentroDe`. Forma própria é um objeto `{ b, d }`: a caixa
`[x0, y0, x1, y1]` e a distância com sinal até a borda, negativa por dentro.

**Material**: `{ classe, rgb }`, com a classe `madeira`, `metal`, `tecido`, `palha`, `pedra`, `corda`, `casca`, `folha` ou
`liso`. A classe traz o grão. Peça com menos de uns 6 px usa `liso`: o veio da ardósia num pedrisco virava pedra azul.

| Opção | Padrão | Para quê |
|---|---|---|
| `bisel` | 1 | largura do chanfro, que é o que dá volume. Até um terço do raio da peça e, em peça miúda, até 1,6 px |
| `contorno` | 0,22 | quanto a borda escurece. Em planta e pedra, de 0,10 a 0,18 |
| `luz`, `tom` | 0 e 1 | clareia ou escurece a peça inteira |
| `suave` | 0 | borda macia, em px. Só em mancha, musgo e fundo; na peça vira borrão |
| `projeta` | nada | sombra desta peça **nas peças de baixo**: `{ dist, forca, suave }`. É o que separa uma folha da outra |
| `tabua` | 8 | largura da tábua na madeira; 0 deixa inteiriça |
| `alfa`, `eixo`, `ruga` | 1, 0, 0 | transparência, rumo do veio, borda irregular |
| `semente` | 1 | muda o grão. Um número diferente para cada peça da cena |
| `textura` | a da classe | textura própria: `(u, v, x, y, peca, s, escala)`, somando a luz em `s[3]` |

**Ajudantes prontos** em `carimbos/pintados/`, para não refazer:

- `_folha.ts`: a folha e a lâmina (`porFolha`), a escada de tons (`tomDaEscada`) e o sorteio fixo (`sorteioDaPeca`).
- `_rocha.ts`: a pedra de facetas com quina gasta (`formaDaRocha`, `texturaDaRocha`).
- `_punhado.ts`: coisas miúdas em ninhos (`espalharPunhado`).

Nunca `Math.random` nem data: o mesmo mapa tem de sair igual em todo computador.

## 5. Luz e sombra

A luz vem de cima, à esquerda: no chão, do lado `(-0,79; -0,61)`. A sombra cai para baixo e para a direita.

- O volume sai do chanfro e de **degraus de tom por plano**: o tampo claro, o lado da luz mais claro, o lado oposto
  escuro. Não pinte bola de luz: disco claro no meio da peça lê como bolha ou alvo.
- O escuro nunca é preto. O motor levanta o fundo da peça até `cena.corDoPiso`. Em planta, ponha
  `cena.corDoPiso = PISO_DA_FOLHA`; em pedra, `[0x45, 0x43, 0x40]`.
- O claro nunca é branco. Nos carimbos pintados, `segurarRealce` prende o canal em 238.

**Quem faz cada sombra:**

| Peça | `altura` | `sombra` | Você pinta | O programa faz |
|---|---|---|---|---|
| carimbo rente (tufo, pedrisco, folha, teia, mancha) | 0 | `'nenhuma'` | a sombrinha dela: `cena.sombras.push({ forma, z: 1 a 4, forca: 0.2 a 0.3, suave })` | nada; e a peça fica por baixo da sombra dos outros |
| carimbo com altura (pedra, toco, tronco) | a do inventário | `'deitada'` | só o contato do pé: `contato(forma, 0.24)` | a sombra jogada, pela silhueta e pela altura |
| copa de árvore | a do inventário | `'deitada'` | **nada no chão**; um cacho no outro é `projeta` | a sombra jogada, e a clareira quando a ficha passa embaixo |
| móvel | no `z` da sombra | não tem | `contato(forma)` e `{ forma, z: altura em casas * c.g }` | desenha a sombra do sol com esse `z` |
| textura | não tem | não tem | nada: chão não joga sombra | nada |

- Num carimbo de cima, nunca use `'em-pe'` nem `'baixa'`. As duas esticam a sombra pela altura do ponto **na tela**, que só
  existe em desenho de lado.
- No móvel, a forma da sombra é a forma da peça, inteira, com o `z` de verdade. Não entregue a forma já arrastada com
  `z: 0`, como móveis antigos fazem: o programa lê a altura do `z`.
- A sombra pega a cor do chão embaixo dela. Por isso é transparente (até 0,3) e nunca cinza chapado.

## 6. Paleta

Parta destas cores. A folha avisa quando a peça passa do canal 245 ou da saturação 0,72.

| Família | Tons, do escuro ao claro |
|---|---|
| copa verde | `#2f5f42` `#397149` `#458253` `#53955f` `#69a66d` `#7fb27a`, com `#a5bd6a` nas folhas de sol |
| copa oliva | `#37502f` `#425f35` `#4f6f3b` `#607f45` `#758f50` `#8ca262`, com `#b9b163` nas folhas de sol |
| capim | `#3f7442` `#4c8547` `#5f994f` `#76a959` `#90ba6c` `#a6c77f` |
| grama do chão | `#589c50` `#62a757` `#6fb35e` `#7fc067` `#94cf7a` |
| granito | `#6e6a62` `#9a968b` `#bfbcaf` |
| arenito | `#7c6449` `#ab9068` `#c8b187` |
| torrão de terra | `#6b5040` `#7c5f4a` `#8d6d54` `#a08064` |
| folha seca | `#7d6147` (velha) `#8f5b43` `#96694a` `#a5764d` `#b18a52` `#7f7d4f` (ainda verde) |
| fio de teia | `#a9a89f` (véu) `#e8eae5` (fio) |
| musgo e ferrugem | `#6f7d4b` e `#b56e50` |

O resto está em `client/src/texturas/meioTermo/paleta.ts` (38 cores com nome). Cor nova só quando nenhuma serve, e ao lado
das vizinhas.

Para a peça não sumir, compare com a cor média do chão em que ela vai mais:

| Chão | Cor média | Claridade (0 a 1) |
|---|---|---|
| grama | `#7dc267` | 0,68 |
| terra | `#987d56` | 0,50 |
| madeira clara | `#ad987b` | 0,61 |
| pedra clara | `#c8c3b8` | 0,77 |

Peça da mesma cor do chão (tufo na grama, torrão na terra) se separa pela **claridade**: miolo claro, volta escura e a
sombrinha. Nunca por contorno.

## 7. Escala

| Medida | Quanto |
|---|---|
| uma casa | 56 px no motor; 64 px na tela, a 100% de zoom, na grade comum |
| o menor detalhe que ainda aparece a 100% | 1,5 px do motor. Menor que isso, tire ou engrosse |
| linha (trinca, fio, junta) | meia largura de 0,4 a 0,6 px |
| ficha comum | 1 casa. Pedra solta, 1,1; tufo, 0,7; copa redonda, 3,5 |

- O tamanho de cada peça está no inventário. Tamanho natural errado estraga a cena mesmo com desenho bom.
- Quem lê o mapa vê a peça a 64 px por casa. Desenhe para esse tamanho e só depois confira de perto.
- Poucas formas grandes e firmes. Na textura, coisa que aparece mais de 20 vezes por casa vira ruído.
- Coisa miúda se desenha em **punhado** (pedrisco, folha, lasca), não uma por uma.

## 8. Semente, versão limpa e gasta, chave de cache

| | Carimbo pintado | Móvel | Textura |
|---|---|---|---|
| o que varia sozinho | 8 desenhos, pelo giro; o tom, uns 4% para cima ou para baixo | o grão, pela semente; alguns tipos mudam o arranjo pelo id | a `vida`, pelo lugar no mapa |
| outra cor | outro `export` do mesmo arquivo (`oliva`, `areia`) com id próprio | outro material no mesmo lugar | outra textura com o mesmo `forma.grupo` |
| versão gasta | outro `export` do mesmo arquivo, id com `-gasta` | arquivo em `moveis/versoes/<tipo>Versoes.ts`; a primeira versão é o desenho base | outra textura com o mesmo `forma.grupo` |
| a chave de cache | id + desenho (0 a 7) | tipo, vista, materiais, forma, pegada em passos de 0,1 casa, versão, giro e nível | id |

- **Limpa** é a peça inteira, usada, sem dano. É a que vai primeiro no arquivo.
- **Gasta** muda de duas a quatro coisas grandes: uma quina lascada, uma trinca que atravessa, uma mancha de musgo ou
  ferrugem, a cor um pouco mais escura e apagada. Ela lê diferente a 64 px por casa. Sujeira espalhada por igual não é
  versão gasta, é ruído.
- A cor nova sai de uma função que recebe os tons, como `pedra(id, nome, tons)` em `pedraMedia.ts`. Não copie o arquivo.

## 9. Peso

O custo é a soma das áreas das caixas das peças. Peça grande e transparente custa igual a uma cheia.

| Peça do piloto | Peças na cena | Arte (texels) | Tempo do pior desenho |
|---|---|---|---|
| copa redonda (3,5 casas) | 369 | 512 | 78 ms |
| folhiço (2,4) | 91 | 512 | 23 ms |
| teia (1,2) | 1, com textura própria | 256 | 59 ms |
| tufo (0,7) | 75 | 256 | 50 ms |
| pedra (1,1) | 6 | 256 | 11 ms |
| pedrisco (1,3) | 44 | 256 | 4 ms |
| grama de lâminas | não tem | 1024 | 1.220 ms o ladrilho, fora da tela, uma vez |

São os menores tempos de quatro medidas, com outros programas rodando na mesma máquina.

- O teto é 120 ms para peça grande, 60 ms para peça miúda e 1.500 ms para o ladrilho. A folha imprime o tempo. A
  primeira peça da lista sai uns 60% mais lenta (o motor ainda está esquentando), e com a máquina cheia o número
  triplica: meça de novo antes de cortar desenho.
- Os oito desenhos de um carimbo com arte de 512 ocupam 11 MB na placa de vídeo. Só peça acima de 2 casas chega a isso.

## 10. Erros proibidos

| O que se vê | De onde vem | Como conserta |
|---|---|---|
| contorno preto, cara de adesivo | risco em volta, `contorno` alto, fundo sem `corDoPiso` | borda da própria cor; separe as peças com `projeta` |
| peça vista de lado | tronco, pé, face da frente, sombra de um lado só do desenho | pense no que se vê de um telhado. Árvore é copa, sem tronco |
| brilho plástico, miçanga | `bisel` do tamanho da peça, quina quase branca, mancha de luz redonda | `bisel` menor, dois ou três planos de tom |
| repetição visível | marca forte no ladrilho, mancha de mais de 2 casas dentro dele | tire a marca que o olho acha duas vezes; mancha larga vai em `vida` |
| borrado de perto | `suave` em tudo, detalhe menor que 1 px, sombra larga demais | a silhueta é firme; olhe a lupa |
| agave, alcachofra, suculenta | tudo saindo de um ponto só, em roda perfeita | vários pés, rumo sorteado, folhas soltas por cima, tamanhos diferentes |
| confete | coisas miúdas a distâncias iguais | ninhos: uma grande com as pequenas em volta, e vão livre entre eles |
| pisca-pisca de contraste | todo elemento com luz e sombra no máximo | o contraste forte fica no lugar que o olho deve ver primeiro |
| disco escuro aparecendo na beira | contato maior que a silhueta | o contato usa a mesma forma da peça; copa não tem contato |
| buraco no meio | peças em roda, sem nada embaixo | uma massa escura por baixo de tudo, sem chanfro e sem contorno |
| luz que gira | `c.giro` usado na conta da luz | o giro entra só em posição e rumo |
| peça cortada no quadro | desenho maior que `casas` em algum giro | a folha diz "sai do quadro: SIM"; encurte |
| peça que some no chão | mesma claridade do chão | miolo mais claro ou volta mais escura, e a sombrinha |
| cópia da referência | desenhar olhando a imagem | feche a imagem; trabalhe pela descrição |

## 11. A prova

As ferramentas ficam em `tmp/goal-2212/arte/`, fora do git. Rode da raiz do repositório.

**No dia a dia, a folha rápida.** Só Node: sem navegador, sem servidor e sem fila. Sai em segundos.

```
node tmp/goal-2212/arte/folha.mjs --nome meu-lote --saida <pasta das fotos> client/src/carimbos/pintados/minhaPeca.ts
```

Aceita vários arquivos juntos, de qualquer tipo. Saem:

| Folha | O que mostra |
|---|---|
| `<lote>-64-a` e `<lote>-64-b` | a peça a 64 px por casa em grama, terra, madeira e pedra, com três peças nossas ao lado |
| `<lote>-miudas-128` e `<id>-128` | a 128 px por casa |
| `<lote>-variantes` | os oito desenhos do carimbo |
| `<id>-textura` | 6 x 6 casas de perto e 24 x 24 de longe, com uma textura irmã embaixo |
| `<id>-lupa` (só com `--so lupa`) | pixel a pixel, três vezes maior: borrado e contorno aparecem aqui |

Ela também escreve o tempo, o canal mais claro, a saturação, se o desenho sai do quadro e, na textura, os limites do
teste do programa. `FALHA` na textura reprova no teste do catálogo: conserte antes de entregar. Os poucos pixels "fora do
teto de cor" num realce claro são aviso.

**No fim, a prova no programa.** Abre o editor de verdade, põe as peças no catálogo daquela página só e fotografa. Precisa
da vez na fila do navegador:

```
node ~/jogos/goal-2212/vez.cjs navegador --quem <item> -- node tmp/goal-2212/arte/prova.cjs --nome meu-lote --saida <pasta das fotos> client/src/carimbos/pintados/minhaPeca.ts
```

**Leia cada imagem e responda:**

1. A 64 px por casa, dá para dizer o que é em um segundo?
2. A frase "como lê a 25%" é verdade?
3. Ao lado do forno, da cisterna e da carroça, parece do mesmo jogo? Mesma luz, mesmo peso, mesmo tanto de detalhe?
4. Os oito desenhos são a mesma coisa, do mesmo tamanho?
5. Lê nos quatro chãos? Em qual ela some?
6. De perto, tem quina firme ou tem borrão? Tem algum risco preto?
7. Na textura de 24 x 24 casas, o olho acha a mesma marca duas vezes?

Um "não" é mais uma volta. Anote o que mudou: o comentário do arquivo guarda o que foi tentado e por que não serviu.

## 12. A entrega

O artista faz commit **só do arquivo da peça**. No relatório vão: id, tipo, tamanho em casas, altura, tempo de desenho,
versões, a folha final e o que ainda incomoda. No móvel, também os lugares de material.

O integrador liga as peças, uma vez por lote:

- **Carimbo:** `carimbos/novos/index.ts` (`CARIMBOS_NOVOS` e `PALETA_DOS_NOVOS`), a altura em `regras/sombra/alturas.ts` e,
  se for árvore, a linha da copa em `regras/copas.ts`, com o centro no meio do desenho.
- **Textura:** `texturas/embutidas.ts` (`TEXTURAS_EMBUTIDAS`, ao lado das irmãs do grupo) e os testes `embutidas.test.ts` e
  `embutidas.hash.test.ts`.
- **Móvel:** o que está em `client/src/lib/mobilia/CLAUDE.md`: tipo, catálogo, grupo, época, palavras de busca, materiais e o
  montador no fim de `moveis/doIndice/montadoresSegundaMetade.ts`.

## 13. O que o piloto ensinou, peça por peça

| Peça | Primeira volta | O que resolveu |
|---|---|---|
| `copa-redonda` | rodas de folhas em volta de um centro: alcachofra | seis ou sete cachos em volta e um no meio, cada um com quatro rodas; rumo da folha sorteado; seis folhas soltas por cima; o tom sobe em degraus, sem mancha de brilho |
| `tufo-de-capim` | lâminas largas de um ponto só: agave | lâmina fina (2 px), 38 a 74 por tufo, vários pés, massa escura embaixo, três camadas de tom |
| `pedra-media` | bloco igual e grão forte | oito pedras escritas à mão, facetas em três tons, quina gasta, grão pela metade |
| `pedrisco-ralo` | bolinhas com brilho: miçanga | cacos de cinco ou seis lados, `bisel` raso, material `liso`, ninhos |
| `folhico-miudo` | folhas iguais a distâncias iguais: confete | uma camada velha e apagada embaixo, folhas novas em cima, gravetos e bolotas, manchas de forma torta |
| `grama-de-laminas` | leques de um ponto só: conchas | mechas de lâminas quase paralelas, rumo por ruído largo, sombra que puxa para o verde em vez de escurecer |
| `teia-de-canto` | fios grossos por igual | fio que afina e some para a ponta, canto exato na quina da parede, voltas frouxas |
