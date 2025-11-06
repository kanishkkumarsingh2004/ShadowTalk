'use client'

interface JoinRequestModalProps {
  onAccept: () => void
  onReject: () => void
}

export default function JoinRequestModal({ onAccept, onReject }: JoinRequestModalProps) {
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-50 slide-in">
      <div className="bg-gradient-to-br from-dark-card via-dark-surface to-dark-card border-2 border-indigo-500/30 rounded-2xl p-10 max-w-md w-full mx-4 glow-strong shadow-2xl relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 via-purple-500/5 to-pink-500/5"></div>
        <div className="relative z-10 text-center space-y-8">
          <div className="relative inline-block">
            <div className="w-20 h-20 bg-gradient-to-br from-indigo-500/30 to-purple-500/30 rounded-full flex items-center justify-center mx-auto border-2 border-indigo-500/50 float">
              <svg
                className="w-10 h-10 text-indigo-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
                />
              </svg>
            </div>
            <div className="absolute -inset-2 bg-indigo-500/20 rounded-full blur-xl -z-10"></div>
          </div>
          <div className="space-y-2">
            <h3 className="text-3xl font-black bg-gradient-to-r from-indigo-300 to-purple-300 bg-clip-text text-transparent">
              Join Request
            </h3>
            <p className="text-gray-400 text-lg">
              Someone wants to join your chat room
            </p>
          </div>
          <div className="flex gap-4 pt-4">
            <button
              onClick={onReject}
              className="flex-1 px-6 py-3.5 bg-gradient-to-r from-dark-surface to-dark-card hover:from-red-600/20 hover:to-red-500/20 border-2 border-dark-border hover:border-red-500/50 text-gray-300 hover:text-red-400 rounded-xl transition-all font-semibold shadow-lg"
            >
              Reject
            </button>
            <button
              onClick={onAccept}
              className="flex-1 px-6 py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-xl transition-all glow font-semibold shadow-lg"
            >
              Accept
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

