# Changelog

## December 2026

- Added experimental support for external input devices 
  - Behringer X-Touch Compact
  - Novation Launchpad Mini MK3
  - Novation Launchpad MK2
- Movements: Shape presets (global) and position presets (per project, also for moving heads in fixture/group widgets)
- Movements: Spread X (fan members out horizontally), negative rotation offsets, button to reset rotation/offset/spread; faders with negative values show a zero mark
- Live chases: Mirror mode (pairs of members from the center outwards) and fill edges (fill up, then reduce from the other end; ping-pong: same end; "fill all" ignores the light amount)
- Live chases, movements and live memories: Compact view with start/stop that opens the full view in a dialog; dynamic pages can combine them into a compact list
- Memories and live memories: Repeat states in a row n times (gradients per block), alternate after n members
- Dynamic pages: Added multi-control widgets and fixture selection by mapping
- Fixture selection: select by channel types
- Fixture types: Import from the QLC+ fixture library
- Programmable buttons and input device button mappings indicate when the current state already matches their actions (bar on the button, half brightness on Launchpads)
- Action editors (buttons, sequences, input mappings): existing actions are collapsed to a short summary, click to expand
- Long widget titles are truncated (full title as tooltip) instead of widening the widget, especially for memories and live chases
- Development config moved to `config-dev` (used by `yarn dev`), `config` is now left to users, including `state.js`
- Fixed: Moving multiple faders of the same fixture/group at the same time could lose updates
- Fixed: Pressing programmable buttons via touch made them look toggled on
- Fixed: Buttons with icon and text (e.g. Map Size) were higher than other buttons

## November 2026

- Added movements for moving heads
- Added programmable buttons
- Added timed sequences
- Added named actions that can be reused by buttons, sequences, and other named actions
- Added action recording: Collect control changes as actions, then apply them or save them to a button/sequence
- Added global PAUSE button to the Controls widget
- Added global speed to the Controls widget; live chases, live memory gradients and movements can opt in with a factor; available as actions and in recordings
- Added search to filter fixtures, groups, memories, chases, sequences and config lists by name (Ctrl+F)
- Added auto-select free channel button for fixture editor
- Map: Configurable map size (aspect ratio) in the settings
- Fixtures/groups: Added flash (instant on/off) button
- Fixtures/groups: "Save into Memory" can now add the state as a new scene to an existing memory
- Memories: Added fade in/out button with configurable fade time
- Live chases: Ordered member selection (by index/coordinates, forward/backward/ping-pong), sequential and equal color selection via new mode dialog
- Live chases: Added compact view that only displays a large speed burst button
- Live chases/memories: Override mode (replaces other controls on active members) and swop mode (only the chase is visible)
- Fixture types: Configurable master-dependent channels; memory/chase values and the DMX master no longer dim independent channels (e.g. pan/tilt) of fixtures without a master channel
- Fixture types: Named channel states (e.g. color wheels, gobos), displayed on the faders
- Fixture types: Multiple light sources (segments) are detected automatically and displayed on the map and channels page; memories and live chases can split fixtures into their segments (supports both shared and per-segment master channels)
- Improved dynamic pages editing; removed row cells
- Color preview now includes amber and UV channels
- Added mouse wheel input to faders (when a modifier key is pressed)
- Added keyboard input to faders of the selected widget (hold Q/A, W/S, …; Shift for faster)
- Long labels on fader buttons now wrap
- Added tooltips to icon buttons
- Added Playwright E2E tests and a read-only server mode (`readOnly` config option)
- Improved accessibility (ARIA roles and labels)

## January 2025

- Added fixture rotation on the map

## October 2024

- Fixed live chase fade time fader scale being quadratic even if percentage-based
- Fixed live memory gradient movement only working after the fader was moved

## September 2024

- Memories: Added X+Y and X-Y ordering for states and gradients

## April 2024

- Added gradient movement for live memories
- Added memory scene state presets
- Removed live chase fast mode in favor of quadratic fader scales

## March 2024

- Added real-world memory preview during editing
- Added `artnetUniverse` config
- Fixed crash when deleting the last memory scene state

## February 2024

- Improvements for fixtures and groups
  - Added quick creation of a group when creating a fixture definition
  - When a fixture definition is deleted, its members are removed from any groups
  - After deleting a fixture or a group, groups and memories that are now empty are deleted automatically

## December 2023

- Added "Save as Memory" button for fixture and fixture group states
- Added map legend in fixture test mode
- Added printing of local network address and QR code when starting
- Improvements for dynamic pages
  - Improved behavior when selecting and deselecting entities
- Fixed Node 21 compatibility by replacing `usb-detection` with `usb`
- Fixed fading for multiple live chases at the same time

## September 2023

- Improvements for the map page
  - The map can now be rotated by 180 degrees
- Improvements for fixture groups
  - Group members can now be toggled on the map
- Improvements for memories
  - Added new display modes: Fader, flash button or toggle button
  - Added mirroring mode for gradients
  - Added state and gradient ordering by map coordinates
- Improvements for live chases
  - Added "same color" and "same state" modes for all active members
- Improvements for dynamic pages
  - Filter out already selected entities when selecting more
  - Selected entities can be reordered via drag & drop
- Fixed live memory members getting lost after changing its name

## May 2023

- Added global DMX universe fading
- The DMX master no longer affects non-color channels for fixtures with a master channel
- Fixed widget mapping input changing during typing
- Fixed errors when starting with a non-existent project directory

## February / March 2023

- Improvements for memories
  - Made live memory widgets smaller by moving the fixture selection and preview into dialogs
- Improvements for live chases
  - Made widgets smaller by moving the fixture selection into a dialog
  - Added "Stop all" button to global control widget and chases page
- Improvements for dynamic pages
  - Added mapping filter for fixture and group widgets
- Improvements to the configuration
  - Added button to clone a configuration entry
  - Added ability to position fixtures on the map via mouse and touch
  - When deleting a group, members chases and memories are changed to contain the group's members instead
- Added position picker control for controlling pan/tilt of moving heads
- Added fixture dialogs to map page
- Added corner button to toggle fullscreen mode
- Fixed warning when changing the configuration
- Tried to improve connection loss detection by introducing heartbeats

## December 2022 / January 2023

- New DMX master control for global fading and blackout
- New control to turn all controls off
- Added keyboard input
  - Widgets can be focused using the number keys (or tab with 0)
  - Turn a widget on/off using the Space key
  - When focused, some buttons (e.g. for chases) have hotkeys
  - Navigate to other pages using Shift+number keys
  - Dialogs and prompts can be controlled using the Return or Escape key
- Improvements for live chases
  - Single-mode chases turn off other chases temporarily while in burst mode
  - Color drafts can be applied instantly or deleted
- Improvements for fixtures
  - Added channel offset between multiple fixtures of a definition
- Improvements for dynamic pages
  - Multiple entities of the same type (e.g. memories) can be referenced in a single configuration
  - Improved UI/UX for editing a dynamic page

## July/August 2022

- Added fixture test mode on map page
- Improvements for live chases
  - The colors editor now allows editing all colors at once
  - Colors can be saved as draft
  - Added color library for saving frequently used states
- Improvements for fixtures
  - Display range of occupied channels per definition
  - Default to the first free channel of the largest gap for new fixtures
  - Warn about overlapping channels with other fixtures
