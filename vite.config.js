import { defineConfig } from 'vite'
// Purane Android phones / in-app browsers ke liye modern syntax ko neeche transpile karo.
export default defineConfig({ build: { target: ['es2019', 'chrome70', 'safari12'] } })
