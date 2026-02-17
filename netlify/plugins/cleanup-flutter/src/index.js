import fs from 'node:fs'
import path from 'node:path'

const flutterDir = path.join(process.env['HOME'] || '', 'flutter')

export const onPreBuild = async function () {
  if (!flutterDir || flutterDir === path.sep) {
    return
  }

  try {
    fs.rmSync(flutterDir, { recursive: true, force: true })
    console.log('🧹 Cleaned existing Flutter directory')
  } catch (error) {
    console.log('⚠️ Unable to clean Flutter directory:', error?.message || error)
  }
}
