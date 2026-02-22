"use client";

import { useSearchParams, useParams, useRouter } from "next/navigation";
import { formatReservationTime } from "@/lib/formatters/formatReservationTime";

const nominationList: Record<string, { label: string; price: number }> = {
  first: { label: "初指名", price: 1000 },
  repeat: { label: "本指名", price: 2000 },
};

const optionList: Record<string, { label: string; price: number }> = {
  dense: { label: "密着", price: 2000 },
  costume: { label: "特別衣装", price: 2000 },
  oil: { label: "極液オイル", price: 3000 },
};

export default function ReserveCompletePage() {
  const search = useSearchParams();
  const params = useParams();
  const router = useRouter();

  const girl_name = search.get("girl_name") ?? "セラピスト";
  const course_name = search.get("course_name") ?? "未設定";
  const course_price = Number(search.get("course_price") ?? 0);
  const nominationKey = search.get("nomination") ?? "";
  const extrasRaw = search.get("extras") ?? "";
  const total = Number(search.get("total") ?? 0);
  const start = search.get("start");
  const end = search.get("end");

  // ✅ 共通フォーマッターでJST表示情報を取得
  const jst = formatReservationTime(start, end);

  const extras = extrasRaw.length > 0 ? extrasRaw.split(",") : [];

  return (
    <div className="p-6 max-w-md mx-auto text-center pb-20">
      <div className="mb-8">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-green-100 rounded-full mb-4">
          <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h1 className="text-2xl text-gray-800 font-bold">予約の送信が完了しました</h1>
        <p className="text-sm text-gray-500 mt-2">
          店舗からの折り返し連絡をもって<br />正式に予約確定となります。
        </p>
      </div>

      <div className="bg-white border border-gray-100 rounded-3xl shadow-sm p-6 mb-8 text-left">
        <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4 border-b pb-2">Reservation Details</h2>

        <div className="mb-6">
          <div className="text-gray-400 text-xs mb-1">予約日時</div>
          {jst.date ? (
            <div className="text-lg font-bold text-gray-800">
              {jst.date}（{jst.weekday}）
              <div className="text-2xl text-green-600">
                {jst.time}
              </div>
            </div>
          ) : (
            <div className="text-gray-400">不明</div>
          )}
        </div>

        <div className="mb-4">
          <div className="text-gray-400 text-xs mb-1">セラピスト</div>
          <div className="text-lg font-bold text-gray-800">{girl_name}</div>
        </div>

        <div className="mb-4">
          <div className="text-gray-400 text-xs mb-1">コース</div>
          <div className="text-lg font-bold text-gray-800">{course_name}</div>
          <div className="text-sm text-gray-500">¥{course_price.toLocaleString()}</div>
        </div>

        <div className="grid grid-cols-2 gap-4 mt-6 pt-6 border-t border-gray-50">
          <div>
            <div className="text-gray-400 text-xs mb-1">指名</div>
            {nominationList[nominationKey] ? (
              <div className="font-bold text-gray-800 text-sm">
                {nominationList[nominationKey].label}
              </div>
            ) : (
              <div className="text-gray-400 text-sm">なし</div>
            )}
          </div>

          <div>
            <div className="text-gray-400 text-xs mb-1">オプション</div>
            {extras.length > 0 ? (
              <div className="flex flex-col gap-1">
                {extras.map((key) =>
                  optionList[key] ? (
                    <div key={key} className="font-bold text-gray-800 text-sm">
                      {optionList[key].label}
                    </div>
                  ) : null
                )}
              </div>
            ) : (
              <div className="text-gray-400 text-sm">なし</div>
            )}
          </div>
        </div>

        <div className="mt-8 py-4 bg-gray-50 rounded-2xl text-center border border-gray-100">
          <div className="text-gray-400 text-xs mb-1 font-medium">お支払い合計</div>
          <div className="text-3xl font-black text-gray-800">
            <span className="text-lg mr-1 italic">¥</span>
            {total.toLocaleString()}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <button
          onClick={() => router.push(`/shops/${params.shop_id}`)}
          className="w-full py-4 bg-gray-900 text-white font-bold rounded-2xl shadow-lg hover:bg-black transition-all"
        >
          ホームへ戻る
        </button>
      </div>
    </div>
  );
}