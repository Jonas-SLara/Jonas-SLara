# Migrations do banco de dados

O backend usa migrations do TypeORM para versionar alterações no schema do PostgreSQL. As mudanças são preparadas e aplicadas manualmente: iniciar o servidor não altera o schema.

## Tecnologias e instalação

As dependências estão declaradas em `backend/package.json` e travadas em `backend/package-lock.json`:

- `typeorm`: ORM, DataSource e comandos de migration.
- `pg`: driver de conexão com PostgreSQL.
- `reflect-metadata`: metadados usados pelos decorators das entidades.
- `tsx` (dependência de desenvolvimento): executa a CLI do TypeORM com os arquivos TypeScript do projeto.

Para instalar as dependências do backend, execute os comandos na pasta `chatbot/backend`:

```bash
npm install
```

Em uma instalação inicial feita manualmente, esses pacotes correspondem a:

```bash
npm install typeorm pg reflect-metadata
npm install --save-dev tsx
```

## Configuração do TypeORM

O DataSource fica em `backend/src/database/datasource.ts`. Ele configura PostgreSQL, carrega a URL de conexão de `DATABASE_URL_APP`, procura entidades em `src/database/models` e migrations em `src/database/migrations`.

```ts
export const AppDataSource = new DataSource({
  type: "postgres",
  url: env.database.url,
  logging: true,
  entities: [join(__dirname, "./models/**/*.entity.{ts,js}")],
  migrations: [join(__dirname, "./migrations/**/*.{ts,js}")],
  synchronize: false,
});
```

`synchronize: false` impede o TypeORM de tentar alterar as tabelas automaticamente quando o servidor inicia. O schema é atualizado somente ao executar uma migration. O plugin do banco inicializa o DataSource, mas não chama `runMigrations()`.

O `.env` é carregado pelo módulo de configuração do backend. A variável necessária para as migrations é `DATABASE_URL_APP`, por exemplo:

```env
DATABASE_URL_APP=postgresql://usuario:senha@127.0.0.1:5432/chat_meta
```

Use o hostname do serviço PostgreSQL da rede Docker quando executar os comandos dentro do container. Não inclua credenciais reais em documentação ou no repositório.

## Scripts do `package.json`

O script `typeorm` executa o CLI TypeORM por meio do `tsx`:

```json
"typeorm": "tsx ./node_modules/typeorm/cli.js"
```

Os scripts abaixo usam `src/database/datasource.ts`, que é o DataSource do projeto:

| Script | Finalidade |
|---|---|
| `migration:generate` | Compara as entidades com o schema do banco e gera uma migration com as diferenças detectadas. |
| `migration:create` | Cria um arquivo vazio para escrever a migration manualmente. |
| `migration:up` | Executa migrations pendentes na ordem do timestamp do nome do arquivo. |
| `migration:status` | Lista migrations executadas e pendentes. |
| `migration:revert` | Reverte a última migration aplicada, executando o método `down`. |

## Criar uma migration

Execute na pasta `chatbot/backend`.

### Gerada pelas entidades

Depois de alterar uma entidade, gere uma migration com um nome que descreva a mudança:

```bash
npm run migration:generate -- src/database/migrations/AddBotConfiguration
```

O TypeORM conecta ao banco configurado pelo DataSource, compara o schema atual com as entidades e cria um arquivo com timestamp. Revise o SQL gerado antes de aplicar. Se não detectar diferenças, não há alteração para gerar e o comando pode terminar com código de saída diferente de zero.

### Criada manualmente

Para uma alteração que precise de SQL escrito à mão:

```bash
npm run migration:create -- src/database/migrations/AddCustomDatabaseChange
```

Implemente as operações em `up(queryRunner)` e a reversão correspondente em `down(queryRunner)`. `up` aplica a mudança; `down` deve desfazê-la quando for possível.

Uma migration implementa `MigrationInterface`, por exemplo:

```ts
import { MigrationInterface, QueryRunner } from "typeorm";

export class AddCustomDatabaseChange implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // Aplicar a mudança no banco.
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // Reverter a mudança.
  }
}
```

## Aplicar, consultar e reverter

Confira primeiro o estado:

```bash
npm run migration:status
```

Para aplicar todas as migrations pendentes:

```bash
npm run migration:up
```

Para reverter somente a última migration aplicada:

```bash
npm run migration:revert
```

Confira novamente com `npm run migration:status`. A reversão executa o `down` da última migration; revise esse método antes de usá-lo, especialmente se a mudança remover dados.

## Fluxo recomendado

1. Altere ou crie a entidade no backend.
2. Gere a migration automaticamente ou crie uma migration manual.
3. Revise o arquivo gerado e confirme que `up` e `down` correspondem à mudança esperada.
4. Consulte o status e aplique com `npm run migration:up`.
5. Registre a migration no controle de versão junto com a alteração da entidade.

Migrations já aplicadas não devem ser editadas para representar mudanças novas. Crie outra migration para cada mudança posterior.
