import { expect, test } from "vitest";
import { Model, type ModelClass, QuerySet, field, getModelMetadata } from "../src/index.js";

function fieldNames(model: ModelClass) {
  return getModelMetadata(model).fields.map(({ name }) => name);
}

test("describes a model without constructing it", () => {
  let constructed = 0;
  class User extends Model {
    static readonly table = "users";
    static readonly objects = new QuerySet(User);

    @field.uuid({ primaryKey: true }) id!: string;
    @field.uuid() workspaceId!: string;
    @field.string({ maxLength: 255 }) name!: string;
    @field.string({ nullable: true }) bio!: string | null;
    @field.boolean({ default: true }) active!: boolean;
    undecorated!: string;

    constructor() {
      super();
      constructed += 1;
    }
  }

  const metadata = getModelMetadata(User);
  const plain = { nullable: false, primaryKey: false, default: null };
  expect(metadata.model).toBe(User);
  expect(metadata.table).toBe("users");
  expect(metadata.primaryKey.name).toBe("id");
  expect(metadata.fields).toEqual([
    { ...plain, name: "id", column: "id", type: { name: "uuid" }, primaryKey: true },
    { ...plain, name: "workspaceId", column: "workspace_id", type: { name: "uuid" } },
    { ...plain, name: "name", column: "name", type: { name: "varchar", length: 255 } },
    { ...plain, name: "bio", column: "bio", type: { name: "text" }, nullable: true },
    {
      ...plain,
      name: "active",
      column: "active",
      type: { name: "boolean" },
      default: { kind: "literal", value: true },
    },
  ]);
  // Migration snapshots will need to serialize this.
  expect(JSON.parse(JSON.stringify(metadata.fields))).toEqual(metadata.fields);
  expect(constructed).toBe(0);
});

test("metadata is read-only", () => {
  class Tag extends Model {
    static readonly table = "tags";
    @field.uuid({ primaryKey: true }) id!: string;
  }
  const metadata = getModelMetadata(Tag);
  expect(() => (metadata.fields as unknown[]).push({})).toThrow(TypeError);
  expect(() => Object.assign(metadata.primaryKey, { column: "x" })).toThrow(TypeError);
  expect(() => Object.assign(metadata.primaryKey.type, { name: "text" })).toThrow(TypeError);
});

test("inherited fields are isolated between parents and siblings", () => {
  abstract class Base extends Model {
    @field.uuid({ primaryKey: true }) id!: string;
    @field.string() label!: string;
  }
  class First extends Base {
    static readonly table = "first";
    @field.boolean() onlyFirst!: boolean;
    // TypeScript requires an initializer to redeclare an inherited property.
    @field.string({ maxLength: 10 }) override label: string = "";
  }
  class Second extends Base {
    static readonly table = "second";
    @field.boolean() onlySecond!: boolean;
  }
  class Undecorated extends Base {
    static readonly table = "undecorated";
  }

  expect(fieldNames(First)).toEqual(["id", "label", "onlyFirst"]);
  expect(fieldNames(Second)).toEqual(["id", "label", "onlySecond"]);
  expect(fieldNames(Undecorated)).toEqual(["id", "label"]);
  expect(getModelMetadata(First).fields[1]?.type).toEqual({ name: "varchar", length: 10 });
  expect(getModelMetadata(Second).fields[1]?.type).toEqual({ name: "text" });
});

test("domain methods work on ordinary instances", () => {
  class User extends Model {
    static readonly table = "users";
    @field.uuid({ primaryKey: true }) id!: string;
    @field.boolean() active!: boolean;
    deactivate() {
      this.active = false;
    }
  }
  const user = new User();
  user.active = true;
  user.deactivate();
  expect(user.active).toBe(false);
});

test("maps acronyms and digits to snake_case columns", () => {
  class Page extends Model {
    static readonly table = "pages";
    @field.uuid({ primaryKey: true }) pageID!: string;
    @field.string() rawHTMLBody!: string;
    @field.string() line2Text!: string;
  }
  expect(getModelMetadata(Page).fields.map(({ column }) => column)).toEqual([
    "page_id",
    "raw_html_body",
    "line2_text",
  ]);
});

test("rejects invalid model definitions", () => {
  class Parent extends Model {
    static readonly table: string = "parents";
    @field.uuid({ primaryKey: true }) id!: string;
  }
  class InheritsTable extends Parent {}
  class NoKey extends Model {
    static readonly table = "no_key";
    @field.string() name!: string;
  }
  class TwoKeys extends Parent {
    static override readonly table = "two_keys";
    @field.uuid({ primaryKey: true }) other!: string;
  }
  class Collision extends Parent {
    static override readonly table = "collision";
    @field.string() userId!: string;
    @field.string() userID!: string;
  }
  class NotAModel {
    static readonly table = "nope";
  }

  expect(() => getModelMetadata(InheritsTable)).toThrow(/its own non-empty static "table"/);
  expect(() => getModelMetadata(NoKey)).toThrow(/exactly one primary key/);
  expect(() => getModelMetadata(TwoKeys)).toThrow(/exactly one primary key/);
  expect(() => getModelMetadata(Collision)).toThrow(/userId and .*userID both map to column/);
  expect(() => getModelMetadata(NotAModel)).toThrow(/extends Model/);
});

test("rejects invalid field declarations", () => {
  expect(() => field.string({ maxLength: 0 })).toThrow(/positive integer/);
  expect(() => field.string({ maxLength: 2, default: "abc" })).toThrow(/exceed maxLength/);
  expect(() => field.string({ default: (() => "x") as never })).toThrow(/literal string/);
  expect(() => field.boolean({ default: "true" as never })).toThrow(/literal boolean/);
  expect(() => field.uuid({ primaryKey: true, nullable: true } as never)).toThrow(/nullable/);
  expect(() => {
    class Doubled extends Model {
      @field.string() @field.uuid() id!: string;
    }
    return Doubled;
  }).toThrow(/more than one field decorator/);
  expect(() => {
    class Static extends Model {
      @field.string() static label: string;
    }
    return Static;
  }).toThrow(/public instance property/);
});
