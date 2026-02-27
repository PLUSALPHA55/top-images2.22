'use client'

import { useEffect, useState } from 'react'

type Props = {
  shopId: string
}

export default function TopImageSlider({ shopId }: Props) {
  const [images, setImages] = useState<string[]>([])
  const [current, setCurrent] = useState(0)

  // 画像取得
  useEffect(() => {
    let mounted = true

    fetch(`/api/shops/${shopId}/top-images`)
      .then(res => res.json())
      .then(data => {
        if (!mounted) return

        const safeImages =
          Array.isArray(data.images) ? data.images.slice(0, 3) : []

        setImages(safeImages)
        setCurrent(0)
      })
      .catch(() => {
        setImages([])
      })

    return () => {
      mounted = false
    }
  }, [shopId])

  // 自動スライド
  useEffect(() => {
    if (images.length <= 1) return

    const interval = setInterval(() => {
      setCurrent(prev => {
        const next = prev + 1
        return next >= images.length ? 0 : next
      })
    }, 5000)

    return () => clearInterval(interval)
  }, [images])

  if (!images.length) return null

  return (
    <div className="relative w-full h-[320px] overflow-hidden rounded-xl shadow-xl">
      {images.map((img, index) => (
        <img
          key={img}
          src={img}
          alt="shop cover"
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${
            index === current ? 'opacity-100 z-10' : 'opacity-0 z-0'
          }`}
        />
      ))}

      {images.length > 1 && (
        <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-2 z-20">
          {images.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrent(i)}
              className={`w-2 h-2 rounded-full transition ${
                i === current ? 'bg-white' : 'bg-white/50'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  )
}