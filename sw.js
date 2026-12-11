// sw.js — Lightweight PWA Service Worker สำหรับ BACK IN THE DAY TWOK
// ใช้ network-first สำหรับหน้าเว็บหลัก และไม่แคช API ของ Firebase/Firestore/Discord เพื่อให้ซิงก์เรียลไทม์เสมอ

const CACHE_NAME = 'twok-shell-v1'

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  // ข้ามโดเมนภายนอกทั้งหมด (Firebase, Google Drive, Discord, Fonts)
  if (url.origin !== self.location.origin) return

  // หน้า HTML (Navigation): network-first, fallback cache เมื่อออฟไลน์
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {})
          return res
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    )
    return
  }

  // Hashed static assets (JS/CSS/SVG/Images): cache-first with background refresh
  if (/\.(js|css|svg|png|jpg|jpeg|webp|woff2?)$/i.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req)
          .then((res) => {
            if (res.ok) {
              const copy = res.clone()
              caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {})
            }
            return res
          })
          .catch(() => cached)
        return cached || net
      })
    )
  }
})
