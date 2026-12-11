# Conta de estudo (Firebase)
 
A sincronização usa um projeto Firebase dedicado ao Mapa Clínico. Não conecte o projeto de outro aplicativo, como o medidor de energia. Não há fluxo de pagamento no app.

## Instância publicada

Projeto dedicado `mapa-clinico-estudos`, plano Spark, Firestore Standard em São Paulo (`southamerica-east1`), sem Analytics. As regras em `firestore.rules` são a política publicada. O domínio `mapa-clinico.netlify.app` está autorizado no Firebase Authentication. O `netlify.toml` só contém as chaves **públicas do cliente Web**. Não adicione contas de serviço, tokens administrativos ou senhas.

## Configuração de outra instância

1. Crie um projeto Firebase separado (plano Spark, sem faturamento) e registre um aplicativo Web. Em Firestore Database, crie o banco em modo produção.
2. Em Authentication → Métodos de login, habilite **E-mail/senha**. O visitante confirma o endereço antes que as regras permitam sincronizar. O e-mail de recuperação segue o fluxo nativo do Firebase. Autorize o endereço publicado se for usar redirecionamentos específicos de domínio no futuro.
3. Faça login na CLI com o proprietário e aplique as regras ao projeto correto, sem implantar hosting nem mudar a produção do Netlify:
   ```sh
   firebase deploy --only firestore:rules --project ID_DO_PROJETO_DE_ESTUDOS
   ```
4. Configure as variáveis públicas do app Web no ambiente de build do Netlify para a prévia e, quando aprovado, para produção: `VITE_STUDY_FIREBASE_API_KEY`, `VITE_STUDY_FIREBASE_AUTH_DOMAIN`, `VITE_STUDY_FIREBASE_PROJECT_ID` e `VITE_STUDY_FIREBASE_APP_ID`. São valores públicos do SDK Web; nunca coloque credenciais administrativas, chaves privadas ou contas de serviço na aplicação.
5. Recompile. Antes de anunciar sincronização ativa, valide com dois usuários de teste verificados: salva no primeiro, acessa pelo mesmo login em outro navegador, confirma que o segundo não vê o histórico do primeiro. Teste também o logout e a recuperação de senha conforme necessário.

## Fronteira dos dados

- Na conta: identificadores de casos concluídos, itens de revisão, marca de revisão e data. As regras não aceitam conteúdo de texto livre, objetos, imagens nem arquivos.
- No aparelho: observações, seleção, sessão de caso em curso e outros estados de interface. Estes valores são separados por conta no mesmo navegador, mas não sincronizados.
- Sem login: o app continua funcional com o histórico do visitante salvo neste navegador. A transferência para a conta só ocorre quando o usuário escolhe **Importar progresso sem login** e confirma que os registros são dele. Somente conclusões e itens de revisão são copiados; não sobrescreve dados já salvos na conta.
- A sessão de autenticação deste app expira ao fechar a aba, mas o histórico segue na conta.

## Desenvolvimento/testes

No macOS/Linux com Java e Firebase CLI instalados:

```sh
firebase emulators:start --project demo-mapa-clinico --only auth,firestore
VITE_STUDY_FIREBASE_EMULATORS=1 npm run dev
node tests/study-firebase-rules.emulator.mjs
```

Os endereços do emulador são locais e só são utilizados em desenvolvimento. O teste de regras não entra em contato com projetos reais.

## Opcional: login com Google

O login Google está ativo na implantação oficial. Em novos ambientes, o botão fica desativado por padrão. Para ativar, habilite o provedor no Firebase Authentication com um endereço **de suporte destinado à exibição pública** que seja elegível para o projeto, autorize o domínio oficial e habilite `VITE_STUDY_GOOGLE_ENABLED=1` no build. Não publique e-mail pessoal sem autorização. O emulador já ativa o botão para testes locais. E-mail/senha e suas regras não são removidos; não copie histórico entre UIDs se o Firebase sinalizar colisão de método.
