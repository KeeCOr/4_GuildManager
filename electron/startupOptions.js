const path = require('node:path')
const fs = require('node:fs')
const HIDDEN_PROFILE = /^D:\/CodexBuilds\/tasks\/(?:[^/]+\/)+profile$/i
const slash = value => value.split('\\').join('/')

function checkHiddenProfile(raw, argv) {
  const entries = argv.filter(arg => arg === '--user-data-dir' || arg.startsWith('--user-data-dir='))
  if (entries.length !== 1 || entries[0] !== '--user-data-dir=' + raw) throw new Error('--start-hidden requires exactly one --user-data-dir=<path> argument')
  const text = slash(raw)
  if (text.startsWith('//') || text.split('/').includes('..')) throw new Error('hidden --user-data-dir must not be UNC or contain traversal')
  if (!/^D:\//i.test(text)) throw new Error('hidden --user-data-dir must explicitly start with D:/')
  const resolved = path.resolve(raw)
  if (!HIDDEN_PROFILE.test(slash(resolved))) throw new Error('hidden --user-data-dir must be D:/CodexBuilds/tasks/<task>/profile')
  if (!fs.statSync(resolved).isDirectory()) throw new Error('hidden --user-data-dir must be an existing directory')
  if (slash(fs.realpathSync.native(resolved)).toLowerCase() !== slash(resolved).toLowerCase()) throw new Error('hidden --user-data-dir must not be redirected')
  return resolved
}

function readStartupOptions(commandLine, argv = process.argv) {
  const raw = commandLine.getSwitchValue('user-data-dir')
  if (commandLine.hasSwitch('user-data-dir') && !raw) throw new Error('--user-data-dir must be a nonempty absolute path')
  if (commandLine.hasSwitch('start-hidden') && !raw) throw new Error('--start-hidden requires an absolute isolated --user-data-dir')
  if (raw && !path.isAbsolute(raw)) throw new Error('--user-data-dir must be absolute')
  const hidden = commandLine.hasSwitch('start-hidden')
  return {hidden, userData: hidden ? checkHiddenProfile(raw, argv) : raw ? path.resolve(raw) : null}
}
module.exports = {readStartupOptions}
