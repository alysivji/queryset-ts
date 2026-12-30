import { Model, type ModelClass } from "./model.js";

// Compiled decorators only record metadata if this symbol exists when the
// decorated class is evaluated. Importing `Model` or `field` runs this first.
if (Symbol.metadata === undefined) {
  Object.defineProperty(Symbol, "metadata", { value: Symbol("Symbol.metadata") });
}

/** Normalized PostgreSQL column type. */
export type ColumnType =
  | { readonly name: "uuid" }
  | { readonly name: "text" }
  | { readonly name: "varchar"; readonly length: number }
  | { readonly name: "boolean" };

/**
 * A database-side default, destined for the column's DEFAULT clause. The `kind`
 * leaves room for SQL expressions such as `now()`.
 */
export type FieldDefault = { readonly kind: "literal"; readonly value: string | boolean };

/** JSON-serializable description of one column. */
export interface FieldMetadata {
  /** Property name on the model. */
  readonly name: string;
  /** Column name in the database. */
  readonly column: string;
  readonly type: ColumnType;
  readonly nullable: boolean;
  readonly primaryKey: boolean;
  readonly default: FieldDefault | null;
}

export interface ModelMetadata {
  readonly model: ModelClass;
  readonly table: string;
  /** Inherited fields first, then declaration order. */
  readonly fields: readonly FieldMetadata[];
  readonly primaryKey: FieldMetadata;
}

type OwnFields = Map<string, FieldMetadata>;

/** Key for the fields a class declares itself, within its decorator metadata. */
const FIELDS = Symbol.for("queryset-ts.fields");

/** The only place property names are translated to column names. */
function toColumnName(property: string): string {
  return property
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** Called by field decorators while a model class is being defined. */
export function registerField(
  context: ClassFieldDecoratorContext,
  definition: Omit<FieldMetadata, "name" | "column">,
): void {
  const { name } = context;
  if (typeof name !== "string" || context.private || context.static) {
    throw new TypeError(`Field "${String(name)}" must be a public instance property`);
  }
  // Undefined when the consumer's compiler lacks decorator metadata support.
  const metadata = context.metadata as DecoratorMetadataObject | undefined;
  if (metadata === undefined) {
    throw new TypeError(
      `Decorator metadata is unavailable for field "${name}"; compile with standard decorators (TypeScript 5.2+)`,
    );
  }
  // The metadata object inherits from the parent class's, so only ever write to
  // an own entry; otherwise a child would modify its parent and siblings.
  if (!Object.hasOwn(metadata, FIELDS)) {
    Object.defineProperty(metadata, FIELDS, { value: new Map() });
  }
  const fields = metadata[FIELDS] as OwnFields;
  if (fields.has(name)) {
    throw new TypeError(`Property "${name}" has more than one field decorator`);
  }
  fields.set(name, Object.freeze({ name, column: toColumnName(name), ...definition }));
}

function collectFields(model: ModelClass): FieldMetadata[] {
  const levels: OwnFields[] = [];
  let metadata: object | null = model[Symbol.metadata] ?? null;
  while (metadata !== null) {
    if (Object.hasOwn(metadata, FIELDS)) {
      levels.unshift((metadata as Record<symbol, OwnFields>)[FIELDS]!);
    }
    metadata = Object.getPrototypeOf(metadata) as object | null;
  }
  // A redeclared field replaces the inherited one and keeps its position.
  return [...new Map(levels.flatMap((level) => [...level])).values()];
}

/**
 * Describe a concrete model without constructing it. Throws if the model is not
 * a valid table definition.
 */
export function getModelMetadata(model: ModelClass): ModelMetadata {
  if (typeof model !== "function" || !(model.prototype instanceof Model)) {
    throw new TypeError("Expected a class that extends Model");
  }
  // An inherited table would silently map two models to the same table.
  if (!Object.hasOwn(model, "table") || typeof model.table !== "string" || model.table === "") {
    throw new TypeError(`${model.name} must declare its own non-empty static "table"`);
  }

  const fields = collectFields(model);
  const columns = new Map<string, string>();
  for (const { name, column } of fields) {
    const other = columns.get(column);
    if (other !== undefined) {
      throw new TypeError(
        `${model.name}.${other} and ${model.name}.${name} both map to column "${column}"`,
      );
    }
    columns.set(column, name);
  }

  const [primaryKey, ...extraKeys] = fields.filter((field) => field.primaryKey);
  if (primaryKey === undefined || extraKeys.length > 0) {
    throw new TypeError(`${model.name} must declare exactly one primary key field`);
  }

  return Object.freeze({ model, table: model.table, fields: Object.freeze(fields), primaryKey });
}
