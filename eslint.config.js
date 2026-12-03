import js from '@eslint/js'
import react from 'eslint-plugin-react'
import globals from 'globals'
export default [
  { ignores: ['dist/**'] }, js.configs.recommended,
  { files: ['**/*.{js,jsx}'], languageOptions: { globals: {...globals.browser,...globals.node}, parserOptions: {ecmaFeatures: {jsx:true}} }, plugins: {react}, rules: {'react/jsx-uses-vars':'error'} }
]
