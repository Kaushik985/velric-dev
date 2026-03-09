import type { Server as SocketIOServer } from "socket.io";
import type { NextApiResponse } from "next";
import type { Socket } from "net";
import type { Server as HTTPServer } from "http";

export type NextApiResponseServerIO = NextApiResponse & {
  socket: Socket & {
    server: HTTPServer & {
      io?: SocketIOServer;
    };
  };
};
