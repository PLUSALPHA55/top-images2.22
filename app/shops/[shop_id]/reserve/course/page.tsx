"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getSupabaseBrowser } from "@/lib/supabase/browser";

type Course = {
  id: string;
  duration_minutes: number;
  base_price: number;
  sort_order: number;
  label?: string;
  is_active: boolean;
};

export default function CourseSelectPage() {
  const { shop_id } = useParams<{ shop_id: string }>();
  const router = useRouter();
  const supabase = getSupabaseBrowser();

  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!shop_id) return;

    const load = async () => {
      const { data, error } = await supabase
        .from("courses")
        .select(
          "id, duration_minutes, base_price, sort_order, label, is_active"
        )
        .eq("shop_id", shop_id)
        .eq("is_active", true)
        .order("sort_order", { ascending: true });

      if (error) {
        console.error(error);
        return;
      }

      setCourses(data ?? []);
      setLoading(false);
    };

    load();
  }, [shop_id, supabase]);

  if (loading) {
    return <div className="p-6 text-center">読み込み中...</div>;
  }

  if (courses.length === 0) {
    return (
      <div className="p-6 text-gray-600 text-center">
        コースが登録されていません。
      </div>
    );
  }

  return (
    <div className="p-5 max-w-md mx-auto">
      <h1 className="text-2xl font-bold mb-6 text-center text-green-700">
        コースを選択
      </h1>

      <div className="flex flex-col gap-4">
        {courses.map((course) => (
          <button
            key={course.id}
            onClick={() =>
              router.push(
                `/shops/${shop_id}/reserve/girl?course_id=${course.id}`
              )
            }
            className="
              w-full px-4 py-5 
              bg-white border border-green-300 
              rounded-xl shadow-md 
              hover:bg-green-50 active:bg-green-100 
              transition-all
              text-center
            "
          >
            {/* ラベル（1段目） */}
            {course.label && (
              <div className="text-sm text-gray-500 mb-1">
                【{course.label}】
              </div>
            )}

            {/* 分＋価格（横並び） */}
            <div className="flex justify-center items-center gap-4 text-lg font-medium text-gray-800">
              <span>{course.duration_minutes}分</span>

              {course.base_price ? (
                <span className="font-bold text-green-600">
                  ¥{course.base_price.toLocaleString()}
                </span>
              ) : (
                <span className="text-gray-400">(料金未設定)</span>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}