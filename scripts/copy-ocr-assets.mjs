// Copies the OCR engine files from node_modules into public/ocr so the app can read photos
// of notes offline (nothing is downloaded from the internet at run time).
// Runs automatically before `npm run dev` and `npm run build`.
import { cpSync, mkdirSync, readdirSync } from 'node:fs'

const out = 'public/ocr'
mkdirSync(out, { recursive: true })

// The web worker that runs the recogniser.
cpSync('node_modules/tesseract.js/dist/worker.min.js', `${out}/worker.min.js`)

// The recogniser engine (normal, SIMD and relaxed-SIMD builds; the library picks the best one the browser supports).
for (const file of readdirSync('node_modules/tesseract.js-core')) {
  if (/^tesseract-core(-simd|-relaxedsimd)?-lstm\.wasm\.js$/.test(file)) cpSync(`node_modules/tesseract.js-core/${file}`, `${out}/${file}`)
}

// The English language data.
cpSync('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', `${out}/eng.traineddata.gz`)
console.log('OCR assets copied to', out)
