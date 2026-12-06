import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

test('a repeat dispatch costs condition on the same day only', async () => {
  const source = await readFile(new URL('../src/utils/contractRotation.ts', import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } })
  const { getRepeatDispatchDrain } = await import(`data:text/javascript;base64,${Buffer.from(compiled.outputText).toString('base64')}`)
  assert.equal(getRepeatDispatchDrain({}, 4), 0)
  assert.equal(getRepeatDispatchDrain({ lastContractDay: 4 }, 4), 8)
  assert.equal(getRepeatDispatchDrain({ lastContractDay: 4 }, 5), 0)
})
