'use client'

import { useEffect, useState } from 'react'

type Props = {
  shopId: string
}

export default function TopImageSlider({ shopId }: Props) {
  const [images, setImages] = useState<string[]>([])
  const [current, setCurrent] = useState(0)

  useEffect(() => {
    fetch(`/api/shops/${shopId}/top-images`)
      .then(res => res.json())
      .then(data => {
        if (data.images) {
          setImages(data.images)
        }
      })
  }, [shopId])

  useEffect(() => {
    if (images.length <= 1) return

    const interval = setInterval(() => {
      setCurrent(prev => (prev + 1) % images.length)
    }, 5000)

    return () => clearInterval(interval)
  }, [images])

  if (!images.length) return null

  return (
    <div className="relative w-full h-[320px] overflow-hidden rounded-xl shadow-xl">
      {images.map((img, index) => (
        <img
          key={index}
          src={img}
          className={`absolute w-full h-full object-cover transition-opacity duration-1000 ${
            index === current ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}

      {/* ドット */}
      {images.length > 1 && (
        <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-2">
          {images.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrent(i)}
              className={`w-2 h-2 rounded-full ${
                i === current ? 'bg-white' : 'bg-white/50'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  )
}