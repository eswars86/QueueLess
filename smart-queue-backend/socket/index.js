const { Server } = require("socket.io");
const ServiceCenter = require("../models/ServiceCenter");

const attachSocketServer = (httpServer, allowedOrigins) => {
  const io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
          return callback(null, true);
        }
        return callback(new Error("Origin is not allowed by CORS."));
      },
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  io.on("connection", (socket) => {
    socket.on("join_center", async (payload, acknowledge) => {
      const serviceCenterId =
        typeof payload === "string" ? payload : payload?.serviceCenterId;
      if (!/^[a-f\d]{24}$/i.test(serviceCenterId || "")) {
        if (typeof acknowledge === "function") {
          acknowledge({ error: "A valid serviceCenterId is required." });
        }
        return;
      }

      try {
        const centerExists = await ServiceCenter.exists({
          _id: serviceCenterId,
          isActive: true,
        });
        if (!centerExists) {
          if (typeof acknowledge === "function") {
            acknowledge({ error: "Active service center not found." });
          }
          return;
        }
        await socket.join(serviceCenterId);
        if (typeof acknowledge === "function") {
          acknowledge({ joined: true, serviceCenterId });
        }
      } catch (error) {
        socket.emit("queue:error", {
          message: "Unable to join service center updates.",
        });
        if (typeof acknowledge === "function") {
          acknowledge({ error: "Unable to join service center updates." });
        }
        console.error("Socket room join failed:", error.name || "Error");
      }
    });
  });

  return io;
};

module.exports = attachSocketServer;
