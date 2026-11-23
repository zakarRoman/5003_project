import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PROJECT_ROOT = path.resolve(__dirname, '..')
const FIGURES_DIR = path.join(PROJECT_ROOT, 'report', 'figures')
const FINAL_MP4 = path.join(__dirname, 'olist_demo.mp4')
const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const BASE_URL = 'http://127.0.0.1:8000'
const FPS = 8

fs.mkdirSync(FIGURES_DIR, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function waitForHealth(timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`)
      if (res.ok) return
    } catch {
      // retry
    }
    await sleep(300)
  }
  throw new Error('Backend failed to become healthy within timeout')
}

async function run() {
  console.log('Starting backend server...')
  const backend = spawn('bash', [path.join(PROJECT_ROOT, 'backend', 'run.sh')], {
    cwd: PROJECT_ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  })

  const ffmpeg = spawn(
    '/opt/homebrew/bin/ffmpeg',
    [
      '-y',
      '-f',
      'image2pipe',
      '-vcodec',
      'mjpeg',
      '-framerate',
      String(FPS),
      '-i',
      '-',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '20',
      '-movflags',
      '+faststart',
      FINAL_MP4,
    ],
    { stdio: ['pipe', 'ignore', 'pipe'] }
  )

  let ffmpegErr = ''
  ffmpeg.stderr.on('data', (chunk) => {
    ffmpegErr += chunk.toString()
  })

  let browser
  let frameCount = 0

  const captureFrame = async (page) => {
    const buf = await page.screenshot({ type: 'jpeg', quality: 92 })
    if (!ffmpeg.stdin.write(buf)) {
      await new Promise((resolve) => ffmpeg.stdin.once('drain', resolve))
    }
    frameCount++
  }

  const hold = async (page, ms) => {
    const frames = Math.max(1, Math.round((ms / 1000) * FPS))
    const interval = 1000 / FPS
    for (let i = 0; i < frames; i++) {
      const t0 = Date.now()
      await captureFrame(page)
      const elapsed = Date.now() - t0
      if (elapsed < interval) {
        await sleep(interval - elapsed)
      }
    }
  }

  try {
    await waitForHealth()
    console.log('Backend healthy at', BASE_URL)

    const [custRes, prodRes, sellRes] = await Promise.all([
      fetch(`${BASE_URL}/api/customers?page=1&page_size=1`),
      fetch(`${BASE_URL}/api/analytics/top-products?limit=1`),
      fetch(`${BASE_URL}/api/analytics/sellers?page=1&page_size=1`),
    ])
    const custJson = await custRes.json()
    const prodJson = await prodRes.json()
    const sellJson = await sellRes.json()
    const validCustomerId = custJson.items[0].customer_id
    const validProductId = prodJson.data.top_products[0].product_id
    const validSellerId = sellJson.data.leaderboard.items[0].seller_id

    browser = await chromium.launch({
      executablePath: CHROME_PATH,
      headless: true,
      args: ['--no-sandbox', '--disable-gpu'],
    })

    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
    })

    const page = await context.newPage()

    // 1. Executive Overview
    console.log('1/7 Overview...')
    await page.goto(BASE_URL, { waitUntil: 'networkidle' })
    await page.waitForSelector('text=Gross Merchandise Value', { timeout: 15000 })
    await sleep(600)
    await page.screenshot({ path: path.join(FIGURES_DIR, 'overview.png') })
    await hold(page, 3500)

    // Open SQL Drawer on Overview
    await page.locator('button[title="Inspect SQL query"]').first().click()
    await hold(page, 3000)
    await page.locator('button[aria-label="Close SQL drawer"]').click()
    await hold(page, 1000)

    // 2. RFM Segmentation
    console.log('2/7 RFM...')
    await page.locator('nav button:has-text("Customers · RFM")').click()
    await page.waitForSelector('text=Recency × Frequency Matrix', { timeout: 15000 })
    await sleep(600)
    await page.screenshot({ path: path.join(FIGURES_DIR, 'rfm.png') })
    await hold(page, 3000)

    await page.locator('button:has-text("Scatter")').click()
    await hold(page, 2500)
    await page.locator('button:has-text("R × F Heatmap")').click()
    await hold(page, 1500)

    // 3. Products & Sellers
    console.log('3/7 Products & Sellers...')
    await page.locator('nav button:has-text("Products & Sellers")').click()
    await page.waitForSelector('text=Top Categories by Revenue', { timeout: 15000 })
    await sleep(600)
    await page.screenshot({ path: path.join(FIGURES_DIR, 'products_sellers.png') })
    await hold(page, 3000)

    await page.locator('main button:text-is("Products")').click()
    await hold(page, 2500)
    await page.locator('main button:text-is("Sellers")').click()
    await page.waitForSelector('text=On-Time Delivery vs Review Score', { timeout: 15000 })
    await hold(page, 3000)

    // 4. Retention
    console.log('4/7 Retention...')
    await page.locator('nav button:has-text("Retention")').click()
    await page.waitForSelector('text=Order Count Distribution', { timeout: 15000 })
    await hold(page, 3000)
    await page.locator('main button:text-is("log")').click()
    await hold(page, 2500)

    // 5. Order Administration (View Detail + Create -> Edit -> Delete)
    console.log('5/7 Orders Admin & CRUD...')
    await page.locator('nav button:has-text("Orders")').click()
    await page.waitForSelector('text=Order Administration', { timeout: 15000 })
    await page.waitForSelector('tbody tr', { timeout: 15000 })
    await sleep(500)
    await page.screenshot({ path: path.join(FIGURES_DIR, 'orders_admin.png') })
    await hold(page, 2500)

    // Open first order detail drawer
    await page.locator('tbody tr').first().click()
    await page.waitForSelector('text=Fulfillment Timeline', { timeout: 10000 })
    await hold(page, 2000)
    await page.locator('button:has-text("Items (")').click()
    await hold(page, 1500)
    await page.locator('button:has-text("Payments (")').click()
    await hold(page, 1500)
    await page.locator('main aside button.btn-ghost').first().click()
    await hold(page, 800)

    // Create a demo order
    await page.locator('button:has-text("New Order")').click()
    await page.waitForSelector('text=Create Order', { timeout: 10000 })
    await hold(page, 1000)
    await page.locator('input[placeholder="Existing 32-char customer_id"]').fill(validCustomerId)
    await page.locator('input[placeholder="Product ID"]').first().fill(validProductId)
    await page.locator('input[placeholder="Seller ID"]').first().fill(validSellerId)
    await hold(page, 1000)
    await page.locator('button[type="submit"]:has-text("Create Order")').click()
    await page.waitForSelector('text=Fulfillment Timeline', { timeout: 10000 })
    await hold(page, 2000)

    // Edit the demo order status -> approved
    await page.locator('button:has-text("Edit Status / Dates")').click()
    await page.waitForSelector('text=EDIT ORDER', { timeout: 10000 })
    await page.locator('aside form select').selectOption('approved')
    await hold(page, 1000)
    await page.locator('button[type="submit"]:has-text("Save Changes")').click()
    await page.waitForSelector('text=Fulfillment Timeline', { timeout: 10000 })
    await hold(page, 1800)

    // Delete the demo order cleanly
    await page.locator('aside button:has-text("Delete Order")').click()
    await page.waitForSelector('text=Delete order?', { timeout: 10000 })
    await hold(page, 1200)
    await page.locator('[role="dialog"] button:has-text("Delete")').click()
    await hold(page, 1500)

    // 6. Customer Administration
    console.log('6/7 Customers Admin...')
    await page.locator('nav button:has-text("Customers")').last().click()
    await page.waitForSelector('text=Customer Administration', { timeout: 15000 })
    await page.waitForSelector('tbody tr', { timeout: 15000 })
    await hold(page, 2200)
    await page.locator('tbody tr').first().click()
    await page.waitForSelector('text=CUSTOMER PROFILE', { timeout: 10000 })
    await hold(page, 2500)
    await page.locator('main aside button.btn-ghost').first().click()
    await hold(page, 800)

    // 7. SQL & Schema Explorer
    console.log('7/7 SQL & Schema Explorer...')
    await page.locator('nav button:has-text("SQL & Schema")').click()
    await page.waitForSelector('text=Entity-Relationship Diagram', { timeout: 15000 })
    await sleep(600)
    await page.screenshot({ path: path.join(FIGURES_DIR, 'sql_explorer.png') })
    await hold(page, 2800)

    await page.locator('button:has-text("Query Library")').click()
    await hold(page, 2500)
    await page.locator('button:has-text("RFM Customer Segmentation")').click()
    await hold(page, 3000)

    await context.close()
  } finally {
    if (browser) await browser.close()
    ffmpeg.stdin.end()
    await new Promise((resolve) => ffmpeg.on('close', resolve))
    try {
      process.kill(-backend.pid)
    } catch {
      backend.kill('SIGTERM')
    }
  }

  if (!fs.existsSync(FINAL_MP4) || fs.statSync(FINAL_MP4).size === 0) {
    throw new Error(`ffmpeg failed to produce ${FINAL_MP4}:\n${ffmpegErr}`)
  }

  const durSec = (frameCount / FPS).toFixed(1)
  console.log(`Done! Saved ${FINAL_MP4} (${frameCount} frames, ~${durSec}s)`)
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
