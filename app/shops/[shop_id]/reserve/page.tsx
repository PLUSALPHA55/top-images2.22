"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { getSupabaseBrowser } from "@/lib/supabase/browser";

export default function ShopReserveTopPage() {
  const { shop_id } = useParams<{ shop_id: string }>();
  const searchParams = useSearchParams(); // ★ 追加
  const router = useRouter();
  const supabase = getSupabaseBrowser();

  const dtrKey = searchParams.get("dtr_key"); // ★ 追加

  const [shop, setShop] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!shop_id) return;

    const load = async () => {
      const { data } = await supabase
        .from("shops")
        .select("*")
        .eq("id", shop_id)
        .maybeSingle();

      setShop(data);
      setLoading(false);
    };

    load();
  }, [shop_id, supabase]);

  if (loading) return <div className="p-6">読み込み中...</div>;
  if (!shop) return <div className="p-6">店舗情報が存在しません。</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">{shop.name}</h1>
      <p className="text-gray-600 mb-6">{shop.address}</p>

      <button
        onClick={() =>
          router.push(
            `/shops/${shop_id}/reserve/course${dtrKey ? `?dtr_key=${dtrKey}` : ""}`
          )
        }
        className="w-full bg-green-600 text-white py-3 rounded-xl text-lg"
      >
        予約をはじめる
      </button>
    </div>
  );
}
