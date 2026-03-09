"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDevUserId = getDevUserId;
// utils/devUser.ts
const uuid_1 = require("uuid");
/**
 * Returns a unique user ID for development/testing.
 * Stored in localStorage per browser session.
 */
function getDevUserId() {
    if (typeof window === "undefined")
        return "server-session"; // fallback for SSR
    let devUserId = localStorage.getItem("velric_dev_user_id");
    if (!devUserId) {
        devUserId = (0, uuid_1.v4)();
        localStorage.setItem("velric_dev_user_id", devUserId);
    }
    return devUserId;
}
