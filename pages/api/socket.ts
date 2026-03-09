import type { NextApiRequest } from "next";
import type { NextApiResponseServerIO } from "@/types/socket";
import { getOrCreateIO } from "@/lib/socketServer";

export const config = {
  api: { bodyParser: false },
};

export default function handler(_req: NextApiRequest, res: NextApiResponseServerIO) {
  if (!res.socket.server.io) {
    getOrCreateIO(res.socket.server);
  }
  res.end();
}
