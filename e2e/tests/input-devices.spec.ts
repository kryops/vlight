import { Locator } from '@playwright/test'
import { InputControlEvent, InputDevice } from '@vlight/types'

import { test, expect, VLightApi } from '../src/fixtures'

const deviceId = 'desk'

async function addDevice(
  api: VLightApi,
  mappings: InputDevice['mappings'],
  type: InputDevice['type'] = 'x-touch-compact'
) {
  await api.send({
    type: 'add-entity',
    entity: 'inputDevices',
    entry: {
      id: deviceId,
      name: 'Desk',
      type,
      // never connected, events are simulated through the API
      port: 'e2e-not-connected',
      mappings,
    },
  })
}

async function sendEvent(
  api: VLightApi,
  control: string,
  event: InputControlEvent,
  id = deviceId
) {
  await api.send({ type: 'input-device-event', id, control, event })
}

test('faders control their target and optionally turn it on and off', async ({
  api,
  universe,
}) => {
  await addDevice(api, {
    'fader-1': {
      type: 'fader',
      target: { type: 'memory', ids: ['1'] },
      coupleOn: true,
    },
    'fader-2': { type: 'fader', target: { type: 'memory', ids: ['1'] } },
  })

  await sendEvent(api, 'fader-1', { type: 'fader', value: 1 })
  await universe.expectChannels({ 2: 255, 6: 255 })

  await sendEvent(api, 'fader-1', { type: 'fader', value: 0.5 })
  await universe.expectChannels({ 2: 128, 6: 128 })

  await sendEvent(api, 'fader-1', { type: 'fader', value: 0 })
  await universe.expectChannels({ 2: 0, 6: 0 })

  // not coupled: the value changes, but the memory stays off
  await sendEvent(api, 'fader-2', { type: 'fader', value: 1 })
  await universe.expectChannels({ 2: 0, 6: 0 })
})

test('encoders change their target relatively', async ({ api, universe }) => {
  await addDevice(api, {
    'encoder-1': { type: 'fader', target: { type: 'channel', channel: 20 } },
  })

  await sendEvent(api, 'encoder-1', { type: 'encoder', delta: 0.5 })
  await universe.expectChannels({ 20: 128 })

  await sendEvent(api, 'encoder-1', { type: 'encoder', delta: 1 })
  await universe.expectChannels({ 20: 255 })

  await sendEvent(api, 'encoder-1', { type: 'encoder', delta: -0.25 })
  await universe.expectChannels({ 20: 191 })
})

test('buttons execute actions or press programmable buttons', async ({
  api,
  app,
  universe,
}) => {
  await api.send({
    type: 'add-entity',
    entity: 'buttons',
    entry: {
      id: 'flash',
      label: 'Flash',
      down: [{ type: 'channels', channels: { 21: 50 }, revert: true }],
      up: [],
    },
  })
  await addDevice(api, {
    'button-1': {
      type: 'actions',
      mode: 'toggle',
      down: [{ type: 'channels', channels: { 20: 100 }, revert: true }],
      up: [],
    },
    'button-2': { type: 'button', id: 'flash' },
  })

  await sendEvent(api, 'button-1', { type: 'button', down: true })
  await sendEvent(api, 'button-1', { type: 'button', down: false })
  await universe.expectChannels({ 20: 100 })
  await sendEvent(api, 'button-1', { type: 'button', down: true })
  await sendEvent(api, 'button-1', { type: 'button', down: false })
  await universe.expectChannels({ 20: 0 })

  await app.navigate('Global Controls')
  await sendEvent(api, 'button-2', { type: 'button', down: true })
  await universe.expectChannels({ 21: 50 })
  await expect(app.button('Flash')).toHaveAttribute('aria-pressed', 'true')
  await sendEvent(api, 'button-2', { type: 'button', down: false })
  await universe.expectChannels({ 21: 0 })
})

test('creating a device and mapping a control in learn mode', async ({
  api,
  app,
  page,
  universe,
}) => {
  await app.openEntityConfig('Input Devices')
  await app.button('Add').click()
  const editor = app.entityEditor()
  await editor.fill('Name', 'My Desk')
  await editor.save()
  await expect(app.entityEntry('My Desk')).toContainText('Not connected')

  await app.entityEntry('My Desk').click()
  await expect(app.heading).toHaveText('My Desk')
  const id = page.url().split('/').at(-1)!

  await app.button('Learn').click()
  await sendEvent(api, 'fader-2', { type: 'fader', value: 1 }, id)
  await expect(
    app.dialog.getByRole('heading', { name: 'Fader 2' })
  ).toBeVisible()
  await editor.select('Target', 'DMX Channel')
  await editor.fill('DMX Channel', '20')
  await editor.save()
  await expect(app.button('Learn')).not.toHaveAttribute('aria-pressed', 'true')
  await expect(app.button('Fader 2')).toContainText('Channel 20')

  await sendEvent(api, 'fader-2', { type: 'fader', value: 0.5 }, id)
  await universe.expectChannels({ 20: 128 })

  // removing the mapping
  await app.button('Fader 2').click()
  await editor.select('Target', 'None')
  await editor.save()
  await expect(app.button('Fader 2')).not.toContainText('Channel 20')
  await sendEvent(api, 'fader-2', { type: 'fader', value: 1 }, id)
  await universe.expectChannels({ 20: 128 })
})

test('Launchpad: mapping pads with a base color', async ({
  api,
  app,
  page,
  universe,
}) => {
  await app.openEntityConfig('Input Devices')
  await app.button('Add').click()
  const editor = app.entityEditor()
  await editor.fill('Name', 'Pads')
  await editor.select('Type', 'Novation Launchpad Mini MK3')
  // the channel selects the lighting mode and is not configurable
  await expect(editor.dialog.getByLabel('MIDI Channel')).toHaveCount(0)
  await editor.save()

  await app.entityEntry('Pads').click()
  await expect(app.heading).toHaveText('Pads')
  await expect(app.button('Session')).toBeVisible()
  await expect(app.button('Stop Solo Mute')).toBeVisible()

  await app.button('Pad 11').click()
  await editor.toggle('Actions')
  await editor.check('Color')
  // the color picker opens in a separate dialog
  await editor.dialog.getByRole('button', { name: 'Change color' }).click()
  const colorDialog = page.getByRole('dialog', { name: 'Color' })
  await expect(colorDialog).toBeVisible()
  await app.button('Cancel', colorDialog).click()
  await expect(colorDialog).toBeHidden()
  await editor.save()
  await expect(
    app.button('Pad 11').locator('[data-color="rgb(0, 0, 255)"]')
  ).toBeVisible()

  // the color is kept when changing the mapping type, and can be removed
  await app.button('Pad 11').click()
  await editor.toggle('Programmable button')
  await editor.save()
  await expect(
    app.button('Pad 11').locator('[data-color="rgb(0, 0, 255)"]')
  ).toBeVisible()
  await app.button('Pad 11').click()
  await editor.check('Color')
  await editor.save()
  await expect(app.button('Pad 11').locator('[data-color]')).toHaveCount(0)

  // mapped pads work like any other button
  await addDevice(
    api,
    {
      'pad-91': {
        type: 'actions',
        color: { r: 255, g: 0, b: 0 },
        down: [{ type: 'channels', channels: { 20: 100 }, revert: true }],
        up: [],
      },
    },
    'launchpad-mini-mk3'
  )
  await sendEvent(api, 'pad-91', { type: 'button', down: true })
  await universe.expectChannels({ 20: 100 })
  await sendEvent(api, 'pad-91', { type: 'button', down: false })
  await universe.expectChannels({ 20: 0 })
})

test('X-Touch: buttons have no color', async ({ api, app }) => {
  await addDevice(api, {})
  await app.openEntityConfig('Input Devices')
  await app.entityEntry('Desk').click()
  await app.button('Button 1').click()
  const editor = app.entityEditor()
  await editor.toggle('Actions')
  await expect(
    editor.dialog.getByRole('checkbox', { name: 'Color' })
  ).toHaveCount(0)
  await editor.cancel()
})

test('Launchpad MK2: layout and top row', async ({ api, app, universe }) => {
  await addDevice(
    api,
    {
      'pad-98': {
        type: 'actions',
        down: [{ type: 'channels', channels: { 20: 100 }, revert: true }],
        up: [],
      },
    },
    'launchpad-mk2'
  )
  await app.openEntityConfig('Input Devices')
  await expect(app.entityEntry('Desk')).toContainText('Novation Launchpad MK2')
  await app.entityEntry('Desk').click()
  await expect(app.button('Mixer')).toBeVisible()
  await expect(app.button('Record Arm')).toBeVisible()

  await sendEvent(api, 'pad-98', { type: 'button', down: true })
  await universe.expectChannels({ 20: 100 })
  await sendEvent(api, 'pad-98', { type: 'button', down: false })
  await universe.expectChannels({ 20: 0 })
})

test('mappings can have a label', async ({ api, app }) => {
  await addDevice(api, {
    'button-1': { type: 'actions', down: [], up: [] },
    'fader-1': { type: 'fader', target: { type: 'channel', channel: 20 } },
  })
  await app.openEntityConfig('Input Devices')
  await app.entityEntry('Desk').click()
  const editor = app.entityEditor()

  await expect(app.button('Button 1')).toContainText('0 Actions')
  await app.button('Button 1').click()
  await editor.fill('Label', 'Blackout')
  await editor.save()
  await expect(app.button('Button 1')).toContainText('Blackout')
  await expect(app.button('Button 1')).not.toContainText('0 Actions')

  // the label is kept when changing the mapping type
  await app.button('Button 1').click()
  await editor.toggle('Programmable button')
  await editor.save()
  await expect(app.button('Button 1')).toContainText('Blackout')

  // clearing the label shows the description again
  await app.button('Button 1').click()
  await editor.fill('Label', '')
  await editor.save()
  await expect(app.button('Button 1')).toContainText('(none)')

  await app.button('Fader 1').click()
  await editor.fill('Label', 'Haze')
  await editor.save()
  await expect(app.button('Fader 1')).toContainText('Haze')
  await expect(app.button('Fader 1')).not.toContainText('Channel 20')
})

test('copying and removing multiple mappings', async ({ api, app }) => {
  await addDevice(api, {
    'button-1': {
      type: 'actions',
      label: 'Flash',
      down: [{ type: 'channels', channels: { 20: 100 }, revert: true }],
      up: [],
    },
    'fader-1': { type: 'fader', target: { type: 'channel', channel: 20 } },
  })
  await app.openEntityConfig('Input Devices')
  await app.entityEntry('Desk').click()

  await app.button('Select').click()
  await app.button('Button 1').click()
  await expect(app.button('Button 1')).toHaveAttribute('aria-pressed', 'true')
  await app.button('Copy').click()
  await app.button('Clear selection').click()

  // the mapping is only pasted to compatible controls
  await app.button('Button 2').click()
  await app.button('Button 3').click()
  await app.button('Fader 2').click()
  await app.button('Paste (2)').click()
  await expect(app.button('Button 2')).toContainText('Flash')
  await expect(app.button('Button 3')).toContainText('Flash')
  await expect(app.button('Fader 2')).not.toContainText('Flash')

  // selecting does not open the editor
  await expect(app.dialog).toHaveCount(0)

  await app.button('Button 1').click()
  await app.button('Button 2').click()
  await app.button('Fader 1').click()
  await app.button('Remove (3)').click()
  await app.confirm()
  await expect(app.button('Button 1')).not.toContainText('Flash')
  await expect(app.button('Button 2')).not.toContainText('Flash')
  await expect(app.button('Fader 1')).not.toContainText('Channel 20')
  await expect(app.button('Button 3')).toContainText('Flash')

  // leaving select mode opens the editor again
  await app.button('Select').click()
  await app.button('Button 3').click()
  await expect(
    app.dialog.getByRole('heading', { name: 'Button 3' })
  ).toBeVisible()
})

test('tap sync mappings set the speed of their target', async ({
  api,
  app,
}) => {
  await addDevice(api, {
    'button-1': { type: 'tap-sync', target: { type: 'global-speed' } },
    'button-2': {
      type: 'tap-sync',
      target: { type: 'live-chase', ids: ['1'] },
    },
  })

  const tap = async (control: string) => {
    for (let i = 0; i < 3; i++) {
      await sendEvent(api, control, { type: 'button', down: true })
      await sendEvent(api, control, { type: 'button', down: false })
      await app.page.waitForTimeout(250)
    }
  }

  // the API roundtrips delay the taps a little, especially under load
  const expectTappedSpeed = async (fader: Locator) => {
    const getSpeed = async () =>
      parseFloat((await fader.getAttribute('aria-valuetext')) ?? '')
    // the initial speeds are slower
    await expect.poll(getSpeed).toBeLessThan(0.45)
    expect(await getSpeed()).toBeGreaterThanOrEqual(0.25)
  }

  await app.navigate('Global Controls')
  const globalSpeed = app.fader('Speed', app.widget('Controls')).locator
  await expect(globalSpeed).toHaveAttribute('aria-valuetext', '0.50s')
  await tap('button-1')
  await expectTappedSpeed(globalSpeed)

  await app.navigate('Chases')
  const chaseSpeed = app.fader('Speed', app.widget('Red/Blue Chase')).locator
  await expect(chaseSpeed).toHaveAttribute('aria-valuetext', '1.00s')
  await tap('button-2')
  await expectTappedSpeed(chaseSpeed)
})

test('creating action and tap sync mappings', async ({ api, app }) => {
  await addDevice(api, {})
  await app.openEntityConfig('Input Devices')
  await app.entityEntry('Desk').click()
  const editor = app.entityEditor()

  // a new actions mapping already contains an action
  await app.button('Button 1').click()
  await editor.toggle('Actions')
  await expect(
    app.dialog.getByRole('combobox', { name: 'Action type' })
  ).toHaveCount(1)
  await editor.save()
  await expect(app.button('Button 1')).toContainText('1 Action')

  await app.button('Button 2').click()
  await editor.toggle('Tap sync')
  await editor.save()
  await expect(app.button('Button 2')).toContainText('Tap: Global Speed')

  await app.button('Button 2').click()
  await editor.select('Speed', 'Live Chase')
  await editor.toggle('Red/Blue Chase')
  await editor.save()
  await expect(app.button('Button 2')).toContainText('Tap: Red/Blue Chase')
})

test('using controls on the device selects them in select mode', async ({
  api,
  app,
}) => {
  await addDevice(api, {})
  await app.openEntityConfig('Input Devices')
  await app.entityEntry('Desk').click()

  await app.button('Select').click()
  await sendEvent(api, 'button-1', { type: 'button', down: true })
  await sendEvent(api, 'button-1', { type: 'button', down: false })
  await expect(app.button('Button 1')).toHaveAttribute('aria-pressed', 'true')

  // moving a fader only selects it once
  for (const value of [0.2, 0.4, 0.6, 0.8]) {
    await sendEvent(api, 'fader-1', { type: 'fader', value })
    await app.page.waitForTimeout(100)
  }
  await expect(app.button('Fader 1')).toHaveAttribute('aria-pressed', 'true')
  await expect(app.page.getByText('2 selected')).toBeVisible()

  await sendEvent(api, 'button-1', { type: 'button', down: true })
  await sendEvent(api, 'button-1', { type: 'button', down: false })
  await expect(app.button('Button 1')).toHaveAttribute('aria-pressed', 'false')
  await expect(app.dialog).toHaveCount(0)
})
