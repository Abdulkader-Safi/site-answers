import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'

const unused = { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }

const config = [
  ...nextVitals,
  ...nextTypescript,
  { rules: { '@typescript-eslint/no-unused-vars': ['error', unused] } },
  { ignores: ['**/.next/', 'public/', '.claude/', 'src/payload-types.ts', 'src/migrations/', 'src/app/(payload)/'] },
]

export default config
