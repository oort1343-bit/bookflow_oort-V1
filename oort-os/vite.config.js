import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// https://vite.dev/config/
// base "./" : 빌드된 .exe 안에서 file:// 로 열어도 그림/스크립트 경로가 맞게
// outDir "build-web" : dist/ 폴더는 electron-builder 가 만든 .exe 가 들어가는 자리라서 따로 둬요
export default defineConfig({
  plugins: [react()],
  base: "./",
  build: { outDir: "build-web", emptyOutDir: true },
})
