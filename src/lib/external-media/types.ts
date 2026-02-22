export type ExternalDiaryPayload = {
  shopId: string
  girlId: string
  diaryId: string
}

export interface ExternalDiaryPoster {
  postDiary(payload: ExternalDiaryPayload): Promise<void>
}
