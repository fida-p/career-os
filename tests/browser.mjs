// Invoked only by tests/concurrency.mjs against its own short-lived database.
// Stub Auth token issuance. All reads and writes use real PostgREST and RLS.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { build, preview } from 'vite'
import axe from 'axe-core'

export async function runBrowser({ url, userId, owner, other, outDir, restoreArchive }) {
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/)
  await build({
    build: { outDir, emptyOutDir: false },
    envDir: false,
    define: {
      'import.meta.env.VITE_SUPABASE_URL': '"https://synthetic-local-test.supabase.co"',
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"sb_publishable_disposable"',
    },
  })
  const policy = readFileSync(outDir + '/_headers', 'utf8').split('\n').slice(1).filter(Boolean)
  const headers = Object.fromEntries(policy.map(line => {
    const split = line.indexOf(':')
    return [line.slice(0, split).trim(), line.slice(split + 1).trim()]
  }))
  const server = await preview({
    envDir: false, build: { outDir }, preview: { host: '127.0.0.1', port: 5173, headers },
  })
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' })
  const page = await browser.newPage({ viewport: { width: 360, height: 780 } })
  page.setDefaultTimeout(6000)
  const failures = []
  page.on('console', message => {
    if (/violates.*Content Security Policy/i.test(message.text())) failures.push('Content Security Policy violation')
  })
  page.on('pageerror', e => failures.push(e.message))
  let loseResponse = false
  const imports = []
  const read = async table => {
    const response = await fetch(url + '/' + table, { headers: { Authorization: 'Bearer ' + owner } })
    assert.equal(response.status, 200)
    return response.json()
  }
  await page.route('**/*', async route => {
    const request = route.request()
    const { origin, pathname, search } = new URL(request.url())
    if (origin === server.resolvedUrls.local[0].slice(0,-1)) return route.continue()
    if (origin !== 'https://synthetic-local-test.supabase.co') return route.abort()
    const headers = { 'access-control-allow-origin': '*' }
    if (pathname === '/auth/v1/token') {
      const email = request.postDataJSON().email
      const access_token = email === 'owner@example.invalid' ? owner : other
      const { sub } = JSON.parse(Buffer.from(access_token.split('.')[1], 'base64url'))
      return route.fulfill({ headers, json: {
        access_token, refresh_token: 'synthetic', expires_in: 3600, token_type: 'bearer',
        user: { id: sub, email, aud: 'authenticated', role: 'authenticated' },
      } })
    }
    if (pathname === '/auth/v1/logout') return route.fulfill({ status: 204, headers })
    if (!pathname.startsWith('/rest/v1/')) return route.abort()
    const response = await route.fetch({ url: url + pathname.slice(8) + search, maxRedirects: 0 })
    if (pathname === '/rest/v1/rpc/import_roadmap') {
      imports.push(request.postDataJSON().p_document)
      if (loseResponse && response.ok()) {
        loseResponse = false
        return route.abort()
      }
    }
    return route.fulfill({ response, headers: { ...response.headers(), ...headers } })
  })
  const button = name => page.getByRole('button', { name, exact: true })
  const label = name => page.getByLabel(name, { exact: true })
  const visible = async text => page.getByText(text).first().waitFor()
  const audit = async screen => {
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, screen + ' overflow')
    await page.evaluate(axe.source)
    const errors = await page.evaluate(async () => (await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa'] },
    })).violations.map(v => [v.id, v.nodes.map(n => n.target)]))
    assert.deepEqual(errors, [], screen + ' accessibility ' + JSON.stringify(errors))
  }
  async function login(email) {
    await label('Email address').fill(email)
    await page.locator('#owner-password').fill('test-only')
    await button('Sign in').click()
  }
  try {
    const base = server.resolvedUrls.local[0]
    if (restoreArchive) {
      await page.goto(base + '#settings')
      await login('owner@example.invalid')
      assert.equal(await page.locator('#profile-zone').inputValue(), '')
      await label('Backup file').setInputFiles({
        name: 'synthetic.backup', mimeType: 'application/json', buffer: Buffer.from(restoreArchive),
      })
      await button('Validate backup').click()
      await visible(/Signature verified/)
      assert.ok(await button('Restore backup').isDisabled())
      await page.getByLabel(/transfer ownership/).check()
      await button('Restore backup').click()
      await visible(/Workspace restored/)
      assert.equal(await button('Save profile').count(), 0)
      await button('Reload workspace').click()
      assert.equal(await page.locator('#profile-zone').inputValue(), 'UTC')
      assert.deepEqual(failures, [])
      console.log('Browser confirmed recovery, retired blank editors and reloaded the restored profile')
      return
    }
    await page.goto(base + '#plan/roadmaps')
    await login('other@example.invalid')
    await visible('Access not authorized')
    await button('Sign out').click()
    await login('owner@example.invalid')
    assert.equal((await read('profiles'))[0].user_id, userId)
    await button('Import JSON').focus()
    await page.keyboard.press('Enter')
    const source = readFileSync(new URL('../examples/roadmap-import-v1.example.json', import.meta.url), 'utf8')
    await label('Roadmap JSON').fill(source.replace('topic-application', 'topic-basics'))
    await button('Preview').click()
    await visible(/Duplicate curriculum key/)
    await label('Roadmap JSON').fill(source)
    await button('Preview').click()
    await visible(/Explain a concept/)
    assert.equal(imports.length, 0)
    await audit('Import preview')
    await page.getByRole('checkbox').check()
    loseResponse = true
    await button('Confirm import').click()
    await visible(/unconfirmed/i)
    await button('Confirm import').click()
    await visible(/Already imported/i)
    assert.equal(imports.length, 2)
    assert.deepEqual(imports[0], imports[1])
    await page.reload()
    await visible(/Sample learning curriculum/)
    assert.equal((await read('roadmap_versions')).length, 1)
    assert.deepEqual(await read('roadmap_enrollments'), [])
    await audit('Roadmap library')
    console.log('Browser owner gate, import preview, lost response retry and refresh passed')
    await button('View version 1').click()
    await button('Activate').click()
    await button('Confirm change').click()
    await visible(/Status saved · active/)
    await button('View version 1').click()
    await button('Draft next version').click()
    const next = JSON.parse(await label('Roadmap JSON').inputValue())
    next.stages[0].phases[0].modules[0].topics[0].objectives[0].rubric = 'Revised criterion'
    await label('Roadmap JSON').fill(JSON.stringify(next))
    await button('Preview').click()
    await page.getByLabel(/Compare with/).selectOption({ index: 1 })
    await visible(/Changed criteria/)
    await button('Back to library').click()

    const go = async path => page.goto(base + '#' + path)
    await go('settings')
    await page.locator('#profile-zone').fill('UTC')
    await button('Save profile').click()
    await visible('Profile saved.')
    await button('New plan').click()
    await button('1 hour daily').click()
    assert.equal(await label('Weekly study limit (minutes)').inputValue(), '420')
    for (let i = 0; i < 7; i++) assert.equal(await page.locator('#minutes-' + i).inputValue(), '60')
    await label('Weekly study limit (minutes)').fill('240')
    await button('Save capacity plan').click()
    await visible('Capacity plan saved.')
    await audit('Settings')
    const topic = (await read('roadmap_topics')).find(t => t.title === 'Basic concepts')
    await go('plan/new')
    await label('Task title').fill('Practice task')
    await page.getByText('Task type, roadmap, deadline and more').click()
    await page.getByRole('combobox', { name: 'Roadmap topic' }).selectOption({ label: 'Apply concepts · Blocked' })
    await visible(/Blocked until/)
    assert.ok(await button('Save task').isDisabled())
    await page.getByRole('combobox', { name: 'Roadmap topic' }).selectOption(topic.id)
    await label('Estimated minutes').fill('61')
    await visible(/Daily limit exceeded/)
    await label('Estimated minutes').fill('30')
    await audit('Plan a task')
    await button('Save task').click()
    await visible(/Task scheduled/)
    await button('Week').click()
    await audit('Weekly plan')
    const started = performance.now()
    await go('today')
    await visible('Practice task')
    console.log('Warm local Today navigation in', Math.round(performance.now() - started), 'ms')
    // Reduce availability after scheduling using the real disposable RPC.
    // Today must recommend reviewing the plan, not undo the task or block actual logging.
    const savedTasks = await read('study_tasks')
    const capacityPlan = (await read('study_capacity_plans'))[0]
    async function correctWeeklyCapacity(minutes) {
      const response = await fetch(url + '/rpc/save_study_capacity_plan', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + owner, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_effective_from: capacityPlan.effective_from,
          p_weekly_capacity_minutes: minutes, p_daily_minutes: [60,60,60,60,60,60,60],
          p_correct_existing: true }),
      })
      assert.equal(response.status, 200)
    }
    await correctWeeklyCapacity(15)
    await page.reload()
    await page.getByRole('heading', { name: 'Review your study plan' }).waitFor()
    await visible('15 min over the weekly limit')
    assert.equal(await page.locator('.next-action').getByRole('link', { name: 'Review plan' }).count(), 1)
    assert.equal(await page.locator('.next-action').getByRole('button', { name: 'Log session' }).count(), 0)
    assert.equal(await button('Log session').count(), 1)
    assert.deepEqual(await read('study_tasks'), savedTasks)
    await audit('Today capacity conflict')
    await correctWeeklyCapacity(240)
    await page.reload()
    await page.locator('.next-action').getByRole('heading', { name: 'Practice task' }).waitFor()
    assert.deepEqual(await read('study_tasks'), savedTasks)
    await button('+ Add task').click()
    await label('Task title').fill('Cancelled draft')
    await button('15 minutes').click()
    assert.equal(await label('Estimated minutes').inputValue(), '15')
    await audit('Quick task')
    await page.keyboard.press('Escape')
    assert.ok(await button('+ Add task').evaluate(el => document.activeElement === el))
    assert.equal((await read('study_tasks')).length, 1)
    await button('Log study').click()
    await button('Practice').click()
    assert.equal(await label('Source or resource URL').inputValue(), 'Practice')
    await button('Cancel').click()
    await button('Log session').first().click()
    async function log(minutes) {
      assert.equal(await label('Actual minutes').inputValue(), '')
      await label('Actual minutes').fill(minutes)
      await page.getByRole('combobox', { name: 'Assistance' }).selectOption('independent')
      await label('Source or resource URL').fill('Synthetic exercise')
      await label('Outcome').fill('Completed exercise')
      await page.getByText(/^Notes, evidence/).click()
      await label('Notes').fill('Synthetic notes')
      await label('Evidence').fill('Passing test')
      await page.getByLabel(/Complete this task/).check()
      await audit('Session')
      await button('Save session').click()
      await visible('Session saved.')
    }
    await log('20')
    await go('learn/topic/' + topic.id)
    await page.getByRole('textbox', { name: 'Draft notes' }).fill('Remember this detail')
    await button('Save draft').click()
    await visible('Draft saved.')
    await page.reload()
    assert.equal(await page.getByRole('textbox', { name: 'Draft notes' }).inputValue(), 'Remember this detail')
    await go('today')
    await visible('0h 30m')
    await visible('0h 20m')
    await audit('Today mobile')
    const notes = page.getByRole('region', { name: 'Field notes' })
    await notes.locator('.note-options button').first().click()
    await notes.getByRole('status').getByText('Try it').waitFor()
    await audit('Tech note answer')
    await notes.getByRole('button', { name: 'Next note' }).click()
    assert.equal(await notes.locator('.note-feedback').count(), 0)
    await notes.getByRole('button', { name: 'Study tips' }).click()
    await notes.getByText('Check yourself').waitFor()
    await notes.getByRole('button', { name: 'Tech notes' }).click()
    const chart = page.getByRole('group', { name: 'Select a day to see study time' })
    const day = chart.getByRole('button', { pressed: false }).first()
    const dayName = (await day.innerText()).slice(0, 3)
    await day.click()
    assert.ok((await page.locator('.day-detail').innerText()).startsWith(dayName))
    await button('Quick guide').click()
    await audit('Quick guide')
    await page.keyboard.press('Escape')
    assert.ok(await button('Quick guide').evaluate(el => el === document.activeElement))
    await button('Quick guide').click()
    await page.getByRole('dialog').getByRole('link', { name: 'Log independent study' }).click()
    await visible('Log a study session')
    assert.equal(await page.getByLabel(/Complete this task/).count(), 0)
    await go('today')
    await visible('0h 20m')
    if (process.env.CAREEROS_TEST_CAPTURES) await page.screenshot({path: process.env.CAREEROS_TEST_CAPTURES + '/mobile.png'})
    await page.setViewportSize({ width: 1280, height: 880 })
    await page.getByRole('combobox', { name: 'Appearance' }).selectOption('dark')
    await audit('Today dark')
    if (process.env.CAREEROS_TEST_CAPTURES) await page.screenshot({path: process.env.CAREEROS_TEST_CAPTURES + '/desktop.png'})
    await page.getByRole('link', { name: /Review now/ }).click()
    await page.getByRole('combobox', { name: 'Recall' }).selectOption('strong')
    await button('Record review').click()
    await visible('Review recorded.')
    assert.equal((await read('review_items'))[0].step, 1)
    await audit('Review')
    console.log('Lifecycle, comparison, capacity, planning, notes, session, Today and review passed')
    await page.setViewportSize({ width: 360, height: 780 })
    await go('learn/courses/providers')
    await button('Add provider').click()
    await page.locator('[name=title]').fill('Local provider')
    await page.locator('[name=resource_type]').fill('Workshop')
    await button('Save').click()
    await visible('Local provider')
    await go('learn/courses')
    await button('Add course or programme').click()
    await page.locator('[name=title]').fill('Synthetic course')
    await button('Save').click()
    await button('Create enrollment').click()
    await audit('Enrollment mobile')
    await button('Save').click()
    await button('Add activity').click()
    await page.locator('[name=title]').fill('Workshop lesson')
    await page.getByText(/Map to Sample/).click()
    await label('Apply concepts').check()
    await button('Save').click()
    await button('Edit enrollment').click()
    await page.locator('select[name=status]').selectOption('in progress')
    await page.locator('[name=structure_known]').check()
    await button('Save').click()
    await visible(/0 of 1 required/)
    const coursePath = new URL(page.url()).hash.slice(1)
    await page.getByRole('link', { name: 'Schedule activity' }).click()
    await button('Save task').click()
    await visible(/Task scheduled/)
    const lesson = (await read('study_tasks')).find(t => t.activity_id)
    await go('learn/task/' + lesson.id)
    await log('12')
    await go(coursePath)
    await visible(/1 of 1 required/)
    await audit('Course progress')
    assert.equal((await read('course_completions')).length, 1)
    assert.equal((await read('review_items')).length, 2)
    await go('today')
    await visible('1h 0m')
    await visible('0h 32m')
    console.log('Course planning, completion, progress and review passed')
    await go('learn/courses/subscriptions')
    await button('Add subscription').click()
    await page.locator('[name=title]').fill('Synthetic subscription')
    await button('Save').click()
    await visible(/Coverage unverified/)
    await go('learn/courses/opportunities')
    await button('Add opportunity').click()
    await page.locator('[name=title]').fill('Expired workshop')
    await page.locator('[name=url]').fill('https://example.invalid/')
    await page.locator('[name=deadline]').fill('2001-01-01')
    await button('Save').click()
    await visible(/expired · Deadline/)
    await go('today')
    await button('+ Add task').click()
    await label('Task title').fill('Practice tomorrow')
    await button('Tomorrow').click()
    await button('15 minutes').click()
    await button('Save task').click()
    await visible(/Task scheduled · Practice tomorrow/)
    const quickTask = (await read('study_tasks')).find(t => t.title === 'Practice tomorrow')
    assert.equal(quickTask.estimated_minutes, 15)
    await button('Log study').click()
    await button('15 minutes').click()
    await page.getByRole('combobox', { name: 'Assistance' }).selectOption('independent')
    await button('Book').click()
    await label('Outcome').fill('Independent reading')
    await button('Save session').click()
    await visible('Independent reading')
    const reading = (await read('study_sessions')).filter(s => s.outcome === 'Independent reading')
    assert.equal(reading.length, 1)
    assert.equal(reading[0].task_id, null)
    assert.equal(reading[0].source, 'Book')
    assert.equal(reading[0].minutes, 15)
    console.log('Today task and independent session saved through both dialogs')
    await go('settings')
    const download = page.waitForEvent('download')
    await button('Download backup').click()
    const file = await download
    await label('Backup file').setInputFiles(await file.path())
    await button('Validate backup').click()
    await visible(/Signature verified/)
    assert.ok(JSON.parse(readFileSync(await file.path(), 'utf8')).payload.tables['public.study_sessions'].length)
    console.log('Signed export and validation passed')
    assert.deepEqual(failures, [])
  } catch (error) {
    console.error((await page.locator('body').innerText()).slice(0, 1500), failures)
    throw error
  } finally {
    await browser.close()
    await server.close()
  }
}
