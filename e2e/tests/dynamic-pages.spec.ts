import { test, expect } from '../src/fixtures'

test('dynamic pages display the configured widgets', async ({
  app,
  universe,
}) => {
  await app.navigate('Show')
  await expect(
    app.main.getByRole('heading', { name: 'Controls' })
  ).toBeVisible()
  await expect(app.widget('DMX Master')).toBeVisible()
  await expect(app.widget('Red Pars')).toBeVisible()

  await app.toggleWidget('Red Pars')
  await universe.expectChannels({ 2: 255 })
})

test('creating a dynamic page adds it to the navigation', async ({ app }) => {
  await app.openEntityConfig('Dynamic Pages')
  await app.button('Add').click()
  const editor = app.entityEditor()
  await editor.fill('Headline', 'Stage')
  await editor.select('Widget type', 'Fixture Group')
  await editor.save()

  await app.navigate('Stage')
  await expect(app.heading).toHaveText('Stage')
  await expect(app.widget('Pars')).toBeVisible()
})

test('editing a dynamic page from the page', async ({ app }) => {
  await app.navigate('Show')
  await app.button('Edit').click()
  await app.main
    .getByRole('textbox', { name: 'Headline', exact: true })
    .first()
    .fill('Concert')
  // the first one is in the header, next to "Cancel"
  await app.button('Save').first().click()

  await expect(app.heading).toHaveText('Concert')
  await expect(
    app.navigation.getByRole('link', { name: 'Concert', exact: true })
  ).toBeVisible()
})

test('combined widgets control multiple entities together', async ({
  app,
  universe,
}) => {
  await app.navigate('Show')

  await app.toggleWidget('All Groups')
  await universe.expectChannels({ 2: 255, 6: 255 })
  await app.toggleWidget('All Groups')

  await app.toggleWidget('All Memories')
  await universe.expectChannels({ 2: 255, 3: 255, 6: 255, 7: 255 })
})

test('fixture widgets display all fixtures of a fixture list', async ({
  app,
}) => {
  await app.openEntityConfig('Dynamic Pages')
  await app.button('Add').click()
  const editor = app.entityEditor()
  await editor.fill('Headline', 'Stage')
  await editor.select('Widget type', 'Fixture')
  // deselect the default fixture
  await editor.selectMembers('Fixture', 'Dimmer')
  await editor.selectMembers('Type', 'RGB Par [2]')
  await editor.save()

  await app.navigate('Stage')
  await expect(app.widget('2 Par 1')).toBeVisible()
  await expect(app.widget('6 Par 2')).toBeVisible()
  await expect(app.widget('1 Dimmer')).toBeHidden()
})

test('fixture widgets can be combined into one widget', async ({
  app,
  universe,
}) => {
  await app.openEntityConfig('Dynamic Pages')
  await app.button('Add').click()
  const editor = app.entityEditor()
  await editor.fill('Headline', 'Stage')
  await editor.select('Widget type', 'Fixture')
  await editor.selectMembers('Type', 'RGB Par [2]')
  await editor.check('Combine into one widget')
  await expect(
    editor.dialog.getByLabel('Title', { exact: true })
  ).toHaveAttribute('placeholder', '3 Fixtures')
  await editor.fill('Title', 'Front')
  await editor.save()

  await app.navigate('Stage')
  await expect(app.widget('2 Par 1')).toBeHidden()
  await app.toggleWidget('Front')
  await universe.expectChannels({ 1: 255, 2: 255, 6: 255 })
})

test('live entities can be combined into a compact list', async ({
  app,
  universe,
}) => {
  await app.openEntityConfig('Dynamic Pages')
  await app.button('Add').click()
  const editor = app.entityEditor()
  await editor.fill('Headline', 'Stage')
  await editor.select('Widget type', 'Live Chase')
  await editor.check('Combine into one compact list')
  await expect(
    editor.dialog.getByLabel('Title', { exact: true })
  ).toHaveAttribute('placeholder', '1 Live Chases')
  await editor.fill('Title', 'Chases')
  await editor.save()

  await app.navigate('Stage')
  const row = app
    .widget('Chases')
    .getByRole('group', { name: 'Red/Blue Chase', exact: true })

  await app.button('Start', row).click()
  await universe.expectChannels({ 2: 255, 6: 255 })

  await row.getByRole('button', { name: 'Red/Blue Chase', exact: true }).click()
  await universe.expectChannels({ 2: 0, 6: 0 })

  await app.button('Open full view', row).click()
  await expect(app.fader('Speed', app.dialog).locator).toBeVisible()
})
