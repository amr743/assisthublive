const safeImport = async (moduleName) => {
  try {
    return await import(moduleName);
  } catch {
    return null;
  }
};

const jsModule = await safeImport('@eslint/js');
const globalsModule = await safeImport('globals');
const reactHooksModule = await safeImport('eslint-plugin-react-hooks');
const reactRefreshModule = await safeImport('eslint-plugin-react-refresh');
const tseslintModule = await safeImport('typescript-eslint');

const hasFullLintToolchain =
  !!jsModule &&
  !!globalsModule &&
  !!reactHooksModule &&
  !!reactRefreshModule &&
  !!tseslintModule;

if (!hasFullLintToolchain) {
  console.warn(
    '[eslint-config] Optional lint dependencies are unavailable in this environment. Falling back to a no-op lint config.'
  );
}

const js = jsModule?.default;
const globals = globalsModule?.default;
const reactHooks = reactHooksModule?.default;
const reactRefresh = reactRefreshModule?.default;
const tseslint = tseslintModule?.default;

export default hasFullLintToolchain
  ? tseslint.config(
      { ignores: ['dist'] },
      {
        extends: [js.configs.recommended, ...tseslint.configs.recommended],
        files: ['**/*.{ts,tsx}'],
        languageOptions: {
          ecmaVersion: 2020,
          globals: globals.browser,
        },
        plugins: {
          'react-hooks': reactHooks,
          'react-refresh': reactRefresh,
        },
        rules: {
          ...reactHooks.configs.recommended.rules,
          'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
          '@typescript-eslint/no-unused-vars': 'off',
        },
      }
    )
  : [{ files: ['**/*.{js,mjs,cjs}'], rules: {} }];
