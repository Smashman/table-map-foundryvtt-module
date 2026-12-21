import commonjs from '@rollup/plugin-commonjs';
import typescript from '@rollup/plugin-typescript';
import copy, { Target } from 'rollup-plugin-copy';
import { defineConfig } from 'rollup';
import terser from '@rollup/plugin-terser';
import replace from '@rollup/plugin-replace';
import { cleandir } from 'rollup-plugin-cleandir';

const prod = process.env.NODE_ENV === 'production';

const copyTargets: Target[] = [
  { src: './module.json', dest: './dist' },
  { src: './css/style.css', dest: './dist', rename: () => 'table-map.css' },
];

const plugins = [
  cleandir('./dist'),
  replace({
    'process.env.NODE_ENV': prod ? "'production'" : "'development'",
    preventAssignment: true,
  }),
  commonjs(),
  typescript(),
  copy({ targets: copyTargets }),
];

if (prod) {
  plugins.push(terser());
}

export default defineConfig({
  input: 'src/module.ts',
  output: {
    file: 'dist/table-map.js',
    format: 'iife',
    sourcemap: !prod,
  },
  plugins,
});
