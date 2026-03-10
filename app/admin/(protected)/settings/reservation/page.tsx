"use client";

import { useEffect, useState } from "react";

type ReservationSettings = {
  min_course_minutes: number;
  reservation_interval_minutes: number;
  reservation_buffer_minutes: number;
};

export default function ReservationSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [value, setValue] = useState<number>(0);
  const [interval, setInterval] = useState<number>(30);
  const [buffer, setBuffer] = useState<number>(0);

  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // -----------------------------
  // 初期取得
  // -----------------------------
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        setLoading(true);

        const res = await fetch("/api/admin/settings/reservation");

        if (!res.ok) throw new Error("failed_to_fetch");

        const json: ReservationSettings = await res.json();

        setValue(json.min_course_minutes ?? 0);
        setInterval(json.reservation_interval_minutes ?? 30);
        setBuffer(json.reservation_buffer_minutes ?? 0);

      } catch (e) {
        setError("設定の取得に失敗しました");
      } finally {
        setLoading(false);
      }
    };

    fetchSettings();
  }, []);

  // -----------------------------
  // 保存
  // -----------------------------
  const handleSave = async () => {

    if (!Number.isInteger(value) || value <= 0) {
      setError("正しい分数を入力してください");
      return;
    }

    try {

      setSaving(true);
      setError(null);
      setSaved(false);

      const res = await fetch("/api/admin/settings/reservation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          min_course_minutes: value,
          reservation_interval_minutes: interval,
          reservation_buffer_minutes: buffer
        }),
      });

      if (!res.ok) throw new Error("failed_to_save");

      setSaved(true);

    } catch (e) {

      setError("保存に失敗しました");

    } finally {

      setSaving(false);

    }
  };

  // -----------------------------
  // UI
  // -----------------------------
  return (
    <div className="max-w-2xl">

      <h1 className="text-xl font-bold mb-6">予約設定</h1>

      <div className="bg-white rounded-xl shadow-sm p-6 space-y-6">

        {/* 最短コース */}

        <div>

          <div className="font-bold mb-1">
            店舗最短コース（分）
          </div>

          <div className="text-sm text-gray-500 mb-3">
            即ヒメ・予約枠計算に使用される最短コース時間です。
          </div>

          <input
            type="number"
            min={1}
            step={1}
            value={value}
            onChange={(e) => setValue(Number(e.target.value))}
            className="w-40 px-3 py-2 border rounded-md text-right"
            disabled={loading || saving}
          />

          <span className="ml-2 text-sm text-gray-600">
            分
          </span>

        </div>


        {/* 予約刻み */}

        <div>

          <div className="font-bold mb-1">
            予約刻み
          </div>

          <div className="text-sm text-gray-500 mb-3">
            予約時間の表示刻みを設定します
          </div>

          <select
            value={interval}
            onChange={(e) => setInterval(Number(e.target.value))}
            className="w-40 px-3 py-2 border rounded-md"
            disabled={loading || saving}
          >
            <option value={60}>60分</option>
            <option value={30}>30分（標準）</option>
            <option value={15}>15分</option>
            <option value={10}>10分</option>
          </select>

        </div>


        {/* 施術インターバル */}

        <div>

          <div className="font-bold mb-1">
            施術インターバル（分）
          </div>

          <div className="text-sm text-gray-500 mb-3">
            施術終了後、次の予約まで空ける時間です
          </div>

          <input
            type="number"
            min={0}
            step={5}
            value={buffer}
            onChange={(e) => setBuffer(Number(e.target.value))}
            className="w-40 px-3 py-2 border rounded-md text-right"
            disabled={loading || saving}
          />

          <span className="ml-2 text-sm text-gray-600">
            分
          </span>

        </div>


        {error && (

          <div className="text-sm text-red-600">
            {error}
          </div>

        )}

        {saved && (

          <div className="text-sm text-green-600">
            保存しました（即時反映）
          </div>

        )}

        <div className="pt-2">

          <button
            onClick={handleSave}
            disabled={loading || saving}
            className="px-6 py-2 rounded-md bg-blue-600 text-white font-bold disabled:opacity-50"
          >

            {saving ? "保存中…" : "保存する"}

          </button>

        </div>

      </div>

    </div>
  );
}