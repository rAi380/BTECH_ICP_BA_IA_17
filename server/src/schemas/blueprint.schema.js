import { z } from 'zod';
import { MODULES } from '../catalogue/modules.js';
import { resolve } from '../generator/resolve.js';

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const CURRENCY_RE = /^[A-Za-z]{3}$/;

/**
 * Converts a store name into a safe lowercase hyphenated slug
 * (also safe to use as the top-level folder name inside the generated zip).
 */
export function toSlug(name) {
  return String(name)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Builds a strict Zod schema for one module's options from catalogue metadata,
 * filling declared defaults and rejecting unknown option keys or invalid enum values.
 * Uses z.preprocess so undefined objects still trigger inner field defaults in Zod v4.
 */
function buildModuleOptionSchema(optionDefs = {}) {
  const shape = {};

  for (const [optKey, def] of Object.entries(optionDefs)) {
    if (def.type === 'boolean') {
      shape[optKey] = z.boolean().default(def.default);
    } else if (def.type === 'enum') {
      shape[optKey] = z.enum(def.values).default(def.default);
    } else {
      throw new Error(`Unsupported option type "${def.type}" for option "${optKey}".`);
    }
  }

  // Preprocess undefined -> {} so field-level defaults always populate.
  return z.preprocess((val) => (val === undefined ? {} : val), z.object(shape).strict());
}

function buildAllOptionsSchema(catalogue) {
  const shape = {};
  for (const mod of catalogue) {
    shape[mod.key] = buildModuleOptionSchema(mod.options);
  }
  return z.preprocess((val) => (val === undefined ? {} : val), z.object(shape).strict());
}

const knownModuleKeys = MODULES.map((m) => m.key);
const moduleKeyEnum = z.enum(knownModuleKeys);
const optionsSchema = buildAllOptionsSchema(MODULES);

export const blueprintSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Store name must be between 2 and 60 characters')
      .max(60, 'Store name must be between 2 and 60 characters'),
    store: z.object({
      // Allow persisted Build docs that already store name/slug; both are recomputed below.
      name: z.string().optional(),
      slug: z.string().optional(),
      currency: z
        .string()
        .trim()
        .regex(CURRENCY_RE, 'Currency must be a 3-letter code (e.g. INR, USD)')
        .transform((v) => v.toUpperCase()),
      theme: z.object({
        primary: z.string().trim().regex(HEX_COLOR_RE, 'Primary color must be a valid hex code'),
        accent: z.string().trim().regex(HEX_COLOR_RE, 'Accent color must be a valid hex code'),
      }),
      logoUrl: z.string().trim().url('logoUrl must be a valid URL').optional(),
    }),
    modules: z.array(moduleKeyEnum).min(1, 'Select at least one module'),
    options: optionsSchema,
  })
  .superRefine((data, ctx) => {
    const slug = toSlug(data.name);
    if (!slug) {
      ctx.addIssue({
        code: 'custom',
        path: ['name'],
        message: 'Store name must contain at least one letter or number for its slug',
      });
    }

    let resolved;
    try {
      ({ resolved } = resolve(data.modules, MODULES));
    } catch (err) {
      ctx.addIssue({
        code: 'custom',
        path: ['modules'],
        message: err.message,
      });
      return;
    }

    // Business rule: a runnable e-commerce store must include products (directly or via deps).
    if (!resolved.includes('products')) {
      ctx.addIssue({
        code: 'custom',
        path: ['modules'],
        message: 'A usable store requires the "products" module (selected or auto-added by dependencies).',
      });
    }
  })
  .transform((data) => {
    const slug = toSlug(data.name);
    const { resolved } = resolve(data.modules, MODULES);

    // Ensure every resolved module has an options object (at minimum {}) with defaults filled.
    const resolvedOptions = {};
    for (const key of resolved) {
      resolvedOptions[key] = data.options[key] ?? {};
    }

    return {
      name: data.name,
      store: {
        ...data.store,
        name: data.name,
        slug,
      },
      modules: data.modules,
      options: resolvedOptions,
    };
  });

export function validateBlueprint(input) {
  return blueprintSchema.parse(input);
}
