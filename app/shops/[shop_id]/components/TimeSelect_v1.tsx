"use client";

import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { useRouter } from "next/navigation";
import { getSupabaseBrowser } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

type Props = {
  girlId: string;
  courseMinutes: number;
  shopId: string;
  course_id: string;
};

export default function TimeSelect_v1({
  girlId,
  courseMinutes,
  shopId,
  course_id,
}: Props) {
  const router = useRouter();
  const supabase = getSupabaseBrowser();

  // 14日分の日付タブ
  const [days] = useState(() => {
    const arr: dayjs.Dayjs[] = [];
    for (let i = 0; i < 14; i++) arr.push(dayjs().startOf("day").add(i, "day"));
    return arr;
  });

  const [activeDay, setActiveDay] = useState(dayjs().startOf("day"));
  const [shifts, setShifts] = useState<any[]>([]);
  const [reservations, setReservations] = useState<any[]>([]);
  const [minCourseMinutes, setMinCourseMinutes] = useState<number>(60);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);

      // 1. シフト・予約の並列取得
      const [shiftRes, resvRes] = await Promise.all([
        supabase.from("shifts").select("*").eq("therapist_id", girlId).eq("status", "time"),
        supabase.from("reservations").select("*").eq("girl_id", girlId).neq("status", "cancelled")
      ]);

      // 2. 店舗設定の取得（失敗しても続行）
      try {
        const res = await fetch("/api/admin/settings/reservation");
        if (res.ok) {
          const json = await res.json();
          if (json.min_course_minutes) setMinCourseMinutes(json.min_course_minutes);
        }
      } catch (e) {
        console.warn("Admin settings fetch ignored.");
      }

      setShifts(shiftRes.data || []);
      setReservations(resvRes.data || []);
      setLoading(false);
    };

    if (girlId) load();
  }, [girlId, supabase]);

  if (loading) return <div className="p-20 text-center text-gray-400">Loading...</div>;

  // -----------------------------
  // ① 厳密なスロット生成ロジック
  // -----------------------------
  const generateSlots = () => {
    const activeDayStr = activeDay.format("YYYY-MM-DD");
    const todayShift = shifts.find(s => dayjs(s.start_time).format("YYYY-MM-DD") === activeDayStr);
    
    if (!todayShift) return [];

    const generated = [];
    const shiftStart = dayjs(todayShift.start_time);
    const shiftEnd = dayjs(todayShift.end_time);
    const effectiveMinutes = Math.max(courseMinutes, minCourseMinutes);

    let current = shiftStart.clone();

    // ロジック修正：加算結果を変数に受けてから判定・代入を行う
    while (true) {
      const slotEnd = current.add(effectiveMinutes, "minute");
      
      // シフト終了時刻を1分でも超えたら終了
      if (slotEnd.isAfter(shiftEnd)) break;

      generated.push({
        start: current,
        end: slotEnd,
      });

      // 次のスロット開始は30分後
      current = current.add(30, "minute");
    }
    return generated;
  };

  const slots = generateSlots();

  // -----------------------------
  // ② 厳密な判定（過去・予約済み）
  // -----------------------------
  const getSlotStatus = (start: dayjs.Dayjs, end: dayjs.Dayjs) => {
    const now = dayjs();

    // 過去判定：今日かつ今より前
    if (start.isSame(now, "day") && start.isBefore(now)) {
      return "past";
    }

    // 予約重複判定
    const isReserved = reservations.some((r) => {
      const rs = dayjs(r.start_time);
      const re = dayjs(r.end_time);
      return start.isBefore(re) && end.isAfter(rs);
    });

    return isReserved ? "reserved" : "available";
  };

  const handleSelect = (start: dayjs.Dayjs, end: dayjs.Dayjs) => {
    // 憲法：start/end は ISOString で渡す
    router.push(
  `/shops/${shopId}/reserve/confirm?course_id=${course_id}&girl_id=${girlId}&start=${start.toISOString()}&end=${end.toISOString()}`
);


  };

  return (
    <div className="w-full bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      {/* 日付タブナビ */}
      <div className="flex overflow-x-auto bg-stone-50 border-b no-scrollbar">
        {days.map((d) => {
          const isActive = d.isSame(activeDay, "day");
          return (
            <button
              key={d.toISOString()}
              onClick={() => setActiveDay(d)}
              className={cn(
                "flex-shrink-0 px-4 py-3 text-center transition-all min-w-[64px]",
                isActive ? "bg-white text-cyan-600 font-bold border-b-2 border-cyan-500" : "text-gray-400"
              )}
            >
              <div className="text-[10px]">{d.format("MM/DD")}</div>
              <div className="text-xs">{["日", "月", "火", "水", "木", "金", "土"][d.day()]}</div>
            </button>
          );
        })}
      </div>

      {/* スロットグリッド */}
      <div className="p-4">
        {slots.length === 0 ? (
          <div className="py-20 text-center text-gray-300 text-sm">予約可能な枠がありません</div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {slots.map((slot, i) => {
              const status = getSlotStatus(slot.start, slot.end);
              const isDisabled = status !== "available";

              return (
                <button
                  key={i}
                  disabled={isDisabled}
                  onClick={() => handleSelect(slot.start, slot.end)}
                  className={cn(
                    "py-3 rounded-lg text-sm font-bold border transition-all",
                    status === "available"
                      ? "border-cyan-100 text-cyan-700 hover:bg-cyan-50 active:scale-95"
                      : "bg-gray-50 border-transparent text-gray-300 cursor-not-allowed"
                  )}
                >
                  {slot.start.format("HH:mm")}
                  {status === "reserved" && <span className="block text-[8px] font-normal">予約済</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}