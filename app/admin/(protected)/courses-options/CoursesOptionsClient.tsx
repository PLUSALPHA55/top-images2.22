'use client'

import { useState } from 'react'

import CoursesTab from './courses/CoursesTab'
import NominationFeesTab from './nomination-fees/NominationFeesTab'
import ExtensionsTab from './extensions/ExtensionsTab'
import OptionsTab from './options/OptionsTab'

/* =========================
   Tab Keys
========================= */
export type TabKey =
  | 'courses'
  | 'nomination'
  | 'extensions'
  | 'options'

const TABS: { key: TabKey; label: string }[] = [
  { key: 'courses', label: 'コース' },
  { key: 'nomination', label: '指名料' },
  { key: 'extensions', label: '延長' },
  { key: 'options', label: '店舗専用オプション' },
]

/* =========================
   Main Component
========================= */
export default function CoursesOptionsClient() {
  const [activeTab, setActiveTab] = useState<TabKey>('courses')

  const renderContent = () => {
    switch (activeTab) {
      case 'courses':
        return <CoursesTab />

      case 'nomination':
  return <NominationFeesTab />

      case 'extensions':
        return <ExtensionsTab />

      case 'options':
        return <OptionsTab />

      default:
        return null
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-bold text-gray-900">
          コース・料金・オプション
        </h1>
        <p className="text-sm text-gray-500">
          予約時に使用されるコース・料金・オプションを管理します
        </p>
      </header>

      {/* Tabs */}
      <nav className="flex gap-2 border-b border-gray-200">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key

          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={[
                'px-4 py-2 text-sm font-bold transition-all relative',
                isActive
                  ? 'text-black'
                  : 'text-gray-400 hover:text-gray-600',
              ].join(' ')}
            >
              {tab.label}

              {isActive && (
                <div className="absolute bottom-0 left-0 w-full h-0.5 bg-black" />
              )}
            </button>
          )
        })}
      </nav>

      {/* Content */}
      <section className="min-h-[400px] animate-in fade-in duration-300">
        {renderContent()}
      </section>
    </div>
  )
}