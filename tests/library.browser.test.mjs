import assert from 'node:assert/strict'
import { test } from 'node:test'
import { preview } from 'vite'
import { openChromium } from './chromium.mjs'

test('Library and playlist regressions', { timeout: 45_000 }, async (t) => {
  const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
  t.after(() => new Promise((resolve, reject) =>
    server.httpServer.close((error) => error ? reject(error) : resolve())))
  const url = `http://127.0.0.1:${server.httpServer.address().port}/`
  const { call, evaluate, expect, click } = await openChromium(t)

  const storageKey = 'neon-music.library.v1'
  const playlistCard = 'main a[href^="#/playlists/user-"]'
  const songHeart = 'main .track-list button[aria-label="Favorite Blinding Lights"]'
  const heading = (text) => expect(`Expected heading: ${text}`, (value) => document.querySelector('h1')?.textContent === value, text)
  const go = async (hash, title) => {
    await evaluate((hash) => { location.hash = hash }, hash)
    await heading(title)
  }
  const reload = async (title) => {
    await evaluate(() => { document.documentElement.dataset.beforeReload = 'true' })
    await call('Page.reload')
    await expect('Expected a new document after reload', () => !document.documentElement.dataset.beforeReload)
    await heading(title)
  }
  const playlistName = (text) => expect('Expected the playlist card name', ({ selector, text }) =>
    document.querySelector(selector)?.querySelector('strong')?.textContent === text, { selector: playlistCard, text })
  const fillName = async (value) => {
    await expect('Expected an interactive playlist dialog', () => !!document.querySelector('dialog[open] input'))
    await evaluate(() => {
      const input = document.querySelector('dialog input')
      input.focus()
      input.select()
    })
    await call('Input.insertText', { text: value })
  }
  const closed = () => expect('Expected the dialog to close', () => !document.querySelector('dialog[open]'))
  const hasTrack = (title) => expect(`Expected song: ${title}`, (title) =>
    [...document.querySelectorAll('main .track-info strong')].some((node) => node.textContent === title), title)
  const search = async (text) => {
    await click('input[type="search"]')
    await call('Input.insertText', { text })
    await expect('Expected the song result', (selector) => !!document.querySelector(selector), songHeart)
  }

  await call('Page.navigate', { url: url + '#/library' })
  await heading('Library')
  let hash

  await t.test('A. Validate, create, display immediately, and restore a playlist', async () => {
    await click('main .library-actions button')
    await expect('Expected a visible modal', () => document.querySelector('dialog[open]')?.getBoundingClientRect().height > 0)
    await click('dialog button[type="submit"]')
    await expect('Expected validation feedback', () => document.querySelector('dialog [role="alert"]')?.textContent === 'Enter a playlist name.')
    await click('dialog .library-dialog-actions button[type="button"]')
    await closed()
    await click('.library-playlist-empty button')
    await fillName('  Night Drive  ')
    await click('dialog button[type="submit"]')
    await closed()
    await playlistName('Night Drive')
    await expect('Expected the All tab and its collection heading to retain focus context', () =>
      document.querySelector('[role="tab"][aria-selected="true"]')?.textContent === 'All'
      && document.activeElement.textContent === 'Your collections')
    assert.equal(await evaluate(() => location.hash), '#/library')
    hash = await evaluate((selector) => document.querySelector(selector).hash, playlistCard)
    assert.match(hash, /^#\/playlists\/user-[a-z0-9-]+$/)
    await reload('Library')
    await playlistName('Night Drive')
  })

  await t.test('B. Search the song catalog, keep selections across filters, and restore playlist tracks', async () => {
    const addSongs = '.collection-tracks .library-actions button:first-child'
    const query = 'dialog input[type="search"]'
    const clear = 'dialog button[aria-label="Clear song search"]'
    const checkbox = (title) => `dialog .add-songs-row:has(strong[id$="-${title}"]) input`
    const setQuery = async (text) => {
      await evaluate((selector) => {
        const input = document.querySelector(selector)
        input.focus()
        input.select()
      }, query)
      await call('Input.insertText', { text })
    }
    const resultsAre = (title) => expect(`Expected only ${title} to match`, (title) => {
      const rows = document.querySelectorAll('.add-songs-row strong')
      return rows.length === 1 && rows[0].textContent === title
    }, title)
    const escape = async () => {
      for (const type of ['keyDown', 'keyUp']) {
        await call('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
      }
      await closed()
      await expect('Expected focus to return to Add songs', (selector) => document.activeElement.matches(selector), addSongs)
    }

    await click(playlistCard)
    await heading('Night Drive')
    await expect('Expected the empty playlist message', () => document.querySelector('.collection-empty')?.textContent.includes('Add songs'))
    await click(addSongs)
    await expect('Expected initial focus on the search input', (selector) => document.activeElement.matches(selector), query)
    await setQuery('BLINDING')
    await resultsAre('Blinding Lights')
    await escape()
    await click(addSongs)
    await expect('Expected a fresh search after Escape', (selector) => document.querySelector(selector)?.value === '', query)
    await setQuery('BLINDING')
    await resultsAre('Blinding Lights')
    await click(checkbox('blinding-lights'))
    await setQuery('oLIVIA rodrigo')
    await resultsAre('deja vu')
    await click(checkbox('deja-vu'))
    await setQuery('sOuR')
    await resultsAre('deja vu')
    await expect('Expected the selection to survive an album filter', (selector) => document.querySelector(selector)?.checked, checkbox('deja-vu'))
    await setQuery('no matching title here')
    await expect('Expected a useful empty state', () => document.querySelector('.add-songs-empty')?.textContent.includes('No songs match'))
    await expect('Expected both hidden songs to remain selected', () => document.querySelector('.add-songs-summary strong')?.textContent === '2 songs selected to add')
    await click(clear)
    await expect('Expected clear to restore focus and retain both selections', (selector) =>
      document.activeElement.matches(selector) && document.activeElement.value === ''
      && document.querySelectorAll('.add-songs-results input:checked').length === 2, query)
    await click('dialog button[type="submit"]')
    await closed()
    await hasTrack('Blinding Lights')
    await reload('Night Drive')
    await hasTrack('Blinding Lights')
    await hasTrack('deja vu')
    await click(addSongs)
    await expect('Expected existing tracks to be checked and unavailable for duplicate adds', () => {
      const existing = document.querySelectorAll('.add-songs-results input:checked:disabled')
      return existing.length === 2 && document.querySelector('dialog button[type="submit"]').disabled
    })
    await escape()
    assert.equal(await evaluate(() => document.querySelectorAll('main .track-info').length), 2)
    await click('main button[aria-label="Play Night Drive preview"]')
    await expect('Expected the personal playlist to start at its first song', () =>
      document.querySelector('.mini-track strong')?.textContent === 'Blinding Lights'
      && !!document.querySelector('.mini-player button[aria-label="Pause preview"]'))
    await click('main button[aria-label="Shuffle Night Drive"]')
    await expect('Expected personal playlist shuffle in the shared player', () =>
      document.querySelector('.mini-player button[aria-label="Shuffle"]')?.getAttribute('aria-pressed') === 'true')
    await click('main button[aria-label="Remove deja vu from playlist"]')
    await reload('Night Drive')
    await hasTrack('Blinding Lights')
    assert.equal(await evaluate(() => document.querySelectorAll('main .track-info').length), 1)
  })

  await t.test('C. Rename a playlist without changing its route', async () => {
    await click('.library-actions button:nth-of-type(2)')
    await fillName('Late Drive')
    await click('dialog button[type="submit"]')
    await heading('Late Drive')
    await go('#/library', 'Library')
    await click('[role="tab"][id$="-Albums"]')
    await go('#/playlists', 'Library')
    await expect('Expected the legacy overview to activate the Library Playlists tab', () =>
      document.querySelector('[role="tab"][aria-selected="true"]')?.textContent === 'Playlists'
      && document.querySelector('.sidebar a[aria-current="page"]')?.hash === '#/library')
    await playlistName('Late Drive')
    assert.equal(await evaluate((selector) => document.querySelector(selector).hash, playlistCard), hash)
    await expect('Expected Library to link only to personal playlists', () =>
      [...document.querySelectorAll('main a[href^="#/playlists/"]')].every((link) => link.hash.startsWith('#/playlists/user-')))
    await go('#/home', 'Welcome, Guest')
    assert.equal(await evaluate(() => document.querySelectorAll('main a[href^="#/playlists/"]').length), 0)
    await go('#/discover', 'Discover')
    assert.deepEqual(await evaluate(() => [...document.querySelectorAll('.discover-playlists a')].map((link) => link.hash)), [
      '#/playlists/workout-beats', '#/playlists/chill-vibes', '#/playlists/focus-flow', '#/playlists/late-night', '#/playlists/daily-mix-1',
    ])
    await click('main button[aria-label="Preview Daily Mix 1"]')
    await expect('Expected the curated card preview to start', () => !!document.querySelector('.mini-player button[aria-label="Pause preview"]'))
    await click('main a[href="#/playlists/daily-mix-1"]')
    await heading('Daily Mix 1')
    await click('main button[aria-label="Play Daily Mix 1 preview"]')
    await expect('Expected curated playlist playback to start with its first song', () =>
      document.querySelector('.mini-track strong')?.textContent === 'Blinding Lights')
    await click('main button[aria-label="Shuffle Daily Mix 1"]')
    await expect('Expected curated shuffle in the shared player', () =>
      document.querySelector('.mini-player button[aria-label="Shuffle"]')?.getAttribute('aria-pressed') === 'true')
    await click('.mini-player button[aria-label="Pause preview"]')
    await go(hash, 'Late Drive')
  })

  await t.test('D. Confirm deletion and handle deleted and unknown playlist URLs', async () => {
    await click('.library-actions button:nth-of-type(3)')
    await expect('Expected a confirmation dialog', () => document.querySelector('dialog[open] h2')?.textContent === 'Delete playlist?')
    await click('dialog .library-dialog-actions button:first-child')
    await closed()
    await heading('Late Drive')
    await click('.library-actions button:nth-of-type(3)')
    await expect('Expected confirmation to reopen', () => !!document.querySelector('dialog[open]'))
    await click('dialog .library-dialog-actions button:last-child')
    await heading('Library')
    assert.equal(await evaluate(() => location.hash), '#/library')
    assert.equal(await evaluate((selector) => !!document.querySelector(selector), playlistCard), false)
    for (const path of [hash, '#/playlists/unknown-id', '#/playlists/sample-playlist']) {
      await go(path, 'Playlist unavailable')
      await expect('Expected a path back to the overview', () => !!document.querySelector('main a[href="#/library"]'))
    }
  })

  await t.test('E. Like a Discover song without navigation or playback, then restore the like', async () => {
    await go('#/discover', 'Discover')
    await search('Blinding Lights')
    await click(songHeart)
    await expect('Expected the song to be liked in Discover', (selector) =>
      location.hash === '#/discover' && !!document.querySelector('.mini-player button[aria-label="Play preview"]')
      && document.querySelector(selector).getAttribute('aria-pressed') === 'true', songHeart)
    await go('#/library', 'Library')
    await expect('Expected one saved song on the collection card', () => document.querySelector('.library-liked small')?.textContent === '1 song saved')
    await click('[role="tab"][id$="-Albums"]')
    await expect('Expected liking a song to leave saved albums empty', () => document.querySelector('[role="tabpanel"] .library-empty')?.textContent.includes('Save album'))
    await click('[role="tab"][id$="-Songs"]')
    await hasTrack('Blinding Lights')
    assert.equal(await evaluate(() => document.querySelectorAll('main .track-list li').length), 1)
    await click('[role="tab"][id$="-All"]')
    await click('.library-liked')
    await heading('Liked Songs')
    await hasTrack('Blinding Lights')
    await reload('Liked Songs')
    await hasTrack('Blinding Lights')
  })

  await t.test('F. Unlike a song in Library and verify Discover reflects it', async () => {
    await click(songHeart)
    await expect('Expected an empty Liked Songs collection', () => !!document.querySelector('.library-empty'))
    await go('#/library', 'Library')
    await click('[role="tab"][id$="-Songs"]')
    await expect('Expected Library Songs to become empty too', () => !!document.querySelector('[role="tabpanel"] .library-empty'))
    await go('#/discover', 'Discover')
    await search('Blinding Lights')
    assert.equal(await evaluate((selector) => document.querySelector(selector).getAttribute('aria-pressed'), songHeart), 'false')
  })

  await t.test('G. Save a bookmark independently of song likes and restore it after reload', async () => {
    await go('#/home', 'Welcome, Guest')
    const saveAlbum = '.home-recent button[aria-label="Save album After Hours"]'
    const removeAlbum = 'button[aria-label="Remove saved album After Hours"]'
    assert.equal(await evaluate((selector) => getComputedStyle(document.querySelector(selector + ' svg')).fill, saveAlbum), 'none')
    await click(saveAlbum)
    await expect('Expected a filled bookmark on Home and the player to stay paused', (selector) =>
      location.hash === '#/home' && document.querySelector(selector)?.getAttribute('aria-pressed') === 'true'
      && getComputedStyle(document.querySelector(selector + ' svg')).fill !== 'none'
      && !!document.querySelector('.mini-player button[aria-label="Play preview"]'), '.home-recent ' + removeAlbum)
    await go('#/discover', 'Discover')
    await expect('Expected the saved state on the Discover card', (selector) =>
      document.querySelector('.discover-albums ' + selector)?.getAttribute('aria-pressed') === 'true', removeAlbum)
    await go('#/albums/after-hours', 'After Hours')
    await expect('Expected the saved state on the album details', (selector) =>
      document.querySelector('main ' + selector)?.getAttribute('aria-pressed') === 'true', removeAlbum)
    await go('#/library', 'Library')
    await reload('Library')
    await click('[role="tab"][id$="-Albums"]')
    await expect('Expected After Hours under saved albums after reload', (selector) =>
      document.querySelector('.library-albums strong')?.textContent === 'After Hours'
      && document.querySelector('.library-albums ' + selector)?.getAttribute('aria-pressed') === 'true', removeAlbum)
    await click('[role="tab"][id$="-All"]')
    await click('.library-liked')
    await heading('Liked Songs')
    await expect('Expected no song likes from bookmarking an album', () => !!document.querySelector('.library-empty'))
  })

  await t.test('H. Report storage failures in the open form and preserve stored data', async () => {
    await go('#/library', 'Library')
    const before = await evaluate((key) => localStorage.getItem(key), storageKey)
    assert.match(before, /album:after-hours/)
    await evaluate(() => {
      Storage.prototype.setItem = () => { throw new DOMException('Write blocked', 'QuotaExceededError') }
    })
    await click('main .library-actions button')
    await fillName('Blocked Playlist')
    await click('dialog button[type="submit"]')
    await expect('Expected a visible error while retaining the entered name', () =>
      document.querySelector('dialog[open] [role="alert"]')?.textContent.includes('Your change was not saved.')
      && document.querySelector('dialog input').value === 'Blocked Playlist')
    assert.equal(await evaluate((selector) => !!document.querySelector(selector), playlistCard), false)
    assert.equal(await evaluate((key) => localStorage.getItem(key), storageKey), before)
    await reload('Library')
    assert.equal(await evaluate((key) => localStorage.getItem(key), storageKey), before)
  })

  await t.test('I. Remove a bookmark and verify the outline returns across pages', async () => {
    await click('[role="tab"][id$="-Albums"]')
    await click('.library-albums button[aria-label="Remove saved album After Hours"]')
    await expect('Expected the removed album to disappear from Library', () => !document.querySelector('.library-albums'))
    await go('#/albums/after-hours', 'After Hours')
    await expect('Expected an outline bookmark', () => {
      const bookmark = document.querySelector('main button[aria-label="Save album After Hours"]')
      return bookmark?.getAttribute('aria-pressed') === 'false' && getComputedStyle(bookmark.querySelector('svg')).fill === 'none'
    })
  })

  await t.test('J. Library, Playlist Details, and dialogs fit the five requested widths', async () => {
    async function checkLayout(width, view) {
      const layout = await evaluate(() => {
        const area = document.querySelector('.music-page')
        const mini = document.querySelector('.mini-player').getBoundingClientRect()
        const dialog = document.querySelector('dialog[open]')
        const bounds = dialog?.getBoundingClientRect()
        return {
          viewport: [innerWidth, innerHeight],
          documentWidth: document.documentElement.scrollWidth,
          contentWidth: [area.clientWidth, area.scrollWidth],
          contentBottom: area.getBoundingClientRect().bottom,
          player: [mini.top, mini.bottom],
          navTop: document.querySelector('.mobile-navigation').getBoundingClientRect().top,
          dialog: bounds && [bounds.left, bounds.top, bounds.right, bounds.bottom, dialog.clientWidth, dialog.scrollWidth],
        }
      })
      const [viewportWidth, viewportHeight] = layout.viewport
      const [contentWidth, contentScrollWidth] = layout.contentWidth
      const [playerTop, playerBottom] = layout.player
      const message = `${view} at ${width}px: ${JSON.stringify(layout)}`
      assert.equal(viewportWidth, width, message)
      assert.equal(layout.documentWidth, width, message)
      assert.equal(contentWidth, contentScrollWidth, message)
      assert(layout.contentBottom <= playerTop + 1, message)
      assert(playerBottom <= (width < 768 ? layout.navTop : viewportHeight) + 1, message)
      if (layout.dialog) {
        const [left, top, right, bottom, clientWidth, scrollWidth] = layout.dialog
        assert(left >= 0 && top >= 0 && right <= width && bottom <= viewportHeight, message)
        assert.equal(clientWidth, scrollWidth, message)
      }
    }

    await go('#/discover', 'Discover')
    for (const title of ['After Hours', 'SOUR', 'DAMN.']) {
      await click(`.discover-albums button[aria-label="Save album ${title}"]`)
    }

    await search('Blinding Lights')
    await click(songHeart)
    await go('#/library', 'Library')
    for (const name of ['Evening Mix', 'Morning Run']) {
      await click('main .library-actions button')
      await fillName(name)
      await click('dialog button[type="submit"]')
      await closed()
    }

    const morningRunPath = await evaluate((selector) => document.querySelector(selector).hash, playlistCard)
    await go(morningRunPath, 'Morning Run')
    await click('.collection-tracks .library-actions button:first-child')
    await expect('Expected the add songs list', () => !!document.querySelector('.add-songs-results'))
    await click('.add-songs-row:nth-child(1) input')
    await click('.add-songs-row:nth-child(2) input')
    await click('dialog button[type="submit"]')
    await closed()

    for (const width of [320, 375, 768, 1024, 1440]) {
      await call('Emulation.setDeviceMetricsOverride', {
        width, height: width < 768 ? 640 : 900, deviceScaleFactor: 1, mobile: false,
      })
      await go('#/home', 'Welcome, Guest')
      const navigation = width < 768 ? '.mobile-navigation' : '.sidebar nav[aria-label="Desktop navigation"]'
      assert.deepEqual(await evaluate((selector) =>
        [...document.querySelectorAll(selector + ' a')].map((link) => link.textContent.trim()), navigation),
      ['Home', 'Discover', 'Library', 'Settings'])
      if (width === 320) {
        await click('.mini-track')
        await heading('Now Playing')
      }
      await click(navigation + ' a[href="#/library"]')
      await heading('Library')
      await expect('Expected All to be the default Library tab', () =>
        document.querySelector('[role="tab"][aria-selected="true"]')?.textContent === 'All'
        && !!document.querySelector('.library-liked') && !!document.querySelector('.library-song-list'))
      await checkLayout(width, 'All collections')
      const cards = await evaluate(() =>
        [...document.querySelectorAll('.library-overview-cards.library-cards--grid > li')].map((card) => {
          const { width, height, top } = card.getBoundingClientRect()
          const artwork = card.querySelector('a > :is(.library-card-art, .home-cover)').getBoundingClientRect()
          const title = card.querySelector('strong').getBoundingClientRect()
          return { width, height, top, artworkWidth: artwork.width, artworkHeight: artwork.height, artworkBottom: artwork.bottom, titleTop: title.top }
        }))
      assert.equal(cards.length, 6)
      const firstCard = cards[0]
      assert(firstCard.width >= 180 && firstCard.width <= 200, `Unexpected card width at ${width}px`)
      assert.equal(cards[1].top === firstCard.top, width >= 768, `Unexpected All grid columns at ${width}px`)
      for (const card of cards) {
        assert(Math.abs(card.width - firstCard.width) <= 1 && Math.abs(card.height - firstCard.height) <= 1, `Unequal cards at ${width}px`)
        assert(Math.abs(card.artworkWidth - firstCard.artworkWidth) <= 1 && Math.abs(card.artworkWidth - card.artworkHeight) <= 1,
          `Unequal or non-square artwork at ${width}px`)
        assert(card.titleTop >= card.artworkBottom, `Expected titles below artwork at ${width}px`)
      }
      await click('[role="tab"][id$="-Playlists"]')
      await checkLayout(width, 'Playlist grids')
      const columnCount = await evaluate(() =>
        getComputedStyle(document.querySelector('.library-playlists')).gridTemplateColumns.split(' ').length)
      assert.equal(columnCount > 1, width >= 768, `Unexpected personal playlist grid at ${width}px`)
      const headerFits = await evaluate(() => {
        const heading = document.querySelector('.library-page h1').getBoundingClientRect()
        const action = document.querySelector('.library-page .page-heading button').getBoundingClientRect()
        return action.top < heading.bottom && action.left > heading.right
      })
      if (width >= 768) assert(headerFits, `Expected title and action on one row at ${width}px`)
      for (const tab of ['Albums', 'Artists', 'Songs']) {
        await click(`[role="tab"][id$="-${tab}"]`)
        await checkLayout(width, tab)
        if (tab === 'Songs') await hasTrack('Blinding Lights')
        else if (tab === 'Artists') await expect('Expected an honest Artists empty state', () =>
          document.querySelector('[role="tabpanel"] .library-empty')?.textContent.includes('Artist following'))
        else assert.equal(await evaluate(() => document.querySelectorAll('.library-albums > li').length), 3)
      }
      await click('.library-page .page-heading button')
      await expect('Expected an open create dialog', () => !!document.querySelector('dialog[open]'))
      await checkLayout(width, 'Create Playlist dialog')
      await click('dialog button[aria-label="Close dialog"]')
      await closed()

      await go(morningRunPath, 'Morning Run')
      await checkLayout(width, 'Playlist Details')
      const columns = await evaluate(() => {
        const header = document.querySelector('.collection-page--playlist .page-heading').getBoundingClientRect()
        const panel = document.querySelector('.collection-tracks')
        const tracks = panel.getBoundingClientRect()
        const list = panel.querySelector('.track-list').getBoundingClientRect()
        const style = getComputedStyle(panel)
        const contentWidth = panel.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
        return {
          sideBySide: tracks.left >= header.right && Math.abs(tracks.top - header.top) <= 1,
          stacked: tracks.top >= header.bottom,
          tracksUseColumn: Math.abs(list.width - contentWidth) <= 1,
          leftShare: header.width / (header.width + tracks.width),
          gap: tracks.left - header.right,
          albumColumnVisible: panel.querySelector('.track-column').getClientRects().length > 0,
        }
      })
      assert(columns.tracksUseColumn, `Expected full-width tracks at ${width}px`)
      assert(width >= 1024 ? columns.sideBySide : columns.stacked, `Unexpected Playlist Details layout at ${width}px`)
      if (width >= 1024) {
        assert(Math.abs(columns.leftShare - .3) < .02, `Expected a 30/70 split at ${width}px`)
        assert(columns.gap >= 20 && columns.gap <= 24, `Unexpected panel gap at ${width}px`)
      }
      assert.equal(columns.albumColumnVisible, width >= 1200)

      await click('.collection-tracks .library-actions button:first-child')
      await expect('Expected the add songs modal', () => !!document.querySelector('.library-dialog--songs[open]'))
      await checkLayout(width, 'Add Songs dialog')
      const dialogLayout = await evaluate(() => {
        const dialog = document.querySelector('.library-dialog--songs').getBoundingClientRect()
        const results = document.querySelector('.add-songs-results')
        const footer = document.querySelector('.add-songs-footer').getBoundingClientRect()
        return {
          scrollable: results.scrollHeight > results.clientHeight && results.clientHeight > 0,
          footerVisible: footer.bottom <= dialog.bottom && footer.top >= results.getBoundingClientRect().bottom,
        }
      })
      assert(dialogLayout.scrollable && dialogLayout.footerVisible, `Expected a scrolling list and visible footer at ${width}px`)
      await click('dialog button[aria-label="Close dialog"]')
      await closed()
    }
  })

  await t.test('K. Search, sort, switch views, and manage playlists from their cards', async () => {
    const tab = (title) => click(`[role="tab"][id$="-${title}"]`)
    const playlistTitles = () => evaluate(() =>
      [...document.querySelectorAll('.library-playlists .library-playlist-card strong')].map((node) => node.textContent))
    async function searchLibrary(text) {
      await click('input[aria-label="Search Library"]')
      await call('Input.insertText', { text })
    }
    async function sortLibrary(value) {
      await evaluate((value) => {
        const select = document.querySelector('select[aria-label="Sort Library"]')
        select.value = value
        select.dispatchEvent(new Event('change', { bubbles: true }))
      }, value)
    }

    await go('#/library', 'Library')
    await tab('Playlists')
    assert.deepEqual(await playlistTitles(), ['Morning Run', 'Evening Mix'])
    assert.equal(await evaluate(() => document.querySelectorAll('.library-create-card').length), 1)
    await sortLibrary('title')
    assert.deepEqual(await playlistTitles(), ['Evening Mix', 'Morning Run'])
    await searchLibrary('mOrNiNg')
    assert.deepEqual(await playlistTitles(), ['Morning Run'])
    await click('button[aria-label="List view"]')
    assert.equal(await evaluate(() => !!document.querySelector('.library-playlists.library-cards--list')), true)
    await click('button[aria-label="Clear library search"]')
    assert.deepEqual(await playlistTitles(), ['Evening Mix', 'Morning Run'])
    await click('summary[aria-label="Actions for Morning Run"]')
    await click('.library-card-menu[open] button:first-of-type')
    await fillName('Afternoon Run')
    await click('dialog button[type="submit"]')
    await closed()
    assert.deepEqual(await playlistTitles(), ['Afternoon Run', 'Evening Mix'])

    await tab('Albums')
    await searchLibrary('oLiViA')
    await expect('Expected one saved album matching the artist', () =>
      document.querySelectorAll('.library-albums > li').length === 1
      && document.querySelector('.library-albums strong')?.textContent === 'SOUR')
    await click('button[aria-label="Clear library search"]')
    await sortLibrary('artist')
    assert.deepEqual(await evaluate(() => [...document.querySelectorAll('.library-albums strong')].map((node) => node.textContent)),
      ['DAMN.', 'SOUR', 'After Hours'])

    await tab('Artists')
    await expect('Expected no invented followed artists', () => document.querySelector('[role="tabpanel"] .library-empty')?.textContent.includes('Artist following'))
    await tab('Songs')
    assert.equal(await evaluate(() => !!document.querySelector('.library-song-list--list .track-artwork')), true)
    await searchLibrary('the weeknd')
    await hasTrack('Blinding Lights')
    await click('button[aria-label="Grid view"]')
    assert.equal(await evaluate(() => !!document.querySelector('.library-song-list--grid')), true)
    await click('button[aria-label="Clear library search"]')
    await searchLibrary('nothing matches this')
    await expect('Expected a no-match message for saved songs', () => document.querySelector('.library-content [role="status"]')?.textContent.includes('No matches'))
    await click('button[aria-label="Clear library search"]')
    await tab('All')
    await expect('Expected a unified collection and recently saved songs', () =>
      !!document.querySelector('.library-cards .library-liked')
      && !!document.querySelector('.library-cards .library-playlist-card')
      && !!document.querySelector('.library-cards .home-album')
      && !!document.querySelector('.library-content .library-song-list'))
    await tab('Playlists')
    await click('summary[aria-label="Actions for Afternoon Run"]')
    await click('.library-card-menu[open] .library-card-menu-actions > button:nth-of-type(2)')
    await expect('Expected playlist delete confirmation from the card', () => document.querySelector('dialog[open] h2')?.textContent === 'Delete playlist?')
    await click('dialog .library-dialog-actions button:last-child')
    await closed()
    assert.deepEqual(await playlistTitles(), ['Evening Mix'])
  })

  await t.test('L. Creating from every Library tab preserves tab, search, sort, and focus', async () => {
    await go('#/library', 'Library')
    const searchField = 'input[aria-label="Search Library"]'
    const create = '.library-page .page-heading .library-actions button'
    const tabs = ['All', 'Playlists', 'Albums', 'Artists', 'Songs']
    for (const tab of tabs) {
      await click(`[role="tab"][id$="-${tab}"]`)
      const term = tab === 'All' || tab === 'Playlists' ? 'Sprint' : tab === 'Albums' ? 'SOUR' : 'Weeknd'
      const sort = tab === 'Songs' ? 'artist' : 'title'
      if (tab !== 'Artists') {
        assert.equal(await evaluate((selector) => document.querySelector(selector).value, searchField), '')
        await click(searchField)
        await call('Input.insertText', { text: term })
        await evaluate((sort) => {
          const control = document.querySelector('select[aria-label="Sort Library"]')
          control.value = sort
          control.dispatchEvent(new Event('change', { bubbles: true }))
        }, sort)
      }
      const trigger = tab === 'Playlists' ? '.library-create-card button' : create
      await click(trigger)
      await fillName(`Sprint ${tab}`)
      await click('dialog button[type="submit"]')
      await closed()
      await expect(`Expected ${tab} preferences and focus to survive creation`, ({ tab, trigger, searchField, term, sort }) =>
        location.hash === '#/library'
        && document.querySelector('[role="tab"][aria-selected="true"]')?.textContent === tab
        && (tab === 'Artists'
          ? !document.querySelector(searchField) && !document.querySelector('select[aria-label="Sort Library"]') && !document.querySelector('.library-view-switch')
          : document.querySelector(searchField).value === term && document.querySelector('select[aria-label="Sort Library"]').value === sort)
        && document.activeElement === document.querySelector(trigger)
        && document.querySelector('.library-status')?.textContent === 'Playlist created.',
      { tab, trigger, searchField, term, sort })
      if (tab === 'All' || tab === 'Playlists') {
        await expect(`Expected Sprint ${tab} to appear immediately`, (name) =>
          [...document.querySelectorAll('.library-playlist-card strong')].some((node) => node.textContent === name), `Sprint ${tab}`)
      }
    }

    await click('[role="tab"][id$="-Albums"]')
    await expect('Expected Albums to restore its own filter and sort', () =>
      document.querySelector('input[aria-label="Search Library"]').value === 'SOUR'
      && document.querySelector('select[aria-label="Sort Library"]').value === 'title'
      && document.querySelector('.library-albums strong')?.textContent === 'SOUR')
    await click('[role="tab"][id$="-Songs"]')
    await expect('Expected Songs to restore its own filter and sort', () =>
      document.querySelector('input[aria-label="Search Library"]').value === 'Weeknd'
      && document.querySelector('select[aria-label="Sort Library"]').value === 'artist')
    await reload('Library')
    const names = await evaluate(() =>
      [...document.querySelectorAll('.library-playlist-card strong')].map((node) => node.textContent))
    for (const tab of tabs) assert(names.includes(`Sprint ${tab}`))
  })

  await t.test('M. Invalid JSON and structurally damaged Library data are never overwritten by edits', async () => {
    const original = await evaluate((key) => localStorage.getItem(key), storageKey)
    const valid = JSON.parse(original)
    const damagedRecords = [
      '{"playlists": [',
      JSON.stringify({ ...valid, playlists: [...valid.playlists, { id: 'user-broken', name: 'Needs recovery', songIds: null }] }),
    ]
    for (const raw of damagedRecords) {
      await evaluate(({ key, raw }) => localStorage.setItem(key, raw), { key: storageKey, raw })
      await reload('Library')
      await expect('Expected feedback for damaged Library data on load', () =>
        document.querySelector('.library-storage-error')?.textContent.includes('Changes are paused'))
      if (raw.startsWith('{"playlists": [')) {
        assert.equal(await evaluate((selector) => !!document.querySelector(selector), playlistCard), false)
      } else {
        await expect('Expected valid playlists to remain visible', () =>
          [...document.querySelectorAll('.library-playlist-card strong')].some((node) => node.textContent === 'Evening Mix'))
      }
      await click('.library-page .page-heading .library-actions button')
      await fillName('Do not overwrite')
      await click('dialog button[type="submit"]')
      await expect('Expected the save to be blocked by damaged data', () =>
        document.querySelector('dialog[open] [role="alert"]')?.textContent.includes('protect the original data'))
      assert.equal(await evaluate((key) => localStorage.getItem(key), storageKey), raw)
      await click('dialog button[aria-label="Close dialog"]')
      await closed()
    }

    await evaluate(({ key, original }) => localStorage.setItem(key, original), { key: storageKey, original })
    await reload('Library')
    await expect('Expected valid data to load cleanly again', () =>
      !document.querySelector('.library-storage-error') && !!document.querySelector('.library-playlist-card'))
  })

  await t.test('N. Failed likes and bookmarks report the action and leave saved state intact', async () => {
    await go('#/albums/sour', 'SOUR')
    const heart = 'main button[aria-label="Favorite deja vu"]'
    const bookmark = 'main button[aria-label="Remove saved album SOUR"]'
    const stateOf = (selector) => evaluate((selector) => document.querySelector(selector)?.getAttribute('aria-pressed'), selector)
    assert.equal(await stateOf(heart), 'false')
    assert.equal(await stateOf(bookmark), 'true')
    const before = await evaluate((key) => localStorage.getItem(key), storageKey)

    await evaluate(() => {
      Storage.prototype.setItem = () => { throw new DOMException('Write blocked', 'QuotaExceededError') }
    })
    await click(heart)
    await expect('Expected a useful song save error', () =>
      document.querySelector('.library-storage-error')?.textContent.includes('Couldn’t like “deja vu”'))
    assert.equal(await stateOf(heart), 'false')
    assert.equal(await stateOf(bookmark), 'true')

    await click(bookmark)
    await expect('Expected a useful bookmark save error', () =>
      document.querySelector('.library-storage-error')?.textContent.includes('Couldn’t remove the bookmark for “SOUR”'))
    assert.equal(await stateOf(heart), 'false')
    assert.equal(await stateOf(bookmark), 'true')
    assert.equal(await evaluate((key) => localStorage.getItem(key), storageKey), before)

    await reload('SOUR')
    assert.equal(await stateOf(heart), 'false')
    assert.equal(await stateOf(bookmark), 'true')
    await click(heart)
    assert.equal(await stateOf(heart), 'true')
    assert.equal(await stateOf(bookmark), 'true')
  })

  await t.test('O. The simulated player keeps one timer and follows the active queue', async () => {
    await go('#/playlists/daily-mix-1', 'Daily Mix 1')
    // Track player timers and advance their callbacks explicitly to avoid wall-clock races.
    await evaluate(() => {
      const nativeSet = window.setInterval
      const nativeClear = window.clearInterval
      window.previewTicks = new Map()
      window.setInterval = (callback, delay, ...args) => {
        if (delay !== 1000) return nativeSet(callback, delay, ...args)
        const id = nativeSet(() => {}, 60_000)
        window.previewTicks.set(id, callback)
        return id
      }
      window.clearInterval = (id) => {
        window.previewTicks.delete(id)
        nativeClear(id)
      }
    })
    const play = 'main button[aria-label="Play Daily Mix 1 preview"]'
    await click(play)
    await expect('Expected a single active simulation timer', () => window.previewTicks.size === 1)
    const firstTimer = await evaluate(() => [...window.previewTicks.keys()][0])
    await click(play)
    await expect('Expected a fresh timer when restarting the same first track', (firstTimer) =>
      window.previewTicks.size === 1 && !window.previewTicks.has(firstTimer), firstTimer)

    await click('.mini-track')
    await heading('Now Playing')
    const trackIs = (title) => expect(`Expected both players to show ${title}`, (title) =>
      document.querySelector('#now-playing-track')?.textContent === title
      && document.querySelector('.mini-track strong')?.textContent === title, title)
    await trackIs('Blinding Lights')
    await click('main button[aria-label="Previous track"]')
    await trackIs('Castle on the Hill')
    await click('.mini-player button[aria-label="Next track"]')
    await trackIs('Blinding Lights')

    await click('main button[aria-label="Shuffle"]')
    await expect('Expected both shuffle controls on', () =>
      [...document.querySelectorAll('button[aria-label="Shuffle"]')].every((button) => button.getAttribute('aria-pressed') === 'true'))
    await click('.queue-trigger')
    await expect('Expected shuffled upcoming tracks', () => document.querySelectorAll('.queue-panel[open] [aria-label="Up next"] li').length === 2)
    const upcoming = await evaluate(() =>
      [...document.querySelectorAll('.queue-panel [aria-label="Up next"] strong')].map((node) => node.textContent))
    assert.deepEqual([...upcoming].sort(), ['Castle on the Hill', 'deja vu'])
    await click('.queue-panel [aria-label="Up next"] li:first-child button')
    await trackIs(upcoming[0])
    await click('.queue-panel button[aria-label="Close queue"]')
    await expect('Expected the queue to close', () => !document.querySelector('.queue-panel[open]'))
    await click('main button[aria-label="Shuffle"]')
    await click('main button[aria-label="Next track"]')
    await trackIs(upcoming[0] === 'deja vu' ? 'Castle on the Hill' : 'Blinding Lights')

    async function atLastSecond() {
      await evaluate(() => document.querySelector('main input[aria-label="Preview position"]').focus())
      for (const [key, windowsVirtualKeyCode] of [['End', 35], ['ArrowLeft', 37]]) {
        for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode })
      }
      await expect('Expected the seek to stop one second before the end', () => {
        const position = document.querySelector('main input[aria-label="Preview position"]')
        return position.valueAsNumber + 1 === Number(position.max)
      })
      if (await evaluate(() => !!document.querySelector('main button[aria-label="Play preview"]'))) {
        await click('main button[aria-label="Play preview"]')
      }
      await expect('Expected an active preview timer after seeking', () => window.previewTicks.size === 1)
    }
    const tick = () => evaluate(() => [...window.previewTicks.values()][0]())
    await click('main button[aria-label="Repeat track"]')
    await atLastSecond()
    await tick()
    await expect('Expected repeat to loop the current track in both players', () =>
      [...document.querySelectorAll('input[aria-label="Preview position"]')].every((input) => input.value === '0')
      && !!document.querySelector('main button[aria-label="Pause preview"]'))
    await click('.mini-player button[aria-label="Repeat track"]')
    await atLastSecond()
    await tick()
    await expect('Expected both players to stop at the end with repeat off', () =>
      [...document.querySelectorAll('input[aria-label="Preview position"]')].every((input) => input.value === input.max)
      && document.querySelectorAll('button[aria-label="Play preview"]').length === 2 && window.previewTicks.size === 0)

    await go('#/albums/sour', 'SOUR')
    await click('main button[aria-label="Play SOUR preview"]')
    await go('#/now-playing', 'Now Playing')
    await trackIs('deja vu')
    await click('.queue-trigger')
    await expect('Expected the previous playlist queue to be replaced by the single-track album', () =>
      document.querySelector('.queue-panel[open] [aria-label="Up next"] p')?.textContent.includes('No upcoming tracks'))
    await click('.queue-panel button[aria-label="Close queue"]')
  })

  await t.test('P. Valid and unavailable detail routes keep the music shell', async () => {
    await go('#/albums/after-hours', 'After Hours')
    await hasTrack('Blinding Lights')
    for (const path of ['#/albums/missing-album', '#/albums/sample-album']) {
      await go(path, 'Album unavailable')
      await expect('Expected a Discover link and the shared player on unavailable albums', () =>
        !!document.querySelector('main a[href="#/discover"]') && !!document.querySelector('.mini-player'))
    }
    await click('main a[href="#/discover"]')
    await heading('Discover')
    await go('#/playlists/deleted-playlist', 'Playlist unavailable')
    await expect('Expected a Library link and the shared player on unavailable playlists', () =>
      !!document.querySelector('main a[href="#/library"]') && !!document.querySelector('.mini-player'))
    await click('main a[href="#/library"]')
    await heading('Library')
  })

  await t.test('Q. Songs defaults to List, remembers Grid, and shares playback and likes across views', async () => {
    const songsTab = '[role="tab"][id$="-Songs"]'
    const rows = '.library-songs-tab .track-list'
    const titles = () => evaluate((rows) =>
      [...document.querySelectorAll(`${rows} .track-info strong`)].map((title) => title.textContent), rows)
    const selectView = (view) => click(`button[aria-label="${view} view"]`)
    const isView = (view) => expect(`Expected Songs ${view} view`, (view) =>
      !!document.querySelector(`.library-songs-tab .library-song-list--${view.toLowerCase()}`)
      && document.querySelector(`button[aria-label="${view} view"]`)?.getAttribute('aria-pressed') === 'true', view)

    await reload('Library')
    await click(songsTab)
    await isView('List')
    const original = await titles()
    assert(original.length >= 2)
    for (const view of ['List', 'Grid']) {
      await selectView(view)
      await isView(view)
      assert.deepEqual(await titles(), original)
      await click(`${rows} li:first-child .home-play`)
      await expect('Expected the selected song in the shared player', (title) =>
        document.querySelector('.mini-track strong')?.textContent === title
        && !!document.querySelector('.mini-player button[aria-label="Pause preview"]')
        && document.querySelector('.library-songs-tab li[aria-current="true"] strong')?.textContent === title, original[0])
      await click('.mini-player button[aria-label="Pause preview"]')
      await click(`${rows} li:first-child .home-favorite`)
      assert.deepEqual(await titles(), original.slice(1))
      await click('.mini-player .home-favorite')
      assert.deepEqual(await titles(), original)
    }

    await click('[role="tab"][id$="-Albums"]')
    await click(songsTab)
    await isView('Grid')
    for (const width of [320, 375, 768, 1024, 1440]) {
      await call('Emulation.setDeviceMetricsOverride', {
        width, height: width < 768 ? 640 : 900, deviceScaleFactor: 1, mobile: false,
      })
      for (const view of ['List', 'Grid']) {
        await selectView(view)
        const layout = await evaluate(() => {
          const panel = document.querySelector('.music-page')
          const player = document.querySelector('.mini-player').getBoundingClientRect()
          const cards = [...document.querySelectorAll('.library-songs-tab .track-list li')]
          return {
            overflow: panel.scrollWidth > panel.clientWidth || document.documentElement.scrollWidth > innerWidth,
            overlap: panel.getBoundingClientRect().bottom > player.top + 1,
            artwork: cards.every((card) => {
              const art = card.querySelector('.track-artwork').getBoundingClientRect()
              return Math.abs(art.width - art.height) <= 1
            }),
            controls: cards.every((card) => [...card.querySelectorAll('button')].every((button) => {
              const { width, height } = button.getBoundingClientRect()
              return width >= 44 && height >= 44
            })),
          }
        })
        assert.deepEqual(layout, { overflow: false, overlap: false, artwork: true, controls: true },
          `Unexpected Songs ${view} layout at ${width}px`)
      }
    }
  })

  await t.test('R. Collection links reuse one layout and expose the right actions', async () => {
    const albumUrl = '#/albums/happier-than-ever'
    const albumLink = `a[href="${albumUrl}"]`
    const backLink = '.collection-page-toolbar a'
    const assertBack = (path) => expect(`Expected collection return link to ${path}`, (path) =>
      document.querySelector('.collection-page-toolbar a')?.hash === path, path)
    const noPlaylistEditing = () => expect('Expected no playlist editing controls', () =>
      !document.querySelector('.collection-tracks .library-actions, .collection-tracks button[aria-label^="Remove "], .collection-tracks button[aria-label^="Add "]'))

    await go('#/home', 'Welcome, Guest')
    await click('.home-recent ' + albumLink)
    await heading('Happier Than Ever')
    await assertBack('#/home')
    await noPlaylistEditing()
    await expect('Expected album metadata and bookmark', () =>
      document.querySelector('.collection-meta')?.textContent.includes('2021 · 1 track · 4:58 total')
      && !!document.querySelector('main button[aria-label="Save album Happier Than Ever"]')
      && document.querySelector('main button[aria-label="Shuffle Happier Than Ever"]')?.disabled)

    const songFavorite = '.collection-tracks button[aria-label="Favorite Happier Than Ever"]'
    const isLiked = () => evaluate((selector) => document.querySelector(selector)?.getAttribute('aria-pressed'), songFavorite)
    const liked = await isLiked()
    await click('main button[aria-label="Save album Happier Than Ever"]')
    assert.equal(await isLiked(), liked)
    await click(songFavorite)
    assert.notEqual(await isLiked(), liked)
    assert.equal(await evaluate(() => document.querySelector('main button[aria-label="Remove saved album Happier Than Ever"]')?.getAttribute('aria-pressed')), 'true')
    await click('.collection-tracks button[aria-label="Play Happier Than Ever preview"]')
    await click('.mini-player button[aria-label="Next track"]')
    await expect('Expected the mini-player to stay in the album queue', () =>
      document.querySelector('.mini-track strong')?.textContent === 'Happier Than Ever'
      && !!document.querySelector('.mini-player button[aria-label="Pause preview"]'))
    await click(backLink)
    await heading('Welcome, Guest')

    await go('#/discover', 'Discover')
    await click('.discover-albums ' + albumLink)
    await heading('Happier Than Ever')
    await assertBack('#/discover')
    await click(backLink)
    await heading('Discover')
    await click('input[type="search"]')
    await call('Input.insertText', { text: 'Happier Than Ever' })
    await click('.discover-albums ' + albumLink)
    await heading('Happier Than Ever')
    await assertBack('#/discover')

    await go('#/library', 'Library')
    await click('[role="tab"][id$="-Albums"]')
    await click('.library-albums ' + albumLink)
    await heading('Happier Than Ever')
    await assertBack('#/library')
    await expect('Expected playback to survive cross-page navigation', () => document.querySelector('.mini-track strong')?.textContent === 'Happier Than Ever')

    await go('#/discover', 'Discover')
    await click('.discover-playlists a[href="#/playlists/daily-mix-1"]')
    await heading('Daily Mix 1')
    await assertBack('#/discover')
    await noPlaylistEditing()
    await expect('Expected the curated description and shuffle control', () =>
      !!document.querySelector('.playlist-description p') && !document.querySelector('main button[aria-label="Shuffle Daily Mix 1"]').disabled)
    await click('.collection-tracks a[href="#/albums/after-hours"]')
    await heading('After Hours')
    await assertBack('#/playlists/daily-mix-1')
    await click(backLink)
    await heading('Daily Mix 1')
    await go('#/library', 'Library')
    await click('[role="tab"][id$="-Playlists"]')
    const eveningMix = await evaluate((selector) => [...document.querySelectorAll(selector)].find((link) =>
      link.querySelector('strong')?.textContent === 'Evening Mix').hash, playlistCard)
    await click(`a[href="${eveningMix}"]`)
    await heading('Evening Mix')
    await assertBack('#/library')
    await expect('Expected personal playlist editing controls', () =>
      [...document.querySelectorAll('.collection-tracks .library-actions > button')].map((button) => button.textContent.trim()).join('|') === 'Add songs|Rename playlist|Delete playlist')

    for (const width of [320, 375, 768, 1024, 1440]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height: width < 768 ? 640 : 900, deviceScaleFactor: 1, mobile: false })
      for (const [path, title] of [[albumUrl, 'Happier Than Ever'], ['#/playlists/daily-mix-1', 'Daily Mix 1']]) {
        await go(path, title)
        await expect(`Expected shared ${title} panels to fit at ${width}px`, (width) => {
          const panel = document.querySelector('.music-page')
          const info = document.querySelector('.collection-page .page-heading').getBoundingClientRect()
          const tracks = document.querySelector('.collection-tracks').getBoundingClientRect()
          const artwork = document.querySelector('.collection-page .page-heading > :first-child').getBoundingClientRect()
          const player = document.querySelector('.mini-player').getBoundingClientRect()
          return panel.scrollWidth === panel.clientWidth && panel.getBoundingClientRect().bottom <= player.top + 1
            && Math.abs(artwork.width - artwork.height) < 1
            && (width < 1024 ? tracks.top >= info.bottom : tracks.left >= info.right
              && Math.abs(info.top - tracks.top) < 1 && Math.abs(info.width / (info.width + tracks.width) - .3) < .02)
        }, width)
      }
    }
  })

})
