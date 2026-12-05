import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

export async function openChromium(test) {
  const profile = await mkdtemp(join(tmpdir(), 'neon-library-'))
  const browser = spawn(process.env.CHROMIUM_BIN || 'chromium', [
    '--headless', '--disable-gpu', '--disable-dev-shm-usage', '--no-first-run',
    '--remote-debugging-pipe', `--user-data-dir=${profile}`, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] })

  const requests = new Map()
  let id = 0
  let buffer = ''
  const closed = new Promise((resolve) => browser.once('close', resolve))
  function failPending(error) {
    for (const { reject } of requests.values()) reject(error)
    requests.clear()
  }
  browser.on('error', failPending)
  browser.on('exit', () => failPending(new Error('Chromium exited before responding.')))
  browser.stdio[3].on('error', failPending)
  browser.stdio[4].setEncoding('utf8')
  browser.stdio[4].on('data', (chunk) => {
    buffer += chunk
    const messages = buffer.split('\0')
    buffer = messages.pop()
    for (const message of messages) {
      const reply = JSON.parse(message)
      const pending = requests.get(reply.id)
      if (!pending) continue
      requests.delete(reply.id)
      if (reply.error) pending.reject(new Error(reply.error.message))
      else pending.resolve(reply.result)
    }
  })
  test.after(async () => {
    browser.kill()
    await closed
    await rm(profile, { recursive: true, force: true, maxRetries: 3 })
  })

  function send(method, params, sessionId) {
    return new Promise((resolve, reject) => {
      const requestId = ++id
      requests.set(requestId, { resolve, reject })
      browser.stdio[3].write(JSON.stringify({ id: requestId, method, params, sessionId }) + '\0')
    })
  }

  const { targetInfos } = await send('Target.getTargets')
  const target = targetInfos.find((item) => item.type === 'page')
  const { sessionId } = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })
  const call = (method, params) => send(method, params, sessionId)

  async function evaluate(fn, arg) {
    const result = await call('Runtime.evaluate', {
      expression: `(${fn})(${JSON.stringify(arg)})`,
      returnByValue: true,
    })
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
    return result.result.value
  }

  async function expect(description, fn, arg) {
    for (let attempt = 0; attempt < 60; attempt++) {
      if (await evaluate(fn, arg)) return
      await delay(50)
    }
    assert.fail(description)
  }

  async function click(selector) {
    const point = await evaluate((selector) => {
      const node = document.querySelector(selector)
      if (!node) return null
      node.scrollIntoView({ block: 'center', inline: 'center' })
      const rect = node.getBoundingClientRect()
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    }, selector)
    assert(point, `Missing control: ${selector}`)
    for (const type of ['mousePressed', 'mouseReleased']) {
      await call('Input.dispatchMouseEvent', { type, button: 'left', clickCount: 1, ...point })
    }
  }

  return { call, evaluate, expect, click }
}
