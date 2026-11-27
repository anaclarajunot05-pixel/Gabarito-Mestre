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


9. COMO EXECUTAR E TESTAR
--------------------------------------------------------------------------------
1. Instale as dependências:
   npm install

2. Inicie o servidor:
   npm start
   (ou o script configurado no package.json, padrão em http://localhost:3000)

3. Acesse http://localhost:3000/login.html, faça login com uma conta
   `admin` ou `professor` e recarregue o dashboard com `Ctrl + F5` para
   garantir que o navegador não utilize versões em cache de HTML, CSS ou JS.