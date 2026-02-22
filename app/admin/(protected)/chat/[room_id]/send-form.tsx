"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ChatSendForm({ roomId }: { roomId: string }) {
  const supabase = createClient();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const send = async () => {
    const msg = text.trim();
    if (!msg || sending) return;

    setSending(true);
    try {
      const { error } = await supabase.from("chat_messages").insert({
        room_id: roomId,
        sender_type: "admin",
        message: msg,
      });

      if (error) throw error;
      setText(""); // realtimeで増えるのでここはクリアだけ
    } catch (e) {
      console.error(e);
      alert("送信に失敗しました");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="p-3 border-t bg-white">
      <div className="flex gap-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="メッセージを入力..."
          className="flex-1 border rounded p-2 text-sm"
          rows={2}
          disabled={sending}
          onKeyDown={(e) => {
            // Enter送信（Shift+Enterで改行）
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <button
          onClick={send}
          disabled={sending || !text.trim()}
          className="px-4 py-2 rounded bg-blue-600 text-white text-sm disabled:opacity-50"
        >
          送信
        </button>
      </div>
      <div className="text-xs text-gray-500 mt-1">
        Enterで送信 / Shift+Enterで改行
      </div>
    </div>
  );
}
