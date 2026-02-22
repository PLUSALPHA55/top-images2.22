"use client";

import { useSearchParams, useRouter, useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/browser";

import TimeSelect_v1 from "../../components/TimeSelect_v1";

export default function TimeSelectPage() {
  const router = useRouter();
  const params = useParams<{ shop_id: string }>();
  const search = useSearchParams();

  const supabase = getSupabaseBrowser();

  // -----------------------------
  // パラメータ取得
  // -----------------------------
  const shop_id = params.shop_id;
  const course_id = search.get("course_id");
  const girl_id = search.get("girl_id");

  // 必須パラメータ欠如時は何も描画しない
  if (!shop_id || !course_id || !girl_id) {
    return <div className="p-6 text-center text-gray-500">不正なURLです</div>;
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

      const { data: g } = await supabase
        .from("girls")
        .select("*")
        .eq("id", girl_id)
        .maybeSingle();

      setCourse(c);
      setGirl(g);
      setLoading(false);
    };

    load();
  }, [course_id, girl_id, supabase]);

  if (loading || !course || !girl) {
    return <div className="p-6 text-center text-gray-500">読み込み中...</div>;
  }

  // -----------------------------
  // UI
  // -----------------------------
  return (
    <div className="p-4 max-w-md mx-auto pb-20">
      {/* 上部情報 */}
      <div className="mb-4 p-4 bg-white rounded-xl shadow text-center">
        <div className="text-lg font-bold text-green-700">
          {course.name}
        </div>

        <div className="text-gray-600">
          {course.duration_minutes} 分 / ¥
          {course.base_price?.toLocaleString()}
        </div>

        <div className="mt-2 text-lg font-bold text-green-700">
          セラピスト：{girl.name}
        </div>
      </div>

      {/* ▼ 時間選択 */}
      <TimeSelect_v1
        girlId={girl_id}
        courseMinutes={course.duration_minutes}
        shopId={shop_id}
        course_id={course_id}
      />
    </div>
  );
}