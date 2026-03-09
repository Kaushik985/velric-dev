import { Server as SocketIOServer } from "socket.io";

interface UserData {
  userId: string;
  userName: string;
  companyCode: string;
}

const onlineUsers = new Map<string, UserData>();

let ioInstance: SocketIOServer | null = null;

/**
 * Get or create the Socket.IO server instance.
 * Lazily initializes on the HTTP server so any API route can emit events.
 * The `httpServer` param is `res.socket.server` from any Next.js API route.
 */
export function getOrCreateIO(httpServer: any): SocketIOServer {
  if ((httpServer as any).io) {
    ioInstance = (httpServer as any).io;
    return ioInstance;
  }

  if (ioInstance) {
    (httpServer as any).io = ioInstance;
    return ioInstance;
  }

  const io = new SocketIOServer(httpServer, { addTrailingSlash: false });

  io.on("connection", (socket) => {
    let userData: UserData | null = null;

    socket.on("join-user", (data: { userId: string }) => {
      if (data?.userId) {
        socket.join(`user:${data.userId}`);
      }
    });

    socket.on("join-company", (data: UserData) => {
      userData = data;
      socket.join(`company:${data.companyCode}`);
      onlineUsers.set(socket.id, data);

      const roomOnline = Array.from(onlineUsers.values()).filter(
        (u) => u.companyCode === data.companyCode
      );
      io.to(`company:${data.companyCode}`).emit("online-users", roomOnline);
    });

    socket.on("new-message", (message: any) => {
      if (userData) {
        socket
          .to(`company:${userData.companyCode}`)
          .emit("new-message", message);
      }
    });

    socket.on("typing", () => {
      if (userData) {
        socket.to(`company:${userData.companyCode}`).emit("user-typing", {
          userId: userData.userId,
          userName: userData.userName,
        });
      }
    });

    socket.on("stop-typing", () => {
      if (userData) {
        socket.to(`company:${userData.companyCode}`).emit("user-stop-typing", {
          userId: userData.userId,
        });
      }
    });

    socket.on("disconnect", () => {
      if (userData) {
        onlineUsers.delete(socket.id);
        const roomOnline = Array.from(onlineUsers.values()).filter(
          (u) => u.companyCode === userData!.companyCode
        );
        io.to(`company:${userData.companyCode}`).emit(
          "online-users",
          roomOnline
        );
      }
    });
  });

  (httpServer as any).io = io;
  ioInstance = io;
  return io;
}

/**
 * Emit a Socket.IO event to a user's personal room from any API route.
 * Lazily initializes the Socket.IO server if needed.
 */
export function emitToUser(httpServer: any, userId: string, event: string, data: any): void {
  try {
    const io = getOrCreateIO(httpServer);
    io.to(`user:${userId}`).emit(event, data);
  } catch (err) {
    console.error("[socketServer] Failed to emit to user:", err);
  }
}
