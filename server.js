const { createServer } = require('http')
const { parse } = require('url')
const next = require('next')
const { Server } = require('socket.io')

const dev = process.env.NODE_ENV !== 'production'
const hostname = 'localhost'
const port = process.env.PORT || 3000

const app = next({ dev, hostname, port })
const handle = app.getRequestHandler()

app.prepare().then(() => {
  const httpServer = createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url, true)
      await handle(req, res, parsedUrl)
    } catch (err) {
      console.error('Error occurred handling', req.url, err)
      res.statusCode = 500
      res.end('internal server error')
    }
  })

  const io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
    maxHttpBufferSize: 10e6, // 10MB limit for file uploads
  })

  // Store active rooms and users
  const rooms = new Map() // roomCode -> { hostSessionId, guestSessionId, hostSocketId, guestSocketId }
  const users = new Map() // socketId -> { sessionId, roomCode, role }

  // Function to broadcast online user count
  const broadcastUserCount = () => {
    const onlineCount = io.sockets.sockets.size
    io.emit('userCountUpdate', { count: onlineCount })
    console.log(`Broadcasting user count: ${onlineCount}`)
  }

  io.on('connection', (socket) => {
    const sessionId = socket.handshake.query.sessionId || `session_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`
    console.log(`User connected: ${socket.id} with session: ${sessionId}`)
    
    // Broadcast updated user count on connection
    broadcastUserCount()

    socket.on('createRoom', ({ sessionId: userSessionId }) => {
      // Generate 6-digit room code
      const roomCode = Math.floor(100000 + Math.random() * 900000).toString()
      
      rooms.set(roomCode, {
        hostSessionId: userSessionId,
        guestSessionId: null,
        hostSocketId: socket.id,
        guestSocketId: null,
      })

      users.set(socket.id, {
        sessionId: userSessionId,
        roomCode,
        role: 'host',
      })

      socket.join(roomCode)
      socket.emit('roomCreated', { roomCode })
      console.log(`Room created: ${roomCode} by ${userSessionId}`)
    })

    socket.on('joinRoom', ({ roomCode, sessionId: userSessionId }) => {
      const room = rooms.get(roomCode)
      
      if (!room) {
        socket.emit('roomNotFound', { roomCode })
        return
      }

      if (room.guestSessionId) {
        socket.emit('roomFull', { roomCode })
        return
      }

      // Send join request to host
      const hostSocket = io.sockets.sockets.get(room.hostSocketId)
      if (hostSocket) {
        hostSocket.emit('joinRequest', {
          userId: socket.id,
          sessionId: userSessionId,
        })
      }

      // Store pending join request
      users.set(socket.id, {
        sessionId: userSessionId,
        roomCode,
        role: 'pending',
      })

      console.log(`Join request from ${userSessionId} to room ${roomCode}`)
    })

    socket.on('acceptJoin', ({ requesterSessionId, roomCode }) => {
      const room = rooms.get(roomCode)
      if (!room || room.hostSocketId !== socket.id) return

      // Find the requester's socket
      let requesterSocketId = null
      for (const [socketId, user] of users.entries()) {
        if (user.sessionId === requesterSessionId && user.roomCode === roomCode) {
          requesterSocketId = socketId
          break
        }
      }

      if (!requesterSocketId) return

      const requesterSocket = io.sockets.sockets.get(requesterSocketId)
      if (requesterSocket) {
        room.guestSessionId = requesterSessionId
        room.guestSocketId = requesterSocketId

        requesterSocket.join(roomCode)
        requesterSocket.emit('joinAccepted', {
          userId: requesterSocketId,
          sessionId: requesterSessionId,
          roomCode: roomCode,
        })

        socket.emit('userJoined', {
          userId: requesterSocketId,
          sessionId: requesterSessionId,
        })

        // Update user role
        const user = users.get(requesterSocketId)
        if (user) {
          user.role = 'guest'
        }

        console.log(`Join accepted: ${requesterSessionId} joined room ${roomCode}`)
      }
    })

    socket.on('rejectJoin', ({ requesterSessionId, roomCode }) => {
      const room = rooms.get(roomCode)
      if (!room || room.hostSocketId !== socket.id) return

      // Find the requester's socket
      let requesterSocketId = null
      for (const [socketId, user] of users.entries()) {
        if (user.sessionId === requesterSessionId && user.roomCode === roomCode) {
          requesterSocketId = socketId
          break
        }
      }

      if (requesterSocketId) {
        const requesterSocket = io.sockets.sockets.get(requesterSocketId)
        if (requesterSocket) {
          requesterSocket.emit('joinRejected')
        }
        users.delete(requesterSocketId)
      }

      console.log(`Join rejected: ${requesterSessionId} for room ${roomCode}`)
    })

    socket.on('message', ({ text, senderId, roomCode, timestamp, files, type }) => {
      const room = rooms.get(roomCode)
      if (!room) {
        console.log(`Room ${roomCode} not found`)
        return
      }

      // Verify sender is in the room
      const user = users.get(socket.id)
      if (!user || user.roomCode !== roomCode) {
        console.log(`User ${socket.id} not in room ${roomCode}`)
        return
      }

      // Log file information
      if (files && files.length > 0) {
        console.log(`Received ${files.length} file(s) in room ${roomCode}:`, files.map(f => ({ name: f.name, type: f.type, size: f.size, hasData: !!f.data, hasThumbnail: !!f.thumbnail })))
      }

      // Broadcast message to all users in the room
      const messageToSend = {
        text,
        senderId,
        timestamp,
        files: files && files.length > 0 ? files : undefined,
        type,
      }

      console.log(`Broadcasting message in room ${roomCode}:`, {
        hasText: !!text,
        hasFiles: !!(files && files.length > 0),
        fileCount: files?.length || 0
      })

      io.to(roomCode).emit('message', messageToSend)

      const messageInfo = type === 'file' 
        ? `${files?.length || 0} file(s)`
        : type === 'mixed'
        ? `${text} + ${files?.length || 0} file(s)`
        : text || ''

      console.log(`Message in room ${roomCode} from ${senderId}: ${messageInfo}`)
    })

    socket.on('typing', ({ roomCode }) => {
      const room = rooms.get(roomCode)
      if (!room) return

      const user = users.get(socket.id)
      if (!user || user.roomCode !== roomCode) return

      // Broadcast typing indicator to other users in the room
      socket.to(roomCode).emit('typing')
    })

    socket.on('leaveRoom', ({ roomCode }) => {
      const room = rooms.get(roomCode)
      if (!room) return

      const user = users.get(socket.id)
      if (!user) return

      socket.leave(roomCode)

      // Notify other user
      if (user.role === 'host') {
        if (room.guestSocketId) {
          const guestSocket = io.sockets.sockets.get(room.guestSocketId)
          if (guestSocket) {
            guestSocket.emit('userLeft')
          }
        }
        rooms.delete(roomCode)
      } else if (user.role === 'guest') {
        const hostSocket = io.sockets.sockets.get(room.hostSocketId)
        if (hostSocket) {
          hostSocket.emit('userLeft')
        }
        room.guestSessionId = null
        room.guestSocketId = null
      }

      users.delete(socket.id)
      console.log(`User left room ${roomCode}`)
    })

    socket.on('getUserCount', () => {
      const onlineCount = io.sockets.sockets.size
      socket.emit('userCountUpdate', { count: onlineCount })
      console.log(`Sending user count to ${socket.id}: ${onlineCount}`)
    })

    socket.on('disconnect', () => {
      const user = users.get(socket.id)
      if (user) {
        const room = rooms.get(user.roomCode)
        if (room) {
          // Notify other user
          if (user.role === 'host') {
            if (room.guestSocketId) {
              const guestSocket = io.sockets.sockets.get(room.guestSocketId)
              if (guestSocket) {
                guestSocket.emit('userLeft')
              }
            }
            rooms.delete(user.roomCode)
          } else if (user.role === 'guest') {
            const hostSocket = io.sockets.sockets.get(room.hostSocketId)
            if (hostSocket) {
              hostSocket.emit('userLeft')
            }
            room.guestSessionId = null
            room.guestSocketId = null
          }
        }
        users.delete(socket.id)
      }
      console.log(`User disconnected: ${socket.id}`)
      
      // Broadcast updated user count on disconnect
      broadcastUserCount()
    })
  })

  httpServer
    .once('error', (err) => {
      console.error(err)
      process.exit(1)
    })
    .listen(port, () => {
      console.log(`> Ready on http://${hostname}:${port}`)
    })
})

