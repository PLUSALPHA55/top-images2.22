'use client'

import { useState } from 'react'

export default function SystemSettingsPage() {
  const [instantEnabled, setInstantEnabled] = useState(true)
  const [chatEnabled, setChatEnabled] = useState(true)
  const [reservationEnabled, setReservationEnabled] = useState(true)
  const [himeDecoEnabled, setHimeDecoEnabled] = useState(true)
  const [aiEnabled, setAiEnabled] = useState(false)

  return (
    <div className="max-w-3xl space-y-8">
      <h2 className="text-xl font-bold">機能設定</h2>

      <div className="bg-white rounded-xl shadow-sm p-6 space-y-6">

        <ToggleRow
          label="今すぐ案内（即ヒメ）"
          value={instantEnabled}
          onChange={setInstantEnabled}
        />

        <ToggleRow
          label="チャット通知"
          value={chatEnabled}
          onChange={setChatEnabled}
        />

        <ToggleRow
          label="予約通知"
          value={reservationEnabled}
          onChange={setReservationEnabled}
        />

        <ToggleRow
          label="姫デコ"
          value={himeDecoEnabled}
          onChange={setHimeDecoEnabled}
        />

        <ToggleRow
          label="AIシステム"
          value={aiEnabled}
          onChange={setAiEnabled}
        />

        <div className="pt-4">
          <button className="px-6 py-2 rounded-md bg-blue-600 text-white font-bold">
            保存する
          </button>
        </div>

      </div>
    </div>
  )
}

function ToggleRow({
  label,
  value,
  onChange,
}: {
  label: string
  value: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between">
      <div className="font-medium">{label}</div>

      <button
        onClick={() => onChange(!value)}
        className={[
          'w-14 h-7 rounded-full transition relative',
          value ? 'bg-blue-600' : 'bg-gray-300',
        ].join(' ')}
      >
        <span
          className={[
            'absolute top-1 w-5 h-5 bg-white rounded-full transition',
            value ? 'left-8' : 'left-1',
          ].join(' ')}
        />
      </button>
    </div>
  )
}
