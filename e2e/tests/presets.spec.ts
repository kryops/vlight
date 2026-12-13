import { Locator } from '@playwright/test'

import { test, expect } from '../src/fixtures'
import { App } from '../src/helpers/app'

/** The dialog that was opened last. */
const topDialog = (app: App) => app.page.getByRole('dialog').last()

async function savePreset(
  app: App,
  name: string,
  editor: Locator = app.dialog.first()
) {
  await app.button('Save current state as preset', editor).click()
  const prompt = topDialog(app)
  await expect(
    prompt.getByRole('heading', { name: 'Save as Preset' })
  ).toBeVisible()
  await prompt.getByLabel('Name').fill(name)
  await app.button('Ok', prompt).click()
  await expect(app.button(name, editor)).toBeVisible()
}

async function renamePreset(
  app: App,
  name: string,
  newName: string,
  editor: Locator = app.dialog.first()
) {
  await app.button('Rename or delete presets', editor).click()
  await app.button(name, editor).click()
  const prompt = topDialog(app)
  await expect(
    prompt.getByRole('heading', { name: 'Rename Preset' })
  ).toBeVisible()
  await prompt.getByLabel('Name').fill(newName)
  await app.button('Ok', prompt).click()
  await expect(app.button(newName, editor)).toBeVisible()
  await expect(app.button(name, editor)).toBeHidden()
}

async function deletePreset(
  app: App,
  name: string,
  editor: Locator = app.dialog.first()
) {
  await app
    .button(name, editor)
    .getByRole('button', { name: 'Delete preset', exact: true })
    .click()
  const confirm = topDialog(app)
  await expect(confirm).toContainText(`Really delete preset "${name}"?`)
  await app.button('Yes', confirm).click()
  await expect(app.button(name, editor)).toBeHidden()
}

test.describe('live chase color presets', () => {
  const chase = 'Red/Blue Chase'

  test.beforeEach(async ({ app }) => {
    await app.navigate('Chases')
  })

  test('applying a preset', async ({ app, universe }) => {
    const widget = app.widget(chase)
    // reduce to a single color first
    await app.button('Color 1', widget).click()
    await app.dialog
      .getByRole('button', { name: 'Remove Color' })
      .getByRole('button', { name: 'Remove Color' })
      .first()
      .click()
    await app.button('Ok', app.dialog).click()
    await expect(app.button('Color 2', widget)).toBeHidden()

    await app.button('Color 1', widget).click()
    await app.button('Red/Blue', app.dialog).click()
    await app.button('Ok', app.dialog).click()
    await expect(app.button('Color 2', widget)).toBeVisible()

    await app.toggleWidget(chase)
    await universe.expectChannels({ 2: 255 })
  })

  test('adding, renaming and deleting presets', async ({ app, secondApp }) => {
    const widget = app.widget(chase)
    await app.button('Color 1', widget).click()

    await savePreset(app, 'My Colors')
    await renamePreset(app, 'My Colors', 'Favorite Colors')

    // presets are global and available everywhere
    await secondApp.navigate('Chases')
    await secondApp.button('Color 1', secondApp.widget(chase)).click()
    await expect(
      secondApp.button('Favorite Colors', secondApp.dialog)
    ).toBeVisible()

    await deletePreset(app, 'Favorite Colors')
    await expect(
      secondApp.button('Favorite Colors', secondApp.dialog)
    ).toBeHidden()
    await expect(app.button('Red/Blue', app.dialog)).toBeVisible()
  })
})

test.describe('memory scene state presets', () => {
  test.beforeEach(async ({ app }) => {
    await app.navigate('Memories')
  })

  test('applying a preset', async ({ app, universe }) => {
    await app.button('State 1', app.widget('Green Pars')).click()
    await app.button('Red', app.dialog).click()
    await app.button('Ok', app.dialog).click()
    await expect(app.dialog).toBeHidden()

    await app.toggleWidget('Green Pars')
    await universe.expectChannels({ 3: 255, 4: 0 })
  })

  test('adding, renaming and deleting presets', async ({ app, universe }) => {
    const widget = app.widget('Green Pars')
    await app.button('State 1', widget).click()

    // saves the current (green) state
    await savePreset(app, 'Green')
    await renamePreset(app, 'Green', 'Lime')
    // leave the editing mode to apply presets again
    await app.button('Rename or delete presets', app.dialog).click()

    await app.button('Red', app.dialog).click()
    await app.button('Lime', app.dialog).click()
    await app.button('Ok', app.dialog).click()
    await app.toggleWidget('Green Pars')
    await universe.expectChannels({ 3: 0, 4: 255 })

    // presets are shared with the memory editor
    await app.button('Edit memory', app.widget('Red Pars')).click()
    await app.button('State 1', app.dialog).click()
    await expect(app.button('Lime', topDialog(app))).toBeVisible()
    await app.button('Cancel', topDialog(app)).click()
    await app.button('Cancel', app.dialog).click()

    await app.button('State 1', widget).click()
    await app.button('Rename or delete presets', app.dialog).click()
    await deletePreset(app, 'Lime')
  })
})

test.describe('movement shape presets', () => {
  const movement = 'Head Circle'
  const shapePresets = (app: App) =>
    app
      .widget(movement)
      .getByRole('group', { name: 'Shape presets', exact: true })

  test.beforeEach(async ({ app }) => {
    await app.navigate('Chases')
    await app.button('Presets', app.widget(movement)).click()
  })

  test('applying a preset keeps the center and speed', async ({ app }) => {
    const widget = app.widget(movement)
    await app.button('Wide Line', shapePresets(app)).click()

    await expect(
      widget.getByLabel('Pattern').locator('option:checked')
    ).toHaveText('Line')
    await app.fader('Scale X', widget).expectValue(200)
    await app.fader('Scale Y', widget).expectValue(0)
    await expect(
      widget.getByTitle('Center: 127 / 127', { exact: false })
    ).toBeVisible()
    await expect(app.fader('Speed', widget).locator).toHaveAttribute(
      'aria-valuetext',
      '1.00s'
    )
  })

  test('adding, renaming and deleting presets', async ({ app, secondApp }) => {
    const widget = app.widget(movement)
    await app.fader('Scale Y', widget).dragTo(0)

    await savePreset(app, 'Flat', shapePresets(app))
    await renamePreset(app, 'Flat', 'Flat Circle', shapePresets(app))
    await app.button('Rename or delete presets', shapePresets(app)).click()

    await app.button('Wide Line', shapePresets(app)).click()
    await app.fader('Scale X', widget).expectValue(200)
    await app.button('Flat Circle', shapePresets(app)).click()
    await expect(
      widget.getByLabel('Pattern').locator('option:checked')
    ).toHaveText('Circle')
    await app.fader('Scale X', widget).expectValue(100)
    await app.fader('Scale Y', widget).expectValue(0)

    // presets are global and available everywhere
    await secondApp.navigate('Chases')
    await secondApp.button('Presets', secondApp.widget(movement)).click()
    await expect(
      secondApp.button('Flat Circle', shapePresets(secondApp))
    ).toBeVisible()

    await app.button('Rename or delete presets', shapePresets(app)).click()
    await deletePreset(app, 'Flat Circle', shapePresets(app))
    await expect(
      secondApp.button('Flat Circle', shapePresets(secondApp))
    ).toBeHidden()
  })
})

test.describe('position presets', () => {
  const positionPresets = (widget: Locator) =>
    widget.getByRole('group', { name: 'Position presets', exact: true })

  test('applying a preset to a movement center', async ({ app }) => {
    await app.navigate('Chases')
    const widget = app.widget('Head Circle')
    await app.button('Presets', widget).click()
    await app.button('Stage', positionPresets(widget)).click()

    await expect(
      widget.getByTitle('Center: 200 / 50', { exact: false })
    ).toBeVisible()
  })

  test('applying a preset to a moving head', async ({ app, universe }) => {
    await app.navigate('Fixtures')
    const widget = app.widget('10 Moving Head')
    await app.toggleWidget('10 Moving Head')
    await app.button('Position presets', widget).click()
    await app.button('Stage', positionPresets(widget)).click()

    await universe.expectChannels({ 10: 200, 11: 50 })
  })

  test('presets saved in a movement are available for fixtures', async ({
    app,
    universe,
  }) => {
    await app.navigate('Chases')
    const movementWidget = app.widget('Head Circle')
    await app.button('Presets', movementWidget).click()
    // the default center is 127 / 127
    await savePreset(app, 'Center', positionPresets(movementWidget))

    await app.navigate('Fixtures')
    const fixtureWidget = app.widget('10 Moving Head')
    await app.toggleWidget('10 Moving Head')
    await app.button('Position presets', fixtureWidget).click()
    await app.button('Center', positionPresets(fixtureWidget)).click()
    await universe.expectChannels({ 10: 127, 11: 127 })

    await app
      .button('Rename or delete presets', positionPresets(fixtureWidget))
      .click()
    await deletePreset(app, 'Center', positionPresets(fixtureWidget))
  })
})
