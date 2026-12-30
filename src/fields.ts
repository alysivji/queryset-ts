import { type ColumnType, type FieldMetadata, registerField } from "./metadata.js";
import type { FieldValue } from "./model.js";

/** `Nullable` is inferred from the options; a primary key is never nullable. */
export type FieldOptions<Nullable extends boolean = boolean> =
  | { readonly primaryKey?: false; readonly nullable?: Nullable }
  | { readonly primaryKey: true; readonly nullable?: false };

export type StringFieldOptions<Nullable extends boolean = boolean> = FieldOptions<Nullable> & {
  /** Maps to varchar(maxLength); without it the column is text. */
  readonly maxLength?: number;
  /** Database-side literal default. */
  readonly default?: string;
};

export type BooleanFieldOptions<Nullable extends boolean = boolean> = FieldOptions<Nullable> & {
  /** Database-side literal default. */
  readonly default?: boolean;
};

type Stored<Value, Nullable extends boolean> = Value | (Nullable extends true ? null : never);

/**
 * Requires the property type to equal the stored type. Constraining the context
 * parameter alone is not enough: its accessors are compared bivariantly, so
 * narrower annotations (`string` on a nullable column) would be accepted.
 */
type MustEqual<Actual, Expected> = [Actual, Expected] extends [Expected, Actual]
  ? unknown
  : { readonly "property type must be exactly": Expected };

type FieldDecorator<Expected> = <This, Value>(
  target: undefined,
  context: ClassFieldDecoratorContext<This, Value> & MustEqual<Value, Expected>,
) => void;

function defineField<Expected>(
  type: ColumnType,
  options: FieldOptions & { readonly default?: FieldValue },
): FieldDecorator<Expected> {
  const { primaryKey = false, nullable = false } = options;
  if (primaryKey && nullable) {
    throw new TypeError("A primary key cannot be nullable");
  }
  const definition: Omit<FieldMetadata, "name" | "column"> = {
    type: Object.freeze(type),
    nullable,
    primaryKey,
    default:
      options.default === undefined
        ? null
        : Object.freeze({ kind: "literal", value: options.default }),
  };
  return (_target, context) => registerField(context as ClassFieldDecoratorContext, definition);
}

function uuid<const Nullable extends boolean = false>(
  options: FieldOptions<Nullable> = {},
): FieldDecorator<Stored<string, Nullable>> {
  return defineField({ name: "uuid" }, options);
}

function string<const Nullable extends boolean = false>(
  options: StringFieldOptions<Nullable> = {},
): FieldDecorator<Stored<string, Nullable>> {
  const { maxLength, default: value } = options;
  if (maxLength !== undefined && !(Number.isInteger(maxLength) && maxLength > 0)) {
    throw new TypeError("maxLength must be a positive integer");
  }
  if (value !== undefined && typeof value !== "string") {
    throw new TypeError("A string field's default must be a literal string");
  }
  if (value !== undefined && maxLength !== undefined && [...value].length > maxLength) {
    throw new TypeError("A string field's default must not exceed maxLength");
  }
  return defineField(
    maxLength === undefined ? { name: "text" } : { name: "varchar", length: maxLength },
    options,
  );
}

function boolean<const Nullable extends boolean = false>(
  options: BooleanFieldOptions<Nullable> = {},
): FieldDecorator<Stored<boolean, Nullable>> {
  if (options.default !== undefined && typeof options.default !== "boolean") {
    throw new TypeError("A boolean field's default must be a literal boolean");
  }
  return defineField({ name: "boolean" }, options);
}

/** Decorators that declare model fields and record their storage metadata. */
export const field = { uuid, string, boolean };
