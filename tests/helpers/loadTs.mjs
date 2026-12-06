import { readFile } from 'node:fs/promises'
import ts from 'typescript'

// Transpiles a TS module and its relative runtime imports into data: URLs so node:test can import real source.
async function toDataUrl(url) {
  const source = await readFile(url, 'utf8')
  let output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText
  const specifiers = [...new Set([...output.matchAll(/from\s+['"](\.{1,2}\/[^'"]+)['"]/g)].map(m => m[1]))]
  for (const spec of specifiers) {
    const depUrl = new URL(spec.endsWith('.ts') ? spec : `${spec}.ts`, url)
    output = output.split(`'${spec}'`).join(`'${await toDataUrl(depUrl)}'`)
  }
  return `data:text/javascript;base64,${Buffer.from(output).toString('base64')}`
}

export async function importTs(relativePath, base) {
  return import(await toDataUrl(new URL(relativePath, base)))
}
