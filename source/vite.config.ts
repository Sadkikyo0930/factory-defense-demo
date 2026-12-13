import { defineConfig } from 'vite';
import {existsSync} from 'node:fs';
export default defineConfig({base:'./',define:{__COMPACT__:JSON.stringify(existsSync('public/compact/v10/monsters-atlas.webp'))},build:{target:'chrome109'}});
