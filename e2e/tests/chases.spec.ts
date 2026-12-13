import { test, expect } from '../src/fixtures'
import { Locator } from '@playwright/test'

import { App } from '../src/helpers/app'

const chase = 'Red/Blue Chase'

test.beforeEach(async ({ app }) => {
  await app.navigate('Chases')
})

async function addChase(app: App, name: string) {
  await app.button('Add live chase').click()
  const editor = app.entityEditor()
  await editor.fill('Name', name)
  await editor.selectMembers('Group', /^Pars/)
  await editor.save()
  await expect(app.widget(name)).toBeVisible()
}

/** Opens the mode dialog of the given chase widget. */
async function openModeDialog(app: App, widget: Locator) {
  await app.button(/^Mode: /, widget).click()
  await expect(app.dialog).toContainText('Chase Mode')
}

/** The color list entries are drag handles that contain the remove button. */
async function removeFirstColor(app: App) {
  await app.dialog
    .getByRole('button', { name: 'Remove Color' })
    .getByRole('button', { name: 'Remove Color' })
    .first()
    .click()
}

test('creating, renaming and deleting a live chase', async ({ app }) => {
  await addChase(app, 'Chase')

  const widget = app.widget('Chase')
  await app.button('Edit name and members', widget).click()
  await app.dialog.getByRole('textbox').fill('Renamed')
  await app.button('Ok', app.dialog).click()
  await expect(app.widget('Renamed')).toBeVisible()

  await app.button('Delete', app.widget('Renamed')).click()
  await app.confirm()
  await expect(app.widget('Renamed')).toBeHidden()
})

test('long titles are truncated instead of widening the widget', async ({
  app,
}) => {
  const longName =
    'A very long live chase name that would not fit into a single line at all'
  await addChase(app, longName)

  const title = app
    .widget(longName)
    .getByRole('button', { name: longName, exact: true })
  const box = await title.boundingBox()
  expect(box!.width).toBeLessThanOrEqual(96)

  // the full title is available as tooltip
  await expect(title).toHaveAttribute('title', longName)
})

test('starting, stopping and turning off a live chase', async ({
  app,
  universe,
}) => {
  const widget = app.widget(chase)
  await app.button('Start', widget).click()
  await universe.expectChannels({ 2: 255, 6: 255 })

  // STOP only stops the chase from running, the lights stay on
  await app.button('STOP').click()
  await expect(app.button('STOP')).toHaveAttribute('aria-disabled', 'true')
  await universe.expectChannels({ 2: 255, 6: 255 })

  await app.button('OFF').click()
  await universe.expectChannels({ 2: 0, 6: 0 })

  // the title toggles the chase on and off
  await app.toggleWidget(chase)
  await universe.expectChannels({ 2: 255 })
  await app.toggleWidget(chase)
  await universe.expectChannels({ 2: 0 })
})

test('stepping manually', async ({ app, universe }) => {
  const widget = app.widget(chase)
  await app.toggleWidget(chase)
  await universe.expectChannels({ 2: 255, 6: 255 })

  // the pars switch between red and blue
  const colors = new Set<string>()
  for (let i = 0; i < 20 && colors.size < 2; i++) {
    await app.button('Step', widget).click()
    await universe.page.waitForTimeout(100)
    colors.add(`${await universe.value(3)}/${await universe.value(5)}`)
  }
  expect(colors).toEqual(new Set(['255/0', '0/255']))

  // still stopped
  await expect(app.button('Start', widget)).toBeVisible()
})

test('value fader dims the chase', async ({ app, universe }) => {
  const widget = app.widget(chase)
  await app.toggleWidget(chase)
  await universe.expectChannels({ 2: 255 })

  await app.fader('Value', widget).dragTo(0)
  await universe.expectChannels({ 2: 0, 6: 0 })
})

test('light fader controls the share of active members', async ({
  app,
  universe,
}) => {
  const widget = app.widget(chase)
  await app.toggleWidget(chase)
  await universe.expectChannels({ 2: 255, 6: 255 })

  await app.fader('Light', widget).dragTo(0)
  await app.button('Step', widget).click()
  await universe.expectChannels({ 2: 0, 6: 0 })

  // multiple discrete values, then a value range instead of a single value
  await app.button('Single value', widget).click()
  await expect(
    widget.getByRole('button', { name: 'Light', exact: true })
  ).toBeVisible()
  await app.button(/^Multiple discrete values/, widget).click()
  await expect(app.button('Value range', widget)).toBeVisible()
  await expect(widget.getByRole('group', { name: 'Light' })).toBeVisible()
})

test('speed controls', async ({ app }) => {
  const widget = app.widget(chase)
  const speed = app.fader('Speed', widget)
  await expect(speed.locator).toHaveAttribute('aria-valuetext', '1.00s')

  await app.button('Double speed', widget).click()
  await expect(speed.locator).toHaveAttribute('aria-valuetext', '0.50s')

  // Each click is relative to the server state, so we need to wait in between
  await app.button('Half speed', widget).click()
  await expect(speed.locator).toHaveAttribute('aria-valuetext', '1.00s')
  await app.button('Half speed', widget).click()
  await expect(speed.locator).toHaveAttribute('aria-valuetext', '2.00s')

  await speed.dragTo(1)
  await expect(speed.locator).not.toHaveAttribute('aria-valuetext', '2.00s')
})

test('fade time can be relative to the speed', async ({ app }) => {
  const widget = app.widget(chase)
  await app
    .button('Absolute fade time (click for relative to speed)', widget)
    .click()
  await expect(
    app.button('Fade relative to speed (click for absolute)', widget)
  ).toBeVisible()

  // 50% of the speed
  const fade = app.fader('Fade', widget)
  await fade.dragTo(0.5)
  await expect(fade.locator).toHaveAttribute('aria-valuetext', '0.50s')

  // ...which changes with the speed
  await app.button('Double speed', widget).click()
  await expect(fade.locator).toHaveAttribute('aria-valuetext', '0.25s')
})

test('live chases can use the global speed', async ({ app }) => {
  const widget = app.widget(chase)
  const speed = app.fader('Speed', widget)
  const fade = app.fader('Fade', widget)

  // relative fade time follows the global speed as well
  await app
    .button('Absolute fade time (click for relative to speed)', widget)
    .click()
  await fade.dragTo(0.5)
  await expect(fade.locator).toHaveAttribute('aria-valuetext', '0.50s')

  // the factor closest to the local speed (1s) is chosen
  await app.button('Local speed (click for global speed)', widget).click()
  await expect(speed.locator).toHaveAttribute('aria-valuetext', '×2')
  await expect(widget.getByTitle('×2 global speed: 1.00s')).toBeVisible()

  // double/half change the factor
  await app.button('Double speed', widget).click()
  await expect(speed.locator).toHaveAttribute('aria-valuetext', '×1')
  await expect(fade.locator).toHaveAttribute('aria-valuetext', '0.25s')

  await app.navigate('Global Controls')
  await app.button('Half global speed', app.widget('Controls')).click()
  await expect(
    app.fader('Speed', app.widget('Controls')).locator
  ).toHaveAttribute('aria-valuetext', '1.00s')
  await app.navigate('Chases')

  await expect(widget.getByTitle('×1 global speed: 1.00s')).toBeVisible()
  await expect(fade.locator).toHaveAttribute('aria-valuetext', '0.50s')
  await expect(app.button('Tap Sync (global speed)', widget)).toBeVisible()

  // switching back keeps the effective speed
  await app.button('Global speed (click for local speed)', widget).click()
  await expect(speed.locator).toHaveAttribute('aria-valuetext', '1.00s')
  await expect(app.button('Tap Sync', widget)).toBeVisible()
})

test('speed burst runs the chase while pressed', async ({ app, universe }) => {
  const widget = app.widget(chase)
  await app.button('Speed burst', widget).hover()
  await app.page.mouse.down()
  await universe.expectChannels({ 2: 255, 6: 255 })

  await app.page.mouse.up()
  await universe.expectChannels({ 2: 0, 6: 0 })
})

test('same-color mode applies the same color to all members', async ({
  app,
  universe,
}) => {
  const widget = app.widget(chase)
  await openModeDialog(app, widget)
  await app.button('Same color', app.dialog).click()
  await expect(app.button('Same color', app.dialog)).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await app.button('Ok', app.dialog).click()
  await expect(
    app.button(
      /The same color \(but not state\) is applied to all active members/,
      widget
    )
  ).toBeVisible()

  await app.toggleWidget(chase)
  for (let i = 0; i < 5; i++) {
    await app.button('Step', widget).click()
    await expect
      .poll(async () => {
        const [r1, b1, r2, b2] = await Promise.all(
          [3, 5, 7, 9].map(channel => universe.value(channel))
        )
        return r1 === r2 && b1 === b2 && r1 + b1 === 255
      })
      .toBe(true)
  }
})

test('sequential colors apply the next color with each step', async ({
  app,
  universe,
}) => {
  const widget = app.widget(chase)
  await openModeDialog(app, widget)
  await app.button('Same color', app.dialog).click()
  // equal distribution is only available for per-member colors
  await expect(app.button('Equal', app.dialog)).toBeHidden()
  await app.button('Sequential', app.dialog).click()
  await app.button('Ok', app.dialog).click()

  await app.toggleWidget(chase)
  await universe.expectChannels({ 2: 255 })
  let previousRed = await universe.value(3)
  for (let i = 0; i < 4; i++) {
    await app.button('Step', widget).click()
    await universe.expectChannel(
      3,
      value => value === 255 - previousRed,
      'red alternates'
    )
    previousRed = await universe.value(3)
    await universe.expectChannels({ 7: previousRed })
  }
})

test('equal color distribution applies each color once', async ({
  app,
  universe,
}) => {
  const widget = app.widget(chase)
  await openModeDialog(app, widget)
  await app.button('Equal', app.dialog).click()
  await app.button('Ok', app.dialog).click()

  await app.toggleWidget(chase)
  for (let i = 0; i < 5; i++) {
    await app.button('Step', widget).click()
    await expect
      .poll(async () => {
        const [r1, r2] = await Promise.all([3, 7].map(it => universe.value(it)))
        return r1 + r2
      })
      .toBe(255)
  }
})

test('ordered selection moves through the members', async ({
  app,
  universe,
}) => {
  const widget = app.widget(chase)
  await openModeDialog(app, widget)
  // direction options are only displayed for ordered selection
  await expect(app.button('Ping-pong', app.dialog)).toBeHidden()
  await app.button('X coord', app.dialog).click()
  await expect(app.button('Ping-pong', app.dialog)).toBeVisible()
  await app.button('Ok', app.dialog).click()
  await expect(
    app.button(/^Mode: Members ordered by X coord/, widget)
  ).toBeVisible()

  await app.fader('Light', widget).dragTo(0.5)
  await expect(app.fader('Light', widget).locator).toHaveAttribute(
    'aria-valuetext',
    '1/2'
  )

  // starting with the leftmost par, each step selects the next one
  await app.toggleWidget(chase)
  await universe.expectChannels({ 2: 255, 6: 0 })
  await app.button('Step', widget).click()
  await universe.expectChannels({ 2: 0, 6: 255 })
  await app.button('Step', widget).click()
  await universe.expectChannels({ 2: 255, 6: 0 })
})

test('fill edges fill up the members and reduce them from the other end', async ({
  app,
  universe,
}) => {
  const widget = app.widget(chase)
  await openModeDialog(app, widget)
  await app.button('X coord', app.dialog).click()
  await app.button('Fill', app.dialog).click()
  await app.button('Ok', app.dialog).click()
  await expect(
    app.button(/^Mode: Members ordered by X coord \(forward, fill\)/, widget)
  ).toBeVisible()

  await app.toggleWidget(chase)
  await universe.expectChannels({ 2: 255, 6: 0 })
  await app.button('Step', widget).click()
  await universe.expectChannels({ 2: 255, 6: 255 })
  await app.button('Step', widget).click()
  await universe.expectChannels({ 2: 0, 6: 255 })
  await app.button('Step', widget).click()
  await universe.expectChannels({ 2: 255, 6: 0 })
})

test('fill all edges ignore the light amount', async ({ app, universe }) => {
  const widget = app.widget(chase)
  await app.fader('Light', widget).dragTo(0.5)
  await openModeDialog(app, widget)
  await app.button('X coord', app.dialog).click()
  await app.button('Fill all', app.dialog).click()
  await app.button('Ok', app.dialog).click()
  await expect(
    app.button(
      /^Mode: Members ordered by X coord \(forward, fill all\)/,
      widget
    )
  ).toBeVisible()

  // fills up both pars although the light amount only selects one
  await app.toggleWidget(chase)
  await universe.expectChannels({ 2: 255, 6: 0 })
  await app.button('Step', widget).click()
  await universe.expectChannels({ 2: 255, 6: 255 })
  await app.button('Step', widget).click()
  await universe.expectChannels({ 2: 0, 6: 255 })
})

test('mirrored chases select pairs of members', async ({ app, universe }) => {
  const widget = app.widget(chase)
  await openModeDialog(app, widget)
  await app.button('X coord', app.dialog).click()
  await app.button('Mirrored', app.dialog).click()
  await app.button('Ok', app.dialog).click()
  await expect(
    app.button(
      /^Mode: Members ordered by X coord \(forward\), mirrored/,
      widget
    )
  ).toBeVisible()

  // both pars form one pair, so they are always selected together
  await app.fader('Light', widget).dragTo(0.5)
  await expect(app.fader('Light', widget).locator).toHaveAttribute(
    'aria-valuetext',
    '2/2'
  )
  await app.toggleWidget(chase)
  await universe.expectChannels({ 2: 255, 6: 255 })
  await app.button('Step', widget).click()
  await universe.expectChannels({ 2: 255, 6: 255 })
})

test('single mode turns off other single-mode chases', async ({ app }) => {
  // new chases default to single mode, the seeded one does not
  await addChase(app, 'Other')
  await app
    .button(
      'Multiple Mode: Will run in addition to other chases',
      app.widget(chase)
    )
    .click()

  await app.button('Start', app.widget(chase)).click()
  await expect(app.button('Start', app.widget(chase))).toBeHidden()
  await app.button('Start', app.widget('Other')).click()

  await expect(app.button('Start', app.widget(chase))).toBeVisible()
  await expect(app.button('Start', app.widget('Other'))).toBeHidden()
})

const mergeTitle =
  'Merge: Highest values of all controls win (click for Override)'
const overrideTitle =
  'Override: Replaces other controls on the active members (click for Swop)'
const swopTitle =
  'Swop: Replaces all other controls on all fixtures (click for Merge)'

test('override mode replaces other controls on the active members', async ({
  app,
  api,
  universe,
}) => {
  const widget = app.widget(chase)
  // green live memory on both pars, only the first par active in the chase
  await api.send({
    type: 'live-memory',
    id: '1',
    state: { on: true },
    merge: true,
  })
  await api.send({
    type: 'live-chase',
    id: '1',
    state: { order: 'xcoord', light: 0.5 },
    merge: true,
  })
  await universe.expectChannels({ 4: 255, 8: 255 })

  await app.button(mergeTitle, widget).click()
  await expect(app.button(overrideTitle, widget)).toBeVisible()

  // the active par is red or blue without green, the other one stays green
  await app.toggleWidget(chase)
  await universe.expectChannels({ 2: 255, 4: 0, 6: 255, 7: 0, 8: 255, 9: 0 })
  await expect
    .poll(async () => (await universe.value(3)) + (await universe.value(5)))
    .toBe(255)

  // the selection moves to the second par
  await app.button('Step', widget).click()
  await universe.expectChannels({ 3: 0, 4: 255, 5: 0, 8: 0 })

  // turning the chase off shows the live memory again
  await app.toggleWidget(chase)
  await universe.expectChannels({ 3: 0, 4: 255, 5: 0, 7: 0, 8: 255, 9: 0 })
})

test('swop mode replaces other controls on all fixtures', async ({
  app,
  api,
  universe,
}) => {
  const widget = app.widget(chase)
  await api.send({ type: 'fixture', id: 'dimmer', state: { on: true } })
  await api.send({
    type: 'live-memory',
    id: '1',
    state: { on: true },
    merge: true,
  })
  await universe.expectChannels({ 1: 255, 4: 255 })

  await app.button(mergeTitle, widget).click()
  await app.button(overrideTitle, widget).click()
  await expect(app.button(swopTitle, widget)).toBeVisible()

  // only the chase is visible
  await app.toggleWidget(chase)
  await universe.expectChannels({ 1: 0, 2: 255, 4: 0, 6: 255, 8: 0 })

  // the value fader only dims the chase, everything else stays black
  await app.fader('Value', widget).dragTo(0)
  await universe.expectChannels({ 1: 0, 2: 0, 4: 0, 6: 0, 8: 0 })
  await app.fader('Value', widget).dragTo(1)

  await app.toggleWidget(chase)
  await universe.expectChannels({ 1: 255, 4: 255, 8: 255 })

  // back to merge mode
  await app.button(swopTitle, widget).click()
  await expect(app.button(mergeTitle, widget)).toBeVisible()
})

test('editing the members', async ({ app, universe }) => {
  const widget = app.widget(chase)
  await app.button('Edit name and members', widget).click()
  await expect(app.dialog).toContainText(`Edit ${chase}`)
  // replace the group with a single fixture
  await app.button('Remove', app.dialog).click()
  await app.button('Fixture', app.dialog).click()
  await app.button('Par 1', app.dialog).click()
  await app.button('Ok', app.dialog).click()
  await expect(app.dialog).toBeHidden()

  // the members are applied with the next step
  await app.toggleWidget(chase)
  await app.button('Step', widget).click()
  await universe.expectChannels({ 2: 255, 6: 0 })
})

test('editing the colors', async ({ app, universe }) => {
  const widget = app.widget(chase)

  // add a color
  await app.button('Add color', widget).click()
  await app.button('Ok', app.dialog).click()
  await expect(app.button('Color 3', widget)).toBeVisible()

  // remove all but one color, then make it green
  await app.button('Color 1', widget).click()
  await removeFirstColor(app)
  await removeFirstColor(app)
  await app.fader('R', app.dialog).dragTo(0)
  await app.fader('G', app.dialog).dragTo(1)
  await app.fader('B', app.dialog).dragTo(0)
  await app.button('Ok', app.dialog).click()
  await expect(app.button('Color 2', widget)).toBeHidden()

  await app.toggleWidget(chase)
  await universe.expectChannels({ 2: 255, 3: 0, 4: 255, 5: 0 })
})

test('color drafts are applied later', async ({ app, universe }) => {
  const widget = app.widget(chase)
  await app.button('Start', widget).click()

  await app.button('Color 1', widget).click()
  await removeFirstColor(app)
  await app.button('Set as Draft', app.dialog).click()
  await expect(app.button('Draft color 1', widget)).toBeVisible()
  // the original colors are still active
  await expect(app.button('Color 2', widget)).toBeVisible()

  await app.button('Apply draft', widget).click()
  await expect(app.button('Draft color 1', widget)).toBeHidden()
  await expect(app.button('Color 2', widget)).toBeHidden()

  // only blue is left
  await universe.expectChannels({ 3: 0, 5: 255, 7: 0, 9: 255 })
})

test('compact view', async ({ app, universe }) => {
  const widget = app.widget(chase)
  await app.button('Compact view', widget).click()
  await expect(app.fader('Speed', widget).locator).toBeHidden()
  await expect(app.button('Speed burst', widget)).toBeVisible()

  await app.button('Start', widget).click()
  await universe.expectChannels({ 2: 255, 6: 255 })

  // the full view opens in a dialog, where the compact view can be turned off
  await app.button('Open full view', widget).click()
  const dialogWidget = app.dialog.getByRole('region', {
    name: chase,
    exact: true,
  })
  await expect(app.fader('Speed', dialogWidget).locator).toBeVisible()

  await app.button('Compact view', dialogWidget).click()
  await app.page.keyboard.press('Escape')
  await expect(app.dialog).toBeHidden()
  await expect(app.fader('Speed', widget).locator).toBeVisible()
})

test('movements in compact view', async ({ app, universe }) => {
  const widget = app.widget('Head Circle')
  await app.button('Compact view', widget).click()
  await expect(app.fader('Speed', widget).locator).toBeHidden()
  await expect(app.button('Return to center', widget)).toBeVisible()

  await app.button('Start', widget).click()
  const first = await universe.value(10)
  await universe.expectChannel(10, value => value !== first, 'pan changes')

  await app.button('Open full view', widget).click()
  await expect(app.fader('Speed', app.dialog).locator).toBeVisible()
  // presets are displayed by default in the dialog
  await expect(
    app.dialog.getByRole('group', { name: 'Shape presets', exact: true })
  ).toBeVisible()

  // deleting closes the dialog
  await app.button('Delete', app.dialog).click()
  await app.confirm()
  await expect(widget).toBeHidden()
})

test('movements move the moving head', async ({ app, universe }) => {
  const widget = app.widget('Head Circle')
  await app.button('Start', widget).click()

  const first = await universe.value(10)
  await universe.expectChannel(10, value => value !== first, 'pan changes')
  await universe.expectChannel(11, value => value > 0, 'tilt is set')
})

test('movements override the position of other controls', async ({
  app,
  api,
  universe,
}) => {
  await api.send({
    type: 'fixture',
    id: 'mh',
    state: { on: true, channels: { pan: 255, tilt: 255 } },
    merge: true,
  })
  await universe.expectChannels({ 10: 255, 11: 255 })

  // the circle around the center does not reach the fixture's position
  await app.button('Start', app.widget('Head Circle')).click()
  await universe.expectChannel(10, value => value < 255, 'pan is overridden')
  await universe.expectChannel(11, value => value < 255, 'tilt is overridden')

  await api.send({
    type: 'live-movement',
    id: '1',
    state: { on: false },
    merge: true,
  })
  await universe.expectChannels({ 10: 255, 11: 255 })
})

test('movements can use the global speed', async ({ app }) => {
  const widget = app.widget('Head Circle')
  const speed = app.fader('Speed', widget)
  const toggle = app.button('Global speed', widget)
  await expect(speed.locator).toHaveAttribute('aria-valuetext', '1.00s')

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(speed.locator).toHaveAttribute('aria-valuetext', '×2')

  await speed.dragTo(0)
  await expect(speed.locator).toHaveAttribute('aria-valuetext', '×128')

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(speed.locator).toHaveAttribute('aria-valuetext', '60.00s')
})

test('movements allow negative offsets and reset rotation and spread', async ({
  app,
}) => {
  const widget = app.widget('Head Circle')
  const rotation = app.fader('Rotate', widget)
  const rotationOffset = app.fader('Rot. Offset', widget)
  const spread = app.fader('Spread X', widget)

  await rotation.dragTo(1)
  await rotationOffset.dragTo(0)
  await spread.dragTo(0)
  await rotation.expectValue(180)
  await rotationOffset.expectValue(-90)
  await spread.expectValue(-255)

  await app
    .button('Reset rotation, rotation offset and spread to 0', widget)
    .click()
  await rotation.expectValue(0)
  await rotationOffset.expectValue(0)
  await spread.expectValue(0)
})

test('creating and deleting a movement', async ({ app }) => {
  await app.button('Add movement').click()
  const editor = app.entityEditor()
  await editor.fill('Name', 'Circle')
  await editor.selectMembers('Fixture', 'Moving Head')
  await editor.save()

  const widget = app.widget('Circle')
  await expect(widget).toBeVisible()
  await app.button('Delete', widget).click()
  await app.confirm()
  await expect(widget).toBeHidden()
})

test('search filters live chases and movements by name', async ({ app }) => {
  const noMatches = app.main.getByText('No matches')

  // each section displays its own hint
  await app.search('circle')
  await expect(app.widget('Head Circle')).toBeVisible()
  await expect(app.widget(chase)).toBeHidden()
  await expect(noMatches).toHaveCount(1)

  await app.search('red blue')
  await expect(app.widget(chase)).toBeVisible()
  await expect(app.widget('Head Circle')).toBeHidden()

  await app.search('nothing')
  await expect(noMatches).toHaveCount(2)
})
