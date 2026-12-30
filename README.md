# queryset-ts

A Django-inspired TypeScript ORM with declarative models and composable querysets, built on Kysely.

**Status:** Early development, not published. Models, field metadata and queryset composition work today. Nothing connects to a database yet: terminal methods such as `all()`, persistence and migrations are still proposals.

## Intended experience

```ts
class UserQuerySet extends QuerySet<User> {
  active() {
    return this.filter({ active: true });
  }
}

class User extends Model {
  static readonly table = "users";
  static readonly objects = new UserQuerySet(User);

  @field.uuid({ primaryKey: true })
  id!: string;

  @field.string({ maxLength: 255 })
  name!: string;

  @field.boolean({ default: true })
  active!: boolean;

  deactivate() {
    this.active = false;
  }
}

const query = User.objects.active().orderBy("name"); // works today, no I/O
const activeUsers = await query.all(); // proposed, see issue #2
```

We want ordinary class declarations, standard ECMAScript decorators, immutable and lazy querysets, explicit asynchronous database operations, and inspectable SQL through Kysely. PostgreSQL is the initial database target.

## What works today

- `field.uuid()`, `field.string()` and `field.boolean()` record each column's type, length, nullability, primary key and default. A property annotation that does not match its column fails to compile.
- `getModelMetadata(User)` returns that metadata, including snake_case column names, without constructing a model.
- `filter()` and `orderBy()` return a new queryset of the same subclass. Repeated filters combine with AND; repeated orderings append.
- `inspect()` returns the accumulated predicates and ordering.

A runnable version is in [examples/users.ts](examples/users.ts).

### Compiler setup

Use TypeScript 5.2 or later with `experimentalDecorators` off. No other compiler options, plugins or polyfills are needed. Importing the package defines `Symbol.metadata` where the runtime lacks it. Enable `exactOptionalPropertyTypes` if you want `filter({ name: undefined })` rejected at compile time; it always throws at runtime.

### Rules and limitations

- **Undecorated properties pass type checking.** TypeScript does not expose which properties are decorated, so `filter()` and `orderBy()` accept any public string or boolean property. Undecorated ones throw a `TypeError` when the query is built.
- **Every concrete model declares its own `table` and exactly one primary key.** Shared fields can live on an abstract base class without a table.
- **Managers are inherited like any static property.** If one concrete model extends another, give the child its own `objects`; otherwise `Child.objects` still queries the parent.
- **Redeclaring an inherited field needs an initializer**, such as `override label: string = ""`. TypeScript rejects the `label!: string` form there.
- **Queryset subclasses add methods, not state.** Each refinement calls the subclass constructor with only the model, so extra required constructor parameters throw.
- **A queryset base class cannot be generic over its model and call `filter()`.** TypeScript cannot resolve field names for an unknown `T`. Write such methods on each model's queryset.
- **Defaults are database-side literals.** They describe the column's `DEFAULT` clause and are not applied by `new User()`. UUID fields have no default option yet.

## Development

Requires Node 24 (see `.nvmrc`).

```bash
npm ci
npm run typecheck  # source, tests and compiler fixtures
npm test
npm run build
npm run example    # compiles fixtures and example against the build, then runs it
```

## Migrations

The same declarative models will drive schema evolution. The proposed CLI will generate reviewable migrations without a database connection, inspect migration status, and apply migrations as a separate deployment step.

```bash
npx queryset-ts makemigrations
npx queryset-ts migrate
```

## Roadmap

Read [BOOTSTRAP.md](BOOTSTRAP.md) for the design, implementation stages, and acceptance criteria.

- [x] [#1 — Bootstrap typed models and composable querysets](https://github.com/alysivji/queryset-ts/issues/1)
- [ ] [#2 — Integrate Kysely and hydrate PostgreSQL query results](https://github.com/alysivji/queryset-ts/issues/2)
- [ ] [#3 — Generate schema migrations from model metadata](https://github.com/alysivji/queryset-ts/issues/3)
- [ ] [#4 — Implement migration CLI, execution and rollback](https://github.com/alysivji/queryset-ts/issues/4)
- [ ] [#5 — Implement CRUD operations and explicit transactions](https://github.com/alysivji/queryset-ts/issues/5)
- [ ] [#6 — Support foreign keys, basic relations and related schema migrations](https://github.com/alysivji/queryset-ts/issues/6)
- [ ] [#7 — Dogfood the ORM and prepare a first usable release](https://github.com/alysivji/queryset-ts/issues/7)

The first stage proves the public class-based API and its type and runtime behavior without a database. [Issue #2](https://github.com/alysivji/queryset-ts/issues/2) is next.

## License

[MIT](LICENSE)
