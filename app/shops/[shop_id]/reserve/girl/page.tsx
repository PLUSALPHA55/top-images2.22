"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import dayjs from "dayjs";

type Girl = {
  girlId: string;
  name: string;
  shiftStart: string;
  shiftEnd: string;
  shiftStartTs: number;
  status: "available" | "next" | "closed";
  nextAt: string | null;
};

export default function GirlSelectPage() {
  const router = useRouter();
  const { shop_id } = useParams<{ shop_id: string }>();
  const params = useSearchParams();

  const course_id = params.get("course_id");
  const selectedTime = params.get("time");
  const courseMinutes = params.get("minutes"); // ← コース時間表示用

  const [selectedDate, setSelectedDate] = useState(dayjs());
  const [girls, setGirls] = useState<Girl[]>([]);
  const [loading, setLoading] = useState(false);

  /* ===================================================
     ドラッグスクロール（Instantと同じ）
  =================================================== */

  const useDragScroll = () => {
    const ref = useRef<HTMLDivElement | null>(null);
    const isDown = useRef(false);
    const startX = useRef(0);
    const scrollLeft = useRef(0);

    const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!ref.current) return;
      isDown.current = true;
      startX.current = e.clientX;
      scrollLeft.current = ref.current.scrollLeft;
      ref.current.style.cursor = "grabbing";
    };

    const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isDown.current || !ref.current) return;
      const dx = e.clientX - startX.current;
      ref.current.scrollLeft = scrollLeft.current - dx;
    };

    const onPointerUp = () => {
      if (!ref.current) return;
      isDown.current = false;
      ref.current.style.cursor = "grab";
    };

    return { ref, onPointerDown, onPointerMove, onPointerUp };
  };

  const dateScroll = useDragScroll();

  /* ===================================================
     API取得（画面白くならないよう修正）
  =================================================== */

  useEffect(() => {
    if (!shop_id) return;

    const load = async () => {
      setLoading(true);

      const res = await fetch(
        `/api/shops/day-shifts?shop_id=${shop_id}&date=${selectedDate.format(
          "YYYY-MM-DD"
        )}`,
        { cache: "no-store" }
      );

      const json = await res.json();
      setGirls(json.girls || []);

      setLoading(false);
    };

    load();
  }, [shop_id, selectedDate]);

  const weekJP = ["日", "月", "火", "水", "木", "金", "土"];
  const days = Array.from({ length: 14 }).map((_, i) =>
  dayjs().startOf("day").add(i, "day")
);

  return (
    <div className="p-6 max-w-md mx-auto">

      {/* タイトル復活 */}
      <h1 className="text-xl font-bold text-center mb-1">
        セラピストを選択
      </h1>

      {courseMinutes && (
        <div className="text-center text-sm text-gray-600 mb-4">
          （{courseMinutes}分）
        </div>
      )}

      {/* 横スライド（下線なし＋ドラッグ対応） */}
      <div
        ref={dateScroll.ref}
        onPointerDown={dateScroll.onPointerDown}
        onPointerMove={dateScroll.onPointerMove}
        onPointerUp={dateScroll.onPointerUp}
        onPointerLeave={dateScroll.onPointerUp}
        className="flex gap-2 overflow-x-auto no-scrollbar pb-2 select-none cursor-grab"
      >
        {days.map((d) => {
          const active = selectedDate.isSame(d, "day");
          const isSun = d.day() === 0;
          const isSat = d.day() === 6;

          return (
            <button
              key={d.format("YYYY-MM-DD")}
              onClick={() => setSelectedDate(d)}
              className={`min-w-[70px] px-3 py-2 rounded-xl border flex flex-col items-center shrink-0
                ${
                  active
                    ? "bg-green-600 text-white"
                    : isSun
                    ? "text-red-600 border-red-300 bg-red-50"
                    : isSat
                    ? "text-blue-600 border-blue-300 bg-blue-50"
                    : "text-gray-700 bg-white border-gray-300"
                }`}
            >
              <span className="font-bold">{d.format("D")}</span>
              <span className="text-xs">{weekJP[d.day()]}</span>
            </button>
          );
        })}
      </div>

     {/* フリー（統合版） */}
<button
  className="w-full bg-yellow-50 border-2 border-yellow-400 p-4 rounded-xl mb-4"
  onClick={() =>
    router.push(
      `/shops/${shop_id}/reserve/time?course_id=${course_id}&date=${selectedDate.format(
        "YYYY-MM-DD"
      )}${selectedTime ? `&time=${selectedTime}` : ""}`
    )
  }
>
  <div className="font-bold text-lg">フリー</div>
  <div className="text-sm text-gray-600">担当おまかせ</div>
</button>

      {/* キャスト */}
      <div className="flex flex-col gap-4">
        {girls.map((girl) => (
          <button
            key={girl.girlId}
            className="w-full bg-white border p-4 rounded-xl shadow hover:bg-green-50 transition"
            onClick={() =>
              router.push(
                `/shops/${shop_id}/reserve/time?course_id=${course_id}&girl_id=${girl.girlId}&date=${selectedDate.format(
                  "YYYY-MM-DD"
                )}${selectedTime ? `&time=${selectedTime}` : ""}`
              )
            }
          >
            <div className="text-lg font-bold">{girl.name}</div>

            <div className="text-sm mt-1 text-black">
              {girl.shiftStart} - {girl.shiftEnd}
            </div>
          </button>
        ))}
      </div>

      {/* 戻る */}
      <button
        onClick={() =>
          router.push(`/shops/${shop_id}/reserve/course`)
        }
        className="mt-6 px-6 py-3 bg-white border border-green-500 text-green-600 font-bold rounded-xl w-full"
      >
        ← コース選択に戻る
      </button>

      {/* スクロールバー削除 */}
      <style jsx>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  );
}