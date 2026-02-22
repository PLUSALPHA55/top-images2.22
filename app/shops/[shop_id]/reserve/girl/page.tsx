"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import dayjs from "dayjs";
import { getSupabaseBrowser } from "@/lib/supabase/browser"; // ★ 追加

export default function GirlSelectPage() {
  const router = useRouter();
  const { shop_id } = useParams<{ shop_id: string }>(); // ★ 型を明示
  const params = useSearchParams();
  const supabase = getSupabaseBrowser(); // ★ 追加

  const course_id = params.get("course_id");

  const [girls, setGirls] = useState<any[]>([]);
  const [course, setCourse] = useState<any>(null);
  const [shiftsToday, setShiftsToday] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const NO_IMAGE =
    "https://fuuakwurtnsfdtfmwfqk.supabase.co/storage/v1/object/public/assets/noimage.webp";

  // -----------------------------
  // 女性一覧 + コース情報 + 今日の出勤状況
  // -----------------------------
  useEffect(() => {
    if (!course_id || !shop_id) return;

    const load = async () => {
      // コース取得
      const { data: courseData } = await supabase
        .from("courses")
        .select("*")
        .eq("id", course_id)
        .maybeSingle();

      setCourse(courseData);

      // 女性取得
      const { data: girlsData } = await supabase
        .from("girls")
        .select("*")
        .eq("shop_id", shop_id)
        .order("name");

      // 今日の日付
      const today = dayjs().format("YYYY-MM-DD");

      // 今日の出勤
      const { data: shiftData } = await supabase
        .from("shifts")
        .select("*")
        .gte("start_time", `${today} 00:00`)
        .lte("end_time", `${today} 23:59`);

      setGirls(girlsData || []);
      setShiftsToday(shiftData || []);
      setLoading(false);
    };

    load();
  }, [course_id, shop_id, supabase]);

  if (loading) return <div className="p-6">読み込み中...</div>;
  if (!course)
    return <div className="p-6">コース情報が取得できませんでした。</div>;

  // 今日出勤しているか
  const isWorkingToday = (girlId: string) =>
    shiftsToday.some((s) => s.therapist_id === girlId);

  // 並び替え（本日出勤 → それ以外）
  const sortedGirls = [...girls].sort((a, b) => {
    const A = isWorkingToday(a.id) ? 1 : 0;
    const B = isWorkingToday(b.id) ? 1 : 0;
    return B - A;
  });

  return (
    <div className="p-6 max-w-md mx-auto">
      <h1 className="text-xl font-bold mb-4 text-center">
        セラピストを選択（{course.name}）
      </h1>

      <div className="flex flex-col gap-4">
        {sortedGirls.map((girl) => (
          <button
            key={girl.id}
            className="
              w-full bg-white border p-4 rounded-xl shadow 
              flex items-center gap-4 hover:bg-green-50 transition
            "
            onClick={() =>
              router.push(
                `/shops/${shop_id}/reserve/time?course_id=${course_id}&girl_id=${girl.id}`
              )
            }
          >
            <img
              src={girl.avatar_url || NO_IMAGE}
              className="w-16 h-16 rounded-full object-cover border"
            />

            <div className="flex flex-col">
              <div className="text-lg font-bold">{girl.name}</div>

              {isWorkingToday(girl.id) ? (
                <span className="text-xs bg-red-500 text-white px-2 py-1 rounded mt-1 w-fit">
                  本日出勤
                </span>
              ) : (
                <span className="text-xs text-gray-400 mt-1">出勤なし</span>
              )}
            </div>
          </button>
        ))}
      </div>

      {/* 戻る */}
      <button
        onClick={() => router.push(`/shops/${shop_id}/reserve/course`)}
        className="px-6 py-3 bg-white border border-green-500 text-green-600 font-bold rounded-xl shadow hover:bg-green-50 active:bg-green-100 transition"
      >
        ← コース選択に戻る
      </button>
    </div>
  );
}
