/**
 * Compiler fixtures, never executed. `npm run typecheck` checks them against the
 * source and `npm run example` against the emitted declarations. An unused
 * `@ts-expect-error` is itself an error, so each one proves a rejection.
 */
import { Model, QuerySet, field } from "queryset-ts";

type Equal<A, B> =
  (<X>() => X extends A ? 1 : 2) extends <X>() => X extends B ? 1 : 2 ? true : false;
function expectType<Expected>() {
  return <Actual>(_value: Actual, _equal: Equal<Actual, Expected>): void => {};
}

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

  @field.uuid()
  workspaceId!: string;

  @field.string({ maxLength: 255 })
  name!: string;

  @field.string({ maxLength: 100, nullable: true })
  nickname!: string | null;

  @field.boolean({ default: true })
  active!: boolean;

  undecorated!: string;

  deactivate() {
    this.active = false;
  }
}

// The concrete manager type survives every refinement, in any order.
expectType<UserQuerySet>()(User.objects, true);
const base = User.objects.filter({ workspaceId: "w1" });
expectType<UserQuerySet>()(base, true);
expectType<UserQuerySet>()(base.orderBy("name").active().orderBy("id", "desc"), true);

base.filter({ nickname: null });
// @ts-expect-error boolean column
base.filter({ active: "yes" });
// @ts-expect-error unknown property
base.filter({ activ: true });
// @ts-expect-error not nullable
base.filter({ name: null });
// @ts-expect-error undefined would silently widen the query
base.filter({ name: undefined });
// @ts-expect-error domain methods are not columns
base.filter({ deactivate: () => {} });
// @ts-expect-error domain methods are not columns
base.orderBy("deactivate");
// @ts-expect-error unknown property
base.orderBy("nam");
// @ts-expect-error unknown direction
base.orderBy("name", "sideways");
// @ts-expect-error querysets are never implicitly awaitable
base.then;

// LIMITATION: the compiler cannot see which properties are decorated, so these
// compile. They are rejected at runtime (see queryset.test.ts).
base.filter({ undecorated: "x" });
base.orderBy("undecorated");

// A model without custom query methods can use QuerySet directly.
class Tag extends Model {
  static readonly table = "tags";
  static readonly objects = new QuerySet(Tag);

  @field.uuid({ primaryKey: true })
  id!: string;
}
expectType<QuerySet<Tag>>()(Tag.objects.filter({ id: "t1" }), true);
// @ts-expect-error unknown property
Tag.objects.filter({ name: "x" });

// Property annotations must match the declared column exactly.
class Mismatched extends Model {
  // @ts-expect-error boolean column annotated as string
  @field.boolean() booleanAsString!: string;
  // @ts-expect-error string column annotated as boolean
  @field.string() stringAsBoolean!: boolean;
  // @ts-expect-error nullable column annotated as non-null
  @field.string({ nullable: true }) hidesNull!: string;
  // @ts-expect-error non-null column annotated as nullable
  @field.string() inventsNull!: string | null;
  // @ts-expect-error the column can hold any string
  @field.string() narrowed!: "a" | "b";
  // @ts-expect-error columns are never undefined
  @field.string() optional?: string;
}
void Mismatched;

// @ts-expect-error a primary key cannot be nullable
field.uuid({ primaryKey: true, nullable: true });
// @ts-expect-error default does not match the column type
field.boolean({ default: "true" });
// @ts-expect-error application-side default functions are not supported
field.string({ default: () => "x" });

// @ts-expect-error a concrete model needs a table
new QuerySet(class extends Model {});

// LIMITATION: field names cannot be resolved while the model is still a type
// parameter, so a queryset base class shared between models cannot call filter.
export class ActiveQuerySet<T extends Model & { active: boolean }> extends QuerySet<T> {
  active() {
    // @ts-expect-error `active` is not known to be a key of FilterCriteria<T>
    return this.filter({ active: true });
  }
}
