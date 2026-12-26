# O canhão do programa contra o protótipo aprovado (26/12/2026)

O protótipo (`docs/design/imersao/canhao/index.html`) e o programa (0.6.62) foram gravados fazendo a mesma coisa na tela de
quem atira: encostar, pegar, mirar, firmar, atirar, voo, queda e depois. As duas gravações viraram folhas de contato, um
quadro a cada 0,1 s, uma linha para cada lado, em três mesas: dia, escuro e torre fechada.

A comparação é do programa **antes** desta mudança. A última coluna diz o que mudou.

## O que faltava

| Momento | Protótipo | Programa (0.6.62) | Agora |
|---|---|---|---|
| Pegar: a vista | Abre em ~0,4 s até o alcance caber na tela | Parada. O alcance passava da tela | Abre sozinha até caber e volta ao largar; se ela mexe na câmera, a mão dela manda |
| Pegar: o alcance | Setor desenhado no chão: beira, grade fina, miolo proibido riscado, sombra das paredes | Duas linhas finas, quase apagadas | Setor com beira, grade, miolo riscado e a sombra das paredes que ela conhece |
| Pegar: a mira | Um arco com ponteiro gira e fecha no lugar | Aparecia pronta | Entra girando, com ponteiro |
| Mirar: a peça | O cano vira para a mira, devagar, com peso | Parado. Só a mira andava | Vira com o peso de cada modelo, no mapa de quem atira e no do mestre |
| Mirar: a mira | Persegue o mouse com inércia; um fio liga os dois | Andava reto, em velocidade fixa | Persegue com inércia, com o fio do peso |
| Firmar | O anel fecha e pisca; estalo | Fechava sem sinal | Fecha, clareia e estala |
| Mirar: cada canhão | Mira e alcance próprios de cada modelo | Uma mira só | Uma mira para cada modelo |
| Caminho da bala | Traço que corre até onde ela cai, com X na parede | Linha apagada | Traço que corre e X onde a parede segura |
| Clique | Marca o lugar; a peça vira e atira ao chegar | Atirava na hora, de onde a mira estava | Marca, vira e atira ao chegar (até 2,5 s) |
| Tiro: o clarão | Estouro grande e a luz banhando o chão em volta | Um ponto de luz pequeno, 0,1 a 0,3 s | Estouro, halo e banho de luz |
| Tiro: a peça | Recua e volta devagar; arte recuada onde ela existe | Parada | Recua e volta, com a arte recuada |
| Tiro: a tela | Dá um tranco para trás no disparo | Nada no disparo | Tranco no disparo e tremor na queda |
| Fumaça da boca | Nuvem que cresce, anda e some em ~1,2 s | Fumacinha até ~0,9 s | Nuvem que cresce, anda e some |
| Voo | Bala com sombra que se afasta e volta | Bala pequena | Bala com sombra e rastro |
| Queda | Fogo, pedras que pulam, poeira, cratera | Poeira curta e cratera fraca | Fogo, pedras, poeira e a marca que fica |
| Depois | A mira fica à vista, apagada, com o arco da recarga | A mira sumia de 0,4 a 1,1 s | Fica à vista, apagada, com o arco da recarga |
| Som | Gatilho, compressor e teto macio: o estouro enche | Um terço do volume, para não estourar | Gatilho e a mesma mesa de som do protótipo |

## Por que a tela dele parecia parada

1. **A mira existia, mas estava no mapa de baixo.** O canhão dele fica num piso alto. A página desenha dois mapas nesse caso:
   o de baixo, borrado, vem primeiro. A mira, o clarão e a bala eram desenhados nesse primeiro mapa e ficavam escondidos.
2. **A bala morria na própria torre.** "Para na parede" vem ligada, e numa torre fechada todo tiro caía a uma casa do cano.
3. **O alcance não cabia na tela**, e a vista não abria.

## A regra da mureta

As paredes do cômodo ou da torre em que a peça está, a até 3 casas da beira dela, deixam o tiro reto sair em qualquer
rumo. As de depois seguram, e as de uma casa grande também. A porta secreta e a parede comum dão a mesma tela: a conta da
jogadora é sobre o mapa que ela conhece. A regra mora em `client/src/regras/muretaDoCanhao.ts`.

## O que o protótipo tem e o programa segue sem ter

- **O número do dano na tela de quem atira.** O dano é do mestre: ele confirma antes de aplicar, e mostrar antes contaria a ela
  a vida e a defesa do alvo.

## O que entrou depois da primeira comparação

- **O tiro no escuro.** Quando a bala dela cai fora da luz, a bola de fogo, o anel, a brasa e a fumaça iluminada por baixo sobem no
  ponto em que ela mirou, do tamanho e com a duração da queda à vista. É sempre igual, com ou sem alvo, parede ou porta
  secreta, e não mostra chão, pedra nem marca. O fogo segue a força do "Clarão", e a fumaça, a da "Fumaça".
- **O tamanho do fogo.** A vista aberta encolhia as casas, e o tiro encolhia junto. O fogo, a fumaça e o clarão ficam do
  tamanho que tinham no protótipo (34 px por casa), até um terço maiores que a casa.
- **A vista.** Conta o alcance, a peça e a ficha dela, no que o Painel, a barra e o menu da vez deixam livre.
- **A carta do mestre** diz a que distância a parede segurou a bala e tem o botão "Passar por cima das paredes".
- **A ficha atingida.** Quando o mestre aplica o tiro, a ficha que ela viu ser pega é empurrada e clareia, sem número.
- **O som, medido.** Muralha a 10 casas: de -28,5 para -17,3 LUFS, pico de -1,1 dBFS, sem corte e sem clique. O estouro sai em
  0,00 s, a queda em 0,40 s e as pedras vão até cerca de 1,2 s. Medir não é ouvir: quem decide é quem joga.
- **A peça não vira mais um bloco liso** enquanto a arte virada ou recuada é pintada: a de antes fica no lugar.
