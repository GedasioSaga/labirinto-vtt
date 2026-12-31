# Referências

O que foi estudado para fazer o protótipo, e o que veio de cada um. Nada de código, imagem, nome, brasão ou desenho de costa foi copiado: as contas foram escritas do zero e todos os símbolos são nossos.

## Terra, água e relevo

| O que ensinou | Fonte | Licença |
|---|---|---|
| Encher os buracos do chão a partir do mar, para todo rio achar a foz sem subir (Priority-Flood) | R. Barnes, C. Lehman, D. Mulla, "Priority-Flood: An Optimal Depression-Filling and Watershed-Labeling Algorithm for Digital Elevation Models", Computers & Geosciences 62, 2014 ([arXiv 1511.04463](https://arxiv.org/abs/1511.04463)) | artigo, só a ideia |
| Placas que se empurram: serra no choque, arco de ilhas em volta | Y. Cortial, A. Peytavie, E. Galin, E. Guérin, "Procedural Tectonic Planets", Computer Graphics Forum 38, 2019 ([DOI 10.1111/cgf.13614](https://doi.org/10.1111/cgf.13614)) | artigo, só a ideia |
| Vento, chuva e sombra de chuva atrás da serra; rio como árvore | Red Blob Games, [mapgen4](https://www.redblobgames.com/maps/mapgen4/) | Apache 2.0, só a ideia |
| Fronteira que segue serra e rio porque andar por ali custa caro; notas de mapa de fantasia | M. O'Leary, [Generating fantasy maps](https://mewo2.com/notes/terrain/) e [mewo2/terrain](https://github.com/mewo2/terrain) | MIT, só a ideia |
| Distância exata até a costa, em tempo linear | P. Felzenszwalb, D. Huttenlocher, "Distance Transforms of Sampled Functions", Theory of Computing 8, 2012 | artigo, só a ideia |
| Alisar linha cortando cantos | G. Chaikin, "An algorithm for high-speed curve generation", 1974 | domínio comum |

## Nomes no mapa

| O que ensinou | Fonte |
|---|---|
| Nome de área abre as letras e acompanha a forma; nome de ponto fica à direita e acima quando dá; água em itálico | E. Imhof, "Positioning Names on Maps", The American Cartographer 2, 1975 |
| Ordem de prioridade e o que pode ser largado quando não cabe | [Axis Maps, Labeling and text hierarchy](https://www.axismaps.com/guide/labeling) |
| Letra diferente para cada coisa, sem passar de três | Ordnance Survey, guia de texto em mapas |

## Letras

Todas com a SIL Open Font License 1.1, que deixa embutir e recortar. Só os sinais do português foram guardados em `fonte/letras/`.

| Arquivo | Letra | Autoria |
|---|---|---|
| `titulo` | Cinzel | The Cinzel Project Authors |
| `antiga`, `antigaItalica` | IM Fell English | Igino Marini |
| `atlas`, `atlasItalica` | Libre Caslon Text | The Libre Caslon Text Project Authors |
| `reta` | Alegreya Sans SC | The Alegreya Sans Project Authors |

## Imagens

As miniaturas das cidades em `fonte/miniaturas/` saíram do gerador de `docs/design/cidades`. As dos estilos e dos mundos prontos saem de `fonte/miniaturas.cjs`.

As imagens de ideia que vieram com o pedido são de outros artistas: serviram para olhar o nível de acabamento e não estão no repositório.
