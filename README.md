# FinControl

Controle financeiro pessoal com React 18, TypeScript, Vite, Tailwind, componentes acessíveis no estilo shadcn/ui (Radix), Recharts e Firebase. A interface é publicada na **Vercel via GitHub**; Authentication, Firestore, Storage e Cloud Functions continuam no Firebase. Firebase Hosting é uma alternativa opcional.

## Pré-requisitos

- Node.js 22.12 ou superior (Cloud Functions configurado para Node 22), npm e um projeto Firebase com permissão de administrador.
- No Firebase Console, habilite Authentication → Sign-in method → Email/senha; crie o Firestore e o bucket do Storage.
- Instale o Firebase CLI e faça `firebase login`. Cloud Functions exige projeto no plano Blaze, com faturamento e APIs necessárias habilitados.
- Para o script administrativo, instale o Google Cloud CLI e configure Application Default Credentials com `gcloud auth application-default login` ou use uma conta de serviço com privilégios adequados. **Nunca envie credenciais de serviço ao GitHub ou à Vercel.**

## Rodar localmente

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

O exemplo contém a configuração pública do aplicativo Firebase informada para o projeto `financasnalu`. Confira-a no Firebase Console antes do deploy. As variáveis `VITE_` são públicas no bundle; segurança depende de Authentication e das regras, não do sigilo da chave web. `.env.local` é ignorado pelo Git. Não coloque chaves privadas nele.

Publique as regras, índices e a função antes de usar a aplicação:

```powershell
Set-Location functions
npm install
Set-Location ..
firebase deploy --project financasnalu --only firestore:rules,firestore:indexes,storage,functions
```

A função `manageUser` está na região `us-central1`; mantenha `VITE_FIREBASE_FUNCTIONS_REGION=us-central1`. O Firebase pode levar alguns minutos para construir índices e publicar funções.

O Storage lê as fotos de forma autenticada, sem URL pública de download. Configure o CORS do bucket para permitir `GET` das origens da Vercel e do desenvolvimento local. Por exemplo, crie um JSON local com `origin` contendo seus domínios específicos, `method: ["GET"]`, `responseHeader: ["Content-Type"]` e `maxAgeSeconds: 3600`, e aplique com `gcloud storage buckets update gs://financasnalu.firebasestorage.app --cors-file=CAMINHO_DO_JSON`. Inclua os domínios de preview que forem necessários. A regra do Storage continua exigindo autenticação.

### Cadastro não funciona?

Confirme que o Firestore Database foi criado e que o provedor Email/senha está ativado no Authentication. Somente ativar o provedor não publica as regras do banco. Para publicar as regras de cadastro, sem instalar o CLI globalmente:

```powershell
npx firebase-tools login
npx firebase-tools deploy --project financasnalu --only firestore:rules
```

Também é possível copiar o conteúdo de `firestore.rules` para a aba **Regras** do Firestore no Firebase Console e clicar em **Publicar**. A mensagem exibida no formulário informa se a falha ocorreu ao criar a conta ou ao concluir o perfil. As demais funcionalidades administrativas ainda dependem do deploy das Cloud Functions indicado acima.

## Primeiro administrador

Em um projeto **novo**, publique primeiro as regras de Firestore e crie sua conta pelo aplicativo antes de abrir o cadastro para outras pessoas. O primeiro perfil concluído recebe `role: admin`; os demais recebem `role: user`. A criação do perfil e do marcador permanente `system/bootstrap` é atômica e as regras impedem alterar o próprio perfil para administrador. Em cadastros simultâneos, o primeiro a concluir a transação do perfil recebe o acesso; isso não necessariamente corresponde ao primeiro registro cronológico do Authentication.

**Importante:** até o primeiro perfil ser criado, qualquer pessoa que consiga se cadastrar pode ocupar a vaga de administrador. Faça o primeiro cadastro imediatamente, antes de divulgar a aplicação. O marcador não pode ser apagado ou alterado pelo cliente e não deve ser removido ao excluir usuários.

Se o projeto **já contém perfis** e ainda não possui `system/bootstrap`, não habilite o cadastro público antes de criar esse marcador com o UID de um administrador existente. Uma opção é executar o script abaixo; sem o marcador, o próximo perfil concluído se tornará administrador, mesmo que já existam outros usuários. Os scripts também servem para conceder acesso administrativo manualmente:

1. Copie o UID de um usuário já cadastrado na lista de Authentication do Firebase Console.
2. No PowerShell, autentique-se via ADC e defina o projeto:

```powershell
gcloud auth application-default login
$env:GOOGLE_CLOUD_PROJECT = "financasnalu"
Set-Location functions
```

Escolha **uma** das opções:

```powershell
# Opção 1: custom claim admin: true (preserva as demais claims)
npm run admin -- UID_DO_USUARIO claim

# Opção 2: role admin no documento users/{uid}
npm run admin -- UID_DO_USUARIO role
```

O script usa Admin SDK, precisa que o documento de perfil já exista e cria o marcador se necessário. Na opção de claim, saia e entre novamente para renovar o token. Se fizer a promoção diretamente no Firestore Console, crie também `system/bootstrap` com `uid` do administrador e `createdAt` como timestamp, caso ainda não exista. Usuários não podem definir ou alterar seu próprio `role` pelo cliente. Uma promoção ou rebaixamento no painel usa Cloud Functions; o rebaixamento invalida o acesso baseado em claim imediatamente nas regras e revoga a sessão renovável.

Se o Authentication criar a conta mas o Firestore falhar, a conta é preservada. Corrija a configuração/regras do Firestore e entre novamente: a tela **Concluir cadastro** permite criar o perfil sem repetir a conta. O primeiro perfil que for concluído com sucesso, não necessariamente a primeira conta criada no Authentication, será administrador.

## Publicação na Vercel via GitHub

1. Crie um repositório vazio no GitHub e envie estes arquivos, incluindo os dois arquivos `package-lock.json`; não envie `.env.local`, credenciais nem `node_modules`. Nesta pasta, por exemplo:

   ```powershell
   git init
   git add .
   git commit -m "Projeto inicial FinControl"
   git branch -M main
   git remote add origin URL_DO_SEU_REPOSITORIO
   git push -u origin main
   ```
2. Importe o repositório na Vercel. O framework é Vite; comando de instalação `npm ci`; comando de build `npm run build`; diretório de saída `dist`. O `vercel.json` define `npm ci` para instalar as dependências do zero com o lockfile.
3. Configure na Vercel todas as variáveis `VITE_FIREBASE_*` de `.env.example` nos ambientes desejados e faça o deploy. Variáveis modificadas exigem um novo deploy.
4. Em Firebase Authentication → Settings → Authorized domains, adicione o domínio de produção da Vercel e, se necessário, cada domínio de preview.
5. Publique as regras, índices e Cloud Functions com o CLI como indicado acima. A Vercel não faz esse deploy automaticamente. Configure também o CORS do bucket para os domínios desejados.

`vercel.json` encaminha rotas da SPA para `index.html`. Para Firebase Hosting como alternativa: `npm run build` e `firebase deploy --project financasnalu --only hosting`.

### Erro `tsc: Permission denied` na Vercel

Não envie `node_modules`, `functions/node_modules` ou `dist` ao GitHub: arquivos instalados no Windows podem não funcionar no Linux da Vercel. O `.gitignore` impede novos arquivos nessas pastas de serem adicionados, mas não remove os que já estão versionados. Em uma cópia local do repositório Git, execute:

```powershell
git rm -r --cached -- node_modules functions\node_modules dist
git commit -m "Remove dependências e build do repositório"
git push origin main
```

`--cached` remove os arquivos do Git, sem apagá-los do computador. Mantenha os dois arquivos `package-lock.json`. Caso não tenha uma cópia Git local, clone o repositório primeiro e execute os comandos dentro da pasta clonada. Depois, na Vercel, confirme em **Settings → Build and Deployment** que o Install Command é `npm ci` e faça um novo deploy, preferencialmente sem reutilizar o cache.

## Regras de negócio

- Em **Salário e planejamento**, registre o salário líquido e o mês inicial de vigência. O valor se repete até o próximo valor cadastrado; um aumento não altera meses anteriores ao novo início. É possível selecionar um mês para consultar a previsão, substituir o valor de uma vigência ou excluir um registro com confirmação.
- O saldo previsto é salário vigente menos despesas registradas e parcelas previstas no mês inteiro. Não inclui outras receitas, saldo bancário, gastos futuros ainda não cadastrados nem considera datas de pagamento. Sem salário vigente, o saldo fica indisponível. A previsão no dashboard usa todos os gastos do mês, mesmo quando os gráficos estão filtrados.
- Configure seus próprios limites percentuais de despesas totais e por categoria, entre 0 e 100% (exclusivo zero); o alerta é exibido ao atingir o limite. Um saldo igual a zero ou negativo gera aviso independentemente dos limites. Os limites atuais são usados também na consulta de meses passados ou futuros.
- Salários e limites ficam em subcoleções privadas do perfil, com acesso ao titular e administradores. A exclusão administrativa da conta também remove esses registros. Para ativar o recurso em um projeto existente, publique novamente `firestore.rules` **e** as Cloud Functions atualizadas.
- Uma compra parcelada é **um único documento**. As análises geram ocorrências mensais a partir da data da compra, limitando o dia ao último dia do mês quando necessário. Os centavos são distribuídos pelas primeiras parcelas para que a soma seja exatamente o valor total. Editar/excluir uma compra altera/remove todas as parcelas. `valorParcela` representa o valor médio, que pode diferir em um centavo de uma parcela individual.
- Data da compra não pode ser futura, exceto a data de referência de parcelas importadas do Nubank; parcelas são de 1 a 120, com pelo menos R$ 0,01 por parcela. No dashboard, o mês de referência é o atual por padrão; ao filtrar por data, é o mês da data inicial, ou da final quando não houver inicial. O resumo e o gráfico incluem parcelas previstas no mês de referência. O total anual inclui ocorrências filtradas até o fim desse mês (ou até hoje no mês atual); a média divide esse total pelo número de meses até a referência. Gastos recentes incluem apenas ocorrências até hoje. O período inicial não pode ser posterior ao final. Os filtros se aplicam às ocorrências dos cards e gráficos; o planejamento usa todas as despesas do mês de referência.
- A análise compara o mês corrente com o anterior por aumento absoluto, apresenta até três categorias e evita dividir por zero. O alerta compara o mês corrente com a média dos três meses anteriores, incluindo meses sem gastos. A sugestão simula reduzir 10% da maior categoria e manter a redução por 12 meses.
- Importe CSV ou XLSX com cabeçalho; o mapeamento é editável, nomes são reconhecidos sem diferenciar caixa e acentos. Datas BR/ISO e células de data do Excel são aceitas. Em CSV com delimitador vírgula, envolva valores como `"120,50"` em aspas; ponto e vírgula também é detectado. Apenas linhas válidas são importadas. Os registros são divididos em lotes de até 6 para respeitar os limites de acesso das regras do Firestore. Se um lote falhar, o aplicativo informa quantos registros já foram gravados; se algum registro tiver sido gravado, bloqueia a repetição automática para evitar duplicações. Confira os registros antes de reenviar. Caso nenhum registro tenha sido gravado, é possível tentar novamente.
- Arquivos com colunas `date`, `title` e `amount` ativam a interpretação Nubank; também é possível ativá-la manualmente em CSV/XLSX. `Parcela 2/6` significa que o valor da linha é a segunda parcela, no mês da data informada; a primeira é estimada para o mês anterior e as demais para os meses seguintes. A data da linha é usada como referência, **não** o vencimento no nome do arquivo. O valor total e as demais parcelas são estimados usando o valor da parcela atual, que pode diferir dos valores reais.
- Em **Meus gastos**, o valor pago estimado soma parcelas em meses anteriores e o valor a pagar inclui o mês atual e meses seguintes. Isso não verifica pagamentos reais. Lançamentos negativos são registrados inicialmente como possíveis estornos, abatendo despesas; edite o lançamento e escolha pagamento caso corresponda ao pagamento da fatura (que não altera as despesas). Confira a categoria do estorno. O importador destaca possíveis duplicados de importações Nubank anteriores e os desmarca, inclusive quando parcelas da mesma compra têm valores diferentes; essa comparação é aproximada: compras iguais podem ser distintas e lançamentos manuais ou duplicados no mesmo arquivo podem passar despercebidos. Ela não atualiza os valores de compras já registradas.
- A leitura dos arquivos ocorre no navegador. Apenas os registros importados são gravados no Firestore; o arquivo original não é enviado. Administradores podem visualizar os dados dos usuários. Para habilitar os novos campos, publique novamente `firestore.rules` antes de importar.
- Se a importação parar após gravar alguns registros, publique as regras atualizadas, selecione novamente o arquivo e revise os possíveis duplicados antes de importar o restante. A comparação é aproximada e pode desmarcar compras diferentes com os mesmos dados.
- No admin, o total por usuário soma o valor integral das compras, não somente parcelas vencidas. O dashboard permite visualizar e gerir gastos de outro usuário. Os logs administrativos são criados exclusivamente no servidor.
- O servidor desativa a conta e cria um marcador permanente antes de excluir gastos em lotes e remover Auth/perfil. Se a operação falhar, repita a exclusão no painel; os gastos já excluídos não voltam. Os arquivos do Storage não são excluídos automaticamente: remova-os administrativamente após a exclusão quando necessário. Somente administradores enviam fotos; usuários leem apenas as suas.
- A autorização é aplicada no Firestore, Storage e Cloud Functions; a proteção de rotas é apenas interface. Mantenha contas de administrador e credenciais do projeto protegidas.

## Verificação

```powershell
npm run build
npm test
```

Os testes cobrem distribuição de parcelas, fim de mês, filtros e validação de importação. Antes de disponibilizar para usuários, valide as regras e fluxos reais com o Firebase Emulator Suite ou em um projeto de testes separado.

Para testar as regras de cadastro localmente, instale Java e Firebase CLI e execute `firebase emulators:exec --project demo-fincontrol --only firestore "npm run test:rules"`. Esse comando usa um projeto de emulação, não o banco de produção.

### Dependências

O React Router v6 foi mantido conforme solicitado. No momento, `npm audit` reporta avisos para essa linha, incluindo ReDoS e redirecionamentos; a aplicação usa rotas locais fixas, não usa SSR e não usa redirecionamentos definidos pelo usuário, mas a correção integral requer migrar para uma versão corrigida do React Router v7. Avalie essa migração antes de expor a aplicação em produção e mantenha as dependências atualizadas.
