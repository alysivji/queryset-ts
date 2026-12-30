/** Base class for declarative models. */
export abstract class Model {}

/**
 * The static side of a concrete model. It deliberately does not mention
 * `objects`: a model's manager is initialized with the model class itself, so
 * requiring it here would make that declaration circular.
 */
export interface ModelClass<T extends Model = Model> {
  new (): T;
  readonly table: string;
}

/** Values supported by the current field types. */
export type FieldValue = string | boolean;

/**
 * Public properties of `T` that could be fields, judged by their type.
 *
 * Decorators cannot tell the compiler which properties they decorate, so an
 * undecorated string property is included here and rejected at runtime instead.
 */
export type FieldName<T> = {
  [K in keyof T]-?: [T[K]] extends [FieldValue | null] ? K : never;
}[keyof T] &
  string;
