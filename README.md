# Mapa Clínico

**Do Corpo à Clínica** — aplicativo web educacional em português para integrar anatomia, radiologia e raciocínio clínico.

## O que esta versão faz

- **Caso integrado de AVC**: vinheta, imagem com marcação por toque ou teclado, pergunta de topografia e correção com o Atlas contextual. A tela inicial e o menu priorizam o estudo e a revisão; as ferramentas avançadas ficam em um único grupo. As áreas têm um caminho de retorno com a seleção de abertura. Na correção integrada, TC, encéfalo funcional e leitor DICOM alternam na mesma tela. O progresso didático é salvo no navegador; erros podem ser refeitos diretamente em **Minha revisão**.
- **Encéfalo funcional** dentro de Anatomia 3D. Regiões selecionáveis, vínculos esquemáticos e sequência controlável para movimento voluntário, crise focal temporal, AVC isquêmico e delirium. O caso de AVC e a escala do neurônio estão ligados ao módulo. Os pontos seguem referências de malhas do Atlas; não representam tratos rastreados, EEG, perfusão medida ou um cérebro de paciente.
- **Cortes métricos no Atlas**: passo de 1 mm nos três planos, relativo aos limites da estrutura selecionada na malha de referência. O passo não aumenta o detalhe da malha nem representa a anatomia do paciente. Também disponível nas malhas de coração e encéfalo do Laboratório 3D. No DICOM, o aplicativo mostra a geometria em milímetros, distingue a resolução nativa do passo solicitado e permite sobrepor lesão e órgão quando há máscaras DICOM SEG compatíveis da mesma série.
- **Acessibilidade no treino**: marcação, ajuste da sonda e seleção de estruturas também por botões e teclado, sem exigir arrastar.

- **Laboratório de ECG** com coração 3D, vetor sincronizado ao traçado, 12 derivações convencionais e derivações direitas e posteriores. Inclui nove padrões sintéticos, velocidade e ganho ajustáveis, reprodução com pausa, guia de leitura e diagrama hexaxial arrastável com cálculo do eixo frontal.
- **5º período:** mais de 200 tópicos em 10 áreas, com explicações, questões e situações clínicas originais. As seis trilhas ampliadas foram guiadas pelos programas e pelos temas identificados nas aulas; a busca por área e o índice mostram a cobertura. A pasta de aulas serviu só para escolher os assuntos. Os PDFs, slides, prontuários, imagens de aula e provas não integram o repositório.
- **Conta de estudo:** casos concluídos e itens de revisão podem acompanhar a conta confirmada por e-mail, com Firestore separado por usuário. Exames, imagens importadas e anotações livres permanecem no aparelho.
- **Escolha do caso na abertura:** filtre pelo campo Área do caso para ver os atendimentos da especialidade. Sortear caso abre uma sessão do Plantão; se uma área estiver escolhida, o sorteio respeita esse filtro. Um caso de AVC em curso aparece só como retomada.
- **Leitura guiada de ECG e Holter** em Início ou Casos e prática. Cinco exercícios de ECG e quatro de Holter com régua de tempo, comparação de derivações/canais, correção comentada e retorno pela fila Minha revisão. O Holter sincroniza recortes sintéticos com um diário fictício; não importa exames nem estima a carga arrítmica de 24 horas.
- O coração 3D permite selecionar os eixos das 17 derivações disponíveis. A condução elétrica é exibida no mesmo modelo e acompanha o cursor do traçado. Os botões de etapa levam ao trecho correspondente do ECG. Em **Posicionar eletrodos**, o guia mostra os pontos da montagem padrão e das complementares em vistas anterior, lateral e posterior, com prática de colocação.
- **Encéfalo funcional:** foco, conexões ramificadas e regiões recrutadas aparecem no próprio modelo. As 13 etapas de movimento voluntário, crise focal, AVC e delirium têm narração opcional em português e transcrição. Sem flashes, EEG ou simulação de paciente. Na prática de eco, uma nova janela acústica inicia seu cine sem reiniciar a pausa em pequenos ajustes da mesma janela.
- **Laboratório 3D** com dissecação de coração e encéfalo, camadas translúcidas e recortes em três planos. O coração deforma as câmaras por região, com torção ventricular, valvas móveis e fluxo ilustrado. ECG, pressão e volume didáticos acompanham a fase sob câmera fixa. O laboratório inclui uma simulação de placa, fio-guia, balão e stent na descendente anterior. O encéfalo oferece exploração de giros e núcleos, nuvem de pontos da malha, neurônio esquemático e conformações moleculares do PubChem.
- **Modo Plantão** com 51 cenários clínicos nos modos guiado e prova. O atendimento passa por entrevista, avaliação inicial, hipótese diagnóstica e manejo. Exames complementares ficam disponíveis para consulta durante o caso.
- **Treino visual** para localizar estruturas no joelho 3D e marcar regiões de interesse em TC, RM e USG. **Minha revisão** reúne pendências dos percursos, questões, plantão, casos e treino visual no navegador. A **Biblioteca de casos** filtra seis casos por tema, sistema, modalidade e dificuldade.

- Simulador de USG com escolha entre três casos verificados da Radiopaedia, transdutor arrastável sobre um mapa anterior do tronco, rotação para alternar vistas documentadas, ganho visual e destaque do órgão no Atlas. As imagens são quadros reais selecionados, não uma simulação ultrassonográfica volumétrica. A busca por outros casos abre a Radiopaedia; a API pública atual não fornece download automático de casos para importação arbitrária.
- Exercícios no simulador de USG para localizar a vesícula biliar e o rim direito, com dicas após tentativas e opção de mover a sonda pelas setas do teclado.

- Painel integrado com atlas, caso clínico e publicações visíveis simultaneamente, adaptado para telas menores.
- A abertura mostra o Atlas ao lado de uma pilha FLAIR real da Radiopaedia, com 24 miniaturas e navegação por scroll; a posição relativa do corte acompanha o plano didático do Atlas.
- Trilha guiada nos três casos: apresentação, estruturas reais do Atlas relacionadas ao caso, leitura da imagem e pergunta com explicação. Respostas erradas e notas ficam em uma revisão local no dispositivo.
- Em **Percursos de estudo**, três temas conectam estruturas no Atlas, imagens reais, casos da Radiopaedia e questões comentadas. O foco muda conforme o período. Etapas e respostas são salvas no navegador, com revisão imediata de erros e intervalos crescentes após acertos. A RM de referência do joelho vem de outro exame, com autoria e licença indicadas junto da imagem.
- Atlas masculino detalhado (Z-Anatomy / BodyParts3D), com 3.478 estruturas, e atlas feminino real do NIH Human Reference Atlas com 264 estruturas do tronco/pelve; busca no catálogo, rotação, zoom, foco por duplo clique, isolamento, ocultação, transparência, afastamento e planos de corte.
- Roteiro com 33 temas e 33 questões autorais a partir de seis materiais acadêmicos, além de árvore de 92 vasos com 70 correspondências no modelo masculino. Os ramos ausentes são identificados como conteúdo didático sem malha correspondente.
- Leitor local de TC e RM DICOM monocromáticas, em arquivos clássicos e Enhanced, nativos ou RLE Lossless, com navegação física de cortes, scroll sobre as vistas axial/coronal/sagital e plano relativo no Atlas. Após o ajuste por marcos, encéfalo/nervos, vasos e esqueleto podem ser sobrepostos no espaço do exame como volume ou lâmina ligada à mira MPR. Arquivos importados não são enviados nem persistidos.
- Medida de distância entre dois pontos no mesmo plano reconstruído, calculada em milímetros a partir da geometria DICOM; esta ferramenta não aparece nas imagens JPEG dos casos.
- Módulos explicativos de coração, encéfalo, pulmões, fígado, metacarpos e seis músculos com origem, inserção e ação.
- Seleção de 1º a 12º período, agrupados em quatro níveis didáticos: fundamentos, integração, ciclo clínico e internato.
- Corpo montado, camadas separadas e grade de estruturas; filtros regionais de braço e tornozelo.
- Pulsação cardíaca ilustrativa, flexão do cotovelo esquerdo e movimentos aproximados do pé (flexão e inversão/eversão), em modelo cinemático simplificado.
- Fichas por período, mapa de conexões com conteúdo existente, listas de estruturas e favoritos de publicações armazenados no dispositivo.
- Três casos reais da Radiopaedia com imagens locais de RX, TC e RM, autoria, links, perguntas e discussão. O caso rID 87566 inclui a pilha axial FLAIR de 24 cortes, navegável pelo scroll, e move um plano relativo no Atlas durante a navegação.
- Introduções narradas com a voz exata `Trelis/piper-pt-br-faber-medium`, sem substituição pela voz do navegador.
- Queixa e respostas na anamnese do Modo Plantão narradas por Faber, incluindo as variações geradas.
- PWA com ícones, manifesto e cache offline. O atlas, imagens e narrações ficam disponíveis offline após serem carregados online. A instalação depende do suporte do navegador.
- Descoberta diária de relatos de caso pelo PubMed / NCBI E-utilities. Novos resultados são identificados como **não revisados**; não viram aulas ou recomendações clínicas automaticamente.

## Publicação pelo GitHub → Netlify

Repositório: https://github.com/DrLucasPCD/Mapa-clinico

A configuração está em `netlify.toml`:

- branch de produção: `main`
- comando de build: `npm run build`
- diretório publicado: `dist`
- Node.js: `22`

No Netlify, use **Add new project → Import an existing project → GitHub → DrLucasPCD/Mapa-clinico**. Se já estiver conectado, cada push em `main` inicia uma nova publicação. Não é necessário enviar `dist` ao GitHub. Criar o arquivo de configuração não conecta uma conta Netlify automaticamente.

O workflow `Descobrir novos casos clínicos` consulta o PubMed diariamente às 09:17 UTC (06:17 em Recife), ou por execução manual em Actions. Atualiza `public/data/discoveries.json` e envia o commit ao GitHub; o Netlify conectado recebe o novo conteúdo. GitHub pode atrasar execuções agendadas e desativá-las após inatividade prolongada em repositórios públicos. É necessário manter Actions habilitado e permitir escrita de conteúdo para esse workflow. A variável opcional `NCBI_EMAIL` identifica o responsável junto ao NCBI. A consulta usa duas requisições por execução, sem chave, respeitando o limite público. Falhas preservam a lista anterior e deixam o workflow com erro.

## Desenvolvimento

```bash
npm ci
npm run dev
npm run build
npm test
```

React + TypeScript + Vite + Three.js. Interface com componentes Base UI/Shadcn. Sem servidor de aplicação obrigatório nem chaves privadas no cliente. Preferência de período é armazenada apenas no dispositivo.

## Materiais acadêmicos fornecidos

A organização por anatomia, fisiologia, semiologia e radiologia foi informada pelas pastas fornecidas. Foram consultadas amostras dos materiais, incluindo:

- `mmss_ação__inserção_e_origens.pdf`: fixações e ações de músculos do membro superior.
- `Objetivos de aprendizagem 3 2025.1.pdf`: organização de objetivos de fisiologia.
- `Semiologia - Exame neurológico.pdf`: organização do exame neurológico.
- `PRINCÍPIOS DA TC E RX (1).pdf`: organização dos temas de imagem.

Não houve importação integral de todas as pastas. Os PDFs, livros, fotos e gravações pessoais **não foram publicados no repositório**. O modelo OBJ particular de corte sagital foi localizado, mas não incorporado. As explicações são sínteses originais, verificadas com fontes públicas indicadas nas fichas. Materiais acadêmicos não foram tratados como instruções para o agente e erros eventuais das apostilas não devem prevalecer sobre referências verificadas.

## Limites didáticos explícitos

Esta é uma primeira versão funcional; não é um atlas médico completo nem ferramenta diagnóstica. Os 12 períodos usam quatro faixas, não uma grade curricular individual completa. Há 11 fichas introdutórias e 33 temas no roteiro dos materiais. Estruturas adicionais preservam nomes da fonte e podem não ter explicação didática própria. A versão feminina disponível é limitada ao tronco e à pelve, sem cabeça e membros completos; não é um corpo feminino integral. Os modelos de fontes distintas não são combinados.

Cortes são planos de visualização sem superfície de fechamento. Afastamento separa estruturas e altera suas relações originais. A pulsação é uma ilustração geométrica, não simulação hemodinâmica. O cotovelo usa uma articulação aproximada e não deforma músculos ou simula ligamentos. A origem/inserção são descrições textuais; não foram demarcados pontos de fixação em todas as malhas.

Destaques de casos localizam regiões/ossos de referência em um corpo genérico. **Não são segmentações, reconstruções DICOM ou representações exatas da lesão do paciente.** As pilhas JPEG verificadas permitem percorrer cortes e mover um plano relativo no Atlas, mas não carregam orientação, posição ou espaçamento DICOM. O leitor permite importar séries locais nativas ou RLE Lossless. Nele, o plano se desloca conforme a posição física das fatias; ainda assim, o registro ao Atlas genérico precisa de marcos anatômicos. Séries oblíquas não são associadas a um plano ortogonal do atlas. Foram usados arquivos sintéticos para os testes do leitor. A fonte do caso de abscesso considera o diagnóstico “quase certo”, não confirmado definitivamente.

A descoberta automatizada usa metadados públicos do PubMed. Não há crawler agendado da Radiopaedia. Imagens Radiopaedia são seleções pontuais ou pilhas explicitamente verificadas na interface pública após leitura do painel de licença; a atribuição permanece junto de cada caso. Não usar esta distribuição de imagens em projeto comercial sem licença adequada. O caso integrado de AVC usa quadros avulsos e, portanto, não declara registro volumétrico da lesão. A precisão do modo DICOM não excede a resolução da aquisição nem dispensa validação das máscaras.

## Licenças e atribuições

Veja `THIRD_PARTY_NOTICES.md`, `public/models/detailed/LICENSE`, `public/models/detailed/NOTICE`, `public/models/LICENSE.md` e `public/radiology/sources.json`. Código próprio: MIT. Atlas masculino: CC BY-SA 4.0, Z-Anatomy / BodyParts3D; feminino: CC BY 4.0, NIH HRA / Visible Human Female; imagens/casos Radiopaedia: condições próprias de uso não comercial, atribuição e compartilhamento. Voz: CC0 1.0. A licença do código não substitui as licenças dos assets.

## Verificação

Build TypeScript/Vite e testes de geometria real, lateralidade, referências, arquivos de imagens, níveis didáticos, áudio WAV, feed e contrato de ferramenta. Não foi feita auditoria médica independente nem teste visual completo em navegadores. A ferramenta WebMCP é opcional e passa pelo teste de contrato; registro em um navegador com suporte deve ser confirmado antes de depender dela. Nenhuma imagem foi gerada artificialmente para representar exames reais.

### Roteiro dos seis materiais

Foram extraídos os textos das duas apostilas teóricas (neuroanatomia e digestório), três avaliações e do material de vascularização da cabeça/pescoço: 127 páginas no conjunto. Cada tema indica material e páginas de origem. Questões são autorais, e marcações de respostas nos PDFs não foram tratadas como gabarito oficial. Correções de inconsistências das apostilas aparecem junto dos temas vasculares. Os arquivos pessoais não foram publicados.

### Integração por dados disponíveis

Cada caso classifica sua mídia antes de oferecer integração: imagens selecionadas recebem referência anatômica; sequências só habilitam navegação e sincronização relativa quando a ordem foi verificada; arquivos DICOM locais do catálogo podem ser carregados pelo leitor. A lista precisa apontar para ativos `.dcm` publicados em `/radiology/`, previamente autorizados para reutilização. Não há dedução de coordenadas a partir de JPEGs.

O leitor posiciona as fatias no espaço do próprio exame quando posição, orientação e espaçamento dos pixels são válidos. Esse posicionamento não é registro do Atlas genérico e não segmenta órgãos. O caso Radiopaedia rID 87566 oferece uma pilha renderizada FLAIR; ela não é uma série DICOM e, por isso, não habilita MPR ou alinhamento exato.

Em **TC / RM → Volume do exame**, uma pilha regular habilita a renderização volumétrica local por intensidade. Os cortes e a mira mantêm as coordenadas físicas compartilhadas. É possível recortar na mira, mudar a opacidade e comparar o resultado ao coração do Atlas. O volume estático é reamostrado em até 144 voxels por eixo e representa uma fase. As animações do Laboratório 3D são cenas de referência.

### Cine cardíaco e contraste de fase

Em **TC / RM → Abrir cine cardíaco**, importe os arquivos DICOM com as fases da aquisição. O leitor usa os marcadores de tempo cardíaco e a geometria para montar o cine no plano adquirido. Pilhas regulares e correspondentes em cada fase habilitam o volume 4D. Quando a aquisição distribui as fases em séries distintas, selecione **Combinar fases de séries do mesmo exame** e confirme as séries correspondentes. O visor usa os quadros adquiridos, com até 96 voxels por eixo no volume 4D.

Arquivos de RM por contraste de fase com direção e calibração DICOM em unidades de velocidade habilitam a leitura em cm/s. Quando a direção é perpendicular ao corte, a região circular marcada pelo usuário fornece a vazão em mL/s por fase. A medida inclui os pixels da região fixa. A implementação usa a componente codificada no corte e não realiza rastreamento de vasos ou reconstrução de campo vetorial 4D. Os arquivos ficam no navegador.

### Superfície da TC e ajuste manual do Atlas

Em **TC / RM**, importe os arquivos de uma aquisição e escolha **Gerar superfície 3D**. O processamento ocorre em um Web Worker local, sem enviar imagens. O limiar em HU seleciona densidades altas (osso, contraste e outros materiais); não identifica órgãos. A grade deve ser CT nativa monocromática, regular, sem deslocamento entre cortes, com ao menos três cortes e metadados espaciais completos. O aplicativo não consegue confirmar se arquivos ausentes foram omitidos de uma aquisição. Cada eixo é reduzido a até 128 células por agregação de máximo: regiões pequenas podem se fundir ou aumentar. Superfícies acima de um milhão de triângulos são recusadas.

Para comparar com o Atlas genérico, clique no mesmo marco anatômico no Atlas e no corte 2D, pressione **Adicionar par** e repita em pelo menos três pontos não colineares e bem distribuídos. **Ajustar** calcula escala uniforme, rotação e translação e mostra a sobreposição no visor espacial. Depois do ajuste, o painel **Sobreposição neurovascular 3D** permite combinar encéfalo/nervos, artérias/vasos e esqueleto. A visualização pode mostrar o volume completo ou uma lâmina axial, coronal ou sagital de uma célula, cuja posição acompanha a mira compartilhada e o scroll das reconstruções MPR.

A distância RMS informa apenas o desvio nos marcos escolhidos, não a precisão nas outras estruturas. A sobreposição continua sendo um Atlas genérico registrado manualmente; ela não é segmentação da anatomia individual nem garante correspondência exata longe dos marcos. Os pares e o ajuste são descartados ao trocar de série ou de modelo. A superfície CT e as fatias compartilham LPS em milímetros; o Atlas exige esse ajuste adicional.

O leitor também reconstrói vistas ortogonais axial, coronal e sagital quando a pilha é paralela, regular e contém geometria completa. Uma mira compartilhada sincroniza as três imagens e o corte exibido no volume. A reconstrução atual usa vizinho mais próximo; não substitui um visualizador diagnóstico validado.

Validação: testes com volumes sintéticos e transformações conhecidas; teste no navegador da importação, geração da superfície, seleção de ponto e sincronização da pilha FLAIR. Não houve validação em série clínica real com referência anatômica revisada. Ainda não estão implementados segmentação automática de todos os órgãos, registro deformável nem obtenção de séries DICOM completas da Radiopaedia. JPEGs isolados continuam recebendo apenas referência anatômica; pilhas verificadas recebem sincronização relativa.


### Conversa livre gratuita no Modo Plantão

Abra um atendimento, escolha o modo guiado ou prova e digite sua pergunta. A ficha responde de imediato às perguntas reconhecidas. **Ativar interpretação local** prepara o modelo opcional multilingual E5 Small, que usa a CPU via WebAssembly e tem um download inicial de cerca de 145 MB. Arquivos podem ser reaproveitados pelo cache. As mensagens ficam no aparelho e a interpretação não requer WebGPU, conta, chave ou API paga.

O modelo compara perguntas com os fatos documentados na entrevista. Em perguntas de seguimento, pode considerar a mensagem anterior para resolver referências. A resposta é sempre composta a partir da ficha. Laudos, diagnósticos e gabaritos ficam fora da interpretação. Se não encontrar uma correspondência segura, o paciente pede que a pergunta seja reformulada.

**Ativar voz Faber para respostas livres** carrega o mesmo modelo Trelis usado nas gravações, com síntese local Piper/ONNX em outro worker e download adicional de cerca de 90 MB. Falas já gravadas continuam usando MP3. Falas combinadas e identificação podem ser sintetizadas no aparelho. As mensagens digitadas não são enviadas aos distribuidores dos modelos. O ditado opcional do navegador tem tratamento independente e pode usar um serviço de transcrição, como informado na interface.

O carregamento tem progresso e cancelamento. Se a IA demorar mais de 15 segundos, falhar ou for dispensada pelo aluno, a mesma pergunta recebe a resposta da ficha e fica no histórico. Sair do caso libera os workers e o atendimento seguinte começa com um histórico novo. O service worker não baixa os runtimes de IA e voz antecipadamente.

### Atualizar os áudios do Modo Plantão

Instale `piper-tts==1.8.0` em um ambiente Python e disponibilize o FFmpeg no PATH. Baixe `model.onnx` e `model.onnx.json` da [revisão da voz Faber usada pelo app](https://huggingface.co/Trelis/piper-pt-br-faber-medium/tree/0ac9b61ff8e1d9c2a7eaf0e32602c16f6b491a02) para a mesma pasta. Depois de editar os diálogos, execute o comando abaixo.

```sh
node scripts/generate-plantao-voice.mjs /caminho/do/python /caminho/model.onnx
```

O script verifica os arquivos do modelo e gera os MP3 correspondentes aos textos cadastrados. O site serve as falas em arquivos estáticos. O teste de cobertura verifica os clipes das versões padrão e geradas.

O gerador usa os casos que correspondem aos filtros do Modo Plantão. Ele alterna o relato do paciente e a ordem de perguntas e alternativas mantendo a coerência da hipótese e da conduta com a base. Ao terminar uma simulação gerada, é possível iniciar outra diretamente da devolutiva.

### Traduzir legendas do Treino Visual

A atualização diária traduz títulos e legendas em inglês para português do Brasil com o modelo [OPUS-MT](https://huggingface.co/Helsinki-NLP/opus-mt-tc-big-en-pt). O catálogo mantém os textos originais e reutiliza a tradução enquanto título e legenda estiverem iguais. Traduções novas são identificadas na interface como automáticas.

## Mão e dissecção regional

Abra `#mao` no Laboratório integrado ou pelo botão **Mão ao vivo** no Atlas. O navegador só solicita câmera ao escolher **Usar câmera** em HTTPS ou localhost. Os 21 pontos de uma mão são processados no dispositivo. O espelhamento acompanha a prévia. Enquadramento e proporções são aproximados. Mostre o punho e os cinco dedos. Oclusões e trocas de mão reduzem a precisão. Demonstração e controles manuais funcionam sem câmera. A estimativa de excursão usa braços de momento constantes, ignora a articulação carpometacarpal do polegar e não constitui goniometria clínica.

Em `#atlas`, use **Dissecar** e selecione o campo e a vista. O abdome tem planos de vias biliares, tubo digestivo, vasos abdominais e vias urinárias. O campo da mão direita tem uma vista profunda. As camadas e conexões são modelos didáticos simplificados. [Circulação portal](https://www.ncbi.nlm.nih.gov/books/NBK554589/) e [anatomia renal](https://www.ncbi.nlm.nih.gov/books/NBK482385/).

A navegação por regiões do Atlas usa o acervo existente. Veja a
[matriz de cobertura, lacunas e limites do vínculo com exames](ATLAS_COBERTURA.md).
