import { test, expect } from '../src/fixtures'

test.beforeEach(async ({ app, page }) => {
  await app.navigate('Fixtures')
  await page
    .getByRole('button', { name: 'Toggle action recording bar' })
    .click()
  await page.getByRole('button', { name: 'Record', exact: true }).click()
})

test('recorded changes are only applied when applying', async ({
  app,
  page,
  universe,
}) => {
  await app.toggleWidget('1 Dimmer')
  await expect(page.getByText('Recording (1 action)')).toBeVisible()
  await universe.page.waitForTimeout(300)
  await universe.expectChannels({ 1: 0 })

  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await universe.expectChannels({ 1: 255 })
})

test('cancelling discards the recorded changes', async ({
  app,
  page,
  universe,
}) => {
  await app.toggleWidget('1 Dimmer')
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(
    page.getByRole('button', { name: 'Record', exact: true })
  ).toBeVisible()

  await universe.page.waitForTimeout(300)
  await universe.expectChannels({ 1: 0 })
})

test('pausing the recording makes real changes', async ({
  app,
  page,
  universe,
}) => {
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await app.toggleWidget('1 Dimmer')
  await universe.expectChannels({ 1: 255 })
})

test('recording the global speed', async ({ app, page }) => {
  await app.navigate('Global Controls')
  const controls = app.widget('Controls')
  const speed = app.fader('Speed', controls)

  // the recorded value is displayed, but not applied
  await app.button('Double global speed', controls).click()
  await expect(speed.locator).toHaveAttribute('aria-valuetext', '0.25s')
  await expect(page.getByText('Recording (1 action)')).toBeVisible()
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(speed.locator).toHaveAttribute('aria-valuetext', '0.50s')

  await page.getByRole('button', { name: 'Record', exact: true }).click()
  await app.button('Double global speed', controls).click()
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect(
    page.getByRole('button', { name: 'Record', exact: true })
  ).toBeVisible()
  await expect(speed.locator).toHaveAttribute('aria-valuetext', '0.25s')
})

test('saving the recorded changes to a new button', async ({
  app,
  page,
  universe,
}) => {
  await app.toggleWidget('1 Dimmer')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await app.dialog.getByLabel('Save to').selectOption('(New Button)')
  await app.button('Ok', app.dialog).click()
  // the button editor opens with the recorded actions
  const editor = app.entityEditor()
  await editor.fill('Label', 'Recorded')
  await editor.save()

  await app.navigate('Global Controls')
  await app.button('Recorded').hover()
  await page.mouse.down()
  await universe.expectChannels({ 1: 255 })
  await page.mouse.up()
})

test('saving the recorded changes to an input device button', async ({
  api,
  app,
  page,
  universe,
}) => {
  await api.send({
    type: 'add-entity',
    entity: 'inputDevices',
    entry: {
      id: 'desk',
      name: 'Desk',
      type: 'x-touch-compact',
      port: 'e2e-not-connected',
      mappings: { 'button-1': { type: 'button', id: '', label: 'Existing' } },
    },
  })

  await app.toggleWidget('1 Dimmer')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await app.dialog.getByLabel('Save to').selectOption('Input Device: Desk')
  // defaults to the first unmapped button
  await expect(
    app.dialog.getByLabel('Control').locator('option:checked')
  ).toHaveText('Encoder 1 Push')
  await app.dialog.getByLabel('Control').selectOption('Button 1: Existing')
  await app.button('Ok', app.dialog).click()

  // the mapping editor opens with the recorded actions, keeping the label
  await expect(
    app.dialog.getByRole('heading', { name: 'Button 1' })
  ).toBeVisible()
  await expect(app.dialog.getByLabel('Label')).toHaveValue('Existing')
  await app.button('Ok', app.dialog).click()
  await expect(
    page.getByRole('button', { name: 'Record', exact: true })
  ).toBeVisible()

  await api.send({
    type: 'input-device-event',
    id: 'desk',
    control: 'button-1',
    event: { type: 'button', down: true },
  })
  await universe.expectChannels({ 1: 255 })
})
