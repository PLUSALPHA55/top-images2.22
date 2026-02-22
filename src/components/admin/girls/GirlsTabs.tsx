export default function GirlsTabs() {
  return (
    <div className="flex gap-2">
      <button className="rounded-lg bg-neutral-900 px-3 py-2 text-sm text-white">
        全て
      </button>
      <button className="rounded-lg border px-3 py-2 text-sm">
        掲載中
      </button>
      <button className="rounded-lg border px-3 py-2 text-sm">
        非掲載
      </button>
    </div>
  )
}
