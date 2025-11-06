'use client'

import { useState, useRef, useEffect } from 'react'

interface RoomCodeInputProps {
  onJoin: (code: string) => void
  disabled: boolean
}

export default function RoomCodeInput({ onJoin, disabled }: RoomCodeInputProps) {
  const [code, setCode] = useState(['', '', '', '', '', ''])
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    inputRefs.current[0]?.focus()
  }, [])

  const handleChange = (index: number, value: string) => {
    if (value.length > 1) return
    if (!/^\d*$/.test(value)) return

    const newCode = [...code]
    newCode[index] = value
    setCode(newCode)

    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }

    if (newCode.every((digit) => digit !== '') && newCode.join('').length === 6) {
      onJoin(newCode.join(''))
    }
  }

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !code[index] && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault()
    const pastedData = e.clipboardData.getData('text').trim().slice(0, 6)
    if (/^\d{6}$/.test(pastedData)) {
      const newCode = pastedData.split('')
      setCode(newCode)
      onJoin(pastedData)
    }
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex gap-2 sm:gap-2.5 md:gap-3 justify-center flex-wrap sm:flex-nowrap" onPaste={handlePaste}>
        {code.map((digit, index) => (
          <div key={index} className="relative flex-shrink-0">
            <input
              ref={(el) => { inputRefs.current[index] = el }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              disabled={disabled}
              className="w-10 h-12 sm:w-11 sm:h-14 md:w-14 md:h-16 text-center text-xl sm:text-2xl md:text-3xl font-mono font-bold bg-gradient-to-br from-dark-surface via-dark-card to-dark-surface border-2 border-dark-border rounded-lg sm:rounded-xl text-indigo-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl hover:shadow-indigo-500/20 disabled:hover:shadow-lg"
              style={{
                animationDelay: `${index * 0.05}s`
              }}
            />
            {digit && (
              <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/20 to-purple-500/20 rounded-lg sm:rounded-xl pointer-events-none"></div>
            )}
          </div>
        ))}
      </div>
      <button
        onClick={() => onJoin(code.join(''))}
        disabled={disabled || code.join('').length !== 6}
        className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-semibold py-3 sm:py-3.5 px-4 sm:px-6 rounded-lg sm:rounded-xl transition-all glow disabled:opacity-50 disabled:cursor-not-allowed shadow-lg disabled:hover:from-indigo-600 disabled:hover:to-purple-600 text-sm sm:text-base"
      >
        Join Room
      </button>
    </div>
  )
}

