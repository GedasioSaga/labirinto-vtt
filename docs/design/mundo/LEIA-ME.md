# Continentes e mapas-múndi: protótipo

Abra `index.html` com dois cliques. Funciona sem internet e sem instalar nada. É só o protótipo: nada disto está no programa ainda.

## O que dá para fazer

- **Nascer um mundo.** "Sortear mundo" faz outro com as mesmas escolhas. O tamanho troca entre um continente e o mapa-múndi com polos. Quanto de mar e quantos reinos ficam à vista; o resto está em "Mais escolhas": continentes, recorte da costa, ilhas, montanhas, calor, umidade, rios, lagos, vulcões, crateras, cânion, redemoinho, furacão, cidades, sotaque dos nomes, largura em quilômetros.
- **Trocar o estilo num clique**, com o mesmo mundo: Ilustrado, Pergaminho, Reinos temáticos, Satélite pintado, Atlas e Político. Cada peça da folha liga e desliga em "O que aparece na folha".
- **Desenhar à mão.** Terra, mar, serra, aplainar, rio, lago, clima, ilha, vulcão, fronteira e lugar ficam na barra da esquerda, cada um com o seu atalho. Tudo volta com Ctrl+Z. O que já existia continua onde estava, com o mesmo nome.
- **Mexer nos reinos.** Clique no nome ou no brasão: nome, tema, cor, brasão com a sua imagem, unir com outro, separar em dois.
- **Mexer nos lugares.** Clique na cidade para abrir o cartão, arraste para mudar de lugar, dois cliques no nome para trocar o nome em cima do mapa.
- **Viajar.** No cartão da cidade, "Levar o grupo": a pé, a cavalo, de navio ou de dirigível, um dia por vez ou até o fim. "Medir" dá a distância e os dias entre dois pontos.
- **Ver como a jogadora.** Só aparece o que o grupo conhece; o resto é papel em branco. Abre andando, pintando com "Revelar" ou com "Mostrar às jogadoras" no cartão do reino, como um mapa comprado. O que está marcado como segredo não aparece.
- **Ir do mundo à cidade.** "Abrir o mapa desta cidade" mostra uma planta do tipo que combina com o lugar e a receita dela para o protótipo das cidades.
- **Guardar.** A receita é uma linha de texto que refaz o mundo inteiro, com o desenho à mão. A imagem sai com 4096 pixels de largura.

## Decisões tomadas aqui

- A folha é deitada nos dois tamanhos. Mapa em pé ficou de fora.
- O lugar misterioso nasce como segredo; o resto nasce visível quando o grupo passa por ali.
- As jogadoras começam conhecendo a volta da primeira capital.
- A névoa esconde o chão tapando com papel. No programa, o mestre tem de mandar a folha já recortada, para o que é segredo não sair do computador dele.
- A imagem sua no brasão não vai na receita: ela pesa mais que o mundo.

## Três perguntas

1. Qual dos seis estilos deve abrir de fábrica quando você criar um mundo novo? Hoje é o Ilustrado.
2. Quando o grupo viaja, a faixa que se abre no mapa está do tamanho certo, ou devia mostrar mais em volta?
3. Ao clicar numa cidade do mundo, ela deve nascer sempre a mesma, ou você quer sortear até gostar e aí guardar?

## Para quem for mexer

- `fonte/conta/`: a conta pura, sem tela. A mesma receita dá o mesmo mundo.
- `fonte/pintor/`: o desenho em tela, igual na página e no node.
- `fonte/tela/`: a página. `fonte/trabalhador.js`: o que roda fora dela, para nunca travar.
- Montar: `node docs/design/mundo/fonte/montar.cjs`. Testar: `node --test docs/design/mundo/mundo.test.mjs`.
- As fontes e as licenças estão em `REFERENCIAS.md`.
