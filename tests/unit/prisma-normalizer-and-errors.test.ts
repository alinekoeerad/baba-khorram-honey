import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
  normalizePrismaCreateData,
  normalizePrismaUpdateData,
  toNestedCreate,
  toNestedUpdate,
  toJoinTableCreate,
  toJoinTableUpdate,
  cleanOptionalString,
} from '@/server/db/prisma-normalizer';
import { normalizeServerError, actionFailure } from '@/server/errors/normalize-error';
import { ConcurrencyConflictError } from '@/server/services/product-service';

describe('Prisma Data Normalization Layer', () => {
  it('cleans optional strings by trimming and turning empty strings into null', () => {
    expect(cleanOptionalString(undefined)).toBeUndefined();
    expect(cleanOptionalString(null)).toBeNull();
    expect(cleanOptionalString('   ')).toBeNull();
    expect(cleanOptionalString('  عسل گون  ')).toBe('عسل گون');
  });

  it('omits empty arrays on nested/join create so Prisma never receives []', () => {
    expect(toNestedCreate([])).toBeUndefined();
    expect(toNestedCreate(undefined)).toBeUndefined();
    expect(toJoinTableCreate([], 'categoryId')).toBeUndefined();

    expect(toNestedCreate([{ name: 'عسل' }])).toEqual({
      create: [{ name: 'عسل' }],
    });
    expect(toJoinTableCreate(['cat-1', 'cat-1', 'cat-2'], 'categoryId')).toEqual({
      create: [{ categoryId: 'cat-1' }, { categoryId: 'cat-2' }],
    });
  });

  it('produces deleteMany on empty arrays and deleteMany+create on non-empty arrays in update', () => {
    expect(toNestedUpdate(undefined)).toBeUndefined();
    expect(toNestedUpdate([])).toEqual({ deleteMany: {} });
    expect(toNestedUpdate([{ text: 'گام ۱' }])).toEqual({
      deleteMany: {},
      create: [{ text: 'گام ۱' }],
    });
    expect(toJoinTableUpdate([], 'categoryId')).toEqual({ deleteMany: {} });
    expect(toJoinTableUpdate(['cat-1'], 'categoryId')).toEqual({
      deleteMany: {},
      create: [{ categoryId: 'cat-1' }],
    });
  });

  it('normalizes full recipe-like create payload by omitting empty relations and cleaning nullable strings', () => {
    const normalized = normalizePrismaCreateData(
      {
        nameFa: 'شربت عسل',
        nameOriginal: '   ',
        slug: 'honey-syrup',
        country: '',
        ingredients: [],
        steps: [],
        categoryIds: [],
        galleryAssetIds: ['asset-1'],
        recommendedProductIds: [],
        undefinedField: undefined,
      },
      {
        nullableStringKeys: ['nameOriginal', 'country'],
        omitKeys: ['galleryAssetIds', 'recommendedProductIds'],
        relations: {
          ingredients: { kind: 'nested' },
          steps: { kind: 'nested' },
          categoryIds: { kind: 'join', targetKey: 'categories', foreignKey: 'categoryId' },
        },
      }
    );

    expect(normalized).toEqual({
      nameFa: 'شربت عسل',
      nameOriginal: null,
      slug: 'honey-syrup',
      country: null,
    });
    expect('ingredients' in normalized).toBe(false);
    expect('steps' in normalized).toBe(false);
    expect('categoryIds' in normalized).toBe(false);
    expect('categories' in normalized).toBe(false);
    expect('galleryAssetIds' in normalized).toBe(false);
    expect('undefinedField' in normalized).toBe(false);
  });

  it('normalizes update payload with mixed populated and empty relations', () => {
    const normalized = normalizePrismaUpdateData(
      {
        nameFa: 'عسل آویشن',
        benefits: ['تقویت ایمنی'],
        options: [],
        categoryIds: ['cat-1'],
        galleryAssetIds: [],
      },
      {
        omitKeys: ['galleryAssetIds'],
        relations: {
          benefits: {
            kind: 'nested',
            mapItem: (text: string, idx: number) => ({ text, sortOrder: idx }),
          },
          options: { kind: 'nested' },
          categoryIds: { kind: 'join', targetKey: 'categories', foreignKey: 'categoryId' },
        },
      }
    );

    expect(normalized).toEqual({
      nameFa: 'عسل آویشن',
      benefits: {
        deleteMany: {},
        create: [{ text: 'تقویت ایمنی', sortOrder: 0 }],
      },
      options: { deleteMany: {} },
      categories: {
        deleteMany: {},
        create: [{ categoryId: 'cat-1' }],
      },
    });
  });
});

describe('Unified Backend Error Normalizer', () => {
  it('normalizes ZodError with Persian message and fieldErrors', () => {
    const schema = z.object({
      nameFa: z.string().min(1, 'نام الزامی است'),
    });
    const parsed = schema.safeParse({ nameFa: '' });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const norm = normalizeServerError(parsed.error);
      expect(norm.code).toBe('VALIDATION_ERROR');
      expect(norm.status).toBe(400);
      expect(norm.message).toContain('نام الزامی است');
      expect(norm.fieldErrors?.nameFa).toEqual(['نام الزامی است']);
    }
  });

  it('sanitizes raw Prisma invocation errors into user-friendly Persian message with technicalDetails', () => {
    const rawPrismaErr = new Error(
      'Invalid `prisma.recipe.create()` invocation: Argument `ingredients`: Invalid value provided. Expected RecipeIngredientCreateNestedManyWithoutRecipeInput, provided ().'
    );
    rawPrismaErr.name = 'PrismaClientValidationError';

    const res = actionFailure(rawPrismaErr);
    expect(res.success).toBe(false);
    expect(res.errorCode).toBe('PRISMA_VALIDATION');
    expect(res.error).not.toContain('prisma.recipe.create');
    expect(res.error).toContain('ساختار داده‌های ارسالی');
    expect(res.technicalDetails).toContain('PrismaClientValidationError');
  });

  it('maps Prisma P2002 unique constraint error cleanly', () => {
    const p2002 = Object.assign(new Error('Unique constraint failed'), {
      code: 'P2002',
      meta: { target: ['slug'] },
    });
    const norm = normalizeServerError(p2002);
    expect(norm.code).toBe('UNIQUE_CONSTRAINT');
    expect(norm.status).toBe(409);
    expect(norm.message).toContain('slug');
  });

  it('preserves ConcurrencyConflictError with isConflict flag', () => {
    const err = new ConcurrencyConflictError('تداخل ویرایش همزمان');
    const res = actionFailure(err);
    expect(res.errorCode).toBe('CONFLICT');
    expect(res.isConflict).toBe(true);
    expect(res.status).toBe(409);
  });
});
