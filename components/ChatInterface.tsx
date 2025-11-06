'use client'

import { useEffect, useState, useRef } from 'react'
import { Socket } from 'socket.io-client'

// Component for file preview with thumbnail
const FilePreview = ({ file, onRemove }: { file: File; onRemove: () => void }) => {
  const [thumbnail, setThumbnail] = useState<string | null>(null)
  
  useEffect(() => {
    if (file.type.startsWith('image/')) {
      const reader = new FileReader()
      reader.onload = (e) => {
        const img = new Image()
        img.onload = () => {
          const canvas = document.createElement('canvas')
          const maxSize = 100
          let width = img.width
          let height = img.height

          if (width > height) {
            if (width > maxSize) {
              height = (height * maxSize) / width
              width = maxSize
            }
          } else {
            if (height > maxSize) {
              width = (width * maxSize) / height
              height = maxSize
            }
          }

          canvas.width = width
          canvas.height = height
          const ctx = canvas.getContext('2d')
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height)
            setThumbnail(canvas.toDataURL('image/jpeg', 0.7))
          }
        }
        img.onerror = () => setThumbnail(null)
        img.src = e.target?.result as string
      }
      reader.onerror = () => setThumbnail(null)
      reader.readAsDataURL(file)
    }
  }, [file])
  
  const getFileIcon = (type: string) => {
    if (type.startsWith('image/')) {
      return (
        <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      )
    }
    if (type.startsWith('video/')) {
      return (
        <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      )
    }
    return (
      <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    )
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
  }
  
  return (
    <div className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 bg-dark-card border border-dark-border rounded-lg text-[10px] sm:text-xs group">
      {thumbnail ? (
        <div className="flex-shrink-0 w-8 h-8 sm:w-10 sm:h-10 rounded overflow-hidden border border-dark-border">
          <img src={thumbnail} alt={file.name} className="w-full h-full object-cover" />
        </div>
      ) : (
        <div className="text-indigo-400 flex-shrink-0">
          {getFileIcon(file.type || 'application/octet-stream')}
        </div>
      )}
      <span className="text-gray-300 max-w-[100px] sm:max-w-[150px] truncate">{file.name}</span>
      <span className="text-gray-500 hidden sm:inline">({formatFileSize(file.size)})</span>
      <button
        type="button"
        onClick={onRemove}
        className="ml-0.5 sm:ml-1 text-red-400 hover:text-red-300 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
      >
        <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  )
}

interface FileData {
  name: string
  type: string
  size: number
  data: string // base64 encoded
  url?: string // for preview
  thumbnail?: string // thumbnail for images
}

interface Message {
  id: string
  text?: string
  senderId: string
  timestamp: number
  isOwn: boolean
  files?: FileData[]
  type?: 'text' | 'file' | 'mixed'
}

interface ChatInterfaceProps {
  socket: Socket | null
  sessionId: string
  roomCode: string
}

export default function ChatInterface({ socket, sessionId, roomCode }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [inputMessage, setInputMessage] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dropZoneRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!socket) return

    const handleMessage = (data: { 
      text?: string
      senderId: string
      timestamp: number
      files?: FileData[]
      type?: 'text' | 'file' | 'mixed'
    }) => {
      console.log('Received message:', data)
      console.log('Files in message:', data.files?.length || 0)
      
      // Ensure files have proper data URLs for download
      const processedFiles = data.files?.map(file => ({
        ...file,
        url: file.url || (file.data ? `data:${file.type};base64,${file.data}` : undefined)
      }))
      
      const newMessage: Message = {
        id: `msg_${Date.now()}_${Math.random()}`,
        text: data.text,
        senderId: data.senderId,
        timestamp: data.timestamp,
        isOwn: data.senderId === sessionId,
        files: processedFiles,
        type: data.type || (data.text ? 'text' : 'file'),
      }
      console.log('Adding message to state:', newMessage)
      setMessages((prev) => [...prev, newMessage])
    }

    const handleTyping = () => {
      setIsTyping(true)
      setTimeout(() => setIsTyping(false), 2000)
    }

    socket.on('message', handleMessage)
    socket.on('typing', handleTyping)

    return () => {
      socket.off('message', handleMessage)
      socket.off('typing', handleTyping)
    }
  }, [socket, sessionId])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const convertFileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => {
        const result = reader.result as string
        resolve(result.split(',')[1]) // Remove data:type;base64, prefix
      }
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
  }

  const generateThumbnail = (file: File): Promise<string | null> => {
    return new Promise((resolve) => {
      if (file.type.startsWith('image/')) {
        const reader = new FileReader()
        reader.onload = (e) => {
          const img = new Image()
          img.onload = () => {
            const canvas = document.createElement('canvas')
            const maxSize = 200
            let width = img.width
            let height = img.height

            if (width > height) {
              if (width > maxSize) {
                height = (height * maxSize) / width
                width = maxSize
              }
            } else {
              if (height > maxSize) {
                width = (width * maxSize) / height
                height = maxSize
              }
            }

            canvas.width = width
            canvas.height = height
            const ctx = canvas.getContext('2d')
            if (ctx) {
              ctx.drawImage(img, 0, 0, width, height)
              resolve(canvas.toDataURL('image/jpeg', 0.7))
            } else {
              resolve(null)
            }
          }
          img.onerror = () => resolve(null)
          img.src = e.target?.result as string
        }
        reader.onerror = () => resolve(null)
        reader.readAsDataURL(file)
      } else {
        resolve(null)
      }
    })
  }

  const handleFileSelect = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    const fileArray = Array.from(files)
    setSelectedFiles((prev) => [...prev, ...fileArray])
  }

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
  }

  const getFileIcon = (type: string) => {
    if (type.startsWith('image/')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      )
    }
    if (type.startsWith('video/')) {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      )
    }
    return (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    )
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if ((!inputMessage.trim() && selectedFiles.length === 0) || !socket || isUploading) return

    setIsUploading(true)

    try {
      const filesData: FileData[] = []
      
      // Process files
      if (selectedFiles.length > 0) {
        for (const file of selectedFiles) {
          try {
            console.log('Processing file:', file.name, file.type, file.size)
            const base64Data = await convertFileToBase64(file)
            const thumbnail = await generateThumbnail(file)
            
            filesData.push({
              name: file.name,
              type: file.type || 'application/octet-stream',
              size: file.size,
              data: base64Data,
              url: file.type.startsWith('image/') || file.type.startsWith('video/') 
                ? `data:${file.type};base64,${base64Data}` 
                : undefined,
              thumbnail: thumbnail || undefined
            })
            console.log('File processed successfully:', file.name)
          } catch (fileError) {
            console.error('Error processing file:', file.name, fileError)
            alert(`Failed to process file: ${file.name}. Please try again.`)
            setIsUploading(false)
            return
          }
        }
      }

      const messageType = inputMessage.trim() && filesData.length > 0 
        ? 'mixed' 
        : filesData.length > 0 
        ? 'file' 
        : 'text'

      const messageData = {
        text: inputMessage.trim() || undefined,
        senderId: sessionId,
        roomCode,
        timestamp: Date.now(),
        files: filesData.length > 0 ? filesData : undefined,
        type: messageType,
      }

      console.log('Sending message with files:', messageData.files?.length || 0, 'files')
      console.log('Message data:', {
        hasText: !!messageData.text,
        hasFiles: !!messageData.files && messageData.files.length > 0,
        fileCount: messageData.files?.length || 0,
        fileNames: messageData.files?.map(f => f.name) || []
      })
      
      // Verify files are properly formatted before sending
      if (messageData.files && messageData.files.length > 0) {
        const invalidFiles = messageData.files.filter(f => !f.data || !f.name)
        if (invalidFiles.length > 0) {
          console.error('Invalid files detected:', invalidFiles)
          alert(`Some files are invalid and cannot be sent: ${invalidFiles.map(f => f.name).join(', ')}`)
          setIsUploading(false)
          return
        }
      }
      
      socket.emit('message', messageData)
      
      // Clear inputs only after successful send
      setInputMessage('')
      setSelectedFiles([])
      inputRef.current?.focus()
    } catch (error) {
      console.error('Error sending message:', error)
      alert('Failed to send message. Please try again.')
    } finally {
      setIsUploading(false)
    }
  }

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files)
    }
  }

  const handleTyping = () => {
    if (socket && inputMessage.trim()) {
      socket.emit('typing', { roomCode })
    }
  }

  const handleLeave = () => {
    if (socket) {
      socket.emit('leaveRoom', { roomCode })
      window.location.reload()
    }
  }

  return (
    <div className="flex flex-col h-[85vh] sm:h-[90vh] max-h-[800px] bg-gradient-to-br from-dark-card via-dark-surface to-dark-card border-2 border-dark-border rounded-xl sm:rounded-2xl overflow-hidden shadow-2xl backdrop-blur-sm relative w-full">
      {/* Header */}
      <div className="bg-gradient-to-r from-dark-surface via-dark-card to-dark-surface border-b-2 border-dark-border p-3 sm:p-4 md:p-5 flex items-center justify-between backdrop-blur-sm flex-shrink-0">
        <div className="flex items-center gap-2 sm:gap-3 md:gap-4 min-w-0 flex-1">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center glow-strong border border-indigo-400/30 flex-shrink-0">
            <span className="text-white font-bold text-base sm:text-lg font-mono">ST</span>
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-base sm:text-lg md:text-xl font-black bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent font-mono tracking-tight truncate">
              ShadowTalk
            </h2>
            <div className="flex items-center gap-1.5 sm:gap-2 mt-0.5 sm:mt-1">
              <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-green-400 pulse shadow-lg shadow-green-400/50 flex-shrink-0"></div>
              <p className="text-[10px] sm:text-xs text-gray-400 font-mono truncate">Room: <span className="font-bold text-indigo-400">{roomCode}</span></p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 md:gap-4 flex-shrink-0">
          {isTyping && (
            <div className="hidden sm:flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1 sm:py-1.5 bg-indigo-500/20 rounded-full border border-indigo-500/30">
              <div className="flex gap-0.5 sm:gap-1">
                <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
              <span className="text-[10px] sm:text-xs text-indigo-300">Typing...</span>
            </div>
          )}
          <button
            onClick={handleLeave}
            className="px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 bg-gradient-to-r from-red-600/20 to-red-500/20 hover:from-red-600/30 hover:to-red-500/30 text-red-400 rounded-lg transition-all text-xs sm:text-sm font-medium border border-red-500/30 hover:border-red-500/50 whitespace-nowrap"
          >
            Leave
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-6 space-y-3 sm:space-y-4 md:space-y-5 bg-gradient-to-b from-dark-card/50 via-dark-surface/20 to-dark-card/50 relative">
        {/* Technical Grid Overlay */}
        <div className="absolute inset-0 pointer-events-none opacity-10" style={{
          backgroundImage: `
            linear-gradient(rgba(99, 102, 241, 0.1) 1px, transparent 1px),
            linear-gradient(90deg, rgba(99, 102, 241, 0.1) 1px, transparent 1px)
          `,
          backgroundSize: '20px 20px'
        }}></div>
        <div className="relative z-10">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full min-h-[300px] sm:min-h-[400px]">
            <div className="text-center space-y-3 sm:space-y-4 px-4">
              <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto rounded-full bg-gradient-to-br from-indigo-500/20 to-purple-500/20 flex items-center justify-center border border-indigo-500/30">
                <svg className="w-8 h-8 sm:w-10 sm:h-10 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <div>
                <p className="text-base sm:text-lg font-semibold text-gray-300 mb-1">No messages yet</p>
                <p className="text-xs sm:text-sm text-gray-500">Start the conversation...</p>
              </div>
            </div>
          </div>
        ) : (
          messages.map((message, index) => (
            <div
              key={message.id}
              className={`flex ${message.isOwn ? 'justify-end' : 'justify-start'} message-enter`}
              style={{ animationDelay: `${index * 0.05}s` }}
            >
              <div className={`flex items-end gap-1.5 sm:gap-2 max-w-[85%] sm:max-w-[75%] ${message.isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
                {/* Avatar */}
                <div className={`w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                  message.isOwn 
                    ? 'bg-gradient-to-br from-indigo-500 to-indigo-600' 
                    : 'bg-gradient-to-br from-purple-500 to-purple-600'
                }`}>
                  <span className="text-white text-[10px] sm:text-xs font-bold">
                    {message.isOwn ? 'Y' : 'T'}
                  </span>
                </div>
                
                {/* Message Bubble */}
                <div className={`relative rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-3 shadow-lg max-w-full ${
                  message.isOwn
                    ? 'bg-gradient-to-br from-indigo-600 to-indigo-700 text-white rounded-tr-sm'
                    : 'bg-gradient-to-br from-dark-surface to-dark-card border border-dark-border text-gray-200 rounded-tl-sm'
                }`}>
                  {/* Text Content */}
                  {message.text && (
                    <p className="text-xs sm:text-sm leading-relaxed break-words mb-1.5 sm:mb-2">{message.text}</p>
                  )}
                  
                  {/* Files */}
                  {message.files && message.files.length > 0 && (
                    <div className="space-y-1.5 sm:space-y-2 mb-1.5 sm:mb-2">
                      {message.files.map((file, fileIndex) => {
                        // Create download URL from base64 data if not already present
                        const downloadUrl = file.url || (file.data ? `data:${file.type};base64,${file.data}` : null)
                        
                        return (
                          <div key={fileIndex} className="space-y-1">
                            {file.type.startsWith('image/') && downloadUrl ? (
                              <div className="rounded-lg overflow-hidden border border-white/20">
                                <img 
                                  src={downloadUrl} 
                                  alt={file.name}
                                  className="max-w-full h-auto max-h-48 sm:max-h-64 object-contain"
                                  onClick={() => window.open(downloadUrl, '_blank')}
                                  style={{ cursor: 'pointer' }}
                                />
                              </div>
                            ) : file.type.startsWith('video/') && downloadUrl ? (
                              <div className="rounded-lg overflow-hidden border border-white/20">
                                <video 
                                  src={downloadUrl}
                                  controls
                                  className="max-w-full h-auto max-h-48 sm:max-h-64"
                                />
                              </div>
                            ) : (
                              <a
                                href={downloadUrl || '#'}
                                download={file.name}
                                onClick={(e) => {
                                  if (!downloadUrl || !file.data) {
                                    e.preventDefault()
                                    console.error('File data missing:', file)
                                    alert('File data is missing. Cannot download.')
                                  }
                                }}
                                className={`flex items-center gap-2 sm:gap-3 p-2 sm:p-3 rounded-lg border ${
                                  message.isOwn
                                    ? 'bg-white/10 border-white/20 hover:bg-white/20'
                                    : 'bg-dark-card/50 border-dark-border hover:bg-dark-card'
                                } transition-all group cursor-pointer`}
                              >
                              {file.thumbnail ? (
                                <div className="flex-shrink-0 w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden border border-white/20">
                                  <img src={file.thumbnail} alt={file.name} className="w-full h-full object-cover" />
                                </div>
                              ) : (
                                <div className={`flex-shrink-0 w-10 h-10 sm:w-12 sm:h-12 rounded-lg flex items-center justify-center ${
                                  message.isOwn ? 'bg-white/10' : 'bg-dark-card'
                                }`}>
                                  <div className={`${
                                    message.isOwn ? 'text-white' : 'text-indigo-400'
                                  }`}>
                                    {getFileIcon(file.type)}
                                  </div>
                                </div>
                              )}
                              <div className="flex-1 min-w-0">
                                <p className={`text-[10px] sm:text-xs font-medium truncate ${
                                  message.isOwn ? 'text-white' : 'text-gray-300'
                                }`}>
                                  {file.name}
                                </p>
                                <p className={`text-[10px] sm:text-xs ${
                                  message.isOwn ? 'text-white/70' : 'text-gray-500'
                                }`}>
                                  {formatFileSize(file.size)}
                                </p>
                              </div>
                              <svg className={`w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0 ${
                                message.isOwn ? 'text-white/70' : 'text-gray-500'
                              } group-hover:scale-110 transition-transform`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                              </svg>
                            </a>
                          )}
                        </div>
                      )
                      })}
                    </div>
                  )}
                  
                  {/* Timestamp */}
                  <div className="flex items-center justify-between mt-1 sm:mt-2">
                    <p
                      className={`text-[10px] sm:text-xs ${
                        message.isOwn ? 'text-indigo-200/80' : 'text-gray-500'
                      }`}
                    >
                      {new Date(message.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                    {message.type === 'file' && (
                      <span className={`text-[10px] sm:text-xs px-1.5 sm:px-2 py-0.5 rounded ${
                        message.isOwn 
                          ? 'bg-white/20 text-white' 
                          : 'bg-indigo-500/20 text-indigo-300'
                      }`}>
                        {message.files?.length} file{message.files && message.files.length > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                  
                  {/* Message Tail */}
                  <div className={`absolute bottom-0 ${
                    message.isOwn ? 'right-0 translate-x-1' : 'left-0 -translate-x-1'
                  } w-3 h-3 ${
                    message.isOwn 
                      ? 'bg-gradient-to-br from-indigo-600 to-indigo-700' 
                      : 'bg-gradient-to-br from-dark-surface to-dark-card border-l border-b border-dark-border'
                  }`} style={{
                    clipPath: message.isOwn 
                      ? 'polygon(0 0, 100% 0, 100% 100%)' 
                      : 'polygon(0 0, 0 100%, 100% 100%)'
                  }}></div>
                </div>
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Selected Files Preview */}
      {selectedFiles.length > 0 && (
        <div className="border-t border-dark-border p-2 sm:p-3 md:p-4 bg-dark-surface/50 backdrop-blur-sm flex-shrink-0">
          <div className="flex items-center gap-2 mb-1.5 sm:mb-2">
            <span className="text-[10px] sm:text-xs text-gray-400 font-medium">
              {selectedFiles.length} file{selectedFiles.length > 1 ? 's' : ''} selected
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 sm:gap-2 max-h-24 sm:max-h-32 overflow-y-auto">
            {selectedFiles.map((file, index) => (
              <FilePreview key={index} file={file} onRemove={() => removeFile(index)} />
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <form 
        onSubmit={handleSendMessage} 
        className="border-t border-dark-border p-3 sm:p-4 md:p-5 bg-gradient-to-r from-dark-surface via-dark-card to-dark-surface backdrop-blur-sm flex-shrink-0"
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <div 
          ref={dropZoneRef}
          className={`flex gap-2 sm:gap-3 items-end transition-all ${
            dragActive ? 'opacity-50' : ''
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => handleFileSelect(e.target.files)}
            accept="image/*,video/*,.pdf,.doc,.docx,.txt,.zip,.rar"
          />
          
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 sm:px-4 py-2.5 sm:py-3.5 bg-dark-card/80 hover:bg-dark-card border-2 border-dark-border hover:border-indigo-500/50 rounded-lg sm:rounded-xl transition-all text-indigo-400 hover:text-indigo-300 flex items-center justify-center shadow-lg flex-shrink-0"
            title="Attach files"
          >
            <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
            </svg>
          </button>
          
          <div className="flex-1 relative min-w-0">
            <input
              ref={inputRef}
              type="text"
              value={inputMessage}
              onChange={(e) => {
                setInputMessage(e.target.value)
                handleTyping()
              }}
              placeholder={dragActive ? "Drop files here..." : "Type your message or drag files here..."}
              className="w-full bg-dark-card/80 backdrop-blur-sm border-2 border-dark-border rounded-lg sm:rounded-xl px-3 sm:px-4 md:px-5 py-2.5 sm:py-3 md:py-3.5 text-gray-200 placeholder-gray-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all text-xs sm:text-sm font-mono"
              autoFocus
            />
            {(inputMessage.trim() || selectedFiles.length > 0) && (
              <div className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2">
                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-indigo-500 pulse"></div>
              </div>
            )}
          </div>
          
          <button
            type="submit"
            disabled={(!inputMessage.trim() && selectedFiles.length === 0) || isUploading}
            className="px-4 sm:px-5 md:px-6 py-2.5 sm:py-3 md:py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-semibold rounded-lg sm:rounded-xl transition-all glow disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:from-indigo-600 disabled:hover:to-purple-600 flex items-center gap-1.5 sm:gap-2 shadow-lg min-w-[80px] sm:min-w-[100px] justify-center text-xs sm:text-sm flex-shrink-0"
          >
            {isUploading ? (
              <>
                <svg className="animate-spin h-3 w-3 sm:h-4 sm:w-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span className="hidden sm:inline">Uploading...</span>
                <span className="sm:hidden">...</span>
              </>
            ) : (
              <>
                <span className="hidden sm:inline">Send</span>
                <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </>
            )}
          </button>
        </div>
        {dragActive && (
          <div className="absolute inset-0 bg-indigo-500/10 border-2 border-dashed border-indigo-500 rounded-xl flex items-center justify-center pointer-events-none">
            <div className="text-center">
              <svg className="w-12 h-12 text-indigo-400 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              <p className="text-indigo-300 font-semibold">Drop files here</p>
            </div>
          </div>
        )}
      </form>
    </div>
  )
}

