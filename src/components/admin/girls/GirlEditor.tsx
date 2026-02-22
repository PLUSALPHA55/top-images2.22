'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState, type CSSProperties } from 'react'
import { useGirlForm, type GirlFormDraft } from '@/hooks/admin/girls/useGirlForm'
import { useGirlImages } from '@/hooks/admin/girls/useGirlImages'
import { useGirlOptions, type GirlOptionItem } from '@/hooks/admin/girls/useGirlOptions'
import { useGirlSave } from '@/hooks/admin/girls/useGirlSave'
import { QRCodeSVG } from 'qrcode.react'

// ✅ 修正④：UI用の型は optional を許容し、実態と整合させる
type ImageForUI = {
  id?: string
  image_url: string
  previewUrl?: string
  status?: 'new' | 'existing' | 'remove'
}

export default function GirlEditor({ girlId, initialForm, initialImages, onClose }: { girlId: string, initialForm: GirlFormDraft, initialImages: any[], onClose?: () => void }) {
  const router = useRouter()
  const { form, setField, setNumberField } = useGirlForm(initialForm)
  const { images, addFiles, remove, reorder, uploadAndGetPayload } = useGirlImages(initialImages)
  const { options, toggle: toggleOption, getPayload: getOptionsPayload } = useGirlOptions(girlId)
  const { save, status } = useGirlSave()
  
  const [saveError, setSaveError] = useState<string | null>(null)
  const [dragIdx, setDragIdx] = useState<number | null>(null)
  const [showQrModal, setShowQrModal] = useState(false)

  // ✅ 修正④：UI不変・型安全なフィルタリング（id不問）
 const activeImages = useMemo(() => {
  return images
    .filter((img) => img.status !== 'remove')
    .slice(0, 5)
}, [images])

  const handleBack = () => onClose ? onClose() : router.push('/admin/girls')

  const himeDecoUrl = typeof window !== 'undefined' && form.hime_deco_token
    ? `${window.location.origin}/hime-deco/${form.hime_deco_token}`
    : ''

  const onSave = async () => {
    setSaveError(null)
    try {
      const uploadedImages = await uploadAndGetPayload()
      
      // ✅ 修正①：キャストを禁止し、DTOとして必要なプロパティのみを抽出
      const imagePayload = uploadedImages
        .filter((img: any): img is { image_url: string } => 
          typeof img === 'object' && 
          img !== null && 
          'image_url' in img &&
          (!('status' in img) || img.status !== 'remove')
        )
        .map((img, idx) => ({
          image_url: img.image_url,
          sort_order: idx
        }))
      
      const ok = await save({ 
        girlId, 
        form, 
        images: imagePayload, 
        options: getOptionsPayload() 
      })
      
      if (ok) handleBack()
    } catch (e: any) { 
      setSaveError(e?.message || '保存に失敗しました') 
    }
  }

  const sectionTitle: CSSProperties = { fontSize: '15px', fontWeight: 'bold', margin: '32px 0 16px', borderBottom: '2px solid #f0f0f0', paddingBottom: '8px', color: '#333' }
  const labelStyle: CSSProperties = { fontSize: '12px', fontWeight: 'bold', display: 'block', marginBottom: '6px', color: '#666' }
  const inputStyle: CSSProperties = { width: '100%', padding: '10px', border: '1px solid #ddd', borderRadius: '8px', fontSize: '14px', boxSizing: 'border-box' }

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '20px', background: '#fff', borderRadius: '12px' }}>
      <h2 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '20px' }}>キャストプロフィール編集</h2>

      <h3 style={sectionTitle}>写真管理（ドラッグで順序変更）</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '10px', marginBottom: '15px' }}>
        {Array.from({ length: 5 }).map((_, idx) => {
          const img = activeImages[idx]
          return (
            <div key={img?.id ?? `empty-${idx}`} draggable={!!img} onDragStart={() => setDragIdx(idx)} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (dragIdx !== null && dragIdx !== idx) reorder(dragIdx, idx); setDragIdx(null); }} style={{ aspectRatio: '3/4', background: '#f9f9f9', borderRadius: '8px', border: '1px solid #eee', position: 'relative', overflow: 'hidden', cursor: img ? 'grab' : 'default' }}>
              {img ? (
                <>
                  <img src={img.previewUrl ?? img.image_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />
                  <button onClick={() => img.id && remove(img.id)} style={{ position: 'absolute', top: '4px', right: '4px', background: 'rgba(0,0,0,0.6)', color: '#fff', border: 'none', borderRadius: '50%', width: '20px', height: '20px', cursor: 'pointer' }}>×</button>
                </>
              ) : <div style={{ fontSize: '10px', color: '#ccc', textAlign: 'center', marginTop: '40%' }}>Empty</div>}
            </div>
          )
        })}
      </div>
      <input type="file" multiple accept="image/*" onChange={(e) => e.target.files && addFiles(e.target.files)} style={{ fontSize: '12px' }} />

      <h3 style={sectionTitle}>基本情報</h3>
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '15px', marginBottom: '15px' }}>
        <div>
          <label style={labelStyle}>名前</label>
          <input style={inputStyle} value={form.name} onChange={(e) => setField('name', e.target.value)} />
        </div>
        <div>
          <label style={labelStyle}>年齢</label>
          <select style={inputStyle} value={form.age || ''} onChange={(e) => setNumberField('age', e.target.value)}>
            <option value="">非公開</option>
            {Array.from({ length: 33 }, (_, i) => i + 18).map(v => <option key={v} value={v}>{v}歳</option>)}
          </select>
        </div>
      </div>
      <div style={{ marginBottom: '15px' }}>
        <label style={labelStyle}>コメント</label>
        <textarea style={{ ...inputStyle, height: '100px', resize: 'vertical' }} value={form.comment || ''} onChange={(e) => setField('comment', e.target.value)} placeholder="紹介文を入力（右下で枠を広げられます）" />
      </div>

      <h3 style={sectionTitle}>スタイル</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', marginBottom: '15px' }}>
        {[
          { label: '身長', key: 'height' as const },
          { label: 'バスト', key: 'bust' as const },
          { label: 'ウエスト', key: 'waist' as const },
          { label: 'ヒップ', key: 'hip' as const }
        ].map((f) => (
          <div key={f.key}>
            <label style={labelStyle}>{f.label}</label>
            <input type="number" style={inputStyle} value={form[f.key] || ''} onChange={(e) => setNumberField(f.key, e.target.value)} placeholder="0" />
          </div>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px' }}>
        <div>
          <label style={labelStyle}>カップ数</label>
          <select style={inputStyle} value={form.cup || ''} onChange={(e) => setField('cup', e.target.value)}>
            <option value="">選択</option>
            {['A','B','C','D','E','F','G','H','I','J','K'].map(c => <option key={c} value={`${c}カップ`}>{c}カップ</option>)}
          </select>
        </div>
        <div>
          <label style={labelStyle}>血液型</label>
          <select style={inputStyle} value={form.blood_type || ''} onChange={(e) => setField('blood_type', e.target.value)}>
            <option value="">選択</option>
            {['A型','B型','O型','AB型','不明'].map(b => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
      </div>

      <h3 style={sectionTitle}>任意プロフィール</h3>
      {[
        { label: '得意な施術', key: 'skill' as const },
        { label: '趣味・特技', key: 'hobby' as const },
        { label: '好きな食べ物', key: 'favorite_food' as const },
        { label: '好きな男性のタイプ', key: 'favorite_type' as const },
        { label: '似ている芸能人', key: 'lookalike' as const },
        { label: '休日の日は何してる？', key: 'holiday_activity' as const },
      ].map((f) => (
        <div key={f.key} style={{ marginBottom: '12px' }}>
          <label style={labelStyle}>{f.label}</label>
          <input style={inputStyle} value={form[f.key] || ''} onChange={(e) => setField(f.key, e.target.value)} />
        </div>
      ))}

      <h3 style={sectionTitle}>ブログ・SNS</h3>
      {[
        { label: '外部ブログURL', key: 'blog_url' as const, placeholder: 'http://...' },
        { label: 'X (旧Twitter) URL', key: 'x_id' as const, placeholder: 'https://x.com/...' },
        { label: 'Instagram URL', key: 'instagram_id' as const, placeholder: 'https://instagram.com/...' },
      ].map((f) => (
        <div key={f.key} style={{ marginBottom: '12px' }}>
          <label style={labelStyle}>{f.label}</label>
          <input style={inputStyle} value={form[f.key] || ''} onChange={(e) => setField(f.key, e.target.value)} placeholder={f.placeholder} />
        </div>
      ))}

      <h3 style={sectionTitle}>対応オプション</h3>
      {options.length === 0 ? (
        <p style={{ color: '#999', fontSize: '13px', padding: '10px' }}>お店で設定してるオプションはありません。</p>
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', padding: '15px', background: '#f5f7ff', borderRadius: '8px' }}>
          {options.map((opt: GirlOptionItem) => (
            <label key={opt.id} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 12px', background: opt.selected ? '#4477ff' : '#fff', color: opt.selected ? '#fff' : '#666', borderRadius: '20px', border: '1px solid #ddd', cursor: 'pointer' }}>
              <input type="checkbox" checked={opt.selected} onChange={() => toggleOption(opt.id)} style={{ display: 'none' }} />
              {opt.name}
            </label>
          ))}
        </div>
      )}

      <h3 style={sectionTitle}>姫デコ設定</h3>
      <div style={{ border: '2px solid', borderColor: form.hime_deco_enabled ? '#ff8da1' : '#eee', padding: '20px', borderRadius: '12px', background: form.hime_deco_enabled ? '#fff5f7' : '#fafafa', transition: '0.3s' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
          <input type="checkbox" checked={form.hime_deco_enabled} onChange={(e) => setField('hime_deco_enabled', e.target.checked)} style={{ width: '22px', height: '22px' }} />
          <span style={{ fontWeight: 'bold', fontSize: '16px', color: form.hime_deco_enabled ? '#e91e63' : '#333' }}>姫デコ機能を有効にする</span>
        </label>
        {form.hime_deco_enabled && form.hime_deco_token && (
          <button onClick={() => setShowQrModal(true)} style={{ marginTop: '15px', padding: '12px', width: '100%', border: '1px dashed #ff8da1', background: '#fff', borderRadius: '8px', color: '#e91e63', fontWeight: 'bold', cursor: 'pointer' }}>✨ 設定完了！ここをタップしてQRコードを表示</button>
        )}
      </div>

      <div style={{ marginTop: '40px', display: 'flex', flexDirection: 'column', gap: '12px', paddingBottom: '50px' }}>
        <button onClick={onSave} disabled={status === 'saving'} style={{ width: '100%', padding: '18px', background: '#111', color: '#fff', border: 'none', borderRadius: '12px', fontWeight: 'bold', fontSize: '16px', cursor: 'pointer' }}>
          {status === 'saving' ? '保存中...' : 'プロフィールを更新する'}
        </button>
        <button onClick={handleBack} style={{ width: '100%', padding: '14px', background: '#fff', color: '#666', border: '1px solid #ddd', borderRadius: '12px', fontWeight: 'bold', cursor: 'pointer' }}>キャンセル</button>
        {saveError && <p style={{ color: '#e53e3e', textAlign: 'center', marginTop: '12px' }}>{saveError}</p>}
      </div>

      {showQrModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div style={{ background: '#fff', width: '100%', maxWidth: '400px', borderRadius: '24px', padding: '30px', textAlign: 'center', position: 'relative' }}>
            <button onClick={() => setShowQrModal(false)} style={{ position: 'absolute', top: '15px', right: '15px', fontSize: '24px', border: 'none', background: 'none' }}>✕</button>
            <h4 style={{ marginBottom: '10px', fontWeight: 'bold', color: '#e91e63' }}>姫デコ専用QR</h4>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px', padding: '15px', border: '1px solid #eee', borderRadius: '12px' }}>
              <QRCodeSVG value={himeDecoUrl} size={220} />
            </div>
            <button onClick={() => { navigator.clipboard.writeText(himeDecoUrl); alert('URLをコピーしました'); }} style={{ width: '100%', padding: '12px', borderRadius: '8px', border: 'none', background: '#e91e63', color: '#fff', fontWeight: 'bold' }}>URLをコピーする</button>
          </div>
        </div>
      )}
    </div>
  )
}