import js from '@eslint/js'
import globals from 'globals'
import ts from 'typescript-eslint'
import hooks from 'eslint-plugin-react-hooks'
import sort from 'eslint-plugin-simple-import-sort'

export default ts.config(js.configs.recommended,ts.configs.recommended, {
 files:['src/**/*.{ts,tsx}'],
 languageOptions:{globals:globals.browser},
 plugins:{'react-hooks':hooks,'simple-import-sort':sort},
 rules:{...hooks.configs.recommended.rules,'simple-import-sort/imports':'error','simple-import-sort/exports':'error'}
})
