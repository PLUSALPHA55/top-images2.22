"use client";

import { useSearchParams, useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/browser";
import TimeSelect_v1 from "../../components/TimeSelect_v1";

export default function TimeSelectPage() {
  const params = useParams<{ shop_id: string }>();
  const search = useSearchParams();
  const supabase = getSupabaseBrowser();

  // -----------------------------
  // パラメータ取得
  // -----------------------------
const shop_id = params.shop_id;
const course_id = search.get("course_id");
const girl_id = search.get("girl_id"); // 任意
const dateParam = search.get("date");

console.log("🟢 TIME PAGE girl_id:", girl_id);

  if (!shop_id || !course_id) {
    return (
      <div className="p-6 text-center text-gray-500">
        不正なURLです
      </div>
    );
  }

  const [course, setCourse] = useState<any>(null);
  const [girl, setGirl] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // -----------------------------
  // 初期データ取得
  // -----------------------------
  useEffect(() => {
    const load = async () => {
      const { data: c } = await supabase
        .from("courses")
        .select("*")
        .eq("id", course_id)
        .maybeSingle();

      setCourse(c);

      if (girl_id) {
        const { data: g } = await supabase
          .from("girls")
          .select("*")
          .eq("id", girl_id)
          .maybeSingle();

        setGirl(g ?? null);
      } else {
        setGirl(null);
      }

      setLoading(false);
    };

    load();
  }, [course_id, girl_id, supabase]);

  if (loading || !course) {
    return (
      <div className="p-6 text-center text-gray-500">
        読み込み中...
      </div>
    );
  }

  return (
    <div className="p-4 max-w-md mx-auto pb-20">
      {/* 上部情報 */}
      <div className="mb-4 p-4 bg-white rounded-xl shadow text-center">
        <div className="text-gray-600">
          {course.duration_minutes} 分 / ¥
          {course.base_price?.toLocaleString()}
        </div>

        <div className="mt-2 text-lg font-bold text-green-700">
          {girl
            ? `セラピスト：${girl.name}`
            : "セラピスト：フリー（担当おまかせ）"}
        </div>
      </div>

      {/* 時間選択 */}
      <TimeSelect_v1
        girlId={girl_id ?? undefined}  // ← これに変更
        courseMinutes={course.duration_minutes}
        shopId={shop_id}
        course_id={course_id}
        initialDate={dateParam ?? undefined}   // ★ここが横スライド初期日
      />
    </div>
  );
}