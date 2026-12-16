# Atlas 3D · o que o acervo consegue representar
A navegação em **Atlas 3D** organiza as malhas que já existem. Seus contadores
mostram as estruturas encontradas em cada camada do modelo selecionado,
não o número total de estruturas descritas na anatomia humana. Uma malha pode
ser parte de uma estrutura maior. Nenhum ativo anatômico novo faz parte desta
edição: as malhas masculinas são Z-Anatomy / BodyParts3D, CC BY-SA 4.0;
as do tronco/pelve femininos são NIH HRA, CC BY 4.0. Consulte
[`NOTICE`](public/models/detailed/NOTICE) e [`LICENSE`](public/models/detailed/LICENSE).

| Área | Coberto na navegação | Parcial / próximo passo |
|---|---|---|
| Coração | Câmaras, papilares documentados, folhetos selecionados, coronárias principais, vasos da base; ciclo no laboratório | Não certifica todos os segmentos de cordas/trabéculas ou um sistema de condução 3D medido. A contração é didática. |
| Encéfalo | Giros e alguns sulcos, núcleos, ventrículos, vasos; laboratório funcional separado | Fascículos incompletos; não é tractografia, EEG ou perfusão. |
| Tórax | Lobos, pleura, diafragma, árvore brônquica e artérias segmentares | O volume próprio de cada segmento não foi validado; planos do mediastino não são uma dissecção completa. |
| Cabeça e pescoço | Ossos da base e face, nervos cranianos selecionados, tireoide/músculos | Forames e planos fasciais não individualizados de forma completa; não mapear nervo ou forame ausente. |
| Abdome | 10 camadas de referência: vísceras, ductos biliares/pancreáticos, sistema porta e veias hepáticas, tronco celíaco, vasos mesentéricos, tubo digestivo, omentos/peritônio, retroperitônio/rins, parede/inguinal e linfonodos | Cenários didáticos de Couinaud, omentos e mesentério em Dissecar não representam segmentação real do paciente. |
| Pelve | Referências ósseas, âncoras do assoalho, vasos e órgãos disponíveis nos modelos | Tronco feminino não equivale a corpo inteiro; malhas reprodutivas distintas, variantes e fáscias não exaustivas. |
| Mão / pé / articulações | Ossos, ligamentos selecionados, nervos e vasos; laboratórios de movimento preservados | Não representa parâmetros biomecânicos medidos nem todos os ligamentos/articulações como malhas separadas. |
| Músculos / pele | Fáscias selecionadas; fichas de origem, inserção e ação para seis músculos | Não há ficha verificada de todas as 3.478 estruturas nem coordenadas de fixação. Pele, fáscias e dissecção são parciais. |

## Coração, tórax, cabeça e pescoço: roteiros guiados

No acervo masculino há nove roteiros com 28 planos de estudo. Eles separam
câmaras e fluxo, aparelho valvar e circulação coronariana; topografia do tórax,
árvore brônquica e hilos; base craniana e face, nervos cranianos e planos
cervicais. Cada plano permite isolar uma malha presente e voltar ao conjunto.
Leitura anatômica e catálogo de malhas têm links separados. A opção no modelo
feminino troca o acervo, sem sobrepor os corpos. Os roteiros não equivalem a
malhas independentes dos forames, volumes de segmentos pulmonares, fascículos
ou simulação individual do aparelho valvar.

## Abdome: detalhes complementares
Em cada camada a lista corresponde a um único acervo. O tronco feminino inclui
ductos hepáticos e cístico, ramos porta direito/esquerdo, quatro porções do
duodeno e os ligamentos falciforme/hepatoduodenal. O masculino inclui os dois
omentos e ramos anterior/posterior das artérias renais direita/esquerda. Não
misture esses acervos para simular um corpo único. A dissecção oferece sete
vistas didáticas (incluindo mesentério/peritônio e oito segmentos de Couinaud).
Sem plexos celíaco/mesentérico individualizados, segmentação vascular completa
ou todas as variantes. [OpenStax: fígado, pâncreas e vesícula](https://openstax.org/books/anatomy-and-physiology-2e/pages/23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder).

### Roteiros de relações em profundidade
São cinco roteiros e 21 planos. O canal inguinal, a bainha do reto, a bolsa
omental e a fáscia renal têm referências por estruturas vizinhas e estudos
vinculados quando disponíveis, sem superfícies inventadas. Os roteiros separam
os pedículos renais direito e esquerdo, situam o plexo celíaco e relacionam
vasos pancreaticoduodenais e variantes dos ductos às malhas disponíveis.
O padrão de cada acervo não é uma representação de todas as variantes.

- **Parede:** linha alba e retos, oblíquos, plano profundo com transverso e
  parede posterior com psoas e rins. Sem bainha do reto e canal inguinal completos.
- **Ductos:** hepáticos → cístico e colédoco → pâncreas e duodeno descendente.
  A ampola, quando presente no acervo, é selecionável; não há todos os
  esfíncteres individuais nem variantes. Link para o estudo de colelitíase.
- **Peritônio:** referências ligamentares, omento maior e omento menor, mais link
  para janela FAST. Volume peritoneal contínuo, bolsa omental e recessos não foram
  reconstruídos como malhas. A janela FAST não registra nem segmenta espaços.

Para representar recessos, fáscias e microvasos ausentes, seriam necessárias
segmentações identificadas por estrutura, de imagens com resolução suficiente
ou dissecções de referência, com redistribuição autorizada e revisão anatômica.
O roteiro não extrapola a geometria dos modelos atuais.

### TC e órgãos da mesma aquisição: SPL Abdominal Atlas
Em **Atlas 3D → Abdome → Explorar TC e órgãos do mesmo exame · SPL**, abra o ZIP
oficial de 34,9 MB diretamente no navegador. A edição pública conferida contém
113 planos em grade NRRD LPS de 256 × 256 × 113 (0,9375 × 0,9375 × 1,5 mm)
e 94 rótulos identificados no mapa. Inclui, por exemplo, fígado, vesícula,
pâncreas, rins, tronco celíaco, artérias mesentéricas e estruturas da parede.
A veia porta e a veia mesentérica superior, por exemplo, são um único rótulo
na fonte; o app não desfaz essa união artificialmente.

A escolha de uma estrutura leva a um voxel que realmente pertence ao rótulo,
colore a máscara nas reconstruções e cria uma superfície no referencial da TC.
O pacote é identificado pelo SHA-256 e TC/máscaras só são admitidas se
compartilharem dimensões, origem e direções. A superfície aproxima os limites
dos voxels; os contornos, variantes e patologias não foram validados para uso
clínico. Não é reconstrução dos DICOM originais nem renomeia outros exames.

Os dados não são hospedados, armazenados ou incluídos no repositório. O usuário
obtém a [fonte oficial](https://www.openanatomy.org/atlas-pages/atlas-spl-abdomen.html)
e pode consultar a [licença, Parte B](https://www.openanatomy.org/atlas-pages/slicer-license.html).
Crédito: Florin Talos, Marianna Jakab e Ron Kikinis; Surgical Planning
Laboratory, Brigham and Women’s Hospital. O importador não cobre outros
pacotes NRRD nem completa estruturas que não foram rotuladas nesse acervo.

## Caso → imagem → posição em 3D
- A TC e a RM da [publicação de Wang et al.](https://www.frontiersin.org/journals/medicine/articles/10.3389/fmed.2026.2024712/full)
  mantêm a imagem do caso e abrem o **segmento VII didático**, sem projetar a lesão.
  Na USG abdominal, mudar a janela atualiza as malhas de referência, sem fundir
  a imagem com coordenadas 3D.
- Três casos públicos curados possuem referências específicas de estruturas e
  lateralidade do achado. O link seleciona a **estrutura de referência** mantendo
  a imagem à vista; não projeta a lesão para uma coordenada inventada.
- Em pilha FLAIR de ordem confirmada, o plano do modelo genérico representa a
  **posição relativa do corte**; não é um registro espacial de paciente.
- TC/RM DICOM locais continuam no leitor de imagens: cortes seguem posição,
  orientação e espaçamento válidos. Máscaras DICOM SEG compatíveis podem ser
  exibidas na geometria do exame. Registro do atlas genérico por marcos é
  aproximado. Um corte navegado de 1 mm não garante resolução anatômica de 1 mm.
- Casos importados automaticamente ficam didáticos/referenciais até haver
  ligação revisada e dados adequados: não são classificados em regiões
  por palavras isoladas e não recebem coordenadas sintéticas.

## Composição e dissecção no estúdio

- O **Atlas 3D integrado** masculino usa osso, músculo e vísceras do mesmo acervo [Z-Anatomy/BodyParts3D](https://github.com/Z-Anatomy/Models-of-human-anatomy/blob/master/Readme.md), mantendo a posição dos nós originais. O deltoide usa suas três porções de cada lado; o peitoral, as porções clavicular e esternocostal; a coxa, malhas selecionadas, como reto femoral, vastos e sartório. Não inclui todos os músculos. A composição feminina usa apenas estruturas do tronco e pelve NIH HRA; não reaproveita malhas masculinas.
- As camadas do Atlas podem ser ligadas/desligadas no mesmo visor sem trocar câmera ou tela. Comece com esqueleto e órgãos principais, adicione músculos e use **Focar região** apenas para aproximar. Não há uma camada de pele registrada sobre a anatomia de referência; a pele esquemática pertence ao simulador de incisão, separado. A pele BodyParts3D externa não deve ser usada para inferir correspondência espacial.
- A posição e a lateralidade vêm dos identificadores bilaterais e coordenadas do acervo. Na vista anterior, o lado direito anatômico fica à esquerda de quem observa. Como referência externa para as relações entre parede, vísceras e vasos, use o [SPL Abdominal Atlas](https://www.openanatomy.org/atlas-pages/atlas-spl-abdomen.html), baseado em TC de outro indivíduo, sem alegar correspondência espacial direta.

### Estúdio por regiões

- Use **Estudar região** para navegar no guia. Os roteiros mostram peças no mesmo corpo, sem esconder automaticamente os vizinhos; **Focar região** aproxima a câmera quando solicitado. Os planos pélvicos e urinários reúnem, no feminino, bexiga, útero, reto, sigmoide e partes dos rins; no masculino, bexiga, próstata, intestino e rins disponíveis. Não se combinam geometrias de acervos distintos.
- **Coração:** câmaras e grandes vasos; valvas/papilares disponíveis; coronárias. A apresentação não contém todas as cordas, o sistema de condução individual ou a microcirculação. Ciclo cardíaco e eco são simuladores separados.
- **Pulmões e tórax:** lobos e diafragma; vias brônquicas; hilos e mediastino. Os brônquios segmentares disponíveis não são fronteiras volumétricas de segmentos, e o modelo é estático.
- **Encéfalo:** giros e sulcos disponíveis; núcleos/cavidades; tronco e circulação. A superfície é um conjunto de peças, não um córtex íntegro. Função cerebral e focos de caso não são atividade medida nem segmentação de paciente.
- **Cabeça e pescoço:** base/face; pares cranianos disponíveis; eixos cervicais. Não há reconstrução contínua das fáscias, espaços cervicais ou todos os forames.
- Referências externas para comparação, não para sobreposição: [SPL/NAC Brain Atlas](https://www.openanatomy.org/atlas-pages/atlas-spl-nac-brain.html) (RM de outro indivíduo), [SPL Head and Neck Atlas](https://www.openanatomy.org/atlas-pages/atlas-spl-head-and-neck.html) (TC de origem distinta), e leitura anatômica de [coração](https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy) e [pulmões](https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs). O acervo feminino não fornece as malhas completas destes quatro roteiros.
