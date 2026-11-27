# GABARITO
um site/aplicativo para a correções de provas onde os alunos podem acessar verem as suas notas e quem tirou a maior nota 

================================================================================
GABARITO-MESTRE
================================================================================

Sistema web de correção automatizada e manual de provas de múltipla escolha
com base em gabaritos pré-definidos, controle de acesso por perfil (RBAC),
suporte a questões anuladas (*).

--------------------------------------------------------------------------------
1. VISÃO GERAL E PERFIS DE ACESSO
--------------------------------------------------------------------------------

O Gabarito-Mestre centraliza o cadastro acadêmico, a definição de gabaritos, a
correção de avaliações e a consulta de resultados por meio de uma interface web
estática em HTML/CSS/JS puro integrada a uma API JSON em Node.js + Express.

A autenticação ocorre em tela unificada (/login.html) com sessão gerenciada no
servidor e validação de permissões por perfil (RBAC):

- admin:
  Acesso administrativo aos cadastros (turmas, disciplinas, alunos), gabaritos,
  correções e relatórios.

- professor:
  Gerencia turmas, disciplinas, alunos e gabaritos; realiza correções manuais; 
  consulta relatórios de desempenho e boletins.

- aluno:
  Visualiza dados permitidos ao perfil e consulta boletim/desempenho sem acesso
  a cadastros administrativos.

--------------------------------------------------------------------------------
2. ARQUITETURA E TECNOLOGIAS
--------------------------------------------------------------------------------

- Back-end:
  Node.js, Express (express-session), better-sqlite3, bcryptjs, multer
  (armazenamento em memória) e dotenv.

- Banco de Dados:
  SQLite (database/gabarito_mestre.db) inicializado via database/schema.sql e
  populado com dados iniciais via database/seed.sql.

- Front-end:
  HTML5, CSS3 e JavaScript puro (ES Modules) servidos como arquivos estáticos a
  partir de public/, consumindo endpoints JSON sob /api.

--------------------------------------------------------------------------------
3. ESTRUTURA DE PASTAS
--------------------------------------------------------------------------------

Gabarito-Mestre/
├── database/
│   ├── schema.sql
│   ├── seed.sql
│   └── gabarito_mestre.db
├── public/
│   ├── css/
│   │   ├── style.css
│   │   └── relatorios.css
│   ├── js/
│   │   ├── api.js
│   │   ├── auth.js
│   │   ├── modal.js
│   │   ├── dashboard.js
│   │   ├── correcao-manual.js
│   │   ├── correcao-imagem.js
│   │   └── relatorios.js
│   ├── relatorios/
│   │   ├── desempenho-turma.html
│   │   └── boletim-aluno.html
│   ├── login.html
│   └── dashboard.html
├── src/
│   ├── config/
│   │   ├── db.js
│   │   └── upload.js
│   ├── controllers/
│   ├── middlewares/
│   │   ├── authMiddleware.js
│   │   ├── rbacMiddleware.js
│   │   └── errorMiddleware.js
│   ├── routes/
│   │   └── index.js
│   ├── services/
│   │   ├── gabaritoService.js
│   │   ├── correcaoService.js
│   │   └── omrService.js
│   └── app.js
├── .env
├── .gitignore
├── package.json
└── server.js

--------------------------------------------------------------------------------
4. BANCO DE DADOS E REGRAS DE NEGÓCIO
--------------------------------------------------------------------------------

Tabelas Principais (schema.sql):
- usuarios: credenciais (email, senha_hash), nome e perfil (admin, professor, aluno).
- turmas: identificação da turma, ano letivo e turno.
- disciplinas: código, nome e carga horária.
- alunos: vínculo com usuarios e turmas, além de matrícula.
- gabaritos e gabarito_questoes: avaliação, total de questões, nota máxima,
  alternativas válidas, resposta correta, flag de questão anulada (*),
  peso_base e peso_efetivo.
- correcoes e correcao_respostas: nota final, quantidade de acertos, questões
  válidas, origem (MANUAL ou IMAGEM), campos de imagem em BLOB (imagem_cartao,
  imagem_mime, imagem_tamanho) e detalhamento por questão.

Regras Críticas:
1) Questões Anuladas (*) e Redistribuição de Peso:
   Quando uma questão é marcada como anulada (resposta_correta = '*' ou
   anulada = 1), seu peso deixa de pontuar isoladamente e é redistribuído entre
   as questões ativas, mantendo a coerência da nota máxima da avaliação.

2) Upload de Imagem do Cartão-Resposta (BLOB até 5 MB):
   O multer recebe o arquivo em memória (memoryStorage) com limite estrito de
   5 MB (5 * 1024 * 1024 bytes) e validação de tipo MIME (image/jpeg,
   image/png, image/webp). Arquivos acima de 5 MB são rejeitados e tratados pelo
   errorMiddleware com status 413. Na confirmação da correção por imagem, o
   binário da imagem é salvo diretamente na coluna BLOB do SQLite junto às
   respostas revisadas.

--------------------------------------------------------------------------------
5. CONFIGURAÇÃO E EXECUÇÃO
--------------------------------------------------------------------------------

1) Instale as dependências:
   npm install

2) Configure o arquivo .env:
   Defina variáveis como PORT, SESSION_SECRET e o caminho do banco SQLite
   conforme o ambiente.

3) Inicialize e popule o banco SQLite:
   Execute database/schema.sql e, se desejar dados de exemplo, database/seed.sql
   no arquivo do banco (ex.: via SQLite CLI ou DB Browser for SQLite).

4) Inicie o servidor:
   node server.js
   Acesse http://localhost:3000/login.html no navegador.

--------------------------------------------------------------------------------
6. ROTAS DA API E PÁGINAS WEB
--------------------------------------------------------------------------------

Páginas Estáticas (public/):
- /login.html: Login unificado para admin, professor e aluno.
- /dashboard.html: Painel principal com cadastros em modal (Turma, Disciplina,
  Aluno, Gabarito), correções e navegação.
- /relatorios/desempenho-turma.html: Relatório de desempenho por gabarito/turma
  em página dedicada.
- /relatorios/boletim-aluno.html: Boletim individual do aluno em página dedicada.

Endpoints JSON (/api):
- Autenticação: /api/auth/login, /api/auth/logout, /api/auth/sessao.
- Cadastros: /api/turmas, /api/disciplinas, /api/alunos, /api/gabaritos.
- Correções: /api/correcoes/manual, /api/correcoes/imagem/processar,
  /api/correcoes/imagem/confirmar.
- Relatórios: /api/relatorios/desempenho-turma, /api/relatorios/boletim-aluno.

--------------------------------------------------------------------------------
7. ROTEIRO DE TESTES DE USABILIDADE (EM ANDAMENTO)
--------------------------------------------------------------------------------

- Login e Sessão: testar credenciais válidas e inválidas, bloqueio de rotas
  protegidas sem sessão (401) e encerramento de sessão (logout).
- Modais de Cadastro: criar turma, disciplina, aluno e gabarito; verificar
  fechamento por botão, clique externo e tecla ESC, além da atualização das
  tabelas.
- Questão Anulada (*): cadastrar um gabarito com pelo menos uma questão marcada
  como anulada e conferir se os pesos das demais questões foram redistribuídos.
- Correção Manual e por Imagem: lançar correção manual e testar upload de
  imagem válida (até 5 MB) e imagem maior que 5 MB (verificando mensagem de
  erro adequada).
- Relatórios e Impressão: abrir /relatorios/desempenho-turma.html e
  /relatorios/boletim-aluno.html, alternar filtros e testar a visualização de
  impressão (Imprimir / Salvar PDF).
  

8. ÚLTIMAS MODIFICAÇÕES REALIZADAS
--------------------------------------------------------------------------------
a) Rotas e Permissões (RBAC):
   - Habilitado `rbacMiddleware(['admin', 'professor'])` nas rotas `DELETE /:id`
     de `turmaRoutes.js`, `disciplinaRoutes.js` e `alunoRoutes.js` para permitir
     exclusão por administradores e professores.
   - Adicionadas rotas `GET /:id` em `turmaRoutes.js`, `disciplinaRoutes.js` e
     `alunoRoutes.js` (certifique-se de manter `buscarPorId` implementado e
     exportado nos respectivos controllers).
   - Adicionado suporte a `PUT /:id` em `gabaritoRoutes.js` (mantendo também
     `PUT /:id/questoes`) para alinhar com a atualização via modal de edição.

b) Edição e Exclusão via Modal no Front-end:
   - Removido o `<script>` inline antigo de `public/dashboard.html` e conectado
     o módulo `/js/dashboard.js` (`<script type="module" src="/js/dashboard.js"></script>`).
   - Nomes/títulos nas tabelas de Turmas, Disciplinas, Alunos e Gabaritos são
     renderizados como botões clicáveis (`.link-editar`) para usuários com
     perfil `admin` ou `professor`, abrindo o respectivo modal preenchido para
     edição (`PUT`) ou exclusão (`DELETE` com confirmação).

c) Consolidação de Estilos CSS:
   - Todo o CSS do dashboard (incluindo `.link-editar`, `.btn-danger`,
     `.modal-footer` e `.modal-footer-acoes`) foi centralizado em
     `public/css/styless.css`, removendo `<style>` embutido e duplicações de
     regras.


9. PERFIS DE ACESSO E REGRAS DE SEGURANÇA (RBAC)
--------------------------------------------------------------------------------
O sistema opera com três perfis distintos armazenados na tabela `usuarios`:

A) ADMINISTRADOR (`admin`) e PROFESSOR (`professor`)
   - Acesso completo à gestão de Turmas, Disciplinas, Alunos, Gabaritos e Correções.
   - Podem cadastrar respostas manualmente ou processar cartões-resposta por imagem.
   - Visualizam relatórios completos de desempenho da turma (resumo estatístico e
     notas individuais de todos os alunos) e boletins de qualquer aluno.

B) ALUNO (`aluno`)
   - Menus administrativos (Turmas, Disciplinas e Gabaritos) ficam ocultos.
   - Na seção de Alunos, visualiza exclusivamente o próprio cadastro e possui
     permissão apenas para alterar a própria senha (`PUT /api/alunos/:id`).
   - Bloqueado contra criação, edição de dados cadastrais/turma ou exclusão de
     qualquer registro de aluno.
   - No Relatório de Desempenho da Turma:
     * Visualiza apenas avaliações pertencentes à sua própria turma e que já
       tenham sido corrigidas para o seu cadastro.
     * Acessa somente os indicadores consolidados da turma (Total de Avaliados,
       Média da Turma, Maior Nota e Menor Nota), sem exposição de notas ou
       identificação individual de outros colegas.
   - No Boletim do Aluno:
     * Visualiza exclusivamente as próprias provas corrigidas e sua média geral,
       com bloqueio (HTTP 403) para consultas a outros `aluno_id`.


10. DETALHAMENTO DE TODAS AS FUNÇÕES POR CAMADA E MÓDULO
--------------------------------------------------------------------------------

10.1. CONTROLLERS (`src/controllers/`)
--------------------------------------------------------------------------------
[authController.js]
- login(req, res, next): Valida e-mail e senha com `bcrypt.compareSync`, verifica
  se o usuário está ativo (`ativo = 1`) e grava `req.session.usuario`.
- logout(req, res, next): Encerra a sessão no servidor (`req.session.destroy`)
  e limpa o cookie de sessão no navegador.
- sessaoAtual(req, res): Retorna os dados do usuário autenticado na sessão ativa.

[turmaController.js]
- listar(req, res, next): Lista todas as turmas ordenadas por ano letivo e nome.
- buscarPorId(req, res, next): Consulta os detalhes de uma turma pelo `id`.
- criar(req, res, next): Valida nome, ano letivo (2000–2100) e turno (`manha`,
  `tarde`, `noite`, `integral`) e insere uma nova turma.
- atualizar(req, res, next): Atualiza os dados cadastrais de uma turma existente.
- remover(req, res, next): Exclui uma turma, tratando restrições de chave
  estrangeira (`SQLITE_CONSTRAINT`) caso existam alunos ou gabaritos vinculados.

[disciplinaController.js]
- listar(req, res, next): Lista todas as disciplinas cadastradas em ordem alfabética.
- buscarPorId(req, res, next): Busca uma disciplina específica pelo `id`.
- criar(req, res, next): Valida nome, código único (normalizado em maiúsculas)
  e carga horária positiva, cadastrando a disciplina.
- atualizar(req, res, next): Atualiza nome, código e carga horária da disciplina.
- remover(req, res, next): Remove a disciplina se não houver gabaritos vinculados.

[alunoController.js]
- listar(req, res, next): Se o perfil for `aluno`, retorna apenas o registro
  vinculado ao `usuario_id` da sessão. Para `admin`/`professor`, lista todos os
  alunos com filtro opcional por `turma_id`.
- buscarPorId(req, res, next): Retorna dados de um aluno específico; bloqueia
  com HTTP 403 se um `aluno` tentar consultar outro estudante.
- criar(req, res, next): Bloqueado para `aluno`. Cria transacionalmente o
  registro em `usuarios` (senha com hash bcrypt) e em `alunos` (matrícula e turma).
- atualizar(req, res, next):
  * Quando executado por `aluno`: valida se o `id` pertence ao usuário logado e
    atualiza exclusivamente o `senha_hash` (mínimo de 4 caracteres).
  * Quando executado por `admin`/`professor`: atualiza nome, e-mail, matrícula,
    turma e, opcionalmente, redefine a senha do aluno.
- remover(req, res, next): Bloqueado para `aluno`. Exclui o usuário correspondente
  em `usuarios`, removendo o aluno em cascata (`ON DELETE CASCADE`).

[gabaritoController.js]
- listar(req, res, next): Lista todos os gabaritos com nome da turma, disciplina,
  total de questões, nota máxima e contagem de questões anuladas.
- buscarPorId(req, res, next): Retorna o cabeçalho do gabarito e todas as suas
  questões ordenadas (`numero_questao`, `resposta_correta`, `anulada`,
  `peso_base`, `peso_efetivo`).
- normalizarQuestoesGabarito(questoes, notaMaxima): Calcula `peso_base` e
  `peso_efetivo`, marcando questões anuladas (`*`) com peso efetivo zero.
- criar(req, res, next): Insere transacionalmente o gabarito e suas questões.
- atualizarQuestoes(req, res, next): Atualiza metadados e questões do gabarito,
  redistribui os pesos e recalcula automaticamente todas as correções já
  registradas para aquele gabarito (`correcoes` e `correcao_respostas`).
- remover(req, res, next): Exclui um gabarito pelo `id`.

[correcaoController.js]
- listar(req, res, next): Lista correções realizadas (sem trafegar o BLOB da
  imagem). Quando o perfil é `aluno`, força o filtro pelo próprio `aluno_id`.
- buscarPorId(req, res, next): Retorna o resumo da correção e o gabarito item a
  item (`correcao_respostas`). Valida propriedade quando o usuário é `aluno`.
- obterImagem(req, res, next): Faz streaming binário (`image/jpeg`, `png` ou
  `webp`) do cartão-resposta armazenado no banco (`imagem_cartao`), com controle
  de posse para o perfil `aluno`.
- corrigirManual(req, res, next): Aciona `correcaoService.salvarCorrecaoManual`
  para registrar ou atualizar a correção digitada de um aluno.
- processarImagem(req, res, next): Recebe o arquivo via Multer, aciona
  `omrService.lerCartaoDeImagem` e devolve pré-visualização em Base64 e respostas
  detectadas para revisão.
- confirmarImagem(req, res, next): Aciona `correcaoService.salvarCorrecaoPorImagem`
  para gravar a correção revisada e o buffer da imagem no SQLite.

[relatorioController.js]
- desempenhoTurma(req, res, next):
  * Para `aluno`: filtra `gabaritos_disponiveis` apenas para avaliações da sua
    turma (`g.turma_id = alunoLogado.turma_id`) já corrigidas para ele, bloqueia
    acesso a outras turmas/provas e retorna somente `resumo` (média, maior e
    menor nota), mantendo `resultados` vazio.
  * Para `admin`/`professor`: retorna estatísticas consolidadas e a lista
    individual de todos os alunos avaliados no gabarito selecionado.
- boletimAluno(req, res, next):
  * Para `aluno`: restringe a consulta ao próprio cadastro, permitindo filtrar
    pelas provas já realizadas e corrigidas de suas disciplinas e calculando a
    média geral.
  * Para `admin`/`professor`: permite gerar o boletim de qualquer aluno pelo
    parâmetro `aluno_id`.

10.2. SERVICES (`src/services/`)
--------------------------------------------------------------------------------
[gabaritoService.js]
- normalizarAlternativasValidas(alternativasValidas): Valida e padroniza o
  conjunto de alternativas permitidas (mínimo 2, padrão `A,B,C,D,E`).
- calcularPesosComRedistribuicao(questoesEntrada, notaMaxima, alternativasPermitidas):
  Calcula o `peso_base` de cada questão e redistribui proporcionalmente os pontos
  das questões anuladas (`*`) entre as questões ativas (`peso_efetivo`),
  mantendo a soma igual à `nota_maxima`. Impede a anulação de 100% da prova.
- criarGabaritoComRedistribuicao(payload, professorId): Valida turma e disciplina
  e persiste gabarito e questões com pesos redistribuídos em transação.
- atualizarQuestoesERedistribuir(gabaritoId, payload): Atualiza as questões de
  um gabarito existente aplicando a nova redistribuição de pesos.

[correcaoService.js]
- avaliarRespostasContraGabarito(gabarito, questoesGabarito, respostasEntrada, opcoes):
  Compara cada questão marcada pelo aluno (`resposta_marcada`, `'BRANCO'` ou
  `'DUPLA'`) contra o gabarito oficial, aplica `peso_efetivo` nos acertos,
  atribui `0` em questões anuladas ou em branco e calcula `nota_final`.
- resolverAlunoId(payload): Identifica o aluno por `aluno_id` ou `matricula`.
- validarGabaritoEAluno(gabaritoId, alunoId): Verifica existência do gabarito e
  do aluno e garante que o aluno pertence à `turma_id` do gabarito.
- persistirCorrecao(params): Insere ou atualiza (upsert) o registro em `correcoes`
  (incluindo BLOB, MIME e tamanho quando origem = `IMAGEM`) e grava os itens em
  `correcao_respostas` dentro de uma transação SQLite.
- salvarCorrecaoManual(payload): Orquestra a validação estrita de todas as
  questões e salva a correção com origem `MANUAL`.
- salvarCorrecaoPorImagem(body, file): Faz o parse das respostas revisadas e
  salva a correção com origem `IMAGEM` e o arquivo binário anexado.

[omrService.js]
- lerCartaoDeImagem(buffer, mimeType, gabaritoId): Valida integridade do buffer,
  tamanho máximo (5 MB) e tipo MIME (`image/jpeg`, `image/png`, `image/webp`),
  carrega a estrutura de questões do gabarito e devolve o mapa inicial para
  conferência na interface.

10.3. MIDDLEWARES E CONFIGURAÇÕES (`src/middlewares/` e `src/config/`)
--------------------------------------------------------------------------------
- authMiddleware.js: Verifica `req.session && req.session.usuario`. Caso ausente,
  responde HTTP 401 (`Não autenticado`).
- rbacMiddleware.js: Factory `rbacMiddleware(perfisPermitidos)` que verifica se
  `req.session.usuario.tipo` está autorizado para a rota; caso contrário,
  retorna HTTP 403 (`Acesso negado`).
- db.js: Inicializa o SQLite com `PRAGMA foreign_keys = ON` e cria as tabelas
  `usuarios`, `turmas`, `disciplinas`, `alunos`, `gabaritos`, `gabarito_questoes`,
  `correcoes` e `correcao_respostas`.
- upload.js: Configura armazenamento em memória (`multer.memoryStorage()`) com
  limite de 5 MB e filtro de extensões de imagem permitidas.

4.4. FRONT-END (`public/js/` e `public/relatorios/`)
--------------------------------------------------------------------------------
- api.js (`apiRequest`): Wrapper sobre `fetch` que envia cookies de sessão
  (`credentials: 'include'`), serializa JSON/FormData e padroniza erros HTTP.
- auth.js (`obterSessao`, `realizarLogin`, `realizarLogout`): Gerencia o estado
  de autenticação do usuário e redirecionamentos entre `login.html` e `dashboard.html`.
- dashboard.js: Controla a navegação por abas, renderiza tabelas de Turmas,
  Disciplinas, Alunos, Gabaritos e Correções, adapta a interface conforme o
  perfil (`admin`, `professor` ou `aluno`), gerencia o modal de lançamento/edição
  de respostas do aluno e a alteração de senha do próprio aluno.
- relatorios.js (`carregarDesempenhoTurma`, `carregarBoletimAluno`): Encapsula
  as chamadas aos endpoints de relatórios com parâmetros de filtro.
- desempenho-turma.html: Exibe cards estatísticos (Avaliados, Média, Maior e
  Menor Nota) e tabela detalhada (oculta para o perfil `aluno`), filtrando o
  seletor de provas conforme as permissões do usuário logado.
- boletim-aluno.html: Exibe identificação do aluno, filtro por avaliações já
  realizadas/corrigidas, histórico de notas por disciplina e impressão em PDF.