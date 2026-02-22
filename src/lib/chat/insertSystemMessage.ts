export async function insertSystemMessage(
  supabase: any,
  roomId: string,
  content: string
) {
  await supabase.from('chat_messages').insert({
    room_id: roomId,
    sender_type: 'system',
    message: content, // ★ content ではなく message
  })
}
