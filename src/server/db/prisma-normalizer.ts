/**
 * Unified Prisma Data Normalization Layer (Create & Update)
 * Prevents raw Prisma relation/type errors such as:
 * "Expected ...CreateNestedMany...Input, provided ()"
 * by converting relation arrays to valid Prisma nested writes or omitting empty relations.
 */

export type RelationWriteKind = 'nested' | 'join';

export interface RelationFieldConfig {
  /** Target Prisma relation key on the model (e.g., 'categories' when input key is 'categoryIds') */
  targetKey?: string;
  /** 'nested' for one-to-many child records, 'join' for many-to-many join table IDs */
  kind: RelationWriteKind;
  /** Foreign key column in join table (required when kind === 'join', e.g., 'categoryId') */
  foreignKey?: string;
  /** Optional mapper for nested items before passing to Prisma */
  mapItem?: (item: any, index: number) => Record<string, any>;
}

/**
 * Normalizes optional string fields: trims whitespace and converts empty strings to null.
 */
export function cleanOptionalString(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== 'string') return String(value);
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

/**
 * Removes all keys whose value is strictly `undefined`.
 */
export function stripUndefined<T extends Record<string, any>>(obj: T): Partial<T> {
  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      result[key] = value;
    }
  }
  return result as Partial<T>;
}

/**
 * Converts a one-to-many array into a Prisma nested `create` object,
 * or `undefined` if the array is empty/absent.
 */
export function toNestedCreate<TInput, TMapped = TInput>(
  items: TInput[] | null | undefined,
  mapper?: (item: TInput, index: number) => TMapped
): { create: TMapped[] } | undefined {
  if (!Array.isArray(items) || items.length === 0) {
    return undefined;
  }
  const mapped = mapper ? items.map(mapper) : (items as unknown as TMapped[]);
  return { create: mapped };
}

/**
 * Converts a one-to-many array into a Prisma nested `update` object (`deleteMany` + optional `create`).
 * Returns `undefined` if `items` is `undefined` (field not being updated).
 * Returns `{ deleteMany: {} }` if `items` is an empty array `[]` (clears all child records).
 */
export function toNestedUpdate<TInput, TMapped = TInput>(
  items: TInput[] | null | undefined,
  mapper?: (item: TInput, index: number) => TMapped
): { deleteMany: Record<string, never>; create?: TMapped[] } | undefined {
  if (items === undefined) {
    return undefined;
  }
  if (!Array.isArray(items) || items.length === 0) {
    return { deleteMany: {} };
  }
  const mapped = mapper ? items.map(mapper) : (items as unknown as TMapped[]);
  return {
    deleteMany: {},
    create: mapped,
  };
}

/**
 * Converts an array of foreign IDs (e.g., `categoryIds`) into a Prisma join-table `create` object,
 * or `undefined` if empty.
 */
export function toJoinTableCreate(
  ids: string[] | null | undefined,
  foreignKey: string
): { create: Array<Record<string, string>> } | undefined {
  if (!Array.isArray(ids) || ids.length === 0) {
    return undefined;
  }
  const uniqueIds = Array.from(new Set(ids.filter((id) => typeof id === 'string' && id.trim().length > 0)));
  if (uniqueIds.length === 0) return undefined;

  return {
    create: uniqueIds.map((id) => ({ [foreignKey]: id })),
  };
}

/**
 * Converts an array of foreign IDs into a Prisma join-table `update` object (`deleteMany` + optional `create`).
 */
export function toJoinTableUpdate(
  ids: string[] | null | undefined,
  foreignKey: string
): { deleteMany: Record<string, never>; create?: Array<Record<string, string>> } | undefined {
  if (ids === undefined) {
    return undefined;
  }
  if (!Array.isArray(ids) || ids.length === 0) {
    return { deleteMany: {} };
  }
  const uniqueIds = Array.from(new Set(ids.filter((id) => typeof id === 'string' && id.trim().length > 0)));
  if (uniqueIds.length === 0) {
    return { deleteMany: {} };
  }
  return {
    deleteMany: {},
    create: uniqueIds.map((id) => ({ [foreignKey]: id })),
  };
}

export interface NormalizePrismaOptions<TInput extends Record<string, any>> {
  /** Keys whose empty string values `""` should become `null` */
  nullableStringKeys?: Array<keyof TInput & string>;
  /** Keys to strip completely before sending to Prisma (e.g., UI-only or separately handled fields) */
  omitKeys?: Array<keyof TInput & string>;
  /** Relation field definitions for automatic nested/join-table transformation */
  relations?: Partial<Record<keyof TInput & string, RelationFieldConfig>>;
}

/**
 * Generic, type-safe normalizer for Prisma `create` payloads.
 * - Omits `undefined` values and `omitKeys`
 * - Converts empty strings in `nullableStringKeys` to `null`
 * - Transforms relation arrays via `toNestedCreate` / `toJoinTableCreate` (omitting empty arrays)
 */
export function normalizePrismaCreateData<TInput extends Record<string, any>>(
  input: Partial<TInput> & Record<string, any>,
  options: NormalizePrismaOptions<TInput> = {}
): Record<string, any> {
  const { nullableStringKeys = [], omitKeys = [], relations = {} } = options;
  const nullableSet = new Set<string>(nullableStringKeys);
  const omitSet = new Set<string>(omitKeys);
  const output: Record<string, any> = {};

  for (const [key, rawValue] of Object.entries(input)) {
    if (omitSet.has(key) || rawValue === undefined) {
      continue;
    }

    const relConfig = (relations as Record<string, RelationFieldConfig | undefined>)[key];
    if (relConfig) {
      const targetKey = relConfig.targetKey || key;
      const arr = Array.isArray(rawValue) ? rawValue : [];
      const nested =
        relConfig.kind === 'join'
          ? toJoinTableCreate(arr, relConfig.foreignKey || 'id')
          : toNestedCreate(arr, relConfig.mapItem);

      if (nested !== undefined) {
        output[targetKey] = nested;
      }
      continue;
    }

    if (nullableSet.has(key)) {
      output[key] = cleanOptionalString(rawValue);
      continue;
    }

    output[key] = rawValue;
  }

  return stripUndefined(output);
}

/**
 * Generic, type-safe normalizer for Prisma `update` payloads.
 * - Omits `undefined` values and `omitKeys`
 * - Converts empty strings in `nullableStringKeys` to `null`
 * - Transforms relation arrays via `toNestedUpdate` / `toJoinTableUpdate` (`deleteMany` + `create`)
 */
export function normalizePrismaUpdateData<TInput extends Record<string, any>>(
  input: Partial<TInput>,
  options: NormalizePrismaOptions<TInput> = {}
): Record<string, any> {
  const { nullableStringKeys = [], omitKeys = [], relations = {} } = options;
  const nullableSet = new Set<string>(nullableStringKeys);
  const omitSet = new Set<string>(omitKeys);
  const output: Record<string, any> = {};

  for (const [key, rawValue] of Object.entries(input)) {
    if (omitSet.has(key) || rawValue === undefined) {
      continue;
    }

    const relConfig = (relations as Record<string, RelationFieldConfig | undefined>)[key];
    if (relConfig) {
      const targetKey = relConfig.targetKey || key;
      const arr = Array.isArray(rawValue) ? rawValue : [];
      const nested =
        relConfig.kind === 'join'
          ? toJoinTableUpdate(arr, relConfig.foreignKey || 'id')
          : toNestedUpdate(arr, relConfig.mapItem);

      if (nested !== undefined) {
        output[targetKey] = nested;
      }
      continue;
    }

    if (nullableSet.has(key)) {
      output[key] = cleanOptionalString(rawValue);
      continue;
    }

    output[key] = rawValue;
  }

  return stripUndefined(output);
}
