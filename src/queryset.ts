import { type FieldMetadata, getModelMetadata } from "./metadata.js";
import type { FieldName, FieldValue, Model, ModelClass } from "./model.js";

export type SortDirection = "asc" | "desc";

/** Field values to match, combined with AND. `null` matches NULL. */
export type FilterCriteria<T> = { readonly [K in FieldName<T>]?: T[K] };

/** An equality test against a model property (not a column name). */
export interface Predicate {
  readonly field: string;
  readonly value: FieldValue | null;
}

export interface Ordering {
  readonly field: string;
  readonly direction: SortDirection;
}

export interface QueryState {
  /** Combined with AND, in the order they were added. */
  readonly predicates: readonly Predicate[];
  /** Most significant first. */
  readonly ordering: readonly Ordering[];
}

const EMPTY: QueryState = Object.freeze({
  predicates: Object.freeze([]),
  ordering: Object.freeze([]),
});

/**
 * An immutable, lazy description of a query.
 *
 * Refinements return a new instance of the same subclass, built by calling its
 * constructor with the model. Subclasses should therefore add methods, not
 * per-instance state or extra constructor parameters.
 */
export class QuerySet<T extends Model> {
  readonly #model: ModelClass<T>;
  #state: QueryState = EMPTY;

  constructor(model: ModelClass<T>) {
    if (new.target.length > 1) {
      throw new TypeError(`${new.target.name} must be constructible with only a model`);
    }
    // Usually runs inside the model's own static initializer, before the class
    // is complete, so nothing on the model may be read here.
    this.#model = model;
  }

  /** Narrow the query. Repeated conditions accumulate; they never replace. */
  filter(criteria: FilterCriteria<T>): this {
    const predicates = Object.entries(criteria).map(([name, value]) => {
      const field = this.#requireField(name);
      assertValue(field, value);
      return Object.freeze({ field: name, value });
    });
    return this.#refine({ predicates: [...this.#state.predicates, ...predicates] });
  }

  /** Sort by a field, after any ordering already present. */
  orderBy(name: FieldName<T>, direction: SortDirection = "asc"): this {
    this.#requireField(name);
    if (direction !== "asc" && direction !== "desc") {
      throw new TypeError(`Invalid sort direction "${String(direction)}"`);
    }
    const ordering = Object.freeze({ field: name, direction });
    return this.#refine({ ordering: [...this.#state.ordering, ordering] });
  }

  /** Read-only view of the accumulated query, for tests and debugging. */
  inspect(): QueryState {
    return this.#state;
  }

  #refine(change: Partial<QueryState>): this {
    const Subclass = this.constructor as new (model: ModelClass<T>) => this;
    const next = new Subclass(this.#model);
    const { predicates, ordering } = { ...this.#state, ...change };
    next.#state = Object.freeze({
      predicates: Object.freeze(predicates),
      ordering: Object.freeze(ordering),
    });
    return next;
  }

  #requireField(name: string): FieldMetadata {
    const field = getModelMetadata(this.#model).fields.find((field) => field.name === name);
    if (field === undefined) {
      throw new TypeError(`${this.#model.name}.${name} is not a declared field`);
    }
    return field;
  }
}

function assertValue(field: FieldMetadata, value: unknown): asserts value is FieldValue | null {
  if (value === null && field.nullable) return;
  const expected = field.type.name === "boolean" ? "boolean" : "string";
  if (typeof value !== expected) {
    const actual = value === null ? "null" : typeof value;
    throw new TypeError(
      `Field "${field.name}" expects ${expected}${field.nullable ? " or null" : ""}, received ${actual}`,
    );
  }
}
