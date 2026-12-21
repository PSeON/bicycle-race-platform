import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';
import { createRules } from '../buildTools/eslintRules.js';

export default defineConfig(
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  reactHooks.configs.flat.recommended,
  createRules({
    appFolder: import.meta.dirname,
    otherApp: 'admin',
    untyped: tseslint.configs.disableTypeChecked,
  }),
);
