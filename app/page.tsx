'use client'

import { useEffect, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import ChatInterface from '@/components/ChatInterface'
import RoomCodeInput from '@/components/RoomCodeInput'
import JoinRequestModal from '@/components/JoinRequestModal'

export default function Home() {
  const [socket, setSocket] = useState<Socket | null>(null)
  const [sessionId, setSessionId] = useState<string>('')
  const [roomCode, setRoomCode] = useState<string>('')
  const [isConnected, setIsConnected] = useState(false)
  const [joinRequest, setJoinRequest] = useState<{
    userId: string
    sessionId: string
  } | null>(null)
  const [connectedUserId, setConnectedUserId] = useState<string>('')
  const [onlineUsers, setOnlineUsers] = useState<number>(0)

  useEffect(() => {
    // Generate session ID on mount
    const newSessionId = `session_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`
    setSessionId(newSessionId)

    // Connect to Socket.io server
    const newSocket = io(process.env.NEXT_PUBLIC_SOCKET_URL || window.location.origin, {
      transports: ['websocket'],
      query: {
        sessionId: newSessionId,
      },
    })

    newSocket.on('connect', () => {
      console.log('Connected to server')
      setIsConnected(true)
      // Request initial user count
      newSocket.emit('getUserCount')
    })

    newSocket.on('disconnect', () => {
      console.log('Disconnected from server')
      setIsConnected(false)
    })

    newSocket.on('roomCreated', (data: { roomCode: string }) => {
      setRoomCode(data.roomCode)
    })

    newSocket.on('joinRequest', (data: { userId: string, sessionId: string }) => {
      setJoinRequest(data)
    })

    newSocket.on('joinAccepted', (data: { userId: string, sessionId: string, roomCode: string }) => {
      setConnectedUserId(data.sessionId)
      setRoomCode(data.roomCode)
      setJoinRequest(null)
    })

    newSocket.on('joinRejected', () => {
      setJoinRequest(null)
      alert('Join request was rejected')
    })

    newSocket.on('userJoined', (data: { userId: string, sessionId: string }) => {
      setConnectedUserId(data.sessionId)
    })

    newSocket.on('userLeft', () => {
      setConnectedUserId('')
      setRoomCode('')
    })

    newSocket.on('roomNotFound', () => {
      alert('Room not found. Please check the code and try again.')
    })

    newSocket.on('roomFull', () => {
      alert('This room is already full. Only 2 users can join a room.')
    })

    newSocket.on('userCountUpdate', (data: { count: number }) => {
      setOnlineUsers(data.count)
    })

    setSocket(newSocket)

    return () => {
      newSocket.close()
    }
  }, [])

  const handleCreateRoom = () => {
    if (socket) {
      socket.emit('createRoom', { sessionId })
    }
  }

  const handleJoinRoom = (code: string) => {
    if (socket) {
      socket.emit('joinRoom', { roomCode: code, sessionId })
    }
  }

  const handleAcceptJoin = () => {
    if (socket && joinRequest) {
      socket.emit('acceptJoin', {
        requesterSessionId: joinRequest.sessionId,
        roomCode,
      })
      setJoinRequest(null)
    }
  }

  const handleRejectJoin = () => {
    if (socket && joinRequest) {
      socket.emit('rejectJoin', {
        requesterSessionId: joinRequest.sessionId,
        roomCode,
      })
      setJoinRequest(null)
    }
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-6 md:p-8 relative overflow-x-hidden">
      {/* Technical Background Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-64 h-64 sm:w-96 sm:h-96 bg-indigo-500/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-1/4 right-1/4 w-64 h-64 sm:w-96 sm:h-96 bg-purple-500/10 rounded-full blur-3xl"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-64 h-64 sm:w-96 sm:h-96 bg-blue-500/10 rounded-full blur-3xl"></div>
      </div>

      {/* Online Users Counter */}
      <div className="fixed top-3 right-3 sm:top-4 sm:right-4 z-20">
        <div className="bg-gradient-to-br from-dark-card via-dark-surface to-dark-card border-2 border-indigo-500/30 rounded-lg sm:rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 shadow-lg backdrop-blur-sm">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-green-400 pulse shadow-lg shadow-green-400/50 flex-shrink-0"></div>
            <span className="text-[10px] sm:text-xs text-gray-400 font-mono">Online:</span>
            <span className="text-xs sm:text-sm font-bold text-indigo-400 font-mono">{onlineUsers}</span>
          </div>
        </div>
      </div>

      <div className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6">
        {!connectedUserId ? (
          <div className="space-y-8 sm:space-y-10 md:space-y-12">
            <div className="text-center space-y-5 sm:space-y-6 md:space-y-8">
              <div className="relative inline-block">
                <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-black bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent glow-text mb-2 leading-tight">
                  Shadow<span className="text-indigo-300">Talk</span>
                </h1>
                <div className="absolute -inset-2 sm:-inset-4 bg-gradient-to-r from-indigo-600/20 via-purple-600/20 to-pink-600/20 blur-3xl rounded-full -z-10"></div>
              </div>
              <p className="text-gray-300 text-base sm:text-lg md:text-xl font-light">
                Secure Real-Time Communication
              </p>
              <div className="flex items-center justify-center gap-3 mt-5 sm:mt-6">
                <div className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full ${isConnected ? 'bg-green-400' : 'bg-red-400'} ${isConnected ? 'pulse' : ''} shadow-lg ${isConnected ? 'shadow-green-400/50' : 'shadow-red-400/50'}`}></div>
                <span className="text-xs sm:text-sm text-gray-400 font-medium">
                  {isConnected ? 'Connected' : 'Connecting...'}
                </span>
              </div>
            </div>

            <div className="grid sm:grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 md:gap-8 mt-10 sm:mt-12 md:mt-16">
              <div className="group bg-gradient-to-br from-dark-card via-dark-surface to-dark-card border-2 border-dark-border rounded-xl sm:rounded-2xl p-6 sm:p-8 md:p-10 hover:border-indigo-500/50 transition-all duration-300 shadow-xl hover:shadow-2xl hover:shadow-indigo-500/10 relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/0 via-purple-500/0 to-pink-500/0 group-hover:from-indigo-500/5 group-hover:via-purple-500/5 group-hover:to-pink-500/5 transition-all duration-300"></div>
                <div className="relative z-10 flex flex-col h-full">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 flex items-center justify-center mb-5 sm:mb-6 group-hover:scale-110 transition-transform duration-300 mx-auto">
                    <svg className="w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                  </div>
                  <h2 className="text-xl sm:text-2xl md:text-3xl font-bold mb-3 sm:mb-4 text-center bg-gradient-to-r from-indigo-300 to-purple-300 bg-clip-text text-transparent">Create Room</h2>
                  <p className="text-gray-400 mb-6 sm:mb-8 leading-relaxed text-sm sm:text-base text-center flex-grow">
                    Start a new chat session and get a 6-digit code to share
                  </p>
                  <button
                    onClick={handleCreateRoom}
                    disabled={!isConnected}
                    className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-semibold py-3 sm:py-3.5 md:py-4 px-4 sm:px-6 rounded-lg sm:rounded-xl transition-all glow disabled:opacity-50 disabled:cursor-not-allowed shadow-lg disabled:hover:from-indigo-600 disabled:hover:to-purple-600 text-sm sm:text-base mt-auto"
                  >
                    Create New Room
                  </button>
                </div>
              </div>

              <div className="group bg-gradient-to-br from-dark-card via-dark-surface to-dark-card border-2 border-dark-border rounded-xl sm:rounded-2xl p-6 sm:p-8 md:p-10 hover:border-indigo-500/50 transition-all duration-300 shadow-xl hover:shadow-2xl hover:shadow-indigo-500/10 relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/0 via-purple-500/0 to-pink-500/0 group-hover:from-indigo-500/5 group-hover:via-purple-500/5 group-hover:to-pink-500/5 transition-all duration-300"></div>
                <div className="relative z-10 flex flex-col h-full">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 border border-purple-500/30 flex items-center justify-center mb-5 sm:mb-6 group-hover:scale-110 transition-transform duration-300 mx-auto">
                    <svg className="w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                    </svg>
                  </div>
                  <h2 className="text-xl sm:text-2xl md:text-3xl font-bold mb-3 sm:mb-4 text-center bg-gradient-to-r from-purple-300 to-pink-300 bg-clip-text text-transparent">Join Room</h2>
                  <p className="text-gray-400 mb-6 sm:mb-8 leading-relaxed text-sm sm:text-base text-center flex-grow">
                    Enter a 6-digit code to join an existing chat
                  </p>
                  <div className="mt-auto">
                    <RoomCodeInput onJoin={handleJoinRoom} disabled={!isConnected} />
                  </div>
                </div>
              </div>
            </div>

            {roomCode && (
              <div className="mt-6 sm:mt-8 md:mt-10 bg-gradient-to-br from-dark-card via-indigo-500/10 to-dark-card border-2 border-indigo-500/30 rounded-xl sm:rounded-2xl p-6 sm:p-8 text-center shadow-2xl shadow-indigo-500/10 relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/0 via-purple-500/0 to-pink-500/0 animate-pulse"></div>
                <div className="relative z-10">
                  <div className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 bg-indigo-500/20 rounded-full border border-indigo-500/30 mb-3 sm:mb-4">
                    <div className="w-2 h-2 rounded-full bg-indigo-400 pulse"></div>
                    <p className="text-xs sm:text-sm text-indigo-300 font-medium">Waiting for connection...</p>
                  </div>
                  <p className="text-gray-400 mb-2 sm:mb-3 text-xs sm:text-sm uppercase tracking-wider">Your Room Code</p>
                  <div className="flex items-center justify-center gap-2 sm:gap-3 mb-3 sm:mb-4 flex-wrap">
                    {roomCode.split('').map((digit, index) => (
                      <div
                        key={index}
                        className="w-12 h-14 sm:w-14 sm:h-16 md:w-16 md:h-20 bg-gradient-to-br from-indigo-600/30 to-purple-600/30 border-2 border-indigo-500/50 rounded-lg sm:rounded-xl flex items-center justify-center text-2xl sm:text-3xl md:text-4xl font-mono font-bold text-indigo-300 glow-strong shadow-lg float"
                        style={{ animationDelay: `${index * 0.1}s` }}
                      >
                        {digit}
                      </div>
                    ))}
                  </div>
                  <p className="text-xs sm:text-sm text-gray-400 mt-4 sm:mt-6 px-4">
                    Share this code with the person you want to chat with
                  </p>
                </div>
              </div>
            )}
          </div>
        ) : connectedUserId ? (
          <ChatInterface socket={socket} sessionId={sessionId} roomCode={roomCode} />
        ) : null}
      </div>

      {joinRequest && (
        <JoinRequestModal
          onAccept={handleAcceptJoin}
          onReject={handleRejectJoin}
        />
      )}
    </main>
  )
}

