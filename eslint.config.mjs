import tseslint from 'typescript-eslint';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

const eslintConfig = [
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.tanstack/**',
      '**/routeTree.gen.ts',
      // vendored third-party scripts
      'apps/frontend/public/**',
    ],
  },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}'],
    plugins: {
      react,
      'react-hooks': reactHooks,
    },
    languageOptions: {
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    settings: {
      react: {
        version: 'detect',
      },
    },
    rules: {
      ...react.configs.recommended.rules,
      // the hook rules the code follows, the React Compiler rules of
      // eslint-plugin-react-hooks 7 are not adopted
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'react/no-unknown-property': 'off',
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      'react/jsx-no-target-blank': 'off',
      'react/no-unescaped-entities': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      'react/display-name': 'off',
      '@typescript-eslint/ban-ts-comment': 'off',
      '@typescript-eslint/no-empty-object-type': 'off',
      '@typescript-eslint/prefer-as-const': 'off',
      '@typescript-eslint/no-non-null-asserted-optional-chain': 'off',
      '@typescript-eslint/no-unused-expressions': 'warn',
      // the server code and the config files load some modules with require()
      '@typescript-eslint/no-require-imports': 'off',
      // the UI is shadcn/ui on Base UI, these libraries are not used anymore
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@radix-ui/*'],
              message:
                'Use the Base UI components in apps/frontend/src/components/ui (shadcn/ui on @base-ui/react), never Radix.',
            },
          ],
          paths: [
            {
              name: '@mantine/core',
              message:
                'Use the components in apps/frontend/src/components/ui instead.',
            },
            {
              name: '@mantine/dates',
              message:
                'Use Calendar from apps/frontend/src/components/ui/calendar or DatePicker instead.',
            },
            {
              name: 'react-tooltip',
              message:
                'Use WithTooltip or Tooltip from apps/frontend/src/components/ui/tooltip instead.',
            },
            {
              name: 'vaul',
              message:
                'Use Dialog from apps/frontend/src/components/ui/dialog or the BottomSheet component instead.',
            },
            {
              name: 'cmdk',
              message:
                'Use Select or DropdownMenu from apps/frontend/src/components/ui instead.',
            },
          ],
        },
      ],
    },
  },
];

export default eslintConfig;
