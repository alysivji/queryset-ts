# queryset-ts

A Django-inspired TypeScript ORM with declarative models and composable querysets, built on Kysely.

**Status:** Design and early development. The following examples illustrate the intended API; the package is not yet implemented or published.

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

const activeUsers = await User.objects.active().orderBy("name").all();
```

We want ordinary class declarations, standard ECMAScript decorators, immutable and lazy querysets, explicit asynchronous database operations, and inspectable SQL through Kysely. PostgreSQL is the initial database target.

## Migrations

The same declarative models will drive schema evolution. The proposed CLI will generate reviewable migrations without a database connection, inspect migration status, and apply migrations as a separate deployment step.

```bash
npx queryset-ts makemigrations
npx queryset-ts migrate
```

## Roadmap

Read [BOOTSTRAP.md](BOOTSTRAP.md) for the design, implementation stages, and acceptance criteria.

- [ ] [#1 — Bootstrap typed models and composable querysets](https://github.com/alysivji/queryset-ts/issues/1)
- [ ] [#2 — Integrate Kysely and hydrate PostgreSQL query results](https://github.com/alysivji/queryset-ts/issues/2)
- [ ] [#3 — Generate schema migrations from model metadata](https://github.com/alysivji/queryset-ts/issues/3)
- [ ] [#4 — Implement migration CLI, execution and rollback](https://github.com/alysivji/queryset-ts/issues/4)
- [ ] [#5 — Implement CRUD operations and explicit transactions](https://github.com/alysivji/queryset-ts/issues/5)
- [ ] [#6 — Support foreign keys, basic relations and related schema migrations](https://github.com/alysivji/queryset-ts/issues/6)
- [ ] [#7 — Dogfood the ORM and prepare a first usable release](https://github.com/alysivji/queryset-ts/issues/7)

Start with [issue #1](https://github.com/alysivji/queryset-ts/issues/1). The first implementation stage proves the public class-based API and type/runtime behavior without requiring a database.

## License

[MIT](LICENSE)
