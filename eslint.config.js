// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/**
 * NFR-16: "Weight arithmetic uses fixed-point decimal; floating point is not
 * permitted for quantities."
 *
 * `coding-standards.md` calls the quantity rule below "the rule that matters most
 * in this codebase". It is the last of the four layers defending NFR-16; the other
 * three are the branded wrapper type, the sealed core, and the absence of
 * `toNumber` (see ADR-1).
 *
 * A lint rule is the weakest of the four, because it can be silenced with a disable
 * comment. It exists to catch the conversions the type system cannot see — raw
 * strings being coerced before they ever become a Quantity.
 */
const QUANTITY_RULE = [
  {
    selector: "CallExpression[callee.name='parseFloat']",
    message:
      'NFR-16: parseFloat produces an IEEE-754 double. Use parse() from @weighingms/shared.',
  },
  {
    selector: "CallExpression[callee.name='parseInt']",
    message:
      'NFR-16: parseInt truncates. For quantities use parse() from @weighingms/shared; for genuine integers (indices, counts) use Number.parseInt and add an eslint-disable with a reason.',
  },
  {
    selector: "CallExpression[callee.name='Number']",
    message:
      'NFR-16: Number() produces an IEEE-754 double. Use parse() from @weighingms/shared.',
  },
  {
    selector: "UnaryExpression[operator='+'][argument.type!='Literal']",
    message:
      'NFR-16: unary + coerces to an IEEE-754 double. Use parse() from @weighingms/shared.',
  },
  {
    // ADR-1 removes toNumber from the Quantity surface, so this cannot fire on a
    // Quantity. It guards the remaining exposure: a raw Decimal inside the sealed
    // core, where the method does exist.
    selector: "MemberExpression[property.name='toNumber']",
    message:
      'NFR-16: toNumber() converts a decimal to an IEEE-754 double. See ADR-1 — this is the escape hatch the wrapper exists to remove.',
  },
];

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/coverage/**',
      // Framework-supplied tooling, not product code. Linting it would hold the
      // specs.md install to this project's standards, which is not our call.
      '.specsmd/**',
      'memory-bank/**',
      'docs/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        // Test files are excluded from the build tsconfig but are still typechecked
        // via tsconfig.test.json — I-6's @ts-expect-error assertions only prove
        // anything if a compiler reads them. Point the project service at both.
        project: [
          './packages/*/tsconfig.json',
          './packages/*/tsconfig.test.json',
          // The end-to-end harness, which is typed like product code.
          './tsconfig.e2e.json',
        ],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'no-restricted-syntax': ['error', ...QUANTITY_RULE],
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/explicit-module-boundary-types': 'error',
      eqeqeq: ['error', 'always'],
    },
  },
  {
    // The sealed core is the one place the raw Decimal type is named, so it is also
    // the one place these selectors would fire on legitimate code. Narrowed rather
    // than disabled: toNumber stays banned even here, because nothing in the core
    // has any business producing a float.
    files: ['packages/shared/src/internal/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...QUANTITY_RULE.filter((r) => r.selector.includes('toNumber')),
      ],
    },
  },
  {
    files: ['**/*.test.ts'],
    rules: {
      // Tests must be able to construct the very floats the product forbids, in
      // order to prove they are rejected.
      'no-restricted-syntax': 'off',
    },
  },
  {
    // Build tooling sits outside the typed projects by design — a vite config is
    // not product code and should not be held to the project's type graph.
    // `scripts/` holds evidence-rendering tooling, which produces documentation
    // images and ships nothing. The E2E harness is NOT here: it asserts
    // requirement thresholds, so it is typed like product code via
    // `tsconfig.e2e.json`.
    files: [
      'eslint.config.js',
      'scripts/**',
      '**/vitest.config.ts',
      '**/vite.config.ts',
    ],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: {
      ...tseslint.configs.disableTypeChecked.languageOptions,
      // These run under Node directly, so the Node and web-standard globals are
      // real. The product packages get theirs from their tsconfig `types`, which
      // this group deliberately opts out of, so they are listed explicitly here.
      globals: {
        process: 'readonly',
        console: 'readonly',
        fetch: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        URL: 'readonly',
      },
    },
  },
);
