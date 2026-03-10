'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import dayjs from '@/lib/dayjs'

type InstantStatus = 'available' | 'next' | 'closed'

type Girl = {
  id: string
  name: string
  imageUrl: string | null
  instant_status: InstantStatus
  next_time: string | null
  shift_start: string | null
  tag?: string
}

export default function InstantHimeSection({ shopId }: { shopId: string }) {
  const [girls, setGirls] = useState<Girl[]>([])
  const [selectedTime, setSelectedTime] = useState<string | null>(null)
  const [selectedIso, setSelectedIso] = useState<string | null>(null)

  /* ===================================================
     ドラッグスクロール（Hook）
  =================================================== */

  const useDragScroll = () => {
    const ref = useRef<HTMLDivElement | null>(null)
    const isDown = useRef(false)
    const startX = useRef(0)
    const scrollLeft = useRef(0)

    const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!ref.current) return
      isDown.current = true
      startX.current = e.clientX
      scrollLeft.current = ref.current.scrollLeft
      ref.current.style.cursor = 'grabbing'
    }

    const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isDown.current || !ref.current) return
      const dx = e.clientX - startX.current
      ref.current.scrollLeft = scrollLeft.current - dx
    }

    const onPointerUp = () => {
      if (!ref.current) return
      isDown.current = false
      ref.current.style.cursor = 'grab'
    }

    return { ref, onPointerDown, onPointerMove, onPointerUp }
  }

  const timeScroll = useDragScroll()
  const cardScroll = useDragScroll()

  /* ===================================================
     データ取得（Hook）
  =================================================== */

  useEffect(() => {
    const fetchData = async () => {
      const params = new URLSearchParams({ shop_id: shopId })
      if (selectedIso) params.set('at_ts', selectedIso)

      const res = await fetch(`/api/shops/instant-hime?${params.toString()}`, {
        cache: 'no-store',
      })
      const data = await res.json()
      setGirls(Array.isArray(data) ? data : [])
    }

    fetchData()
  }, [shopId, selectedIso])

/* ===================================================
   並び順（Hook）
=================================================== */

const sortedGirls = useMemo(() => {
  const groupMap: Record<InstantStatus, number> = {
    available: 0,
    next: 1,
    closed: 2,
  }

  const timeOf = (g: Girl): number => {
    if (g.instant_status === 'available') {
      return g.shift_start
        ? dayjs(g.shift_start).valueOf()
        : Number.MAX_SAFE_INTEGER
    }

    if (g.instant_status === 'next') {
      return g.next_time
        ? dayjs(g.next_time, 'HH:mm').valueOf()
        : Number.MAX_SAFE_INTEGER
    }

    return Number.MAX_SAFE_INTEGER
  }

  return [...girls].sort((a, b) => {
    const groupDiff =
      groupMap[a.instant_status] - groupMap[b.instant_status]

    if (groupDiff !== 0) return groupDiff

    return timeOf(a) - timeOf(b)
  })
}, [girls])

/* ===================================================
   即ヒメのみ表示
=================================================== */

const instantGirls = useMemo(() => {
  return sortedGirls.filter(
    (g) => g.instant_status === 'available'
  )
}, [sortedGirls])

  /* ===================================================
     30分刻み（Hook）
  =================================================== */

  const timeSlots = useMemo(() => {
    const now = dayjs()
    const minute = now.minute()

    const base =
      minute < 30
        ? now.minute(30).second(0).millisecond(0)
        : now.add(1, 'hour').minute(0).second(0).millisecond(0)

    return Array.from({ length: 6 }).map((_, i) => {
      const t = base.add(i * 30, 'minute')
      return { label: t.format('H:mm'), iso: t.toISOString() }
    })
  }, [])

  /* ===================================================
     🔴 ここより下は条件分岐OK（Hook終了後）
  =================================================== */

  if (!sortedGirls.length) {
    return null
  }

  return (
    <section className="space-y-4">

      {/* TIME BAR */}

      <div
        ref={timeScroll.ref}
        onPointerDown={timeScroll.onPointerDown}
        onPointerMove={timeScroll.onPointerMove}
        onPointerUp={timeScroll.onPointerUp}
        onPointerLeave={timeScroll.onPointerUp}
        className="flex gap-2 overflow-x-auto no-scrollbar pb-2 select-none cursor-grab"
      >
        <button
          onClick={() => {
            setSelectedTime(null)
            setSelectedIso(null)
          }}
          className={`min-w-[95px] h-[65px] rounded-xl text-[15px] font-bold
            ${
              !selectedTime
                ? 'bg-[#666666] text-white'
                : 'bg-white text-gray-400 border border-gray-200'
            }`}
        >
          今すぐ<br />遊べる！
        </button>

        {timeSlots.map((t) => (
          <button
            key={t.iso}
            onClick={() => {
              setSelectedTime(t.label)
              setSelectedIso(t.iso)
            }}
            className={`min-w-[110px] h-[65px] rounded-xl border flex flex-col items-center justify-center
              ${
                selectedTime === t.label
                  ? 'bg-[#666666] text-white border-[#666666]'
                  : 'bg-white text-black border-gray-300'
              }`}
          >
            <div className="text-[19px] font-black">{t.label}</div>
            <div className="text-[10px] font-bold">に遊びに行く</div>
          </button>
        ))}
      </div>

      {/* CARD LIST */}

      <div
        ref={cardScroll.ref}
        onPointerDown={cardScroll.onPointerDown}
        onPointerMove={cardScroll.onPointerMove}
        onPointerUp={cardScroll.onPointerUp}
        onPointerLeave={cardScroll.onPointerUp}
        className="flex gap-3 overflow-x-auto no-scrollbar pb-2 select-none cursor-grab"
      >
        {instantGirls.map((g) => {
          const comment =
            typeof g.tag === 'string' && g.tag.trim() !== ''
              ? g.tag.trim()
              : null
          return (
            <div
              key={g.id}
              className="min-w-[190px] rounded-2xl overflow-hidden shadow-md bg-white"
            >
              <div className="p-2">
                <span className="text-[#e6554d] text-[12px] font-bold">
                  今すぐ案内可
                </span>
              </div>

              <div className="relative h-60">
                <img
                  src={g.imageUrl ?? '/no-image.png'}
                  alt={g.name}
                  draggable={false}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="p-2">
                <div className="text-[15px] font-bold truncate">
                  {g.name}
                </div>

                {comment && (
                  <div className="mt-1 overflow-hidden whitespace-nowrap text-red-600 text-[12px] font-extrabold">
<div className="marquee-wrapper">
  <div className="marquee-once">{comment}</div>
</div>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <style jsx>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }

 @keyframes marqueeOnceLoop {
  0% {
    transform: translateX(100%);
  }

  /* ここまでで左へ流し切る（= コメント全部流す） */
  95% {
    transform: translateX(-100%);
  }

  /* 残りは画面外で待機（= 次の周回までの空白時間） */
  100% {
    transform: translateX(-100%);
  }
}

.marquee-wrapper {
  overflow: hidden;
  width: 100%;
}

.marquee-once {
  white-space: nowrap;
  display: inline-block;

  /* 速度：ここを短くすると速くなる */
  animation: marqueeOnceLoop 5s linear infinite;
}
  
      `}</style>
    </section>
  )
}