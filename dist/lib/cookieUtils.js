"use strict";
/**
 * Cookie utility functions for setting and getting cookies
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.setCookie = setCookie;
exports.getCookie = getCookie;
exports.deleteCookie = deleteCookie;
exports.setVelricToken = setVelricToken;
exports.getVelricToken = getVelricToken;
exports.deleteVelricToken = deleteVelricToken;
exports.setVelricIsRecruiter = setVelricIsRecruiter;
/**
 * Set a cookie with the given name, value, and options
 */
function setCookie(name, value, options = {}) {
    const { days = 30, // Default 30 days
    path = '/', secure = process.env.NODE_ENV === 'production', sameSite = 'lax', } = options;
    const expires = new Date();
    expires.setTime(expires.getTime() + days * 24 * 60 * 60 * 1000);
    let cookieString = `${name}=${encodeURIComponent(value)}; expires=${expires.toUTCString()}; path=${path}; SameSite=${sameSite}`;
    if (secure) {
        cookieString += '; Secure';
    }
    document.cookie = cookieString;
}
/**
 * Get a cookie value by name
 */
function getCookie(name) {
    if (typeof document === 'undefined') {
        return null;
    }
    const nameEQ = name + '=';
    const cookies = document.cookie.split(';');
    for (let i = 0; i < cookies.length; i++) {
        let cookie = cookies[i].trim();
        if (cookie.indexOf(nameEQ) === 0) {
            return decodeURIComponent(cookie.substring(nameEQ.length));
        }
    }
    return null;
}
/**
 * Delete a cookie by name
 */
function deleteCookie(name, path = '/') {
    if (typeof document === 'undefined') {
        return;
    }
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=${path};`;
}
/**
 * Set the velric_token cookie
 */
function setVelricToken(token) {
    setCookie('velric_token', token, {
        days: 30, // 30 days expiration
        path: '/',
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
    });
}
/**
 * Get the velric_token cookie
 */
function getVelricToken() {
    return getCookie('velric_token');
}
/**
 * Delete the velric_token cookie
 */
function deleteVelricToken() {
    deleteCookie('velric_token');
    deleteCookie('velric_is_recruiter');
}
/**
 * Set the velric_is_recruiter cookie (for middleware routing)
 */
function setVelricIsRecruiter(isRecruiter) {
    setCookie('velric_is_recruiter', isRecruiter ? 'true' : 'false', {
        days: 30,
        path: '/',
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
    });
}
