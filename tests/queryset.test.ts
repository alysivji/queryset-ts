import { expect, test } from "vitest";
import { Model, type ModelClass, QuerySet, field } from "../src/index.js";

class UserQuerySet extends QuerySet<User> {
  active() {
    return this.filter({ active: true });
  }
}

class User extends Model {
  static readonly table = "users";
  static readonly objects = new UserQuerySet(User);

  @field.uuid({ primaryKey: true }) id!: string;
  @field.uuid() workspaceId!: string;
  @field.string({ maxLength: 255 }) name!: string;
  @field.string({ nullable: true }) nickname!: string | null;
  @field.boolean({ default: true }) active!: boolean;

  undecorated!: string;

  deactivate() {
    this.active = false;
  }
}

test("branches keep subclass methods and never affect each other", () => {
  const base = User.objects.filter({ workspaceId: "w1" });
  const a = base.orderBy("name").active();
  const b = base.filter({ active: false });

  const workspace = { field: "workspaceId", value: "w1" };
  expect(User.objects.inspect()).toEqual({ predicates: [], ordering: [] });
  expect(base.inspect()).toEqual({ predicates: [workspace], ordering: [] });
  expect(a.inspect()).toEqual({
    predicates: [workspace, { field: "active", value: true }],
    ordering: [{ field: "name", direction: "asc" }],
  });
  expect(b.inspect()).toEqual({
    predicates: [workspace, { field: "active", value: false }],
    ordering: [],
  });
  expect(a).toBeInstanceOf(UserQuerySet);
});

test("conflicting predicates and repeated orderings accumulate in order", () => {
  const query = User.objects
    .active()
    .filter({ active: false })
    .orderBy("name", "desc")
    .orderBy("id");
  expect(query.inspect()).toEqual({
    predicates: [
      { field: "active", value: true },
      { field: "active", value: false },
    ],
    ordering: [
      { field: "name", direction: "desc" },
      { field: "id", direction: "asc" },
    ],
  });
});

test("query state is isolated from callers", () => {
  const criteria = { name: "Ada" };
  const query = User.objects.filter(criteria);
  criteria.name = "Grace";
  expect(query.inspect().predicates).toEqual([{ field: "name", value: "Ada" }]);

  const { predicates, ordering } = query.inspect();
  expect(() => (predicates as unknown[]).push({})).toThrow(TypeError);
  expect(() => (ordering as unknown[]).push({})).toThrow(TypeError);
  expect(() => Object.assign(predicates[0]!, { value: "x" })).toThrow(TypeError);
});

test("rejects names that are not declared fields", () => {
  // These two compile: the type system cannot see which properties are decorated.
  expect(() => User.objects.filter({ undecorated: "x" })).toThrow(/User.undecorated is not/);
  expect(() => User.objects.orderBy("undecorated")).toThrow(/User.undecorated is not/);

  expect(() => User.objects.filter({ activ: true } as never)).toThrow(/User.activ is not/);
  expect(() => User.objects.orderBy("deactivate" as never)).toThrow(/User.deactivate is not/);
  expect(() => User.objects.orderBy("constructor" as never)).toThrow(/User.constructor is not/);
});

test("rejects values that do not fit the field", () => {
  expect(User.objects.filter({ nickname: null }).inspect().predicates).toEqual([
    { field: "nickname", value: null },
  ]);
  for (const criteria of [
    { active: "yes" },
    { name: null },
    { name: undefined },
    { name: ["Ada"] },
  ]) {
    expect(() => User.objects.filter(criteria as never)).toThrow(/expects/);
  }
  expect(() => User.objects.orderBy("name", "sideways" as never)).toThrow(/sort direction/);
});

test("querysets can be composed from other static initializers", () => {
  class Tag extends Model {
    static readonly table = "tags";
    static readonly objects = new QuerySet(Tag);
    static readonly featured = Tag.objects.filter({ featured: true });

    @field.uuid({ primaryKey: true }) id!: string;
    @field.boolean() featured!: boolean;
  }
  expect(Tag.featured.inspect().predicates).toEqual([{ field: "featured", value: true }]);
});

test("function-valued subclass members apply to the refined queryset", () => {
  class ArrowQuerySet extends QuerySet<User> {
    active = () => this.filter({ active: true });
  }
  const query = new ArrowQuerySet(User).filter({ name: "Ada" }).active();
  expect(query.inspect().predicates).toHaveLength(2);
});

test("rejects subclasses that refinements could not reconstruct", () => {
  class ScopedQuerySet extends QuerySet<User> {
    constructor(
      model: ModelClass<User>,
      readonly scope: string,
    ) {
      super(model);
    }
  }
  expect(() => new ScopedQuerySet(User, "w1")).toThrow(/constructible with only a model/);
});
