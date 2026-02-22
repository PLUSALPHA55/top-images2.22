"use client";

import { useSearchParams, useRouter, useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/browser";
import { formatReservationTime } from "@/lib/formatters/formatReservationTime";

export default function ConfirmPage() {
  const router = useRouter();
  const search = useSearchParams();
  const params = useParams();
  const supabase = getSupabaseBrowser();

  const shop_id = params.shop_id as string;
  const course_id = search.get("course_id");
  const girl_id = search.get("girl_id");
  const start = search.get("start"); // UTC ISO String
  const end = search.get("end");     // UTC ISO String

  const [course, setCourse] = useState<any>(null);
  const [girl, setGirl] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // 🔴 昇格したフォーマッターを使用
  const jst = formatReservationTime(start, end);

  useEffect(() => {
    if (!course_id || !girl_id) return;
    const load = async () => {
      const [c, g] = await Promise.all([
        supabase.from("courses").select("*").eq("id", course_id).maybeSingle(),
        supabase.from("girls").select("*").eq("id", girl_id).maybeSingle()
      ]);
      setCourse(c.data);
      setGirl(g.data);
      setLoading(false);
    };
    load();
  }, [course_id, girl_id, supabase]);

  const onReserve = async () => {
    if (!start || !end || !course || !girl) return;

    const total_price = course.base_price ?? 0;

    const payload = {
      shop_id,
      girl_id,
      course_id,
      course_name: course.name,
      // TODO: 認証実装後に実IDへ差し替え
      customer_id: "00000000-0000-0000-0000-000000000000", 

      price: total_price,
      total_price: total_price,
      option_price: 0,

      start_time: start, // 憲法：無加工UTC
      end_time: end,

      status: "pending",
      display_status: "pending",
      channel: "web",
      
      option_ids: {},
      created_at: new Date().toISOString(),
    };

    console.log("🚀 Payload Check:", payload);

    const { error } = await supabase.from("reservations").insert(payload);

    if (error) {
      console.error("❌ Insert Error:", error);
      alert(`保存失敗: ${error.message}`);
      return;
    }

    // 完了ページへ
    router.push(`/shops/${shop_id}/reserve/complete?${search.toString()}&total=${total_price}`);
  };

  if (loading) return <div className="p-6 text-center">読み込み中...</div>;

  return (
    <div className="p-6 max-w-md mx-auto">
      <h1 className="text-2xl font-bold text-green-700 text-center mb-6">予約内容の確認</h1>
      
      <div className="bg-white border rounded-xl shadow p-6 space-y-4">
        <div>
          <label className="text-xs text-gray-400">セラピスト</label>
          <p className="font-bold text-lg">{girl.name}</p>
        </div>

        <div>
          <label className="text-xs text-gray-400">予約日時</label>
          <p className="font-bold text-gray-700">
            {jst.date}（{jst.weekday}）
            <span className="ml-2 text-xl text-green-600 font-black">
              {jst.time}
            </span>
          </p>
        </div>

        <div className="pt-4 border-t flex justify-between items-end">
          <span className="text-gray-500 font-medium">合計金額</span>
          <span className="text-3xl font-black text-green-700 tracking-tighter">
            ¥{Number(course.base_price).toLocaleString()}
          </span>
        </div>
      </div>

      <button
        onClick={onReserve}
        className="w-full mt-6 py-4 bg-green-600 text-white font-bold rounded-2xl shadow-lg active:scale-95 transition-all text-lg"
      >
        予約を確定する
      </button>
    </div>
  );
}